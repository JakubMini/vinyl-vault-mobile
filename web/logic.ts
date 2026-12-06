/**
 * The app's arithmetic: money, crate order and dividers, wall order and depth, the tilt filter,
 * the stocktake receipt. Free of the DOM on purpose, so the tests (which run in workerd) import it.
 */
import type { CollectionResponse, ListedRecord } from "./types";

// ── Money ────────────────────────────────────────────────────────────────────────────────────

const formats = new Map<string, Intl.NumberFormat>();

/** 8412_00 GBP -> "£8,412.00", or "£8,412" without pence. Same rule as the vault's formatMinor. */
export function money(minor: number, currency: string, pence = true): string {
  const key = `${currency}:${pence}`;
  let format = formats.get(key);
  if (!format) {
    format = new Intl.NumberFormat("en-GB", { style: "currency", currency, ...(pence ? {} : { maximumFractionDigits: 0, minimumFractionDigits: 0 }) });
    formats.set(key, format);
  }
  return format.format(minor / 100);
}

/** "▲ £6.20" or "▼ £2.00". The arrow says the direction, so colour never has to. */
export function change(minor: number, currency: string): string {
  if (minor === 0) return "No change";
  return `${minor > 0 ? "▲" : "▼"} ${money(Math.abs(minor), currency)}`;
}

export const currencyOf = (r: ListedRecord, fallback = "GBP") => r.current_currency ?? r.purchase_currency ?? fallback;

// ── The crate: A to Z by artist, with six dividers ───────────────────────────────────────────

/** "The Larkin Brothers" files under L, as in a shop. */
export function sortKey(artist: string): string {
  return artist.replace(/^the\s+/i, "").toUpperCase();
}

export const DIVIDERS = ["A–D", "E–H", "I–L", "M–P", "Q–T", "U–Z"] as const;

/** Which divider an artist files behind. Digits and symbols go in the first. */
export function dividerOf(artist: string): number {
  const letter = sortKey(artist).charCodeAt(0) - 65;
  return letter >= 0 && letter < 26 ? Math.min(DIVIDERS.length - 1, Math.floor(letter / 4)) : 0;
}

export function crateOrder(records: ListedRecord[]): ListedRecord[] {
  return [...records].sort(
    (a, b) => sortKey(a.artist).localeCompare(sortKey(b.artist)) || (a.year ?? 9999) - (b.year ?? 9999) || a.title.localeCompare(b.title),
  );
}

/** Index of the first record behind a divider, or -1 when nothing is filed there. */
export function firstBehind(order: ListedRecord[], divider: number): number {
  return order.findIndex((r) => dividerOf(r.artist) === divider);
}

/** The nearest dividers either side of an empty one that do have records. */
export function nearestFilled(order: ListedRecord[], divider: number): { before: number | null; after: number | null } {
  const filled = new Set(order.map((r) => dividerOf(r.artist)));
  let before: number | null = null;
  let after: number | null = null;
  for (let d = divider - 1; d >= 0 && before === null; d--) if (filled.has(d)) before = d;
  for (let d = divider + 1; d < DIVIDERS.length && after === null; d++) if (filled.has(d)) after = d;
  return { before, after };
}

/** A record to dig out: any but the one in front. */
export function pickDig(count: number, current: number, random: () => number = Math.random): number {
  if (count < 2) return 0;
  const pick = Math.floor(random() * (count - 1));
  return pick >= current ? pick + 1 : pick;
}

// ── The wall: three columns, dearer records nearer ──────────────────────────────────────────

export type WallSort = "added" | "value" | "artist";

export function wallOrder(records: ListedRecord[], sort: WallSort): ListedRecord[] {
  if (sort === "artist") return crateOrder(records);
  if (sort === "value") return [...records].sort((a, b) => (b.current_value_minor ?? -1) - (a.current_value_minor ?? -1));
  const added = (r: ListedRecord) => r.discogs_added_at ?? r.created_at;
  return [...records].sort((a, b) => added(b).localeCompare(added(a)));
}

/** 0 for the cheapest record, 1 for the dearest, by rank so one outlier does not flatten the rest. Unpriced records sit at 0. */
export function valueDepth(records: ListedRecord[]): Map<number, number> {
  const priced = records.filter((r) => r.current_value_minor !== null).sort((a, b) => a.current_value_minor! - b.current_value_minor!);
  const depth = new Map<number, number>(records.map((r) => [r.id, 0]));
  priced.forEach((r, i) => depth.set(r.id, priced.length > 1 ? i / (priced.length - 1) : 1));
  return depth;
}

/** The ids of the n dearest records, which wear price-gun labels on the wall. */
export function dearest(records: ListedRecord[], n = 3): Set<number> {
  return new Set(
    records
      .filter((r) => r.current_value_minor !== null)
      .sort((a, b) => b.current_value_minor! - a.current_value_minor!)
      .slice(0, n)
      .map((r) => r.id),
  );
}

// ── Tilt: measured from a baseline, smoothed and clamped ─────────────────────────────────────

/** Degrees away from the baseline that count as full tilt. */
export const TILT_RANGE_DEG = 18;
/** Time constant of the smoothing, in ms: about how long the view takes to follow a move. */
export const TILT_SMOOTH_MS = 110;
/** Held near the clamp this long, the phone has drifted off its baseline and the level says so. */
export const DRIFT_MS = 1500;

const wrap = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
const clamp = (v: number, lo = -1, hi = 1) => Math.min(hi, Math.max(lo, v));

/**
 * Turns DeviceOrientation readings into x and y between -1 and 1. The first reading after
 * switching on (and every recentre) is the baseline: however the phone is held then is flat.
 */
export class TiltFilter {
  x = 0;
  y = 0;
  private base: { beta: number; gamma: number } | null = null;
  private raw: { beta: number; gamma: number } | null = null;
  private pinnedSince: number | null = null;

  feed(beta: number, gamma: number): void {
    this.raw = { beta, gamma };
    this.base ??= this.raw;
  }

  recentre(): void {
    this.base = this.raw;
    this.pinnedSince = null;
  }

  reset(): void {
    this.base = this.raw = this.pinnedSince = null;
    this.x = this.y = 0;
  }

  /** Moves the smoothed value towards the latest reading. Call once a frame with the ms since the last call. */
  step(dt: number, now: number): void {
    if (!this.raw || !this.base) return;
    const tx = clamp(wrap(this.raw.gamma - this.base.gamma) / TILT_RANGE_DEG);
    const ty = clamp(wrap(this.raw.beta - this.base.beta) / TILT_RANGE_DEG);
    const k = 1 - Math.exp(-Math.max(0, dt) / TILT_SMOOTH_MS);
    this.x += (tx - this.x) * k;
    this.y += (ty - this.y) * k;
    const pinned = Math.abs(tx) > 0.9 || Math.abs(ty) > 0.9;
    this.pinnedSince = pinned ? (this.pinnedSince ?? now) : null;
  }

  drifting(now: number): boolean {
    return this.pinnedSince !== null && now - this.pinnedSince >= DRIFT_MS;
  }
}

/** A shake is a jolt past 1.6 g, gravity left out. */
export const SHAKE_MS2 = 1.6 * 9.81;
export function isShake(x: number, y: number, z: number): boolean {
  return Math.hypot(x, y, z) >= SHAKE_MS2;
}

// ── The stocktake receipt ────────────────────────────────────────────────────────────────────

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const two = (n: number) => String(n).padStart(2, "0");

export interface Stocktake {
  date: string;
  time: string;
  records: number;
  value: string;
  /** "Since 5 Nov" and the change since then, or null without history. */
  since: { label: string; change: string } | null;
  paid: string | null;
  movers: { title: string; change: string }[];
  mostPlayed: { title: string; plays: number } | null;
  code: string;
}

export function stocktake(records: ListedRecord[], collection: CollectionResponse, now: Date): Stocktake {
  const cur = collection.currency;
  const first = collection.daily[0];
  const sinceDay = first ? new Date(`${first.day}T00:00:00Z`) : null;
  const paid = records.filter((r) => r.purchase_price_minor !== null && r.purchase_currency === cur);
  const played = records.filter((r) => r.play_count > 0).sort((a, b) => b.play_count - a.play_count)[0];
  return {
    date: `${DAYS[now.getDay()]} ${now.getDate()} ${MONTHS[now.getMonth()]} ${now.getFullYear()}`,
    time: `${two(now.getHours())}:${two(now.getMinutes())}`,
    records: collection.record_count,
    value: money(collection.total_minor, cur),
    since: first && sinceDay ? { label: `Since ${sinceDay.getUTCDate()} ${MONTHS[sinceDay.getUTCMonth()]}`, change: change(collection.total_minor - first.total_minor, cur) } : null,
    paid: paid.length ? money(paid.reduce((sum, r) => sum + r.purchase_price_minor!, 0), cur) : null,
    movers: records
      .filter((r) => (r.change_30d_minor ?? 0) > 0)
      .sort((a, b) => b.change_30d_minor! - a.change_30d_minor!)
      .slice(0, 3)
      .map((r) => ({ title: r.title, change: change(r.change_30d_minor!, currencyOf(r, cur)) })),
    mostPlayed: played ? { title: played.title, plays: played.play_count } : null,
    code: `${String(collection.record_count).padStart(4, "0")} ${String(Math.floor(collection.total_minor / 100) % 10000).padStart(4, "0")} ${two(now.getDate())}${two(now.getMonth() + 1)}`,
  };
}

/** Bar widths (1 to 3) for the receipt's barcode, the same every time for the same code. Decoration, not a real symbology. */
export function barcode(code: string, bars = 46): number[] {
  let seed = [...code].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  return Array.from({ length: bars }, () => {
    seed = (seed * 1103515245 + 12345) >>> 0;
    return 1 + ((seed >>> 16) % 3);
  });
}

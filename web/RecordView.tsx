/**
 * One record, lifted out. The sleeve tilts with the phone; Flip turns it over to the back, which
 * reads like a track listing (Side A is value, Side B is condition and plays). Drag the vinyl out
 * past halfway, or tap Take it out, and it spins at 33⅓. Swipe the sleeve down, or ×, to put it back.
 */
import { useEffect, useRef, useState, type PointerEvent } from "react";

import { loadDetail, type Vault } from "./api";
import { Cover } from "./Cover";
import { change, currencyOf, money } from "./logic";
import { Level, PriceGun } from "./parts";
import type { Motion } from "./motion";
import type { ListedRecord, RecordDetail } from "./types";

type Face = "front" | "back" | "out";

export function RecordView({ record, source, currency, motion, onLevel, onClose }: { record: ListedRecord; source: Vault["source"]; currency: string; motion: Motion; onLevel: () => void; onClose: () => void }) {
  const [face, setFace] = useState<Face>("front");
  const [closing, setClosing] = useState(false);
  const [detail, setDetail] = useState<RecordDetail | "failed" | null>(null);
  const root = useRef<HTMLDivElement>(null);
  const pull = useRef<{ x: number; y: number; on: "vinyl" | "sleeve" } | null>(null);
  const cur = currencyOf(record, currency);

  useEffect(() => {
    let live = true;
    loadDetail(record, source).then(
      (d) => live && setDetail(d),
      () => live && setDetail("failed"),
    );
    return () => {
      live = false;
    };
  }, [record, source]);

  const close = () => {
    if (closing) return;
    setClosing(true);
    window.setTimeout(onClose, motion.reduced ? 0 : 220);
  };

  useEffect(() => {
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  // Drag the vinyl sideways to pull it out; drag the sleeve down to put it back.
  const down = (on: "vinyl" | "sleeve") => (e: PointerEvent) => {
    if (face !== "front") return;
    e.stopPropagation();
    pull.current = { x: e.clientX, y: e.clientY, on };
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    root.current?.setAttribute("data-pulling", "");
  };
  const move = (e: PointerEvent) => {
    const p = pull.current;
    if (!p) return;
    const style = root.current?.style;
    if (p.on === "vinyl") style?.setProperty("--pull", String(Math.max(0, Math.min(1, (e.clientX - p.x) / 160))));
    else style?.setProperty("--down", String(Math.max(0, e.clientY - p.y)));
  };
  const up = (e: PointerEvent) => {
    const p = pull.current;
    pull.current = null;
    root.current?.removeAttribute("data-pulling");
    root.current?.style.setProperty("--pull", "0");
    root.current?.style.setProperty("--down", "0");
    if (!p) return;
    if (p.on === "vinyl" && e.clientX - p.x > 80) setFace("out");
    if (p.on === "sleeve" && e.clientY - p.y > 90) close();
  };

  return (
    <div ref={root} className="rv" data-face={face} data-closing={closing || undefined} role="dialog" aria-modal="true" aria-label={`${record.title} by ${record.artist}`}>
      <div className="top">
        <button className="rv-close" onClick={close} aria-label="Put it back">
          ×
        </button>
        <Level status={motion.status} drifting={motion.drifting} onTap={onLevel} onHold={motion.disable} />
      </div>

      <div className="rv-stage">
        {face === "out" && (
          <>
            <span className="rpm">33⅓ RPM</span>
            <svg className="spin-path" viewBox="0 0 60 40" aria-hidden="true">
              <path d="M4 6 C 30 0, 52 10, 54 34" fill="none" stroke="currentColor" strokeWidth="1.5" strokeDasharray="3 4" />
              <path d="M48 30 l6 5 l3-7" fill="none" stroke="currentColor" strokeWidth="1.5" />
            </svg>
          </>
        )}
        <div className="rv-tilt">
          <div className="rv-vinyl" onPointerDown={down("vinyl")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <Vinyl record={record} spinning={face === "out" && !motion.reduced} />
          </div>
          <div className="sleeve" onPointerDown={down("sleeve")} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
            <div className="sleeve-front">
              <Cover record={record} eager />
              <span className="glare" />
              <span className="obi">{record.title}</span>
              <span className="dogear" />
              {record.current_value_minor !== null && <PriceGun small>{money(record.current_value_minor, cur)}</PriceGun>}
            </div>
            <div className="sleeve-back">
              <Back record={record} detail={detail} currency={cur} />
            </div>
          </div>
        </div>
      </div>

      <div className="rv-caption">
        {face === "front" && <p className="dim-text">{[record.artist, record.year].filter(Boolean).join(", ")}</p>}
        {face === "back" && <p className="dim-text">Prices from Discogs, refreshed daily by the vault.</p>}
        {face === "out" && (
          <>
            <h1 className="title">{record.title}</h1>
            <p className="dim-text">Side A, spinning</p>
          </>
        )}
      </div>

      <div className="bar rv-bar">
        {face === "front" && (
          <>
            <button className="btn outline" onClick={() => setFace("back")}>
              ⟲ Flip
            </button>
            <button className="btn paper grow" onClick={() => setFace("out")}>
              Take it out
            </button>
          </>
        )}
        {face === "back" && (
          <>
            <button className="btn outline" onClick={() => setFace("front")}>
              ⟲ Flip back
            </button>
            {detail && detail !== "failed" && detail.discogs_url && (
              <a className="btn outline grow" href={detail.discogs_url} target="_blank" rel="noreferrer">
                Open on Discogs ↗
              </a>
            )}
          </>
        )}
        {face === "out" && (
          <button className="btn paper grow" onClick={() => setFace("front")}>
            ← Put it back
          </button>
        )}
      </div>
    </div>
  );
}

/** The record: grooves that spin, a label cut from the cover, and a light band that stays put and moves with the tilt. */
export function Vinyl({ record, spinning }: { record: ListedRecord; spinning: boolean }) {
  return (
    <div className="vinyl" data-spinning={spinning || undefined}>
      <div className="vinyl-disc">
        <div className="vinyl-label">
          <Cover record={record} eager />
        </div>
        <span className="vinyl-hole" />
      </div>
      <span className="vinyl-sheen" />
    </div>
  );
}

const day = (iso: string) => new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short" });

function Back({ record, detail, currency }: { record: ListedRecord; detail: RecordDetail | "failed" | null; currency: string }) {
  const value = record.current_value_minor;
  const month = record.change_30d_minor;
  const was = value !== null && month !== null ? value - month : null;
  const paid = record.purchase_price_minor !== null && record.purchase_currency === currency ? record.purchase_price_minor : null;
  return (
    <div className="listing">
      <div className="listing-head">
        <span>{record.artist}</span>
        <span>{[record.catalogue_number, record.year].filter(Boolean).join(" · ")}</span>
      </div>
      <h2>{record.title}</h2>
      <p className="side">Side A · Value</p>
      <Row n="A1" label="Now" big value={value === null ? "Unpriced" : money(value, currency)} />
      <Row n="A2" label="30 days" value={month === null ? "–" : `${change(month, currency)}${was ? `  ${month >= 0 ? "+" : ""}${((month / was) * 100).toFixed(1)}%` : ""}`} />
      {detail === null && <div className="spark loading" />}
      {detail && detail !== "failed" && <Spark points={detail.valuations.slice(0, 30).map((v) => v.value_minor).reverse()} />}
      {detail === "failed" && <p className="dim-text">The price history did not load.</p>}
      <Row n="A3" label={`Paid${record.purchased_on ? ` ${record.purchased_on.slice(0, 4)}` : ""}`} value={paid === null ? "–" : `${money(paid, currency)}${value !== null ? ` (${change(value - paid, currency)})` : ""}`} />
      <p className="side">Side B · Condition and plays</p>
      <Row n="B1" label="Media" stamp={record.media_condition} />
      <Row n="B2" label="Sleeve" stamp={record.sleeve_condition} />
      <Row n="B3" label="Cheapest for sale" value={record.current_lowest_listing_minor === null ? "–" : `${money(record.current_lowest_listing_minor, currency)} · ${record.current_num_for_sale ?? 0}`} />
      <Row n="B4" label="Plays" value={`${record.play_count}${record.last_played_at ? ` · last ${day(record.last_played_at)}` : ""}`} />
    </div>
  );
}

function Row({ n, label, value, stamp, big = false }: { n: string; label: string; value?: string; stamp?: string; big?: boolean }) {
  return (
    <div className="row" data-big={big || undefined}>
      <span className="n">{n}</span>
      <span className="label">{label}</span>
      <span className="leader" />
      {stamp ? <span className="grade">{stamp}</span> : <span className="v">{value}</span>}
    </div>
  );
}

/** The price over the last month as one line; no axes, the numbers above say the rest. */
function Spark({ points }: { points: number[] }) {
  if (points.length < 2) return null;
  const lo = Math.min(...points);
  const hi = Math.max(...points);
  const path = points.map((p, i) => `${(i / (points.length - 1)) * 100},${hi === lo ? 10 : 18 - ((p - lo) / (hi - lo)) * 16}`).join(" ");
  return (
    <svg className="spark" viewBox="0 0 100 20" preserveAspectRatio="none" aria-hidden="true">
      <polyline points={path} fill="none" stroke="currentColor" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  );
}

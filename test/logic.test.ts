import { describe, expect, it } from "vitest";

import {
  barcode,
  change,
  crateOrder,
  dearest,
  DRIFT_MS,
  dividerOf,
  firstBehind,
  isShake,
  money,
  nearestFilled,
  pickDig,
  stocktake,
  TILT_RANGE_DEG,
  TILT_SMOOTH_MS,
  TiltFilter,
  valueDepth,
  wallOrder,
} from "../web/logic";
import type { ListedRecord } from "../web/types";

let nextId = 1;
function rec(over: Partial<ListedRecord> = {}): ListedRecord {
  return {
    id: nextId++,
    discogs_release_id: null,
    artist: "Artist",
    title: "Title",
    label: null,
    catalogue_number: null,
    year: null,
    format: null,
    media_condition: "VG+",
    sleeve_condition: "VG",
    purchase_price_minor: null,
    purchase_currency: null,
    purchased_on: null,
    current_value_minor: null,
    current_currency: "GBP",
    current_lowest_listing_minor: null,
    current_num_for_sale: null,
    cover_image_url: null,
    thumb_url: null,
    discogs_added_at: null,
    created_at: "2026-01-01T00:00:00Z",
    play_count: 0,
    last_played_at: null,
    change_30d_minor: null,
    ...over,
  };
}

describe("money", () => {
  it("formats minor units, with or without pence", () => {
    expect(money(841200, "GBP")).toBe("£8,412.00");
    expect(money(841249, "GBP", false)).toBe("£8,412");
  });

  it("says which way a change went with an arrow, not colour", () => {
    expect(change(620, "GBP")).toBe("▲ £6.20");
    expect(change(-200, "GBP")).toBe("▼ £2.00");
    expect(change(0, "GBP")).toBe("No change");
  });
});

describe("the crate", () => {
  it("files artists behind dividers as a shop would, ignoring a leading The", () => {
    expect(dividerOf("Delia Fane")).toBe(0); // A–D
    expect(dividerOf("Eve")).toBe(1); // E–H
    expect(dividerOf("The Larkin Brothers")).toBe(2); // I–L, not Q–T
    expect(dividerOf("Odell Park Quartet")).toBe(3); // M–P
    expect(dividerOf("Sun Ra")).toBe(4); // Q–T
    expect(dividerOf("Zola")).toBe(5); // U–Z, Y and Z included
    expect(dividerOf("4 Hero")).toBe(0);
  });

  const order = crateOrder([rec({ artist: "Zola" }), rec({ artist: "The Larkin Brothers" }), rec({ artist: "Ada" }), rec({ artist: "Mo" })]);

  it("orders A to Z by artist", () => {
    expect(order.map((r) => r.artist)).toEqual(["Ada", "The Larkin Brothers", "Mo", "Zola"]);
  });

  it("jumps to the first record behind a divider, or says there is none", () => {
    expect(firstBehind(order, 2)).toBe(1);
    expect(firstBehind(order, 4)).toBe(-1);
    expect(nearestFilled(order, 4)).toEqual({ before: 3, after: 5 });
    expect(nearestFilled(order, 1)).toEqual({ before: 0, after: 2 });
  });

  it("digs out any record but the one in front", () => {
    const picks = new Set([0.1, 0.3, 0.6, 0.9].map((r) => pickDig(5, 2, () => r)));
    expect(picks).toEqual(new Set([0, 1, 3, 4]));
    expect(pickDig(1, 0)).toBe(0);
  });
});

describe("the wall", () => {
  const cheap = rec({ current_value_minor: 500, created_at: "2026-03-01T00:00:00Z" });
  const dear = rec({ current_value_minor: 9000, created_at: "2026-01-01T00:00:00Z" });
  const mid = rec({ current_value_minor: 2000, created_at: "2026-02-01T00:00:00Z" });
  const unpriced = rec({ created_at: "2026-04-01T00:00:00Z" });
  const all = [cheap, dear, mid, unpriced];

  it("sorts by value with unpriced records last, or newest first", () => {
    expect(wallOrder(all, "value")).toEqual([dear, mid, cheap, unpriced]);
    expect(wallOrder(all, "added")).toEqual([unpriced, cheap, mid, dear]);
  });

  it("brings dearer records nearer by rank, so one outlier does not flatten the rest", () => {
    const depth = valueDepth(all);
    expect(depth.get(cheap.id)).toBe(0);
    expect(depth.get(mid.id)).toBe(0.5);
    expect(depth.get(dear.id)).toBe(1);
    expect(depth.get(unpriced.id)).toBe(0);
  });

  it("labels the dearest few", () => {
    expect(dearest(all, 2)).toEqual(new Set([dear.id, mid.id]));
  });
});

describe("tilt", () => {
  /** Runs the filter for ms in 16ms frames from time t, and returns the new time. */
  const run = (f: TiltFilter, ms: number, t = 0) => {
    for (let at = t + 16; at <= t + ms; at += 16) f.step(16, at);
    return t + ms;
  };

  it("treats however the phone is held when switched on as flat", () => {
    const f = new TiltFilter();
    f.feed(40, -12);
    run(f, 500);
    expect(f.x).toBe(0);
    expect(f.y).toBe(0);
  });

  it("follows a move smoothly rather than jumping", () => {
    const f = new TiltFilter();
    f.feed(0, 0);
    f.feed(0, TILT_RANGE_DEG / 2);
    f.step(TILT_SMOOTH_MS, 0);
    expect(f.x).toBeCloseTo(0.5 * (1 - Math.exp(-1)), 5);
    run(f, 2000);
    expect(f.x).toBeCloseTo(0.5, 3);
  });

  it("clamps at full tilt, across the ±180° seam too", () => {
    const f = new TiltFilter();
    f.feed(175, 0);
    f.feed(-175, 80); // beta moved 10°, not 350°
    run(f, 2000);
    expect(f.x).toBeCloseTo(1, 3);
    expect(f.y).toBeCloseTo(10 / TILT_RANGE_DEG, 3);
  });

  it("flags drift when pinned at the clamp, and recentring clears it", () => {
    const f = new TiltFilter();
    f.feed(0, 0);
    f.feed(0, 60);
    const t = run(f, DRIFT_MS + 100);
    expect(f.drifting(t)).toBe(true);
    f.recentre();
    run(f, 1000, t);
    expect(f.drifting(t + 1000)).toBe(false);
    expect(f.x).toBeCloseTo(0, 3);
  });

  it("counts a jolt past 1.6 g as a shake", () => {
    expect(isShake(0, 0, 9.8)).toBe(false);
    expect(isShake(12, 9, 0)).toBe(false); // 15 m/s², just under 1.6 g
    expect(isShake(12, 10, 3)).toBe(true); // 15.9 m/s²
  });
});

describe("the stocktake receipt", () => {
  const records = [
    rec({ title: "Up a lot", change_30d_minor: 1450, purchase_price_minor: 2000, purchase_currency: "GBP", play_count: 3 }),
    rec({ title: "Up a bit", change_30d_minor: 100, purchase_price_minor: 1500, purchase_currency: "GBP", play_count: 41 }),
    rec({ title: "Up some", change_30d_minor: 620, purchase_price_minor: 999, purchase_currency: "USD" }),
    rec({ title: "Up least", change_30d_minor: 50 }),
    rec({ title: "Down", change_30d_minor: -300 }),
  ];
  const collection = {
    currency: "GBP",
    total_minor: 136300,
    record_count: 24,
    daily: [
      { day: "2026-11-06", total_minor: 132520 },
      { day: "2026-12-05", total_minor: 136300 },
    ],
  };
  const slip = stocktake(records, collection, new Date(2026, 11, 5, 22, 30));

  it("prints the totals and the change since the first day of history", () => {
    expect(slip.date).toBe("Sat 5 Dec 2026");
    expect(slip.time).toBe("22:30");
    expect(slip.value).toBe("£1,363.00");
    expect(slip.since).toEqual({ label: "Since 6 Nov", change: "▲ £37.80" });
  });

  it("adds up only what was paid in the collection's currency", () => {
    expect(slip.paid).toBe("£35.00");
  });

  it("lists the three biggest risers and the most played", () => {
    expect(slip.movers.map((m) => m.title)).toEqual(["Up a lot", "Up some", "Up a bit"]);
    expect(slip.movers[0]!.change).toBe("▲ £14.50");
    expect(slip.mostPlayed).toEqual({ title: "Up a bit", plays: 41 });
    expect(slip.code).toBe("0024 1363 0512");
  });

  it("leaves out what it has no history for", () => {
    const bare = stocktake([], { ...collection, daily: [] }, new Date());
    expect(bare.since).toBeNull();
    expect(bare.paid).toBeNull();
    expect(bare.movers).toEqual([]);
    expect(bare.mostPlayed).toBeNull();
  });

  it("draws the same barcode for the same code", () => {
    const bars = barcode(slip.code);
    expect(bars).toEqual(barcode(slip.code));
    expect(bars).toHaveLength(46);
    expect(bars.every((w) => w >= 1 && w <= 3)).toBe(true);
  });
});

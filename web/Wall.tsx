/**
 * The wall: every cover in three columns, dearer records standing nearer. The whole wall turns
 * with the phone, so near covers swing further than far ones, and one glare slides across them all.
 * With tilt off it is a flat grid; depth still shows in size and shadow.
 */
import { useMemo, useRef, type CSSProperties, type RefObject } from "react";

import { Cover } from "./Cover";
import { currencyOf, dearest, money, valueDepth, type WallSort } from "./logic";
import { PriceGun } from "./parts";
import type { ListedRecord } from "./types";

const SORTS: Record<WallSort, string> = { added: "Recently added", value: "Dearest first", artist: "Artist, A to Z" };

export function Wall({
  records,
  sort,
  onSort,
  onOpen,
  scrollRef,
  currency,
}: {
  records: ListedRecord[];
  sort: WallSort;
  onSort: (s: WallSort) => void;
  onOpen: (r: ListedRecord) => void;
  scrollRef: RefObject<HTMLDivElement | null>;
  currency: string;
}) {
  const depth = useMemo(() => valueDepth(records), [records]);
  const labelled = useMemo(() => dearest(records), [records]);
  const scene = useRef<HTMLDivElement>(null);

  // Keep the vanishing point in the middle of what is on screen, not the middle of the whole list.
  const onScroll = () => {
    const s = scrollRef.current;
    if (s && scene.current) scene.current.style.perspectiveOrigin = `50% ${s.scrollTop + s.clientHeight / 2}px`;
  };

  return (
    <section className="wall" aria-label="Wall">
      <div className="wall-head">
        <label className="sort">
          Sort: {SORTS[sort]} ▾
          <select value={sort} onChange={(e) => onSort(e.target.value as WallSort)} aria-label="Sort the wall">
            {Object.entries(SORTS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span className="dim-text">Nearer = dearer</span>
      </div>
      <div className="wall-scroll" ref={scrollRef} onScroll={onScroll}>
        <div className="wall-scene" ref={scene}>
          <div className="wall-grid">
            {records.map((r) => (
              <button
                key={r.id}
                className="tile"
                data-id={r.id}
                style={{ "--d": depth.get(r.id) ?? 0 } as CSSProperties}
                onClick={() => onOpen(r)}
                aria-label={`${r.title} by ${r.artist}${r.current_value_minor === null ? "" : `, ${money(r.current_value_minor, currencyOf(r, currency))}`}`}
              >
                <Cover record={r} />
                <span className="glare" />
                {labelled.has(r.id) && <PriceGun small>{money(r.current_value_minor!, currencyOf(r, currency), false)}</PriceGun>}
              </button>
            ))}
          </div>
        </div>
      </div>
      <div className="wall-fade" />
    </section>
  );
}

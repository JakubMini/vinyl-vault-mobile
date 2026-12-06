/**
 * The crate: records stand in depth, A to Z by artist. Swipe up on the front record to flick it
 * forward, down to bring the last one back; tap the edge of the record behind to flick too (the
 * one-finger alternative). Tap the front record to lift it out. The crate's front edge is the
 * index: tap a divider to jump. Tilt moves near records more than far ones.
 */
import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type PointerEvent, type RefObject } from "react";

import { Cover } from "./Cover";
import { change, currencyOf, DIVIDERS, dividerOf, money, nearestFilled } from "./logic";
import { PriceGun } from "./parts";
import type { ListedRecord } from "./types";

export type Dig = { phase: "riffle" | "pop" | "landed"; target: number };

/** How many records stand behind the front one. */
const DEPTH = 7;
const SCENE_W = 367;
const SCENE_H = 540;

/** Scales the fixed-size scene to whatever room the screen leaves it. */
function useFit(ref: RefObject<HTMLElement | null>) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const fit = () => el.style.setProperty("--fit", String(Math.min(1.15, el.clientWidth / (SCENE_W + 12), el.clientHeight / SCENE_H)));
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
}

/** The crate's wooden front with its handle hole and the A–Z dividers. */
export function CrateFront({ active, onDivider }: { active: number | null; onDivider?: (d: number) => void }) {
  return (
    <div className="crate-front">
      <span className="handle" />
      <div className="dividers">
        {DIVIDERS.map((label, d) => (
          <button key={label} className="divider" aria-pressed={active === d} disabled={!onDivider} onClick={() => onDivider?.(d)} aria-label={`Jump to ${label}`}>
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}

export function Crate({
  order,
  index,
  onIndex,
  dig,
  onOpen,
  onDropBack,
  empty,
  onDivider,
  frontRef,
  currency,
}: {
  order: ListedRecord[];
  index: number;
  onIndex: (i: number) => void;
  dig: Dig | null;
  onOpen: (r: ListedRecord) => void;
  onDropBack: () => void;
  empty: number | null;
  onDivider: (d: number) => void;
  frontRef: RefObject<HTMLDivElement | null>;
  currency: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  useFit(stage);
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{ x: number; y: number; k: number | null; moved: boolean } | null>(null);

  const next = () => index < order.length - 1 && onIndex(index + 1);
  const prev = () => index > 0 && onIndex(index - 1);

  const landed = dig?.phase === "landed" ? dig.target : null;
  const shown = landed !== null ? order[landed] : empty === null ? order[index] : undefined;
  const position = landed ?? index;

  useEffect(() => stage.current?.style.setProperty("--drag", "0"), [index]);

  const onPointerDown = (e: PointerEvent) => {
    if (dig && dig.phase !== "landed") return;
    // The dividers are buttons of their own; capturing the pointer would swallow their click.
    if ((e.target as HTMLElement).closest(".crate-front")) return;
    const k = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset.k;
    gesture.current = { x: e.clientX, y: e.clientY, k: k === undefined ? null : Number(k), moved: false };
    stage.current?.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g || dig) return;
    const dy = e.clientY - g.y;
    if (!g.moved && Math.abs(dy) > 8) {
      g.moved = true;
      setDragging(true);
    }
    if (g.moved) stage.current?.style.setProperty("--drag", String(Math.max(-160, Math.min(160, dy))));
  };
  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    setDragging(false);
    stage.current?.style.setProperty("--drag", "0");
    if (!g) return;
    if (dig?.phase === "landed") return onDropBack();
    if (g.moved) {
      const dy = e.clientY - g.y;
      if (dy < -40) next();
      else if (dy > 40) prev();
      return;
    }
    if (g.k === 0 && order[index]) onOpen(order[index]);
    else if (g.k !== null && g.k > 0) next();
  };

  const records = [];
  if (empty === null) {
    for (let i = Math.max(0, index - 1); i <= Math.min(order.length - 1, index + DEPTH); i++) {
      const record = order[i]!;
      const k = i - index;
      const popped = dig && dig.phase !== "riffle" && i === dig.target;
      records.push(
        <div key={record.id} className={popped ? "rec popped" : "rec"} data-k={k} style={{ "--k": k, "--par": (DEPTH + 1 - Math.max(0, k)) * 2.4 } as CSSProperties}>
          <div className="rec-body" ref={k === 0 ? frontRef : undefined}>
            {k === 0 ? (
              <button
                className="rec-face"
                aria-label={`${record.title} by ${record.artist}. Lift it out`}
                // Taps are handled by the stage's pointer events; this is for the keyboard.
                onClick={(e) => e.detail === 0 && onOpen(record)}
                onKeyDown={(e) => {
                  if (e.key === "ArrowUp") next();
                  if (e.key === "ArrowDown") prev();
                }}
              >
                <Cover record={record} eager />
              </button>
            ) : (
              <div className="rec-face" aria-hidden="true">
                <Cover record={record} eager={k < 4} />
              </div>
            )}
          </div>
        </div>,
      );
    }
  }

  const activeDivider = empty ?? (shown ? dividerOf(shown.artist) : null);

  return (
    <section className="crate" data-dig={dig?.phase} aria-label="Crate">
      <div
        ref={stage}
        className="crate-stage"
        data-dragging={dragging || undefined}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          gesture.current = null;
          setDragging(false);
        }}
      >
        <div className="crate-scene">
          <div className="space">
            {empty !== null || order.length === 0 ? <DividerCard label={empty === null ? "A–Z" : DIVIDERS[empty]!} none={order.length === 0} /> : records}
            <CrateFront active={activeDivider} onDivider={onDivider} />
            {landed !== null && shown && (
              <div className="stamp" aria-hidden="true">
                <b>DUG OUT</b>
                <span>
                  {landed + 1} of {order.length}
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      {empty !== null ? (
        <EmptyCaption order={order} divider={empty} onDivider={onDivider} />
      ) : shown ? (
        <div className="caption" key={shown.id}>
          <div className="meta">
            <span>
              {shown.artist}
              {shown.year ? `, ${shown.year}` : ""}
            </span>
            <span>
              {position + 1} of {order.length}
            </span>
          </div>
          <h1 className="title">{shown.title}</h1>
          <div className="value-row">
            <PriceGun>{shown.current_value_minor === null ? "Unpriced" : money(shown.current_value_minor, currencyOf(shown, currency))}</PriceGun>
            {shown.change_30d_minor !== null && <span className="dim-text">{change(shown.change_30d_minor, currencyOf(shown, currency))} in 30 days</span>}
          </div>
        </div>
      ) : (
        <div className="caption">
          <div className="meta">
            <span>Nothing in the vault</span>
          </div>
          <h1 className="title">An empty crate</h1>
          <p className="dim-text">Records added in the vault turn up here.</p>
        </div>
      )}
    </section>
  );
}

/** What stands in the crate when a divider has nothing behind it. */
function DividerCard({ label, none }: { label: string; none: boolean }) {
  return (
    <div className="divider-card">
      <span className="divider-card-tab">{label}</span>
      <div className="divider-card-body">
        <b>{none ? "Nothing in the vault yet." : "Nothing filed here yet."}</b>
        <span>{none ? "Add records in the vault and they land here." : "Dividers stay in the crate so the index never jumps."}</span>
      </div>
    </div>
  );
}

function EmptyCaption({ order, divider, onDivider }: { order: ListedRecord[]; divider: number; onDivider: (d: number) => void }) {
  const { before, after } = nearestFilled(order, divider);
  const near = [before, after].filter((d): d is number => d !== null);
  const jump = after ?? before;
  return (
    <div className="caption">
      <div className="meta">
        <span>{near.length ? `Nearest records: ${near.map((d) => DIVIDERS[d]).join(" and ")}` : "No records yet"}</span>
      </div>
      <h1 className="title">Nothing under {DIVIDERS[divider]}</h1>
      {jump !== null && (
        <button className="btn outline" onClick={() => onDivider(jump)}>
          Jump to {DIVIDERS[jump]}
        </button>
      )}
    </div>
  );
}

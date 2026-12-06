/**
 * The crate: records stand in depth, A to Z by artist. Drag up or down to riffle through them,
 * one record per STEP of finger travel; flick and the crate keeps riffling, slowing down like a
 * scroll, until a touch stops it. Tap the edge of the record behind to move one on. Tap the front
 * record to lift it out. The crate's front edge is the index: tap a divider to jump. Tilt moves
 * near records more than far ones.
 */
import { useEffect, useLayoutEffect, useRef, type CSSProperties, type PointerEvent, type RefObject } from "react";

import { Cover } from "./Cover";
import { change, currencyOf, DIVIDERS, dividerOf, money, nearestFilled } from "./logic";
import { useReducedMotion } from "./motion";
import { PriceGun } from "./parts";
import type { ListedRecord } from "./types";

export type Dig = { phase: "riffle" | "pop" | "landed"; target: number };

/** How many records stand behind the front one. */
const DEPTH = 7;
const SCENE_W = 367;
const SCENE_H = 540;
/** Finger travel, in px, that moves the crate on by one record. */
const STEP = 40;
/** Time constant, in ms, of a flick slowing down: the same feel as a phone's own scrolling. */
const GLIDE_MS = 325;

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
  const reduced = useReducedMotion();
  const gesture = useRef<{ y: number; k: number | null; moved: boolean; from: number; stopped: boolean; samples: { y: number; t: number }[] } | null>(null);
  const glide = useRef(0);
  useEffect(() => () => cancelAnimationFrame(glide.current), []);
  // The index the crate last asked for, so a drag or glide moves on from it without waiting for a render.
  const at = useRef(index);
  at.current = index;

  const goTo = (i: number) => {
    const to = Math.max(0, Math.min(order.length - 1, i));
    if (to !== at.current) onIndex((at.current = to));
  };
  const next = () => goTo(index + 1);
  const prev = () => goTo(index - 1);

  /** Keeps riffling after a flick, `records` far in all, slowing down as it goes. */
  const flick = (records: number) => {
    if (Math.abs(records) < 0.5) return;
    const start = at.current;
    const t0 = performance.now();
    let last = start;
    const frame = (now: number) => {
      // Anything else that moved the crate meanwhile (a divider, a dig) ends the glide.
      if (at.current !== last) return (glide.current = 0);
      const done = 1 - Math.exp(-(now - t0) / GLIDE_MS);
      const pos = start + records * done;
      goTo(Math.round(pos));
      last = at.current;
      const end = pos <= 0 || pos >= order.length - 1;
      glide.current = !end && Math.abs(records * (1 - done)) > 0.5 ? requestAnimationFrame(frame) : 0;
    };
    glide.current = requestAnimationFrame(frame);
  };

  const landed = dig?.phase === "landed" ? dig.target : null;
  const shown = landed !== null ? order[landed] : empty === null ? order[index] : undefined;
  const position = landed ?? index;

  const onPointerDown = (e: PointerEvent) => {
    if (dig && dig.phase !== "landed") return;
    // The dividers are buttons of their own; capturing the pointer would swallow their click.
    if ((e.target as HTMLElement).closest(".crate-front")) return;
    const stopped = glide.current !== 0;
    cancelAnimationFrame(glide.current);
    glide.current = 0;
    const k = (e.target as HTMLElement).closest<HTMLElement>("[data-k]")?.dataset.k;
    gesture.current = { y: e.clientY, k: k === undefined ? null : Number(k), moved: false, from: at.current, stopped, samples: [{ y: e.clientY, t: e.timeStamp }] };
    stage.current?.setPointerCapture(e.pointerId);
  };
  const onPointerMove = (e: PointerEvent) => {
    const g = gesture.current;
    if (!g || dig) return;
    const dy = e.clientY - g.y;
    if (!g.moved && Math.abs(dy) > 8) g.moved = true;
    if (!g.moved) return;
    g.samples.push({ y: e.clientY, t: e.timeStamp });
    if (g.samples.length > 8) g.samples.shift();
    goTo(g.from + Math.round(-dy / STEP));
    // What the steps have not used up leans the front record, so the crate still follows the finger.
    const rest = dy + (at.current - g.from) * STEP;
    stage.current?.style.setProperty("--drag", String(Math.max(-160, Math.min(160, rest))));
  };
  const onPointerUp = (e: PointerEvent) => {
    const g = gesture.current;
    gesture.current = null;
    stage.current?.style.setProperty("--drag", "0");
    if (!g) return;
    if (dig?.phase === "landed") return onDropBack();
    if (g.moved) {
      // Speed over the last 100 ms of the drag, in px per ms; up is negative, and moves the crate on.
      const first = g.samples.find((s) => e.timeStamp - s.t <= 100) ?? g.samples[0]!;
      const v = e.timeStamp > first.t ? (e.clientY - first.y) / (e.timeStamp - first.t) : 0;
      if (!reduced) flick((-v * GLIDE_MS) / STEP);
      return;
    }
    if (g.stopped) return; // that touch only stopped a glide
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
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          gesture.current = null;
          stage.current?.style.setProperty("--drag", "0");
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

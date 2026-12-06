/** The small pieces every screen shares: the till stub, the spirit level, the divider tabs, slips. */
import { forwardRef, useRef } from "react";

import type { TiltStatus } from "./motion";

/** The collection total as the stub of a till roll. Tapping it prints the stocktake receipt. */
export const Stub = forwardRef<HTMLButtonElement, { total: string; count: string; printing?: boolean; onPrint?: () => void }>(function Stub(
  { total, count, printing = false, onPrint },
  ref,
) {
  return (
    <button ref={ref} className="stub" data-printing={printing || undefined} onClick={onPrint} disabled={!onPrint} aria-label={`${total}, ${count}. Print a stocktake`}>
      <span className="stub-slot" />
      <span className="stub-paper zigzag">
        <b>{total}</b>
        <span>{count}</span>
      </span>
    </button>
  );
});

const LEVEL_LABEL: Record<TiltStatus, string> = {
  off: "Tilt is off. Turn on tilt",
  on: "Tilt is on. Tap to recentre, hold to turn off",
  denied: "Motion access was refused",
  reduced: "Tilt is off while Reduce Motion is on",
};

/** The spirit level: its bubble follows the tilt. Tap to recentre (or switch tilt on); hold to switch it off. */
export function Level({ status, drifting, onTap, onHold }: { status: TiltStatus; drifting: boolean; onTap: () => void; onHold: () => void }) {
  const timer = useRef<number | null>(null);
  const held = useRef(false);
  const start = () => {
    held.current = false;
    timer.current = window.setTimeout(() => {
      held.current = true;
      onHold();
    }, 650);
  };
  const stop = () => {
    if (timer.current !== null) clearTimeout(timer.current);
    timer.current = null;
  };
  return (
    <button
      className="level"
      data-status={status}
      data-drift={drifting || undefined}
      aria-label={LEVEL_LABEL[status]}
      onPointerDown={start}
      onPointerUp={stop}
      onPointerLeave={stop}
      onPointerCancel={stop}
      onContextMenu={(e) => e.preventDefault()}
      onClick={() => {
        if (!held.current) onTap();
      }}
    >
      <span className="vial">
        <span className="bubble" />
      </span>
    </button>
  );
}

export type View = "crate" | "wall";

/** Crate and Wall as paper divider tabs, low down where a thumb reaches. */
export function Tabs({ view, onChange, disabled = false }: { view: View; onChange: (v: View) => void; disabled?: boolean }) {
  return (
    <div className="tabs" role="tablist" aria-label="View">
      {(["crate", "wall"] as const).map((v) => (
        <button key={v} role="tab" className="tab" aria-selected={view === v} disabled={disabled} onClick={() => view !== v && onChange(v)}>
          {v}
        </button>
      ))}
    </div>
  );
}

/** The fluoro price-gun label, the one bright thing on screen. */
export function PriceGun({ children, small = false }: { children: string; small?: boolean }) {
  return <span className={small ? "price-gun small" : "price-gun"}>{children}</span>;
}

export function ShakeIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round">
      <rect x="5" y="2" width="6" height="12" rx="1.5" />
      <path d="M2.5 5.5v5M13.5 5.5v5" />
    </svg>
  );
}

/** A paper slip under the top bar that says what just happened, then floats off. */
export function Slip({ text }: { text: string }) {
  return (
    <div className="slip" role="status" key={text}>
      {text}
    </div>
  );
}

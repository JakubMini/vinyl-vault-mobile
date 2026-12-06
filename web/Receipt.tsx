/**
 * The stocktake: tapping the till stub prints it out of the slot, line by line. Pull it down or
 * tap Tear off and it drops away. It sums up the whole collection in one place.
 */
import { useEffect, useRef, useState, type CSSProperties, type PointerEvent } from "react";

import { barcode, type Stocktake } from "./logic";

export function Receipt({ data, demo, at, reduced, onDone }: { data: Stocktake; demo: boolean; at: { left: number; top: number }; reduced: boolean; onDone: () => void }) {
  const [torn, setTorn] = useState(false);
  const drag = useRef<number | null>(null);
  const clip = useRef<HTMLDivElement>(null);
  const tearOff = useRef<HTMLButtonElement>(null);

  const tear = () => {
    if (torn) return;
    setTorn(true);
    window.setTimeout(onDone, reduced ? 0 : 340);
  };

  useEffect(() => {
    tearOff.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => e.key === "Escape" && tear();
    addEventListener("keydown", key);
    return () => removeEventListener("keydown", key);
  });

  const down = (e: PointerEvent) => {
    drag.current = e.clientY;
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
  };
  const move = (e: PointerEvent) => {
    if (drag.current !== null) clip.current?.style.setProperty("--pull", `${Math.max(0, e.clientY - drag.current) * 0.6}px`);
  };
  const up = (e: PointerEvent) => {
    const start = drag.current;
    drag.current = null;
    if (start !== null && e.clientY - start > 70) return tear();
    clip.current?.style.setProperty("--pull", "0px");
  };

  return (
    <div className="receipt-layer" data-torn={torn || undefined} role="dialog" aria-modal="true" aria-label="Stocktake">
      <div className="dim" onClick={tear} />
      <div ref={clip} className="receipt-clip" style={{ left: at.left, top: at.top } as CSSProperties} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="receipt zigzag">
          <p className="receipt-brand">Vinyl Vault</p>
          <p className="center">{demo ? "Stocktake (demo records)" : "Stocktake"}</p>
          <p className="split">
            <span>{data.date}</span>
            <span>{data.time}</span>
          </p>
          <hr />
          <p className="split">
            <span>Records</span>
            <span>{data.records}</span>
          </p>
          <p className="split strong">
            <span>Value</span>
            <span>{data.value}</span>
          </p>
          {data.since && (
            <p className="split">
              <span>{data.since.label}</span>
              <span>{data.since.change}</span>
            </p>
          )}
          {data.paid && (
            <p className="split">
              <span>Paid in total</span>
              <span>{data.paid}</span>
            </p>
          )}
          {data.movers.length > 0 && (
            <>
              <hr />
              <p className="strong">Top movers, 30 days</p>
              {data.movers.map((m) => (
                <p className="split" key={m.title}>
                  <span className="clip">{m.title}</span>
                  <span>{m.change}</span>
                </p>
              ))}
            </>
          )}
          {data.mostPlayed && (
            <>
              <hr />
              <p>Most played: {data.mostPlayed.title}</p>
              <p className="right">{data.mostPlayed.plays} plays</p>
            </>
          )}
          <hr />
          <div className="barcode" aria-hidden="true">
            {barcode(data.code).map((w, i) => (
              <span key={i} style={{ width: w, marginRight: i % 3 === 0 ? 2 : 1 }} />
            ))}
          </div>
          <p className="center">{data.code}</p>
          <p className="center">Keep this. Or don't.</p>
        </div>
      </div>
      <div className="receipt-foot">
        <p className="dim-text">Pull it down to tear it off</p>
        <button ref={tearOff} className="btn paper wide" onClick={tear}>
          Tear off
        </button>
      </div>
    </div>
  );
}

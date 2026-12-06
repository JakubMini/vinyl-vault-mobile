/** Loading and error get the same care as the crate itself. */
import { useEffect, useState, type CSSProperties } from "react";

import { CrateFront } from "./Crate";

/** Plain white company sleeves stand in for records while the vault answers, so the crate has its shape from the first frame. */
export function Loading({ loaded, total }: { loaded: number; total: number | null }) {
  return (
    <section className="crate" aria-label="Loading the crate" aria-busy="true">
      <div className="crate-stage">
        <div className="crate-scene">
          <div className="space">
            {Array.from({ length: 8 }, (_, k) => (
              <div key={k} className="rec" style={{ "--k": k, "--par": (8 - k) * 2.4 } as CSSProperties}>
                <div className="rec-body">
                  <div className="rec-face company-sleeve" style={{ animationDelay: `${k * 90}ms` }} />
                </div>
              </div>
            ))}
            <CrateFront active={null} />
          </div>
        </div>
      </div>
      <div className="caption">
        <div className="meta">
          <span>Fetching from the vault</span>
          <span>{total === null ? "" : `${loaded} of ${total}`}</span>
        </div>
        <h1 className="title">Stocking the crate</h1>
        <div className="progress" role="progressbar" aria-valuemin={0} aria-valuemax={total ?? 0} aria-valuenow={loaded}>
          <span style={{ width: total ? `${(loaded / total) * 100}%` : "12%" }} data-unknown={total === null || undefined} />
        </div>
        <p className="dim-text">The plain sleeves are placeholders until your records arrive.</p>
      </div>
    </section>
  );
}

const RETRY_S = 30;

/** A shop-door sign on a string: calm, a little funny, and clear that nothing is lost. Retries by itself every 30 seconds. */
export function ErrorSign({ signedOut, at, onRetry }: { signedOut: boolean; at: Date; onRetry: () => void }) {
  const [left, setLeft] = useState(RETRY_S);
  useEffect(() => {
    if (signedOut) return;
    const timer = window.setInterval(() => setLeft((s) => s - 1), 1000);
    return () => clearInterval(timer);
  }, [signedOut]);
  useEffect(() => {
    if (left <= 0) onRetry();
  }, [left, onRetry]);

  const time = at.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  return (
    <section className="error" aria-label="The vault is unreachable">
      <div className="sign-wrap" aria-hidden="true">
        <svg className="sign-string" viewBox="0 0 200 60">
          <circle cx="100" cy="6" r="4" fill="#A39C8E" />
          <path d="M100 6 L40 58 M100 6 L160 58" stroke="#A39C8E" strokeWidth="1.5" fill="none" />
        </svg>
        <div className="sign">
          <b>{signedOut ? "SIGNED OUT" : "BACK IN 5"}</b>
          <span>{signedOut ? "Your sign-in has run out." : "The vault isn't answering."}</span>
        </div>
      </div>
      <div className="error-copy">
        <p className="lead">Your records are safe in the vault. {signedOut ? "Sign in again to see them." : "The connection to it is down."}</p>
        {!signedOut && (
          <p className="dim-text">
            Last tried {time}. Trying again in {Math.max(0, left)} seconds.
          </p>
        )}
      </div>
      <div className="error-actions">
        {!signedOut && (
          <button className="btn paper wide" onClick={onRetry}>
            Try again
          </button>
        )}
        <button className={signedOut ? "btn paper wide" : "btn outline wide"} onClick={() => location.reload()}>
          Sign in again
        </button>
        {!signedOut && <p className="dim-text">For when the Access sign-in has run out.</p>}
      </div>
    </section>
  );
}

/** First time tilt is asked for: what it does and what it does not do, before iOS asks its own question. */
export function TiltSheet({ onEnable, onLater }: { onEnable: () => void; onLater: () => void }) {
  return (
    <div className="sheet-layer" role="dialog" aria-modal="true" aria-labelledby="tilt-title">
      <div className="dim" onClick={onLater} />
      <div className="sheet">
        <h2 id="tilt-title" className="title">Tilt to look around</h2>
        <p>The crate and the wall gain depth as you tilt the phone. However you are holding it when you switch this on counts as flat; tap the level to reset that any time.</p>
        <p className="dim-text">Motion stays on your phone. Shake to dig out a record needs it too. With Reduce Motion on, everything stays flat.</p>
        <button className="btn paper wide" onClick={onEnable} autoFocus>
          Turn on tilt
        </button>
        <button className="btn outline wide" onClick={onLater}>
          Not now
        </button>
      </div>
    </div>
  );
}

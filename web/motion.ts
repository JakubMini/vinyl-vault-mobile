/**
 * Tilt and shake. The tilt is measured from a baseline taken when it is switched on (and on every
 * recentre), smoothed and clamped by TiltFilter, and written to two CSS variables, --tx and --ty
 * (-1 to 1), once a frame. Views read those in their transforms, so tilting never re-renders React.
 * With Reduce Motion on, tilt and shake are off and every view is flat; the buttons still work.
 */
import { useCallback, useEffect, useRef, useState } from "react";

import { isShake, TiltFilter } from "./logic";

export type TiltStatus = "off" | "on" | "denied" | "reduced";

type NeedsPermission = { requestPermission?: () => Promise<"granted" | "denied"> };

const REDUCED = "(prefers-reduced-motion: reduce)";
const SHAKE_GAP_MS = 1200;

export function useReducedMotion(): boolean {
  const [reduced, setReduced] = useState(() => matchMedia(REDUCED).matches);
  useEffect(() => {
    const query = matchMedia(REDUCED);
    const update = () => setReduced(query.matches);
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);
  return reduced;
}

/** iOS asks for permission, and only from a tap; elsewhere the events just arrive. */
const asks = () => typeof DeviceOrientationEvent !== "undefined" && typeof (DeviceOrientationEvent as unknown as NeedsPermission).requestPermission === "function";

export function useMotion(onShake: () => void) {
  const reduced = useReducedMotion();
  // Remembered across visits; iOS still needs a tap to grant it again, so it starts off there.
  const [status, setStatus] = useState<TiltStatus>(() => (localStorage.getItem("tilt") === "on" && !asks() ? "on" : "off"));
  const [drifting, setDrifting] = useState(false);
  const filter = useRef(new TiltFilter());
  const shake = useRef(onShake);
  shake.current = onShake;

  const live = status === "on" && !reduced;

  useEffect(() => {
    const style = document.documentElement.style;
    const f = filter.current;
    f.reset(); // the first reading after switching on is the baseline
    style.setProperty("--tx", "0");
    style.setProperty("--ty", "0");
    setDrifting(false);
    if (!live) return;

    let last = performance.now();
    let frame = 0;
    let lastShake = 0;
    let drift = false;
    const orient = (e: DeviceOrientationEvent) => {
      if (e.beta !== null && e.gamma !== null) f.feed(e.beta, e.gamma);
    };
    const motion = (e: DeviceMotionEvent) => {
      const a = e.acceleration;
      if (!a || a.x === null || a.y === null || a.z === null) return;
      const now = performance.now();
      if (isShake(a.x, a.y, a.z) && now - lastShake > SHAKE_GAP_MS) {
        lastShake = now;
        shake.current();
      }
    };
    const tick = (now: number) => {
      f.step(now - last, now);
      last = now;
      style.setProperty("--tx", f.x.toFixed(4));
      style.setProperty("--ty", f.y.toFixed(4));
      const d = f.drifting(now);
      if (d !== drift) setDrifting((drift = d));
      frame = requestAnimationFrame(tick);
    };
    addEventListener("deviceorientation", orient);
    addEventListener("devicemotion", motion);
    frame = requestAnimationFrame(tick);
    return () => {
      removeEventListener("deviceorientation", orient);
      removeEventListener("devicemotion", motion);
      cancelAnimationFrame(frame);
    };
  }, [live]);

  /** Must run from a tap: iOS shows its permission prompt only then. */
  const enable = useCallback(async () => {
    try {
      if (asks()) {
        const answer = await (DeviceOrientationEvent as unknown as NeedsPermission).requestPermission!();
        if (answer !== "granted") return setStatus("denied");
        // Shake needs motion too; tilt works without it.
        await (DeviceMotionEvent as unknown as NeedsPermission).requestPermission?.().catch(() => "denied");
      }
      localStorage.setItem("tilt", "on");
      setStatus("on");
    } catch {
      setStatus("denied");
    }
  }, []);

  const disable = useCallback(() => {
    localStorage.setItem("tilt", "off");
    setStatus("off");
  }, []);

  const recentre = useCallback(() => {
    filter.current.recentre();
    setDrifting(false);
  }, []);

  return { status: reduced ? ("reduced" as const) : status, reduced, drifting, enable, disable, recentre };
}

export type Motion = ReturnType<typeof useMotion>;

/** A short buzz where the phone can (Android); iPhones have no vibration API on the web. */
export function buzz(pattern: number | number[], reduced: boolean): void {
  if (!reduced) navigator.vibrate?.(pattern);
}

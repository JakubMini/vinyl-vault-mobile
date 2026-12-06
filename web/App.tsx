/**
 * The phone app: loads the vault (or demo records), then shows the Crate or the Wall, with a
 * record lifted out, the stocktake receipt, or the tilt sheet on top. Every tilt or shake
 * interaction has a tap that does the same: Dig one out for shake, the level for recentre.
 */
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode, type RefObject, type TouchEvent } from "react";

import { loadVault, VaultDown, type Vault } from "./api";
import { Crate, type Dig } from "./Crate";
import { deal } from "./deal";
import { crateOrder, firstBehind, money, pickDig, stocktake, wallOrder, type WallSort } from "./logic";
import { buzz, useMotion, type Motion } from "./motion";
import { Level, ShakeIcon, Slip, Stub, Tabs, type View } from "./parts";
import { Receipt } from "./Receipt";
import { RecordView } from "./RecordView";
import { ErrorSign, Loading, TiltSheet } from "./States";
import type { ListedRecord } from "./types";
import { Wall } from "./Wall";

type Load = { state: "loading"; loaded: number; total: number | null } | { state: "error"; signedOut: boolean; at: Date } | { state: "ready"; vault: Vault };

export function App() {
  const [load, setLoad] = useState<Load>({ state: "loading", loaded: 0, total: null });
  const [slip, setSlip] = useState<{ text: string; id: number } | null>(null);
  const [sheet, setSheet] = useState(false);
  const onShake = useRef<() => void>(() => {});
  const motion = useMotion(() => onShake.current());

  const attempt = useCallback(() => {
    setLoad({ state: "loading", loaded: 0, total: null });
    loadVault((loaded, total) => setLoad({ state: "loading", loaded, total })).then(
      (vault) => setLoad({ state: "ready", vault }),
      (error: unknown) => setLoad({ state: "error", signedOut: error instanceof VaultDown && error.signedOut, at: new Date() }),
    );
  }, []);
  useEffect(attempt, [attempt]);

  const say = useCallback((text: string) => setSlip({ text, id: Date.now() }), []);
  useEffect(() => {
    if (!slip) return;
    const timer = window.setTimeout(() => setSlip(null), 2400);
    return () => clearTimeout(timer);
  }, [slip]);

  const turnOn = async () => {
    localStorage.setItem("tilt-asked", "1");
    setSheet(false);
    await motion.enable();
  };
  const level = () => {
    if (motion.status === "on") {
      motion.recentre();
      say("Levelled. This is flat now.");
    } else if (motion.status === "reduced") say("Tilt is off while Reduce Motion is on.");
    else if (motion.status === "denied") say("Motion access was refused. Allow it in Settings, then reload.");
    else if (!localStorage.getItem("tilt-asked")) setSheet(true);
    else void turnOn();
  };
  const levelHold = () => {
    if (motion.status !== "on") return level();
    motion.disable();
    say("Tilt off. Tap the level to turn it back on.");
  };
  // Two fingers anywhere recentre too, so the level is never the only way.
  const twoFingers = (e: TouchEvent) => {
    if (e.touches.length === 2 && motion.status === "on") {
      motion.recentre();
      say("Levelled. This is flat now.");
    }
  };

  const levelPill = <Level status={motion.status} drifting={motion.drifting} onTap={level} onHold={levelHold} />;

  return (
    <div className="app" onTouchStart={twoFingers}>
      {load.state === "ready" ? (
        <Collection vault={load.vault} motion={motion} level={levelPill} onLevel={level} onShake={onShake} say={say} />
      ) : (
        <>
          <div className="top">
            <Stub total="£—" count={load.state === "error" ? "offline" : "counting"} />
            {levelPill}
          </div>
          <div className="views">
            <div className="view" data-state="shown">
              {load.state === "loading" ? <Loading loaded={load.loaded} total={load.total} /> : <ErrorSign signedOut={load.signedOut} at={load.at} onRetry={attempt} />}
            </div>
          </div>
          {load.state === "loading" && (
            <div className="bar">
              <Tabs view="crate" onChange={() => {}} disabled />
              <button className="btn paper" disabled>
                <ShakeIcon /> Dig one out
              </button>
            </div>
          )}
        </>
      )}
      {sheet && <TiltSheet onEnable={() => void turnOn()} onLater={() => (localStorage.setItem("tilt-asked", "1"), setSheet(false))} />}
      {slip && <Slip key={slip.id} text={slip.text} />}
    </div>
  );
}

function Collection({
  vault,
  motion,
  level,
  onLevel,
  onShake,
  say,
}: {
  vault: Vault;
  motion: Motion;
  level: ReactNode;
  onLevel: () => void;
  onShake: RefObject<() => void>;
  say: (text: string) => void;
}) {
  const { collection, records, source } = vault;
  const currency = collection.currency;
  const order = useMemo(() => crateOrder(records), [records]);
  const [sort, setSort] = useState<WallSort>("added");
  const wall = useMemo(() => wallOrder(records, sort), [records, sort]);

  const [view, setView] = useState<View>("crate");
  const [dealing, setDealing] = useState<"toWall" | "toCrate" | null>(null);
  const [index, setIndex] = useState(0);
  const [empty, setEmpty] = useState<number | null>(null);
  const [dig, setDig] = useState<Dig | null>(null);
  const [open, setOpen] = useState<ListedRecord | null>(null);
  const [receipt, setReceipt] = useState<{ left: number; top: number } | null>(null);

  const front = useRef<HTMLDivElement>(null);
  const wallScroll = useRef<HTMLDivElement>(null);
  const stub = useRef<HTMLButtonElement>(null);
  const timers = useRef<number[]>([]);
  useEffect(() => () => timers.current.forEach(clearTimeout), []);
  const later = (ms: number, run: () => void) => timers.current.push(window.setTimeout(run, ms));

  const startDig = () => {
    if (order.length < 2) return;
    timers.current.forEach(clearTimeout);
    const target = pickDig(order.length, dig?.target ?? index);
    setEmpty(null);
    setIndex(Math.max(0, target - 1)); // it pops up from just behind the front record
    if (motion.reduced) return setDig({ phase: "landed", target });
    setDig({ phase: "riffle", target });
    buzz([8, 40, 8, 40, 8], motion.reduced);
    later(300, () => setDig({ phase: "pop", target }));
    later(720, () => {
      setDig({ phase: "landed", target });
      buzz(20, motion.reduced);
    });
  };
  onShake.current = () => {
    if (view === "crate" && !dealing && !open && !receipt) startDig();
  };

  const dropBack = () => {
    if (!dig) return;
    const r = order[dig.target]!;
    setIndex(dig.target);
    setDig(null);
    say(`Dug out ${r.title}, ${dig.target + 1} of ${order.length}`);
  };

  const jump = (d: number) => {
    setDig(null);
    const i = firstBehind(order, d);
    if (i < 0) return setEmpty(d);
    setEmpty(null);
    setIndex(i);
  };

  const switchTo = async (to: View) => {
    if (dealing || to === view) return;
    setDig(null);
    if (to === "wall" && wallScroll.current) wallScroll.current.scrollTop = 0;
    const covers = firstTiles(wallScroll.current, to === "wall");
    if (motion.reduced || !front.current || covers.length === 0) return setView(to);
    setDealing(to === "wall" ? "toWall" : "toCrate");
    await deal(to === "wall" ? "toWall" : "toCrate", front.current, covers);
    setView(to);
    setDealing(null);
  };

  const printReceipt = () => {
    const r = stub.current?.getBoundingClientRect();
    if (r) setReceipt({ left: r.left + 8, top: r.top + 3 });
  };

  const stateOf = (v: View) => (view === v ? (dealing ? "leaving" : "shown") : "hidden");
  const landed = dig?.phase === "landed";

  return (
    <>
      <div className="top">
        <Stub
          ref={stub}
          total={money(collection.total_minor, currency, false)}
          count={`${collection.record_count} records${source === "demo" ? " · demo" : ""}`}
          printing={receipt !== null}
          onPrint={printReceipt}
        />
        {level}
      </div>

      <div className="views">
        <div className="view" data-state={stateOf("crate")} inert={view !== "crate" || undefined}>
          <Crate
            order={order}
            index={index}
            onIndex={(i) => {
              setEmpty(null);
              setIndex(i);
            }}
            dig={dig}
            onOpen={setOpen}
            onDropBack={dropBack}
            empty={empty}
            onDivider={jump}
            frontRef={front}
            currency={currency}
          />
        </div>
        <div className="view" data-state={stateOf("wall")} inert={view !== "wall" || undefined}>
          <Wall records={wall} sort={sort} onSort={setSort} onOpen={setOpen} scrollRef={wallScroll} currency={currency} />
        </div>
      </div>

      <div className="bar">
        {landed ? (
          <>
            <button className="btn outline" onClick={startDig}>
              Keep digging
            </button>
            <button
              className="btn paper grow"
              onClick={() => {
                setOpen(order[dig.target]!);
                setIndex(dig.target);
                setDig(null);
              }}
            >
              Look closer
            </button>
          </>
        ) : (
          <>
            <Tabs view={view} onChange={(v) => void switchTo(v)} disabled={dealing !== null} />
            {view === "crate" && (
              <button className="btn paper" onClick={startDig} disabled={dig !== null || order.length < 2}>
                <ShakeIcon /> Dig one out
              </button>
            )}
          </>
        )}
      </div>

      {open && <RecordView record={open} source={source} currency={currency} motion={motion} onLevel={onLevel} onClose={() => setOpen(null)} />}
      {receipt && <Receipt data={stocktake(records, collection, new Date())} demo={source === "demo"} at={receipt} reduced={motion.reduced} onDone={() => setReceipt(null)} />}
    </>
  );
}

/** The dozen covers the deal animates: the top of the wall going in, the ones on screen coming out. */
function firstTiles(scroller: HTMLElement | null, fromTop: boolean): Element[] {
  if (!scroller) return [];
  const tiles = [...scroller.querySelectorAll(".tile")];
  if (fromTop) return tiles.slice(0, 12);
  const box = scroller.getBoundingClientRect();
  return tiles
    .filter((t) => {
      const r = t.getBoundingClientRect();
      return r.bottom > box.top && r.top < box.bottom;
    })
    .slice(0, 12);
}

"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ArrowLeft, RotateCcw, Shuffle, Sparkles } from "lucide-react";
import { haptic } from "@/lib/haptics";
import { useCarrySound } from "../use-carry-sound";
import { CubeBody } from "./cube-body";
import { Celebration } from "./celebration";
import {
  FACES,
  IDENTITY,
  apply,
  inverse,
  mul,
  paint,
  pieces,
  rot,
  solved,
  turn,
  type Mat,
  type Move,
  type Vec,
} from "./geometry";

/*
 * The mirror cube, yours to solve. It arrives shuffled; drag across a face to
 * turn that layer, drag the space around it to look round it. The clock
 * starts with your first turn. Solve it and it throws a handful of its own
 * tiles in the air; give up and it solves itself while you watch.
 */

type Phase = "shuffling" | "playing" | "solved" | "helping" | "helped";
type Queued = Move & { dur: number; kind: "shuffle" | "turn" | "undo" | "help" };

const BEST = "carry-cube-best";

const cross = (a: Vec, b: Vec): Vec => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const AXES: Vec[] = [
  [1, 0, 0],
  [0, 1, 0],
  [0, 0, 1],
];

function shuffleMoves(n: number): Move[] {
  const moves: Move[] = [];
  let prev = -1;
  while (moves.length < n) {
    const axis = Math.floor(Math.random() * 3);
    if (axis === prev) continue;
    prev = axis;
    moves.push({ axis, layer: Math.floor(Math.random() * 3) - 1, dir: Math.random() < 0.5 ? -1 : 1 });
  }
  return moves;
}

function clock(ms: number) {
  const s = Math.floor(ms / 1000);
  return `${String(Math.floor(s / 60)).padStart(2, "0")}:${String(s % 60).padStart(2, "0")}.${Math.floor((ms % 1000) / 100)}`;
}

function readBest() {
  try {
    const v = Number(localStorage.getItem(BEST));
    return v > 0 ? v : null;
  } catch {
    return null;
  }
}

export function CubeGame({ onClose }: { onClose: () => void }) {
  const [size, setSize] = useState(0);
  const [phase, setPhase] = useState<Phase>("shuffling");
  const [moves, setMoves] = useState(0);
  const [result, setResult] = useState<{ ms: number; moves: number; best: boolean } | null>(null);
  const [best, setBest] = useState<number | null>(null);
  const [burst, setBurst] = useState<{ x: number; y: number } | null>(null);
  const sound = useCarrySound();

  const stageRef = useRef<HTMLDivElement>(null);
  const cubeRef = useRef<HTMLDivElement>(null);
  const viewRef = useRef<HTMLDivElement>(null);
  const timeRef = useRef<HTMLSpanElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const pieceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const faceRefs = useRef<(HTMLDivElement | null)[]>([]);

  const { core, list } = useMemo(() => pieces(size || 200), [size]);
  const phaseRef = useRef<Phase>("shuffling");

  const s = useRef({
    mats: [] as Mat[],
    /** every turn since it was last a cube, so it can always find its way back */
    applied: [] as Move[],
    /** the player's own turns since the shuffle, for undo */
    history: [] as Move[],
    queue: [] as Queued[],
    move: null as (Queued & { t: number }) | null,
    pitch: 52,
    yaw: 45,
    yawVel: 0,
    pitchVel: 0,
    startedAt: 0,
    helpNext: false,
    shades: [] as number[],
  });

  const go = useCallback((p: Phase) => {
    phaseRef.current = p;
    setPhase(p);
  }, []);

  const shuffle = useCallback(() => {
    const st = s.current;
    let next = shuffleMoves(20);
    // never hand over a cube that happens to be solved already
    while (solved(next.reduce((m, mv) => turn(m, list, mv), st.mats), list)) next = shuffleMoves(20);
    st.queue = next.map((m) => ({ ...m, dur: 0.085, kind: "shuffle" as const }));
    st.history = [];
    st.startedAt = 0;
    st.yawVel = 520;
    setMoves(0);
    setResult(null);
    if (timeRef.current) timeRef.current.textContent = clock(0);
    go("shuffling");
  }, [go, list]);

  // sized to the screen, shuffled on arrival
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const fit = () => {
      const r = el.getBoundingClientRect();
      setSize(Math.round(Math.max(150, Math.min(380, Math.min(r.width * 0.46, r.height * 0.4)))));
    };
    fit();
    const ro = new ResizeObserver(fit);
    ro.observe(el);
    setBest(readBest());
    closeRef.current?.focus({ preventScroll: true });
    return () => ro.disconnect();
  }, []);

  useEffect(() => {
    if (!size) return;
    const st = s.current;
    if (!st.mats.length) {
      st.mats = list.map(() => IDENTITY);
      shuffle();
    }
    st.shades = [];
  }, [size, list, shuffle]);

  const celebrate = useCallback(() => {
    const st = s.current;
    const ms = performance.now() - st.startedAt;
    const prev = readBest();
    const isBest = prev === null || ms < prev;
    if (isBest) {
      try {
        localStorage.setItem(BEST, String(Math.round(ms)));
      } catch {}
      setBest(ms);
    }
    setResult({ ms, moves: st.history.length, best: isBest && prev !== null });
    // a cube again: nothing left to walk back
    st.applied = [];
    go("solved");
    st.yawVel = 640;
    haptic("success");
    sound.play("chime", { volume: 0.8 });
    const r = cubeRef.current?.getBoundingClientRect();
    if (r && !window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      setBurst({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
  }, [go, sound]);

  // the frame loop: turns, the view drifting to rest, the clock
  useEffect(() => {
    if (!size) return;
    const st = s.current;
    let raf = 0;
    let last = 0;

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;

      if (st.move) {
        st.move.t = Math.min(1, st.move.t + dt / st.move.dur);
        if (st.move.t >= 1) {
          const m = st.move;
          st.move = null;
          st.mats = turn(st.mats, list, m);
          if (m.kind === "undo" || m.kind === "help") st.applied.pop();
          else st.applied.push({ axis: m.axis, layer: m.layer, dir: m.dir });

          if (m.kind === "turn" && phaseRef.current === "playing" && solved(st.mats, list)) celebrate();
          if (!st.queue.length) {
            if (m.kind === "shuffle") go("playing");
            if (m.kind === "help") {
              st.applied = [];
              go("helped");
            }
          }
        }
      }
      if (!st.move && !st.queue.length && st.helpNext) {
        st.helpNext = false;
        st.queue = inverse(st.applied).map((m) => ({ ...m, dur: 0.15, kind: "help" as const }));
        if (!st.queue.length) go("helped");
      }
      if (!st.move && st.queue.length) {
        st.move = { ...st.queue.shift()!, t: 0 };
        // every turn ticks, softly; the shuffle's quick ones quieter still
        const k = st.move.kind;
        sound.play("twist", {
          volume: k === "turn" ? 0.55 : k === "shuffle" ? 0.22 : 0.32,
          rate: 0.9 + Math.random() * 0.2,
        });
      }

      // let go of a spin and it slows to a stop
      st.yaw += st.yawVel * dt;
      st.pitch = Math.max(-20, Math.min(140, st.pitch + st.pitchVel * dt));
      const drag = Math.exp(-dt * 3.2);
      st.yawVel *= drag;
      st.pitchVel *= drag;

      if (viewRef.current) viewRef.current.style.transform = `rotateX(${st.pitch}deg) rotateZ(${st.yaw}deg)`;
      paint({
        view: mul(rot(0, (st.pitch * Math.PI) / 180), rot(2, (st.yaw * Math.PI) / 180)),
        mats: st.mats,
        turning: st.move,
        list,
        core,
        pieceEls: pieceRefs.current,
        faceEls: faceRefs.current,
        shades: st.shades,
        step: 1,
      });

      if (st.startedAt && phaseRef.current === "playing" && timeRef.current)
        timeRef.current.textContent = clock(now - st.startedAt);

      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [size, list, core, celebrate, go, sound]);

  /** queue one of the player's turns */
  const play = useCallback((m: Move) => {
    const st = s.current;
    if (phaseRef.current !== "playing" || st.queue.length > 1) return;
    if (!st.startedAt) st.startedAt = performance.now();
    st.history.push(m);
    st.queue.push({ ...m, dur: 0.2, kind: "turn" });
    setMoves(st.history.length);
    haptic("notch");
  }, []);

  const undo = useCallback(() => {
    const st = s.current;
    if (phaseRef.current !== "playing" || st.queue.length || !st.history.length) return;
    const m = st.history.pop()!;
    st.queue.push({ ...m, dir: -m.dir, dur: 0.16, kind: "undo" });
    setMoves(st.history.length);
    haptic("tick");
  }, []);

  const help = useCallback(() => {
    if (phaseRef.current !== "playing") return;
    // what is already moving finishes first; then every turn is walked back
    s.current.helpNext = true;
    go("helping");
    haptic("select");
  }, [go]);

  // keys: esc to leave, ⌘Z / ctrl-Z to undo, arrows to look round
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        e.stopPropagation();
        onClose();
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        undo();
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        e.stopPropagation();
        const st = s.current;
        if (e.key === "ArrowLeft") st.yawVel += 240;
        if (e.key === "ArrowRight") st.yawVel -= 240;
        if (e.key === "ArrowUp") st.pitchVel -= 200;
        if (e.key === "ArrowDown") st.pitchVel += 200;
      }
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [onClose, undo]);

  // a drag on a face turns its layer; a drag anywhere else looks round the cube
  const gesture = useRef<{ id: number; x: number; y: number; lx: number; lt: number; piece: number; face: number; orbit: boolean; done: boolean } | null>(null);

  const pick = (piece: number, face: number, dx: number, dy: number): Move | null => {
    const st = s.current;
    // judge against the cube as it will be once queued turns land
    const ahead = (st.move ? [st.move as Move] : []).concat(st.queue);
    const mats = ahead.reduce((m, mv) => turn(m, list, mv), st.mats);
    const m = mats[piece];
    const p = list[piece];
    const f = FACES[face];
    const n = apply(m, f.n).map(Math.round) as Vec;
    const half = f.n.map((c, a) => (c * p.dims[a]) / 2) as Vec;
    const at = apply(m, [p.offset[0] + half[0], p.offset[1] + half[1], p.offset[2] + half[2]]);
    const view = mul(rot(0, (st.pitch * Math.PI) / 180), rot(2, (st.yaw * Math.PI) / 180));
    const len = Math.hypot(dx, dy);
    let bestMove: Move | null = null;
    let bestScore = 0.35;
    AXES.forEach((axis, a) => {
      if (n[a] !== 0) return;
      const v = apply(view, cross(axis, at));
      const sl = Math.hypot(v[0], v[1]);
      if (sl < 1e-6) return;
      const score = (v[0] * dx + v[1] * dy) / (sl * len);
      if (Math.abs(score) > bestScore) {
        bestScore = Math.abs(score);
        bestMove = { axis: a, layer: Math.round(apply(m, p.grid)[a]), dir: score > 0 ? 1 : -1 };
      }
    });
    return bestMove;
  };

  const onPointerDown = (e: React.PointerEvent) => {
    if (e.button > 0) return;
    const face = (e.target as Element).closest<HTMLElement>("[data-face]");
    gesture.current = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      lx: e.clientX,
      lt: performance.now(),
      piece: face ? Number(face.dataset.piece) : -1,
      face: face ? Number(face.dataset.face) : -1,
      orbit: !face || phaseRef.current !== "playing",
      done: false,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
    s.current.yawVel = 0;
    s.current.pitchVel = 0;
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const g = gesture.current;
    if (!g || g.id !== e.pointerId) return;
    const st = s.current;
    const now = performance.now();
    if (g.orbit) {
      const dx = e.clientX - g.lx;
      const dy = e.clientY - (g.y + 0);
      const dt = Math.max(0.008, (now - g.lt) / 1000);
      st.yaw -= dx * 0.45;
      st.yawVel = (-dx * 0.45) / dt;
      st.pitch = Math.max(-20, Math.min(140, st.pitch - dy * 0.35));
      st.pitchVel = (-dy * 0.35) / dt;
      g.lx = e.clientX;
      g.y = e.clientY;
      g.lt = now;
      return;
    }
    if (g.done) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (Math.hypot(dx, dy) < 10) return;
    const m = pick(g.piece, g.face, dx, dy);
    g.done = true;
    if (m) play(m);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    if (gesture.current?.id === e.pointerId) gesture.current = null;
  };

  const button =
    "tactile flex h-9 items-center gap-2 rounded-full px-4 font-mono text-[11px] text-muted transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-40";

  return (
    <motion.div
      role="dialog"
      aria-modal="true"
      aria-label="Solve the mirror cube"
      className="desk fixed inset-0 z-[60] flex flex-col overflow-hidden select-none"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.35 }}
    >
      <div className="desk-grain pointer-events-none absolute inset-0" aria-hidden />

      {/* top: the way out, and the clock */}
      <div className="relative z-10 flex items-start justify-between p-4 sm:p-6">
        <button ref={closeRef} type="button" onClick={onClose} className="tactile group flex h-9 items-center gap-1.5 rounded-full pr-4 pl-3 font-mono text-[12px] text-muted transition-colors hover:text-foreground">
          <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
          Desk
        </button>
        <div className="text-right">
          <span ref={timeRef} className="block font-mono text-[22px] leading-none tabular-nums tracking-tight sm:text-[28px]">
            {clock(0)}
          </span>
          <span className="mt-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-faint tabular-nums">
            {moves} {moves === 1 ? "turn" : "turns"}
            {best ? ` · best ${clock(best)}` : ""}
          </span>
        </div>
      </div>

      {/* the cube, and the room to drag round it */}
      <div
        ref={stageRef}
        className="relative flex flex-1 cursor-grab items-center justify-center active:cursor-grabbing"
        style={{ touchAction: "none" }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
      >
        {size > 0 && (
          <motion.div
            ref={cubeRef}
            className="relative"
            style={{ width: size, height: size, perspective: size * 6, transformStyle: "preserve-3d" }}
            initial={false}
            // makes room for the result underneath
            animate={phase === "solved" || phase === "helped" ? { y: -size * 0.2, scale: 0.84 } : { y: 0, scale: 1 }}
            transition={{ type: "spring", stiffness: 160, damping: 22 }}
          >
            <div className="absolute inset-0" style={{ transformStyle: "preserve-3d" }}>
              <CubeBody
                size={size}
                list={list}
                core={core}
                view="rotateX(52deg) rotateZ(45deg)"
                viewRef={viewRef}
                pieceRefs={pieceRefs}
                faceRefs={faceRefs}
                interactive
              />
            </div>
          </motion.div>
        )}

        {/* what happened, over the cube */}
        <AnimatePresence>
          {(phase === "solved" || phase === "helped") && (
            <motion.div
              className="pointer-events-none absolute inset-x-0 bottom-[4%] flex flex-col items-center text-center"
              initial={{ opacity: 0, y: 14 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: 8 }}
              transition={{ duration: 0.5, delay: phase === "solved" ? 0.35 : 0.1, ease: [0.22, 1, 0.36, 1] }}
            >
              {phase === "solved" && result ? (
                <>
                  {result.best && (
                    <span className="mb-3 rounded-full border border-edge-strong px-2.5 py-1 font-mono text-[10px] uppercase tracking-[0.16em] text-foreground">
                      New best
                    </span>
                  )}
                  <p className="font-serif text-[56px] leading-none tracking-tight sm:text-[72px]">Solved.</p>
                  <p className="mt-3 font-mono text-[12px] text-muted tabular-nums">
                    {clock(result.ms)} · {result.moves} turns
                  </p>
                </>
              ) : (
                <>
                  <p className="font-serif text-[44px] leading-none tracking-tight italic sm:text-[56px]">There it is.</p>
                  <p className="mt-3 font-mono text-[12px] text-muted">Your turn next time.</p>
                </>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* bottom: how to play, and what you can do */}
      <div className="relative z-10 flex flex-col items-center gap-4 px-4 pt-2 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:pb-8">
        <p className="text-center font-mono text-[10px] uppercase tracking-[0.16em] text-faint" aria-live="polite">
          {phase === "shuffling"
            ? "Shuffling…"
            : phase === "helping"
              ? "Watch closely"
              : phase === "playing"
                ? "Drag a face to turn it · drag around it to look"
                : phase === "solved"
                  ? "A cube again"
                  : "Make it a cube again"}
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          {phase === "solved" || phase === "helped" ? (
            <>
              <button type="button" onClick={shuffle} className="tactile-primary flex h-9 items-center gap-2 rounded-full px-4 font-mono text-[11px]">
                <Shuffle className="size-3.5" />
                Shuffle again
              </button>
              <button type="button" onClick={onClose} className={button}>
                Back to the desk
              </button>
            </>
          ) : (
            <>
              <button type="button" onClick={undo} disabled={phase !== "playing" || moves === 0} className={button}>
                <RotateCcw className="size-3.5" />
                Undo
              </button>
              <button type="button" onClick={shuffle} disabled={phase !== "playing"} className={button}>
                <Shuffle className="size-3.5" />
                Shuffle
              </button>
              <button type="button" onClick={help} disabled={phase !== "playing"} className={button}>
                <Sparkles className="size-3.5" />
                Solve it for me
              </button>
            </>
          )}
        </div>
      </div>

      {burst && <Celebration x={burst.x} y={burst.y} onDone={() => setBurst(null)} />}
    </motion.div>
  );
}

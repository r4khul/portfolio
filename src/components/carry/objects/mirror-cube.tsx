"use client";

import { useEffect, useMemo, useRef } from "react";
import { CubeBody } from "../cube/cube-body";
import { IDENTITY, TILT, TURN, inverse, mul, paint, pieces, rot, scramble, turn, type Move } from "../cube/geometry";

/*
 * A 3×3 mirror cube, built from 27 pieces in CSS 3D. Each layer is cut at a
 * different depth, so a turn changes the cube's shape rather than its colours.
 * Every face is lit by where it points: chrome tiles on black plastic,
 * catching the room's light.
 *
 * Lying on the desk it is solved and seen from the top. Picked up, it tips
 * over to show three faces and starts scrambling and solving itself; put down,
 * it solves itself on the way back. With `spin` it also turns slowly, for the
 * little one that sits on my photo.
 */

/** a fixed shape for when nothing should move */
const STILL: Move[] = [
  { axis: 2, layer: 1, dir: 1 },
  { axis: 0, layer: 1, dir: -1 },
  { axis: 1, layer: -1, dir: 1 },
];

export function MirrorCube({
  size,
  open,
  spin = false,
  label = "A 3×3 mirror cube",
}: {
  size: number;
  /** tipped over, showing three faces, and turning */
  open: boolean;
  spin?: boolean;
  label?: string;
}) {
  const { core, list } = useMemo(() => pieces(size), [size]);
  const viewRef = useRef<HTMLDivElement>(null);
  const pieceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const faceRefs = useRef<(HTMLDivElement | null)[]>([]);
  const openRef = useRef(open);
  const kick = useRef<() => void>(() => {});

  const state = useRef({
    mats: list.map(() => IDENTITY),
    view: open ? 1 : 0,
    turn: 0,
    move: null as (Move & { t: number; dur: number }) | null,
    queue: [] as Move[],
    applied: [] as Move[],
    solving: false,
    wait: 0.6,
    shades: [] as number[],
  });

  useEffect(() => {
    openRef.current = open;
    kick.current();
  }, [open]);

  useEffect(() => {
    const s = state.current;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let last = 0;
    let visible = true;

    const draw = () => {
      const pitch = TILT * s.view;
      const yaw = TURN * s.view + s.turn;
      if (viewRef.current) viewRef.current.style.transform = `rotateX(${pitch}deg) rotateZ(${yaw}deg)`;
      paint({
        view: mul(rot(0, (pitch * Math.PI) / 180), rot(2, (yaw * Math.PI) / 180)),
        mats: s.mats,
        turning: s.move,
        list,
        core,
        pieceEls: pieceRefs.current,
        faceEls: faceRefs.current,
        shades: s.shades,
        step: size < 48 ? 2.5 : 0.8,
      });
    };

    const tick = (now: number) => {
      const dt = last ? Math.min(0.05, (now - last) / 1000) : 0;
      last = now;
      const playing = openRef.current && !reduce;
      const want = openRef.current ? 1 : 0;

      if (!visible) {
        raf = requestAnimationFrame(tick);
        return;
      }

      s.view = reduce ? want : s.view + (want - s.view) * (1 - Math.exp(-dt * 5));
      if (Math.abs(want - s.view) < 0.0005) s.view = want;
      if (spin && !reduce) s.turn = (s.turn + dt * 14) % 360;

      if (reduce) {
        // no turning: a fixed, already-shaped cube when held, solved when put down
        const shaped = openRef.current;
        if (shaped !== s.applied.length > 0) {
          s.mats = list.map(() => IDENTITY);
          s.applied = shaped ? STILL.slice() : [];
          if (shaped) STILL.forEach((m) => (s.mats = turn(s.mats, list, m)));
        }
      } else {
        // put down mid-scramble: drop what is left of it and solve from here
        if (!playing && !s.solving) s.queue = [];

        if (s.move) {
          s.move.t = Math.min(1, s.move.t + dt / s.move.dur);
          if (s.move.t >= 1) {
            const m = s.move;
            s.move = null;
            s.mats = turn(s.mats, list, m);
            if (s.solving) s.applied.pop();
            else s.applied.push(m);
            if (!s.queue.length) s.wait = s.solving ? 1.5 : 0.55;
          }
        } else if (s.queue.length) {
          const m = s.queue.shift()!;
          s.move = { ...m, t: 0, dur: playing ? 0.42 : 0.16 };
        } else if (s.applied.length && !playing) {
          s.solving = true;
          s.queue = inverse(s.applied);
        } else if (playing) {
          if (s.wait > 0) s.wait -= dt;
          else if (s.applied.length) {
            s.solving = true;
            s.queue = inverse(s.applied);
          } else {
            s.solving = false;
            s.queue = scramble();
          }
        }
      }

      draw();

      const still = !playing && !s.move && !s.queue.length && (reduce || !s.applied.length) && s.view === want && !spin;
      if (still) {
        raf = 0;
        last = 0;
        return;
      }
      raf = requestAnimationFrame(tick);
    };

    kick.current = () => {
      if (!raf) raf = requestAnimationFrame(tick);
    };

    // the little one on the home page rests while it is scrolled away
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (viewRef.current) io.observe(viewRef.current);

    s.shades = [];
    draw();
    kick.current();
    return () => {
      cancelAnimationFrame(raf);
      raf = 0;
      io.disconnect();
      kick.current = () => {};
    };
  }, [core, list, spin, size]);

  const v0 = open ? 1 : 0;

  return (
    <div className="relative" style={{ width: size, height: size, transformStyle: "preserve-3d" }} role="img" aria-label={label}>
      <CubeBody
        size={size}
        list={list}
        core={core}
        view={`rotateX(${TILT * v0}deg) rotateZ(${TURN * v0}deg)`}
        viewRef={viewRef}
        pieceRefs={pieceRefs}
        faceRefs={faceRefs}
      />
    </div>
  );
}

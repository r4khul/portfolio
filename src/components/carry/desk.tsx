"use client";

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import type { CSSProperties, ReactNode } from "react";
import Link from "next/link";
import { AnimatePresence, MotionConfig, motion, useAnimationFrame, useSpring } from "motion/react";
import { ArrowLeft, Sparkles } from "lucide-react";
import { carry, type CarryId, type CarryItem } from "@/data/carry";
import { ThemeToggle } from "@/components/site/theme-toggle";
import { useAudioFeedback } from "@/lib/hooks/use-audio-feedback";
import { haptic } from "@/lib/haptics";
import { useCarrySound } from "./use-carry-sound";
import { MacBook } from "./objects/macbook";
import { Pixel } from "./objects/pixel";
import { Buds } from "./objects/buds";
import { Casio } from "./objects/casio";
import { MirrorCube } from "./objects/mirror-cube";
import { DetailPanel } from "./detail-panel";
import { CubeGame } from "./cube/cube-game";
import "./carry.css";

type Placement = {
  /** the room it needs once picked up and opened, in cm */
  fit: { w: number; h: number };
  /** moves the picked-up object so what it opens into sits centred, in cm */
  lift: number;
  /** perspective distance, in multiples of the object's width */
  depth: number;
  shadow: { inset: string; radius: string };
};

const PLACEMENT: Record<CarryId, Placement> = {
  "macbook-air-m5": { fit: { w: 31, h: 36 }, lift: 4.6, depth: 2.4, shadow: { inset: "1.5%", radius: "3.4% / 4.8%" } },
  "pixel-10a": { fit: { w: 8.5, h: 16.6 }, lift: 0, depth: 5, shadow: { inset: "1.5%", radius: "15.5% / 7.4%" } },
  "nord-buds-3-pro": { fit: { w: 8.6, h: 10.2 }, lift: 1.3, depth: 5, shadow: { inset: "8% 3% 1%", radius: "46% / 52%" } },
  "casio-ae-1200whd": { fit: { w: 7.6, h: 12.6 }, lift: 0, depth: 5, shadow: { inset: "15% 11%", radius: "26%" } },
  "mirror-cube": { fit: { w: 10.5, h: 10.5 }, lift: 0, depth: 7, shadow: { inset: "2%", radius: "4%" } },
};

/*
 * Two ways to lay the desk out, in cm of the real things. Everything sits
 * square to the edge, a few centimetres apart, centred on a shared line:
 *
 *   row     the laptop, the phone, the watch over the buds, then the
 *           cube, every column centred on the laptop's middle
 *   stack   the laptop, with the phone, the watch and the buds over the
 *           cube evenly spaced beneath it
 *
 * Whichever lets the things be drawn larger on the screen at hand wins, so
 * every aspect ratio gets a desk that fills it calmly.
 */
type Spot = { x: number; y: number; r: number };
type Composition = { w: number; h: number; spots: Record<CarryId, Spot> };

const COMPOSITIONS: Composition[] = [
  {
    w: 59.21,
    h: 21.5,
    spots: {
      "macbook-air-m5": { x: 15.205, y: 10.75, r: 180 },
      "pixel-10a": { x: 37.26, y: 10.75, r: 0 },
      "casio-ae-1200whd": { x: 47.21, y: 6.755, r: 0 },
      "nord-buds-3-pro": { x: 47.21, y: 16.805, r: 0 },
      "mirror-cube": { x: 56.36, y: 10.75, r: 0 },
    },
  },
  {
    w: 30.41,
    h: 40.09,
    spots: {
      "macbook-air-m5": { x: 15.205, y: 10.75, r: 180 },
      "pixel-10a": { x: 3.65, y: 32.395, r: 0 },
      "casio-ae-1200whd": { x: 15.755, y: 32.395, r: 0 },
      "nord-buds-3-pro": { x: 27.31, y: 28.745, r: 0 },
      "mirror-cube": { x: 27.31, y: 35.59, r: 0 },
    },
  },
];

const TOP_BAR = 64;

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** where everything goes on a screen of this size, on the desk and picked up */
function layoutFor(w: number, h: number, sheet: number | null) {
  // landscape screens keep the title bottom left and the details in a column on the right;
  // portrait ones put the title on top and the details in a sheet at the bottom
  const landscape = w >= 640 && w / h >= 1.2;
  const compact = h < 560;
  const pad = clamp(w * 0.05, 20, 72);

  const top = TOP_BAR + (landscape ? 8 : 132);
  const bottom = landscape ? (compact ? 104 : 156) : 48;
  const region = { x: pad, y: top, w: w - pad * 2, h: Math.max(120, h - top - bottom) };

  let best = COMPOSITIONS[0];
  let fit = 0;
  for (const c of COMPOSITIONS) {
    const s = Math.min(region.w / c.w, region.h / c.h);
    if (s > fit) [best, fit] = [c, s];
  }
  const cmDesk = Math.min(fit * 0.94, Math.max(20, h / 45));
  const origin = {
    x: region.x + (region.w - best.w * cmDesk) / 2,
    y: region.y + (region.h - best.h * cmDesk) / 2,
  };
  const desk = (id: CarryId) => {
    const s = best.spots[id];
    return { x: origin.x + s.x * cmDesk, y: origin.y + s.y * cmDesk, r: s.r };
  };

  // picked up: the object takes what the details leave free. The sheet is as
  // tall as what it holds, up to a point, and scrolls beyond that
  const panel = { w: clamp(w * 0.3, 260, 360), right: clamp(w * 0.05, 20, 72) };
  const sheetMax = Math.round(Math.min(h * 0.62, h - TOP_BAR - 160));
  const sheetUsed = Math.min(sheet ?? h * 0.5, sheetMax);
  const stage = landscape
    ? { x: pad, y: TOP_BAR, w: w - panel.w - panel.right - pad * 2, h: h - TOP_BAR - 24 }
    : { x: 20, y: TOP_BAR, w: w - 40, h: Math.max(120, h - TOP_BAR - sheetUsed - 8) };
  const centre = { x: stage.x + stage.w / 2, y: stage.y + stage.h / 2 };
  const room = { w: stage.w * 0.9, h: stage.h * 0.88 };

  return { w, h, pad, landscape, compact, cmDesk, desk, stage, centre, room, panel, sheetMax };
}

type Layout = ReturnType<typeof layoutFor>;

const IDS = carry.map((c) => c.id);
const FLIGHT = { type: "spring", stiffness: 70, damping: 17, mass: 1.1 } as const;

function useScene() {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setSize({ w: e.contentRect.width, h: e.contentRect.height }));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

function ObjectFor({ item, cm, open }: { item: CarryItem; cm: number; open: boolean }) {
  switch (item.id) {
    case "macbook-air-m5":
      return <MacBook cm={cm} open={open} />;
    case "pixel-10a":
      return <Pixel width={item.size.w * cm} open={open} />;
    case "nord-buds-3-pro":
      return <Buds width={item.size.w * cm} open={open} />;
    case "casio-ae-1200whd":
      return <Casio width={item.size.w * cm} open={open} />;
    case "mirror-cube":
      return <MirrorCube size={item.size.w * cm} open={open} />;
  }
}

export function Desk() {
  const [sceneRef, size] = useScene();
  const [selected, setSelected] = useState<CarryId | null>(null);
  const [hovered, setHovered] = useState<CarryId | null>(null);
  // the cube, opened up for the reader to solve
  const [game, setGame] = useState(false);
  // things are set down one after another on arrival, then move freely
  const [landed, setLanded] = useState(false);
  const { playClick } = useAudioFeedback();
  const sound = useCarrySound();
  const selectedRef = useRef<CarryId | null>(null);

  const ready = size !== null;
  useEffect(() => {
    if (!ready) return;
    const t = window.setTimeout(() => setLanded(true), 1400);
    return () => window.clearTimeout(t);
  }, [ready]);
  const buttons = useRef(new Map<CarryId, HTMLButtonElement>());

  // the picked-up object leans toward the pointer, and sways on its own when left alone
  const tiltX = useSpring(0, { stiffness: 60, damping: 18 });
  const tiltY = useSpring(0, { stiffness: 60, damping: 18 });
  const lastMove = useRef(0);

  // the sheet's natural height, measured once it shows
  const [sheet, setSheet] = useState<number | null>(null);
  const onMeasure = useCallback((h: number) => setSheet((s) => (s !== null && Math.abs(s - h) < 4 ? s : Math.ceil(h + 24))), []);
  const layout = useMemo(() => (size ? layoutFor(size.w, size.h, sheet) : null), [size, sheet]);

  const select = useCallback(
    (id: CarryId | null) => {
      haptic("select");
      playClick();

      // each thing makes its own sound, at the moment it does the thing
      const was = selectedRef.current;
      selectedRef.current = id;
      sound.cancel();
      if (was && was !== id) {
        if (was === "nord-buds-3-pro") sound.play("snap", { delay: 200, volume: 0.7, rate: 0.9 });
        sound.play("thud", { delay: 640, volume: 0.4 });
      }
      if (id === "nord-buds-3-pro") sound.play("snap", { delay: 700, volume: 0.6, rate: 1.12 });
      if (id === "casio-ae-1200whd") sound.play("beep", { delay: 1000 });

      setSelected(id);
      setHovered(null);
      tiltX.set(0);
      tiltY.set(0);
      const url = new URL(window.location.href);
      if (id) url.searchParams.set("item", id);
      else url.searchParams.delete("item");
      window.history.replaceState(null, "", url);
    },
    [playClick, sound, tiltX, tiltY],
  );

  const close = useCallback(() => {
    const was = selected;
    select(null);
    if (was) buttons.current.get(was)?.focus({ preventScroll: true });
  }, [select, selected]);

  const step = useCallback(
    (by: number) => {
      if (!selected) return;
      const i = IDS.indexOf(selected);
      select(IDS[(i + by + IDS.length) % IDS.length]);
    },
    [select, selected],
  );

  // /carry?item=pixel-10a opens straight onto that item once it has landed on the desk
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("item") as CarryId | null;
    if (!id || !IDS.includes(id)) return;
    const t = window.setTimeout(() => {
      selectedRef.current = id;
      setSelected(id);
    }, 1100);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!selected || game) return;
      if (e.key === "Escape") close();
      else if (e.key === "ArrowRight") step(1);
      else if (e.key === "ArrowLeft") step(-1);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [close, selected, step, game]);

  useAnimationFrame((t) => {
    if (!selected || t - lastMove.current < 2400) return;
    tiltY.set(Math.sin(t / 2600) * 7);
    tiltX.set(Math.cos(t / 3400) * 3);
  });

  const onPointerMove = (e: React.PointerEvent) => {
    if (!selected || !layout) return;
    if (e.pointerType !== "mouse" && e.buttons === 0) return;
    lastMove.current = performance.now();
    const rect = e.currentTarget.getBoundingClientRect();
    const dx = (e.clientX - rect.left - layout.centre.x) / layout.w;
    const dy = (e.clientY - rect.top - layout.centre.y) / layout.h;
    tiltY.set(Math.max(-1, Math.min(1, dx * 2)) * 18);
    tiltX.set(Math.max(-1, Math.min(1, -dy * 2)) * 10);
  };

  const active = selected ? carry.find((c) => c.id === selected)! : null;

  return (
    <MotionConfig reducedMotion="user">
      <div className="desk fixed inset-0 overflow-hidden select-none">
        <div className="desk-grain pointer-events-none absolute inset-0" aria-hidden />

        <div
          ref={sceneRef}
          className="absolute inset-0"
          style={{ touchAction: selected ? "none" : "auto" }}
          onPointerMove={onPointerMove}
        >
          {/* tapping the desk puts the object back */}
          <AnimatePresence>
            {selected && (
              <motion.button
                type="button"
                aria-label="Put it back on the desk"
                className="absolute inset-0 z-20 cursor-default"
                style={{ background: "color-mix(in srgb, var(--desk) 94%, transparent)" }}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.5 }}
                onClick={close}
              />
            )}
          </AnimatePresence>

          {layout &&
            carry.map((item, i) => {
              const p = PLACEMENT[item.id];
              const cm = Math.min(layout.room.w / p.fit.w, layout.room.h / p.fit.h);
              const wpx = item.size.w * cm;
              const hpx = item.size.h * cm;
              const deskScale = layout.cmDesk / cm;
              const desk = layout.desk(item.id);
              const isOpen = selected === item.id;

              return (
                <motion.div
                  key={item.id}
                  className="absolute top-0 left-0"
                  style={{
                    width: wpx,
                    height: hpx,
                    marginLeft: -wpx / 2,
                    marginTop: -hpx / 2,
                    zIndex: isOpen ? 30 : 10 + i,
                  }}
                  initial={{ x: desk.x, y: desk.y - 24, rotate: desk.r, scale: deskScale * 1.08, opacity: 0 }}
                  animate={
                    isOpen
                      ? {
                          x: layout.centre.x,
                          y: layout.centre.y + p.lift * cm,
                          rotate: 0,
                          scale: 1,
                          opacity: 1,
                        }
                      : {
                          x: desk.x,
                          y: desk.y,
                          rotate: desk.r,
                          scale: hovered === item.id ? deskScale * 1.025 : deskScale,
                          opacity: 1,
                        }
                  }
                  transition={landed ? FLIGHT : { ...FLIGHT, delay: 0.15 + i * 0.12, opacity: { duration: 0.5, delay: 0.15 + i * 0.12 } }}
                >
                  {/* two shadows, a tight one on the desk and a soft one in the air, crossfaded:
                      their blur never changes, so lifting costs only opacity and transform */}
                  <div
                    className="desk-shadow absolute"
                    style={
                      {
                        inset: p.shadow.inset,
                        borderRadius: p.shadow.radius,
                        transform: isOpen ? "translate(0, 12%) scale(0.9)" : "translate(1.4%, 2.6%)",
                        opacity: isOpen ? 0 : hovered === item.id ? 0.7 : 1,
                        "--blur": `${wpx * 0.018}px`,
                      } as CSSProperties
                    }
                    aria-hidden
                  />
                  <div
                    className="desk-shadow absolute"
                    style={
                      {
                        inset: p.shadow.inset,
                        borderRadius: p.shadow.radius,
                        transform: isOpen ? "translate(0, 22%) scale(0.82)" : "translate(2%, 4%)",
                        opacity: isOpen ? 0.32 : hovered === item.id ? 0.45 : 0,
                        "--blur": `${wpx * 0.08}px`,
                      } as CSSProperties
                    }
                    aria-hidden
                  />
                  <div className="absolute inset-0" style={{ perspective: wpx * p.depth }}>
                    <motion.div
                      className="absolute inset-0"
                      style={{
                        transformStyle: "preserve-3d",
                        rotateX: isOpen ? tiltX : 0,
                        rotateY: isOpen ? tiltY : 0,
                      }}
                    >
                      <ObjectFor item={item} cm={cm} open={isOpen} />
                    </motion.div>
                  </div>

                  {!isOpen && (
                    <button
                      ref={(el) => {
                        if (el) buttons.current.set(item.id, el);
                      }}
                      type="button"
                      aria-label={`Pick up the ${item.name} ${item.tag}`}
                      className="absolute inset-0 cursor-pointer rounded-[8%] focus-visible:outline-none"
                      onClick={() => select(item.id)}
                      onPointerEnter={(e) => e.pointerType === "mouse" && setHovered(item.id)}
                      onPointerLeave={() => setHovered(null)}
                      onFocus={() => setHovered(item.id)}
                      onBlur={() => setHovered(null)}
                    />
                  )}
                </motion.div>
              );
            })}

        </div>

        {/* top bar */}
        <div className="pointer-events-none absolute inset-x-0 top-0 z-40 flex items-center justify-between p-4 sm:p-6">
          <Link
            href="/"
            onClick={playClick}
            className="tactile pointer-events-auto group flex h-9 items-center gap-1.5 rounded-full pr-4 pl-3 font-mono text-[12px] text-muted transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5 transition-transform group-hover:-translate-x-0.5" />
            Home
          </Link>
          <div className="pointer-events-auto">
            <ThemeToggle />
          </div>
        </div>

        {/* title, while nothing is picked up */}
        {layout && (
          <motion.div
            className="pointer-events-none absolute z-10"
            style={
              layout.landscape
                ? { left: layout.pad, bottom: layout.compact ? 24 : 40 }
                : { left: 20, top: TOP_BAR + 12 }
            }
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: selected ? 0 : 1, y: selected ? 8 : 0 }}
            transition={{ duration: 0.5, delay: landed || selected ? 0 : 0.3 }}
          >
            <p className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Everyday carry</p>
            <h1
              className={`font-serif leading-none tracking-tight ${layout.landscape && !layout.compact ? "text-[64px]" : "text-[40px]"}`}
            >
              Carry
            </h1>
            <p className="mt-3 max-w-[30ch] text-[14px] leading-[1.7] text-muted">Everything on my desk, every day.</p>
          </motion.div>
        )}

        {layout && <Caption layout={layout} item={hovered ? carry.find((c) => c.id === hovered)! : null} hidden={Boolean(selected)} />}

        <AnimatePresence>
          {active && layout && (
            <DetailPanel
              item={active}
              index={IDS.indexOf(active.id)}
              total={IDS.length}
              side={layout.landscape}
              compact={layout.compact}
              panel={layout.panel}
              sheetMax={layout.sheetMax}
              onMeasure={onMeasure}
              onClose={close}
              onStep={step}
            />
          )}
        </AnimatePresence>

        {/* the cube, held up: a little invitation floats beside it */}
        <AnimatePresence>
          {selected === "mirror-cube" && layout && !game && (
            <PlayInvite
              layout={layout}
              onPlay={() => {
                playClick();
                setGame(true);
              }}
            />
          )}
        </AnimatePresence>

        <AnimatePresence>
          {game && (
            <CubeGame
              onClose={() => {
                playClick();
                setGame(false);
              }}
            />
          )}
        </AnimatePresence>
      </div>
    </MotionConfig>
  );
}

/** "solve it yourself", floating by the held cube's lower corner */
function PlayInvite({ layout, onPlay }: { layout: Layout; onPlay: () => void }) {
  const p = PLACEMENT["mirror-cube"];
  const cm = Math.min(layout.room.w / p.fit.w, layout.room.h / p.fit.h);
  const edge = 5.7 * cm;
  const { stage, centre } = layout;
  const x = clamp(centre.x + edge * (layout.landscape ? 0.92 : 0.5), stage.x + 90, stage.x + stage.w - 90);
  const y = clamp(centre.y + edge * (layout.landscape ? 0.62 : 0.86), stage.y + 30, stage.y + stage.h - 26);

  return (
    <motion.div
      className="absolute z-40 -translate-x-1/2 -translate-y-1/2"
      style={{ left: x, top: y }}
      initial={{ opacity: 0, scale: 0.7, rotate: -14 }}
      animate={{ opacity: 1, scale: 1, rotate: -5, transition: { type: "spring", stiffness: 260, damping: 18, delay: 0.75 } }}
      exit={{ opacity: 0, scale: 0.8, transition: { duration: 0.15 } }}
    >
      <span className="carry-float block">
        <button
          type="button"
          onClick={onPlay}
          className="tactile-primary group flex h-10 items-center gap-2 rounded-full pr-4 pl-3.5 text-[13px] font-medium whitespace-nowrap shadow-lg transition-transform hover:scale-105 hover:rotate-3 active:scale-95"
        >
          <Sparkles className="size-3.5 transition-transform group-hover:rotate-12" />
          Solve it yourself
        </button>
      </span>
    </motion.div>
  );
}

/** one quiet line in the corner: what the pointer rests on, or how to begin */
function Caption({ layout, item, hidden }: { layout: Layout; item: CarryItem | null; hidden: boolean }): ReactNode {
  const style: CSSProperties = layout.landscape
    ? { right: layout.pad, bottom: layout.compact ? 24 : 40 }
    : { left: "50%", bottom: "max(1.25rem, env(safe-area-inset-bottom))", translate: "-50% 0" };

  return (
    <motion.div
      className="pointer-events-none absolute z-10 whitespace-nowrap"
      style={style}
      initial={{ opacity: 0 }}
      animate={{ opacity: hidden ? 0 : 1 }}
      transition={{ duration: 0.4, delay: hidden ? 0 : 0.6 }}
    >
      <AnimatePresence mode="wait" initial={false}>
        <motion.p
          key={item?.id ?? "hint"}
          className="flex items-baseline gap-2"
          initial={{ opacity: 0, y: 4 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.2 }}
        >
          {item ? (
            <>
              <span className="font-mono text-[10px] text-faint">{String(IDS.indexOf(item.id) + 1).padStart(2, "0")}</span>
              <span className="text-[13px] text-foreground">
                {item.name} <em className="font-serif text-[15px] text-muted">{item.tag}</em>
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{item.role}</span>
            </>
          ) : (
            <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-faint">Pick anything up</span>
          )}
        </motion.p>
      </AnimatePresence>
    </motion.div>
  );
}

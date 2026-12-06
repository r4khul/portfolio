"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { profile } from "@/data/profile";
import { Seg14, Seg7 } from "../segments";
import { clockParts, useNow } from "../use-now";

/*
 * The AE-1200WHD on its steel bracelet, lying face up. Its printed time and
 * date are covered with patches of the LCD's own grey and redrawn live, in
 * 24-hour mode, so the photo of the watch keeps the real time. Coordinates are
 * photo pixels.
 *
 * Under the photo it has a body: steel walls standing all round its outline,
 * 12 mm deep at the case and thinner along the bracelet, so it stays a solid
 * thing when it turns. Picked up, it turns in the hand to show its edge and
 * settles facing you.
 */

const LCD = "#a6ac9e";
const INK = "#1b211e";

/*
 * The photo's outline down its right side and back up its left, in photo
 * pixels, with the pushers smoothed into the case, between where the bracelet
 * leaves the photo at the top and at the bottom. Each point carries whether
 * the wall from it is the case's full depth or the bracelet's.
 */
const RIGHT: [x: number, y: number, deep: boolean][] = [
  [488, 92, false],
  [493, 126, false],
  [495, 162, true],
  [500, 198, true],
  [527, 234, true],
  [550, 270, true],
  [566, 300, true],
  [566, 345, true],
  [559, 396, true],
  [559, 468, true],
  [566, 490, true],
  [566, 545, true],
  [551, 576, true],
  [530, 612, true],
  [500, 648, true],
  [497, 702, true],
  [495, 738, false],
  [492, 774, false],
  [491, 790, false],
];
const LEFT: [x: number, y: number, deep: boolean][] = [
  [159, 790, false],
  [144, 756, false],
  [141, 738, true],
  [117, 702, true],
  [87, 648, true],
  [58, 612, true],
  [36, 576, true],
  [26, 545, true],
  [26, 490, true],
  [29, 468, true],
  [29, 396, true],
  [26, 345, true],
  [26, 300, true],
  [38, 270, true],
  [62, 234, true],
  [90, 198, true],
  [111, 162, true],
  [146, 126, false],
  [155, 92, false],
];
/** where the case starts and ends under the bracelet, which shows when it tips */
const CASE_ENDS: [x1: number, x2: number, y: number][] = [
  [146, 493, 132],
  [144, 495, 744],
];
/** the case's back, in photo pixels */
const CASEBACK = "polygon(14% 18%, 84% 18%, 95% 34%, 95% 66%, 84% 82%, 14% 82%, 5% 66%, 5% 34%)";

/** where the photo hands the bracelet over to the links that close the loop behind */
const TOP = 92;
const BOTTOM = 790;
/** the bracelet's width, in photo pixels */
const BAND_X = [150, 488] as const;
/**
 * The loop, in photo pixels: how far below the face it reaches at the clasp,
 * how far it runs on past the photo before it turns under, and how long each
 * link is.
 */
const DEPTH = 380;
const RUN = 160;
const TURN = 330;
const PITCH = 46;
/** the bracelet already leans away a little where it leaves the photo */
const LEAN = 0.25;
const LIGHT = { x: -0.6, y: -0.8 };
/** light on the loop, in its own plane: from above you and a little toward the top */
const LOOP_LIGHT = { y: -0.45, z: 0.89 };

const steel = (l: number) =>
  `linear-gradient(to bottom, hsl(212 7% ${Math.min(96, l + 20)}%), hsl(212 5% ${l}%) 42%, hsl(212 6% ${Math.max(14, l - 16)}%))`;

/**
 * Steel links, one per `pitch`: a wide centre link between two side links
 * set half a link off, each brushed and lit from its top, with a dark gap at
 * its end and between them, as on the AE-1200's bracelet.
 */
function links(l: number, pitch: number) {
  const link = `linear-gradient(to bottom, hsl(210 8% ${Math.min(97, l + 16)}%), hsl(210 5% ${l}%) 34%, hsl(210 5% ${Math.max(14, l - 11)}%) 82%, hsl(210 8% ${Math.max(9, l - 46)}%) 92%)`;
  const seams =
    "linear-gradient(to right, transparent 20.6%, rgba(18,20,23,0.7) 20.6%, rgba(18,20,23,0.7) 21.6%, transparent 21.6%, transparent 78.4%, rgba(18,20,23,0.7) 78.4%, rgba(18,20,23,0.7) 79.4%, transparent 79.4%)";
  return {
    backgroundImage: `${seams}, ${link}, ${link}, ${link}`,
    backgroundSize: `100% 100%, 58% ${pitch}px, 21.5% ${pitch}px, 21.5% ${pitch}px`,
    backgroundPosition: `0 0, 50% 0, 0 ${pitch / 2}px, 100% ${pitch / 2}px`,
    backgroundRepeat: "no-repeat, repeat-y, repeat-y, repeat-y",
  };
}

type Link = { y: number; z: number; angle: number; length: number };

/**
 * The bracelet behind the case, as rigid links of equal length laid along an
 * oval: on from the bottom of the photo, easing round and back under the case
 * to the clasp, and up the same way to the top of the photo. Photo pixels,
 * with z measured down from the face.
 */
function loop(): Link[] {
  const mid = (TOP + BOTTOM) / 2;
  const lean = Math.hypot(1, LEAN);
  const p = [
    [BOTTOM, 0],
    [BOTTOM + RUN / lean, (-LEAN * RUN) / lean],
    [mid + TURN, -DEPTH],
    [mid, -DEPTH],
  ];
  const at = (t: number) =>
    [0, 1].map((j) => (1 - t) ** 3 * p[0][j] + 3 * (1 - t) ** 2 * t * p[1][j] + 3 * (1 - t) * t * t * p[2][j] + t ** 3 * p[3][j]);
  // the whole loop as a fine polyline: down the bottom half, then the top half mirrored, back to the face
  const n = 400;
  const fine: number[][] = [];
  for (let i = 0; i <= n; i++) fine.push(at(i / n));
  for (let i = n - 1; i >= 0; i--) {
    const [y, z] = at(i / n);
    fine.push([2 * mid - y, z]);
  }
  const run = [0];
  for (let i = 1; i < fine.length; i++) run.push(run[i - 1] + Math.hypot(fine[i][0] - fine[i - 1][0], fine[i][1] - fine[i - 1][1]));
  const total = run[run.length - 1];
  const count = Math.round(total / PITCH);
  const point = (s: number) => {
    let i = 1;
    while (i < run.length - 1 && run[i] < s) i++;
    const f = (s - run[i - 1]) / (run[i] - run[i - 1] || 1);
    return [fine[i - 1][0] + (fine[i][0] - fine[i - 1][0]) * f, fine[i - 1][1] + (fine[i][1] - fine[i - 1][1]) * f];
  };
  const out: Link[] = [];
  for (let i = 0; i < count; i++) {
    const [y0, z0] = point((total * i) / count);
    const [y1, z1] = point((total * (i + 1)) / count);
    out.push({ y: y0, z: z0, angle: Math.atan2(z1 - z0, y1 - y0), length: Math.hypot(y1 - y0, z1 - z0) });
  }
  return out;
}
const LOOP = loop();

/** one wall: stands on the edge from (x1, y1) to (x2, y2), going `t` deep below the face */
function Wall({
  x1,
  y1,
  x2,
  y2,
  t,
  top,
  k,
}: {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
  t: number;
  top: number;
  k: number;
}) {
  const dx = (x2 - x1) * k;
  const dy = (y2 - y1) * k;
  const len = Math.hypot(dx, dy);
  if (len < 0.5) return null;
  // the wall faces outward from the outline; lit from the upper left
  const lit = 0.5 + 0.5 * ((dy / len) * LIGHT.x + (-dx / len) * LIGHT.y);
  return (
    <div
      className="absolute top-0 left-0"
      style={{
        width: len + 0.6,
        height: t,
        transformOrigin: "0 0",
        transform: `translate3d(${x1 * k}px, ${y1 * k}px, ${top}px) rotateZ(${Math.atan2(dy, dx)}rad) rotateX(-90deg)`,
        background: steel(38 + lit * 40),
      }}
      aria-hidden
    />
  );
}

/** one link of the loop: its outside, its inside and its two edges, each placed on its own */
function LoopLink({ link, k, face, band }: { link: Link; k: number; face: number; band: number }) {
  const width = (BAND_X[1] - BAND_X[0]) * k;
  const length = link.length * k + 0.7;
  const pitch = link.length * k;
  // the outward normal, in the loop's plane: (y, z) = (-sin, cos) of the link's angle
  const lit = 0.5 + 0.5 * (-Math.sin(link.angle) * LOOP_LIGHT.y + Math.cos(link.angle) * LOOP_LIGHT.z);
  const l = 46 + lit * 44;
  const edge = 50 + lit * 18;
  const at = `translate3d(${BAND_X[0] * k}px, ${link.y * k}px, ${face + link.z * k}px) rotateX(${link.angle}rad)`;
  const base = { position: "absolute", top: 0, left: 0, height: length, transformOrigin: "0 0" } as const;
  return (
    <>
      <div style={{ ...base, width, transform: at, backfaceVisibility: "hidden", ...links(l, pitch) }} aria-hidden />
      <div
        style={{
          ...base,
          width,
          transform: `${at} translateZ(${-band}px) translateX(${width}px) rotateY(180deg)`,
          backfaceVisibility: "hidden",
          ...links(Math.max(20, l - 24), pitch),
        }}
        aria-hidden
      />
      <div
        style={{
          ...base,
          width: band,
          transform: `${at} translateX(${width}px) rotateY(90deg)`,
          background: `linear-gradient(to right, hsl(212 6% ${edge}%), hsl(212 6% ${edge - 14}%))`,
        }}
        aria-hidden
      />
      <div
        style={{
          ...base,
          width: band,
          transform: `${at} translateZ(${-band}px) rotateY(-90deg)`,
          background: `linear-gradient(to right, hsl(212 6% ${edge - 6}%), hsl(212 6% ${edge + 10}%))`,
        }}
        aria-hidden
      />
    </>
  );
}

/** the fold-over clasp, on the outside of the loop at the back */
function Clasp({ k, face }: { k: number; face: number }) {
  const length = PITCH * 2.4;
  return (
    <div
      className="absolute rounded-[3px]"
      style={{
        top: 0,
        left: (BAND_X[0] + (BAND_X[1] - BAND_X[0]) * 0.06) * k,
        width: (BAND_X[1] - BAND_X[0]) * 0.88 * k,
        height: length * k,
        transform: `translate3d(0, ${((TOP + BOTTOM) / 2 - length / 2) * k}px, ${face - DEPTH * k - 0.8}px) rotateX(180deg)`,
        backfaceVisibility: "hidden",
        background: "linear-gradient(to bottom, hsl(212 8% 70%), hsl(212 5% 52%) 45%, hsl(212 6% 36%))",
        boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.3)",
      }}
      aria-hidden
    />
  );
}

export function Casio({
  width,
  open = false,
  sizes = "(min-width: 900px) 360px, 60vw",
}: {
  width: number;
  open?: boolean;
  sizes?: string;
}) {
  const now = useNow();
  const t = now ? clockParts(now, profile.timezone) : null;
  const height = (width * 882) / 594;
  const k = width / 594;
  const depth = width * 0.2;
  const band = width * 0.07;

  const month = t ? String(t.month).padStart(2, " ") : "  ";
  const day = t ? String(t.day).padStart(2, " ") : "  ";

  return (
    <motion.div
      className="relative"
      style={{ width, height, transformStyle: "preserve-3d" }}
      initial={false}
      // turned in the hand: over to show its edge, and back to face you
      animate={
        open
          ? {
              rotateY: [0, -54, 7, 0],
              rotateX: [0, 24, -3, 0],
              rotateZ: [0, 4, -1, 0],
            }
          : { rotateY: 0, rotateX: 0, rotateZ: 0 }
      }
      transition={{
        duration: open ? 1.9 : 0.5,
        delay: open ? 0.15 : 0,
        times: open ? [0, 0.44, 0.8, 1] : undefined,
        // over, back past centre, and a soft settle facing you
        ease: open ? ["easeInOut", "easeInOut", "easeOut"] : "easeInOut",
      }}
    >
      {/* its sides: the case's full depth, the bracelet's thinner links */}
      {[RIGHT, LEFT].map((side, s) =>
        side.slice(0, -1).map(([x1, y1, deep], i) => {
          const [x2, y2] = side[i + 1];
          return <Wall key={`${s}-${i}`} x1={x1} y1={y1} x2={x2} y2={y2} t={deep ? depth : band} top={depth / 2} k={k} />;
        }),
      )}
      {CASE_ENDS.map(([x1, x2, y], i) => (
        <Wall
          key={`e${i}`}
          x1={i ? x2 : x1}
          y1={y}
          x2={i ? x1 : x2}
          y2={y}
          t={depth - band}
          top={depth / 2 - band}
          k={k}
        />
      ))}

      {/* its back */}
      <div
        className="absolute inset-0"
        style={{
          clipPath: CASEBACK,
          transform: `translateZ(${-depth / 2}px) rotateY(180deg)`,
          backfaceVisibility: "hidden",
          background: "radial-gradient(60% 45% at 50% 50%, hsl(212 5% 62%), hsl(212 6% 34%) 80%)",
        }}
        aria-hidden
      />

      {/* the bracelet, closed behind it */}
      {LOOP.map((link, i) => (
        <LoopLink key={`l${i}`} link={link} k={k} face={depth / 2} band={band * 0.8} />
      ))}
      <Clasp k={k} face={depth / 2} />

      <div
        className="absolute inset-0"
        style={{
          transform: `translateZ(${depth / 2}px)`,
          backfaceVisibility: "hidden",
          clipPath: `inset(${TOP * k}px 0 ${(882 - BOTTOM) * k}px 0)`,
        }}
      >
        <Image
          src="/images/carry/casio-ae-1200whd.png"
          alt="Casio AE-1200WHD world time watch on a stainless steel bracelet"
          fill
          sizes={sizes}
          loading="eager"
          draggable={false}
          className="object-contain"
        />

        <svg
          viewBox="0 0 594 882"
          className="pointer-events-none absolute inset-0 size-full"
          aria-label={t ? `${t.hh}:${t.mm}:${t.ss}` : undefined}
          role="img"
        >
          <defs>
            <filter
              id="casio-feather"
              x="-5%"
              y="-5%"
              width="110%"
              height="110%"
            >
              <feGaussianBlur stdDeviation="1.1" />
            </filter>
          </defs>

          {/* measured on another shot of the same face; this photo sits 3 px left of it and 4 px lower */}
          <g transform="translate(-3 4)">
            <g fill={LCD} filter="url(#casio-feather)">
              <rect x="128" y="476" width="314" height="87" rx="4" />
              <rect x="290" y="431" width="69" height="34" rx="2" />
              <rect x="364" y="431" width="83" height="34" rx="2" />
            </g>

            <g fill={INK} color={INK} opacity={0.94}>
              {/* hours and minutes */}
              <Seg7
                ch={t?.hh[0] ?? "8"}
                x={180}
                y={486}
                w={36}
                h={68}
                t={7.6}
                skew={9}
              />
              <Seg7
                ch={t?.hh[1] ?? "8"}
                x={221}
                y={486}
                w={36}
                h={68}
                t={7.6}
                skew={9}
              />
              <rect x="268.5" y="505" width="6.5" height="6.5" />
              <rect x="264.6" y="530" width="6.5" height="6.5" />
              <Seg7
                ch={t?.mm[0] ?? "8"}
                x={274}
                y={486}
                w={36}
                h={68}
                t={7.6}
                skew={9}
              />
              <Seg7
                ch={t?.mm[1] ?? "8"}
                x={315}
                y={486}
                w={36}
                h={68}
                t={7.6}
                skew={9}
              />

              {/* seconds */}
              <Seg7
                ch={t?.ss[0] ?? "8"}
                x={374}
                y={504}
                w={24}
                h={50}
                t={5.6}
                skew={9}
              />
              <Seg7
                ch={t?.ss[1] ?? "8"}
                x={403}
                y={504}
                w={24}
                h={50}
                t={5.6}
                skew={9}
              />

              {/* weekday */}
              {(t?.weekday ?? "   ").split("").map((ch, i) => (
                <Seg14
                  key={i}
                  ch={ch}
                  x={297 + i * 20}
                  y={436}
                  w={15}
                  h={24}
                  t={2.4}
                  skew={9}
                />
              ))}

              {/* month - day */}
              <Seg7
                ch={month[0]}
                x={367}
                y={436}
                w={12}
                h={24}
                t={3.1}
                skew={9}
              />
              <Seg7
                ch={month[1]}
                x={381}
                y={436}
                w={12}
                h={24}
                t={3.1}
                skew={9}
              />
              <Seg7 ch="-" x={395} y={436} w={12} h={24} t={3.1} skew={9} />
              <Seg7
                ch={day[0]}
                x={411}
                y={436}
                w={12}
                h={24}
                t={3.1}
                skew={9}
              />
              <Seg7
                ch={day[1]}
                x={426}
                y={436}
                w={12}
                h={24}
                t={3.1}
                skew={9}
              />
            </g>
          </g>
        </svg>
      </div>
    </motion.div>
  );
}

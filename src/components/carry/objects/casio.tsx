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
/** the loop's ends are half circles of this radius, in photo pixels */
const BEND = 130;
const LINKS_PER_BEND = 8;
const LIGHT = { x: -0.6, y: -0.8 };
/** light on the loop, in its own plane: from above you and a little toward the top */
const LOOP_LIGHT = { y: -0.45, z: 0.89 };

const steel = (l: number) =>
  `linear-gradient(to bottom, hsl(212 7% ${Math.min(96, l + 20)}%), hsl(212 5% ${l}%) 42%, hsl(212 6% ${Math.max(14, l - 16)}%))`;

/**
 * Steel links, one per `pitch`: a wide centre link between two side links
 * set half a link off, each brushed and lit from its top, with a dark gap at
 * its end, as on the AE-1200's bracelet.
 */
function links(l: number, pitch: number) {
  const link = (a: number) =>
    `linear-gradient(to bottom, hsl(212 6% ${Math.min(95, l + 16)}%), hsl(212 5% ${l}%) 30%, hsl(212 5% ${Math.max(12, l - 12)}%) 86%, hsl(212 8% ${Math.max(8, l - 40)}%) ${a}%)`;
  return {
    backgroundImage: `${link(92)}, ${link(92)}, ${link(92)}`,
    backgroundSize: `58% ${pitch}px, 21.5% ${pitch}px, 21.5% ${pitch}px`,
    backgroundPosition: `50% 0, 0 ${pitch / 2}px, 100% ${pitch / 2}px`,
    backgroundRepeat: "repeat-y",
  };
}

type Link = { y: number; z: number; angle: number; length: number };

/**
 * The bracelet behind the case, as rigid links: from the bottom of the photo
 * round a half circle, back along under the case, and round again to the top,
 * in photo pixels, with z measured down from the face.
 */
function loop(): Link[] {
  const out: Link[] = [];
  const step = Math.PI / LINKS_PER_BEND;
  const bend = (cy: number, from: number, sign: number) => {
    for (let i = 0; i < LINKS_PER_BEND; i++) {
      const a0 = from + sign * step * i;
      const a1 = a0 + sign * step;
      const p0 = { y: cy + BEND * Math.sin(a0), z: -BEND + BEND * Math.cos(a0) };
      const p1 = { y: cy + BEND * Math.sin(a1), z: -BEND + BEND * Math.cos(a1) };
      out.push({ y: p0.y, z: p0.z, angle: Math.atan2(p1.z - p0.z, p1.y - p0.y), length: Math.hypot(p1.y - p0.y, p1.z - p0.z) });
    }
  };
  // round the bottom end, from the face down to the back
  bend(BOTTOM, 0, 1);
  // along the back, under the case
  out.push({ y: BOTTOM, z: -2 * BEND, angle: Math.PI, length: BOTTOM - TOP });
  // round the top end, back up to the face
  bend(TOP, Math.PI, 1);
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

/** one link of the loop: its outside, its inside and its two edges */
function LoopLink({ link, k, face, band, clasp }: { link: Link; k: number; face: number; band: number; clasp?: boolean }) {
  const width = (BAND_X[1] - BAND_X[0]) * k;
  const length = link.length * k + 0.8;
  const pitch = (2 * BEND * Math.sin(Math.PI / (2 * LINKS_PER_BEND))) * k;
  // the outward normal, in the loop's plane: (y, z) = (-sin, cos) of the link's angle
  const lit = 0.5 + 0.5 * (-Math.sin(link.angle) * LOOP_LIGHT.y + Math.cos(link.angle) * LOOP_LIGHT.z);
  const l = 40 + lit * 42;
  return (
    <div
      className="absolute top-0 left-0"
      style={{
        width,
        height: length,
        transformStyle: "preserve-3d",
        transformOrigin: "0 0",
        transform: `translate3d(${BAND_X[0] * k}px, ${link.y * k}px, ${face + link.z * k}px) rotateX(${link.angle}rad)`,
      }}
      aria-hidden
    >
      <div className="absolute inset-0" style={{ ...links(l, pitch), backfaceVisibility: "hidden" }} />
      <div
        className="absolute inset-0"
        style={{
          ...links(Math.max(18, l - 26), pitch),
          transform: `translateZ(${-band}px) rotateY(180deg)`,
          backfaceVisibility: "hidden",
        }}
      />
      <div
        className="absolute top-0 left-0 h-full"
        style={{ width: band, transformOrigin: "0 0", transform: `translateZ(${-band}px) rotateY(-90deg)`, background: steel(l - 14) }}
      />
      <div
        className="absolute top-0 h-full"
        style={{ left: width, width: band, transformOrigin: "0 0", transform: "rotateY(90deg)", background: steel(l - 22) }}
      />
      {clasp && (
        <div
          className="absolute rounded-[3px]"
          style={{
            left: "6%",
            right: "6%",
            top: "38%",
            height: "24%",
            transform: "translateZ(1.2px)",
            backfaceVisibility: "hidden",
            background: `linear-gradient(to bottom, hsl(212 8% ${Math.min(96, l + 22)}%), hsl(212 5% ${l + 4}%) 45%, hsl(212 6% ${l - 14}%))`,
            boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.25)",
          }}
        />
      )}
    </div>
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
              rotateY: [0, -58, 9, 0],
              rotateX: [0, 26, -4, 0],
              rotateZ: [0, 5, 0, 0],
            }
          : { rotateY: 0, rotateX: 0, rotateZ: 0 }
      }
      transition={{
        duration: open ? 1.7 : 0.5,
        delay: open ? 0.15 : 0,
        times: open ? [0, 0.42, 0.78, 1] : undefined,
        ease: "easeInOut",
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
        <LoopLink key={`l${i}`} link={link} k={k} face={depth / 2} band={band * 0.75} clasp={i === LINKS_PER_BEND} />
      ))}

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

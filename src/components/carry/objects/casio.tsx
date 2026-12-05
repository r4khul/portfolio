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
 * The outline of the photo, traced down its right side and back up its left,
 * in photo pixels, with the pushers smoothed into the case. Each point carries
 * whether the wall from it is the case's full depth or the bracelet's.
 */
const OUTLINE: [x: number, y: number, deep: boolean][] = [
  [462, 0, false],
  [474, 18, false],
  [482, 54, false],
  [488, 90, false],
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
  [488, 810, false],
  [482, 846, false],
  [477, 864, false],
  [415, 881, false],
  [345, 881, false],
  [211, 864, false],
  [181, 828, false],
  [160, 792, false],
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
  [155, 90, false],
  [174, 54, false],
  [201, 18, false],
  [338, 0, false],
];
/** where the case starts and ends under the bracelet, which shows when it tips */
const CASE_ENDS: [x1: number, x2: number, y: number][] = [
  [146, 493, 132],
  [144, 495, 744],
];
const LIGHT = { x: -0.6, y: -0.8 };

const steel = (l: number) =>
  `linear-gradient(to bottom, hsl(212 7% ${Math.min(96, l + 20)}%), hsl(212 5% ${l}%) 42%, hsl(212 6% ${Math.max(14, l - 16)}%))`;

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
              rotateY: [0, -48, 8, 0],
              rotateX: [0, 22, -4, 0],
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
      {OUTLINE.map(([x1, y1, deep], i) => {
        const [x2, y2] = OUTLINE[(i + 1) % OUTLINE.length];
        return (
          <Wall
            key={i}
            x1={x1}
            y1={y1}
            x2={x2}
            y2={y2}
            t={deep ? depth : band}
            top={depth / 2}
            k={k}
          />
        );
      })}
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

      <div
        className="absolute inset-0"
        style={{
          transform: `translateZ(${depth / 2}px)`,
          backfaceVisibility: "hidden",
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

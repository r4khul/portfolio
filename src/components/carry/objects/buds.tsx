"use client";

import Image from "next/image";
import { motion } from "motion/react";
import type { CSSProperties } from "react";

/*
 * The Nord Buds 3 Pro case, in 3D from start to finish. OnePlus's photo of
 * the shut case is its front, cut at the seam into a body and a lid hinged
 * along the back. Behind the seam the body has a top: a lit lip round a dark
 * tray with two seats. The buds are OnePlus's own, cut out of their photo of
 * the open case, sitting in those seats with their tops showing.
 *
 * Picked up, the case tips its top toward you, the lid lets go with a click
 * and swings back on its hinge until it stands open, and the buds rise out of
 * their seats, the left one all the way, the right one nearly as far, up to
 * the tip of its stem. Nothing is swapped for a picture of the end: it is the same case
 * all the way through.
 */

const CLOSED = 460 / 596;
/** where the lid meets the body in the closed photo, from the top */
const SEAM = 0.35;
/** the case, front to back, as a share of its width */
const DEPTH = 0.42;
/** the cut-out bud: its size as a share of the case's width */
const BUD_W = 206 / 600;
const BUD_H = 297 / 600;

const BUDS = [
  // across the case, how deep in it, how far it rises above the lip, and its lean
  { x: 0.3, z: 0.46, rise: 0.36, tilt: -5, mirror: false, delay: 0.9 },
  { x: 0.7, z: 0.52, rise: 0.3, tilt: 7, mirror: true, delay: 1.02 },
];

/** how far a seated bud's top stands above the lip, as a share of the case's width */
const SEATED = 0.05;

/** the moment the lid lets go, once the case has come up to you */
const AT = 0.5;

const solid: CSSProperties = { transformStyle: "preserve-3d" };

function Photo({ part, seam, h, alt }: { part: "lid" | "body"; seam: number; h: number; alt: string }) {
  return (
    <div
      className="absolute inset-0"
      style={{ clipPath: part === "lid" ? `inset(0 0 ${h - seam}px 0)` : `inset(${seam}px 0 0 0)`, backfaceVisibility: "hidden" }}
    >
      <Image
        src="/images/carry/nord-buds-3-pro-closed.png"
        alt={alt}
        fill
        sizes="(min-width: 900px) 320px, 50vw"
        loading="eager"
        draggable={false}
        className="object-contain"
      />
    </div>
  );
}

/** the case's outline at the seam, measured on the photo: it runs from 1.7% to 98.2% of its width */
const RIM_X = [0.019, 0.981] as const;

/** where a bud stands on the tray, as percentages of the tray inside the lip */
function seat(b: (typeof BUDS)[number], w: number, d: number, lip: number) {
  const left = w * RIM_X[0] + lip;
  const across = w * (RIM_X[1] - RIM_X[0]) - 2 * lip;
  const fromBack = d * (1 - b.z) - lip;
  return { x: ((w * b.x - left) / across) * 100, y: (fromBack / (d - 2 * lip)) * 100 };
}

export function Buds({ width, open }: { width: number; open: boolean }) {
  const w = width;
  const h = w * CLOSED;
  const seam = h * SEAM;
  const d = w * DEPTH;
  const lip = Math.max(2, w * 0.02);
  // the seam's outline from above, inside the case's edge: straight across the front, rounding off behind
  const outline = { left: w * RIM_X[0], width: w * (RIM_X[1] - RIM_X[0]), height: d };
  const seats = BUDS.map((b) => seat(b, w, d, lip));

  return (
    <motion.div
      className="relative"
      style={{ width: w, height: h, transformOrigin: `50% ${seam}px ${-d / 2}px`, ...solid }}
      initial={false}
      // tipped toward you, so you can see into it once it is open
      animate={open ? { rotateX: -24, y: h * 0.1 } : { rotateX: 0, y: 0 }}
      transition={{ type: "spring", stiffness: 70, damping: 16, delay: open ? 0.12 : 0.22 }}
    >
      {/* the body's front */}
      <Photo part="body" seam={seam} h={h} alt="OnePlus Nord Buds 3 Pro case in Starry Black" />

      {/* the body's top: a lip that catches the light along its front edge, round the tray, facing up */}
      <div
        className="absolute"
        style={{
          ...outline,
          top: seam,
          transformOrigin: "50% 0",
          transform: `translateZ(${-d}px) rotateX(90deg)`,
          backfaceVisibility: "hidden",
          borderRadius: "50% 50% 5% 5% / 50% 50% 12% 12%",
          background: "linear-gradient(to bottom, #1d1d20, #2c2c30 55%, #45454b 93%, #66666d)",
        }}
        aria-hidden
      >
        {/* the tray: two cupped seats with a socket under each bud, in shadow under the lip */}
        <div
          className="absolute"
          style={{
            inset: lip,
            borderRadius: "50% 50% 16% 16% / 50% 50% 34% 34%",
            background: [
              ...seats.map(
                (p) => `radial-gradient(9% 13% at ${p.x}% ${p.y}%, #000 0%, #000 52%, rgba(0,0,0,0.55) 78%, transparent 100%)`,
              ),
              ...seats.map(
                (p) =>
                  `radial-gradient(21% 36% at ${p.x}% ${p.y - 2}%, #08080a 0%, #0c0c0e 70%, #2a2a2f 79%, rgba(42,42,47,0) 88%)`,
              ),
              "linear-gradient(to bottom, #0a0a0c, #141417 65%, #1d1d21)",
            ].join(", "),
            boxShadow: "inset 0 3px 8px rgba(0,0,0,0.85), inset 0 -1px 0 rgba(255,255,255,0.05)",
          }}
        />
      </div>

      {/* the buds, sitting in their seats with just their tops showing until the lid is up */}
      {BUDS.map((b, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{
            left: w * (b.x - BUD_W / 2),
            top: seam - w * b.rise,
            width: w * BUD_W,
            height: w * BUD_H,
            z: -d * b.z,
            transformOrigin: "50% 85%",
          }}
          initial={false}
          animate={open ? { y: 0, rotate: b.tilt } : { y: w * (b.rise - SEATED), rotate: 0 }}
          transition={
            open
              ? { type: "spring", stiffness: 130, damping: 14, mass: 0.9, delay: b.delay }
              : { duration: 0.2, ease: "easeIn" }
          }
          aria-hidden
        >
          <Image
            src="/images/carry/nord-buds-3-pro-left-bud.png"
            alt=""
            fill
            sizes="(min-width: 900px) 110px, 28vw"
            loading="eager"
            draggable={false}
            style={b.mirror ? { transform: "scaleX(-1)" } : undefined}
          />
        </motion.div>
      ))}

      {/* the lid, hinged along the back of the seam */}
      <motion.div
        className="absolute inset-0"
        style={{ ...solid, transformOrigin: `50% ${seam}px ${-d}px` }}
        initial={false}
        animate={{ rotateX: open ? 112 : 0 }}
        transition={
          open
            ? { type: "spring", stiffness: 85, damping: 12, delay: AT }
            : { type: "spring", stiffness: 200, damping: 24, delay: 0.12 }
        }
        aria-hidden
      >
        {/* its outside, which goes edge on and then away from you as it opens */}
        <motion.div
          className="absolute inset-0"
          initial={false}
          animate={{ opacity: open ? 0 : 1 }}
          transition={open ? { duration: 0.1, delay: AT + 0.2 } : { duration: 0.05, delay: 0.12 }}
        >
          <Photo part="lid" seam={seam} h={h} alt="" />
        </motion.div>
        {/* its inside: a glossy shell in a lip lit along its front edge, facing down while it is shut */}
        <div
          className="absolute"
          style={{
            ...outline,
            top: seam,
            transformOrigin: "50% 0",
            transform: "rotateX(-90deg)",
            backfaceVisibility: "hidden",
            borderRadius: "9% 9% 50% 50% / 16% 16% 50% 50%",
            background: "linear-gradient(to bottom, #66666d, #45454b 6%, #2c2c30 45%, #1d1d20)",
          }}
        >
          <div
            className="absolute"
            style={{
              inset: lip * 0.8,
              borderRadius: "8% 8% 50% 50% / 15% 15% 50% 50%",
              background: [
                "linear-gradient(104deg, transparent 28%, rgba(255,255,255,0.045) 44%, transparent 60%)",
                "radial-gradient(90% 80% at 50% 42%, #3a3a40, #27272b 58%, #1a1a1d)",
              ].join(", "),
              boxShadow: "inset 0 3px 7px rgba(0,0,0,0.6)",
            }}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

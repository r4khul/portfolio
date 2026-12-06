"use client";

import Image from "next/image";
import { motion } from "motion/react";
import type { CSSProperties } from "react";

/*
 * The Nord Buds 3 Pro case, in 3D from start to finish. OnePlus's photo of
 * the shut case is its front, cut at the seam into a body and a lid hinged
 * along the back. Behind the seam the body has a top: a lit lip round a dark
 * tray with two seats. The buds are OnePlus's own, cut out of their photo of
 * the open case, standing in those seats below the lip.
 *
 * Picked up, the case tips its top toward you, the lid lets go with a click
 * and swings back on its hinge until it stands open, and the buds rise out of
 * their seats, the left one most of the way, the right one just enough to
 * reach for. Nothing is swapped for a picture of the end: it is the same case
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
  { x: 0.7, z: 0.52, rise: 0.15, tilt: 7, mirror: true, delay: 1.02 },
];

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

export function Buds({ width, open }: { width: number; open: boolean }) {
  const w = width;
  const h = w * CLOSED;
  const seam = h * SEAM;
  const d = w * DEPTH;
  const lip = Math.max(2, w * 0.022);
  // the seam's outline from above: straight across the front, rounding off behind
  const outline = { left: w * 0.015, width: w * 0.97, height: d };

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

      {/* the body's top: a lit lip round the tray, facing up */}
      <div
        className="absolute"
        style={{
          ...outline,
          top: seam,
          transformOrigin: "50% 0",
          transform: `translateZ(${-d}px) rotateX(90deg)`,
          backfaceVisibility: "hidden",
          borderRadius: "50% 50% 14% 14% / 92% 92% 8% 8%",
          background: "linear-gradient(to bottom, #2a2a2e, #3f3f45 70%, #55555c)",
        }}
        aria-hidden
      >
        <div
          className="absolute"
          style={{
            inset: lip,
            borderRadius: "inherit",
            background: [
              "radial-gradient(22% 46% at 30% 56%, #050506, #0b0b0d 60%, transparent 100%)",
              "radial-gradient(22% 46% at 70% 56%, #050506, #0b0b0d 60%, transparent 100%)",
              "linear-gradient(to bottom, #0d0d0f, #1c1c20 75%, #242428)",
            ].join(", "),
            boxShadow: "inset 0 2px 6px rgba(0,0,0,0.7)",
          }}
        />
      </div>

      {/* the buds, standing in their seats below the lip until the lid is up */}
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
          animate={open ? { y: 0, rotate: b.tilt } : { y: w * (b.rise + 0.02), rotate: 0 }}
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
        animate={{ rotateX: open ? 106 : 0 }}
        transition={
          open
            ? { type: "spring", stiffness: 85, damping: 12, delay: AT }
            : { type: "spring", stiffness: 200, damping: 24, delay: 0.12 }
        }
        aria-hidden
      >
        <Photo part="lid" seam={seam} h={h} alt="" />
        {/* its inside: a dark, glossy shell in a lit lip, facing down while it is shut */}
        <div
          className="absolute"
          style={{
            ...outline,
            top: seam,
            transformOrigin: "50% 0",
            transform: "rotateX(-90deg)",
            backfaceVisibility: "hidden",
            borderRadius: "14% 14% 50% 50% / 8% 8% 92% 92%",
            background: "linear-gradient(to top, #2a2a2e, #3f3f45 70%, #55555c)",
          }}
        >
          <div
            className="absolute"
            style={{
              inset: lip,
              borderRadius: "inherit",
              background: "radial-gradient(80% 90% at 50% 40%, #34343a, #222226 55%, #161619 90%)",
              boxShadow: "inset 0 -2px 8px rgba(0,0,0,0.6)",
            }}
          />
        </div>
      </motion.div>
    </motion.div>
  );
}

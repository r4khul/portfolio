"use client";

import Image from "next/image";
import type { CSSProperties, ReactNode } from "react";
import { motion } from "motion/react";

/*
 * The Nord Buds 3 Pro case, built in 3D: a pebble made of stacked oval
 * sections behind OnePlus's own photo of its front, cut at the seam into a
 * body and a lid hinged along its back edge. The two buds sit inside it.
 *
 * Lying on the desk it shows its front, as in the photo. Picked up, it tips
 * its top toward you, the lid swings open on its hinge, and the buds rise out
 * of their seats, one a little further than the other.
 */

const CLOSED = 460 / 596;
/** where the lid meets the body, from the top */
const SEAM = 0.35;
const SECTIONS = 16;

/** how wide the pebble is at a depth, as a share of its front: flat in front, rounding off behind */
function profile(z: number, depth: number) {
  if (z >= 0) return 1;
  const u = Math.min(1, -z / (depth / 2));
  return Math.max(0.3, (1 - u ** 2.4) ** (1 / 2.4));
}

const solid: CSSProperties = { transformStyle: "preserve-3d" };

/** one oval section of the shell, split at the seam: `part` keeps the lid's share or the body's */
function Section({
  z,
  p,
  w,
  h,
  seam,
  part,
  shade,
}: {
  z: number;
  p: number;
  w: number;
  h: number;
  seam: number;
  part: "lid" | "body";
  shade: number;
}) {
  const sw = w * p;
  const sh = h * p;
  const top = (h - sh) / 2;
  const cut = seam - top;
  if (part === "lid" && cut <= 0) return null;
  if (part === "body" && cut >= sh) return null;
  return (
    <div
      className="absolute rounded-[50%]"
      style={{
        left: (w - sw) / 2,
        top,
        width: sw,
        height: sh,
        transform: `translateZ(${z}px)`,
        clipPath: part === "lid" ? `inset(0 0 ${Math.max(0, sh - cut)}px 0)` : `inset(${Math.max(0, cut)}px 0 0 0)`,
        background: `radial-gradient(120% 100% at 38% 28%, hsl(240 4% ${16 + shade * 12}%), hsl(240 4% ${7 + shade * 6}%) 72%)`,
      }}
      aria-hidden
    />
  );
}

/** a flat oval lying in the seam's plane: the inside of the body, or the underside of the lid */
function SeamFace({ w, d, seam, z, up, children }: { w: number; d: number; seam: number; z: number; up: boolean; children?: ReactNode }) {
  return (
    <div
      className="absolute rounded-[50%]"
      style={{
        left: w * 0.06,
        top: seam - (d * 0.82) / 2,
        width: w * 0.88,
        height: d * 0.82,
        transform: `translateZ(${z}px) rotateX(${up ? 90 : -90}deg)`,
        background: up
          ? "radial-gradient(90% 90% at 50% 40%, #232327, #0c0c0e 75%)"
          : "radial-gradient(90% 90% at 50% 50%, #26262a, #121214 80%)",
        boxShadow: "inset 0 0 0 1.5px rgba(255,255,255,0.05)",
      }}
      aria-hidden
    >
      {children}
    </div>
  );
}

/** one bud: a rounded head and its stem, each stacked from sections so they read as solid */
function Bud({ r, stem, mirror }: { r: number; stem: number; mirror?: boolean }) {
  const rs = r * 0.42;
  return (
    <div className="absolute" style={{ ...solid, transform: mirror ? "scaleX(-1)" : undefined }}>
      {[-0.8, -0.45, 0, 0.45, 0.8].map((u, i) => {
        const q = Math.sqrt(1 - u * u);
        return (
          <div
            key={`s${i}`}
            className="absolute rounded-full"
            style={{
              left: -rs * q + r * 0.35,
              top: 0,
              width: rs * 2 * q,
              height: stem,
              transform: `translateZ(${u * rs}px)`,
              background: `linear-gradient(90deg, #121214, hsl(240 4% ${20 + (1 - Math.abs(u)) * 10}%) 45%, #101012)`,
            }}
          />
        );
      })}
      {[-0.86, -0.6, -0.3, 0, 0.3, 0.6, 0.86].map((u, i) => {
        const q = Math.sqrt(1 - u * u);
        return (
          <div
            key={`h${i}`}
            className="absolute rounded-full"
            style={{
              left: -r * q,
              top: -r * q,
              width: r * 2 * q,
              height: r * 2 * q,
              transform: `translateZ(${u * r}px)`,
              background: `radial-gradient(circle at 36% 30%, hsl(240 4% ${24 + (1 - Math.abs(u)) * 14}%), #0e0e10 70%)`,
            }}
          />
        );
      })}
    </div>
  );
}

/** OnePlus's photo of the case's front, cut at the seam like the shell behind it */
function FrontPhoto({ part, seam, h }: { part: "lid" | "body"; seam: number; h: number }) {
  return (
    <div
      className="absolute inset-0"
      style={{ clipPath: part === "lid" ? `inset(0 0 ${h - seam}px 0)` : `inset(${seam}px 0 0 0)`, backfaceVisibility: "hidden" }}
    >
      <Image
        src="/images/carry/nord-buds-3-pro-closed.png"
        alt={part === "body" ? "OnePlus Nord Buds 3 Pro case in Starry Black" : ""}
        fill
        sizes="(min-width: 900px) 320px, 50vw"
        loading="eager"
        draggable={false}
        className="object-contain"
      />
    </div>
  );
}

const BUDS = [
  { x: 0.34, rise: 0.3, tilt: -9, mirror: false },
  { x: 0.66, rise: 0.12, tilt: 7, mirror: true },
];

export function Buds({ width, open }: { width: number; open: boolean }) {
  const w = width;
  const h = w * CLOSED;
  const d = w * 0.42;
  const seam = h * SEAM;
  const front = d * 0.2;
  const inside = -d * 0.14;
  const r = w * 0.1;
  const stem = h * 0.42;

  const sections = Array.from({ length: SECTIONS }, (_, i) => {
    const z = -d / 2 + ((front + d / 2) * (i + 0.5)) / SECTIONS;
    return { z, p: profile(z, d), shade: i / (SECTIONS - 1) };
  });

  return (
    <motion.div
      className="relative"
      style={{ width: w, height: h, ...solid }}
      initial={false}
      // its top tips toward you, so you can see in once it opens
      animate={{ rotateX: open ? -46 : 0, y: open ? h * 0.12 : 0 }}
      transition={{ type: "spring", stiffness: 70, damping: 15, delay: open ? 0.12 : 0.25 }}
    >
      {/* the body */}
      {sections.map((s, i) => (
        <Section key={i} {...s} w={w} h={h} seam={seam} part="body" />
      ))}
      <div className="absolute inset-0" style={{ transform: `translateZ(${front}px)`, ...solid }}>
        <FrontPhoto part="body" seam={seam} h={h} />
      </div>
      <SeamFace w={w} d={d} seam={seam} z={inside} up />

      {/* the buds, sunk in their seats until the lid is up */}
      {BUDS.map((b, i) => (
        <motion.div
          key={i}
          className="absolute"
          style={{ left: w * b.x, top: seam + r * 1.15, ...solid, z: inside }}
          initial={false}
          animate={open ? { y: -h * b.rise - r, rotateZ: b.tilt } : { y: 0, rotateZ: 0 }}
          transition={
            open ? { type: "spring", stiffness: 120, damping: 14, delay: 0.95 + i * 0.12 } : { duration: 0.25, ease: "easeIn" }
          }
        >
          <Bud r={r} stem={stem} mirror={b.mirror} />
        </motion.div>
      ))}

      {/* the lid, hinged along the back of the seam */}
      <motion.div
        className="absolute inset-0"
        style={{ ...solid, transformOrigin: `50% ${seam}px ${-d / 2}px` }}
        initial={false}
        animate={{ rotateX: open ? 108 : 0 }}
        transition={open ? { type: "spring", stiffness: 90, damping: 11, delay: 0.6 } : { type: "spring", stiffness: 160, damping: 20 }}
      >
        {sections.map((s, i) => (
          <Section key={i} {...s} w={w} h={h} seam={seam} part="lid" />
        ))}
        <div className="absolute inset-0" style={{ transform: `translateZ(${front}px)`, ...solid }}>
          <FrontPhoto part="lid" seam={seam} h={h} />
        </div>
        <SeamFace w={w} d={d} seam={seam} z={inside} up={false} />
      </motion.div>
    </motion.div>
  );
}

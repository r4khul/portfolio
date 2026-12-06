"use client";

import Image from "next/image";
import { motion } from "motion/react";

/*
 * The Nord Buds 3 Pro case, from OnePlus's own photos: shut, seen from the
 * front, and open, seen from a little above, with the left bud lifted out.
 *
 * Picked up, the lid lets go with a click and swings back on its hinge in 3D,
 * showing its dark inside, while the case tips toward you into the open photo.
 * The left bud, cut out of that photo, starts down in its seat behind the
 * case's front wall and rises to where OnePlus photographed it.
 *
 * Both photos are the same case at the same width, anchored at the bottom, so
 * the body stays put while everything above it changes. Coordinates of the
 * open photo are its own pixels.
 */

const CLOSED = 460 / 596;
const OPEN_W = 600;
const OPEN_H = 718;
/** where the lid meets the body in the closed photo, from the top */
const SEAM = 0.35;
/** the left bud, cut out of the open photo */
const BUD = { x: 97, y: 0, w: 206, h: 297 };
/** how far down in its seat the bud starts */
const SUNK = 196;
/** the open case's front wall, which hides the bud's stem while it is down */
const FRONT = "polygon(0 59%, 10% 57%, 33% 56%, 50% 55.6%, 75% 54.8%, 100% 53.4%, 100% 100%, 0 100%)";

/** the moment the lid lets go, after the case has come up to you */
const AT = 0.55;
const out = [0.22, 1, 0.36, 1] as const;

const solid = { transformStyle: "preserve-3d" } as const;

function Photo({ src, alt }: { src: string; alt: string }) {
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes="(min-width: 900px) 320px, 50vw"
      loading="eager"
      draggable={false}
      className="object-contain object-bottom"
    />
  );
}

export function Buds({ width, open }: { width: number; open: boolean }) {
  const w = width;
  const h = w * CLOSED;
  const seam = h * SEAM;
  const depth = w * 0.4;
  const k = w / OPEN_W;
  const openH = OPEN_H * k;
  const closed = "/images/carry/nord-buds-3-pro-closed.png";

  return (
    <motion.div
      className="relative"
      style={{ width: w, height: h, transformOrigin: "50% 100%", ...solid }}
      initial={false}
      // the click as the lid lets go
      animate={open ? { scaleX: [1, 1.02, 0.996, 1], scaleY: [1, 0.972, 1.008, 1] } : { scaleX: 1, scaleY: 1 }}
      transition={{ duration: 0.42, delay: open ? AT : 0, ease: "easeOut" }}
    >
      {/* the open case, tipping toward you as it takes over from the shut one */}
      <motion.div
        className="absolute inset-x-0 bottom-0"
        style={{ height: openH, transformOrigin: "50% 100%" }}
        initial={false}
        animate={open ? { opacity: 1, rotateX: 0 } : { opacity: 0, rotateX: 16 }}
        transition={
          open
            ? { opacity: { duration: 0.16, delay: AT + 0.1 }, rotateX: { duration: 0.6, delay: AT + 0.06, ease: out } }
            : { duration: 0.16, delay: 0.14 }
        }
      >
        <Photo src="/images/carry/nord-buds-3-pro-open-empty.png" alt="OnePlus Nord Buds 3 Pro case open, with one bud lifted out" />

        {/* the left bud: down in its seat, then up and out */}
        <motion.div
          className="absolute"
          style={{ left: BUD.x * k, top: BUD.y * k, width: BUD.w * k, height: BUD.h * k, transformOrigin: "50% 90%" }}
          initial={false}
          animate={open ? { y: 0, rotate: 0 } : { y: SUNK * k, rotate: 5 }}
          transition={
            open
              ? { type: "spring", stiffness: 150, damping: 15, mass: 0.9, delay: AT + 0.42 }
              : { duration: 0.2, ease: "easeIn" }
          }
        >
          <Image
            src="/images/carry/nord-buds-3-pro-left-bud.png"
            alt=""
            fill
            sizes="(min-width: 900px) 110px, 28vw"
            loading="eager"
            draggable={false}
          />
        </motion.div>

        {/* the case's front wall, in front of the bud's stem */}
        <div className="absolute inset-0" style={{ clipPath: FRONT }} aria-hidden>
          <Photo src="/images/carry/nord-buds-3-pro-open-empty.png" alt="" />
        </div>
      </motion.div>

      {/* the shut case's body: tips with the case as it hands over */}
      <motion.div
        className="absolute inset-0"
        style={{ clipPath: `inset(${SEAM * 100}% 0 0 0)`, transformOrigin: "50% 100%" }}
        initial={false}
        animate={open ? { opacity: 0, rotateX: -12 } : { opacity: 1, rotateX: 0 }}
        transition={
          open
            ? { opacity: { duration: 0.12, delay: AT + 0.16 }, rotateX: { duration: 0.5, delay: AT + 0.04, ease: out } }
            : { duration: 0.16, delay: 0.12 }
        }
      >
        <Photo src={closed} alt="OnePlus Nord Buds 3 Pro case, shut" />
      </motion.div>

      {/* the lid, swinging back on its hinge and showing its inside */}
      <motion.div
        className="absolute inset-0"
        style={{ ...solid, transformOrigin: `50% ${seam}px ${-depth}px` }}
        initial={false}
        animate={open ? { rotateX: 64, opacity: 0 } : { rotateX: 0, opacity: 1 }}
        transition={
          open
            ? {
                rotateX: { duration: 0.36, delay: AT, ease: [0.3, 0.7, 0.25, 1] },
                opacity: { duration: 0.14, delay: AT + 0.14 },
              }
            : { rotateX: { type: "spring", stiffness: 280, damping: 26, delay: 0.1 }, opacity: { duration: 0.08, delay: 0.1 } }
        }
        aria-hidden
      >
        <div className="absolute inset-0" style={{ clipPath: `inset(0 0 ${h - seam}px 0)`, backfaceVisibility: "hidden" }}>
          <Photo src={closed} alt="" />
        </div>
        <div
          className="absolute rounded-[50%]"
          style={{
            left: w * 0.035,
            top: seam,
            width: w * 0.93,
            height: depth,
            transformOrigin: "50% 0",
            transform: "rotateX(-90deg)",
            backfaceVisibility: "hidden",
            // the lid's inside: a dark, glossy shell inside a lit lip, as in the open photo
            background: "radial-gradient(70% 80% at 50% 62%, #3a3a40, #26262a 55%, #1a1a1d 85%)",
            border: `${Math.max(1.5, w * 0.008)}px solid #46464c`,
            boxShadow: "inset 0 0 0 1px rgba(0,0,0,0.6), inset 0 -10px 18px rgba(255,255,255,0.05)",
          }}
        />
      </motion.div>
    </motion.div>
  );
}

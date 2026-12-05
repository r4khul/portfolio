"use client";

import Image from "next/image";
import { motion } from "motion/react";
import { profile } from "@/data/profile";
import { clockParts, useNow } from "../use-now";

/*
 * The Pixel lies face down on the desk. Picked up, it lifts, tips toward you
 * and turns over in one motion, then its screen wakes to the lock screen,
 * which keeps the real time. Stacked slices between the two faces give it its
 * thickness while it turns.
 */

const RATIO = 480 / 1012;
const SLICES = 9;
const CORNER = "15.5% / 7.4%";

const DAY = new Intl.DateTimeFormat("en-GB", { weekday: "short", day: "numeric", month: "short" });

export function Pixel({ width, open }: { width: number; open: boolean }) {
  const height = width / RATIO;
  const depth = width * 0.12;
  const now = useNow();
  const t = now ? clockParts(now, profile.timezone) : null;

  return (
    <motion.div
      className="relative"
      style={{ width, height, transformStyle: "preserve-3d" }}
      initial={false}
      animate={{ rotateY: open ? 180 : 0, rotateX: open ? [0, -22, 0] : 0, rotateZ: open ? [0, -7, 0] : 0 }}
      transition={{
        rotateY: { type: "spring", stiffness: 70, damping: 15, mass: 1, delay: open ? 0.18 : 0 },
        rotateX: { duration: open ? 1.1 : 0.5, delay: open ? 0.14 : 0, ease: "easeInOut" },
        rotateZ: { duration: open ? 1.1 : 0.5, delay: open ? 0.14 : 0, ease: "easeInOut" },
      }}
    >
      {Array.from({ length: SLICES }, (_, i) => (
        <div
          key={i}
          className="absolute inset-[0.6%] bg-[#232625]"
          style={{
            borderRadius: CORNER,
            transform: `translateZ(${-depth / 2 + (depth * (i + 0.5)) / SLICES}px)`,
          }}
          aria-hidden
        />
      ))}

      <div
        className="absolute inset-0 overflow-hidden"
        style={{ transform: `translateZ(${depth / 2}px)`, backfaceVisibility: "hidden", borderRadius: CORNER }}
      >
        <Image
          src="/images/carry/pixel-10a-obsidian-flat-back.png"
          alt="Google Pixel 10a in Obsidian, lying face down"
          fill
          sizes="(min-width: 900px) 300px, 50vw"
          loading="eager"
          draggable={false}
          className="object-contain"
        />
      </div>

      <div
        className="absolute inset-0 overflow-hidden"
        style={{
          transform: `rotateY(180deg) translateZ(${depth / 2}px)`,
          backfaceVisibility: "hidden",
          borderRadius: CORNER,
        }}
      >
        <Image
          src="/images/carry/pixel-10a-obsidian-front.png"
          alt="Google Pixel 10a in Obsidian, lock screen"
          fill
          sizes="(min-width: 900px) 300px, 50vw"
          loading="eager"
          draggable={false}
          className="object-contain"
        />
        {/* the lock screen clock, rising into place as the screen wakes */}
        <motion.div
          className="absolute inset-x-0 flex flex-col items-center text-[#e8f0ff]"
          style={{ top: "13%", textShadow: "0 1px 12px rgba(0,0,0,0.25)" }}
          initial={false}
          animate={open ? { y: 0, opacity: 1 } : { y: width * 0.06, opacity: 0 }}
          transition={{ duration: 0.6, delay: open ? 0.95 : 0, ease: [0.22, 1, 0.36, 1] }}
          suppressHydrationWarning
        >
          <span className="font-sans font-medium tracking-tight opacity-90" style={{ fontSize: width * 0.052 }}>
            {now ? DAY.format(now) : " "}
          </span>
          <span
            className="mt-[4%] flex flex-col items-center font-sans font-light tabular-nums leading-[0.86] tracking-[-0.04em]"
            style={{ fontSize: width * 0.36 }}
          >
            <span>{t?.hh ?? "--"}</span>
            <span className="text-[#bcd4ff]">{t?.mm ?? "--"}</span>
          </span>
        </motion.div>
        {/* the screen asleep until it is turned to you */}
        <motion.div
          className="pointer-events-none absolute inset-[2.6%_3.4%] bg-black"
          style={{ borderRadius: "12% / 5.6%" }}
          initial={false}
          animate={{ opacity: open ? 0 : 1 }}
          transition={{ duration: open ? 0.5 : 0.15, delay: open ? 0.85 : 0 }}
        />
      </div>
    </motion.div>
  );
}

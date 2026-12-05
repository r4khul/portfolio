"use client";

import Image from "next/image";
import { motion } from "motion/react";

/*
 * A MacBook Air built in 3D: a deck, and a lid hinged on its far edge. Closed,
 * the lid shows Apple's own photo of the Midnight lid. Opened, the laptop
 * tips back, the lid swings up past vertical and the screen (Apple's own
 * photo of the display) wakes once it is up.
 *
 * Sizes are in centimetres of the real machine, scaled by `cm`.
 */

const W = 30.41;
const D = 21.5;
const DECK_T = 0.62;
const LID_T = 0.48;

// esc, function keys, Touch ID / number row / tab row / caps row / shift row / bottom row
const ROWS: { h: number; keys: number[] }[] = [
  { h: 0.62, keys: [1.45, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { h: 1, keys: [1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.5] },
  { h: 1, keys: [1.5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1] },
  { h: 1, keys: [1.8, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1.75] },
  { h: 1, keys: [2.3, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 2.3] },
  { h: 1, keys: [1, 1, 1, 1.25, 5.05, 1.25, 1, 3] },
];

function Keyboard() {
  return (
    <div className="mb-keywell">
      {ROWS.map((row, r) => (
        <div key={r} className="mb-keyrow" style={{ flexGrow: row.h }}>
          {row.keys.map((k, i) =>
            r === 5 && i === row.keys.length - 1 ? (
              // the inverted-T arrow cluster
              <div key={i} className="mb-arrows" style={{ flexGrow: k }}>
                <span className="mb-key mb-key--half" />
                <span className="mb-key mb-key--half" />
                <span className="mb-key mb-key--half" />
                <span className="mb-key mb-key--half mb-key--up" />
              </div>
            ) : (
              <span
                key={i}
                className={`mb-key ${r === 0 && i === row.keys.length - 1 ? "mb-key--touchid" : ""}`}
                style={{ flexGrow: k }}
              />
            ),
          )}
        </div>
      ))}
    </div>
  );
}

export function MacBook({ cm, open }: { cm: number; open: boolean }) {
  const w = W * cm;
  const d = D * cm;

  return (
    <motion.div
      className="relative"
      style={{ width: w, height: d, transformStyle: "preserve-3d" }}
      initial={false}
      animate={{ rotateX: open ? 56 : 0, y: open ? d * 0.2 : 0 }}
      transition={{ type: "spring", stiffness: 60, damping: 16, delay: open ? 0.1 : 0.55 }}
    >
      {/* deck */}
      <div className="mb-deck absolute inset-0" style={{ transform: "translateZ(0px)" }}>
        <Keyboard />
        <div className="mb-trackpad" />
        <div className="mb-scoop" />
      </div>
      <div
        className="mb-edge absolute left-[1.2%] w-[97.6%]"
        style={{ top: "100%", height: DECK_T * cm, transformOrigin: "top", transform: "rotateX(-90deg)" }}
        aria-hidden
      />

      {/* lid, hinged on its far edge */}
      <motion.div
        className="absolute inset-0"
        style={{ transformStyle: "preserve-3d", transformOrigin: "50% 0%" }}
        initial={false}
        animate={{ rotateX: open ? 112 : 0 }}
        transition={{ type: "spring", stiffness: 48, damping: 13, delay: open ? 0.5 : 0 }}
      >
        {/* outside: logo up, read from the far side as on the real lid */}
        <div
          className="mb-lid absolute inset-0 overflow-hidden"
          style={{ transform: `translateZ(${LID_T * cm}px)`, backfaceVisibility: "hidden" }}
        >
          <Image
            src="/images/carry/macbook-lid-top.jpg"
            alt="MacBook Air in Midnight, lid closed"
            fill
            sizes="(min-width: 900px) 720px, 95vw"
            loading="eager"
            draggable={false}
            className="rotate-180 object-cover"
          />
        </div>

        {/* inside: the display, facing the deck until it opens */}
        <div
          className="mb-screen absolute inset-0 overflow-hidden"
          style={{ transform: "rotateX(180deg) translateZ(0.5px)", backfaceVisibility: "hidden" }}
        >
          <Image
            src="/images/carry/macbook-lid-screen.png"
            alt="MacBook Air display"
            fill
            sizes="(min-width: 900px) 720px, 95vw"
            loading="eager"
            draggable={false}
            className="object-fill"
          />
          <motion.div
            className="absolute inset-[2.2%_1.6%_6%] rounded-[1.4%] bg-black"
            initial={false}
            animate={{ opacity: open ? 0 : 1 }}
            transition={{ duration: open ? 0.9 : 0.2, delay: open ? 1.25 : 0 }}
          />
        </div>

        {/* the lid's front edge */}
        <div
          className="mb-edge absolute left-[1.2%] w-[97.6%]"
          style={{ top: "100%", height: LID_T * cm, transformOrigin: "top", transform: "rotateX(90deg)" }}
          aria-hidden
        />
      </motion.div>
    </motion.div>
  );
}

"use client";

import Link from "next/link";
import { motion } from "motion/react";
import { MirrorCube } from "@/components/carry/objects/mirror-cube";
import { useAudioFeedback } from "@/lib/hooks/use-audio-feedback";

/*
 * The way to /carry: a status on my photo, where a chat app puts its dot. It
 * is the mirror cube I take everywhere, forever scrambling and solving itself.
 * Picking it up opens the desk.
 */

export function CarryStatus() {
  const { playClick } = useAudioFeedback();

  return (
    <motion.div
      className="absolute top-[85.4%] left-[85.4%] z-20 -translate-x-1/2 -translate-y-1/2"
      initial={{ scale: 0, opacity: 0 }}
      animate={{ scale: 1, opacity: 1 }}
      transition={{ type: "spring", stiffness: 260, damping: 16, delay: 0.9 }}
    >
      <Link
        href="/carry"
        onClick={playClick}
        aria-label="What's on my desk: open Carry"
        className="group relative flex size-10 items-center justify-center rounded-full bg-background p-[3px] outline-none transition-transform duration-300 ease-out hover:scale-110 focus-visible:scale-110 focus-visible:ring-2 focus-visible:ring-foreground/30 sm:size-12 sm:p-1"
      >
        {/* the ring is the page colour, cut out of the photo; the cube sits on a soft disc inside it */}
        <span className="pointer-events-none flex size-full items-center justify-center rounded-full border border-edge bg-surface">
          <span className="flex items-center justify-center max-sm:scale-[0.82]">
            <MirrorCube size={19} open spin label="A mirror cube, solving itself" />
          </span>
        </span>

        {/* what it is, like a status line on hover */}
        <span className="pointer-events-none absolute top-1/2 left-full ml-2.5 -translate-y-1/2 translate-x-[-4px] rounded-full border border-edge bg-background px-2.5 py-1 font-mono text-[10px] whitespace-nowrap text-muted opacity-0 shadow-sm transition-[opacity,translate] duration-200 group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:translate-x-0 group-focus-visible:opacity-100">
          what&rsquo;s on my desk →
        </span>
      </Link>
    </motion.div>
  );
}

"use client";

import { useCallback, useEffect, useRef } from "react";
import { useAudioContext } from "@/lib/contexts/audio-context";
import { playSfx, type SfxName } from "@/lib/sfx";

/**
 * The desk's own sounds, timed to what they belong to: a lid at the moment it
 * lifts, a beep as the backlight comes on. Unlike the site's tap sounds these
 * play on phones too, because each one answers something the reader chose to
 * do; the mute switch still silences all of them.
 */
export function useCarrySound() {
  const { isMuted } = useAudioContext();
  const muted = useRef(isMuted);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    muted.current = isMuted;
  }, [isMuted]);

  useEffect(() => () => timers.current.forEach((t) => window.clearTimeout(t)), []);

  const play = useCallback((name: SfxName, { delay = 0, volume = 1, rate = 1 } = {}) => {
    if (muted.current) return;
    if (!delay) {
      playSfx(name, volume, rate);
      return;
    }
    timers.current.push(window.setTimeout(() => !muted.current && playSfx(name, volume, rate), delay));
  }, []);

  /** drop anything still waiting to play, as when the reader changes their mind */
  const cancel = useCallback(() => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  }, []);

  return { play, cancel };
}

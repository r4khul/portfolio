"use client";

import { useEffect, useState } from "react";

/**
 * The current time, ticking on the second. Null until mounted, so nothing
 * time-dependent is rendered on the server and hydration always matches.
 */
export function useNow(): Date | null {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    let id = 0;
    const tick = () => {
      setNow(new Date());
      // land each tick just after the second turns, so seconds never stutter
      id = window.setTimeout(tick, 1000 - (Date.now() % 1000) + 8);
    };
    tick();
    return () => window.clearTimeout(id);
  }, []);

  return now;
}

/** Wall-clock parts in a time zone, from one Intl call. */
export function clockParts(now: Date, timeZone: string) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    weekday: "short",
    month: "numeric",
    day: "numeric",
    hour12: false,
  }).formatToParts(now);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? "";
  return {
    hh: get("hour") === "24" ? "00" : get("hour"),
    mm: get("minute"),
    ss: get("second"),
    weekday: get("weekday").toUpperCase().slice(0, 3),
    month: Number(get("month")),
    day: Number(get("day")),
  };
}

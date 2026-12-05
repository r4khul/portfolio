"use client";

import { useEffect, useState } from "react";
import { profile } from "@/data/profile";

/*
 * The AE-1200's multi-time row, live: home first, then three of the cities the
 * watch keeps on its map. Codes are the ones the watch itself prints.
 */
const CITIES = [
  { code: "HOME", tz: profile.timezone },
  { code: "LON", tz: "Europe/London" },
  { code: "NYC", tz: "America/New_York" },
  { code: "TYO", tz: "Asia/Tokyo" },
] as const;

function read(tz: string, now: Date) {
  const parts = new Intl.DateTimeFormat("en-GB", {
    hour: "2-digit",
    minute: "2-digit",
    weekday: "short",
    hour12: false,
    timeZone: tz,
  }).formatToParts(now);
  const get = (type: string) => parts.find((p) => p.type === type)?.value ?? "";
  return { hh: get("hour"), mm: get("minute"), day: get("weekday").toUpperCase().slice(0, 3) };
}

export function WorldTime() {
  // Nothing time-dependent renders on the server, so hydration always matches.
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  const blink = now ? now.getSeconds() % 2 === 0 : true;

  return (
    <div
      className="carry-lcd grid grid-cols-4 gap-px overflow-hidden rounded-lg"
      role="group"
      aria-label="Current time at home, in London, New York and Tokyo"
    >
      {CITIES.map((city, i) => {
        const t = now ? read(city.tz, now) : null;
        return (
          <div key={city.code} className="flex flex-col gap-0.5 px-2 py-2 sm:px-2.5">
            <span className="flex items-center justify-between font-mono text-[8.5px] tracking-[0.14em] opacity-70">
              <span>{city.code}</span>
              <span>{t?.day ?? "---"}</span>
            </span>
            <span
              className={`font-mono tabular-nums leading-none tracking-tight ${
                i === 0 ? "text-[19px] font-semibold" : "text-[17px] font-medium"
              }`}
              suppressHydrationWarning
            >
              {t ? t.hh : "--"}
              <span className={blink || i !== 0 ? "opacity-100" : "opacity-25"}>:</span>
              {t ? t.mm : "--"}
            </span>
          </div>
        );
      })}
    </div>
  );
}

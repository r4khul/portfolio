"use client";

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "motion/react";
import { ChevronLeft, ChevronRight, X } from "lucide-react";
import type { CarryItem } from "@/data/carry";
import { WorldTime } from "./world-time";

/** edges fade where there is more to scroll, so nothing ever looks cut off */
function useScrollFade() {
  const ref = useRef<HTMLElement>(null);
  const [fade, setFade] = useState({ top: false, bottom: false });
  const update = useCallback(() => {
    const el = ref.current;
    if (!el) return;
    const top = el.scrollTop > 2;
    const bottom = el.scrollTop + el.clientHeight < el.scrollHeight - 2;
    setFade((f) => (f.top === top && f.bottom === bottom ? f : { top, bottom }));
  }, []);
  const mask = `linear-gradient(to bottom, ${fade.top ? "transparent, #000 28px" : "#000"}, ${fade.bottom ? "#000 calc(100% - 28px), transparent" : "#000"})`;
  return { ref, update, mask };
}

export function DetailPanel({
  item,
  index,
  total,
  side,
  compact,
  panel,
  sheetMax,
  onMeasure,
  onClose,
  onStep,
}: {
  item: CarryItem;
  index: number;
  total: number;
  /** a column on the right on wide screens, a sheet at the bottom otherwise */
  side: boolean;
  /** a short screen: tighter type */
  compact: boolean;
  /** the side column's width and its distance from the right edge */
  panel: { w: number; right: number };
  /** the tallest the sheet may grow, in px */
  sheetMax: number;
  /** the sheet's natural height, so the object can take the rest */
  onMeasure: (h: number) => void;
  onClose: () => void;
  onStep: (by: number) => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const { ref, update, mask } = useScrollFade();

  useEffect(() => {
    closeRef.current?.focus({ preventScroll: true });
  }, []);

  // measure what the sheet holds, and keep the fades honest as it changes
  useLayoutEffect(() => {
    const el = innerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      onMeasure(el.offsetHeight);
      update();
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [onMeasure, update]);

  useEffect(() => {
    ref.current?.scrollTo({ top: 0 });
    update();
  }, [item.id, ref, update]);

  const iconButton =
    "tactile flex size-9 items-center justify-center rounded-full text-muted transition-colors hover:text-foreground";

  return (
    <motion.section
      ref={ref}
      aria-label={`${item.name} ${item.tag}`}
      onScroll={update}
      className={
        side
          ? "absolute z-40 flex flex-col justify-[safe_center] overflow-y-auto overscroll-contain px-3 [scrollbar-width:none]"
          : "absolute inset-x-0 bottom-0 z-40 overflow-y-auto overscroll-contain px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] [scrollbar-width:none]"
      }
      style={
        side
          ? // clear of the top bar, centred in what is left; a little wider than the column so nothing at its edge is clipped
            { width: panel.w + 24, right: panel.right - 12, top: 64, bottom: 16, maskImage: mask, WebkitMaskImage: mask }
          : // the sheet settles onto the desk colour so nothing behind it reads through the text
            {
              maxHeight: sheetMax,
              touchAction: "pan-y",
              background: "linear-gradient(to bottom, transparent, var(--desk) 1.5rem)",
              maskImage: mask,
              WebkitMaskImage: mask,
            }
      }
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0, transition: { duration: 0.4, delay: 0.3, ease: [0.22, 1, 0.36, 1] } }}
      exit={{ opacity: 0, y: 6, transition: { duration: 0.18 } }}
    >
      <div ref={innerRef} className={side ? "py-2" : "mx-auto max-w-[560px] pt-6"}>
        <div className="flex items-center justify-between">
          <span className="font-mono text-[10px] tracking-widest text-faint tabular-nums" aria-live="polite">
            {String(index + 1).padStart(2, "0")} / {String(total).padStart(2, "0")}
          </span>
          <div className="flex items-center gap-2">
            <button type="button" aria-label="Previous" onClick={() => onStep(-1)} className={iconButton}>
              <ChevronLeft className="size-4" />
            </button>
            <button type="button" aria-label="Next" onClick={() => onStep(1)} className={iconButton}>
              <ChevronRight className="size-4" />
            </button>
            <button ref={closeRef} type="button" aria-label="Put it back" onClick={onClose} className={iconButton}>
              <X className="size-4" />
            </button>
          </div>
        </div>

        {/* the controls stay put; only what they describe swaps, quickly */}
        <AnimatePresence mode="wait" initial={false}>
          <motion.div
            key={item.id}
            initial={{ opacity: 0, y: 6 }}
            animate={{ opacity: 1, y: 0, transition: { duration: 0.22, ease: [0.22, 1, 0.36, 1] } }}
            exit={{ opacity: 0, y: -4, transition: { duration: 0.1 } }}
          >
            <p className={`font-mono text-[10px] uppercase tracking-[0.18em] text-faint ${side && !compact ? "mt-6" : "mt-4"}`}>
              {item.maker} · {item.role}
            </p>
            <h2
              className={`mt-2 pb-1 font-serif leading-[1.05] tracking-tight text-balance ${side && !compact ? "text-[clamp(40px,4vw,52px)]" : "text-[40px]"}`}
            >
              {item.name} <em className="pr-[0.08em] text-muted">{item.tag}</em>
            </h2>
            <p className="mt-2 flex items-center gap-2 text-[13px] text-muted">
              <span
                className="size-3 shrink-0 rounded-full ring-1 ring-edge-strong ring-offset-2 ring-offset-transparent"
                style={{ background: item.colour.swatch }}
                aria-hidden
              />
              {item.colour.name}
            </p>
            <p className="mt-4 text-[14px] leading-[1.7] text-muted">{item.note}</p>

            <dl className="mt-5 divide-y divide-edge border-y border-edge">
              {item.specs.map((spec) => (
                <div key={spec.label} className="flex items-baseline justify-between gap-4 py-2">
                  <dt className="shrink-0 font-mono text-[10px] uppercase tracking-[0.14em] text-faint">{spec.label}</dt>
                  <dd className="min-w-0 text-right font-mono text-[12px] text-foreground">{spec.value}</dd>
                </div>
              ))}
            </dl>

            {item.id === "casio-ae-1200whd" ? (
              <div className="mt-4">
                <WorldTime />
              </div>
            ) : null}

          </motion.div>
        </AnimatePresence>

        <p className="mt-4 hidden font-mono text-[10px] text-faint [@media(hover:hover)]:block">
          Move to turn it · ← → to browse · esc to put it back
        </p>
      </div>
    </motion.section>
  );
}

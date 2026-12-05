"use client";

import type { RefObject } from "react";
import { FACES, chrome, lightness, plastic, type Piece, type Vec } from "./geometry";

/*
 * The cube's DOM: a view that turns the whole thing, and 27 pieces of six
 * faces each, every mirror tile framed in black plastic. Pieces and faces are
 * moved and lit frame by frame through their refs (see `paint`), never by
 * React, so a turn costs no re-render.
 */
export function CubeBody({
  size,
  list,
  core,
  view,
  viewRef,
  pieceRefs,
  faceRefs,
  interactive = false,
}: {
  size: number;
  list: Piece[];
  core: Vec;
  /** the view's transform before the first frame paints */
  view: string;
  viewRef: RefObject<HTMLDivElement | null>;
  pieceRefs: RefObject<(HTMLDivElement | null)[]>;
  faceRefs: RefObject<(HTMLDivElement | null)[]>;
  /** marks every face with its piece and side, for picking a layer to turn */
  interactive?: boolean;
}) {
  const gap = Math.max(0.4, size * 0.004);
  // each mirror tile sits on black plastic, which shows as a dark frame round it
  const frame = Math.max(0.55, size * 0.026);

  return (
    <div ref={viewRef} className="absolute inset-0" style={{ transformStyle: "preserve-3d", transform: view }}>
      <div className="absolute top-1/2 left-1/2" style={{ transformStyle: "preserve-3d" }}>
        {list.map((p, i) => (
          <div
            key={i}
            ref={(el) => {
              pieceRefs.current[i] = el;
            }}
            className="absolute top-0 left-0"
            style={{
              transformStyle: "preserve-3d",
              transform: `translate3d(${core[0]}px,${core[1]}px,${core[2]}px) translate3d(${p.offset[0]}px,${p.offset[1]}px,${p.offset[2]}px)`,
            }}
          >
            {FACES.map((f, j) => {
              const [w, h] = f.size(p.dims);
              const outer = f.outer(p.grid);
              return (
                <div
                  key={j}
                  ref={(el) => {
                    faceRefs.current[i * 6 + j] = el;
                  }}
                  data-piece={interactive ? i : undefined}
                  data-face={interactive ? j : undefined}
                  className="absolute"
                  style={{
                    width: w - gap,
                    height: h - gap,
                    left: -(w - gap) / 2,
                    top: -(h - gap) / 2,
                    transform: f.place(p.dims),
                    backfaceVisibility: "hidden",
                    borderRadius: size * 0.018,
                    border: outer ? `${frame}px solid #08090a` : undefined,
                    background: outer ? chrome(lightness(f.n)) : plastic(lightness(f.n)),
                    boxSizing: "border-box",
                    boxShadow: outer ? `inset 0 0 0 ${Math.max(0.3, frame * 0.18)}px rgba(255,255,255,0.08)` : undefined,
                  }}
                />
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}

/*
 * LCD segments, drawn the way the AE-1200 draws them: italic seven-segment
 * digits for the time and date, fourteen segments for the weekday. Unlit
 * segments stay faintly visible, as they do on the real glass.
 */

const GHOST = 0.07;

type Box = { x: number; y: number; w: number; h: number; skew?: number };

/** Places a digit box with its italic lean pivoting on the baseline. */
function lean({ x, y, h, skew = 0 }: Box) {
  return `translate(${x} ${y + h}) skewX(${-skew}) translate(0 ${-h})`;
}

const SEVEN: Record<string, string> = {
  "0": "abcdef",
  "1": "bc",
  "2": "abged",
  "3": "abgcd",
  "4": "fgbc",
  "5": "afgcd",
  "6": "afgedc",
  "7": "abc",
  "8": "abcdefg",
  "9": "abcdfg",
  "-": "g",
  " ": "",
};

function hex(x0: number, x1: number, y: number, t: number, vertical: boolean) {
  const p = vertical
    ? [
        [y, x0],
        [y - t / 2, x0 + t / 2],
        [y - t / 2, x1 - t / 2],
        [y, x1],
        [y + t / 2, x1 - t / 2],
        [y + t / 2, x0 + t / 2],
      ]
    : [
        [x0, y],
        [x0 + t / 2, y - t / 2],
        [x1 - t / 2, y - t / 2],
        [x1, y],
        [x1 - t / 2, y + t / 2],
        [x0 + t / 2, y + t / 2],
      ];
  return p.map(([a, b]) => `${a.toFixed(2)},${b.toFixed(2)}`).join(" ");
}

export function Seg7({ ch, t, ...box }: Box & { ch: string; t: number }) {
  const { w, h } = box;
  const g = t * 0.18;
  const L = t / 2;
  const R = w - t / 2;
  const T = t / 2;
  const M = h / 2;
  const B = h - t / 2;
  const segs: Record<string, string> = {
    a: hex(L + g, R - g, T, t, false),
    d: hex(L + g, R - g, B, t, false),
    g: hex(L + g, R - g, M, t, false),
    b: hex(T + g, M - g, R, t, true),
    c: hex(M + g, B - g, R, t, true),
    e: hex(M + g, B - g, L, t, true),
    f: hex(T + g, M - g, L, t, true),
  };
  const lit = SEVEN[ch] ?? "";
  return (
    <g transform={lean(box)}>
      {Object.entries(segs).map(([k, pts]) => (
        <polygon key={k} points={pts} opacity={lit.includes(k) ? 1 : GHOST} />
      ))}
    </g>
  );
}

const FOURTEEN: Record<string, string[]> = {
  S: ["a", "f", "g1", "g2", "c", "d"],
  U: ["b", "c", "d", "e", "f"],
  N: ["b", "c", "e", "f", "h", "m"],
  M: ["b", "c", "e", "f", "h", "j"],
  O: ["a", "b", "c", "d", "e", "f"],
  T: ["a", "i", "l"],
  E: ["a", "d", "e", "f", "g1"],
  W: ["b", "c", "e", "f", "k", "m"],
  D: ["a", "b", "c", "d", "i", "l"],
  H: ["b", "c", "e", "f", "g1", "g2"],
  F: ["a", "e", "f", "g1"],
  R: ["a", "b", "e", "f", "g1", "g2", "m"],
  I: ["a", "d", "i", "l"],
  A: ["a", "b", "c", "e", "f", "g1", "g2"],
};

export function Seg14({ ch, t, ...box }: Box & { ch: string; t: number }) {
  const { w, h } = box;
  const i = t * 0.9;
  const [l, r, top, mid, bot, cx] = [i, w - i, i, h / 2, h - i, w / 2];
  const lines: Record<string, [number, number, number, number]> = {
    a: [l, top, r, top],
    b: [r, top, r, mid],
    c: [r, mid, r, bot],
    d: [l, bot, r, bot],
    e: [l, mid, l, bot],
    f: [l, top, l, mid],
    g1: [l, mid, cx, mid],
    g2: [cx, mid, r, mid],
    h: [l, top, cx, mid],
    i: [cx, top, cx, mid],
    j: [r, top, cx, mid],
    k: [cx, mid, l, bot],
    l: [cx, mid, cx, bot],
    m: [cx, mid, r, bot],
  };
  const lit = FOURTEEN[ch] ?? [];
  return (
    <g transform={lean(box)} strokeWidth={t} strokeLinecap="round" fill="none" stroke="currentColor">
      {Object.entries(lines).map(([k, [x1, y1, x2, y2]]) => (
        <line key={k} x1={x1} y1={y1} x2={x2} y2={y2} opacity={lit.includes(k) ? 1 : GHOST * 0.8} />
      ))}
    </g>
  );
}

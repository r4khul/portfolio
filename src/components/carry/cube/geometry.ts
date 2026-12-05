/*
 * The geometry of a 3×3 mirror cube, shared by the one that solves itself and
 * the one you can play with: where it is cut, how its pieces turn, how its
 * chrome catches the light, and how to draw a frame of it.
 *
 * Rotations are 3×3 matrices in CSS's axes (x right, y down, z toward you),
 * matching rotateX / rotateY / rotateZ, so they can go straight into matrix3d.
 */

export type Mat = number[];
export type Vec = [number, number, number];
export type Move = { axis: number; layer: number; dir: number };

/** where each axis is cut, as fractions of the edge: thin, middle, thick */
export const CUTS = [
  [0.26, 0.33, 0.41],
  [0.28, 0.33, 0.39],
  [0.23, 0.33, 0.44],
];

export const TILT = 52;
export const TURN = 45;
export const LIGHT: Vec = (() => {
  const v: Vec = [-0.45, -0.7, 0.55];
  const n = Math.hypot(...v);
  return v.map((x) => x / n) as Vec;
})();

/** the same rotations as CSS rotateX / rotateY / rotateZ */
export function rot(axis: number, a: number): Mat {
  const c = Math.cos(a);
  const s = Math.sin(a);
  if (axis === 0) return [1, 0, 0, 0, c, -s, 0, s, c];
  if (axis === 1) return [c, 0, s, 0, 1, 0, -s, 0, c];
  return [c, -s, 0, s, c, 0, 0, 0, 1];
}

export function mul(a: Mat, b: Mat): Mat {
  const r = [0, 0, 0, 0, 0, 0, 0, 0, 0];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++) r[i * 3 + j] = a[i * 3] * b[j] + a[i * 3 + 1] * b[3 + j] + a[i * 3 + 2] * b[6 + j];
  return r;
}

export const apply = (m: Mat, v: Vec): Vec => [
  m[0] * v[0] + m[1] * v[1] + m[2] * v[2],
  m[3] * v[0] + m[4] * v[1] + m[5] * v[2],
  m[6] * v[0] + m[7] * v[1] + m[8] * v[2],
];

export const quarter = (axis: number, dir: number) => rot(axis, (dir * Math.PI) / 2).map(Math.round);
export const matrix3d = (m: Mat) => `matrix3d(${m[0]},${m[3]},${m[6]},0,${m[1]},${m[4]},${m[7]},0,${m[2]},${m[5]},${m[8]},0,0,0,0,1)`;
export const IDENTITY: Mat = [1, 0, 0, 0, 1, 0, 0, 0, 1];
export const ease = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);

/** how bright chrome looks facing this way, seen from the front */
export function lightness(n: Vec) {
  const r: Vec = [2 * n[2] * n[0], 2 * n[2] * n[1], 2 * n[2] * n[2] - 1];
  const room = 0.45 - 0.4 * r[1] + 0.25 * r[2] - 0.15 * r[0];
  const glint = Math.max(0, r[0] * LIGHT[0] + r[1] * LIGHT[1] + r[2] * LIGHT[2]) ** 16;
  return 24 + Math.min(1, Math.max(0, room + glint * 0.5)) * 70;
}

export const chrome = (l: number) =>
  `linear-gradient(135deg, hsl(214 9% ${Math.min(98, l + 9)}%), hsl(214 6% ${Math.max(8, l - 7)}%) 52%, hsl(214 9% ${Math.min(98, l + 3)}%))`;

/** the black plastic a turn uncovers, lit just enough to read as a surface */
export const plastic = (l: number) => `hsl(220 5% ${Math.round(9 + (l - 24) * 0.22)}%)`;

export const FACES: { n: Vec; size: (d: Vec) => [number, number]; place: (d: Vec) => string; outer: (g: Vec) => boolean }[] = [
  { n: [0, 0, 1], size: (d) => [d[0], d[1]], place: (d) => `translateZ(${d[2] / 2}px)`, outer: (g) => g[2] === 1 },
  { n: [0, 0, -1], size: (d) => [d[0], d[1]], place: (d) => `rotateY(180deg) translateZ(${d[2] / 2}px)`, outer: (g) => g[2] === -1 },
  { n: [1, 0, 0], size: (d) => [d[2], d[1]], place: (d) => `rotateY(90deg) translateZ(${d[0] / 2}px)`, outer: (g) => g[0] === 1 },
  { n: [-1, 0, 0], size: (d) => [d[2], d[1]], place: (d) => `rotateY(-90deg) translateZ(${d[0] / 2}px)`, outer: (g) => g[0] === -1 },
  { n: [0, 1, 0], size: (d) => [d[0], d[2]], place: (d) => `rotateX(-90deg) translateZ(${d[1] / 2}px)`, outer: (g) => g[1] === 1 },
  { n: [0, -1, 0], size: (d) => [d[0], d[2]], place: (d) => `rotateX(90deg) translateZ(${d[1] / 2}px)`, outer: (g) => g[1] === -1 },
];

/** the pieces of a cube with this edge, in px, relative to the core it turns about */
export function pieces(size: number) {
  const edges = CUTS.map((cuts) => [0, cuts[0], cuts[0] + cuts[1], 1].map((e) => (e - 0.5) * size));
  const core = edges.map((e) => (e[1] + e[2]) / 2) as Vec;
  const list: { grid: Vec; dims: Vec; offset: Vec }[] = [];
  for (let i = 0; i < 3; i++)
    for (let j = 0; j < 3; j++)
      for (let k = 0; k < 3; k++) {
        const idx = [i, j, k];
        const dims = idx.map((n, a) => edges[a][n + 1] - edges[a][n]) as Vec;
        const offset = idx.map((n, a) => (edges[a][n] + edges[a][n + 1]) / 2 - core[a]) as Vec;
        list.push({ grid: [i - 1, j - 1, k - 1], dims, offset });
      }
  return { core, list };
}

export function scramble(): Move[] {
  const moves: Move[] = [];
  const n = 5 + Math.floor(Math.random() * 3);
  let prev = -1;
  while (moves.length < n) {
    const axis = Math.floor(Math.random() * 3);
    if (axis === prev) continue;
    prev = axis;
    moves.push({ axis, layer: [-1, 1, -1, 1, 0][Math.floor(Math.random() * 5)], dir: Math.random() < 0.5 ? -1 : 1 });
  }
  return moves;
}

export type Piece = ReturnType<typeof pieces>["list"][number];

/** a turn in progress: the move, and how far through it is, 0 to 1 */
export type Turning = (Move & { t: number }) | null;

const inLayer = (mat: Mat, p: Piece, m: Move) => apply(mat, p.grid)[m.axis] === m.layer;

/** the pieces' matrices once a quarter turn has finished */
export function turn(mats: Mat[], list: Piece[], m: Move): Mat[] {
  const q = quarter(m.axis, m.dir);
  return mats.map((mat, i) => (inLayer(mat, list[i], m) ? mul(q, mat) : mat));
}

export const inverse = (moves: Move[]) => moves.slice().reverse().map((m) => ({ ...m, dir: -m.dir }));

/** a cube again: every piece back in its own slot, filling it exactly */
export function solved(mats: Mat[], list: Piece[]) {
  return list.every((p, i) => {
    const m = mats[i];
    const g = apply(m, p.grid);
    if (g[0] !== p.grid[0] || g[1] !== p.grid[1] || g[2] !== p.grid[2]) return false;
    const abs = m.map(Math.abs);
    const d = apply(abs, p.dims);
    return Math.abs(d[0] - p.dims[0]) < 0.01 && Math.abs(d[1] - p.dims[1]) < 0.01 && Math.abs(d[2] - p.dims[2]) < 0.01;
  });
}

/** writes one frame: where every piece is, and how every face is lit */
export function paint({
  view,
  mats,
  turning,
  list,
  core,
  pieceEls,
  faceEls,
  shades,
  step = 0.6,
}: {
  view: Mat;
  mats: Mat[];
  turning: Turning;
  list: Piece[];
  core: Vec;
  pieceEls: (HTMLElement | null)[];
  faceEls: (HTMLElement | null)[];
  shades: number[];
  /** how much a face's light must change before it is repainted; tiny cubes can be coarse */
  step?: number;
}) {
  const r = turning ? rot(turning.axis, (turning.dir * ease(turning.t) * Math.PI) / 2) : IDENTITY;
  list.forEach((p, i) => {
    const mat = turning && inLayer(mats[i], p, turning) ? mul(r, mats[i]) : mats[i];
    const el = pieceEls[i];
    if (el)
      el.style.transform = `translate3d(${core[0]}px,${core[1]}px,${core[2]}px) ${matrix3d(mat)} translate3d(${p.offset[0]}px,${p.offset[1]}px,${p.offset[2]}px)`;
    const world = mul(view, mat);
    FACES.forEach((f, j) => {
      const k = i * 6 + j;
      const l = lightness(apply(world, f.n));
      if (Math.abs((shades[k] ?? -99) - l) < step) return;
      shades[k] = l;
      const face = faceEls[k];
      if (face) face.style.background = f.outer(p.grid) ? chrome(l) : plastic(l);
    });
  });
}

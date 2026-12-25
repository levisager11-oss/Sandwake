// The gorge round a haven of the canyon, as those who build there see it: how far each of its two walls stands out at a height, where
// the shelf halfway up begins and ends, and how high the ground is. All of it is measured from the ground itself.
/** 1: the wall on which the haven hangs; -1: the one across the gorge. */
export type Side = 1 | -1;
export interface Lie {
  ground(x: number, z: number): number;
  /** Where a wall is so high (z). Between its foot and its rim. */
  face(side: Side, x: number, y: number): number;
  /** The edge of its shelf, and where the upper cliff begins behind that; and its rim: z and height. */
  brink(side: Side, x: number): readonly [number, number]; heel(side: Side, x: number): readonly [number, number]; rim(side: Side, x: number): readonly [number, number];
}
/** A place on a wall, and the direction (as boxes are turned) that looks out of it. */
export interface Hold { x: number; z: number; turn: number }
export function holdOf(l: Lie, side: Side, x: number, y: number, half = 4): Hold {
  const a = l.face(side, x - half, y), b = l.face(side, x + half, y), z = (a + b + 2 * l.face(side, x, y)) / 4;
  return { x, z, turn: side > 0 ? Math.atan2(a - b, 2 * half) : Math.PI + Math.atan2(a - b, 2 * half) };
}

interface Net { step: number; x0: number; n: number; from: number; way: number; dz: number; rows: number; at: Float32Array; edges: Float32Array }
/** So far to both sides it is measured (m). */
export const REACH = 76;

/** Measures both walls, a little at a time. `far`: from the zero of the haven's space to the middle of its table. */
export function* measure(ground: (x: number, z: number) => number, far: number): Generator<undefined, Lie> {
  const own = net(2, far + 8, -1, 1.5, 92), other = net(4, far + 52, 1, 2, 146);
  for (const n of [own, other]) for (let i = 0; i < n.n; i++) {
    let high = -Infinity;
    for (let j = 0; j < n.rows; j++) { const y = ground(n.x0 + i * n.step, n.from + n.way * j * n.dz); high = Math.max(high, y); n.at[i * n.rows + j] = high; }
    edges(n, i); yield;
  }
  const rows = (n: Net, i: number, y: number): number => {
    const o = i * n.rows; let lo = 0, hi = n.rows - 1; if (n.at[o] >= y) return 0; if (n.at[o + hi] < y) return hi;
    while (hi - lo > 1) { const m = (lo + hi) >> 1; if (n.at[o + m] < y) lo = m; else hi = m; }
    return lo + (y - n.at[o + lo]) / Math.max(1e-4, n.at[o + hi] - n.at[o + lo]);
  };
  const between = (n: Net, x: number, f: (i: number) => number): number => { const u = Math.max(0, Math.min(n.n - 1.001, (x - n.x0) / n.step)), i = Math.floor(u), t = u - i; return f(i) * (1 - t) + f(i + 1) * t; };
  const edge = (k: number) => (side: Side, x: number): readonly [number, number] => { const n = side > 0 ? own : other; return [between(n, x, (i) => n.edges[i * 6 + k]), between(n, x, (i) => n.edges[i * 6 + k + 1])]; };
  return { ground, face(side, x, y) { const n = side > 0 ? own : other; return n.from + n.way * n.dz * between(n, x, (i) => rows(n, i, y)); }, brink: edge(0), heel: edge(2), rim: edge(4) };
}
const net = (step: number, from: number, way: number, dz: number, rows: number): Net => { const n = Math.round(REACH * 2 / step) + 1; return { step, x0: -REACH, n, from, way, dz, rows, at: new Float32Array(n * rows), edges: new Float32Array(n * 6) }; };
/** Where a column of a wall stops being steep, is so again, and stops for good. */
function edges(n: Net, i: number): void {
  const o = i * n.rows, last = n.rows - 1, steep = (j: number): boolean => (n.at[o + Math.min(n.rows - 1, j + 2)] - n.at[o + j]) / (2 * n.dz) > 1.6, put = (k: number, j: number): void => { n.edges[i * 6 + k] = n.from + n.way * j * n.dz; n.edges[i * 6 + k + 1] = n.at[o + Math.min(last, j)]; };
  let j = 0;
  while (j < last && !steep(j)) j++; while (j < last && steep(j)) j++; put(0, j);
  while (j < last && !steep(j)) j++; put(2, j + 1); while (j < last && steep(j)) j++; put(4, j + 1);
}

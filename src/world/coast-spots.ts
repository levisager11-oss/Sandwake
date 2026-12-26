// Where the havens of the coast stand: on a stack out at sea where a square of the net has one that is wide enough, else on
// the cliffs, if they run through the square. Each lies along the edge: its table right on it, its houses beside that a little
// farther in, so that one can come from the land and from the sea.
import { depthOf, seaward, stackFar, stackIn, STACKS, type Stack } from "./lands";
import { hash2, rand2 } from "./noise";

const TAU = Math.PI * 2;
/** Side of the squares of the havens' net (m), as in havens.ts. */
const NET = 10800;
/** From the middle of the table to the middle of the houses, half the ground those need, across and along (m). */
export const FAR = 90, HALF = 50, DEEP = 46;
/** How far in from the edge the middle of the table stands (m): so its outer third stands on pillars in the wall. */
const IN = [15, 9] as const;
/** The least width of a stack that carries one, from its middle (m), and how far out it may lie. */
const WIDE = 98, OUT = [3300, 9200] as const;
/** So far from each other they stand at least (m). */
const APART = 6600;

export interface CoastSpot { x: number; z: number; wall: number; sea: boolean }
/** How far outside of the edge a place lies (m, less than 0 on firm ground). Of the cliffs, or of one stack. */
export type Outside = (x: number, z: number) => number;
const cliffs: Outside = (x, z) => seaward(x, z, depthOf("coast", x, z));
/** How fast that measure runs for a metre, seen from some way off: here a little slower than metres, there a little faster. */
function pace(x: number, z: number, h = 900): number { const d = (a: number, b: number): number => depthOf("coast", a, b); return Math.max(0.4, Math.hypot(d(x + h, z) - d(x - h, z), d(x, z + h) - d(x, z - h)) / (2 * h)); }
/** The same in metres, near a place. */
const near = (x: number, z: number): Outside => { const p = pace(x, z); return (a, b) => cliffs(a, b) / p; };
/** The edge of the ground on which a haven stands. */
export function outsideOf(x: number, z: number, sea: boolean): Outside {
  const s = sea ? stackIn(Math.floor(x / STACKS), Math.floor(z / STACKS)) : null;
  return s ? (a, b) => stackFar(s, a, b) : near(x, z);
}
const middle = (i: number): number => (i + 0.5) * NET;
/** What has been worked out for a square is remembered, up to so many of them. */
function keep<T>(all: Map<string, T>, key: string, value: T): T { if (all.size > 400) all.delete(all.keys().next().value!); all.set(key, value); return value; }

/** Whether the houses of a haven whose table stands at a place have firm ground under them all round. How much there is to spare (m), or less than 0. */
function room(out: Outside, x: number, z: number, wall: number): number {
  const s = Math.sin(wall), c = Math.cos(wall);
  let least = Infinity;
  for (let k = 0; k < 13; k++) {
    // (Its corners are not built on.)
    const a = k ? Math.cos(k / 12 * TAU) : 0, b = k ? Math.sin(k / 12 * TAU) : 0, p = a * HALF, q = FAR + b * DEEP;
    least = Math.min(least, -out(x + s * q + c * p, z - c * q + s * p));
    if (least < 2) return -1;
  }
  return least;
}

// --- Out at sea ----------------------------------------------------------------------------------------------------
const wide = new Map<string, Stack | null>();
/** The stack in a square that would carry a haven: the one nearest to its middle. */
function* stackOf(i: number, j: number): Generator<undefined, Stack | null> {
  const key = i + "," + j, known = wide.get(key);
  if (known !== undefined) return known;
  let best: Stack | null = null, least = 0.47 * NET;
  for (let a = Math.floor(i * NET / STACKS); a <= Math.floor((i + 1) * NET / STACKS); a++) for (let b = Math.floor(j * NET / STACKS); b <= Math.floor((j + 1) * NET / STACKS); b++) {
    const s = stackIn(a, b); yield;
    if (!s) continue;
    const off = Math.max(Math.abs(s.x - middle(i)), Math.abs(s.z - middle(j)));
    if (off >= least) continue;
    // How far off the cliffs it is in real metres.
    const away = cliffs(s.x, s.z) / pace(s.x, s.z);
    if (away < OUT[0] || away > OUT[1]) continue;
    let narrow = false;
    for (let k = 0; k < 16 && !narrow; k++) narrow = stackFar(s, s.x + Math.cos(k / 16 * TAU) * WIDE, s.z + Math.sin(k / 16 * TAU) * WIDE) > 0;
    yield;
    if (!narrow) { best = s; least = off; }
  }
  return keep(wide, key, best);
}
/** The same, but where two of them would stand close to each other only one has it. */
function* chosen(i: number, j: number): Generator<undefined, Stack | null> {
  const own = yield* stackOf(i, j);
  if (!own) return null;
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b || hash2(i + a, j + b, 121) <= hash2(i, j, 121)) continue;
    const next = yield* stackOf(i + a, j + b);
    if (next && Math.hypot(next.x - own.x, next.z - own.z) < APART) return null;
  }
  return own;
}
/** On a stack: the table on that side from which most will come, from the land; the houses across its top. */
function* onStack(i: number, j: number, s: Stack): Generator<undefined, CoastSpot | null> {
  const out: Outside = (x, z) => stackFar(s, x, z), side = (rand2(i, j, 122) - 0.5) * 2.4;
  let best: CoastSpot | null = null, worth = -Infinity;
  for (let k = 0; k < 24; k++) {
    const a = k / 24 * TAU, c = Math.cos(a), q = Math.sin(a);
    let r = 60; while (out(s.x + c * r, s.z + q * r) < 0 && r < 260) r += 1.5;
    r -= IN[0];
    const x = Math.round(s.x + c * r), z = Math.round(s.z + q * r), wall = Math.atan2(s.x - x, z - s.z), spare = room(out, x, z, wall);
    yield;
    if (spare < 0) continue;
    // (North is where the land lies.)
    const v = Math.min(spare, 14) - 16 * Math.abs(Math.atan2(Math.sin(a + Math.PI / 2 - side), Math.cos(a + Math.PI / 2 - side)));
    if (v > worth) { worth = v; best = { x, z, wall, sea: true }; }
  }
  return best;
}

// --- On the cliffs ---------------------------------------------------------------------------------------------------
const brinks = new Map<string, CoastSpot | null>();
/** The place on the edge of a square that suits best: near its middle, and not close to one out at sea. */
function* brinkOf(i: number, j: number): Generator<undefined, CoastSpot | null> {
  const key = i + "," + j, known = brinks.get(key);
  if (known !== undefined) return known;
  const seas: Stack[] = [];
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) { const s = yield* chosen(i + a, j + b); if (s) seas.push(s); }
  // Where the edge passes: a net of wide steps, and those of them between which land turns into sea.
  const N = 27, step = NET * 0.94 / N, x0 = middle(i) - NET * 0.47, z0 = middle(j) - NET * 0.47, at = new Float32Array((N + 1) * (N + 1)), list: [number, number, number, number, number][] = [];
  for (let b = 0; b <= N; b++) { for (let a = 0; a <= N; a++) at[b * (N + 1) + a] = cliffs(x0 + a * step, z0 + b * step); yield; }
  for (let b = 0; b < N; b++) for (let a = 0; a < N; a++) for (const [p, q] of [[1, 0], [0, 1]]) {
    const u = at[b * (N + 1) + a], v = at[(b + q) * (N + 1) + a + p];
    if (u < 0 === v < 0) continue;
    const x = x0 + a * step, z = z0 + b * step, next = Math.min(...seas.map((s) => Math.hypot(s.x - x, s.z - z)), 1e9);
    if (next > APART) list.push([Math.hypot(x - middle(i), z - middle(j)) + 5000 * rand2(a, b, hash2(i, j, 123)) * 0.3, x, z, p, q]);
  }
  list.sort((a, b) => a[0] - b[0]);
  let best: CoastSpot | null = null;
  for (const [, x, z, p, q] of list.slice(0, 40)) {
    // The edge itself, and the way out to sea there, not of every notch.
    let lo = 0, hi = step; const low = cliffs(x, z) < 0;
    for (let k = 0; k < 9; k++) { const m = (lo + hi) / 2; if (cliffs(x + p * m, z + q * m) < 0 === low) lo = m; else hi = m; }
    const ex = x + p * lo, ez = z + q * lo, h = 70, gx = cliffs(ex + h, ez) - cliffs(ex - h, ez), gz = cliffs(ex, ez + h) - cliffs(ex, ez - h), l = Math.hypot(gx, gz) || 1, nx = gx / l, nz = gz / l, out = near(ex, ez);
    yield;
    let worth = -Infinity;
    for (const inward of IN) {
      const tx = Math.round(ex - nx * inward), tz = Math.round(ez - nz * inward);
      if (out(tx, tz) > -4) continue;
      for (const way of [1, -1]) for (const turn of [0.55, 0.75, 0.95, 1.2]) {
        // Along the edge, and from there so far inland.
        const dx = way * -nz * Math.cos(turn) - nx * Math.sin(turn), dz = way * nx * Math.cos(turn) - nz * Math.sin(turn), wall = Math.atan2(dx, -dz), spare = room(out, tx, tz, wall), v = Math.min(spare, 10) - 14 * turn;
        if (spare > 0 && v > worth) { worth = v; best = { x: tx, z: tz, wall, sea: false }; }
      }
      yield;
    }
    if (best) break;
  }
  return keep(brinks, key, best);
}

/** Where the haven of a square stands in the coast, or null. In small steps. */
export function* onCoast(i: number, j: number): Generator<undefined, CoastSpot | null> {
  if (depthOf("coast", middle(i), middle(j) + NET * 0.5) < 0) return null;
  const s = yield* chosen(i, j);
  if (s) return yield* onStack(i, j, s);
  const own = yield* brinkOf(i, j);
  if (!own) return null;
  // The edge runs through many squares: two that would stand close to each other are one.
  for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
    if (!a && !b || hash2(i + a, j + b, 124) <= hash2(i, j, 124) || (yield* chosen(i + a, j + b))) continue;
    const next = yield* brinkOf(i + a, j + b);
    if (next && Math.hypot(next.x - own.x, next.z - own.z) < APART) return null;
  }
  return own;
}

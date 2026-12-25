// The waterfalls of the canyon: where each comes down, and how the rock stands there. Its wall is as steep as a wall can be, with the
// edge of the plateau far out over its foot; behind that edge a brook has worn a bed, below it lies a pool, and from there water runs
// on to the river. Part of the ground itself (lands.ts asks here), and worked out once more on the graphics card: change both together.
//
// All in the space of the fall: z inwards, into the rock, x to the left of whoever looks that way; its zero lies in the middle of the cave
// behind the water (falls-form.ts), 9 m behind the face of the wall.
import { canyon, cutAt, depthOf, FLOOR, RIVER, rimAt } from "./lands";
import { noise, rand2 } from "./noise";

const { abs, atan2, cos, floor, hypot, max, min, sin } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export interface Fall {
  /** Its zero in the world, and where its own -z points: out of the wall, as a heading. */
  x: number; z: number; turn: number; c: number; s: number;
  /** -1: everything lies there as in a mirror. */
  side: 1 | -1;
  /** How high the plateau lies there, and from how far down the gorge one sees it (m). */
  top: number; seen: number;
}
/** Side of the squares with one of them at most: two of those of the net of places each way (m). */
export const FALLS = 4900;
/** In its own space: the face of the wall, the middle of the pool and how wide that is, half the width of the piece of wall that is steep, and where that has turned into the common wall. */
export const FACE = -12, POOL = { z: -21.5, r: 12 } as const, STEEP = 52, ENDS = 84;
/** How high the ledge behind the water lies over the pool, and the ground before it (m). */
export const LEDGE = 2.4;
/** How far the brook's bed runs back over the plateau from the edge (m). */
export const BROOK = 235;
/** Nothing of the ground it changes lies farther from its zero (m). */
export const FAR = 262;
/** The foot of the common wall lies here in the middle, wherever that is in the world (see `find`), and here the water from the pool has reached the river (m). */
const FOOT = -30, OUT = -114;
/** From here on inwards the plateau is what it is without a fall (m): the common wall has reached its edge long before, however thick it is. */
export const BEHIND = 132;
/** How high the steep wall is at a share of its thickness: three ledges, on which something grows (places/falls-green.ts). It has nothing to do with those of the common wall. */
const benches = (u: number): number => u <= 0 ? 0 : u >= 1 ? 1 : u + 0.075 * sin(u * 6 * Math.PI) * (1 - u * u);

/** Where the middle of the brook runs on the plateau, and that of the water that runs from the pool to the river. */
export const brookAt = (z: number): number => 9 * sin((z + 6) / 41) * smooth(-6, 60, z) + 3.2 * sin((z + 6) / 13.7) * smooth(0, 40, z);
export const outletAt = (z: number): number => -5.5 * sin((z - POOL.z) / 17) * smooth(-24, -50, z);
/** How thick the wall is from its foot to its edge. */
const thick = (ax: number): number => 9 + 9 * smooth(16, 42, ax);
/** Where the foot of the steep wall stands: at its ends it comes forward, like arms. */
export const faceAt = (x: number): number => FACE - 10 * smooth(8, 40, abs(x));

/** How far outside of the pool a place lies (m), less than 0 in it. It is not round. */
export function poolFar(x: number, z: number): number {
  const u = x, v = (z - POOL.z) * 1.12, r = hypot(u, v) + 1e-3, p = u / r, q = v / r;
  return r - POOL.r - 1.3 * (0.54 * p * (3 - 4 * p * p) + 0.84 * q * (4 * q * q - 3)) - 0.8 * p * (5 - p * p * (20 - 16 * p * p));
}
/** The ground before the steep wall: a level bank with rubble at its ends, the pool, and what runs from it to the river. `s`: how far behind the foot of the wall. */
function before(h: number, wx: number, wz: number, x: number, z: number, s: number): number {
  const ax = abs(x), low = FLOOR + LEDGE + 0.4 * noise(wx / 17, wz / 17, 493) + 4.5 * smooth(-15, 1, s) * smooth(17, 33, ax) - 0.7 * smooth(20, 15, ax) * smooth(-19, -16, z), y = min(low, h, FLOOR + 0.40 * max(0, poolFar(x, z)));
  return z < POOL.z && z > OUT ? min(y, FLOOR + 0.42 * max(0, abs(x - outletAt(z)) - 2.4 - 0.7 * sin(z / 5.3))) : y;
}
/** How far behind the foot of the steep wall a place lies. */
const behind = (wx: number, wz: number, x: number, z: number): number => z - faceAt(x) + smooth(17, 34, abs(x)) * (4.2 * noise(wx / 27, wz / 27, 491) + 1.5 * noise(wx / 9.3, wz / 9.3, 492));
/** The ground at a place in the world (own: x, z) where without it the canyon would be `h` high and its plateau `top`. The same on the graphics card, see render/falls.glsl.ts. */
export function carved(h: number, top: number, wx: number, wz: number, x: number, z: number): number {
  const ax = abs(x);
  // (Where the plateau is already there it stays as high as it is.)
  if (ax < ENDS && z < BEHIND && z > OUT - 2) { const s = behind(wx, wz, x, z), low = before(h, wx, wz, x, z, s); h += (low + (max(top, h) - low) * benches(s / thick(ax)) - h) * smooth(ENDS, STEEP, ax) * smooth(OUT - 2, OUT + 16, z); }
  if (z > FACE && z < BROOK + 20) h -= 2.5 * smooth(BROOK + 12, BROOK - 70, z) * smooth(5.4 + 1.2 * noise(wx / 11, wz / 11, 494), 1.7, abs(x - brookAt(z)));
  return h;
}
/** The ground at the foot of a fall as if there were no wall: what one stands on there, also under the rock. */
export function bankAt(f: Fall, wx: number, wz: number): number { const [x, z] = ownOf(f, wx, wz); return before(canyon(wx, wz), wx, wz, x, z, behind(wx, wz, x, z)); }

const kept = new Map<number, Fall | null>();
let lastA = NaN, lastB = NaN, last: Fall | null = null;
/** The waterfall of a square, or none. */
export function fallIn(a: number, b: number): Fall | null {
  if (a === lastA && b === lastB) return last;
  let f = kept.get(a * 8192 + b);
  if (f === undefined) { const work = fallAhead(a, b); let r = work.next(); while (!r.done) r = work.next(); f = r.value; }
  lastA = a; lastB = b;
  return last = f;
}
/** The same in small steps, long before anybody asks for the ground there. */
export function* fallAhead(a: number, b: number): Generator<undefined, Fall | null> {
  const key = a * 8192 + b, known = kept.get(key);
  if (known !== undefined) return known;
  const f = yield* find(a, b);
  if (kept.size > 600) kept.delete(kept.keys().next().value!);
  kept.set(key, f);
  return f;
}
/** The ground of the canyon with its waterfalls. */
export function withFalls(h: number, wx: number, wz: number): number {
  const f = fallIn(floor(wx / FALLS), floor(wz / FALLS));
  if (!f) return h;
  const dx = wx - f.x, dz = wz - f.z;
  if (dx > FAR || dx < -FAR || dz > FAR || dz < -FAR || dx * dx + dz * dz > FAR * FAR) return h;
  return carved(h, rimAt(wx, wz), wx, wz, (f.c * dx + f.s * dz) * f.side, f.c * dz - f.s * dx);
}
/** The nearest waterfall within `far` metres, or none. (Whoever builds something in the canyon keeps away from it.) */
export function fallNear(x: number, z: number, far: number): Fall | null {
  let best: Fall | null = null, least = far;
  for (let a = floor((x - far) / FALLS); a <= floor((x + far) / FALLS); a++) for (let b = floor((z - far) / FALLS); b <= floor((z + far) / FALLS); b++) { const f = fallIn(a, b); if (f) { const d = hypot(f.x - x, f.z - z); if (d < least) { least = d; best = f; } } }
  return best;
}
/** Whether the brook runs over a place on the plateau. */
export function brookOver(wx: number, wz: number): boolean { const f = fallIn(floor(wx / FALLS), floor(wz / FALLS)); if (!f) return false; const [x, z] = ownOf(f, wx, wz); return z > FACE && z < BROOK - 12 && abs(x - brookAt(z)) < 2.6; }
/** A place in the world in the space of a fall, and back. */
export const ownOf = (f: Fall, x: number, z: number): [number, number] => [(f.c * (x - f.x) + f.s * (z - f.z)) * f.side, f.c * (z - f.z) - f.s * (x - f.x)];
export const worldOf = (f: Fall, x: number, z: number): [number, number] => [f.x + f.c * x * f.side - f.s * z, f.z + f.s * x * f.side + f.c * z];

// --- Where they are ------------------------------------------------------------------------------
/** Tries in a square; how much of its border stays free, that none reaches over it (m). */
const TRIES = 70, EDGE = FAR + 12;
/** The best place in a square: at the foot of a wall that one sees from far down the gorge, where the river runs, with room before it and unbroken rock behind it. */
function* find(a: number, b: number): Generator<undefined, Fall | null> {
  if (depthOf("canyon", (a + 0.5) * FALLS, (b + 0.5) * FALLS) < -FALLS) return null;
  let best: Fall | null = null, most = 0.3;
  for (let k = 0; k < TRIES; k++) {
    if (k % 6 === 5) yield;
    let x = (a + rand2(a * 71 + k, b, 495)) * FALLS, z = (b + rand2(a, b * 71 + k, 496)) * FALLS, cut = cutAt(x, z, 0);
    if (cut.off > 900) continue;
    // Towards the foot of the wall that is nearest.
    for (let run = 0; run < 5; run++) { const go = (cut.wide - cut.off) * min(cut.real, 3); x += cut.ax * go; z += cut.az * go; cut = cutAt(x, z, 0); }
    const { ax, az, wide } = cut;
    if (abs(cut.off - wide) > 2 || wide < 86 || cut.real > 2.4) continue;
    if (x < a * FALLS + EDGE - 60 || x > (a + 1) * FALLS - EDGE + 60 || z < b * FALLS + EDGE - 60 || z > (b + 1) * FALLS - EDGE + 60 || depthOf("canyon", x, z) < 3500 || noise(x / 5200, z / 5200, 439) < RIVER + 0.10) continue;
    /** Where the wall rises from the ground, so far to the side: how far in from where one would look for it. */
    const foot = (u: number): number => { let lo = -45, hi = 60; for (let k = 0; k < 7; k++) { const v = (lo + hi) / 2; if (canyon(x + az * u + ax * v, z - ax * u + az * v) < FLOOR + 12) lo = v; else hi = v; } return (lo + hi) / 2; };
    const s = -ax, c = az, in_ = foot(0), fx = x + ax * (in_ - FOOT), fz = z + az * (in_ - FOOT);
    if (fx < a * FALLS + EDGE || fx > (a + 1) * FALLS - EDGE || fz < b * FALLS + EDGE || fz > (b + 1) * FALLS - EDGE) continue;
    const at = (u: number, v: number): [number, number] => [fx + c * u - s * v, fz + s * u + c * v], up = (u: number, v: number): number => canyon(...at(u, v)) - FLOOR;
    // Before it lies level ground, to both sides the wall goes on, and behind it the plateau is whole: no other gorge there, nor across the way of the brook.
    if (up(0, -56) > 6 || up(44, -54) > 9 || up(-44, -54) > 9 || up(76, 12) < 40 || up(-76, 12) < 40) continue;
    if (![[0, BEHIND], [0, 165], [0, 205], [0, 250], [50, BEHIND], [-50, BEHIND], [ENDS, BEHIND], [-ENDS, BEHIND], [110, 105], [-110, 105]].every(([u, v]) => up(u, v) > rimAt(...at(u, v)) - FLOOR - 24)) continue;
    // It does not turn away too much on either side.
    const bent = max(abs(foot(60) - in_), abs(foot(-60) - in_)); if (bent > 27) continue;
    // From how far one sees it, and whether the sun ever does (at noon that stands in the north).
    let seen = 0;
    for (let q = -5; q <= 5; q++) { const w = q / 5 * 1.36; let far = 60; for (; far < 3000; far += 70) { const g = cutAt(...at(sin(w) * far, FOOT + 6 - cos(w) * far), 0); if (g.off > g.wide + 36) break; } seen = max(seen, far * (0.45 + 0.55 * cos(w))); }
    const worth = min(1, seen / 1500) + 0.35 * smooth(-0.3, 0.8, s * 0.139 + c * 0.990) + 0.25 * smooth(86, 112, wide) - bent / 90 + 0.1 * rand2(k, a + b * 31, 497);
    if (worth > most) { most = worth; best = { x: fx, z: fz, turn: atan2(s, c), c, s, side: rand2(a, b, 498) < 0.5 ? 1 : -1, top: max(rimAt(...at(0, -4)), canyon(...at(0, -4))), seen }; }
  }
  return best;
}

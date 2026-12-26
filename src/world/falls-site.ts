// The waterfalls of the canyon: where each comes down, and how the rock stands there. Its wall is as steep as a wall can be, with the
// edge of the plateau far out over its foot; behind that edge a brook has worn a bed, below it lies a pool, and from there water runs
// on to the river. Part of the ground itself (lands.ts asks here), and worked out once more on the graphics card: change both together.
//
// All in the space of the fall: z inwards, into the rock, x to the left of whoever looks that way; its zero lies in the middle of the cave
// behind the water (falls-form.ts), 9 m behind the face of the wall.
import { canyon, cutAt, depthOf, FLOOR, lift, RIVER, rimAt } from "./lands";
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
/** In its own space: the face of the wall, the middle of the pool and how wide that is, half the width of its steep face, and how far to the side the common wall is gone that would stand before it. */
export const FACE = -12, POOL = { z: -21.5, r: 12 } as const, STEEP = 46, ENDS = 84;
/** Its flanks run back into the common wall aslant: how thick they are, how far to the side their foot lies at `z`, how much farther that is for each metre inwards, and up to where (m).
 * And how round the corner is where a flank meets the face, as a share of the way through. */
export const FLANK = { thick: 28, x: 74, z: -22, slant: 0.72, until: 60, round: 0.55 } as const;
/** How high the ledge behind the water lies over the pool, and the ground before it (m). */
export const LEDGE = 2.4;
/** How far the brook's bed runs back over the plateau from the edge (m). */
export const BROOK = 235;
/** Round the brook the plateau is level: its benches (lands.ts) begin so far from it, and so much farther out they are whole; the brook is as long as this here (m). */
export const LEVEL = { from: 90, to: 200, long: 190 } as const;
/** Nothing of the ground it changes lies farther from its zero (m). */
export const FAR = LEVEL.long + LEVEL.to + 2;
/** The foot of the common wall lies here in the middle, wherever that is in the world (see `find`), and here the water from the pool has reached the river (m). */
const FOOT = -30, OUT = -114;
/** From here on inwards the plateau is what it is without a fall (m): the common wall has reached its edge long before, however thick it is. */
export const BEHIND = 148;
/** How high the steep wall is at a share of its thickness: three ledges, on which something grows (places/falls-green.ts). It has nothing to do with those of the common wall. */
const steps = (u: number): number => u <= 0 ? 0 : u >= 1 ? 1 : u + 0.075 * sin(u * 6 * Math.PI) * (1 - u * u);
/** The way back: how far through the steep wall it has reached a share of its height. */
function stepsBack(h: number): number { let lo = 0, hi = 1; for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2; if (steps(mid) < h) lo = mid; else hi = mid; } return (lo + hi) / 2; }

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
/** How far the outline of the steep wall bends in and out (m); not in the middle, where the cave is. */
const bends = (wx: number, wz: number): number => 4.2 * noise(wx / 27, wz / 27, 491) + 1.5 * noise(wx / 9.3, wz / 9.3, 492);
/** How far behind the foot of the steep wall a place lies. */
const behind = (x: number, z: number, bent: number): number => z - faceAt(x) + smooth(17, 34, abs(x)) * bent;
/** How far a flank bends in and out (m). (Nowhere so sharply that a wide net, which feels its way to the edge in a few steps, would miss it.) */
const sways = (wx: number, wz: number, bent: number): number => 0.5 * bent + 9 * noise(wx / 67, wz / 67, 499);
/** How far through that wall it lies, from its foot (0) to its edge (1): a spur of rock that stands out from the common wall, with a face and two flanks. (At its back it is one with the plateau.) */
function through(s: number, x: number, z: number, wx: number, wz: number, bent: number): number {
  const ax = abs(x), a = s / thick(ax), b = (FLANK.x + FLANK.slant * (min(z, FLANK.until) - FLANK.z) - ax + sways(wx, wz, bent)) / FLANK.thick, k = max(0, 1 - abs(a - b) / FLANK.round);
  return min(min(a, b) - k * k * FLANK.round / 4, (BEHIND - z) / FLANK.thick);
}
/** How much of the common wall is gone at a place, because it would stand before that block. */
const gone = (s: number, ax: number): number => (1 - smooth(STEEP, ENDS, ax)) * (1 - clamp(s / thick(ax), 0, 1));
/** How much of its benches the plateau has there: none along the brook. */
export const roughAt = (x: number, z: number): number => smooth(LEVEL.from, LEVEL.to, hypot(x, z - clamp(z, 0, LEVEL.long)));
/** Nothing of that spur lies farther to the side (m). */
export const WIDEST = 160;
/** The ground at a place in the world (own: x, z) where without it the canyon would be `h` high and its plateau is `top`. The same on the graphics card, see render/falls.glsl.ts. */
function carved(h: number, top: number, wx: number, wz: number, x: number, z: number): number {
  const ax = abs(x);
  if (ax < WIDEST && z < BEHIND && z > OUT - 2) {
    const bent = bends(wx, wz), s = behind(x, z, bent), low = before(h, wx, wz, x, z, s);
    h = max(h + (low - h) * gone(s, ax) * smooth(OUT - 2, OUT + 16, z), low + (top - low) * steps(through(s, x, z, wx, wz, bent)));
  }
  if (z > FACE && z < BROOK + 20) h -= 2.5 * smooth(BROOK + 12, BROOK - 70, z) * smooth(5.4 + 1.2 * noise(wx / 11, wz / 11, 494), 1.7, abs(x - brookAt(z)));
  return h;
}
/** The block of rock over which a fall comes, at a height `y` where the plateau is `top` high: metres to it (less than 0 inside) and the way out of it in the world; and how much of the common wall is gone there. Overwritten by the next question. */
const block = { d: 0, nx: 0, nz: 0, gone: 0 };
export function blockAt(f: Fall, wx: number, y: number, wz: number, top: number): typeof block | null {
  const [x, z] = ownOf(f, wx, wz), ax = abs(x), low = FLOOR + LEDGE;
  if (ax > 300 || z < -260 || z > BEHIND + 90) return null;
  const bent = bends(wx, wz), s = behind(x, z, bent), u = stepsBack((y - low) / (top - low)), away = x < 0 ? -1 : 1;
  // Its face, a flank and its back, where it is one with the plateau.
  const lean = clamp((behind(x + 6, z, bent) - behind(x - 6, z, bent)) / 12, -0.7, 0.7), l = hypot(1, lean), a = (u * thick(ax) - s) / l, slant = z > FLANK.until ? 0 : FLANK.slant, m = hypot(1, slant), b = (ax - sways(wx, wz, bent) - FLANK.x - FLANK.slant * (min(z, FLANK.until) - FLANK.z) + u * FLANK.thick) / m, c = z - BEHIND + u * FLANK.thick;
  let ox = -lean / l, oz = -1 / l;
  if (a > 0 && b > 0) { const far = hypot(a, b); block.d = far; ox = (ox * a + away / m * b) / far; oz = (oz * a - slant / m * b) / far; const n = hypot(ox, oz) || 1; ox /= n; oz /= n; }
  else { block.d = max(a, b); if (b > a) { ox = away / m; oz = -slant / m; } }
  if (c > block.d) { block.d = c; ox = 0; oz = 1; }
  block.nx = f.c * ox * f.side - f.s * oz; block.nz = f.s * ox * f.side + f.c * oz; block.gone = ax < ENDS && z > OUT && z < BEHIND ? gone(s, ax) : 0;
  return block;
}
/** Where the face of that block stands at a height (z in the space of the fall). */
export function steepAt(f: Fall, x: number, y: number): number {
  const ax = abs(x), back = stepsBack((y - FLOOR - LEDGE) / (f.top - FLOOR - LEDGE)) * thick(ax) + faceAt(x);
  let z = back;
  if (ax > 17) for (let k = 0; k < 8; k++) { const [wx, wz] = worldOf(f, x, z); z = back - smooth(17, 34, ax) * bends(wx, wz); }
  return z;
}
/** The ground at the foot of a fall as if there were no wall: what one stands on there, also under the rock. */
export function bankAt(f: Fall, wx: number, wz: number): number { const [x, z] = ownOf(f, wx, wz); return before(canyon(wx, wz, 0), wx, wz, x, z, behind(x, z, bends(wx, wz))); }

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
/** The ground of the canyon with its waterfalls. (`sharp`: as in `canyon`.) */
export function withFalls(wx: number, wz: number, sharp = false): number {
  const f = fallIn(floor(wx / FALLS), floor(wz / FALLS)), dx = f ? wx - f.x : FAR, dz = f ? wz - f.z : FAR;
  if (!f || dx * dx + dz * dz >= FAR * FAR) return canyon(wx, wz, 1, sharp);
  const x = (f.c * dx + f.s * dz) * f.side, z = f.c * dz - f.s * dx;
  const h = canyon(wx, wz, roughAt(x, z), sharp);
  return carved(h, rimAt(wx, wz) + lift, wx, wz, x, z);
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
    const foot = (u: number): number => { let lo = -45, hi = 60; for (let k = 0; k < 7; k++) { const v = (lo + hi) / 2; if (canyon(x + az * u + ax * v, z - ax * u + az * v, 1, true) < FLOOR + 12) lo = v; else hi = v; } return (lo + hi) / 2; };
    const s = -ax, c = az, in_ = foot(0), fx = Math.round((x + ax * (in_ - FOOT)) * 8) / 8, fz = Math.round((z + az * (in_ - FOOT)) * 8) / 8; // (as the graphics card can hold it too)
    if (fx < a * FALLS + EDGE || fx > (a + 1) * FALLS - EDGE || fz < b * FALLS + EDGE || fz > (b + 1) * FALLS - EDGE) continue;
    const at = (u: number, v: number): [number, number] => [fx + c * u - s * v, fz + s * u + c * v], up = (u: number, v: number): number => canyon(...at(u, v), 1, true) - FLOOR;
    // Before it lies level ground, to both sides the wall goes on, and behind it the plateau is whole: no other gorge there, nor across the way of the brook.
    if (up(0, -56) > 6 || up(44, -54) > 9 || up(-44, -54) > 9 || up(76, 12) < 40 || up(-76, 12) < 40) continue;
    // (And hardly higher or lower than its edge: the benches farther back must not rise like a hill out of the level along the brook.)
    if (![[0, BEHIND], [0, 165], [0, 205], [0, 250], [50, BEHIND], [-50, BEHIND], [ENDS, BEHIND], [-ENDS, BEHIND], [110, 105], [-110, 105], [0, 330], [150, 210], [-150, 210]].every(([u, v]) => abs(up(u, v) + FLOOR - rimAt(...at(u, v))) < 24)) continue;
    if (![0, 50, -50].every((u) => canyon(...at(u, BEHIND - FLANK.thick), 0, true) > rimAt(...at(u, BEHIND - FLANK.thick)) - 1)) continue;
    // It does not turn away too much on either side.
    const bent = max(abs(foot(60) - in_), abs(foot(-60) - in_)); if (bent > 27) continue;
    // From how far one sees it, and whether the sun ever does (at noon that stands in the north).
    let seen = 0;
    for (let q = -5; q <= 5; q++) { const w = q / 5 * 1.36; let far = 60; for (; far < 3000; far += 70) { const g = cutAt(...at(sin(w) * far, FOOT + 6 - cos(w) * far), 0); if (g.off > g.wide + 36) break; } seen = max(seen, far * (0.45 + 0.55 * cos(w))); }
    const worth = min(1, seen / 1500) + 0.35 * smooth(-0.3, 0.8, s * 0.139 + c * 0.990) + 0.25 * smooth(86, 112, wide) - bent / 90 + 0.1 * rand2(k, a + b * 31, 497);
    if (worth > most) { most = worth; best = { x: fx, z: fz, turn: atan2(s, c), c, s, side: rand2(a, b, 498) < 0.5 ? 1 : -1, top: rimAt(...at(0, -4)), seen }; }
  }
  return best;
}

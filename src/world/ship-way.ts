// Where the trader's ship is. It flies straight on, as slowly as a ship, 150 m over the land, and nothing decides where but a seed, the line it has been given and a clock: whoever asks gets the same answer, in whatever
// order and on every device. Friends will need that. No picture in here.
import { height } from "./dunes";
import { rand2 } from "./noise";
import { CELL, islandIn, type Island } from "./rocks";

/** Its deck: how long and how wide, and how high it lies over the point one reckons the ship from (m). */
export const DECK = { long: 80, wide: 26, up: 0 };
/** How fast it flies (m/s), how high over the land, and at least so high over the highest dune and over the highest rock beside its way (m). */
export const PACE = 9, HIGH = 150, CLEAR = 70, OVER = 45;
/** How far it leans to the sides and nods at the most (radians): well under one degree, and slowly. More would be felt in the legs. */
const LEANS = 0.55 * Math.PI / 180, NODS = 0.27 * Math.PI / 180;
/** Its great wings beat once in so many seconds, and with every beat it nods by so much (radians) and is lifted a little (m): one feels it, and no more. */
export const BEAT = 6;
const FELT = 0.115 * Math.PI / 180, LIFTED = 0.045, LATE = 2.4, OFTEN = 2 * Math.PI / BEAT;

/** The line it flies along: where it is when its clock begins, and where to (like a heading). The seed says how it sways. Four numbers, to be told to whoever flies along. */
export interface Passage { seed: number; x: number; z: number; way: number }
/** Where it is, how fast, and how it lies: `roll` right side down, `nod` bow up (radians). */
export interface Pose { x: number; y: number; z: number; way: number; vx: number; vy: number; vz: number; roll: number; nod: number }
export const newShipPose = (): Pose => ({ x: 0, y: 0, z: 0, way: 0, vx: 0, vy: 0, vz: 0, roll: 0, nod: 0 });

/** It rises and sinks with the land, but not with every dune: heights every so many metres along its line, each the mean of what lies that far before and behind it, and a soft curve (a cubic spline) through between them. */
const EVERY = 400, LOOKS = 50, ASIDE = [-60, 0, 60];
/** So far ahead and to the sides it sees rock, too (m): it rises before that in good time. */
const AHEAD = 620, BESIDE = 90;
/** So much it rises or sinks from one of these heights to the next at the most (m): an old ship climbs slowly, and begins long before the rock. It looks so many heights ahead for that. */
const CLIMBS = 75, FORESEES = 5;
/** (Worked out once for every line, and always the same: it is asked some hundred times a second.) */
const known = new WeakMap<Passage, { least: Map<number, number>; level: Map<number, number> }>();
const once = (all: Map<number, number>, i: number, find: () => number): number => { let y = all.get(i); if (y === undefined) all.set(i, y = find()); return y; };
const heights = (p: Passage): { least: Map<number, number>; level: Map<number, number> } => { let all = known.get(p); if (!all) known.set(p, all = { least: new Map(), level: new Map() }); return all; };
const atOnce = (work: Generator<undefined, number>): number => { for (;;) { const r = work.next(); if (r.done) return r.value; } };
function level(p: Passage, i: number): number {
  const { least, level } = heights(p);
  return once(level, i, () => { let y = -Infinity; for (let k = -FORESEES; k <= FORESEES; k++) y = Math.max(y, once(least, i + k, () => atOnce(leastAt(p, i + k))) - Math.abs(k) * CLIMBS); return y; });
}
/** How high it has to be there, at the least; in small steps. */
function* leastAt(p: Passage, i: number): Generator<undefined, number> {
  const s = Math.sin(p.way), c = Math.cos(p.way); let sum = 0, most = -Infinity, n = 0;
  for (let d = -EVERY; d <= EVERY; d += LOOKS) { for (const a of ASIDE) { const l = i * EVERY + d, h = height(p.x + s * l + c * a, p.z - c * l + s * a); sum += h; n++; if (h > most) most = h; } if (n % 12 === 0) yield; }
  let y = Math.max(sum / n + HIGH, most + CLEAR); const x = p.x + s * i * EVERY, z = p.z - c * i * EVERY, far = AHEAD + 900, here: Island[] = [];
  for (let a = Math.floor((x - far) / CELL); a <= Math.floor((x + far) / CELL); a++) for (let b = Math.floor((z - far) / CELL); b <= Math.floor((z + far) / CELL); b++) { const is = islandIn(a, b); if (is && Math.hypot(is.x - x, is.z - z) <= far) here.push(is); yield; }
  for (const is of here) for (const k of is.rocks) { const dx = k.x - x, dz = k.z - z, wide = k.r * k.long + Math.hypot(k.leanX, k.leanZ); if (Math.abs(dx * s - dz * c) < AHEAD + wide && Math.abs(dx * c + dz * s) < BESIDE + wide) y = Math.max(y, k.top + OVER); }
  return y;
}
/** Works out beforehand, a little with every step, how high its line lies between two moments of its clock. After that nothing of it has to be worked out at once. */
export function* foresee(p: Passage, from: number, to: number): Generator<undefined, void> {
  const { least } = heights(p), a = Math.floor(PACE * from / EVERY) - 1 - FORESEES, b = Math.floor(PACE * to / EVERY) + 2 + FORESEES;
  for (let i = a; i <= b; i++) if (!least.has(i)) { const y = yield* leastAt(p, i); least.set(i, y); yield; }
}
/** How high it flies where it is after `t` seconds, over the mean of the land there: 150 m, more where rock is near. (Asked after `foresee`.) */
export const aloftAt = (p: Passage, t: number): number => { const i = Math.round(PACE * t / EVERY); return level(p, i); };

/** Where it is `t` seconds after its clock began. */
export function shipAt(p: Passage, t: number, out: Pose): Pose {
  const s = Math.sin(p.way), c = Math.cos(p.way), far = PACE * t, i = Math.floor(far / EVERY), u = far / EVERY - i, v = 1 - u, a = level(p, i - 1), b = level(p, i), d = level(p, i + 1), e = level(p, i + 2);
  out.x = p.x + s * far; out.z = p.z - c * far; out.way = p.way; out.vx = s * PACE; out.vz = -c * PACE;
  out.y = (v * v * v * a + (3 * u * u * u - 6 * u * u + 4) * b + (3 * v * v * v - 6 * v * v + 4) * d + u * u * u * e) / 6;
  out.vy = (-v * v * a + (3 * u * u - 4 * u) * b + (4 * v - 3 * v * v) * d + u * u * e) / 2 * PACE / EVERY;
  const q = (k: number): number => 2 * Math.PI * rand2(p.seed, k, 611), swings = (every: number, k: number): number => Math.sin(2 * Math.PI * t / every + q(k));
  // (It hangs in its wings: they go down, and it is carried up; and its bow rises a little.)
  const beat = OFTEN * t - LATE; out.y += LIFTED * Math.cos(beat); out.vy -= LIFTED * OFTEN * Math.sin(beat);
  out.roll = LEANS * (0.7 * swings(17, 1) + 0.3 * swings(11.3, 2)); out.nod = NODS * (0.65 * swings(23, 3) + 0.35 * swings(14.6, 4)) + FELT * Math.cos(beat + 0.5);
  return out;
}

/** The line of a ship that crosses the way of somebody who is at (x, z) and flies along `heading`: `after` seconds from now it is right before them, `far` metres on. From which side it comes and how steeply it crosses the seed says. */
export function crosses(seed: number, x: number, z: number, heading: number, far: number, after: number): Passage {
  const way = heading + (rand2(seed, 5, 611) < 0.5 ? -1 : 1) * (0.7 + 0.6 * rand2(seed, 6, 611)), back = PACE * after;
  return { seed, x: Math.round(x + Math.sin(heading) * far - Math.sin(way) * back), z: Math.round(z - Math.cos(heading) * far + Math.cos(way) * back), way };
}

/** How high its deck lies over the middle of it at a place `x` and `z` metres (east and south) from there: it leans. The same plane as in the picture, whose parts are turned in the order YXZ. */
export function planeAt(s: Pose, x: number, z: number): number {
  const sn = Math.sin(s.way), cs = Math.cos(s.way);
  return DECK.up + (x * sn - z * cs) * Math.tan(s.nod) - (x * cs + z * sn) * Math.tan(s.roll) / Math.cos(s.nod);
}
/** How far a place is within the rim of the deck (m), less than 0: outside of it. */
export function insideRim(s: Pose, x: number, z: number): number {
  const sn = Math.sin(s.way), cs = Math.cos(s.way);
  return Math.min(DECK.long / 2 - Math.abs(x * sn - z * cs), DECK.wide / 2 - Math.abs(x * cs + z * sn));
}

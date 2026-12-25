// What is alive in the black land: cracks in which it still glows, vents that breathe in a rhythm of their own, and the ash that
// the great volcano sends out with the wind. Plain functions of the place and the time.
import { WIND } from "./dunes";
import { crackAt, depthOf, VOLCANO } from "./lands";
import { noise, rand2 } from "./noise";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How hot it is at a height over the ground, 0 to 1. */
export function heatAt(x: number, z: number, above: number): number {
  if (above > 34) return 0;
  const c = crackAt(x, z);
  return c.hot * smooth(38, 5, c.far) * smooth(32, 6, above);
}

/** A hole in the lava that breathes. `up`: how fast its breath rises in the middle (m/s), `top`: how high it carries, `period` and `phase` in seconds. */
export interface Vent { x: number; z: number; r: number; up: number; top: number; period: number; phase: number }
const CELL = 1900;
function ventIn(i: number, j: number): Vent | null {
  if (rand2(i, j, 471) > 0.72) return null;
  const x = (i + 0.2 + 0.6 * rand2(i, j, 472)) * CELL, z = (j + 0.2 + 0.6 * rand2(i, j, 473)) * CELL;
  // (Well inside the land, and not in the crater.)
  if (depthOf("black", x, z) < 3200 || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < VOLCANO.rim * 2.2) return null;
  return { x, z, r: 84 + 34 * rand2(i, j, 474), up: 42 + 11 * rand2(i, j, 475), top: 430 + 260 * rand2(i, j, 476), period: 14 + 8 * rand2(i, j, 477), phase: 40 * rand2(i, j, 478) };
}
export function ventsNear(x: number, z: number, reach: number): Vent[] {
  const out: Vent[] = [];
  for (let i = Math.floor((x - reach) / CELL); i <= Math.floor((x + reach) / CELL); i++) for (let j = Math.floor((z - reach) / CELL); j <= Math.floor((z + reach) / CELL); j++) {
    const v = ventIn(i, j);
    if (v && Math.hypot(v.x - x, v.z - z) <= reach) out.push(v);
  }
  return out;
}
// (The flight asks for the same few 120 times a second.)
let keptI = NaN, keptJ = NaN, kept: Vent[] = [];
export function ventsAround(x: number, z: number): readonly Vent[] {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (i !== keptI || j !== keptJ) { keptI = i; keptJ = j; kept = []; for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const v = ventIn(a, b); if (v) kept.push(v); } }
  return kept;
}
/** Where a vent is in its breath, 0 to 1: first it draws in and rumbles, then it blows, then it rests. */
export const breathOf = (v: Vent, t: number): number => { const u = (t + v.phase) / v.period; return u - Math.floor(u); };
/** How much it swells before it blows, and how hard it blows, 0 to 1 each. */
export const swells = (u: number): number => smooth(0, 0.15, u) * (1 - smooth(0.17, 0.22, u));
export const blows = (u: number): number => smooth(0.16, 0.21, u) * (1 - smooth(0.46, 0.64, u));
/** Rising air over the vents at a place (m/s). */
export function ventLift(x: number, above: number, z: number, t: number): number {
  let up = 0;
  for (const v of ventsAround(x, z)) {
    if (above > v.top) continue;
    // It widens as it rises.
    const d = Math.hypot(x - v.x, z - v.z) / (v.r * (1 + above / 520));
    if (d >= 1) continue;
    const hard = blows(breathOf(v, t));
    if (hard > 0) up += hard * v.up * (1 - d ** 4) * smooth(v.top, v.top * 0.7, above);
  }
  return up;
}
/** How badly the breath burns right over the hole, 0 to 1. */
export function scaldAt(x: number, above: number, z: number, t: number): number {
  if (above > 46) return 0;
  let most = 0;
  for (const v of ventsAround(x, z)) most = Math.max(most, smooth(v.r * 0.4, v.r * 0.2, Math.hypot(x - v.x, z - v.z)) * blows(breathOf(v, t)) * smooth(46, 18, above));
  return most;
}

/** How much ash hangs in the air, 0 to 1: in a long banner downwind of the volcano, and in drifts elsewhere. */
export function ashAt(x: number, z: number): number {
  const depth = depthOf("black", x, z);
  if (depth < 800) return 0;
  const dx = x - VOLCANO.x, dz = z - VOLCANO.z, along = dx * WIND.x + dz * WIND.z, across = dx * WIND.z - dz * WIND.x, wide = 1300 + 0.24 * Math.max(0, along);
  const banner = along > -900 ? Math.exp(-((across / wide) ** 2)) * smooth(-900, 1800, along) * smooth(21000, 9000, along) : 0;
  return smooth(800, 3500, depth) * clamp(banner + 0.7 * smooth(0.12, 0.42, noise(x / 5600, z / 5600, 461)), 0, 1);
}

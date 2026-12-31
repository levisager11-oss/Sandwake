// Where the whale of the sand is, at every moment: a pure function of where it lives and of the time, so that everybody sees it at the same place. For the proof it only goes round in a wide ring, half out of the sand, and leaps out of it now and then.
import { height } from "./dunes";
import type { Swell } from "./swell";

/** Its length (m), so many points tell how its spine lies, and so far ahead of the crest of its wave is the tip of its nose. */
export const LONG = 112, POINTS = 9, NOSE = 22;
/** How it swims in the proof: the ring (m), its speed (m/s); how high its wave stands; and its leaps: every so many seconds, how long one lasts, how high it goes (m). */
export const RING = 420, SPEED = 17, EVERY = 34;
const HIGH = 11, LASTS = 3.4, LEAP = 34, SUNK = 6.5;
export interface Home { x: number; z: number }

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How far it is out of the sand at a time (m), beyond swimming half in it: 0 but for the leap. */
const leap = (t: number): number => { const u = (((t % EVERY) + EVERY) % EVERY) / LASTS; return u >= 1 ? 0 : LEAP * 4 * u * (1 - u); };
export function swimAt(home: Home, t: number, s: Swell): void {
  const a = t * SPEED / RING; s.x = home.x + Math.cos(a) * RING; s.z = home.z + Math.sin(a) * RING; s.way = a + Math.PI; s.bend = 1 / RING; s.speed = SPEED;
  // (While it is in the air there is no wave: it falls in where the whale has left the sand, and rises again where it comes down.)
  const u = ((t % EVERY) + EVERY) % EVERY; s.high = HIGH * (1 - 0.85 * smooth(0.3, 1.4, u) * (1 - smooth(3.6, 6.4, u)));
}
/** The spine, from the nose to the tail: x, y, z for each of its points. Every part of it goes the way the nose has gone, a little later. */
export function spineAt(home: Home, t: number, out: Float64Array): void {
  for (let k = 0; k < POINTS; k++) { const back = k / (POINTS - 1) * LONG - NOSE, q = t - back / SPEED, a = q * SPEED / RING, sway = Math.sin(q * 1.3) * 2.4 * (k / (POINTS - 1)) ** 2, r = RING + sway, x = home.x + Math.cos(a) * r, z = home.z + Math.sin(a) * r; out[k * 3] = x; out[k * 3 + 1] = height(x, z) - SUNK + 0.45 * HIGH + leap(q) + Math.sin(q * 1.7) * 0.8 * (k / (POINTS - 1)); out[k * 3 + 2] = z; }
}

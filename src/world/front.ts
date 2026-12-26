// Where the lava of the black land came to rest on the sand: a front as high as a house, in lobes with sharp notches between them, and here
// and there the dunes have blown up over it. The graphics card works the same out, see src/render/front.glsl.ts: change both together.
import { du, dv, noise, sloped } from "./noise";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** So far inside the border of the land it would lie without its lobes, and from there on in it runs out into the land (m). */
export const FRONT = 1300, ENDS = 2600;
/** Lobes on lobes: how wide they are, their noise, and how far they reach out (m). */
export const LOBES = [[800, 491, 560], [230, 492, 150], [74, 493, 26]] as const;
/** How wide the slope of the front is, and where sand has blown up against it (m). */
export const BANK = 22, RAMP = 85;

/** `far`: how far inside the front a place lies (m, roughly), less than 0 before it. `sand`: how much the dunes have come over it there, 0 to 1. `high`: how much higher the ground lies for it (m). */
export interface Front { far: number; sand: number; high: number }
const front: Front = { far: 0, sand: 0, high: 0 };
/** `depth`: how far inside the border of the black land the place lies (m). The answer is overwritten by the next question. */
export function frontAt(x: number, z: number, depth: number): Front {
  front.far = front.sand = front.high = 0;
  if (depth < 500 || depth >= ENDS) { front.far = depth < 500 ? -1e3 : 1e3; return front; }
  let e = depth - FRONT, g = 1, thick = 0;
  for (const [size, seed, reach] of LOBES) {
    const n = sloped(x / size, z / size, seed), r = Math.sqrt(n * n + 0.0036), k = reach / size;
    if (!thick) thick = 6.5 + 9 * r;
    e += reach * (r - 0.06); g += k * k * (du * du + dv * dv);
  }
  front.far = e / Math.sqrt(g);
  front.sand = smooth(0.06, 0.34, noise(x / 620, z / 540, 494));
  const t = clamp(front.far / (BANK + (RAMP - BANK) * front.sand), 0, 1);
  front.high = thick * (1 - (1 - t) ** 2.4) * (1 - smooth(0.55 * ENDS, ENDS, depth));
  return front;
}

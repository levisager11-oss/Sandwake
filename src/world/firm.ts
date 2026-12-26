// Dry and firm crust in the salt: where in a square of the net of places something large can stand, and which of the squares
// that have such ground may have it. (Two thirds of the salt lie under water, and round that the crust is thin.)
import { crustAt, depthOf } from "./lands";
import { hash2, rand2 } from "./noise";

const TAU = Math.PI * 2;
/** So far round it everything has to bear: there one lands and walks (m). And so far inside of the salt it lies at least. */
const RINGS = [22, 45, 66, 88, 112] as const, INSIDE = 4200;
/** Tries in a square, and how many good ones are remembered, the best first. */
const TRIES = 30, KEEP = 3;
/** Two of them are never nearer to each other than this (m). */
export const APART = 3300;

export interface Spot { x: number; z: number }
/** Whether the crust bears everywhere round a place. */
export function firm(x: number, z: number): boolean {
  const bad = (a: number, b: number): boolean => { const c = crustAt(a, b); return c.water > 0 || c.thin > 0; };
  if (bad(x, z)) return false;
  for (const r of RINGS) for (let q = 0; q < 12; q++) { const a = (q + r * 0.01) / 12 * TAU; if (bad(x + Math.cos(a) * r, z + Math.sin(a) * r)) return false; }
  return true;
}

const kept = new Map<string, readonly Spot[] | null>();
const middle = (i: number, j: number, net: number): [number, number] => [(i + 0.5 + (j & 1) * 0.5) * net, (j + 0.5) * net];
/** The best places of a square, or null. In small steps. */
export function* firmIn(i: number, j: number, mx: number, mz: number, net = 2450): Generator<undefined, readonly Spot[] | null> {
  const key = i + "," + j, known = kept.get(key);
  if (known !== undefined) return known;
  const found: (Spot & { worth: number })[] = [];
  if (depthOf("salt", mx, mz) > INSIDE) for (let k = 0; k < TRIES; k++) {
    const a = rand2(i * 37 + k, j, 291) * TAU, r = net * (0.04 + 0.40 * Math.sqrt((k + rand2(i, j * 37 + k, 292)) / TRIES)), x = Math.round(mx + Math.cos(a) * r), z = Math.round(mz + Math.sin(a) * r);
    if (firm(x, z)) {
      // It should have a mirror near by: water to be seen in from the other side of it.
      let wet = 0; for (const far of [170, 260, 380]) for (let q = 0; q < 8; q++) wet += crustAt(x + Math.cos(q / 8 * TAU) * far, z + Math.sin(q / 8 * TAU) * far).water / 24;
      found.push({ x, z, worth: Math.min(wet, 0.45) + 0.05 * rand2(k, i + j * 31, 293) });
    }
    yield;
  }
  const best = found.length ? found.sort((p, q) => q.worth - p.worth).slice(0, KEEP).map(({ x, z }) => ({ x, z })) : null;
  if (kept.size > 400) kept.delete(kept.keys().next().value!);
  kept.set(key, best);
  return best;
}
/** Whether a square that has firm ground is the one among its neighbours that may use it. In small steps. */
export function* turnOf(i: number, j: number, net: number): Generator<undefined, boolean> {
  const own = kept.get(i + "," + j) ?? (yield* firmIn(i, j, ...middle(i, j, net))), me = hash2(i, j, 290);
  if (!own) return false;
  for (let b = -1; b <= 1; b++) for (let a = -2; a <= 2; a++) {
    if (!a && !b || hash2(i + a, j + b, 290) <= me) continue;
    const there = yield* firmIn(i + a, j + b, ...middle(i + a, j + b, net));
    if (there && Math.hypot(there[0].x - own[0].x, there[0].z - own[0].z) < APART) return false;
  }
  return true;
}

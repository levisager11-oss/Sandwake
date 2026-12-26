// Formation, as geese fly it: behind and outside a wingtip of somebody else the air goes up. There the wings tire less, and one is held a little.
// Whoever is in front has nothing of it.
import type { Flight } from "../flight/flight";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How much less the wings tire there, and how gently one is held beside the other (1/s). */
const SPARES = 0.34, HOLDS = 0.5;
export interface Wing { /** How well it carries, 0 to 1. */ carries: number; /** Behind whom, and on which side of them (-1 left, 1 right). */ who: Flight | null; side: number }
export const newWing = (): Wing => ({ carries: 0, who: null, side: 0 });

/** How well the air behind `o` carries `f`: best some 10 m behind them, wingtip behind wingtip; it is there from right behind to 34 m. */
export function carriedBy(f: Flight, o: Flight): number {
  if (f.onSand || o.onSand || f.crashed || o.crashed) return 0;
  const v = Math.hypot(o.vx, o.vz); if (v < 15) return 0;
  const ux = o.vx / v, uz = o.vz / v, dx = f.x - o.x, dz = f.z - o.z, behind = -(dx * ux + dz * uz), aside = Math.abs(-dx * uz + dz * ux), gap = aside - (f.spec.span + o.spec.span) / 2;
  const along = (f.vx * ux + f.vz * uz) / Math.max(1, Math.hypot(f.vx, f.vz));
  return smooth(0, 5, behind) * smooth(34, 18, behind) * smooth(-8, -2, gap) * smooth(12, 5, gap) * smooth(9, 4, Math.abs(f.y - o.y)) * smooth(0.8, 0.94, along) * (1 - f.fold) * (1 - o.fold);
}

/** Looks for the best place among all who fly, and says in `w` how good it is. */
export function wingStep(w: Wing, f: Flight, others: Iterable<Flight>, dt: number): void {
  let best = 0, who: Flight | null = null;
  for (const o of others) { const k = carriedBy(f, o); if (k > best) { best = k; who = o; } }
  // (It takes a moment to find the place, and as long to lose it.)
  w.carries += (best - w.carries) * (1 - Math.exp(-2.2 * dt)); if (w.carries < 0.004 && !who) { w.carries = 0; w.who = null; }
  if (!who) return;
  w.who = who; w.side = Math.sign((f.x - who.x) * -who.vz + (f.z - who.z) * who.vx) || 1;
  // The air there takes one along: neither faster nor slower, neither higher nor lower than the one in front.
  const q = w.carries * best * HOLDS * dt; f.vx += (who.vx - f.vx) * q; f.vy += (who.vy - f.vy) * q; f.vz += (who.vz - f.vz) * q;
}

/** After a step in which the wings may have grown tired: a part of that is taken back. */
export const spare = (w: Wing, f: Flight, before: number): void => { if (f.strain > before) f.strain -= (f.strain - before) * SPARES * w.carries; };

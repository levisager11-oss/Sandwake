// Tied down in the sand, one lets the storm roll over: four ropes from the aircraft to pegs, what the gusts do to them, and
// how the storm moves on. No picture in here.
import { noise } from "../world/noise";

export const ROPES = 4;
/** Seconds to drive a peg and make the rope fast; and to make fast one that has torn loose, its peg still standing. */
export const DRIVES = 2.6, REGAINS = 1.7;
/** How long the storm stands over one (s), counted from when it is really there; then this long to thin out; and how long it stays calm. */
export const RAGES = 52, THINS = 9, CALM = 95;
/** After it the next one is this much faster than the last, and rises this far behind (m). */
export const FASTER = 1.06, BEHIND = 2700;
/** Within this distance of a moored aircraft one is out of the worst (m). */
export const SHELTER = 9;

export type Rope = "none" | "fast" | "loose";
export interface Moor {
  /** Nose, tail, right and left. */
  ropes: Rope[];
  /** Seconds since each was made fast or tore loose. */
  since: number[];
  /** How hard each is pulled just now, 0 to 1. */
  pull: number[];
  /** How much the lee of a rock takes off the wind, 0 to 1. */
  lee: number;
  /** Seconds the storm has raged here. */
  raged: number;
  /** One that has torn in this step, or -1; and seconds since the last one did. */
  torn: number; breather: number;
}
export const newMoor = (lee = 0): Moor => ({ ropes: new Array<Rope>(ROPES).fill("none"), since: new Array<number>(ROPES).fill(99), pull: new Array<number>(ROPES).fill(0), lee, raged: 0, torn: -1, breather: 9 });
export const fast = (m: Moor): number => { let n = 0; for (const r of m.ropes) if (r === "fast") n++; return n; };
export const tied = (m: Moor): boolean => { for (const r of m.ropes) if (r !== "none") return true; return false; };
export function make(m: Moor, k: number): void { m.ropes[k] = "fast"; m.since[k] = 0; }

/** What the storm takes from the hull in a second, at its full strength, with so many ropes fast: nothing with all four, all of it within half a minute with none. */
export const gnaws = (n: number): number => 0.0024 * (ROPES - n) ** 2;

/**
 * One step. `inside`: how deep the aircraft stands in the storm, 0 to 1. `roll`: a number from 0 to 1 of this step's own.
 * Gives back what the hull has lost.
 */
export function moorStep(m: Moor, inside: number, t: number, roll: number, dt: number): number {
  m.torn = -1; m.breather += dt;
  const n = fast(m), wind = inside * (1 - 0.24 * m.lee);
  // (Once it thins out there is less and less of it, and still it goes on thinning.)
  if (inside > 0.5 || m.raged >= RAGES) m.raged += dt;
  let most = -1, hard = 0;
  for (let k = 0; k < ROPES; k++) {
    m.since[k] += dt;
    // Gusts take now this rope and now that one; the fewer there are, the more each has to hold.
    const gust = 0.5 + 0.5 * noise(t * 0.55 + k * 7.3, k * 3.1, 91), want = m.ropes[k] === "fast" ? Math.min(1, wind * (0.25 + 0.75 * gust) * (0.8 + 0.2 * ROPES / Math.max(1, n))) : 0;
    m.pull[k] += (want - m.pull[k]) * (1 - Math.exp(-5 * dt));
    if (m.ropes[k] === "fast" && m.since[k] > 6 && m.pull[k] > hard) { hard = m.pull[k]; most = k; }
  }
  // It is always the one that is pulled hardest that goes, and never two at once: that would be bad luck, not a storm.
  if (most >= 0 && hard > 0.5 && m.breather > 5 && roll < 0.24 * (hard - 0.5) / 0.5 * dt) { m.ropes[most] = "loose"; m.since[most] = 0; m.torn = most; m.breather = 0; }
  return gnaws(fast(m)) * wind * dt;
}
/** How much of the storm is still there: 1 while it rages, 0 when it has moved on. */
export const left = (m: Moor): number => { const over = (m.raged - RAGES) / THINS; return over <= 0 ? 1 : over >= 1 ? 0 : 1 - over * over * (3 - 2 * over); };

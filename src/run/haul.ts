// What one takes out there and carries back. One thing at a time, before one's eyes; it goes under the wings of the aircraft.
import type { Find, FindKind } from "../world/places";
import type { Afoot, Chance } from "./afoot";

/** How much of one's pace is left with it in one's arms, and whether one can still run. */
export const BURDEN: Record<FindKind, { pace: number; runs: boolean }> = { part: { pace: 0.94, runs: true }, cargo: { pace: 0.6, runs: false }, rare: { pace: 0.8, runs: false } };
/** Seconds to pick it up, and to lash it down. */
const PICKS = 0.7, STOWS = 1.5;

export interface Haul {
  /** What one holds in one's arms, and since when (s). */
  arms: FindKind | null; since: number;
  /** Set down again somewhere, because one needed one's hands. */
  down: Find[];
}
export const newHaul = (): Haul => ({ arms: null, since: 0, down: [] });

/** What there is to take or to stow, as chances. `hatch`: where things go into the aircraft. */
export function offers(h: Haul, lying: readonly Find[], hatch: { x: number; y: number; z: number }, out: Chance[]): void {
  if (h.arms) { out.push({ kind: "stow", which: 0, need: STOWS, able: true, reach: 3.1, wide: 0.55, x: hatch.x, y: hatch.y, z: hatch.z }); return; }
  lying.forEach((q, k) => out.push({ kind: "take", which: k, need: PICKS, able: true, x: q.x, y: q.y, z: q.z }));
}
/** Into one's arms. */
export function pick(h: Haul, q: Find): void { h.arms = q.kind; h.since = 0; const at = h.down.indexOf(q); if (at >= 0) h.down.splice(at, 1); }
/** Both hands are needed for something else: down on the sand it goes, a little to the side. */
export function drop(h: Haul, a: Afoot, ground: (x: number, z: number) => number): Find | null {
  if (!h.arms) return null;
  const { walker: w } = a, turn = w.yaw + 0.9, x = w.x + Math.sin(turn) * 0.85, z = w.z - Math.cos(turn) * 0.85, q: Find = { x, y: ground(x, z) + (h.arms === "cargo" ? 0.22 : 0.12), z, kind: h.arms, turn: w.yaw + 0.3, tilt: 0.05 };
  h.arms = null; h.down.push(q);
  return q;
}

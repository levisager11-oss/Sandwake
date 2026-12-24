// What one has to have done for the other aircraft. New things to fly, never more power.
import { CRAFTS, type Craft } from "../flight/spec";

/** Kept for good: the most havens reached on one journey, and the loads delivered in all. */
export interface Deeds { farthest: number; loads: number }
export const THIRD = 3, LOADS = 10;

export const earned = (c: Craft, d: Deeds): boolean => c === "heron" || (c === "swift" ? d.farthest >= THIRD : d.loads >= LOADS);

/** Notes an arrival: the how many-th haven of the journey it is, and whether something was delivered. Gives back what has been earned by it. */
export function note(d: Deeds, haven: number, delivered: boolean): Craft[] {
  const before = CRAFTS.filter((c) => earned(c, d));
  d.farthest = Math.max(d.farthest, haven);
  if (delivered) d.loads++;
  return CRAFTS.filter((c) => earned(c, d) && !before.includes(c));
}

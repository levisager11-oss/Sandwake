// What one has to have done for the other aircraft. New things to fly, never more power.
import { CRAFTS, type Craft } from "../flight/spec";

/** Kept for good: the most havens reached on one journey, the loads delivered and the raiders shaken off in all, how often one has landed out at sea, and how many stranded people one has brought home. */
export interface Deeds { farthest: number; loads: number; shaken: number; sea: number; saved: number }
export const THIRD = 3, LOADS = 10, SHAKEN = 3, SEA = 1, SAVED = 5;

/** How far one is with it, and how far one has to come. */
export const progress = (c: Craft, d: Deeds): [number, number] => c === "swift" ? [d.farthest, THIRD] : c === "lammer" ? [d.loads, LOADS] : c === "shrike" ? [d.shaken, SHAKEN] : c === "fulmar" ? [d.sea, SEA] : c === "kestrel" ? [d.saved, SAVED] : [0, 0];
export const earned = (c: Craft, d: Deeds): boolean => { const [now, all] = progress(c, d); return now >= all; };

/** Changes what is kept and gives back what has been earned by it. */
function by(d: Deeds, change: () => void): Craft[] {
  const before = CRAFTS.filter((c) => earned(c, d));
  change();
  return CRAFTS.filter((c) => earned(c, d) && !before.includes(c));
}
/** Notes an arrival: the how many-th haven of the journey it is, and whether something was delivered. */
export const note = (d: Deeds, haven: number, delivered: boolean): Craft[] => by(d, () => { d.farthest = Math.max(d.farthest, haven); if (delivered) d.loads++; });
/** Notes a load that was delivered on the way, and not at a haven. */
export const noteLoad = (d: Deeds): Craft[] => by(d, () => { d.loads++; });
/** Notes that raiders have been shaken off. */
export const noteShaken = (d: Deeds, many: number): Craft[] => by(d, () => { d.shaken += many; });
/** Notes that somebody who was stranded has been brought home. */
export const noteSaved = (d: Deeds): Craft[] => by(d, () => { d.saved++; });
/** Notes a landing at a haven out at sea. */
export const noteSea = (d: Deeds): Craft[] => by(d, () => { d.sea++; });

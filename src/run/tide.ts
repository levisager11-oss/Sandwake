// What the tide in a bay does. An aircraft may stand on the sand there and in water up to its knees. When it comes higher, whatever stands there floats up, is tugged at, and
// loses something of its hull until somebody flies it away; but whoever comes down onto deep water has come down into the sea. And somebody on foot wades, slower
// and slower, until the water carries them back. No picture in here.
import type { Flight } from "../flight/flight";
import { waterAt } from "../world/tide";

export interface Tide {
  /** How deep the water is where the aircraft is (m), 0 where there is none; and whether it floats, 0 to 1. */
  deep: number; afloat: number;
  /** It has been set down where it could stand, and has not flown since. */
  stands: boolean;
}
export const newTide = (): Tide => ({ deep: 0, afloat: 0, stands: false });

/** So much of the height at which its body stands over its feet may be under water before it floats. */
const FLOATS = 0.45;
export const draught = (f: Flight): number => f.spec.stand * FLOATS;
/** What a flood takes from a hull that floats in it, in a second. */
export const TAKES = 0.0036;

/** Height of what bears an aircraft at a place whose ground is `y` high: that, or the water. */
export const bears = (f: Flight, x: number, z: number, y: number): number => Math.max(y, waterAt(x, z) - draught(f));

/** After its own step. `bed`: height of the ground under it. "sunk" if it has just come down into deep water, else what the hull has lost. */
export function afterTide(s: Tide, f: Flight, bed: number, dt: number): "sunk" | number {
  if (!f.onSand) { if (f.above > 2.5) s.stands = false; s.deep = s.afloat = 0; return 0; }
  s.deep = Math.max(0, waterAt(f.x, f.z) - bed);
  const over = s.deep - draught(f);
  if (!s.stands && over > 0.25 * draught(f) && !f.crashed) return "sunk";
  s.stands = true;
  s.afloat += ((over > 0 ? 1 : 0) - s.afloat) * (1 - Math.exp(-1.5 * dt));
  return over > 0 ? TAKES * dt : 0;
}

/** Up to here somebody can stand in it (m): with the water at one's chest one is carried off. */
export const CHEST = 1.25;
/** What is left of one's pace in water that deep; and from where on nobody runs. */
export const wading = (deep: number): number => 1 - 0.66 * Math.min(1, Math.max(0, (deep - 0.15) / 0.95)) ** 0.8;
export const RUNS = 0.55;
/** How deep somebody stands in it whose feet are at `y`. */
export const depthAt = (x: number, y: number, z: number): number => Math.max(0, waterAt(x, z) - y);

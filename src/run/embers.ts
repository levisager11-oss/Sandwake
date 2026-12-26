// What the black land does to a flight. Low over glowing cracks every metre counts more, and the heat singes the cloth. The breath of
// a vent carries one hundreds of metres up, but whoever is right over it when it bursts is burned. Ash settles on the wings and
// makes them heavy until a steep dive blows it off. No picture in here.
import type { Flight } from "../flight/flight";
import { landAt } from "../world/lands";
import { ashAt, heatAt, scaldAt } from "../world/embers";

export interface Embers {
  /** How hot it is right now, 0 to 1. */
  heat: number;
  /** In the breath of a vent, too close: 0 to 1. */
  scald: number;
  /** Ash in the air here, and what lies on the wings, 0 to 1 each. */
  ash: number; load: number;
  /** It is being blown off just now, 0 to 1. */
  sheds: number;
}
export const newEmbers = (): Embers => ({ heat: 0, scald: 0, ash: 0, load: 0, sheds: 0 });

/** Seconds in thick ash until the wings are full of it; how much heavier they are then; and seconds of diving to be rid of it. */
export const FILLS = 55, HEAVIER = 0.34, CLEARS = 2.2;
/** What the greatest heat and the worst of a vent take from the hull in a second. */
export const SINGES = 0.030, BURNS = 0.085;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** One step. Gives back what the hull has lost. */
export function overEmbers(e: Embers, f: Flight, dt: number): number {
  const here = landAt(f.x, f.z).land === "black" && !f.crashed;
  e.heat = here ? heatAt(f.x, f.z, f.above) : 0;
  e.scald = here ? scaldAt(f.x, f.above, f.z, f.t) : 0;
  e.ash = here ? ashAt(f.x, f.z) : 0;
  // Fast and steep down, or with folded wings, the air tears it off.
  const steep = -f.vy / Math.max(12, f.speed), want = e.load > 0.01 ? smooth(50, 72, f.speed) * Math.max(smooth(0.25, 0.55, steep), smooth(0.4, 0.8, f.fold)) : 0;
  e.sheds += (want - e.sheds) * (1 - Math.exp(-7 * dt));
  e.load = Math.min(1, Math.max(0, e.load + (e.ash * (f.onSand ? 0.4 : 1) / FILLS - (e.sheds > 0.05 ? e.sheds / CLEARS : 0)) * dt));
  f.burden = 1 + HEAVIER * e.load;
  return (SINGES * e.heat + BURNS * e.scald) * dt;
}

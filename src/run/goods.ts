// Goods for the ship of the flying trader, the rules in numbers: to where whoever has them on board is led, when that is no use any more, and when the storm holds back for them.
// Along which line it comes stands in passage.ts, what they bring in tasks.ts and journey.ts; src/trader.ts hands them over. No picture in here.
import type { Flight } from "../flight/flight";
import { PACE, shipAt, type Passage, type Pose } from "../world/ship-way";
import { before, type Storm } from "../world/storm";

/** So fast one flies towards it, all in all (m/s); and for the last seconds one is led to its deck, and not to where that will be. */
const FLOWN = 42, LAST = 6;
/** So far past it (m), on the way and away from it, and so long (s), and nobody means to turn round for it any more; so near it (m) they do after all. */
const PAST = 600, GIVES_UP = 6, AFTER_ALL = 900;
/** So deep in the storm (m) it is not to be found any more. */
const LOST = 260;
/** From so near on (m) the storm holds back for whoever has goods for it, and until their feet leave its deck: that share of its pace. (On foot it is as much, everywhere: see WAITS in afoot.ts.) */
const NEAR = 420;
export const EASES = 0.25;

type Flies = Pick<Flight, "x" | "y" | "z" | "vx" | "vz" | "t">;
/** Where somebody meets it who flies there from here and now. `since`: when its clock began, by theirs (s). */
export function meetsIn(line: Passage, since: number, f: Flies, out: Pose): Pose {
  shipAt(line, f.t - since, out);
  for (let k = 0; k < 3; k++) shipAt(line, f.t - since + Math.max(0, Math.hypot(out.x - f.x, out.z - f.z) / (FLOWN - PACE * 0.5) - LAST), out);
  return out;
}

/** How far along a straight way it crosses it, as a share of that; for the small map over the cards. */
export function crossesAt(line: Passage, from: { x: number; z: number }, to: { x: number; z: number }): number {
  const ux = to.x - from.x, uz = to.z - from.z, s = Math.sin(line.way), c = -Math.cos(line.way), k = ux * c - uz * s;
  return k ? Math.min(1, Math.max(0, ((line.x - from.x) * c - (line.z - from.z) * s) / k)) : 0.5;
}

/** What one has set out for, as long as the goods are on board. */
export interface Errand {
  /** It is too late, or somebody has flown past: they are led on to the haven. */
  missed: boolean;
  /** For how long it has looked like that (s). */
  past: number;
}
export const newErrand = (): Errand => ({ missed: false, past: 0 });
/** Once a picture. `at`: where the ship is now; `goal`: the haven beyond. */
export function errandStep(e: Errand, at: { x: number; y: number; z: number }, f: Flies, goal: { x: number; z: number }, storm: Storm | null, dt: number): void {
  const dx = at.x - f.x, dz = at.z - f.z, far = Math.hypot(dx, dz), nears = dx * f.vx + dz * f.vz > 0, gone = !!storm && far > NEAR && before(storm, at.x, at.y, at.z, f.t) < -LOST;
  if (e.missed) { if (far < AFTER_ALL && nears && !gone) { e.missed = false; e.past = 0; } return; }
  const past = gone || !nears && far > PAST && Math.hypot(goal.x - f.x, goal.z - f.z) < Math.hypot(goal.x - at.x, goal.z - at.z) - PAST / 2;
  e.past = past ? e.past + dt : 0; e.missed = e.past > GIVES_UP;
}
/** Whether the storm holds back: near the ship with the goods on board, or on its deck. */
export const holdsBack = (at: { x: number; z: number }, f: Pick<Flight, "x" | "z">, stands: boolean): boolean => stands || Math.hypot(at.x - f.x, at.z - f.z) < NEAR;

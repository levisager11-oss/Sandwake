// Where the whale of the sand may swim: over deep, wide dunes, far from every haven, and never under rock, water, lava, a crust of salt or anything that stands in the sand. And where one lives: round the graveyard of
// its kind, or, on a journey, beside a crazy way that leads through such dunes. No picture in here.
import { GATE, HERALD, MIDDLE } from "./bones-form";
import { groundAt, type Lie } from "./dunes";
import { havensNear, lookAhead } from "./havens";
import { atHome } from "./lands";
import { rand2 } from "./noise";
import { placesNear, reachOf } from "./places";
import { islandsNear } from "./rocks";

/** The graveyard of whales; so near to its middle a living one swims round it, and nothing of its wave comes near enough to shake the bones (m); and as near as this to the one that lies apart from the others, on the crest. */
export const GRAVEYARD = MIDDLE, YARD = 425; const APART = { x: MIDDLE.x + HERALD.x, z: MIDDLE.z + HERALD.z, r: 125 };
/** Before the gate of jaws in the north: up to here it leads whoever follows it, and there it turns away. */
export const BEFORE = ((): { x: number; z: number } => { const far = Math.hypot(GATE.x, GATE.z), k = (YARD + 95) / far; return { x: MIDDLE.x + GATE.x * k, z: MIDDLE.z + GATE.z * k }; })();
/** So far from a haven's table it stays (m), so far from the foot of a rock, from anything else that lies in the sand, and from where the dunes end. */
const HAVEN = 2600, ROCK = 45, THING = 40, BORDER = 450;
/** As far as this it matters how far off something is (m). */
const LOOKS = 420;
/** Metres of free sand round a place, less than 0 where no whale can be. The same for everybody as long as `things` is false: those are only known to whoever has come near them. (The havens have to be known already, see `known`.) */
export function clear(x: number, z: number, things = true): number {
  if (!atHome(x, z, BORDER)) return -1; let d = Math.min(LOOKS, Math.hypot(x - MIDDLE.x, z - MIDDLE.z) - YARD, Math.hypot(x - APART.x, z - APART.z) - APART.r);
  for (const is of islandsNear(x, z, LOOKS + 1100)) d = Math.min(d, Math.hypot(is.x - x, is.z - z) - is.size - ROCK);
  for (const h of havensNear(x, z, HAVEN + LOOKS)) d = Math.min(d, Math.hypot(h.x - x, h.z - z) - HAVEN);
  if (things) for (const p of placesNear(x, z, LOOKS + 120, true)) if (Math.hypot(p.x - GRAVEYARD.x, p.z - GRAVEYARD.z) > 1) d = Math.min(d, Math.hypot(p.x - x, p.z - z) - reachOf(p) - THING);
  return d;
}
/** Works a little on what has to be known for that, `far` metres round a place. True once it is. */
export const known = (x: number, z: number, far: number, ms: number): boolean => lookAhead(x, z, far + HAVEN + LOOKS, ms);
const lie: Lie = { y: 0, floor: 0, pan: 0 };
/** Whether sand lies there deep enough for it to come up through: not on the bare floor between two dunes. */
export const deepSand = (x: number, z: number): boolean => groundAt(x, z, lie).floor < 0.45;

/** How often a crazy way leads through the ground of a whale, if there is any on it. */
export const MEETS = 0.55;
/** Beside which stretch of a way it lives, and how far off it at the most (m). */
const STRETCH = [0.30, 0.70] as const, ASIDE = 750, ROOM = 230;
/** Where on this leg a whale lives, if one does: from the journey's own dice, the same for everybody who flies it. (`known` has to be true along all of it.) */
export function homeOn(seed: number, leg: number, from: { x: number; z: number }, to: { x: number; z: number }): { x: number; z: number } | null {
  if (rand2(seed, leg, 1101) >= MEETS) return null; const dx = to.x - from.x, dz = to.z - from.z, l = Math.hypot(dx, dz) || 1; let best: { x: number; z: number } | null = null, most = ROOM;
  for (let k = 0; k < 40; k++) {
    const u = STRETCH[0] + (STRETCH[1] - STRETCH[0]) * rand2(seed, leg * 64 + k, 1102), off = (2 * rand2(seed, leg * 64 + k, 1103) - 1) * ASIDE, x = Math.round(from.x + dx * u - dz / l * off), z = Math.round(from.z + dz * u + dx / l * off), free = clear(x, z, false) - 0.12 * Math.abs(off);
    if (free > most) { most = free; best = { x, z }; }
  }
  return best;
}
/** On a way as this none of the havens near it may be unknown when that is asked. */
export const wayKnown = (from: { x: number; z: number }, to: { x: number; z: number }, ms: number): boolean => known((from.x + to.x) / 2, (from.z + to.z) / 2, Math.hypot(to.x - from.x, to.z - from.z) / 2, ms);

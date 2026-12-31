// What each danger does. A way with one claw is the game as it has always been, number for number; whoever takes one with two or three has the storm nearer behind
// them, more raiders before them, and is paid for it. How these numbers were found stands in docs/decisions.md ("1.4: the ways"); tests/dares.test.ts goes through them.
// (The storm has to be a good deal faster before it is a danger at all: whoever it has caught up with rides its bow wave, and only pays for that when it is time to land.)
import type { Craft } from "../flight/spec";
import { rand2 } from "../world/noise";
import type { Danger, Journey, StrongId, Task } from "./journey";

export interface Dare {
  /** What cargo and mission bring, so many times. */
  pays: number;
  /** How much of its usual lead one has over the storm, and so much faster than usual it comes. */
  lead: number; haste: number;
  /** How likely raiders wait (null: as they always have), and from which leg on there are two of them. */
  raids: number | null; two: number;
}
export const DARES: readonly [Dare, Dare, Dare] = [
  { pays: 1, lead: 1, haste: 1, raids: null, two: Infinity },
  { pays: 1.7, lead: 0.85, haste: 1.33, raids: 0.6, two: Infinity },
  { pays: 3, lead: 0.65, haste: 1.6, raids: 1, two: 4 },
];

/** How much of that haste there is for each of them: over ten kilometres the Shrike is a quarter faster than the Lammer, and all shall have the same chance. (Measured by flying them; the slowest of all has the nearer storm, but hardly a faster one.) */
const WINGS: Readonly<Record<Craft, number>> = { swift: 0.87, heron: 1, lammer: 0.5, shrike: 1.05, fulmar: 0.7, kestrel: 0.58 };
/** Something on a rope holds one back, and so does a landing on a deck on the way; and with friends the storm is the same for all of them, also for the slowest. */
const HELD_UP = 0.6, TOGETHER = 0.75;
/** Whoever fetches somebody has to find them, brake, come down, wait and get up again, and one in four flies past first: so much of that haste there is on a way that asks for it, by its danger. (Measured by flying them; the storm also waits for a while meanwhile, see run/stranded.ts.) */
const FETCHES = [1, 0.3, 0.55] as const;
/** (And of that so much for each: stopping costs the Lammer more than others, and the quick ones less.) */
const STOPS: Readonly<Partial<Record<Craft | "friends", number>>> = { swift: 1.1, lammer: 0.35, shrike: 1.25 };
/** So many times its usual pace the storm keeps on a leg: for one alone, by what they fly and what the way asks for; or for friends. */
export const hasten = (danger: Danger, craft: Craft | "friends", task: Task["type"] = "carry"): number => 1 + (DARES[danger].haste - 1) * (craft === "friends" ? TOGETHER : WINGS[craft]) * (task === "rope" || task === "ship" ? HELD_UP : task === "rescue" ? FETCHES[danger] * (STOPS[craft] ?? 1) : 1);

/** How many raiders wait on a leg of this danger, if there would be `usual` of them on an ordinary one. */
export function dared(usual: number, danger: Danger, seed: number, leg: number): number {
  const { raids, two } = DARES[danger]; if (raids === null) return usual;
  if (rand2(seed, leg, 211) >= raids) return 0;
  return leg >= two ? 2 : Math.max(1, usual);
}

/** Never offered at a haven, one of each at most, and only at the end of a crazy way:
 * a second heart (wings that have seized come back after two seconds), cat's feet (a hard landing does no harm), storm skin (inside the storm one loses half), quiet wings (raiders, and whoever else listens, notice one half as far off). */
export const STRONG: readonly StrongId[] = ["heart", "feet", "skin2", "quiet"];
/** The one that waits at the end of this leg: one that is still missing; null once one has them all. */
export function strongPart(j: Pick<Journey, "seed" | "strong">, leg: number): StrongId | null {
  const left = STRONG.filter((id) => !j.strong.includes(id));
  return left.length ? left[Math.floor(rand2(j.seed, leg, 212) * left.length)] : null;
}
/** Seconds until seized wings come back with a second heart. */
export const BEATS_AGAIN = 2;

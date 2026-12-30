// What each danger does. A way with one claw is the game as it has always been, number for number; whoever takes one with two or three has the storm nearer behind
// them, more raiders before them, and is paid for it. How these numbers were found stands in docs/decisions.md ("1.4: the ways"); tests/dares.test.ts goes through them.
import type { Danger, Journey, StrongId } from "./journey";
import { rand2 } from "../world/noise";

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
  { pays: 1.7, lead: 0.85, haste: 1, raids: 0.6, two: Infinity },
  { pays: 3, lead: 0.65, haste: 1.1, raids: 1, two: 4 },
];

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

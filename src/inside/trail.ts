// The trail that leads from one tile to the next (inside/tiles.ts): what kind of inside a haven has, which of them there are already, and which haven is the next one worth a visit.
import type { Haven } from "../world/havens";
import { SPOT } from "../world/stair";
import { PIECES } from "./tiles";

export type Kind = keyof typeof PIECES;
/** The insides that can be entered so far. Whatever is not in here has a gate that stays shut, and nothing leads there. */
export const BUILT: readonly Kind[] = ["dunes", "salt", "iron", "canyon", "coast", "left"];
type Where = Pick<Haven, "land" | "sea" | "temper">;
export const kindOf = (h: Where): Kind => h.temper === "left" ? "left" : h.sea || h.land === "coast" ? "coast" : h.land === "salt" ? "salt" : h.land === "black" ? "iron" : h.land === "canyon" ? "canyon" : "dunes";
/** Whether a haven has a tile one still lacks. Nothing leads anywhere before one has found the first: that one everybody finds by themselves. */
export const leads = (h: Where, tiles: readonly number[], built: readonly Kind[] = BUILT): boolean => { const k = kindOf(h); return tiles.length > 0 && built.includes(k) && !tiles.includes(PIECES[k]); };
/** Of all these havens the nearest one of every kind one still lacks. */
export function nextOnes<H extends Where & { x: number; z: number }>(all: readonly H[], x: number, z: number, tiles: readonly number[], built: readonly Kind[] = BUILT): H[] {
  const best = new Map<Kind, H>(); for (const h of all) { if (!leads(h, tiles, built)) continue; const k = kindOf(h), b = best.get(k); if (!b || Math.hypot(h.x - x, h.z - z) < Math.hypot(b.x - x, b.z - z)) best.set(k, h); } return [...best.values()];
}
/** One haven of every kind, the nearest to where everybody begins: the other lands lie so far away that nobody would come upon them on the map. (tests/trail.test.ts asks the world whether they are still there.) */
export const FIRST: Readonly<Record<Kind, { name: string; x: number; z: number }>> = { dunes: { name: "Yshel", x: -12712, z: 17930 }, left: { name: "Two Lamps", x: -26379, z: 18070 }, coast: { name: "Korr", x: 5220, z: 50619 }, salt: { name: "Rusk", x: -51905, z: 5418 }, canyon: { name: "Oremund", x: -16191, z: -51910 }, iron: { name: "Fennar", x: 58513, z: 5539 } };
/** Where the trail leads on: of every kind one still lacks the nearest haven that is known, or else the first of its kind; and with all six to `last`, if there is still something to be found there. */
export function waves<H extends Where & { x: number; z: number; name: string }>(all: readonly H[], x: number, z: number, tiles: readonly number[], built: readonly Kind[] = BUILT, last: { name: string; x: number; z: number } | null = null): { name: string; x: number; z: number }[] {
  const near = nextOnes(all, x, z, tiles, built); return !tiles.length ? [] : last && tiles.length === Object.keys(PIECES).length ? [last] : [...near, ...built.filter((k) => !tiles.includes(PIECES[k]) && !near.some((h) => kindOf(h) === k)).map((k) => FIRST[k])];
}
/** With all six there is only one wave left: at the stair in the sand beside Varrak (world/stair.ts), until one has been out on the water. */
export const LAST = { x: SPOT.x, z: SPOT.z } as const;
/** Whether there is another one to be found that one still lacks. */
export const moreTiles = (tiles: readonly number[], built: readonly Kind[] = BUILT): boolean => built.some((k) => !tiles.includes(PIECES[k]));

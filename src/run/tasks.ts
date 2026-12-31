// What a way asks for besides being flown. Everything here follows from the journey's dice, the leg and the place, so that friends and the daily run come to the same.
import type { Haven, Lack } from "../world/havens";
import { rand2 } from "../world/noise";
import type { CargoKind, Danger, Takes, Task } from "./journey";
import { meetsOn } from "./passage";
import { rescueAt } from "./rescue";

/** Everything a way can ask for. Friends tell each other the number of it, so the order must never change. "great": what friends carry together (hauling.ts knows what that is); "ship": goods for the trader's ship, to be handed over on its deck while it flies (goods.ts). */
export const ASKS = ["carry", "medicine", "ice", "glass", "animal", "bell", "mast", "rescue", "great", "ship"] as const;
export type Ask = (typeof ASKS)[number];
export const askOf = (n: number): Ask => ASKS[n] ?? "carry";
export const numberOf = (t: Task): number => ASKS.indexOf(t.type === "clock" || t.type === "rope" ? t.what : t.type);
/** Which of them are one and the same mission: that never comes twice running. */
const LIKE: Readonly<Record<Ask, string>> = { carry: "carry", medicine: "clock", ice: "clock", glass: "glass", animal: "animal", bell: "rope", mast: "rope", rescue: "rescue", great: "rope", ship: "ship" };

/** What lies on board for it, as far as it has a kind that wings and picture know. (What hangs on a rope is not on board, and an animal is no load to speak of.) */
export const ABOARD: Readonly<Partial<Record<Ask, readonly [Lack, CargoKind]>>> = { medicine: ["medicine", "urgent"], ice: ["water", "urgent"], glass: ["glass", "fragile"], animal: ["seeds", "light"], bell: ["cloth", "light"], mast: ["cloth", "light"] };
/** What the ship needs: water, oil for its lamps, cloth for its wings; from wings that bear little always cloth. */
const NEEDS: readonly (readonly [Lack, CargoKind])[] = [["water", "heavy"], ["oil", "heavy"], ["cloth", "light"]];
export const goodsFor = (seed: number, leg: number, danger: Danger, takes: Takes): readonly [Lack, CargoKind] => takes === "light" ? NEEDS[2] : NEEDS[Math.floor(rand2(seed, leg * 4 + danger, 222) * NEEDS.length)];
/** What a mission is worth over a kilometre of open sand, and so much more where all is rock. */
export const WORTH = 90, ROCKY = 60;
/** Some are harder to bring home whole than others; and with goods for the ship one has to land twice, once on a deck that flies. */
const HARDER: Readonly<Partial<Record<Ask, number>>> = { medicine: 1.45, ice: 1.45, glass: 1.05, bell: 1.2, mast: 1.2, ship: 1.05 * 1.25 };
export const worthOf = (ask: Ask, far: number, rock: number): number => far / 1000 * (WORTH + ROCKY * rock) * (HARDER[ask] ?? 1);

/** Whoever flies straight on at an ordinary pace (m/s) arrives with this much of it left, by danger. */
const ORDINARY = 42, LEFT = [0.6, 0.55, 0.5] as const;
/** Seconds until nothing is left of what melts or spoils. */
export const lastsFor = (far: number, danger: Danger): number => Math.round(far / ORDINARY / (1 - LEFT[danger]));

/** Where one could be stranded, for tests: they put somebody there who is not. */
export const stranded = { at: rescueAt };
/** The same for the ship: along which line one meets it, or null. A way promises it only where there is one. */
export const ships = { at: meetsOn };

/** Whether a way can ask for this at all. (A load on a rope has to be set down on a table with room about it: not where havens hang on walls or stand in the surf, as with the great one.) */
function fits(ask: Ask, seed: number, leg: number, from: Pick<Haven, "x" | "z" | "land">, to: Haven, danger: Danger): boolean {
  if (ask === "bell" || ask === "mast") return ![from.land, to.land].some((l) => l === "canyon" || l === "coast");
  if (ask === "ship") return ships.at(seed, leg, from, to, danger) !== null;
  return ask !== "rescue" || stranded.at(seed, leg, from, to, danger) !== null;
}
/** What the way of this danger asks for. `last`: what the leg before asked for; `other`: what the other dangerous way does. `alone`: with friends what hangs on ropes is the great load, and no one else's. */
export function askFor(seed: number, leg: number, from: Pick<Haven, "x" | "z" | "land">, to: Haven, danger: Danger, last: number, other: number, alone: boolean): number {
  const not = [LIKE[askOf(last)], LIKE[askOf(other)]], luck = (k: number): number => rand2(seed, leg * 4 + danger, 220 + k);
  // (One of each mission is drawn, then which of its two forms: or there would be a clock twice as often as glass.)
  const kinds: Ask[][] = [["medicine", "ice"], ["glass"], ["animal"], ["rescue"], ["ship"], ...(alone ? [["bell", "mast"] as Ask[]] : [])];
  const list = kinds.map((k) => k[Math.floor(luck(0) * k.length)]).filter((a) => !not.includes(LIKE[a]) && fits(a, seed, leg, from, to, danger));
  return ASKS.indexOf(list.length ? list[Math.floor(luck(1) * list.length)] : "glass");
}
/** The whole of it. */
export function taskOf(n: number, seed: number, leg: number, from: Pick<Haven, "x" | "z">, to: Haven, danger: Danger, far: number): Task {
  const ask = askOf(n);
  if (ask === "medicine" || ask === "ice") return { type: "clock", what: ask, lasts: lastsFor(far, danger) };
  if (ask === "bell" || ask === "mast") return { type: "rope", what: ask };
  if (ask === "rescue") { const at = stranded.at(seed, leg, from, to, danger); return at ? { type: "rescue", at: { x: at.x, z: at.z }, by: at.by } : { type: "carry" }; }
  if (ask === "ship") { const line = ships.at(seed, leg, from, to, danger); return line ? { type: "ship", line } : { type: "carry" }; }
  return ask === "glass" || ask === "animal" ? { type: ask } : { type: "carry" };
}

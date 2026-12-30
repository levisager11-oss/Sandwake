// Trading on the ship that flies: without money. One gives plain cargo or a crate one has found, never what a mission is about, and gets one of three things for it: the hull made whole, another load, or a part that nobody else has. No picture in here.
import { rand2 } from "../world/noise";
import type { Lack } from "../world/havens";
import { KIND, type Cargo, type Journey, type Takes, type Way } from "./journey";

/** What only the trader has, one of each at most on a journey. They are weaker than the strong parts: a long rope (climbing out, one's aircraft is held by two of its four ropes already), a spare lamp (one sees better at night and in the storm), an old chart (it shows what lies hidden on the next leg). */
export type WareId = "rope" | "lamp" | "chart";
export const WARES: readonly WareId[] = ["rope", "lamp", "chart"];
/** So many ropes are fast at once with a long one. */
export const HELD = 2;

/** What one can give: what is on board for the haven, or the crate of least worth that one has found. */
export type Gives = { what: "cargo"; cargo: Cargo } | { what: "crate"; n: number; worth: number };
export type Offer = { type: "mend" } | { type: "load"; cargo: Cargo } | { type: "ware"; id: WareId };

/** What somebody has that may be given; null: nothing. (Found things go first: nobody waits for those. What a mission has given one to bring is not one's own, nor is the great load.) */
export function givesOf(j: Pick<Journey, "cargo" | "crates">, way: Pick<Way, "task" | "great"> | null): Gives | null {
  if (j.crates.length) { let n = 0; j.crates.forEach((w, i) => { if (w < j.crates[n]) n = i; }); return { what: "crate", n, worth: j.crates[n] }; }
  const plain = way && !way.great && (way.task.type === "carry" || way.task.type === "rescue");
  return plain && j.cargo && j.cargo.worth > 0 ? { what: "cargo", cargo: j.cargo } : null;
}
/** Another load is worth more than what one gives for it, but it is another one: heavier, or it breaks more easily. */
const BETTER = [1.45, 1.85] as const, ALL = Object.keys(KIND) as Lack[];
const loadFor = (g: Gives, seed: number, leg: number, takes: Takes): Cargo => {
  const was = g.what === "cargo" ? g.cargo.what : null, fits = ALL.filter((l) => l !== was && l !== "medicine" && (takes !== "light" || KIND[l] === "light")), what = fits[Math.floor(rand2(seed, leg, 621) * fits.length)], worth = g.what === "cargo" ? g.cargo.worth * Math.max(0.5, g.cargo.state) : g.worth;
  return { what, kind: KIND[what], worth: Math.round(worth * (BETTER[0] + (BETTER[1] - BETTER[0]) * rand2(seed, leg, 622)) / 10) * 10, state: 1 };
};
/** The three things one can choose from. A hull that is whole needs no mending: then there is another part. */
export function bargain(j: Pick<Journey, "wares">, hull: number, g: Gives, seed: number, leg: number, takes: Takes): Offer[] {
  const left = WARES.filter((w) => !(j.wares ?? []).includes(w)).sort((a, b) => rand2(seed + leg, WARES.indexOf(a), 623) - rand2(seed + leg, WARES.indexOf(b), 623)), out: Offer[] = [];
  if (hull < 0.93 || left.length < 2) out.push({ type: "mend" }); else out.push({ type: "ware", id: left.shift()! });
  out.push({ type: "load", cargo: loadFor(g, seed, leg, takes) }); if (left.length) out.push({ type: "ware", id: left[0] }); return out;
}
/** It is agreed: what is given is gone, what one gets is on board. (Whole again: `run.hull` belongs to whoever flies the leg.) */
export function strike(j: Journey, run: { hull: number; leg: number }, g: Gives, o: Offer): void {
  if (g.what === "crate") j.crates.splice(g.n, 1); else j.cargo = null;
  if (o.type === "mend") run.hull = 1; else if (o.type === "ware") { j.wares = [...(j.wares ?? []), o.id]; if (o.id === "chart") j.chart = run.leg + 1; }
  else if (g.what === "crate") j.crates.push(o.cargo.worth); else j.cargo = o.cargo;
}

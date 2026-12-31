// A journey from haven to haven: what is carried, what has been improved, and what one can choose
// between two legs. Only for this run; nothing in here makes the next run easier.
import type { Spec } from "../flight/spec";
import { havensNear, rockOn, type Haven, type Lack } from "../world/havens";
import { rand2 } from "../world/noise";
import { nearestStone } from "../world/places";
import type { Near } from "../world/rocks";
import { DARES } from "./dares";
import type { WareId } from "./trade";
import { ABOARD, askFor, askOf, goodsFor, taskOf, worthOf } from "./tasks";
import type { Passage } from "../world/ship-way";

export type CargoKind = "light" | "heavy" | "fragile" | "urgent";
export interface Cargo { what: Lack; kind: CargoKind; worth: number; /** How well it still is, 0 to 1. */ state: number }
export const KIND: Record<Lack, CargoKind> = { letters: "light", seeds: "light", water: "heavy", ore: "heavy", glass: "fragile", medicine: "urgent", cloth: "light", oil: "heavy" };

export type GainId = "oil" | "skin" | "rudder" | "span" | "legs" | "edge" | "lungs" | "charm";
/** Small, and each one can be felt: `times` how often it can be taken. */
export const GAINS: Record<GainId, { times: number; change(s: Spec): void }> = {
  /** The wings tire more slowly. */
  oil: { times: 2, change: (s) => { s.tire *= 0.85; } },
  /** They cool down faster in a glide. */
  lungs: { times: 2, change: (s) => { s.coolGlide *= 1.3; s.coolFold *= 1.2; } },
  /** It turns more tightly. */
  rudder: { times: 2, change: (s) => { s.turn *= 1.08; s.rollQuick *= 1.08; } },
  /** It loses less height gliding. */
  span: { times: 2, change: (s) => { s.dragLift *= 0.86; s.drag *= 0.93; } },
  /** It stands harder landings. */
  legs: { times: 1, change: (s) => { s.crash *= 1.3; } },
  // These three are felt outside the flight model.
  skin: { times: 2, change: () => {} }, edge: { times: 1, change: () => {} }, charm: { times: 1, change: () => {} },
};

/** One of the three things a haven offers for the aircraft. */
export type Choice = { type: "gain"; id: GainId } | { type: "repair" };
/** How much one dares: safe, hard, crazy. */
export type Danger = 0 | 1 | 2;
export type Task =
  | { type: "carry" } // plain cargo, as ever
  | { type: "clock"; what: "medicine" | "ice"; lasts: number } // seconds until nothing is left
  | { type: "glass" } | { type: "animal" }
  | { type: "rope"; what: "bell" | "mast" }
  | { type: "rescue"; at: { x: number; z: number }; by: "cave" | "giant" | "wreck" | "rim" | "sand" }
  | { type: "ship"; line: Passage }; // goods for the ship of the flying trader, and the line along which it comes
export interface Way {
  to: Haven; far: number; rock: number; cargo: Cargo; /** Something huge that friends carry together, instead of the cargo. */ great?: "bell" | "mast" | "figure";
  danger: Danger; task: Task;
  /** What cargo and mission are worth together, and which of the offers it is. */
  pays: number; n: number;
  /** One sets out at nightfall. */
  dark?: true;
}
/** Parts that no haven offers, see dares.ts. */
export type StrongId = "heart" | "feet" | "skin2" | "quiet";

export interface Journey {
  seed: number;
  at: Haven | null;
  /** Legs flown, points in all, what is on board, and what has been improved. */
  legs: number; points: number; cargo: Cargo | null; gains: GainId[];
  hull: number;
  /** Lost crates found out there, by what they will bring. */
  crates: number[];
  /** What the crazy ways have brought, one of each at most; and what the last leg asked for (its number, see tasks.ts): that does not come twice running. */
  strong: StrongId[]; last: number;
  /** What the flying trader has given one, and the leg for which the old chart is (see trade.ts). */
  wares?: WareId[]; chart?: number;
}
export const newJourney = (seed: number, at: Haven | null = null): Journey => ({ seed, at, legs: 0, points: 0, cargo: null, gains: [], hull: 1, crates: [], strong: [], last: 0 });

/** The aircraft as it is on this journey. Heavy cargo pulls at the wings, unless they are made for it. */
export function fitted(base: Spec, j: Journey): Spec {
  const s = { ...base };
  for (const id of j.gains) GAINS[id].change(s);
  if (j.cargo?.kind === "heavy" && base.takes !== "heavy") { s.power *= 0.9; s.stall *= 1.06; s.dragLift *= 1.12; }
  if (j.strong.includes("feet")) s.crash *= 2.4;
  return s;
}
const count = (j: Journey, id: GainId): number => j.gains.filter((g) => g === id).length;
/** How much harm a blow does, and how long one lasts in the storm. */
export const toughness = (j: Journey): number => 1 + 0.3 * count(j, "skin");
/** How much faster daring counts. */
export const daring = (j: Journey): number => 1 + 0.25 * count(j, "charm");
/** How much better the storm's edge carries. */
export const surfing = (j: Journey): number => 1 + 0.5 * count(j, "edge");

/** Three different things for the aircraft; a full repair among them when it is badly worn. */
export function choices(j: Journey): Choice[] {
  const every = Object.keys(GAINS) as GainId[], luck = (id: GainId): number => rand2(j.legs, every.indexOf(id), j.seed);
  const ids = every.filter((id) => count(j, id) < GAINS[id].times).sort((a, b) => luck(a) - luck(b));
  const out: Choice[] = ids.slice(0, 3).map((id) => ({ type: "gain", id }));
  // Far out there is not much left to improve; a repair is always worth something.
  if (j.hull < 0.62 || out.length < 3) out[Math.min(out.length < 3 ? out.length : 1, 2)] = { type: "repair" };
  return out;
}
export function take(j: Journey, c: Choice): void { if (c.type === "repair") j.hull = 1; else j.gains.push(c.id); }

export type Takes = Spec["takes"];
/** The Shrike is no courier: it is paid half. */
const share = (takes: Takes): number => takes === "half" ? 0.5 : 1;
const LIGHT = (Object.keys(KIND) as Lack[]).filter((l) => KIND[l] === "light");
/** What one brings there: what the haven lacks, or, for wings that bear little, always the same light thing it also needs. */
const cargoFor = (to: Haven, far: number, rock: number, takes: Takes): Cargo => {
  const what = takes === "light" && KIND[to.lacks] !== "light" ? LIGHT[Math.floor(rand2(to.i, to.j, 107) * LIGHT.length)] : to.lacks;
  const kind = KIND[what], base = far / 1000 * (55 + 70 * rock) * share(takes);
  return { what, kind, worth: Math.round(base * (kind === "light" ? 0.8 : kind === "urgent" ? 1 : kind === "heavy" && takes === "heavy" ? 2 : 1.35) / 10) * 10, state: 1 };
};

const between = (a: number, b: number): number => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
/** A haven leans on its rock, or hangs in the wall of a gorge: coming from behind that, one would have to fly round it first, or turn down there. (Over one on stilts one simply flies.) */
const open = (to: Haven, a: number): boolean => !(to.rock || to.land === "canyon") || between(a, to.wall) < 1.85;

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Where to take off to from a table: as nearly towards the goal as there is free air. */
export function launch(x: number, y: number, z: number, want: number): number {
  let best = want, least = Infinity;
  for (let i = 0; i < 25; i++) {
    const a = want + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.22;
    let tight = 0;
    for (const far of [45, 80, 120, 170, 230, 300, 400]) tight += Math.max(0, 34 + far * 0.05 - nearestStone(x + Math.sin(a) * far, y + 6 + far * 0.05, z - Math.cos(a) * far, near).d);
    const bad = tight * 0.06 + between(a, want);
    if (bad < least) { least = bad; best = a; }
  }
  return best;
}

/** Every haven one could fly on to from here, the best first: not back into the storm. */
function reachable(j: Journey, x: number, z: number, stormHeading: number, takes: Takes, reaches: readonly number[] = [19000, 30000]): { way: Way; bad: number }[] {
  const from = j.at, all: { way: Way; bad: number }[] = [];
  // (Here and there a neighbour is missing: then one has to look farther out, or the journey would end here.)
  for (const reach of reaches) {
    all.length = 0;
    for (const to of havensNear(x, z, reach)) {
      const far = Math.hypot(to.x - x, to.z - z), a = Math.atan2(to.x - x, -(to.z - z)), off = between(a, stormHeading);
      if (to === from || far < 5200 || off > 2.3) continue;
      // Better not back towards the storm, not round the back of a rock, not through the one behind this haven, and not for ever.
      const bad = Math.max(0, off - 1.15) + (open(to, a) ? 0 : 1.5) + (from ? Math.max(0, 1.1 - between(a, from.wall)) : 0) + Math.max(0, far - 13500) / 4000
        // Where heavy things are needed, the one that is made for them is asked for first.
        - (takes === "heavy" && KIND[to.lacks] === "heavy" ? 0.45 : 0);
      all.push({ bad, way: plain(to, far, rockOn(x, z, to.x, to.z), takes) });
    }
    if (all.length >= 2) break;
  }
  return all.sort((a, b) => a.bad - b.bad);
}
const plain = (to: Haven, far: number, rock: number, takes: Takes): Way => { const cargo = cargoFor(to, far, rock, takes); return { to, far, rock, cargo, danger: 0, task: { type: "carry" }, pays: cargo.worth, n: 0 }; };
/** Two or three of them, different enough to choose from. */
function three(all: readonly { way: Way; bad: number }[], takes: Takes): Way[] {
  const good = all.filter((w, i) => i < 2 || w.bad < 0.7 || i < 3 && w.bad < 1.6).map((w) => w.way).sort((a, b) => a.far - b.far);
  if (good.length <= 3) return good;
  // The nearest, the farthest, and the one with the most rock between: three kinds of courage.
  // (The great one needs room: for it the middle way is the most open one, if possible with something heavy.)
  const heavy = (w: Way): number => w.cargo.kind === "heavy" ? 0.3 : 0;
  const rest = good.slice(1, -1).sort((a, b) => takes === "heavy" ? a.rock - heavy(a) - b.rock + heavy(b) : b.rock - a.rock);
  return [good[0], rest[0], good[good.length - 1]];
}
/** The ways as they were before one could choose how much to dare: two or three havens, plain cargo. So it still is on the days that were dealt out then. */
export const plainWays = (j: Journey, x: number, z: number, stormHeading: number, takes: Takes = "all"): Way[] => three(reachable(j, x, z, stormHeading, takes), takes).map((w, n) => ({ ...w, n }));

/** How wild the land about a haven is: gorges, bays, lava. (Rock on the way counts for itself.) */
const WILD: Readonly<Record<string, number>> = { canyon: 0.6, coast: 0.4, black: 0.3 };
/** An offer as friends tell it to each other: where to, how dangerous, and the number of what it asks for (see tasks.ts). */
export type Offer = [x: number, z: number, danger: Danger, ask: number];
/** How much it counts against a safe way that it leads back or round something, beside its rock; and so far out one looks for a second dangerous one (m). */
/* (Tests take it away: then the safe way is the most open one, as it was before there were three.) */ export const back = { counts: 0.2 };
export const WIDER = 23500;
/** Where the three lead, before anybody asks what for: the safe one, the hard one, the crazy one. */
export function leading(j: Journey, x: number, z: number, stormHeading: number, takes: Takes = "all"): [safe: Way, hard: Way, crazy: Way] | null {
  const all = reachable(j, x, z, stormHeading, takes), few = three(all, takes); if (!few.length) return null;
  // (The most open one is no safe one if it leads back to where the storm comes from.)
  const badly = new Map(all.map((w) => [w.way, w.bad])), risk = (w: Way): number => w.rock + back.counts * badly.get(w)!, safe = few.reduce((a, b) => risk(b) < risk(a) ? b : a), leg = j.legs + 1;
  const wild = ({ way: { to, rock, far }, bad }: { way: Way; bad: number }): number => rock + (to.land ? WILD[to.land] ?? 0 : 0) + 0.35 * rand2(j.seed + leg, to.i * 131 + to.j, 215) - 0.4 * Math.max(0, bad - 0.7) - Math.max(0, far - 12500) / 4500;
  let rest = all.filter((w) => w.way !== safe && (w.bad < 1.6 || few.includes(w.way)));
  // (Two dangerous ways to one and the same haven are only half a choice: so for them one looks a little farther out.)
  if (rest.length < 2) rest = [...rest, ...reachable(j, x, z, stormHeading, takes, [WIDER]).filter((w) => w.way.to !== safe.to && all.every((o) => o.way.to !== w.way.to) && w.bad < 2.6)];
  const on = rest.sort((a, b) => wild(b) - wild(a)).map((w) => w.way), crazy = on[0] ?? safe;
  return [safe, on[1] ?? crazy, crazy];
}
/**
 * The three ways on from a haven, the same in every game that has the same dice: the safe one is the most open of those there have always been; the other two lead through the wildest land there is, each with a mission of its own.
 * Where there are fewer than three havens two of them lead to the same one. `alone`: nobody flies along.
 */
export function offered(j: Journey, x: number, z: number, stormHeading: number, takes: Takes = "all", alone = true): Offer[] {
  const all = leading(j, x, z, stormHeading, takes); if (!all) return [];
  const [safe, hard, crazy] = all, leg = j.legs + 1, from = j.at ?? { x, z, land: null }, one = askFor(j.seed, leg, from, hard.to, 1, j.last, 0, alone), two = askFor(j.seed, leg, from, crazy.to, 2, j.last, one, alone);
  return [[safe.to.x, safe.to.z, 0, 0], [hard.to.x, hard.to.z, 1, one], [crazy.to.x, crazy.to.z, 2, two]];
}
/** How often a crazy way sets out at nightfall, and at which hour that is. */
const NIGHTS = 0.45;
export const NIGHTFALL = 20.2, darkOn = (seed: number, leg: number, danger: Danger): boolean => danger === 2 && rand2(seed, leg, 216) < NIGHTS;
/** An offer worked out: `to` is its haven, `n` which one it is, `leg` the one that would be flown, `from` the haven one is in. What it pays depends on who flies it, and to the last metre on where they `stand` on its table. */
export function wayOf(to: Haven, n: number, [, , danger, number]: Offer, seed: number, leg: number, from: { x: number; z: number }, takes: Takes = "all", stand = from): Way {
  const w = { ...wayTo(to, stand.x, stand.z, takes), n, danger }, times = DARES[danger].pays, worth = (much: number): number => Math.round(much * times / 10) * 10; if (danger === 0) return w;
  const task = taskOf(number, seed, leg, from, to, danger, w.far), aboard = task.type === "ship" ? goodsFor(seed, leg, danger, takes) : ABOARD[askOf(number)], mission = worth(worthOf(askOf(number), w.far, w.rock) * share(takes));
  // Whoever goes to fetch somebody has plain cargo on board as well: that is paid even if they come alone.
  if (task.type === "carry" || !aboard) w.cargo.worth = worth(w.cargo.worth); else w.cargo = { what: aboard[0], kind: aboard[1], worth: mission, state: 1 };
  if (darkOn(seed, leg, danger)) w.dark = true;
  return { ...w, task, pays: w.cargo.worth + (task.type === "rescue" ? mission : 0) };
}
/** The three ways on, for one alone. */
export function ways(j: Journey, x: number, z: number, stormHeading: number, takes: Takes = "all"): Way[] {
  const all = havensNear(x, z, 30000), at = j.at ?? { x, z };
  return offered(j, x, z, stormHeading, takes).map((o, n) => wayOf(all.find((h) => h.x === o[0] && h.z === o[1])!, n, o, j.seed, j.legs + 1, at, takes, { x, z }));
}

/** The way to a haven as it is from here. */
export function wayTo(to: Haven, x: number, z: number, takes: Takes = "all"): Way {
  const far = Math.hypot(to.x - x, to.z - z), rock = rockOn(x, z, to.x, to.z);
  return plain(to, far, rock, takes);
}
/** The first cargo of a journey is always a bag of letters: nobody has to learn flying with a heavy load. */
export const withLetters = (w: Way, takes: Takes = "all"): Way => paidFor({ ...w, cargo: { what: "letters", kind: "light", worth: Math.round(w.far / 1000 * (55 + 70 * w.rock) * 0.08 * share(takes)) * 10, state: 1 } });
const paidFor = (w: Way): Way => ({ ...w, pays: w.cargo.worth });
/** Whether a first leg to there can begin here: neither next door nor for ever, and at most `wide` (radians) off the nose. */
export function suits(to: { x: number; z: number }, x: number, z: number, heading: number, wide = 0.7): boolean {
  const far = Math.hypot(to.x - x, to.z - z);
  return far > 5200 && far < 12500 && between(Math.atan2(to.x - x, -(to.z - z)), heading) < wide;
}
/** The first leg of a journey: a haven about eight kilometres away, as straight ahead as can be. `soon`: the nearest there is but for those next door, wherever it lies, for somebody who cannot wait to choose again. */
export function firstWay(x: number, z: number, heading: number, soon = false): Way | null {
  let best: Haven | null = null, least = Infinity; const [wish, least0, turns] = soon ? [3400, 2800, 400] : [8200, 5200, 1600];
  for (const to of havensNear(x, z, 19000)) {
    const far = Math.hypot(to.x - x, to.z - z), a = Math.atan2(to.x - x, -(to.z - z)), off = Math.abs(Math.atan2(Math.sin(a - heading), Math.cos(a - heading)));
    const bad = Math.abs(far - wish) + turns * off + (soon ? 0 : 12000 * Math.max(0, off - 0.65)) + (far < least0 ? 30000 : 0) + 2.5 * Math.max(0, far - 12500) + (open(to, a) ? 0 : 6000);
    if (bad < least) { least = bad; best = to; }
  }
  return best && wayTo(best, x, z);
}

/** What a lost crate brings: about half of what an ordinary leg does, and more the farther out one is. */
export const crateWorth = (j: Journey): number => Math.round((260 + 45 * Math.min(8, j.legs)) * (0.85 + 0.3 * rand2(j.legs, j.crates.length + 1, j.seed + 7)) / 10) * 10;
/** What an old load brings that somebody has carried out of the belly of a whale: as much as three crates, and nothing out there is worth more. */
export const relicWorth = (j: Journey): number => 3 * crateWorth(j);
/** What a rare part from out there improves: one of the things a haven could have offered. None when there is nothing left. */
export function rarePart(j: Journey): GainId | null { const c = choices({ ...j, hull: 1, legs: j.legs + 100 }).find((q) => q.type === "gain"); return c?.type === "gain" ? c.id : null; }
/** How close the storm stands at the start of a leg (m): a little closer every time. */
export const gap = (legs: number, won: number): number => Math.max(380, Math.min(1500, 780 - 45 * legs + 0.35 * Math.max(0, won - 600)));
/** The storm keeps one pace all through a leg; from the third leg on it is a little faster each time. */
export const haste = (legs: number): number => Math.min(1.3, 1 + 0.028 * Math.max(0, legs - 1));
/** How much rougher the air is far out. */
export const rough = (legs: number): number => Math.min(2.2, 1 + 0.13 * legs);

/** A hard touch or the storm at work on what is on board. */
export function shake(c: Cargo, harm: number): void { c.state = Math.max(0, c.state - harm * (c.kind === "fragile" ? 2.2 : 0.5)); }
/** Goods for the ship bring this share of their worth at the haven: nobody there has asked for them. */
export const MISSED = 0.35;
/** What a way has brought: plain cargo as ever; a mission by how whole it has arrived. (What somebody who was stranded is worth is paid for them, not for what one carries besides: see `bounty` in src/course.ts.) */
export const brings = (w: Way, c: Cargo, lead: number): number => w.task.type === "carry" || w.task.type === "rescue" ? pays(c, lead) : w.task.type === "ship" ? Math.round(onDeck(c) * MISSED) : onDeck(c);
/** What a mission's load is worth to whoever has asked for it, by how whole it is: goods for the ship when they are handed over on its deck. */
export const onDeck = (c: Cargo): number => Math.round(c.worth * c.state);
/** What it brings: its worth, by its state, and for urgent things by the lead before the storm (m). */
export const pays = (c: Cargo, lead: number): number => Math.round(c.worth * c.state * (c.kind === "urgent" ? 0.5 + Math.min(1.5, lead / 1400) : 1));

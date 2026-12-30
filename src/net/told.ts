// What comes over the net may be anything. Here everything that is told about a pilot and about the journey is looked at before it is believed.
import type { Offer } from "../run/journey";
import { ASKS } from "../run/tasks";
import type { Doing, Entry, Facts, Leg, Shared, SharedShip, Spot } from "../run/together";
import { DECK, type Passage } from "../world/ship-way";
import { LOADS, take as takeLoad, type LoadKind } from "../run/load";

/** What a game tells of its pilot: what is so, what they are called, how long they have been in the group (ms), and their last signal: which one, and the how many-th it was. */
export interface Said extends Facts {
  name: string; since: number; sign: [many: number, which: number];
  /** Where that signal points to, if it points anywhere. */
  mark: [x: number, y: number, z: number] | null;
  /** What is broken on the aircraft, place by place (0 whole, to 1), and the bundles on board to mend it with. */
  harm: number[]; spares: number;
  /** What somebody on a second seat has mended last on the aircraft that carries them: the how many-th it was, and which place. */
  fix: [many: number, place: number];
  /** Their aircraft stands on the trader's ship: where, and turned how far, in the ship's own space (see world/trader-form.ts): every game has the ship a little farther on or back. And they walk on its deck themselves: `w` is in that space then. */
  deck: OnDeck | null; strolls: boolean;
}
export type OnDeck = readonly [x: number, z: number, turn: number];

const DOINGS: readonly Doing[] = ["meets", "flies", "lands", "down", "rides", "arrived", "lost"], STAGES: readonly Shared["stage"][] = ["meets", "flies", "haven", "over", "roams"];
const MOST = 8, WORLD = 1e7;
const number = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi;
const whole = (v: unknown, lo: number, hi: number): v is number => number(v, lo, hi) && Number.isInteger(v);
const id = (v: unknown): v is string => typeof v === "string" && v.length < 65;
const ids = (v: unknown): v is string[] => Array.isArray(v) && v.length <= MOST && v.every(id);
const spot = (v: unknown): v is Spot => Array.isArray(v) && v.length === 2 && number(v[0], -WORLD, WORLD) && number(v[1], -WORLD, WORLD);
/** A way to a haven, how dangerous, and the number of what it asks for. */
const offer = (v: unknown): v is Offer => Array.isArray(v) && v.length === 4 && spot([v[0], v[1]]) && whole(v[2], 0, 2) && whole(v[3], 0, ASKS.length - 1);
const sums = (v: unknown, hi: number): v is Record<string, number> => typeof v === "object" && !!v && !Array.isArray(v) && Object.keys(v).length <= 2 * MOST && Object.entries(v).every(([k, n]) => id(k) && number(n, 0, hi));

export function takeSaid(told: unknown): Said | null {
  if (typeof told !== "object" || !told) return null;
  const { leg, doing, of, points, flare, fixed, vote, tied, ahead, holds, guest, name, since, sign, mark, harm, spares, fix, deck, strolls } = told as Record<string, unknown>;
  if (!whole(leg, 0, 1e4) || !DOINGS.includes(doing as Doing) || !id(of) || !number(points, 0, 1e7) || !number(flare, 0, 1e8) || typeof fixed !== "boolean" || !whole(vote, -1, 9) || !number(since, 0, 1e11)) return null;
  if (!Array.isArray(sign) || sign.length !== 2 || !whole(sign[0], 0, 1e6) || !whole(sign[1], 0, 9)) return null;
  if (mark !== null && (!Array.isArray(mark) || mark.length !== 3 || !mark.every((v) => number(v, -WORLD, WORLD)))) return null;
  if (typeof tied !== "boolean" || typeof holds !== "boolean" || !number(ahead, -1e6, 1e6)) return null;
  if (!Array.isArray(harm) || harm.length > 12 || !harm.every((v) => number(v, 0, 1)) || !whole(spares, 0, 99) || !Array.isArray(fix) || fix.length !== 2 || !whole(fix[0], 0, 1e6) || !whole(fix[1], 0, 11)) return null;
  if (deck !== null && (!Array.isArray(deck) || deck.length !== 3 || !number(deck[0], -DECK.wide, DECK.wide) || !number(deck[1], -DECK.long, DECK.long) || !number(deck[2], -20, 20)) || typeof strolls !== "boolean") return null;
  // (A name is shown as it is, on one short line.)
  const called = typeof name === "string" ? name.replace(/[\p{Cc}\p{Cf}\p{Co}\p{Zl}\p{Zp}]/gu, "").trim().slice(0, 24) : "";
  return { leg, doing: doing as Doing, of, points, flare, fixed, vote, inside: false, tied, ahead, holds, guest: guest === true, name: called, since, sign: [sign[0], sign[1]], mark: mark && [mark[0], mark[1], mark[2]], harm: [...harm] as number[], spares, fix: [fix[0], fix[1]], deck: deck && [deck[0], deck[1], deck[2]], strolls };
}
function takeShip(told: unknown): SharedShip | null {
  if (typeof told !== "object" || !told) return null; const { n, line, began } = told as Record<string, unknown>; if (!whole(n, 0, 1e4) || !number(began, 0, 1e8) || typeof line !== "object" || !line) return null;
  const { seed, x, z, way } = line as Record<keyof Passage, unknown>; return whole(seed, 0, 1e9) && number(x, -WORLD, WORLD) && number(z, -WORLD, WORLD) && number(way, -20, 20) ? { n, line: { seed, x, z, way }, began } : null;
}

function takeLeg(told: unknown): Leg | null {
  if (typeof told !== "object" || !told) return null;
  const { n, to, from, x, z, heading, gap, haste, began, great, pick, danger, ask } = told as Record<string, unknown>;
  if (!whole(n, 1, 1e4) || !spot(to) || !(from === null || spot(from)) || !number(x, -WORLD, WORLD) || !number(z, -WORLD, WORLD) || !number(heading, -7, 7) || !number(gap, 0, 1e5) || !number(haste, 0.1, 9) || !number(began, 0, 1e8) || !whole(pick, 0, 4) || !whole(danger, 0, 2) || !whole(ask, 0, ASKS.length - 1)) return null;
  const g = great as Record<string, unknown> | null; if (g !== null && (typeof g !== "object" || !LOADS.includes(g.kind as LoadKind) || !number(g.worth, 0, 1e5) || !ids(g.who) || !(g.who as string[]).length)) return null;
  return { n, to, from, x, z, heading, gap, haste, began, great: g && { kind: g.kind as LoadKind, worth: g.worth as number, who: [...g.who as string[]] }, pick, danger: danger as Leg["danger"], ask };
}
const entry = (v: unknown): v is Entry => { if (typeof v !== "object" || !v) return false; const { what, who, by, leg } = v as Record<string, unknown>; return (what === "rescue" || what === "lost" || what === "load") && id(who) && (by === undefined || id(by)) && whole(leg, 1, 1e4); };

export function takeShared(told: unknown): Shared | null {
  if (typeof told !== "object" || !told) return null;
  const s = told as Record<string, unknown>, leg = s.leg === null ? null : takeLeg(s.leg);
  if (s.leg !== null && !leg || !whole(s.epoch, 1, 1e6) || !number(s.age, 0, 1e8) || !number(s.t, 0, 1e8) || !STAGES.includes(s.stage as Shared["stage"]) || !whole(s.seed, 0, 1e9) || !number(s.hour, 0, 24) || !number(s.dawn, 0, 1e8)) return null;
  if (!number(s.come, -1e5, 1e7) || !number(s.pace, 0, 1) || !whole(s.many, 0, MOST) || !number(s.until, 0, 1e8) || !number(s.stood, 0, 1e8) || typeof s.storms !== "boolean" || !number(s.raged, 0, 1e8) || !number(s.calm, 0, 1e8)) return null;
  if (!ids(s.crew) || !ids(s.came) || !ids(s.downs) || !ids(s.lost) || !Array.isArray(s.saved) || s.saved.length > 64 || !s.saved.every(id) || !Array.isArray(s.offers) || s.offers.length > 5 || !s.offers.every(offer) || !ids(s.prey) || s.prey.length > 2) return null;
  if (!sums(s.got, 1e7) || !sums(s.tally, 1e8) || !sums(s.seats, 9) || !Array.isArray(s.log) || s.log.length > 12 || !s.log.every(entry)) return null;
  const load = s.load === null ? null : takeLoad(s.load); if (s.load !== null && !load || typeof s.home !== "boolean") return null; const ship = s.ship === null ? null : takeShip(s.ship); if (s.ship !== null && !ship) return null;
  if (!leg && (s.stage === "flies" || s.stage === "haven")) return null;
  const { epoch, age, t, stage, seats, seed, hour, dawn, come, pace, crew, many, came, downs, lost, got, saved, offers, until, stood, raged, calm, home, storms, prey, tally, log } = s as unknown as Shared;
  return { epoch, age, t, stage, seats, seed, hour, dawn, leg, come, pace, crew, many, came, downs, lost, got, saved, offers, until, stood, raged, calm, load, home, storms, prey, tally, log, ship };
}

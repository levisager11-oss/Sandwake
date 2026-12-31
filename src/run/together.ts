// A journey of up to four: the rules, without picture, sound or net. Every game says what is so with its own pilot (`Facts`), one of them
// makes of that what holds for all (`Shared`). Both are always the whole of it, so that it does no harm if a word is lost.
import { move, PACE, type Storm } from "../world/storm";
import { DARES, hasten } from "./dares";
import type { Passage } from "../world/ship-way";
import { darkOn, gap, haste, NIGHTFALL, type Danger, type Offer } from "./journey";
import type { LoadKind, Told } from "./load";
import { askOf } from "./tasks";
import { BEHIND, CALM, FASTER, RAGES, THINS } from "./moor";
import { askOf } from "./tasks";

/** A haven is known by where it stands. */
export type Spot = [x: number, z: number];
export type Doing =
  /** Not part of this leg: on the title, or come too late for it. */
  | "meets"
  | "flies"
  /** Has come down on the way and is whole. */
  | "lands"
  /** The aircraft is lost: on foot. */
  | "down"
  /** On somebody's second seat. */
  | "rides"
  /** In the haven, however one came there: there is an aircraft for everybody. */
  | "arrived"
  /** The storm had them, or they did not want to wait: there again at the next haven. */
  | "lost";
export interface Facts {
  /** The leg all this is about. */
  leg: number; doing: Doing;
  /** Whose seat it is, or was on arrival. */
  of: string;
  /** Earned on this leg. */
  points: number;
  /** When the flare was lit (s, the group's clock), 0: not yet. */
  flare: number;
  /** Has chosen what to improve (or, come too late for this leg, wants to be on the next); and the way chosen, -1 for none. */
  fixed: boolean; vote: number;
  /** Has gone into a haven, and is still in there. */
  inside: boolean;
  /** Is in the belly of the whale. (Known, as `inside` is, from where they say they are.) */
  eaten?: boolean;
  /** One's aircraft is tied down, or one shelters beside one that is; and how far one is before the front of the storm (m), less than 0 inside. */
  tied: boolean; ahead: number;
  /** One's own rope to the great load holds. */
  holds: boolean;
  /** Somebody who was stranded sits behind one (src/stranger.ts). */
  guest?: boolean;
}
export const fresh = (): Facts => ({ leg: 0, doing: "meets", of: "", points: 0, flare: 0, fixed: false, vote: -1, inside: false, tied: false, ahead: 9999, holds: true });

/** Something huge that those who fly this way carry together, and what it brings each of them. */
export interface Great { kind: LoadKind; worth: number; /** Who has a rope, in this order. */ who: string[] }
export interface Leg {
  /** 1 is the first. */
  n: number; to: Spot; from: Spot | null;
  /** Where it began, the way the storm goes, how far behind it stood, and its pace on this leg (1: the usual one). */
  x: number; z: number; heading: number; gap: number; haste: number;
  /** When the storm sets out (s): on the first leg some seconds after it was decided, so that everybody is there. */
  began: number;
  great: Great | null;
  /** Which of the haven's offers it was, how dangerous, and the number of what it asks for (see tasks.ts): with the dice every game knows the rest. */
  pick: number; danger: Danger; ask: number;
}
export interface Entry { what: "rescue" | "lost" | "load"; who: string; by?: string; leg: number }
/** The trader's ship that crosses the way of friends who roam: the how many-th it is, its line, and when its clock began (s, the group's). (On a journey every game knows that from the dice.) */
export interface SharedShip { n: number; line: Passage; began: number }
export interface Shared {
  /** Counts the keepers others have agreed on, and the journeys: who has the higher one is right. And for how long this has been worked out in all (s): of two that say otherwise the same it is the one that went on. */
  epoch: number; age: number;
  /** The group's clock (s) at which all this was so. */
  t: number;
  stage: "meets" | "flies" | "haven" | "over" | "roams";
  /** Everybody's seat, 0 to 3: it says which colour is theirs. */
  seats: Record<string, number>;
  /** The dice of this journey, and the hour of the day it was at `dawn` by the group's clock (s). */
  seed: number; hour: number; dawn: number;
  leg: Leg | null;
  /** How far the storm has come on this leg (m), and its share of its pace just now. */
  come: number; pace: number;
  /** Who has set out on it, how many that were, who has arrived (in that order), who is down, who was lost. */
  crew: string[]; many: number; came: string[]; downs: string[]; lost: string[];
  /** What each has earned on it so far. */
  got: Record<string, number>;
  /** Friends whose rescue has been paid already. */
  saved: string[];
  /** The ways on from the haven, three and perhaps the great load, and when the group sets out (s). 0: that is not settled, for somebody is still inside. */
  offers: Offer[]; until: number;
  /** How long the storm has stood over the haven (s). */
  stood: number;
  /** How long it has raged over all who sit it out together (s); and until when it is calm after that (s, 0: it is not). */
  raged: number; calm: number;
  /** Where the great load is, as the keeper has it, and that it stands on the haven's table. */
  load: Told | null; home: boolean;
  /** Is there a storm at all? (Only when roaming there may be none.) */
  storms: boolean;
  /** Whom each of the raiders of this leg is after, "" for nobody. The game of whoever that is moves it; the keeper's, if it is after nobody. */
  prey: string[];
  /** Points of each since they joined. */
  tally: Record<string, number>;
  log: Entry[];
  ship: SharedShip | null;
}

/** Never closer behind (m); how long a flare burns and somebody has to choose (s); how long the storm stands over a haven until whoever is still out is lost (s). */
export const LEADS = 750, BURNS = 90, CHOOSES = 30, STANDS = 30;
/** For how long after somebody has climbed in the storm is still held back, so that both get off the ground (s). */
export const LIFTS = 12;
/** Whoever fetches somebody who is stranded says so anew all the time (s, on the group's clock): so long it holds. */
const FETCHES = 1.5;
/** (With practice pilots seven rescues in ten succeed like this: eight with 700 m between the storm and the wreck, four with 450.) */
export const SLOW = 0.18;
/** Its share of its pace while the whale has somebody. */
export const EATEN = 0.25;
/** When roaming: how far behind the storm rises (m), and how far it has to be past the foremost before another one does. */
const FAR = 2000, PASSED = 3500;
const COSTS = 0.25, RESCUE = 500, EACH = 100, SOON = 1.5;

export const meet = (seed: number, hour: number): Shared => ({ epoch: 1, age: 0, t: 0, stage: "meets", seats: {}, seed, hour, dawn: 0, leg: null, come: 0, pace: 1, crew: [], many: 0, came: [], downs: [], lost: [], got: {}, saved: [], offers: [], until: 0, stood: 0, raged: 0, calm: 0, load: null, home: false, storms: true, prey: [], tally: {}, log: [], ship: null });
/** The same group, another journey. */
export const again = (s: Shared): Shared => ({ ...meet((s.seed * 31 + 7) % 1000003, s.hour), epoch: s.epoch + 1, age: s.age, t: s.t, seats: s.seats, dawn: s.t });

/** Which of two states goes on from the other, or is right: above 0 if it is the first. */
export const newer = (a: Shared, b: Shared): number => a.epoch - b.epoch || (a.seed === b.seed ? (a.leg?.n ?? 0) - (b.leg?.n ?? 0) : 0) || (Math.abs(a.age - b.age) > 1.5 ? a.age - b.age : 0);
export const burning = (f: Facts, t: number): boolean => f.flare > 0 && t >= f.flare - 1 && t - f.flare < (f.doing === "down" ? BURNS : f.doing === "rides" ? LIFTS : f.doing === "lands" || f.doing === "flies" ? FETCHES : 0);

function leave(s: Shared, who: string[], at: { x: number; z: number }, from: Spot | null, to: Spot, behind: number, t: number, waits = 0, great: Great | null = null, pick = 0, danger: Danger = 0, ask = 0): void {
  const n = (s.leg?.n ?? 0) + 1;
  s.leg = { n, to, from, x: at.x, z: at.z, heading: Math.atan2(to[0] - at.x, -(to[1] - at.z)), gap: Math.max(LEADS, behind * DARES[danger].lead), haste: haste(n - 1) * hasten(danger, "friends", askOf(ask) === "rescue" ? "rescue" : askOf(ask) === "ship" ? "ship" : "carry"), began: t + waits, great: great && { ...great, who: [...who] }, pick, danger, ask };
  Object.assign(s, { t, stage: "flies", come: 0, pace: 1, crew: [...who], many: who.length, came: [], downs: [], lost: [], got: {}, offers: [], until: 0, stood: 0, raged: 0, calm: 0, load: null, home: false, prey: [], ship: null } satisfies Partial<Shared>);
  if (darkOn(s.seed, n, danger)) { s.hour = NIGHTFALL; s.dawn = t; }
}
/** The first leg begins, everybody side by side; the storm in `waits` seconds. */
export function setOff(was: Shared, who: string[], at: { x: number; z: number; heading: number }, to: Spot, t: number, waits = 0): Shared { const s = { ...was, epoch: was.epoch + 1, leg: null, storms: true, tally: {}, saved: [], log: [] }; leave(s, who, at, null, to, LEADS, t, waits); return s; }
/** A free flight: nothing ends it and nothing is counted. It begins at `hour`; the storm, if there is to be one, comes from behind. */
export function rove(was: Shared, who: string[], at: { x: number; z: number; heading: number }, storms: boolean, hour: number, t: number, waits = 0): Shared {
  const s = { ...was, epoch: was.epoch + 1, leg: null, storms, hour, dawn: t + waits, tally: {}, saved: [], log: [] };
  leave(s, who, at, null, [Math.round(at.x + Math.sin(at.heading) * 1e4), Math.round(at.z - Math.cos(at.heading) * 1e4)], FAR, t, waits); s.stage = "roams"; return s;
}

/** The storm at a moment: from where it was when all this was said, on at its pace. */
export function stormOf(s: Shared, t: number): Storm {
  const { x, z, heading, gap: behind, haste: quick, began } = s.leg!, storm: Storm = { x, z, heading }, far = s.come - behind;
  storm.x += Math.sin(heading) * far; storm.z -= Math.cos(heading) * far;
  if ((s.stage === "flies" && s.calm <= 0) || s.stage === "roams" && s.storms) move(storm, Math.max(0, t - Math.max(s.t, began)), quick * s.pace);
  return storm;
}

/** (Only the last ones are kept: all this has to fit into one word.) */
const note = (s: Shared, e: Entry): void => { s.log = [...s.log, e].slice(-12); };
/** Everything the leg has brought goes to those who flew it. */
function settle(s: Shared, facts: ReadonlyMap<string, Facts>, ended: boolean): void {
  const n = s.leg!.n; let sum = 0;
  for (const p of Object.values(s.got)) sum += p;
  if (!ended) for (const who of s.came) {
    const f = facts.get(who), by = f?.of;
    if (f?.doing !== "arrived" || !by || !s.came.includes(by) || s.saved.includes(who)) continue;
    s.saved = [...s.saved, who]; note(s, { what: "rescue", who, by, leg: n }); sum += RESCUE + EACH * n;
  }
  // (The great load is for everybody: nothing of it is divided.)
  const great = s.home && s.leg!.great; if (great) note(s, { what: "load", who: great.kind, leg: n });
  const tally = { ...s.tally }, each = sum / Math.max(1, s.many) + (great ? great.worth : 0);
  for (const who of s.crew) tally[who] = (tally[who] ?? 0) + each;
  if (!ended) for (const who of s.lost) { note(s, { what: "lost", who, leg: n }); for (const k of Object.keys(tally)) tally[k] *= 1 - COSTS; }
  for (const k of Object.keys(tally)) tally[k] = Math.round(tally[k]);
  s.tally = tally;
}

/** Which way it is, as the number of the offer: the most votes; of those with as many, the one that the first to land is for. */
function chosen(s: Shared, facts: ReadonlyMap<string, Facts>): number {
  const vote = (who: string): number => { const f = facts.get(who); return f && f.leg === s.leg!.n && Number.isInteger(f.vote) && f.vote >= 0 && f.vote < s.offers.length ? f.vote : -1; };
  const all = [...facts.keys()].map(vote).filter((v) => v >= 0), many = s.offers.map((_, i) => all.filter((v) => v === i).length), most = Math.max(0, ...many);
  const first = s.came.map(vote).find((v) => v >= 0 && many[v] === most);
  return first ?? Math.max(0, many.indexOf(most));
}

/** Whether it is time to choose the way: nobody is inside of the haven (any more), or more than half of those who fly want to go on, which whoever stands outside says by having chosen. */
function goes(s: Shared, facts: ReadonlyMap<string, Facts>): boolean {
  const all = s.crew.map((who) => facts.get(who)).filter((f) => !!f), wants = all.filter((f) => !f.inside && f.leg === s.leg!.n && f.fixed && f.vote >= 0);
  return !all.some((f) => f.inside) || wants.length * 2 > all.length;
}

/**
 * On to `t` (s). `facts`: what everybody says who is there; whoever is missing has left. `ways`: the havens one can fly on to. Gives back a new
 * state and leaves the old one as it is.
 */
export function advance(was: Shared, facts: ReadonlyMap<string, Facts>, t: number, ways: (at: Spot, heading: number, legs: number, seed: number, last: number) => Offer[], greatOn: (s: Shared, to: Offer) => Great | null = () => null): Shared {
  const dt = Math.min(5, Math.max(0, t - was.t)), s: Shared = { ...was, age: was.age + dt, t: Math.max(was.t, t) }, { leg } = s;
  if (!leg || s.stage !== "flies" && s.stage !== "haven" && s.stage !== "roams") return s;
  if (s.stage === "roams") {
    // Whoever comes along is there. The storm goes on its way; once it has left all of them behind another one rises.
    // (One of them says so with `fixed`: whoever is still at the title has not set out.)
    s.crew = [...s.crew.filter((who) => facts.has(who)), ...[...facts].filter(([who, f]) => f.fixed && !s.crew.includes(who)).map(([who]) => who)]; s.many = s.crew.length;
    if (!s.crew.length) { s.stage = "over"; return s; } // (all are back at the title: they can set out again)
    if (!s.storms) return s;
    s.come += PACE * leg.haste * Math.min(dt, Math.max(0, t - leg.began));
    const ahead = s.crew.map((who) => facts.get(who)!).filter((f) => f.leg === leg.n && f.doing !== "meets").map((f) => f.ahead);
    if (ahead.length && Math.max(...ahead) < -PASSED) s.come -= FAR - Math.min(...ahead);
    return s;
  }
  // (Whoever has not heard of this leg yet is on it all the same.)
  const doing = (who: string): Doing => { const f = facts.get(who); return !f ? "meets" : f.leg === leg.n && f.doing !== "meets" ? f.doing : s.stage === "haven" ? "arrived" : "flies"; };

  if (leg.great && s.load?.[10] === 1) s.home = true;
  if (s.stage === "haven") {
    const here = [...facts.keys()];
    if (!here.length) { s.stage = "over"; return s; }
    // (Whoever goes in again before it is time stops the clock; it begins anew once they are out.)
    if (!goes(s, facts)) s.until = 0; else s.until ||= t + CHOOSES;
    if (s.until && here.every((who) => { const f = facts.get(who)!; return f.leg !== leg.n ? !s.crew.includes(who) : f.fixed && f.vote >= 0 && !f.inside; })) s.until = Math.min(s.until, t + SOON);
    if (s.until && t >= s.until) { const at = leg.to, won = leg.gap + Math.hypot(at[0] - leg.x, at[1] - leg.z) - s.come; const who = [...s.crew.filter((w) => facts.has(w)), ...here.filter((w) => !s.crew.includes(w) && facts.get(w)!.fixed)], pick = chosen(was, facts), to = was.offers[pick]; leave(s, who, { x: at[0], z: at[1] }, at, [to[0], to[1]], gap(leg.n, Math.max(0, won)), t, 0, who.length > 1 ? greatOn(was, to) : null, pick, to[2], to[3]); }
    return s;
  }

  // Who has left: only if they were down has the group lost somebody.
  const left = s.crew.filter((who) => !facts.has(who));
  if (left.length) { s.crew = s.crew.filter((who) => facts.has(who)); s.lost = [...s.lost, ...left.filter((who) => s.downs.includes(who) && !s.lost.includes(who))]; }
  // Who was away and is on this leg still belongs to it, as if nothing had been.
  const back = [...facts].filter(([who, f]) => f.leg === leg.n && f.doing !== "meets" && !s.crew.includes(who)).map(([who]) => who);
  if (back.length) { s.crew = [...s.crew, ...back]; s.lost = s.lost.filter((who) => !back.includes(who) || facts.get(who)!.doing === "lost"); s.many = Math.max(s.many, s.crew.length); }
  s.got = { ...s.got }; for (const who of s.crew) { const f = facts.get(who)!; if (f.leg === leg.n) s.got[who] = Math.max(0, f.points); }
  s.downs = s.crew.filter((who) => doing(who) === "down");
  const news = s.crew.filter((who) => doing(who) === "arrived" && !s.came.includes(who)); if (news.length) s.came = [...s.came, ...news];
  const taken = s.crew.filter((who) => doing(who) === "lost" && !s.lost.includes(who)); if (taken.length) s.lost = [...s.lost, ...taken];
  if (s.came.length && !s.offers.length) s.offers = ways(leg.to, leg.heading, leg.n, s.seed, leg.ask);

  const out = s.crew.filter((who) => doing(who) !== "arrived" && !s.lost.includes(who));
  const low = (who: string): boolean => { const d = doing(who), f = facts.get(who)!; return d === "lands" || d === "down" || d === "rides" && facts.has(f.of) && doing(f.of) === "lands"; };
  s.pace = out.some((who) => burning(facts.get(who)!, t)) || out.length && out.every(low) ? SLOW : out.some((who) => facts.get(who)!.eaten) ? EATEN : 1;
  // Sitting it out: it begins to pass only once the last one who is out there is tied down, and it stands over all of them. Then it is calm, and another one rises, well behind the hindmost.
  if (s.calm > 0) {
    if (t >= s.calm) { const last = Math.min(9999, ...out.map((who) => facts.get(who)!.ahead)); s.calm = 0; s.come -= BEHIND - last; s.leg = { ...leg, haste: leg.haste * FASTER }; }
  } else if (out.length && out.every((who) => { const f = facts.get(who)!; return f.leg === leg.n && f.tied && low(who) && f.ahead < -40; })) { s.raged += dt; if (s.raged >= RAGES + THINS) { s.raged = 0; s.calm = t + CALM; } }
  if (s.calm <= 0) s.come += PACE * leg.haste * was.pace * Math.min(dt, Math.max(0, t - leg.began));
  const storm = stormOf(s, s.t), over = (leg.to[0] - storm.x) * Math.sin(leg.heading) - (leg.to[1] - storm.z) * Math.cos(leg.heading) < 0;
  if (over && s.calm <= 0) s.stood += dt;

  const there = s.crew.some((who) => doing(who) === "arrived"), up = out.some((who) => doing(who) === "flies" || doing(who) === "lands"), late = s.stood >= STANDS;
  if (!there && (!up || late)) { settle(s, facts, true); s.stage = "over"; return s; }
  if (late) s.lost = [...s.lost, ...out];
  if (late || !out.length) { settle(s, facts, false); s.stage = "haven"; s.until = goes(s, facts) ? t + CHOOSES : 0; }
  return s;
}

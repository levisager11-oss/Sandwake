// What the ways of a journey were before there were dangers (1.3.2): two hundred journeys of twelve legs, and whole journeys through the course and through the
// rules of a group on which always the most open way is taken. Written down once, by the code of that day, into ways-before.json; dares.test.ts compares.
import type { Controls } from "../src/core/types";
import { createCourse } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import type { Day } from "../src/run/day";
import type { Choice, Journey, Takes, Way } from "../src/run/journey";
import { gap, haste, newJourney, pays, rough, wayTo } from "../src/run/journey";
import { raidersOn } from "../src/run/raiders";
import { advance, fresh as facts, meet, setOff, type Facts, type Shared, type Spot } from "../src/run/together";
import { greatOn, havenAt, waysFrom } from "../src/convoy";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { height } from "../src/world/dunes";
import { havensNear, type Haven } from "../src/world/havens";

export type Ask = (j: Journey, x: number, z: number, heading: number, takes: Takes) => Way[];
export const SEEDS = 200, LEGS = 12;
const TAKES: Takes[] = ["all", "all", "light", "heavy", "half"];

/** One way in a line: to which haven, how far, how much rock, and what is carried there for how much. */
export const line = (w: Way): string => [w.to.i, w.to.j, w.far.toFixed(2), w.rock.toFixed(5), w.cargo.what, w.cargo.kind, w.cargo.worth, w.cargo.state].join(" ");
/** A short sum of a text. */
export function sum(s: string): string { let h = 5381; for (let i = 0; i < s.length; i++) h = Math.imul(h, 33) ^ s.charCodeAt(i); return (h >>> 0).toString(36); }
/** The most open one of some ways: that is the safe one. */
export const opens = <W extends { rock: number }>(list: readonly W[]): W => list.reduce((a, b) => b.rock < a.rock ? b : a);

/** One leg after the other from haven to haven, whichever way (the next one in turn): what each haven offered. */
export function* walks(ask: Ask, seeds = SEEDS): Generator<{ seed: number; leg: number; at: Haven; heading: number; takes: Takes; j: Journey; list: Way[] }> {
  const all = havensNear(0, 0, 42000), away = [[-77128, 22218], [97254, -476], [20142, -72700], [19659, 54498]];
  for (let seed = 1; seed <= seeds; seed++) {
    const from = seed % 5 ? all[seed * 7 % all.length] : havensNear(away[seed / 5 % 4][0], away[seed / 5 % 4][1], 16000)[seed / 20 % 2 | 0], takes = TAKES[seed % 5], j = newJourney(seed * 7919 % 1000003, from); let heading = seed * 1.3;
    for (let leg = 1; leg <= LEGS; leg++) {
      j.legs = leg; const at = j.at!, list = ask(j, at.x, at.z, heading, takes); yield { seed, leg, at, heading, takes, j, list };
      const to = list[(leg + seed) % list.length].to; heading = Math.atan2(to.x - at.x, -(to.z - at.z)); j.at = to;
    }
  }
}
/** The storm and the raiders of a leg, and what its cargo brings at three leads. */
export const rest = (seed: number, leg: number, w: Way): string => [gap(leg, 300), gap(leg, 1400), haste(leg), rough(leg), raidersOn(seed, leg + 1), raidersOn(seed, leg + 1, false, 3), pays(w.cargo, 120), pays(w.cargo, 900), pays({ ...w.cargo, state: 0.6 }, 2400)].join(" ");

const legUi: LegUi = { frame() {}, result() {}, hide() {} }, still: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** A whole journey through the course: lands on every table by magic, takes the first improvement and the way `take` picks. What each leg was, in a line. */
export function flown(kind: Craft, seed: number, take: (list: Way[], leg: number) => Way, legs = 10, day: Day | null = null): string[] {
  const start = havensNear(0, 0, 30000)[seed % 9], out: string[] = [], spec = SPECS[kind], a = day ? day.heading : seed * 1.1; let picks: ((k: number) => void) | null = null, ways: Way[] | null = null, open = false;
  const at = day ?? { x: start.x + 900 * Math.sin(a), z: start.z + 900 }, f: Flight = createFlight(spec, { x: at.x, z: at.z, y: height(at.x, at.z) + (day ? 45 : 160), heading: a, speed: 40 }), havenUi: HavenUi = {
    get open() { return open; }, steer() {}, hide() { open = false; },
    gains(_p: string, list: Choice[], pick: (c: Choice) => void) { open = true; ways = null; picks = (k) => { open = false; pick(list[k]); }; },
    ways(_x, _z, _s, list, pick) { open = true; ways = list; picks = (k) => { open = false; pick(list[k]); }; },
  };
  const settings = fresh(), luck = Math.random, later = globalThis.setTimeout, due: (() => void)[] = [];
  Math.random = () => (seed * 0.137 + 0.21) % 1; (globalThis as { setTimeout: unknown }).setTimeout = (fn: () => void) => { due.push(fn); return 0; };
  try {
    const course = createCourse({ flight: () => f, craft: () => spec, onEarned() {}, settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => ({ best: 0, name: "" }) });
    course.begin(day);
    for (let leg = 1; leg <= legs; leg++) {
      const { run } = course, w = course.way!, g = run.goal, before = run.score.points;
      out.push([leg, line({ ...w, cargo: { ...w.cargo } }), run.ahead.toFixed(3), JSON.stringify(run.rules), course.raid?.raiders.map((r) => r.f.x.toFixed(1) + "/" + r.f.z.toFixed(1)).join("+") ?? "-", course.load, f.spec.power.toFixed(3), f.spec.stall.toFixed(3)].join(" | "));
      // A little of the flight, then on the table.
      for (let i = 0; i < 240; i++) { course.step({ ...still, beat: 1, y: 0.2 }, 1 / 120); f.events.length = 0; }
      if (leg % 3 === 0) run.harm = 0;
      Object.assign(f, { x: g.x, z: g.z, y: g.top + spec.stand + 0.4, vx: 0, vy: 0, vz: 0, power: 0, roll: 0, rollRate: 0, pitch: 0, pitchRate: 0, crashed: false, onSand: false });
      // (The storm is held where it stands as far away as the pilot was quick.)
      const s = run.storm, far = 200 + (seed * 97 + leg * 311) % 1700; s.x = g.x - Math.sin(s.heading) * far; s.z = g.z + Math.cos(s.heading) * far;
      for (let i = 0; i < 900 && !run.end; i++) { course.step(still, 1 / 120); f.events.length = 0; }
      out.push([run.end, (run.score.points - before).toFixed(2), run.hull.toFixed(4)].join(" | "));
      if (run.end !== "landed") break;
      for (const fn of due.splice(0)) fn();
      for (let i = 0; i < 60; i++) course.wait(still, 1 / 60, 0.08);
      course.wait({ ...still, beat: 1 }, 1 / 60, 0.08); picks!(0); const list = ways as Way[] | null; if (!list) break;
      picks!(list.indexOf(take(list, leg)));
    }
    if (!day) out.push("record " + settings.record);
  } finally { Math.random = luck; globalThis.setTimeout = later; }
  return out;
}

/** A journey of friends in the rules alone: all land one after the other, `vote` says which of the offers they are for. What each leg was, and what the haven offered after it. */
export function shared(seed: number, vote: (s: Shared) => number, legs = 7): string[] {
  const start = havensNear(0, 0, 30000)[seed % 9], out: string[] = [], who = seed % 2 ? ["a", "b"] : ["a", "b", "c", "d"], to = havensNear(start.x, start.z, 14000).find((h) => h !== start)!;
  let t = 5, s = setOff({ ...meet(seed * 31, 9), seed: seed * 31 }, who, { x: start.x, z: start.z, heading: 0 }, [to.x, to.z], t, 0);
  const all = (f: Partial<Facts>): Map<string, Facts> => new Map(who.map((id) => [id, { ...facts(), leg: s.leg!.n, points: 100, ahead: 700, ...f }]));
  const on = (f: Partial<Facts>, seconds: number): void => { const { n } = s.leg!; for (let k = 0; k < seconds * 4 && s.leg!.n === n; k++) s = advance(s, all(f), t += 0.25, waysFrom, greatOn); };
  for (let leg = 1; leg <= legs; leg++) {
    const l = s.leg!, far = Math.hypot(l.to[0] - l.x, l.to[1] - l.z);
    out.push([l.n, l.to.slice(0, 2).join("/"), l.gap.toFixed(3), l.haste.toFixed(4), l.heading.toFixed(5)].join(" "));
    on({ doing: "flies" }, Math.round(far / 34 * (0.86 + 0.02 * ((seed * leg) % 7)))); on({ doing: "arrived" }, 2);
    if (s.stage !== "haven") { out.push(s.stage); break; }
    out.push(s.offers.map((o) => o.slice(0, 2).join("/") + (greatOn(s, o as Spot) ? "*" + greatOn(s, o as Spot)!.kind + greatOn(s, o as Spot)!.worth : "")).join(" "));
    on({ doing: "arrived", fixed: true, vote: vote(s) }, 4);
  }
  return out;
}
/** The most open of the offers of a group. */
export const opensOf = (s: Shared): number => { const from = havenAt(s.leg!.to)!, list = s.offers.map((o) => wayTo(havenAt(o as Spot)!, from.x, from.z)); return list.indexOf(opens(list)); };

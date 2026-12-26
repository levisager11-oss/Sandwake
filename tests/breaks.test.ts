// Whole journeys together, without a picture: each has a game of its own, and only the net between them.
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createConvoy, greatOn, havenAt, waysFrom, type Convoy } from "../src/convoy";
import { createCourse, type Course } from "../src/course";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { guide } from "../src/flight/guide";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { createCrew, type Crew } from "../src/net/crew";
import type { Line } from "../src/net/line";
import { keepBeside } from "../src/practice";
import type { Run } from "../src/run/run";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { windAt } from "../src/world/air";
import { placeAt } from "../src/world/day";
import { height } from "../src/world/dunes";
import { ladderOf } from "../src/world/ladders";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { lead } from "../src/world/storm";
import { SLOW } from "../src/run/together";
import { createLossy } from "./lossy";

/** Flies to the table and down to it on a slope. */
function pilot(): (f: Flight, r: Run, course: Course) => Controls {
  const at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let resting = false;
  return (f, r, course) => {
    const dx = r.goal.x - f.x, dz = r.goal.z - f.z, far = Math.hypot(dx, dz), to = Math.atan2(dx, -dz), off = to - f.heading;
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    if (far > 900 && !f.onSand) { autopilot(f, course.world, c, nearestStone, to); if (resting) c.beat = 0; return c; }
    const ahead = nearestStone(f.x + Math.sin(f.heading) * 60, f.y, f.z - Math.cos(f.heading) * 60, at).d < 14 && far > 60, over = f.y - r.goal.top, want = far > 700 ? 45 : Math.max(0, far - 45) * 0.1 + (ahead ? 22 : 0), low = over < want;
    c.x = Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(off), Math.cos(off)))); c.y = low ? 0.28 : f.onSand ? 0 : -0.12 - 0.4 * Math.min(1, Math.max(0, (over - want - 12) / 90)); c.beat = !resting && low ? 1 : 0; c.fold = 0;
    return c;
  };
}
const legUi: LegUi = { frame() {}, result() {}, hide() {} }, havenUi: HavenUi = { open: false, gains() {}, ways() {}, steer() {}, hide() {} }, WORLD = { ground: height, wind: windAt };

interface Game { caught: number; stand(at: { x: number; z: number } | null): void; hands: Controls; me: string; f: Flight; course: Course; crew: Crew; convoy: Convoy; open: boolean; settings: ReturnType<typeof fresh>; said: string[] }
function games(many: number, net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: number; to: number; what: unknown }>(net), start = placeAt(9.4), hear: ((from: string, w: unknown) => void)[] = [], gone: ((who: string) => void)[] = []; let now = 0; const all: Game[] = []; const N = { cut: (_a: number, _b: number): boolean => false };
  const clock = (i: number): number => now + i * 5e6;
  const add = (): Game => {
    const i = all.length, spec = SPECS[CRAFTS[i]], g = { me: "p" + i, open: true, settings: fresh(), said: [] } as unknown as Game;
    g.f = createFlight(spec, { x: start.x + 200 * i, y: height(start.x + 200 * i, start.z) + 60, z: start.z, heading: 1, speed: 40 });
    const line: Line = { me: g.me, say(what) { if (g.open) all.forEach((_, k) => { if (k !== i && all[k].open && !N.cut(i, k)) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { hear[i] = fn; }, gone(fn) { gone[i] = fn; }, close() { g.open = false; all.forEach((_, k) => { if (k !== i) gone[k](g.me); }); } };
    g.course = createCourse({ flight: () => g.f, craft: () => spec, settings: g.settings, legUi, havenUi, onEarned: (c) => { g.said.push("earned " + c); }, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => { g.said.push("alone"); return { best: 0, name: "" }; } });
    g.crew = createCrew(line, { world: WORLD, clock: () => clock(i), ways: waysFrom, greatOn, load: () => all[i]?.convoy?.haul.told() ?? null, heard: (l, ago) => all[i]?.convoy?.haul.hear(l, ago), seed: 40 + i, hour: 9.4, name: g.me, flight: () => ({ kind: CRAFTS[i], sail: null, f: g.f, hands: all[i].hands }) }) as Crew;
    g.hands = { x: 0, y: 0, beat: 0, fold: 0 };
    /** On foot somewhere: there one's aircraft stands for the time being. */
    g.stand = (at) => { g.caught = 0; if (at) { g.f = createFlight(spec, { x: at.x, z: at.z, y: height(at.x, at.z) + spec.stand, heading: 0, speed: 0 }); g.f.onSand = true; g.f.rest = 1; } };
    g.convoy = createConvoy({ crew: g.crew, course: g.course, flight: () => g.f, fell: (at) => { g.said.push("fell"); g.stand(at); }, put({ x, z, up, heading, stands }, there) { g.f = createFlight(spec, { x, z, y: (stands ? stands.table.top : height(x, z) + up) + spec.stand, heading, speed: stands ? 0 : 40 }); if (stands) { g.f.onSand = true; g.f.rest = 1; } there(); } });
    all.push(g); return g;
  };
  const fly = Array.from({ length: 4 }, pilot), calm = { ground: height, wind: (_x: number, _y: number, _z: number, _t: number, out: { x: number; y: number; z: number }) => { out.x = out.y = out.z = 0; return out; } };
  type All = Game[];
  const it0 = { N, gone, hear,  /** Those who do not want to wait beside their wreck. */ hasty: true, all: all as All, start, get now() { return now; }, clock, /** What somebody does instead of flying to the haven. */ instead: new Map<number, (g: Game) => Controls | null>(), choose: (g: Game, i: number): void => { if (!g.convoy.fixed) g.convoy.improve(g.convoy.offers[0]); g.convoy.vote((i + g.crew.shared.leg!.n) % 2); },
    run(seconds: number, until: () => boolean = () => false) { for (let k = 0; k < seconds * 60 && !until(); k++) {
      now += 1000 / 60;
      for (const p of post.due(now)) if (all[p.to].open) hear[p.to]("p" + p.from, p.what);
      (all as All).forEach((g, i) => {
        if (!g.open) return;
        const t = clock(i); g.crew.step(t); g.convoy.frame(t);
        for (let s = 0; s < 2; s++) {
          const { course } = g; if (g.convoy.on) g.convoy.step(t, 1 / 120); const own = it0.instead.get(i)?.(g);
          if (g.convoy.doing === "down" && !course.run.end) { g.caught = course.stand({ x: g.f.x, y: g.f.y, z: g.f.z }, g.caught, false, 1 / 120); continue; }
          if (g.convoy.carrier) { const p = g.crew.people.get(g.convoy.carrier)?.friend?.f; if (p) Object.assign(g.f, { x: p.x, y: p.y, z: p.z, onSand: p.onSand }); continue; }
          // (The game takes a moment to show a crash; then one is on foot.)
          if (g.convoy.on && course.run.end && course.run.end !== "landed" && g.convoy.doing === "flies") { g.stand(g.convoy.fall()); continue; }
          if (g.convoy.on && !course.run.end && course.moored) { course.stand(g.f, 0, true, 1 / 120); continue; }
          if (g.convoy.on && !course.run.end) { Object.assign(g.hands, own ?? fly[i](g.f, course.run, course)); course.step(g.hands, 1 / 120); }
          else { Object.assign(g.hands, { x: 0, y: 0, beat: 0, fold: 0 }); if (course.run.end) step(g.f, g.hands, { ground: course.world.ground, wind: calm.wind }, 1 / 120); else step(g.f, autopilot(g.f, WORLD, g.hands, nearestStone), WORLD, 1 / 120); }
          g.f.events.length = 0;
        }
        if (it0.hasty && g.convoy.doing === "down") g.convoy.giveIn();
        if (g.convoy.on && g.convoy.doing === "arrived" && g.convoy.offers.length && g.crew.shared.offers.length) it0.choose(g, i);
      });
    } } };
  for (let i = 0; i < many; i++) { add(); it0.run(0.6); }
  return Object.assign(it0, { add });
}
/** What all of them have to agree on. */
const same = (g: ReturnType<typeof games>): void => {
  const [a] = g.all.filter((q) => q.open);
  for (const b of g.all) if (b.open) { expect(b.crew.shared.leg?.n).toBe(a.crew.shared.leg?.n); expect(b.course.run.goal).toBe(a.course.run.goal); expect(b.crew.shared.tally).toEqual(a.crew.shared.tally); expect(b.course.world.wind).toBeTypeOf("function"); }
};


/** Never the way with the great load: the simple pilot cannot carry it. */
const plain = (g: ReturnType<typeof games>): void => { g.choose = (q) => { if (!q.convoy.fixed) q.convoy.improve(q.convoy.offers[0]); q.convoy.vote(Math.max(0, q.crew.shared.offers.findIndex((at) => !greatOn(q.crew.shared, at)))); }; };
const put = (a: Game, x: number, z: number): void => { const { spec } = a.f; a.f = createFlight(spec, { x, z, y: height(x, z) + spec.stand, heading: 0, speed: 0 }); a.f.onSand = true; a.f.rest = 1; };
const circle = (q: Game): Controls | null => q.f.above > 200 ? { x: 0.5, y: 0, beat: 0, fold: 0 } : { x: 0.6, y: 0.2, beat: 1, fold: 0 }, still = (): Controls => ({ x: 0, y: 0, beat: 0, fold: 0 });
/** The line of one of them is cut, and the server tells the others so. */
const cut = (g: ReturnType<typeof games>, i: number): void => { g.N.cut = (a, b) => a === i || b === i; g.run(0.2); g.all.forEach((_, k) => { if (k !== i) g.gone[k]("p" + i); }); }, mend = (g: ReturnType<typeof games>): void => { g.N.cut = () => false; };
const begin = (g: ReturnType<typeof games>, secs: number): void => { plain(g); g.run(2); g.all[0].convoy.begin({ ...g.start, heading: 1 }); g.run(secs); };
const crash = (g: ReturnType<typeof games>, i: number): void => { g.hasty = false; g.instead.set(i, () => ({ x: 0.2, y: -1, beat: 0, fold: 1 })); g.run(60, () => g.all[i].convoy.doing === "down"); g.instead.delete(i); g.run(1); };
/** p0 fetches p1. */
const fetch1 = (g: ReturnType<typeof games>): void => { const [a, b] = g.all; g.instead.set(0, still); put(a, b.f.x + 5, b.f.z); g.run(1); b.convoy.ride("p0"); g.run(1); };

describe("breaks in the line, as over the server", () => {
  it("1 half a second without a line costs nobody anything", () => {
    const g = games(2), [a] = g.all; begin(g, 12); crash(g, 1); cut(g, 1); g.run(0.4); mend(g); g.run(1); expect(a.crew.shared.lost).toEqual([]); expect(a.crew.shared.crew).toContain("p1");
  }, 60000);
  it("1b nor does it end the journey while the pilot carries somebody", () => {
    const g = games(2), [, b] = g.all; begin(g, 12); crash(g, 1); fetch1(g); g.instead.delete(0); g.run(15); cut(g, 0); g.run(0.4); mend(g); g.run(1); expect(b.crew.shared.stage).toBe("flies");
  }, 60000);
  it("2 whoever was cut off does not take the others back to the leg before", () => {
    const g = games(3), [a, , c] = g.all; begin(g, 20); g.instead.set(1, circle); g.run(420, () => a.convoy.doing === "arrived"); cut(g, 1); g.run(90, () => a.crew.shared.leg!.n === 2 && c.course.run.leg === 2); g.run(5); const { x, z } = a.f; mend(g); g.run(1.5);
    expect(a.crew.shared.leg!.n).toBe(2); expect(Math.hypot(a.f.x - x, a.f.z - z)).toBeLessThan(400);
  }, 120000);
  for (const secs of [40, 110]) it("2b nor does a phone put away for " + secs + " s whose line needs two seconds more", () => {
    const g = games(3), [a, b, c] = g.all; begin(g, 100); a.open = false; g.run(0.3); g.gone[1]("p0"); g.gone[2]("p0"); g.run(secs); const { n } = b.crew.shared.leg!; a.open = true; g.N.cut = (x, y) => x === 0 || y === 0; g.run(2); mend(g); g.run(2); for (const q of [b, c]) { expect(q.crew.shared.leg!.n).toBe(n); expect(q.crew.shared.crew).toContain(q.me); }
  }, 120000);
  it("3 a pilot who was there all the time keeps the stick when the one behind has had no line for 3 s", () => {
    const g = games(2), [a, b] = g.all; begin(g, 12); crash(g, 1); fetch1(g); g.instead.delete(0); g.run(15); g.N.cut = () => true;
    for (let k = 0; k < 180; k++) { g.run(1 / 60); const p = b.convoy.carrier ? b.crew.people.get(b.convoy.carrier)?.friend : undefined; if (p && p.silent > 2) { b.f = { ...p.f, spec: b.f.spec, events: [] }; b.convoy.grasp(); } } mend(g); g.run(1.5); expect(a.convoy.doing).toBe("flies");
  }, 60000);
  it("4 whoever is back after three minutes is on the next leg", () => {
    const g = games(3), [a, b] = g.all; begin(g, 30); b.open = false; g.run(0.3); g.gone[0]("p1"); g.gone[2]("p1"); g.run(180); b.open = true; g.run(420, () => a.crew.shared.leg!.n === 3); g.run(5); expect(b.convoy.on).toBe(true);
  }, 120000);
  it("5 the storm passes over a tied aircraft with somebody on its second seat", () => {
    const g = games(2), [a, b] = g.all; begin(g, 12); crash(g, 1); fetch1(g); a.course.leave(); for (let k = 0; k < 4; k++) a.course.tie(k); g.run(1); expect(b.crew.people.get("p0")!.facts.tied).toBe(true); expect(a.crew.people.get("p1")!.facts.tied).toBe(true);
  }, 60000);
  it("6 an aircraft that stands on the sand stays there when its pilot is not heard for 3 s", () => {
    const g = games(2), [a, b] = g.all; begin(g, 12); crash(g, 1); g.instead.set(0, still); put(a, b.f.x + 5, b.f.z); g.run(1); expect(b.convoy.seat(b.f)).toBe("p0"); a.open = false; g.run(3); expect(b.convoy.seat(b.f)).toBe("p0");
  }, 60000);
  it("7 whoever comes late brings nothing along from a journey of their own", () => {
    const g = games(2), [a] = g.all; begin(g, 20); const c = g.add(); c.course.begin(); for (let k = 0; k < 4; k++) c.course.improve(c.course.offers()[0]); c.course.spares = 3; c.convoy.joins = true; g.run(420, () => a.crew.shared.leg!.n === 2 && c.convoy.on); g.run(1);
    const { rules } = c.course.run; expect([rules.tough, rules.dare, rules.surf, c.course.spares]).toEqual([1, 1, 1, 1]);
  }, 120000);
});

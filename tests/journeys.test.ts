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
import { hasten } from "../src/run/dares";
import { darkOn, haste, NIGHTFALL } from "../src/run/journey";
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
  const post = createLossy<{ from: number; to: number; what: unknown }>(net), start = placeAt(9.4), hear: ((from: string, w: unknown) => void)[] = [], gone: ((who: string) => void)[] = []; let now = 0; const all: Game[] = [];
  const clock = (i: number): number => now + i * 5e6;
  const add = (): Game => {
    const i = all.length, spec = SPECS[CRAFTS[i]], g = { me: "p" + i, open: true, settings: fresh(), said: [] } as unknown as Game;
    g.f = createFlight(spec, { x: start.x + 200 * i, y: height(start.x + 200 * i, start.z) + 60, z: start.z, heading: 1, speed: 40 });
    const line: Line = { me: g.me, say(what) { if (g.open) all.forEach((_, k) => { if (k !== i && all[k].open) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { hear[i] = fn; }, gone(fn) { gone[i] = fn; }, close() { g.open = false; all.forEach((_, k) => { if (k !== i) gone[k](g.me); }); } };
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
  const it0 = { /** Those who do not want to wait beside their wreck. */ hasty: true, all: all as All, start, get now() { return now; }, clock, /** What somebody does instead of flying to the haven. */ instead: new Map<number, (g: Game) => Controls | null>(), choose: (g: Game, i: number): void => { if (!g.convoy.fixed) g.convoy.improve(g.convoy.offers[0]); g.convoy.vote((i + g.crew.shared.leg!.n) % 2); },
    run(seconds: number, until: () => boolean = () => false) { for (let k = 0; k < seconds * 60 && !until(); k++) {
      now += 1000 / 60;
      for (const p of post.due(now)) if (all[p.to].open) hear[p.to]("p" + p.from, p.what);
      (all as All).forEach((g, i) => {
        if (!g.open) return;
        const t = clock(i); g.crew.step(t); g.convoy.frame(t);
        for (let s = 0; s < 2; s++) {
          const { course } = g; if (g.convoy.on || g.convoy.joins) g.convoy.step(t, 1 / 120); const own = it0.instead.get(i)?.(g);
          if (g.convoy.doing === "down" && !course.run.end) { g.caught = course.stand({ x: g.f.x, y: g.f.y, z: g.f.z }, g.caught, false, 1 / 120); continue; }
          if (g.convoy.carrier) { const p = g.crew.people.get(g.convoy.carrier)?.friend?.f; if (p) Object.assign(g.f, { x: p.x, y: p.y, z: p.z, onSand: p.onSand }); continue; }
          // (The game takes a moment to show a crash; then one is on foot.)
          if (g.convoy.on && course.run.end && course.run.end !== "landed" && g.convoy.doing === "flies") { g.stand(g.convoy.fall()); continue; }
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

describe("whole journeys together", () => {
  it("two fly three legs: the same havens, the same storm, the same points", () => {
    const g = games(2, { delay: 90, jitter: 40, loss: 0.05 }), [a, b] = g.all; g.run(2);
    // (Three legs in a row: on the safe way, for that is what practice pilots survive.)
    g.choose = (q) => { if (!q.convoy.fixed) q.convoy.improve(q.convoy.offers[0]); q.convoy.vote(0); };
    expect(b.convoy.begin({ ...g.start, heading: 1 })).toBe(false); expect(a.convoy.begin({ ...g.start, heading: 1 })).toBe(true);
    let far = 0, legs = 0;
    for (let k = 0; k < 900 && a.crew.shared.stage !== "over" && (a.crew.shared.leg?.n ?? 0) < 4; k++) {
      g.run(1); if (k < 3) continue;
      if (a.course.run.leg === b.course.run.leg && a.crew.shared.stage === "flies" && !a.course.run.end && !b.course.run.end) { const at = a.course.run.goal; far = Math.max(far, Math.abs(lead(a.course.run.storm, at.x, at.z) - lead(b.course.run.storm, at.x, at.z))); }
      legs = Math.max(legs, a.crew.shared.leg?.n ?? 0);
    }
    expect(legs).toBe(4); expect(far).toBeLessThan(6); g.run(1); same(g); expect(a.crew.shared.tally.p0).toBeGreaterThan(500); expect(a.crew.shared.tally.p0).toBe(a.crew.shared.tally.p1);
    // Their own landings count for each (whoever was lost on a leg has one less), and nothing of it has gone to the lists of those who fly alone.
    for (const q of [a, b]) { expect(q.settings.deeds.farthest).toBe(3 - q.crew.shared.log.filter((e) => e.what === "lost" && e.who === q.me).length); expect(q.said).not.toContain("alone"); expect(q.settings.record).toBe(0); expect(Math.abs(q.f.t - q.crew.time(g.clock(g.all.indexOf(q))))).toBeLessThan(0.2); }
  }, 120000);

  it("four set out, one crashes, the keeper leaves: the others arrive, and all who are there fly on", () => {
    const g = games(4, { delay: 120, jitter: 60, loss: 0.08 }), [a, b, c, d] = g.all; g.run(2); expect(a.convoy.begin({ ...g.start, heading: 1 })).toBe(true);
    g.instead.set(3, () => ({ x: 0.4, y: -1, beat: 0, fold: 1 })); g.run(4);
    // Side by side, with room between them.
    for (const q of g.all) for (const o of g.all) if (q !== o && q !== d && o !== d) expect(Math.hypot(q.f.x - o.f.x, q.f.z - o.f.z)).toBeGreaterThan(18);
    g.run(60, () => d.convoy.doing === "lost"); expect(d.convoy.doing).toBe("lost"); g.instead.delete(3); g.run(10); for (const q of g.all) expect(q.crew.shared.lost).toEqual(["p3"]);
    a.crew.close(); g.run(4); for (const q of [b, c, d]) { expect(q.crew.keeper).toBe("p1"); expect(q.crew.shared.leg!.n).toBe(1); expect(q.crew.shared.crew).toEqual(["p1", "p2", "p3"]); }
    g.run(420, () => b.crew.shared.leg!.n === 2); g.run(1.5); for (const q of [b, c, d]) expect(q.crew.shared.leg!.n).toBe(2); same(g);
    // The one who was lost has an aircraft again, whole, on the table with the others, and nobody stands in anybody.
    expect(d.course.run.hull).toBe(1); expect(d.f.crashed).toBe(false);
    for (const q of [b, c, d]) for (const o of [b, c, d]) if (q !== o) expect(Math.hypot(q.f.x - o.f.x, q.f.y - o.f.y, q.f.z - o.f.z), q.me + " " + o.me).toBeGreaterThan(5);
    expect(d.settings.deeds.farthest).toBe(0); expect(b.crew.shared.tally.p3).toBeGreaterThan(0);
  }, 120000);

  it("all down: it is over for all, and nobody has lost anything by it", () => {
    const g = games(3), [a, b, c] = g.all; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(20); for (let i = 0; i < 3; i++) g.instead.set(i, () => ({ x: 0.2, y: -1, beat: 0, fold: 1 }));
    g.run(60, () => g.all.every((q) => q.crew.shared.stage === "over")); for (const q of [a, b, c]) { expect(q.crew.shared.stage).toBe("over"); expect(q.crew.shared.log).toEqual([]); } g.run(1); same(g);
  }, 60000);

  it("four take a crazy way: the same storm, never nearer than today, the same raiders, mission, clock and night in all four games; each their own strong part", () => {
    const g = games(4, { delay: 110, jitter: 60, loss: 0.07 }), [a] = g.all; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); let pick = -1;
    g.choose = (q) => { if (!q.convoy.fixed) q.convoy.improve(q.convoy.offers[0]); pick = q.crew.shared.offers.findIndex((o) => o[2] === 2); q.convoy.vote(pick); };
    g.run(420, () => a.crew.shared.leg!.n === 2); g.run(3); const leg = a.crew.shared.leg!; expect(leg).toMatchObject({ n: 2, danger: 2, pick }); expect(leg.gap).toBeGreaterThanOrEqual(750); expect(leg.haste).toBeCloseTo(haste(1) * hasten(2, "friends"), 6);
    const dark = darkOn(a.crew.shared.seed, 2, 2); if (dark) { expect(a.crew.shared.hour).toBe(NIGHTFALL); expect(a.crew.shared.dawn).toBeGreaterThan(100); }
    g.run(40); expect(g.all.map((q) => q.course.way!.task)).toEqual(g.all.map(() => a.course.way!.task)); expect(a.course.way!.task.type).not.toBe("carry"); expect(a.course.way!.task.type).not.toBe("rope");
    for (const q of g.all) {
      expect(q.course.way!.danger).toBe(2); expect(!!q.course.way!.dark).toBe(dark); expect(q.course.run.rules.haste).toBeCloseTo(leg.haste, 6); expect(q.course.raid!.raiders.length).toBe(1); expect(Math.abs(q.course.freight!.since - a.course.freight!.since)).toBeLessThan(0.2);
      const at = q.course.run.goal, s = lead(q.course.run.storm, at.x, at.z), t = lead(a.course.run.storm, at.x, at.z); expect(Math.abs(s - t)).toBeLessThan(8);
    }
    // (Whoever comes down on the table by themselves gets something for it, and that is theirs.)
    g.all.forEach((q, i) => g.instead.set(i, () => { const r = q.course.run; Object.assign(q.f, { x: r.goal.x + 9 * i - 13, z: r.goal.z, y: r.goal.top + q.f.spec.stand + 0.2, vx: 0, vy: 0, vz: 0, roll: 0, pitch: 0 }); return { x: 0, y: 0, beat: 0, fold: 0 }; })); g.run(4);
    for (const q of g.all) { expect(q.convoy.doing).toBe("arrived"); expect(q.course.won).toBe(a.course.won); expect(q.course.won).not.toBe(null); expect(q.course.earned).toBeGreaterThan(500); }
  }, 120000);

  it("whoever stands in the haven can fly out again, and lands again for the same points", () => {
    const g = games(2), [a, b] = g.all; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.instead.set(1, (q) => q.f.above > 200 ? null : { x: 0.6, y: 0.2, beat: 1, fold: 0 });
    g.run(400, () => a.convoy.doing === "arrived" || a.convoy.doing === "lost"); expect(a.convoy.doing).toBe("arrived"); const { earned } = a.course; expect(a.convoy.offers.length).toBe(3);
    a.course.resume(); g.instead.set(0, (q) => q.f.above < 60 ? { x: 0, y: 0.5, beat: 1, fold: 0 } : null); g.run(12); expect(a.convoy.doing).toBe("flies"); expect(a.course.earned).toBeLessThan(earned + 200); g.instead.delete(0);
    g.run(200, () => a.convoy.doing === "arrived" || a.convoy.doing === "lost"); expect(a.convoy.doing).toBe("arrived"); expect(Math.abs(a.course.earned - earned)).toBeLessThan(600); expect(a.settings.deeds).toMatchObject({ farthest: 1, loads: 1 }); expect(b.convoy.doing).not.toBe("meets");
  }, 120000);

  const AFOOT = (g: ReturnType<typeof games>, i: number): void => { g.instead.set(i, () => ({ x: 0.2, y: -1, beat: 0, fold: 1 })); g.run(60, () => g.all[i].convoy.doing === "down"); expect(g.all[i].convoy.doing).toBe("down"); g.instead.delete(i); };
  /** Comes down beside somebody, as a good pilot would. */
  const beside = (a: Game, b: Game, off = 5): void => { const { spec } = a.f; a.f = createFlight(spec, { x: b.f.x + off, z: b.f.z, y: height(b.f.x + off, b.f.z) + spec.stand, heading: 0, speed: 0 }); a.f.onSand = true; a.f.rest = 1; };

  it("a rescue: down, a flare that holds the storm back, a second seat, the haven, points, an aircraft again", () => {
    const g = games(2, { delay: 100, jitter: 40, loss: 0.05 }), [a, b] = g.all; g.hasty = false; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(12); AFOOT(g, 1);
    const from = { x: b.f.x, z: b.f.z }, points = b.course.earned; g.run(1); expect(a.crew.shared.pace).toBe(1); expect(b.convoy.flare).toBe(90); b.convoy.light(); g.run(1); for (const q of g.all) expect(q.crew.shared.pace).toBe(SLOW); expect(b.convoy.flare).toBeLessThan(89.9);
    expect(b.convoy.seat(b.f)).toBe(null); g.instead.set(0, () => ({ x: 0, y: 0, beat: 0, fold: 0 })); beside(a, b); g.run(1.5, () => b.convoy.seat(b.f) !== null); expect(b.convoy.seat(b.f)).toBe("p0"); b.convoy.ride("p0"); g.run(1); expect(a.convoy.passenger).toBe("p1"); expect(b.convoy.doing).toBe("rides"); expect(a.crew.shared.pace).toBe(SLOW); g.instead.delete(0);
    g.run(6); expect(a.convoy.doing).toBe("flies"); expect(a.crew.shared.pace).toBe(SLOW); g.run(7); expect(a.crew.shared.pace).toBe(1); expect(Math.hypot(b.f.x - a.f.x, b.f.z - a.f.z)).toBeLessThan(6); expect(Math.hypot(b.f.x - from.x, b.f.z - from.z)).toBeGreaterThan(20);
    g.run(420, () => a.crew.shared.stage !== "flies"); expect(a.crew.shared.stage).toBe("haven"); g.run(0.6); same(g); expect(a.crew.shared.log).toEqual([{ what: "rescue", who: "p1", by: "p0", leg: 1 }]); expect(a.crew.shared.tally.p0).toBeGreaterThan((a.course.earned + points + 600) / 2 - 5);
    // The one who was fetched has not earned anything of their own, and stands there whole.
    expect(b.settings.deeds.farthest).toBe(0); expect(a.settings.deeds.farthest).toBe(1); expect(b.course.run.end).toBe("landed"); g.run(40, () => b.course.run.leg === 2); g.run(3); expect(b.course.run.hull).toBe(1); expect(b.course.run.leg).toBe(2); expect(["lands", "flies"]).toContain(b.convoy.doing);
  }, 120000);

  it("two for one seat: one has it, the other stays; and whoever carries somebody and falls leaves both on foot", () => {
    const g = games(3), [a, b, c] = g.all; g.hasty = false; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(8); AFOOT(g, 1); AFOOT(g, 2); c.stand({ x: b.f.x + 3, z: b.f.z }); beside(a, b); g.run(1);
    b.convoy.ride("p0"); c.convoy.ride("p0"); g.run(1.5); const [seat, other] = b.crew.people.get("p1")!.seat < b.crew.people.get("p2")!.seat ? [b, c] : [c, b]; expect(seat.convoy.doing).toBe("rides"); expect(other.convoy.doing).toBe("down"); expect(other.said).toContain("fell"); expect(a.convoy.passenger).toBe(seat.me);
    g.instead.set(0, (q) => q.f.above < 60 && !(q as Game & { up?: boolean }).f.crashed && g.now < 4e4 ? { x: 0, y: 0.5, beat: 1, fold: 0 } : { x: 0, y: -1, beat: 0, fold: 1 }); g.run(80, () => a.convoy.doing === "down"); expect(a.convoy.doing).toBe("down"); g.run(1); expect(seat.convoy.doing === "down" || seat.crew.shared.stage === "over").toBe(true); expect(a.convoy.flare).toBe(90);
    g.run(1); for (const q of g.all) { expect(q.crew.shared.stage).toBe("over"); expect(q.crew.shared.log).toEqual([]); }
  }, 120000);

  it("the pilot leaves: whoever sat behind is on foot; and one can run to a haven that is near", () => {
    const g = games(3), [a, b, c] = g.all; g.hasty = false; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(8); AFOOT(g, 2); beside(a, c); g.run(1); c.convoy.ride("p0"); g.run(5); expect(c.convoy.doing).toBe("rides"); a.crew.close(); g.run(1.5); expect(c.convoy.doing).toBe("down"); expect(b.crew.shared.lost).toEqual([]); expect(b.crew.keeper).toBe("p1");
    // (Set down beside the rock of the haven.)
    const { goal } = c.course.run, { x, z } = ladderOf(havenAt(c.crew.shared.leg!.to)!)!; expect(c.convoy.below(c.f)).toBe(false); c.stand({ x: goal.x + goal.r + 9, z: goal.z }); expect(c.convoy.below(c.f)).toBe(false); c.stand({ x: x + 2, z }); expect(c.convoy.below(c.f)).toBe(true); c.convoy.climb(); g.run(0.5); expect(c.convoy.doing).toBe("arrived"); expect(c.f.y).toBeGreaterThan(goal.top); expect(b.crew.shared.crew).toContain("p2");
    g.run(420, () => b.crew.shared.stage === "haven"); expect(b.crew.shared.log).toEqual([]); expect(c.settings.deeds.farthest).toBe(0);
  }, 120000);

  it("a pilot's phone rings: whoever sits behind takes the stick, and has it still when the pilot is back; both arrive, and the rescue is the pilot's", () => {
    const g = games(3, { delay: 100, jitter: 40, loss: 0.05 }), [a, b, c] = g.all; g.hasty = false; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(10); AFOOT(g, 1); beside(a, b); g.run(1); b.convoy.ride("p0"); g.run(7); expect(b.convoy.doing).toBe("rides"); expect(a.convoy.doing).toBe("flies");
    a.open = false; g.run(2.3); const pilot = b.crew.people.get("p0")!.friend!; expect(pilot.silent).toBeGreaterThan(2); expect(b.crew.keeper).toBe("p1");
    const { f } = pilot; b.f = { ...f, spec: b.f.spec, events: [] }; b.convoy.grasp(); expect(b.convoy.steers).toBe("p0"); g.run(4); expect(b.convoy.doing).toBe("flies"); expect(c.crew.people.get("p1")!.facts).toMatchObject({ doing: "flies", of: "p0" }); expect(b.course.run.end).toBe(null);
    a.open = true; g.run(2); expect(a.convoy.doing).toBe("rides"); expect(a.convoy.carrier).toBe("p1"); expect(b.convoy.passenger).toBe("p0"); expect(b.convoy.doing).toBe("flies"); expect(Math.hypot(a.f.x - b.f.x, a.f.z - b.f.z)).toBeLessThan(9);
    g.run(420, () => c.crew.shared.stage === "haven"); g.run(0.6); same(g); for (const q of [a, b]) expect(q.convoy.doing).toBe("arrived"); expect(c.crew.shared.log).toEqual([{ what: "rescue", who: "p1", by: "p0", leg: 1 }]); expect(c.crew.shared.lost).toEqual([]);
    // On the next leg each has an aircraft of their own again, whole.
    g.run(40, () => a.course.run.leg === 2 && b.course.run.leg === 2); g.run(2); for (const q of [a, b]) { expect(q.convoy.carrier).toBe(""); expect(q.convoy.steers).toBe(""); expect(q.course.run.hull).toBe(1); expect(["lands", "flies"]).toContain(q.convoy.doing); }
  }, 120000);

  it("whoever comes later looks on until the next haven: this leg's goal, storm and raiders are before them, they press nobody aside whose eyes they borrow, and then they have an aircraft of their own", () => {
    const g = games(2, { delay: 90, jitter: 40, loss: 0.05 }), [a, b] = g.all; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(14); const c = g.add(); c.convoy.joins = true; g.run(2); expect(c.convoy.on).toBe(false); expect(a.crew.shared.crew).toEqual(["p0", "p1"]);
    // (As the app does it: one's own flight is that of whoever one watches, in every picture.)
    g.instead.set(2, () => { const p = c.crew.people.get("p0")?.friend; if (p && !c.convoy.on) { const { spec } = c.f; Object.assign(c.f, p.f, { spec, events: [] }); } return { x: 0, y: 0, beat: 0, fold: 0 }; });
    let least = 1e9; for (let k = 0; k < 20; k++) { g.run(0.5); const p = c.crew.people.get("p0")!.friend!.f; least = Math.min(least, Math.hypot(p.x - c.f.x, p.z - c.f.z)); }
    expect(least).toBeLessThan(3); expect(c.course.run.goal).toBe(a.course.run.goal); expect(c.course.run.leg).toBe(1); expect(c.course.run.end).toBe("left"); expect(Math.abs(lead(c.course.run.storm, 0, 0) - lead(a.course.run.storm, 0, 0))).toBeLessThan(8); expect(c.course.raid?.raiders.length ?? 0).toBe(a.course.raid?.raiders.length ?? 0); expect(c.said).not.toContain("alone"); expect(c.settings.record).toBe(0);
    // Whoever is watched stands still on the table, and is not pushed off it.
    const { goal } = a.course.run; for (const q of [a, b]) { q.f = createFlight(q.f.spec, { x: goal.x + (q === a ? -14 : 14), z: goal.z, y: goal.top + q.f.spec.stand + 0.2, heading: 0, speed: 0 }); } g.instead.set(0, () => ({ x: 0, y: 0, beat: 0, fold: 0 })); g.instead.set(1, () => ({ x: 0, y: 0, beat: 0, fold: 0 })); g.run(6, () => a.convoy.doing === "arrived"); expect(a.convoy.doing).toBe("arrived");
    const x = a.f.x, z = a.f.z; g.run(1.5); expect(Math.hypot(a.f.x - x, a.f.z - z)).toBeLessThan(0.3); g.run(40, () => c.convoy.on && c.course.run.leg === 2); g.instead.delete(2);
    expect(c.convoy.on).toBe(true); expect(c.crew.shared.crew).toEqual(["p0", "p1", "p2"]); expect(c.course.run.end).toBe(null); expect(c.f.onSand).toBe(true); for (const q of [a, b]) expect(Math.hypot(c.f.x - q.f.x, c.f.z - q.f.z)).toBeGreaterThan(5); expect(c.crew.shared.tally.p2).toBe(undefined);
  }, 120000);

  it("the storm takes who waits too long", () => {
    const g = games(2), [a, b] = g.all; g.hasty = false; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(7); AFOOT(g, 1); g.run(70, () => b.convoy.doing === "lost"); expect(b.convoy.doing).toBe("lost"); g.run(1); expect(a.crew.shared.lost).toEqual(["p1"]);
    g.run(420, () => a.crew.shared.stage === "haven"); expect(a.crew.shared.log).toEqual([{ what: "lost", who: "p1", leg: 1 }]);
  }, 120000);

  it("roams: everybody where the first one said, the same storm, nobody is lost; one sits with a friend; whoever comes later is there when they want to be; another storm rises once this one has passed", () => {
    const g = games(2, { delay: 90, jitter: 40, loss: 0.05 }), [a, b] = g.all; g.run(2); expect(b.convoy.rove({ x: 900, z: -4000, heading: 2 }, true, 9.4)).toBe(false); expect(a.convoy.rove({ x: 900, z: -4000, heading: 2 }, true, 9.4)).toBe(true);
    g.run(12); for (const q of [a, b]) { expect(q.convoy.on).toBe(true); expect(q.convoy.doing).toBe("flies"); expect(q.course.run.free).toBe(true); expect(q.crew.shared.stage).toBe("roams"); expect(Math.hypot(q.f.x - 900, q.f.z + 4000)).toBeLessThan(900); }
    const front = (q: Game): number => lead(q.course.run.storm, 900, -4000); expect(Math.abs(front(a) - front(b))).toBeLessThan(6); expect(a.crew.shared.come).toBeGreaterThan(100);
    // A crash ends nothing: in the air again, and nobody is told of anybody lost.
    b.f.crashed = true; g.run(0.5); b.f = createFlight(b.f.spec, { x: a.f.x + 40, y: a.f.y + 20, z: a.f.z, heading: a.f.heading, speed: 40 }); b.convoy.anew(); g.run(2); expect(b.convoy.doing).toBe("flies"); expect(b.course.run.end).toBe(null); expect(a.crew.shared.lost).toEqual([]);
    // Somebody comes later: they are at the title until they press.
    const c = g.add(); g.run(4); expect(c.convoy.on).toBe(false); expect(a.crew.shared.crew).toEqual(["p0", "p1"]); c.convoy.joins = true; g.run(3); expect(c.convoy.on).toBe(true); expect(a.crew.shared.crew).toEqual(["p0", "p1", "p2"]);
    // On the second seat, though one's own aircraft is whole.
    for (const i of [0, 1]) g.instead.set(i, () => ({ x: 0, y: 0, beat: 0, fold: 0 })); for (const q of [a, b]) { q.f = createFlight(q.f.spec, { x: 3000 + (q === b ? 6 : 0), z: -2500, y: height(3000 + (q === b ? 6 : 0), -2500) + q.f.spec.stand, heading: 0, speed: 0 }); q.f.onSand = true; q.f.rest = 1; } g.run(1.5);
    expect(b.convoy.seat({ x: a.f.x + 5, z: a.f.z })).toBe("p0"); expect(b.convoy.seat({ x: a.f.x + 40, z: a.f.z })).toBe(null); b.convoy.ride("p0"); g.run(1); expect(b.convoy.doing).toBe("rides"); expect(a.convoy.passenger).toBe("p1"); expect(c.crew.people.get("p1")!.facts).toMatchObject({ doing: "rides", of: "p0" }); b.convoy.alight(); g.run(0.5); expect(b.convoy.doing).toBe("lands"); g.instead.clear();
    a.crew.close(); g.run(4); for (const q of [b, c]) { expect(q.crew.keeper).toBe("p1"); expect(q.crew.shared.stage).toBe("roams"); expect(q.convoy.on).toBe(true); expect(q.crew.shared.tally).toEqual({}); }
  }, 120000);

  it("the great load: one of the ways from the first haven has it; it hangs between both, in the same place in both games; who flies off tears their rope; it is for everybody once it stands", () => {
    const g = games(2, { delay: 90, jitter: 40, loss: 0.05 }), [a, b] = g.all; let way = -1;
    g.choose = (q) => { if (!q.convoy.fixed) q.convoy.improve(q.convoy.offers[0]); way = q.crew.shared.offers.findIndex((at) => greatOn(q.crew.shared, at)); q.convoy.vote(Math.max(0, way)); };
    g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.run(420, () => a.crew.shared.leg!.n === 2 && b.course.run.leg === 2); expect(way).toBeGreaterThanOrEqual(0); const great = a.crew.shared.leg!.great!; expect(great.who).toEqual(["p0", "p1"]); expect(great.worth).toBeGreaterThan(300);
    g.run(1); const [la, lb] = [a.convoy.haul.load!, b.convoy.haul.load!], { from } = a.course.run; expect(la.kind).toBe(lb.kind); expect(Math.hypot(la.x - from!.x, la.z - from!.z)).toBeLessThan(1); expect(la.fate).toBe("carried"); expect(a.course.load).toBe(null);
    // Up together, the second beside the first: it comes off the ground, and both ropes hold.
    const wants = [0, 0], steer = (q: Game, lead: Game | null): Controls | null => {
      const { f } = q, c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, n = lead ? 1 : 0; if (f.onSand || !wants[n] && f.y - from!.top < 38 && f.strain < 0.7) return { x: 0, y: 0.34, beat: 1, fold: 0 };
      if (lead) { wants[n] = 1; keepBeside(f, q.crew.people.get(lead.me)!.friend!.f, [36, 0, 0], c); if (f.above < 48) { c.y = Math.max(c.y, 0.25); c.beat = 1; } return c; }
      const { goal } = q.course.run; autopilot(f, q.course.world, c, nearestStone, Math.atan2(goal.x - f.x, -(goal.z - f.z))); const { x } = c; let top = -1e9; for (const s of [0, 1.5, 3, 5, 7, 9]) top = Math.max(top, height(f.x + f.vx * s, f.z + f.vz * s));
      wants[n] ||= f.y; wants[n] += Math.max(-4 / 120, Math.min(7 / 120, top + 68 - wants[n])); const rise = Math.max(-0.14, Math.min(0.2, (wants[n] - f.y) * 0.02 - f.vy * 0.004)); guide(f, c, 200, f.heading, rise, 37); c.x = x; c.fold = 0; return c;
    };
    g.instead.set(0, (q) => steer(q, null)); g.instead.set(1, (q) => steer(q, a)); let far = 0, high = 0; g.run(14); for (let k = 0; k < 20; k++) { g.run(1); far = Math.max(far, Math.hypot(la.x - lb.x, la.y - lb.y, la.z - lb.z)); high = Math.max(high, la.y - from!.top); }
    expect(la.up).toBe(true); expect(high).toBeGreaterThan(15); expect(far).toBeLessThan(2.5); expect(a.convoy.haul.holds && b.convoy.haul.holds).toBe(true); expect(a.crew.shared.load!.length).toBe(13); expect(a.course.run.hangs).toBeTruthy();
    // One flies away: their rope tears, all know it, and the load is lost with only one left.
    g.instead.set(1, (q) => { const c = { x: 0, y: 0, beat: 0, fold: 0 }; guide(q.f, c, 200, a.crew.shared.leg!.heading + 1.5, 0.05, 44); return c; }); g.run(25, () => a.convoy.haul.load!.fate === "lost"); g.run(1); expect(a.convoy.haul.load!.fate).toBe("lost"); expect(b.convoy.haul.load!.fate).toBe("lost"); expect(a.crew.shared.home).toBe(false);
  }, 120000);
});

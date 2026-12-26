// Whole journeys together, without a picture: each has a game of its own, and only the net between them.
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createConvoy, waysFrom, type Convoy } from "../src/convoy";
import { createCourse, type Course } from "../src/course";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { createCrew, type Crew } from "../src/net/crew";
import type { Line } from "../src/net/line";
import type { Run } from "../src/run/run";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { windAt } from "../src/world/air";
import { placeAt } from "../src/world/day";
import { height } from "../src/world/dunes";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { lead } from "../src/world/storm";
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

interface Game { hands: Controls; me: string; f: Flight; course: Course; crew: Crew; convoy: Convoy; open: boolean; settings: ReturnType<typeof fresh>; said: string[] }
function games(many: number, net: Parameters<typeof createLossy>[0] = {}) {
  const post = createLossy<{ from: number; to: number; what: unknown }>(net), start = placeAt(9.4), hear: ((from: string, w: unknown) => void)[] = [], gone: ((who: string) => void)[] = []; let now = 0; const all: Game[] = [];
  const clock = (i: number): number => now + i * 5e6;
  const add = (): Game => {
    const i = all.length, spec = SPECS[CRAFTS[i]], g = { me: "p" + i, open: true, settings: fresh(), said: [] } as unknown as Game;
    g.f = createFlight(spec, { x: start.x + 200 * i, y: height(start.x + 200 * i, start.z) + 60, z: start.z, heading: 1, speed: 40 });
    const line: Line = { me: g.me, say(what) { if (g.open) all.forEach((_, k) => { if (k !== i && all[k].open) post.send(now, { from: i, to: k, what }); }); }, hear(fn) { hear[i] = fn; }, gone(fn) { gone[i] = fn; }, close() { g.open = false; all.forEach((_, k) => { if (k !== i) gone[k](g.me); }); } };
    g.course = createCourse({ flight: () => g.f, craft: () => spec, settings: g.settings, legUi, havenUi, onEarned: (c) => { g.said.push("earned " + c); }, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => { g.said.push("alone"); return { best: 0, name: "" }; } });
    g.crew = createCrew(line, { world: WORLD, clock: () => clock(i), ways: waysFrom, seed: 40 + i, hour: 9.4, name: g.me, flight: () => ({ kind: CRAFTS[i], sail: null, f: g.f, hands: all[i].hands }) }) as Crew;
    g.hands = { x: 0, y: 0, beat: 0, fold: 0 };
    g.convoy = createConvoy({ crew: g.crew, course: g.course, flight: () => g.f, put({ x, z, up, heading, stands }, there) { g.f = createFlight(spec, { x, z, y: (stands ? stands.table.top : height(x, z) + up) + spec.stand, heading, speed: stands ? 0 : 40 }); if (stands) { g.f.onSand = true; g.f.rest = 1; } there(); } });
    all.push(g); return g;
  };
  const fly = Array.from({ length: 4 }, pilot), calm = { ground: height, wind: (_x: number, _y: number, _z: number, _t: number, out: { x: number; y: number; z: number }) => { out.x = out.y = out.z = 0; return out; } };
  type All = Game[];
  const it0 = { all: all as All, start, get now() { return now; }, clock, /** What somebody does instead of flying to the haven. */ instead: new Map<number, (g: Game) => Controls | null>(), choose: (g: Game, i: number): void => { if (!g.convoy.fixed) g.convoy.improve(g.convoy.offers[0]); g.convoy.vote((i + g.crew.shared.leg!.n) % 2); },
    run(seconds: number, until: () => boolean = () => false) { for (let k = 0; k < seconds * 60 && !until(); k++) {
      now += 1000 / 60;
      for (const p of post.due(now)) if (all[p.to].open) hear[p.to]("p" + p.from, p.what);
      (all as All).forEach((g, i) => {
        if (!g.open) return;
        const t = clock(i); g.crew.step(t); g.convoy.frame(t);
        for (let s = 0; s < 2; s++) {
          const { course } = g; if (g.convoy.on) g.convoy.step(t, 1 / 120); const own = it0.instead.get(i)?.(g);
          if (g.convoy.on && !course.run.end) { Object.assign(g.hands, own ?? fly[i](g.f, course.run, course)); course.step(g.hands, 1 / 120); }
          else { Object.assign(g.hands, { x: 0, y: 0, beat: 0, fold: 0 }); if (course.run.end) step(g.f, g.hands, { ground: course.world.ground, wind: calm.wind }, 1 / 120); else step(g.f, autopilot(g.f, WORLD, g.hands, nearestStone), WORLD, 1 / 120); }
          g.f.events.length = 0;
        }
        if (g.convoy.on && g.convoy.doing === "arrived" && g.convoy.offers.length && g.crew.shared.offers.length) it0.choose(g, i);
      });
    } } };
  for (let i = 0; i < many; i++) { add(); it0.run(0.6); }
  return { ...it0, get all() { return all as All; }, add };
}
/** What all of them have to agree on. */
const same = (g: ReturnType<typeof games>): void => {
  const [a] = g.all.filter((q) => q.open);
  for (const b of g.all) if (b.open) { expect(b.crew.shared.leg?.n).toBe(a.crew.shared.leg?.n); expect(b.course.run.goal).toBe(a.course.run.goal); expect(b.crew.shared.tally).toEqual(a.crew.shared.tally); expect(b.course.world.wind).toBeTypeOf("function"); }
};

describe("whole journeys together", () => {
  it("two fly three legs: the same havens, the same storm, the same points", () => {
    const g = games(2, { delay: 90, jitter: 40, loss: 0.05 }), [a, b] = g.all; g.run(2);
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

  it("whoever stands in the haven can fly out again, and lands again for the same points", () => {
    const g = games(2), [a, b] = g.all; g.run(2); a.convoy.begin({ ...g.start, heading: 1 }); g.instead.set(1, (q) => q.f.above > 200 ? null : { x: 0.6, y: 0.2, beat: 1, fold: 0 });
    g.run(400, () => a.convoy.doing === "arrived" || a.convoy.doing === "lost"); expect(a.convoy.doing).toBe("arrived"); const { earned } = a.course; expect(a.convoy.offers.length).toBe(3);
    a.course.resume(); g.instead.set(0, (q) => q.f.above < 60 ? { x: 0, y: 0.5, beat: 1, fold: 0 } : null); g.run(12); expect(a.convoy.doing).toBe("flies"); expect(a.course.earned).toBeLessThan(earned + 200); g.instead.delete(0);
    g.run(200, () => a.convoy.doing === "arrived" || a.convoy.doing === "lost"); expect(a.convoy.doing).toBe("arrived"); expect(Math.abs(a.course.earned - earned)).toBeLessThan(600); expect(a.settings.deeds).toMatchObject({ farthest: 1, loads: 1 }); expect(b.convoy.doing).not.toBe("meets");
  }, 120000);
});

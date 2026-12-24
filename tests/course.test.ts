import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Vector3 } from "three";
import type { Controls } from "../src/core/types";
import { createCourse, type Course } from "../src/course";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { HERON, SHRIKE, type Craft, type Spec } from "../src/flight/spec";
import { paleAt, sunAt } from "../src/render/light";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { placeAt, STARTS } from "../src/world/day";
import { height } from "../src/world/dunes";
import { nearest } from "../src/world/rocks";

/** The whole flow without a screen: what is shown is only counted. */
function setting(hour: number, craft: Spec = HERON, raiders = false) {
  const sun = new Vector3(), { x, z } = placeAt(hour);
  (hour > 5.9 && hour < 18.1 ? sunAt : paleAt)(hour, sun);
  const settings = fresh(), earned: Craft[] = []; settings.raiders = raiders;
  const world = { f: createFlight(craft, { x, z, y: height(x, z) + 40, heading: Math.atan2(sun.x, -sun.z) + 1.65, speed: 40 }) as Flight, open: false, plates: 0, picks: [] as (() => void)[], out: 0 };
  const havenUi: HavenUi = {
    get open() { return world.open; },
    gains(_p, list, pick) { world.open = true; world.picks = list.map((c) => () => { world.open = false; pick(c); }); },
    ways(_x, _z, _s, list, pick) { world.open = true; world.picks = list.map((w) => () => { world.open = false; pick(w); }); },
    steer() {}, hide() { world.open = false; },
  };
  const legUi: LegUi = { frame() {}, result() { world.plates++; }, hide() {} };
  const course = createCourse({ flight: () => world.f, craft: () => craft, onEarned: (c) => { earned.push(c); }, settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() { world.out++; } });
  return { world, course, settings, earned };
}
const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** Flies by itself for some seconds, as on the title. */
function idle(world: { f: Flight }, course: Course, seconds: number): void {
  let toward: number | undefined;
  for (let i = 0; i < seconds * 120; i++) {
    if (i % 2 === 0) toward = course.idle(1 / 60);
    step(world.f, autopilot(world.f, course.world, c, nearest, toward), course.world, 1 / 120); world.f.events.length = 0;
  }
}
const off = (f: Flight, course: Course): number => { const a = Math.atan2(course.run.goal.x - f.x, -(course.run.goal.z - f.z)); return Math.abs(Math.atan2(Math.sin(a - f.heading), Math.cos(a - f.heading))); };

describe("a new flight", () => {
  it("has its goal before the nose and the storm behind, however long one waits on the title", () => {
    for (const hour of STARTS) {
      const { world, course } = setting(hour);
      let waited = 0;
      for (const until of [3, 15, 40, 90, 200, 420]) {
        idle(world, course, until - waited); waited = until;
        expect(world.f.crashed, hour + " after " + until).toBe(false);
        // Begun here and now, on a copy of the moment.
        expect(off(world.f, course), hour + " after " + until + " s").toBeLessThan(1.6); // (it may be going round a rock)
      }
      course.begin();
      const f = world.f, r = course.run;
      expect(off(f, course)).toBeLessThan(1);
      expect(r.whole).toBeGreaterThan(5000); expect(r.whole).toBeLessThan(17000); // (after seven minutes there may be nothing nearer ahead)
      expect((f.x - r.storm.x) * Math.sin(f.heading) - (f.z - r.storm.z) * Math.cos(f.heading)).toBeGreaterThan(300);
    }
  }, 120000);

  it("keeps its goal while it only swerves, and never begins with a leg for ever", () => {
    let changes = 0, longest = 0;
    for (const hour of STARTS) {
      const { world, course } = setting(hour);
      let goal = course.run.goal;
      for (let t = 0; t < 180; t += 5) {
        idle(world, course, 5);
        if (course.run.goal !== goal) { changes++; goal = course.run.goal; }
        longest = Math.max(longest, Math.hypot(goal.x - world.f.x, goal.z - world.f.z));
      }
      course.begin();
      expect(course.run.whole, "at " + hour).toBeLessThan(16500);
    }
    // About one new goal for each eight kilometres, not one for each bend.
    expect(changes).toBeLessThan(8 * 5);
    expect(longest).toBeLessThan(19000);
  }, 120000);

  it("begins with a light bag of letters", () => {
    for (const hour of STARTS) { const { course } = setting(hour); course.begin(); expect(course.way!.cargo.what).toBe("letters"); expect(course.way!.cargo.worth).toBeGreaterThan(150); }
  }, 60000);
});

describe("between two legs", () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });
  const wait = (course: Course, seconds: number, hands: Partial<Controls> = {}, blind = 0): void => {
    for (let i = 0; i < seconds * 60; i++) { course.wait({ x: 0, y: 0, beat: 0, fold: 0, ...hands }, 1 / 60, blind); vi.advanceTimersByTime(1000 / 60); }
  };
  /** Puts the aircraft on the goal's table and lets it come to rest. */
  const land = (world: ReturnType<typeof setting>["world"], course: Course): void => {
    const f = world.f, g = course.run.goal;
    Object.assign(f, { x: g.x, z: g.z, y: g.top + f.spec.stand + 0.5, vx: 0, vy: 0, vz: 0, power: 0, roll: 0, pitch: 0 });
    for (let i = 0; i < 600 && !course.run.end; i++) { course.step({ x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); f.events.length = 0; }
    expect(course.run.end).toBe("landed");
  };

  it("shows the plate, then the choices, and never both", () => {
    const { world, course } = setting(16.6);
    course.begin(); land(world, course);
    // Beating too early opens nothing.
    wait(course, 0.6); wait(course, 0.05, { beat: 1 });
    expect(world.open).toBe(false);
    wait(course, 1);
    expect(world.plates).toBe(1);
    wait(course, 0.1, { beat: 1 });
    expect(world.open).toBe(true);
    // A stray touch beside the tags chooses nothing.
    wait(course, 2); wait(course, 0.1, { beat: 1 });
    expect(course.run.end).toBe("landed");
    world.picks[0](); expect(world.open).toBe(true);
    world.picks[0]();
    expect(course.run.end).toBe(null); expect(course.run.leg).toBe(2); expect(world.out).toBe(1);
    expect(world.plates).toBe(1);
  }, 30000);

  it("turns on its feet before it takes off, and then lets the player fly", () => {
    const { world, course } = setting(16.6), f = world.f;
    course.begin(); land(world, course); wait(course, 1.5); wait(course, 0.1, { beat: 1 });
    f.heading += 2.5;
    world.picks[0](); world.picks[0]();
    let left = 0;
    for (let i = 0; i < 5 * 120; i++) { course.step({ x: 0, y: 0.3, beat: 1, fold: 0 }, 1 / 120); f.events.length = 0; if (!f.onSand) { left = i / 120; break; } }
    expect(left).toBeGreaterThan(0.1); expect(left).toBeLessThan(4);
  }, 30000);

  it("lets the storm come on while one reads, but never over the table", () => {
    const { world, course } = setting(16.6);
    course.begin(); land(world, course);
    const s = course.run.storm; s.x -= Math.sin(s.heading) * 1500; s.z += Math.cos(s.heading) * 1500;
    const away = (): number => (world.f.x - s.x) * Math.sin(s.heading) - (world.f.z - s.z) * Math.cos(s.heading), first = away();
    wait(course, 10);
    expect(away()).toBeLessThan(first - 250);
    wait(course, 400);
    expect(away()).toBeGreaterThan(370);
  }, 30000);

  it("begins anew with a goal that suits, however long one waits after a crash", () => {
    const { world, course } = setting(15.2);
    course.begin();
    const f = world.f; f.crashed = true; f.events.push({ type: "crash", hard: 30 });
    course.step({ x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120);
    expect(course.run.end).toBe("crashed");
    const x = f.x, z = f.z, h = course.aim(x, z, f.heading);
    world.f = createFlight(HERON, { x, z, y: height(x, z) + 70, heading: h, speed: 40 });
    course.reborn();
    vi.advanceTimersByTime(1600);
    idle(world, course, 180);
    wait(course, 1); wait(course, 0.1, { beat: 1 });
    expect(course.run.end).toBe(null); expect(course.run.leg).toBe(1);
    expect(off(world.f, course)).toBeLessThan(1);
    expect(course.run.whole).toBeGreaterThan(5000);
  }, 60000);

  /** From a haven on to the next one. */
  const on = (world: ReturnType<typeof setting>["world"], course: Course): void => { wait(course, 1.5); wait(course, 0.1, { beat: 1 }); world.picks[0](); world.picks[0](); };

  it("has nobody hunting on the first legs, unless one tests, and never on the title", () => {
    const { world, course } = setting(16.6);
    expect(course.raid).toBe(null); expect(course.expects).toBe(0);
    course.begin(); expect(course.raid).toBe(null); expect(course.expects).toBe(0); expect(course.release()).toBe(false);
    land(world, course); on(world, course); expect(course.run.leg).toBe(2); expect(course.raid).toBe(null);
    const test = setting(16.6, HERON, true);
    expect(test.course.raid).toBe(null); expect(test.course.expects).toBe(0);
    test.course.begin(); expect(test.course.raid!.raiders.length).toBe(1); expect(test.course.expects).toBe(1);
  }, 60000);

  it("gives the Shrike two new darts at every haven", () => {
    const { world, course } = setting(16.6, SHRIKE);
    course.begin(); expect(course.raid!.left).toBe(2); expect(course.raid!.raiders.length).toBe(0); expect(course.expects).toBe(0);
    const first = course.raid!; first.left = 0;
    land(world, course); on(world, course);
    expect(course.raid).not.toBe(first); expect(course.raid!.left).toBe(2); expect(course.release()).toBe(false);
  }, 60000);

  it("lets the raiders fly off once a leg is over, and has none left for one who is new in the air", () => {
    const { world, course } = setting(15.2, HERON, true);
    course.begin();
    const raid = course.raid!, r = raid.raiders[0], f = world.f;
    Object.assign(r, { mood: "hunts", sure: 1, hunted: true }); Object.assign(r.f, { x: f.x, y: f.y + 60, z: f.z + 200 });
    f.crashed = true; f.events.push({ type: "crash", hard: 30 });
    course.step({ x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120);
    expect(course.run.end).toBe("crashed"); expect(r.mood).toBe("leaves"); expect(course.raid).toBe(raid);
    const x = r.f.x, z = r.f.z;
    for (let i = 0; i < 240; i++) course.after(1 / 120);
    expect(Math.hypot(r.f.x - x, r.f.z - z)).toBeGreaterThan(40);
    course.reborn(); expect(course.raid).toBe(null);
  }, 60000);

  it("counts whoever is shaken off, once, and gives the Shrike for the third", () => {
    const { course, settings, earned } = setting(16.6, HERON, true);
    for (const n of [1, 2, 3]) {
      course.begin();
      course.raid!.shaken++; // (the hunt counts it: see raiders.test.ts)
      for (let i = 0; i < 3; i++) course.step({ x: 0, y: 0, beat: 0.5, fold: 0 }, 1 / 120);
      expect(settings.deeds.shaken).toBe(n); expect(earned).toEqual(n < 3 ? [] : ["shrike"]);
    }
  }, 60000);
});

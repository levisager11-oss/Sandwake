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
import { freeRun } from "../src/run/run";
import { havensNear } from "../src/world/havens";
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
  const course = createCourse({ flight: () => world.f, craft: () => craft, onEarned: (c) => { earned.push(c); }, settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() { world.out++; }, onRetry() {}, onOver: () => ({ best: settings.record, name: "" }) });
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

  it("gives away the Fulmar where one has landed out at sea, and only there", () => {
    const coast = havensNear(0, 60000, 26000).filter((h) => h.land === "coast"), first = (h: (typeof coast)[number]): ReturnType<typeof setting> => {
      // Straight ahead, some eight kilometres off, as at the beginning of any journey.
      const all = setting(16.6), f = all.world.f; let a = 0; do { a += 0.2; Object.assign(f, { x: h.x - Math.sin(a) * 8000, z: h.z + Math.cos(a) * 8000, y: 260, heading: a }); all.course.reborn(); all.course.begin(); } while (all.course.way?.to !== h && a < 7);
      expect(all.course.way?.to, h.name).toBe(h); land(all.world, all.course); return all;
    };
    const out = first(coast.find((h) => h.sea)!); expect(out.earned).toContain("fulmar"); expect(out.settings.deeds.sea).toBe(1);
    const on = first(coast.find((h) => !h.sea)!); expect(on.earned).not.toContain("fulmar"); expect(on.settings.deeds.sea).toBe(0); expect(on.course.legs).toBe(1);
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

describe("on foot in the desert", () => {
  /** Begun, and set down somewhere on the sand. */
  function parked(hull = 1) {
    const s = setting(15.4), { course, world } = s;
    course.begin();
    const f = world.f; f.y = height(f.x, f.z) + f.spec.stand; f.vx = f.vy = f.vz = 0; f.onSand = true; f.rest = 2; f.pitch = 0; course.run.hull = hull;
    course.leave();
    return s;
  }
  const beside = (f: Flight) => ({ x: f.x - 4, y: height(f.x - 4, f.z), z: f.z });
  it("the storm waits a little, and comes all the same", () => {
    const { course, world } = parked(), at = beside(world.f), before = course.run.ahead, clock = world.f.t;
    for (let i = 0; i < 1200; i++) course.stand(at, 0, false, 1 / 120);
    expect(world.f.t).toBeCloseTo(clock + 10, 3); // clouds, cloth and birds go by its clock
    const way = before - course.run.ahead; expect(way).toBeGreaterThan(40); expect(way).toBeLessThan(170);
  });
  it("four ropes: it rolls over, thins out, is calm, and another one rises behind, a little faster", () => {
    const { course, world } = parked(), f = world.f, at = beside(f), { run } = course, haste = run.rules.haste;
    for (let k = 0; k < 4; k++) course.tie(k);
    expect(course.moored).toBe(true);
    let caught = 0, t = 0, deep = 0, calm = 0, slow = 0;
    while (t < 400 && !run.end && !(calm > 0 && run.calm <= 0)) {
      caught = course.stand(at, caught, false, 1 / 120); t += 1 / 120; deep = Math.max(deep, run.inside); if (run.calm > 0) calm += 1 / 120;
      const k = course.moor!.ropes.indexOf("loose"); if (k >= 0 && (slow += 1 / 120) > 6) { course.tie(k); slow = 0; }
    }
    expect(run.end).toBeNull(); expect(deep).toBeGreaterThan(0.95); expect(calm).toBeGreaterThan(80); expect(run.hull).toBeGreaterThan(0.5); expect(caught).toBeLessThan(1);
    expect(run.ahead).toBeGreaterThan(2000); expect(run.rules.haste).toBeGreaterThan(haste * 1.04); expect(run.inside).toBe(0); expect(run.thin).toBe(1);
    course.castOff(); expect(course.moor).toBeNull();
  });
  it("without ropes it takes the aircraft, and out in the open it takes the pilot", () => {
    const a = parked(); let t = 0;
    while (!a.course.run.end && t < 400) { a.course.stand(beside(a.world.f), 0, true, 1 / 120); t += 1 / 120; }
    expect(a.course.run.end).toBe("torn"); expect(a.course.run.hull).toBe(0);
    const b = parked(); for (let k = 0; k < 4; k++) b.course.tie(k);
    const far = { x: b.world.f.x - 60, y: height(b.world.f.x - 60, b.world.f.z), z: b.world.f.z }; let caught = 0; t = 0;
    while (!b.course.run.end && t < 400) { caught = b.course.stand(far, caught, false, 1 / 120); t += 1 / 120; const k = b.course.moor!.ropes.indexOf("loose"); if (k >= 0) b.course.tie(k); }
    expect(b.course.run.end).toBe("torn"); expect(b.course.run.hull).toBeGreaterThan(0.3); expect(caught).toBeGreaterThan(19);
  });
  it("mending takes a bundle of spares and gives back what the place had taken", () => {
    const { course } = parked(0.55); course.stand({ x: 0, y: 0, z: 0 }, 0, true, 0);
    const worst = course.wounds.at.indexOf(Math.max(...course.wounds.at)); expect(course.spares).toBe(1);
    course.mend(worst); expect(course.spares).toBe(0); expect(course.run.hull).toBeCloseTo(0.75, 2); expect(course.wounds.at[worst]).toBe(0);
  });
});

describe("hiding from a raider on foot", () => {
  /** Flies until one is after it, sets down at once and climbs out; then moves at `pace` for a while. */
  function hidden(seed: number, pace: number) {
    vi.spyOn(Math, "random").mockReturnValue(seed);
    const { course, world } = setting(15.4, HERON, true), f = world.f, hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
    course.begin();
    let t = 0; const hunted = (): boolean => !!course.raid?.raiders.some((r) => r.mood === "hunts");
    while (t < 200 && !hunted() && !course.run.end) { const g = course.run.goal; Object.assign(hands, autopilot(f, course.world, hands, nearest, Math.atan2(g.x - f.x, -(g.z - f.z)))); if (f.above < 90) hands.y = Math.max(hands.y, 0.35); hands.beat = f.strain < 0.8 && !f.seized ? 1 : 0; course.step(hands, 1 / 120); t += 1 / 120; course.raid!.events.length = 0; f.events.length = 0; }
    if (!hunted()) return null;
    const { storm } = course.run; storm.x -= Math.sin(storm.heading) * 6000; storm.z += Math.cos(storm.heading) * 6000; // (one danger at a time)
    f.y = height(f.x, f.z) + f.spec.stand; f.vx = f.vy = f.vz = 0; f.onSand = true; f.rest = 2; f.pitch = f.roll = 0; const hull = course.run.hull;
    course.leave();
    let found = false, gone = -1;
    for (t = 0; t < 70 && !course.run.end; t += 1 / 120) { course.stand({ x: f.x - 4, y: height(f.x - 4, f.z), z: f.z, pace }, 0, true, 1 / 120); const all = course.raid!.raiders; if (all.some((r) => r.mood === "hunts" || r.mood === "aims" || r.mood === "comes")) found = true; if (gone < 0 && all.every((r) => r.mood === "leaves" || r.done)) gone = t; }
    return { found, gone, lost: hull - course.run.hull };
  }
  it("whoever keeps still is searched for and not found; whoever runs about is", () => {
    const seeds = [0.11, 0.23, 0.37, 0.52, 0.68, 0.83], still = seeds.map((s) => hidden(s, 0)).filter((q) => q !== null), wild = seeds.map((s) => hidden(s, 4)).filter((q) => q !== null);
    expect(still.length).toBeGreaterThan(1);
    for (const q of still) { expect(q.found).toBe(false); expect(q.lost).toBeCloseTo(0, 6); expect(q.gone).toBeGreaterThan(8); expect(q.gone).toBeLessThan(40); }
    expect(wild.filter((q) => q.found).length).toBeGreaterThan(wild.length / 2);
  }, 60000);
});

describe("things found out there", () => {
  it("parts mend, a rare part is built in at once, and crates wait for the haven", () => {
    const { course, world } = setting(15.4); course.begin();
    const { spares } = course; expect(course.stow("part")).toBeNull(); expect(course.spares).toBe(spares + 1);
    const box = course.stow("cargo"); expect(box && "worth" in box && box.worth).toBeGreaterThan(100); expect(course.crates).toBe(1);
    const before = { spec: { ...world.f.spec }, rules: { ...course.run.rules } }, rare = course.stow("rare");
    expect(rare && "gain" in rare).toBe(true);
    expect(JSON.stringify([world.f.spec, course.run.rules])).not.toBe(JSON.stringify([before.spec, before.rules]));
    // (A new journey begins without any of it.)
    course.begin(); expect(course.crates).toBe(0); expect(course.run.rules.tough).toBe(1); expect(course.spares).toBe(1);
  });
});

describe("out of the belly of the whale, or not", () => {
  it("one thing comes along: a strong part that works at once, or an old load that the next haven pays for", () => {
    const { course, world } = setting(15.4); course.begin(); const { strong, load } = course.relics(); expect(strong).not.toBe(null); expect(load).toBeGreaterThan(600); expect(course.relics().strong).toBe(strong); const { rules } = course.run, harm = { ...rules };
    expect(course.bears(strong!)).toBe(0); expect(course.relics().strong).not.toBe(strong); expect(course.bears("load")).toBeGreaterThan(600); expect(course.crates).toBe(1); expect(course.run.rules.haste).toBe(harm.haste);
    // All four of them, one after the other: then there is none left, and what each of them does is so.
    for (let n = 0; n < 3; n++) course.bears(course.relics().strong!); expect(course.relics().strong).toBe(null); expect(course.run.rules).toMatchObject({ skin: 0.5, quiet: 0.5, feet: true }); expect(world.f.spec.crash).toBeGreaterThan(HERON.crash * 2); course.begin(); expect(course.relics().strong).not.toBe(null);
  });
  it("whoever stays in there: the journey is over, and what it has brought is counted; in free flight nothing happens", () => {
    const { course, world } = setting(15.4); course.begin(); course.perish(); expect(course.run.end).toBe("torn"); expect(course.run.eaten).toBe(true); expect(world.f.crashed).toBe(true); expect(world.f.events).toEqual([]); course.reborn();
    const other = setting(15.4); other.course.outing(freeRun(other.world.f, false), null, true); expect(other.course.relics().load).toBe(0); other.course.perish(); expect(other.course.run.end).toBe(null);
  });
});

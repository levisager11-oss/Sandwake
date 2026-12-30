// Somebody who was stranded sits behind one: the flight feels them, the storm waits while they come, and brought home they count once, for whoever has landed there by themselves.
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createCourse, type Given } from "../src/course";
import { createFlight, type Flight } from "../src/flight/flight";
import { HERON, type Craft } from "../src/flight/spec";
import { worthOf } from "../src/run/flares";
import { burning, fresh as facts, SLOW } from "../src/run/together";
import type { HavenUi } from "../src/ui/haven";
import type { LegUi } from "../src/ui/leg";
import { fresh } from "../src/ui/settings";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { PACE } from "../src/world/storm";

const still = { x: 0, y: 0, beat: 0, fold: 0 };
function game() {
  const settings = fresh(), earned: Craft[] = [], plates: Parameters<LegUi["result"]>[] = [], world = { f: createFlight(HERON, { x: 304, z: 188, y: height(304, 188) + 60, heading: 0.4, speed: 40 }) as Flight };
  const havenUi: HavenUi = { open: false, gains() {}, ways() {}, steer() {}, hide() {} }, legUi: LegUi = { frame() {}, result(...q) { plates.push(q); }, hide() {} };
  const course = createCourse({ flight: () => world.f, craft: () => HERON, onEarned: (c) => { earned.push(c); }, settings, legUi, havenUi, onLanded() {}, onAgain() {}, onOut() {}, onRetry() {}, onOver: () => ({ best: 0, name: "" }) });
  /** Stands on the table of the haven it is on the way to. */
  const lands = (): void => { const { goal } = course.run; Object.assign(world.f, { x: goal.x, z: goal.z, y: goal.top + HERON.stand, vx: 0, vy: 0, vz: 0, onSand: true, rest: 1 }); for (let k = 0; k < 60 && !course.run.end; k++) course.step({ ...still }, 1 / 120); };
  return { settings, earned, plates, world, course, lands };
}
beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe("somebody who was stranded", () => {
  it("pulls at the wings of whoever flies alone, until they have climbed down", () => {
    const { course, world } = game(); course.begin(); const { power, stall } = world.f.spec; course.host(true); expect(course.guest).toBe(true); expect(world.f.spec.power).toBeLessThan(power); expect(world.f.spec.stall).toBeGreaterThan(stall);
    course.host(true); expect(world.f.spec.power).toBeCloseTo(power * 0.92, 5); course.host(false); expect(world.f.spec.power).toBe(power); course.carry(true); expect(world.f.spec.power).toBe(power); // (a friend there can only be in a group)
  });
  it("has the storm wait while one stands there and they come", () => {
    const { course, world } = game(); course.begin(); const x = 900, z = 300; Object.assign(world.f, { x, z, y: height(x, z) + HERON.stand, vx: 0, vy: 0, vz: 0, onSand: true, rest: 1 });
    const comes = (eases?: number): number => { course.run.eases = eases; const { storm } = course.run, from = { x: storm.x, z: storm.z }; for (let k = 0; k < 120; k++) course.step({ ...still }, 1 / 120); return Math.hypot(storm.x - from.x, storm.z - from.z); };
    expect(comes()).toBeCloseTo(PACE, 0); expect(comes(SLOW)).toBeCloseTo(PACE * SLOW, 0);
    // In a group it is the flare that says so, for as long as one goes on saying it.
    const f = { ...facts(), leg: 2, doing: "lands" as const, flare: 100 }; expect(burning(f, 100.4)).toBe(true); expect(burning(f, 103)).toBe(false); expect(burning({ ...f, flare: 0 }, 100)).toBe(false);
  });
  it("counts once, is paid, and stands on the plate; and whoever has crashed with them has brought nobody home", () => {
    const { course, settings, plates, lands } = game(); course.begin(); course.host(true); lands(); expect(course.run.end).toBe("landed"); vi.advanceTimersByTime(800);
    expect(settings.deeds.saved).toBe(1); course.saves(); course.saves(); expect(settings.deeds.saved).toBe(1); expect(plates.length).toBe(1); expect(plates[0][3]?.saved).toBe(worthOf(1));
    const other = game(); other.course.begin(); other.course.host(true); other.world.f.crashed = true; other.course.step({ ...still }, 1 / 120); expect(other.course.run.end).toBe("crashed"); expect(other.settings.deeds.saved).toBe(0);
    const none = game(); none.course.begin(); none.lands(); vi.advanceTimersByTime(800); expect(none.settings.deeds.saved).toBe(0); expect(none.plates[0][3]?.saved).toBe(0);
  });
  it("in a group counts for everybody who has landed, but is earned once, for all of them", () => {
    const [to, from] = havensNear(304, 188, 20000), leg: Given = { n: 2, seed: 5, to, from, gap: 900, haste: 1, x: from.x, z: from.z, many: 3 }, mine = game(), theirs = game();
    for (const g of [mine, theirs]) { Object.assign(g.world.f, { x: from.x, z: from.z, y: from.table.top + HERON.stand }); g.course.join(leg, true); expect(g.course.leg).toMatchObject({ seed: 5, n: 2, from: { x: from.x, z: from.z }, to: { x: to.x, z: to.z } }); }
    mine.course.host(true); theirs.lands(); const had = theirs.course.earned; mine.lands(); theirs.course.saves(); theirs.course.saves();
    expect(mine.settings.deeds.saved).toBe(1); expect(theirs.settings.deeds.saved).toBe(1); expect(theirs.course.earned).toBe(had); expect(mine.course.earned).toBeGreaterThan(worthOf(2) * 3);
  });
  it("sits there no longer on the next leg, and raiders lie in wait only where they are told to", () => {
    const { course, lands } = game(); course.begin(); course.host(true); lands(); course.begin(); expect(course.guest).toBe(false); expect(course.expects).toBe(0);
    const trap = course.snare({ x: 900, z: 300 }); expect(trap.shut).toBe(-1); expect(course.raid!.raiders.length).toBe(2); expect(course.expects).toBe(2); expect(course.raid!.raiders.every((r) => r.done)).toBe(true); course.leave(); expect(course.expects).toBe(2);
  });
});

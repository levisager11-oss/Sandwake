import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import type { Flight } from "../src/flight/flight";
import { guide } from "../src/flight/guide";
import { HERON, NEUTRAL } from "../src/flight/spec";
import { runStep, standStep } from "../src/run/run";
import { HOME, LESSONS, LEVEL, newSchool, pupil, rejoin, schoolRun, schoolStep, STARTS, WARM, type LessonId, type School } from "../src/run/school";
import { columnsNear, LEAN } from "../src/world/air";
import { height, WIND } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { nearest, type Near } from "../src/world/rocks";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** Somebody who has understood the line and flies after the teacher, neither well nor badly. */
function follow(s: School, f: Flight, c: Controls, goal: { x: number; z: number; top: number }): void {
  const dx = s.t.x - f.x, dz = s.t.z - f.z, flat = Math.hypot(dx, dz), sand = height(f.x, f.z);
  guide(f, c, f.y - sand - 18, Math.atan2(dx, -dz), clamp(Math.atan2(s.t.y - 4 - f.y, Math.max(40, flat)), -0.5, 0.4), clamp(s.t.speed + (flat - 45) * 0.2, 32, 70));
  if (s.word === "glide" || s.word === "circle") { c.beat = 0; c.fold = 0; }
  if (s.word === "circle") {
    const sandy = f.y - sand, x = WARM.x + LEAN * sandy * WIND.x - f.x, z = WARM.z + LEAN * sandy * WIND.z - f.z, d = Math.hypot(x, z);
    guide(f, c, sandy - 18, Math.atan2(-x, z) + Math.PI / 2 + clamp((d - 62) / 62, -0.9, 1.1) * 0.8, 0.03, 32); c.beat = 0; c.fold = 0;
  }
  // (Everybody steers clear of a rock before the nose.)
  if (nearest(f.x + f.vx * 1.4, f.y, f.z + f.vz * 1.4, near).d < 26) c.x = near.nx * Math.cos(f.heading) + near.nz * Math.sin(f.heading) >= 0 ? 1 : -1;
  if (s.word === "fold" && s.since > 1.5) { c.fold = 1; c.beat = 0; c.y = -0.7; if (f.y - sand < 70) { c.fold = 0; c.y = 0.6; } }
  if (s.word === "open") { c.fold = 0; c.beat = 0; c.y = f.y - sand < 200 ? 0.55 : 0; }
  if (s.word === "slow" || s.word === "table") {
    const gx = goal.x - f.x, gz = goal.z - f.z, g = Math.hypot(gx, gz);
    guide(f, c, 60, Math.atan2(gx, -gz), clamp(Math.atan2(goal.top + 6 - f.y, Math.max(20, g)), -0.35, 0.2), g < 260 ? 26 : 34);
    if (g < 120) { c.beat = 0; c.fold = 0; c.y = 0.6; }
  }
  if (s.word === "down") { if (s.since > 6) { c.beat = 0; c.fold = 0; c.y = f.y - sand < 30 ? 0.65 : -0.15; } }
}
function lesson(id: LessonId, watch?: (s: School, f: Flight, t: number) => void) {
  const f = pupil(id, HERON, NEUTRAL), run = schoolRun(id, f), s = newSchool(id, run.world.ground), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  let t = 0, ropes = 0, over = false, least = 1e9;
  for (; t < 240 && !over; t += 1 / 120) {
    over = schoolStep(s, f, run, run.world, ropes, 1 / 120); least = Math.min(least, s.t.y - run.world.ground(s.t.x, s.t.z));
    if (s.word === "ropes" || s.word === "stay") { standStep(run, f, f, 0.25, 1 / 120); if (s.word === "ropes") ropes = Math.floor(s.since / 6); } else { follow(s, f, c, run.goal); runStep(run, f, c, 1 / 120); }
    f.events.length = 0; watch?.(s, f, t);
    if (f.crashed) break;
  }
  return { t, over, f, run, s, least };
}

describe("the flying school", () => {
  it("has its haven, its warm air and its level sand", () => {
    const h = havensNear(HOME.x, HOME.z, 60)[0]; expect(h.temper).toBe("warm"); expect(Math.hypot(h.table.x - HOME.x, h.table.z - HOME.z)).toBeLessThan(5);
    const c = columnsNear(WARM.x, WARM.z, 60)[0]; expect(c.r).toBeCloseTo(WARM.r, 0); expect(c.up).toBeGreaterThan(8); expect(c.top).toBeGreaterThan(500);
    expect(Math.abs(height(LEVEL.x + 60, LEVEL.z) - height(LEVEL.x - 60, LEVEL.z)) / 120).toBeLessThan(0.03);
  });
  for (const id of LESSONS) it(`"${id}" can be done by whoever follows, in about a minute`, () => {
    const { t, over, f, least, s } = lesson(id);
    expect(over ? "done" : `${s.word} ${s.got.toFixed(2)} after ${Math.round(t)} s`, id).toBe("done");
    expect(f.crashed).toBe(false); expect(s.t.crashed).toBe(false); expect(least).toBeGreaterThan(-0.5);
    expect(t).toBeGreaterThan(10); expect(t).toBeLessThan(id === "storm" ? 150 : 90);
  }, 30000);
  it("the teacher waits for whoever just flies on, and comes to whoever is lost", () => {
    const f = pupil("beat", HERON, NEUTRAL), run = schoolRun("beat", f), s = newSchool("beat", run.world.ground), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
    let most = 0; for (let t = 0; t < 60; t += 1 / 120) { schoolStep(s, f, run, run.world, 0, 1 / 120); guide(f, c, 40, f.heading + 0.4, 0.02, 34); runStep(run, f, c, 1 / 120); f.events.length = 0; most = Math.max(most, s.far); if (s.gone > 3) rejoin(s, f); }
    expect(most).toBeLessThan(1200); expect(s.t.crashed).toBe(false); rejoin(s, f); expect(Math.hypot(s.t.x - f.x, s.t.z - f.z)).toBeLessThan(60);
  });
  it("begins each lesson in the air, clear of sand and rock", () => { for (const id of LESSONS) expect(STARTS[id].up).toBeGreaterThan(30); });
});

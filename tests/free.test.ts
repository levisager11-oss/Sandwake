import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { freeRun, passBy, runStep } from "../src/run/run";
import { havensNear } from "../src/world/havens";
import { PACE } from "../src/world/storm";
import { placeAt } from "../src/world/day";

const hands = { x: 0, y: 0, beat: 0.4, fold: 0 }, at = placeAt(16.6);
const fly = (storm: boolean, seconds: number, before?: (f: Flight) => void) => {
  const f = createFlight(SPECS.heron, { x: at.x, y: 260, z: at.z, heading: 0.4, speed: 38 }), run = freeRun(f, storm), x = run.storm.x, z = run.storm.z;
  before?.(f);
  for (let i = 0; i < seconds * 120; i++) runStep(run, f, hands, 1 / 120);
  return { f, run, moved: Math.hypot(run.storm.x - x, run.storm.z - z) };
};

describe("a free flight", () => {
  it("has a storm that really comes on, if one wants it", () => {
    const { run, moved } = fly(true, 5);
    expect(run.time).toBeCloseTo(5, 1); expect(moved).toBeCloseTo(PACE * 5, 0); expect(run.ahead).toBeLessThan(1e6);
  });
  it("has none at all otherwise", () => {
    const { run, moved } = fly(false, 5);
    expect(moved).toBe(0); expect(run.ahead).toBe(1e9); expect(run.inside).toBe(0);
  });
  it("does not end with a crash, and nothing is counted as lost", () => {
    const { run } = fly(true, 6, (f) => { f.y = 0; f.vy = -60; });
    expect(run.end).toBeNull(); expect(run.hull).toBeGreaterThan(0.25);
  });
  it("has the havens nearest by in it, with a table one can stand on, and lets go of them again", () => {
    const [a, b] = havensNear(at.x, at.z, 20000), f = createFlight(SPECS.heron, { x: at.x, y: 260, z: at.z, heading: 0, speed: 38 }), run = freeRun(f, false);
    const bare = run.world.ground(a.x, a.z); passBy(run, a.table, b.table, f);
    expect(run.world.ground(a.table.x, a.table.z)).toBeCloseTo(a.table.top, 1); expect(run.world.ground(b.table.x, b.table.z)).toBeCloseTo(b.table.top, 1); expect(a.table.top).toBeGreaterThan(bare + 5);
    passBy(run, b.table, null, f); expect(run.world.ground(a.table.x, a.table.z)).toBeLessThan(a.table.top - 5); expect(run.goal).toBe(b.table);
  });
});

import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { freeRun, passBy, runStep } from "../src/run/run";
import { havensNear } from "../src/world/havens";
import { PACE } from "../src/world/storm";
import { placeAt } from "../src/world/day";
import { height } from "../src/world/dunes";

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
  it("still has tables that bear after a crash, in the other lands as well: the next aircraft is another one, the flight goes on (see `again` in app.ts)", () => {
    for (const [x, z, land] of [[0, 62000, "coast"], [-80000, 0, "salt"], [80000, 0, "black"], [0, -80000, "canyon"]] as const) {
      const h = havensNear(x, z, 40000).find((q) => q.land === land)!, on = (y: number): Flight => createFlight(SPECS.heron, { x: h.x, z: h.z, y: y + SPECS.heron.stand, heading: 0, speed: 0 }), none = { x: 0, y: 0, beat: 0, fold: 0 };
      const first = on(h.table.top + 30), run = freeRun(first, false, h.table), before = on(h.table.top + 0.2);
      for (let i = 0; i < 240; i++) runStep(run, before, none, 1 / 120);
      expect(before.y - before.spec.stand, land + ", before").toBeCloseTo(h.table.top, 0);
      // It has come down on the ground, far below the table, and another one sets out.
      first.y = height(h.x, h.z) + first.spec.stand; first.crashed = true;
      const next = on(h.table.top + 0.2);
      for (let i = 0; i < 240; i++) runStep(run, next, none, 1 / 120);
      expect(next.onSand, land + ": stands on the table after a crash").toBe(true); expect(next.y - next.spec.stand, land + ", after").toBeCloseTo(h.table.top, 0);
    }
  });
});

import { describe, expect, it } from "vitest";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { keepApart } from "../src/run/apart";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

const world = { ground: height, wind: windAt }, still = { x: 0, y: 0, beat: 0.4, fold: 0 };
describe("friends keep apart", () => {
  it("in the air: whoever drifts into the other is pressed aside, softly, and formation is left alone", () => {
    const at = (x: number, y: number, heading = 0) => createFlight(SPECS.heron, { x: 3000 + x, y: height(3000, -8000) + 200 + y, z: -8000, heading, speed: 40 });
    const a = at(0, 0, 0.06), b = at(16, 0, -0.06); let least = 99, most = 0;
    for (let i = 0; i < 120 * 6; i++) { const was = a.vx; keepApart(a, [b], 1 / 120); keepApart(b, [a], 1 / 120); most = Math.max(most, Math.abs(a.vx - was) * 120); step(a, still, world, 1 / 120); step(b, still, world, 1 / 120); least = Math.min(least, Math.hypot(Math.hypot(a.x - b.x, a.z - b.z) / 17, (a.y - b.y) / 5)); }
    /* (1: just room enough beside each other, or above.) */ expect(least).toBeGreaterThan(0.6); expect(most).toBeLessThan(40); expect(a.crashed || b.crashed).toBe(false);
    // Three metres beside the wingtip, or six above: nothing happens.
    for (const [x, y] of [[18.5, 0], [0, 6]]) { const c = at(0, 0), d = at(x, y), { vx, vy, vz } = c; keepApart(c, [d], 1 / 60); expect([c.vx, c.vy, c.vz]).toEqual([vx, vy, vz]); }
  });
  it("on a table: four that came down in one place stand beside each other, and none goes over the edge", () => {
    for (const kinds of [CRAFTS.slice(0, 4), ["lammer", "lammer", "fulmar", "lammer"] as const]) for (const [mx, mz] of [[0, 0], [20, 8], [-3, 24]]) {
      const all = kinds.map((k, i) => { const f = createFlight(SPECS[k], { x: mx + i * 0.3, y: 5, z: mz, heading: i, speed: 0 }); f.onSand = true; return f; }), table = { x: 0, z: 0, r: 34 };
      for (let i = 0; i < 120 * 15; i++) all.forEach((f) => keepApart(f, all.filter((o) => o !== f), 1 / 120, table));
      for (const f of all) { expect(Math.hypot(f.x, f.z)).toBeLessThan(27); for (const o of all) if (o !== f) expect(Math.hypot(f.x - o.x, f.z - o.z), kinds.join() + " " + mx).toBeGreaterThan(9); }
    }
  });
});

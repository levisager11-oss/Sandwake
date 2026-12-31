import { afterEach, describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { freeRun, runStep } from "../src/run/run";
import { lay, move, newMind, type Mind, type Waters } from "../src/run/whale";
import { height } from "../src/world/dunes";
import { calmed, swell } from "../src/world/swell";
import { nearSkin, whale as solid } from "../src/world/whale-body";
import { clear, deepSand, known } from "../src/world/whale-way";

const AT = { x: -4700, z: -33300 }, waters: Waters = { land: height, clear, deep: deepSand }, DT = 1 / 120;
while (!known(AT.x, AT.z, 1500, 1e4));
afterEach(() => { calmed(); solid.there = solid.lies = false; });
/** It leaps northwards, `t` seconds out of the sand already, and somebody flies at it from the side. */
function against(kind: (typeof CRAFTS)[number], t: number, side: 1 | -1, up: number): { hull: number; crashed: boolean; into: number; seconds: number } {
  const m: Mind = newMind({ ...AT, far: 3000, yard: 0, sun: false }, 5, AT.x, AT.z, 0); Object.assign(m, { mood: "bursts", been: 1.6 + t, leap: { x: AT.x, z: AT.z, way: 0, fast: 20, side: 1, swells: 1.6 } });
  const spec = SPECS[kind], f = createFlight(spec, { x: AT.x + side * 75, z: AT.z - 45, y: height(AT.x + side * 75, AT.z - 45) + spec.stand + up, heading: -side * Math.PI / 2, speed: 45 }), run = freeRun(f, false), near = { d: 0, nx: 0, ny: 0, nz: 0, vx: 0, vy: 0, vz: 0, s: 0 }, was = new Float64Array(solid.at.length); let into = 0; lay(m, 0, solid, swell, height, { leap: m.leap!, t });
  for (let n = 0; n < 5 * 120 && !f.crashed; n++) { move(m, waters, DT); was.set(solid.at); lay(m, 0, solid, swell, height, { leap: m.leap!, t: m.been - 1.6 }); for (let k = 0; k < was.length; k++) solid.moves[k] = (solid.at[k] - was[k]) / DT; runStep(run, f, { x: 0, y: f.above < 12 ? 0.5 : 0, beat: 1, fold: 0 }, DT); f.events.length = 0; if (solid.there) into = Math.max(into, -nearSkin(solid, f.x, f.y, f.z, near).d); }
  return { hull: run.hull, crashed: f.crashed, into, seconds: f.t };
}
describe("flying against it", () => {
  for (const kind of CRAFTS) it("throws a " + kind + " aside: it costs a little, never the aircraft, and nobody gets into its flesh", () => {
    let struck = 0; for (const t of [0.6, 1.4, 2.4, 3.4]) for (const side of [1, -1] as const) for (const up of [18, 30]) { const q = against(kind, t, side, up); if (q.hull < 0.995) struck++; expect(q.crashed, kind + " " + t + " " + side + " " + up).toBe(false); expect(q.hull).toBeGreaterThan(0.6); expect(q.into, "deep in its flank").toBeLessThan(4.5); }
    expect(struck, "some have flown against it").toBeGreaterThan(0);
  });
});

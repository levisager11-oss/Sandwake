import { describe, expect, it } from "vitest";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { backFrom, keepsOut, lidAt } from "../src/run/again";
import { newRun } from "../src/run/run";
import { windAt } from "../src/world/air";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { landAt, rimAt } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Where people crash in the canyon: flying into a wall. */
const crashes = (n: number): { x: number; z: number; heading: number }[] => {
  const out: { x: number; z: number; heading: number }[] = [];
  for (let k = 0; out.length < n; k++) {
    const a = rand2(k, 1, 77) * 6.283, q = 18000 * Math.sqrt(rand2(k, 2, 77)), x = Math.cos(a) * q, z = -80000 + Math.sin(a) * q, heading = rand2(k, 3, 77) * 6.283;
    if (landAt(x, z).land === "canyon" && wallNear(x, height(x, z) + 34, z, near) && near.d > 0 && near.d < 25 && near.nx * Math.sin(heading) - near.nz * Math.cos(heading) < -0.3) out.push({ x, z, heading });
  }
  return out;
};

describe("after a crash in the canyon", () => {
  const all = crashes(40), one = SPECS.heron;
  it("the next aircraft begins over the rim, with nothing ahead for a while", () => {
    for (const c of all) {
      const at = backFrom(c.x, c.z, c.heading), y = height(at.x, at.z) + at.up;
      expect(y).toBeGreaterThan(rimAt(at.x, at.z) + 40);
      for (let t = 0; t < 6; t += 0.1) expect(y - height(at.x + Math.sin(c.heading) * 40 * t, at.z - Math.cos(c.heading) * 40 * t)).toBeGreaterThan(one.stand + 15);
    }
  });
  it("and does not crash again while it flies by itself", () => {
    const again: string[] = [];
    all.slice(0, 15).forEach((c, k) => {
      const spec = SPECS[CRAFTS[k % CRAFTS.length]], at = backFrom(c.x, c.z, c.heading), f = createFlight(spec, { x: at.x, z: at.z, y: height(at.x, at.z) + spec.stand + at.up, heading: c.heading, speed: 40 }), ground = newRun(f, c.heading).world.ground;
      const world = { ground, wind: windAt }, lidded = { ground: (x: number, z: number) => lidAt(x, z, ground(x, z)), wind: windAt }, hands = { x: 0, y: 0, beat: 0, fold: 0 };
      for (let i = 0; i < 60 * 60 && !f.crashed; i++) step(f, autopilot(f, keepsOut(f) ? lidded : world, hands, nearestStone, c.heading), world, 1 / 60);
      if (f.crashed) again.push(`${CRAFTS[k % CRAFTS.length]} from ${c.x.toFixed(0)}, ${c.z.toFixed(0)} after ${f.t.toFixed(0)} s`);
    });
    expect(again).toEqual([]);
  }, 60000);
});

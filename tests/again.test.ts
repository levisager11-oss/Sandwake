import { describe, expect, it } from "vitest";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { backFrom, closeTo, keepsOut, lidAt } from "../src/run/again";
import { firstWay } from "../src/run/journey";
import { newRun } from "../src/run/run";
import { windAt } from "../src/world/air";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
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

describe("after a crash on a crazy way", () => {
  /** Somewhere between havens, in every land: there one has come down on the way from one to another. */
  const all = Array.from({ length: 60 }, (_, k) => { const [mx, mz] = [[0, 0], [-80000, 0], [80000, 0], [0, -80000], [0, 80000]][k % 5], hs = havensNear(mx, mz, 45000), h = hs[Math.floor(rand2(k, 1, 78) * hs.length)], a = rand2(k, 3, 78) * 6.283, q = 9000 * rand2(k, 2, 78); return { x: h.x + Math.cos(a) * q, z: h.z + Math.sin(a) * q }; });
  it("one begins about a minute before the nearest haven and flies straight at it, wherever one has come down", () => {
    for (const c of all) {
      const at = closeTo(c.x, c.z)!, to = havensNear(c.x, c.z, 30000).reduce((a, b) => Math.hypot(b.x - c.x, b.z - c.z) < Math.hypot(a.x - c.x, a.z - c.z) ? b : a), what = to.name + " " + to.land;
      expect(Math.hypot(at.x - to.x, at.z - to.z), what).toBeCloseTo(3000, 0); expect(firstWay(at.x, at.z, at.heading, true)!.to, what).toBe(to);
      nearestStone(at.x, height(at.x, at.z) + at.up, at.z, near); expect(near.d, what).toBeGreaterThan(40); expect(at.up).toBeGreaterThanOrEqual(70);
    }
  });
  it("and does not crash on the way there", () => {
    const down: string[] = [];
    all.slice(0, 25).forEach((c, k) => {
      const kind = CRAFTS[k % CRAFTS.length], spec = SPECS[kind], at = closeTo(c.x, c.z)!, f = createFlight(spec, { x: at.x, z: at.z, y: height(at.x, at.z) + spec.stand + at.up, heading: at.heading, speed: 40 }), ground = newRun(f, at.heading).world.ground, hands = { x: 0, y: 0, beat: 0, fold: 0 };
      const world = { ground, wind: windAt }, lidded = { ground: (x: number, z: number) => lidAt(x, z, ground(x, z)), wind: windAt };
      for (let i = 0; i < 60 * 40 && !f.crashed; i++) step(f, autopilot(f, keepsOut(f) ? lidded : world, hands, nearestStone, at.heading), world, 1 / 60);
      if (f.crashed) down.push(`${kind} from ${c.x.toFixed(0)}, ${c.z.toFixed(0)} after ${f.t.toFixed(0)} s`);
    });
    expect(down).toEqual([]);
  }, 90000);
});

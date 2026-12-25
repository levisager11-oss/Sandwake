import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, sizeOf, type Craft } from "../src/flight/spec";
import { newRun, runStep } from "../src/run/run";
import { height } from "../src/world/dunes";

interface Tale { stands: boolean; broke: boolean; took: number; slid: number; harm: number; f: Flight }
/** Glides in over the dunes from `k`, a different place and direction each, and does what `hands` says. */
function fly(c: Craft, k: number, hands: (f: Flight, t: number) => Partial<Controls>, seconds = 60): Tale {
  const x = 2579 + k * 611, z = -30152 + k * 877, h = k * 1.1, f = createFlight(SPECS[c], { x, z, y: height(x, z) + SPECS[c].stand + 40, heading: h, speed: 45 }), run = newRun(f, h, 1, 9000);
  let t = 0, down = -1, dx = 0, dz = 0;
  while (t < seconds && !run.end && !(f.onSand && f.rest > 0.9)) {
    runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0, ...hands(f, t) }, 1 / 120); t += 1 / 120;
    if (f.onSand && down < 0) { down = t; dx = f.x; dz = f.z; }
  }
  return { stands: f.onSand && f.rest > 0.9, broke: f.crashed, took: t - down, slid: Math.hypot(f.x - dx, f.z - dz), harm: 1 - run.hull, f };
}

describe("setting down anywhere on the sand", () => {
  for (const c of CRAFTS) it("the " + SPECS[c].name + " stands after gliding in and pulling up, wherever it is", () => {
    const all = Array.from({ length: 16 }, (_, k) => fly(c, k, (f) => ({ y: f.onSand || f.above < 16 * sizeOf(f.spec) ? 0.8 : -0.12 }))), good = all.filter((q) => q.stands);
    expect(all.filter((q) => q.broke).length).toBeLessThan(2);
    expect(good.length).toBeGreaterThan(13);
    expect(good.reduce((a, q) => a + q.took, 0) / good.length).toBeLessThan(5);
    expect(good.reduce((a, q) => a + q.harm, 0) / good.length).toBeLessThan(0.03);
  });
  it("does not take the stick from somebody who only hops over a crest, climbs with beats or dives", () => {
    for (const k of [1, 4, 7, 11]) {
      const hop = fly("heron", k, (f, t) => ({ y: t % 3 < 0.5 ? 0.7 : 0.05, beat: t % 3 > 1 ? 1 : 0 }), 20), climb = fly("heron", k, () => ({ y: 0.6, beat: 1 }), 12);
      expect(hop.f.onSand).toBe(false); expect(climb.f.onSand).toBe(false); expect(climb.f.above).toBeGreaterThan(60);
    }
  });
});

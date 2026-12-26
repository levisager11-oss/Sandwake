import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { newRun, runStep } from "../src/run/run";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import { nearest, type Near } from "../src/world/rocks";

// (Found on the plateau of the canyon: wherever the ground lies a little lower than the rim, the open air over it was taken for the inside of its walls.)
describe("over open ground there is no rock", () => {
  const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, LANDS: Record<string, [number, number, number, number]> = { dunes: [0, 0, 50000, 50000], salt: [-80000, 0, 44000, 44000], black: [80000, 0, 44000, 44000], canyon: [0, -80000, 44000, 44000], coast: [0, 51000, 44000, 7000], "far canyons": [0, -170000, 90000, 60000] };
  for (const [land, [mx, mz, w, h]] of Object.entries(LANDS)) it("in the " + land, () => {
    const wrong: string[] = [];
    for (let k = 0; k < 4000; k++) {
      const x = mx + w * (rand2(k, 1, 881) - 0.5), z = mz + h * (rand2(k, 2, 881) - 0.5), y = height(x, z);
      for (const up of [2, 8, 20]) { if (nearest(x, y + up, z, near).d < 6) continue; nearestStone(x, y + up, z, near); if (near.d < -3) { wrong.push(`${Math.round(x)},${Math.round(z)} up ${up}: ${near.d.toFixed(0)}`); break; } }
    }
    expect(wrong.length, wrong.slice(0, 5).join(" | ")).toBe(0);
  });
  it("and one can fly low there", () => {
    for (const [x, z] of [[2965, -74667], [9153, -76545], [1314, -77003], [-1176, -68303]]) for (const up of [4, 12]) {
      const f = createFlight(SPECS.heron, { x, z, y: height(x, z) + SPECS.heron.stand + up, heading: 1, speed: 40 }), r = newRun(f, 1, 1, 5000);
      for (let i = 0; i < 24; i++) { const { x: px, z: pz } = f; runStep(r, f, { x: 0, y: 0.1, beat: 1, fold: 0 }, 1 / 120); expect(Math.hypot(f.x - px, f.z - pz)).toBeLessThan(1); } expect(r.end).toBe(null); expect(r.hull).toBe(1);
    }
  });
});

import { describe, expect, it } from "vitest";
import { comesTo } from "../src/run/comes";
import { height } from "../src/world/dunes";
import { crackAt, floorAt, landAt, type Land } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { flow } from "../src/world/tide";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, MIDDLE: Record<Land | "dunes", [number, number]> = { dunes: [3000, -8000], salt: [-78000, 2000], black: [80000, 2000], canyon: [0, -80000], coast: [0, 53000] };
describe("where one comes to after a crash", () => {
  for (const [land, [mx, mz]] of Object.entries(MIDDLE)) it("in the " + land + ": near the wreck, not nearer to the storm, where one can stand, walk and be fetched", () => {
    flow(9); let none = 0; const told: string[] = [];
    for (let k = 0; k < 60; k++) {
      const x = mx + 24000 * (rand2(k, 1, 77) - 0.5), z = mz + (land === "coast" ? 9000 : 24000) * (rand2(k, 2, 77) - 0.5), storm = 6.28 * rand2(k, 3, 77), at = comesTo(x, z, storm);
      if (!at) { none++; if (land !== "coast") told.push(Math.round(x) + "," + Math.round(z)); else expect(floorAt(x, z, height(x, z))).toBe("sea"); continue; }
      const y = height(at.x, at.z), dx = at.x - x, dz = at.z - z; expect(Math.hypot(dx, dz)).toBeLessThanOrEqual(301); expect(Math.hypot(dx, dz)).toBeGreaterThan(29); expect(dx * Math.sin(storm) - dz * Math.cos(storm)).toBeGreaterThan(-1.5);
      nearestStone(at.x, y + 1.5, at.z, near); expect(near.d > 6 || Math.hypot(near.nx, near.nz) < 0.7).toBe(true); expect(["sea", "water"]).not.toContain(floorAt(at.x, at.z, y) === "water" && landAt(at.x, at.z).land === "salt" ? "salt" : floorAt(at.x, at.z, y)); { const c = crackAt(at.x, at.z); expect(c.hot < 0.3 || c.far > 8).toBe(true); }
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; expect(Math.abs(height(at.x + 10 * Math.sin(a), at.z - 10 * Math.cos(a)) - y) / 10, land + " " + k).toBeLessThan(0.57); }
    }
    expect(told).toEqual([]); if (land === "coast") expect(none).toBeLessThan(50);
  });
});

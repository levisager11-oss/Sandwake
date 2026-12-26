import { describe, expect, it } from "vitest";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { fallNear } from "../src/world/falls-site";
import { BOW, canyon, cutAt, GORGES, landAt, ledges, ofWide, rimAt, SHELF, throughBoth } from "../src/world/lands";
import { rand2 } from "../src/world/noise";

const into = (x: number, z: number, k: 0 | 1): number => { const c = cutAt(x, z, k); return (c.off - c.wide) / GORGES[k].wall; };
/** Places that stand in the walls of both kinds of gorge. */
function spurs(many: number, seed: number): [number, number][] {
  const found: [number, number][] = [];
  for (let k = 0; found.length < many && k < 400000; k++) { const x = (rand2(k, 1, seed) - 0.5) * 40000, z = -58000 - 40000 * rand2(k, 2, seed), u = into(x, z, 0); if (u > 0.02 && u < 1 && landAt(x, z).share >= 1) { const v = into(x, z, 1); if (v > 0.02 && v < 1 && !fallNear(x, z, 450)) found.push([x, z]); } }
  return found;
}

describe("a spur between two gorges", () => {
  const places = spurs(500, 611);
  it("is round, and no ridge as sharp as a knife", () => {
    expect(places.length).toBe(500); let knives = 0, before = 0;
    // (Straight across it, whichever way that is: lower on both sides by as much as a wall falls in six metres.)
    const sharp = (h: (x: number, z: number) => number, x: number, z: number): boolean => { const own = h(x, z); for (let k = 0; k < 8; k++) { const c = Math.cos(k * Math.PI / 8) * 6, s = Math.sin(k * Math.PI / 8) * 6; if (own - h(x + c, z + s) > 9 && own - h(x - c, z - s) > 9) return true; } return false; };
    for (const [x, z] of places) { if (sharp((a, b) => canyon(a, b), x, z)) knives++; if (sharp((a, b) => canyon(a, b, 1, true), x, z)) before++; }
    expect(before).toBeGreaterThan(8); expect(knives).toBe(0);
  });
  it("goes over into the walls of both without a step", () => {
    for (const u of [0.1, 0.5, 0.9, 1.2]) { expect(throughBoth(u, BOW)).toBeCloseTo(u, 6); expect(throughBoth(BOW, u)).toBeCloseTo(u, 6); expect(ofWide(u, BOW - 1e-9)).toBeCloseTo(1, 6); expect(ofWide(BOW - 1e-9, u)).toBeCloseTo(0, 6); }
    // (And on the floor of the wide gorge nothing is different: its river runs on.)
    for (const v of [-0.5, 0.2, 0.9]) { expect(ofWide(-0.01, v)).toBe(1); expect(throughBoth(-0.01, v)).toBeLessThan(0); expect(ledges(throughBoth(-0.01, v), SHELF)).toBe(0); }
    for (const [x, z] of places) for (const [a, b] of [[0.2, 0], [0, 0.2]]) expect(Math.abs(height(x + a, z + b) - height(x, z))).toBeLessThan(3);
  });
  it("stops one where one sees it", () => {
    const out = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let seen = 0, wrong = 0;
    for (const [x, z] of places) {
      const ground = height(x, z); if (ground > rimAt(x, z) - 8 || ground < 60) continue; seen++;
      expect(wallNear(x, ground + 6, z, out), "over the ground").toBe(true); expect(out.d).toBeGreaterThan(0); const far = out.d;
      expect(wallNear(x, ground - 6, z, out), "in the ground").toBe(true); expect(out.d).toBeLessThan(0);
      // Its way out leads out. (But for a few places in a bay, where another side of it comes nearer.)
      expect(wallNear(x, ground + 6, z, out)).toBe(true); const { nx, nz } = out; if (wallNear(x + nx * 3, ground + 6, z + nz * 3, out) && out.d < far) wrong++;
    }
    expect(seen).toBeGreaterThan(200); expect(wrong / seen).toBeLessThan(0.02);
  });
});

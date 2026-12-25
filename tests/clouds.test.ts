import { describe, expect, it } from "vitest";
import { clearAt, cloudUniforms, moveClouds, paintClouds, sparse } from "../src/render/clouds";

describe("the clouds", () => {
  it("are painted without a seam and use the whole range", () => {
    const map = paintClouds(), n = Math.sqrt(map.length / 4);
    let least = 255, most = 0, seam = 0, inside = 0;
    for (let j = 0; j < n; j++) {
      const at = (i: number): number => map[(j * n + i) * 4];
      for (let i = 0; i < n; i++) { least = Math.min(least, at(i)); most = Math.max(most, at(i)); }
      seam += Math.abs(at(0) - at(n - 1)); inside += Math.abs(at(100) - at(99));
    }
    expect(least).toBeLessThan(6); expect(most).toBeGreaterThan(249);
    expect(seam / n).toBeLessThan(inside / n * 2.5 + 4);
  });

  it("leave most of the desert in the sun at every hour, and never all of it", () => {
    for (let hour = 0; hour < 24; hour += 1.5) {
      moveClouds(hour, { x: 0, z: 0 });
      let shaded = 0, n = 0;
      for (let x = -13000; x < 13000; x += 650) for (let z = -13000; z < 13000; z += 650) { n++; if (clearAt(x, 100, z, { x: 0.5, y: 0.6, z: 0.6 }) < 0.7) shaded++; }
      expect(shaded / n, "at " + hour).toBeGreaterThan(0.01);
      expect(shaded / n, "at " + hour).toBeLessThan(0.5);
      expect(sparse(hour)).toBeGreaterThan(0.4);
    }
  });

  it("do not leap at midnight, nor when the scene's zero point moves", () => {
    const lamp = { x: 0.3, y: 0.8, z: 0.5 }, at = (hour: number, origin = { x: 0, z: 0 }): number => { moveClouds(hour, origin); return clearAt(4100, 80, -2300, lamp); };
    expect(Math.abs(at(23.9999) - at(0.0001))).toBeLessThan(0.02);
    expect(at(15, { x: 4096, z: -1024 })).toBeCloseTo(at(15), 5);
    const u = cloudUniforms.uCloud.value;
    expect(u.x).toBeGreaterThanOrEqual(0); expect(u.x).toBeLessThan(1);
  });
});

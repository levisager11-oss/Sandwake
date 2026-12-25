import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { layBare, placesNear } from "../src/world/places";
import { islandsNear } from "../src/world/rocks";

const all = <T>(g: Generator<undefined, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };

describe("what the storm lays bare", () => {
  it("lies within a walk, on level sand, clear of rock, and stays", () => {
    let some = 0;
    for (let k = 0; k < 24; k++) {
      const x = 3000 * k - 20000, z = 1700 * k, p = all(layBare(x, z, (k * 0.377) % 1));
      if (!p) continue;
      some++;
      const far = Math.hypot(p.x - x, p.z - z); expect(far).toBeGreaterThan(105); expect(far).toBeLessThan(245);
      for (const is of islandsNear(p.x, p.z, 900)) expect(Math.hypot(is.x - p.x, is.z - p.z)).toBeGreaterThan(is.size + 59);
      expect(Math.abs(height(p.x + 6, p.z) - height(p.x - 6, p.z)) / 12).toBeLessThan(0.35);
      expect(placesNear(x, z, 300, true)).toContain(p); expect(p.finds.length).toBeGreaterThan(0);
    }
    expect(some).toBeGreaterThan(15);
  }, 60000);
});

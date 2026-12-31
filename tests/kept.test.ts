import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { keptLand } from "../src/world/kept";
import { hypot } from "../src/world/length";

describe("heights that are remembered on a net", () => {
  it("are those of the ground, and hardly any of them is worked out twice", () => {
    let asked = 0; const land = keptLand((x, z) => { asked++; return height(x, z); }, 1.25, 128); let most = 0, sum = 0, n = 0;
    // (Round something as long as the whale that goes on by half a metre with every picture.)
    for (let picture = 0; picture < 60; picture++) for (let k = 0; k < 500; k++) { const a = k * 2.399963, r = Math.sqrt(k / 500) * 52, x = -4700 + Math.sin(a) * r, z = -33300 - picture * 0.45 + Math.cos(a) * r, off = Math.abs(land(x, z) - height(x, z)); most = Math.max(most, off); sum += off; n++; }
    expect(most).toBeLessThan(0.35); expect(sum / n).toBeLessThan(0.02); expect(asked).toBeLessThan(n / 3);
  });
  it("are found again far away and on the other side of zero, and never taken for each other", () => {
    const flat = keptLand((x, z) => x * 0.5 - z * 0.25, 2, 16); for (const [x, z] of [[0.3, -0.7], [32.3, -0.7], [-31.7, -32.7], [-41000.5, 38000.25], [0.3, -0.7]]) expect(flat(x, z)).toBeCloseTo(x * 0.5 - z * 0.25, 1);
  });
  it("a length is a length", () => { expect(hypot(3, 4)).toBe(5); expect(hypot(2, 3, 6)).toBe(7); expect(hypot(0, 0, 0)).toBe(0); });
});

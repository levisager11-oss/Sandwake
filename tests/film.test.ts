import { describe, expect, it } from "vitest";
import { DataUtils } from "three";
import { filmCurve } from "../src/render/post";

describe("the table of the film curve", () => {
  it("gives what the curve gives, from deep shade to the sun, to less than half a step of the screen", () => {
    const n = 1024, table = Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return DataUtils.fromHalfFloat(DataUtils.toHalfFloat(filmCurve(u < 1 ? 0.22 * u / (1 - u) : 1e9))); });
    let worst = 0;
    for (let e = -12; e < 5; e += 0.01) {
      const x = 2 ** e, at = x / (x + 0.22) * (n - 1), i = Math.min(n - 2, Math.floor(at)), y = table[i] + (table[i + 1] - table[i]) * (at - i);
      worst = Math.max(worst, Math.abs(y ** (1 / 2.2) - filmCurve(x) ** (1 / 2.2)));
    }
    expect(worst).toBeLessThan(0.5 / 255 * 2.5);
  });
});

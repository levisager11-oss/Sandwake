import { describe, expect, it } from "vitest";
import { later, nextStart, pace, STARTS } from "../src/world/day";

describe("the day", () => {
  it("takes about 20 minutes, and the night less than the day", () => {
    let h = 15, t = 0, dark = 0, wrapped = false;
    while (!(wrapped && h >= 15)) {
      const n = later(h, 1 / 60);
      if (n < h) wrapped = true;
      if (n < 6 || n > 18) dark += 1 / 60;
      h = n; t += 1 / 60;
    }
    expect(t / 60).toBeGreaterThan(18.5);
    expect(t / 60).toBeLessThan(21.5);
    expect(dark / 60).toBeLessThan(8.5);
    expect(dark / 60).toBeGreaterThan(5);
  });

  it("never jumps and never stands still", () => {
    for (let h = 0; h < 24; h += 0.05) {
      expect(pace(h)).toBeGreaterThan(0.01);
      expect(Math.abs(pace(h) - pace((h + 0.05) % 24))).toBeLessThan(0.002);
    }
  });

  it("begins every flight at another hour than the last three", () => {
    let past: number[] = [];
    const seen = new Set<number>();
    for (let i = 0; i < 200; i++) {
      const h = nextStart(past, (i * 0.618) % 1);
      expect(past.slice(-3)).not.toContain(h);
      past = [...past, h]; seen.add(h);
    }
    expect(past[0]).toBe(STARTS[0]);
    expect(seen.size).toBe(STARTS.length);
  });
});

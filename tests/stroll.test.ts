import { describe, expect, it } from "vitest";
import { createStroll } from "../src/input/stroll";

describe("two thumbs on foot", () => {
  it("the left one walks, and runs when pushed right out", () => {
    const s = createStroll();
    s.down(1, 100, 200, 750); s.move(1, 100, 170);
    expect(s.y).toBeGreaterThan(0.2); expect(s.y).toBeLessThan(0.7); expect(s.run).toBe(false); expect(Math.abs(s.x)).toBeLessThan(1e-9);
    s.move(1, 100, 130); expect(s.y).toBeCloseTo(1, 5); expect(s.run).toBe(true);
    s.move(1, 160, 130 + 60); expect(s.x).toBeGreaterThan(0.3);
    s.up(1); expect([s.x, s.y, s.run]).toEqual([0, 0, false]);
  });
  it("the right one looks round: to the right and up are more", () => {
    const s = createStroll();
    s.down(2, 500, 200, 750); for (let i = 1; i <= 30; i++) { s.tick(1 / 60); s.move(2, 500 + i * 6, 200 - i * 2); }
    expect(s.turn).toBeGreaterThan(0.8); expect(s.turn).toBeLessThan(1.2); expect(s.tilt).toBeGreaterThan(0.2); expect(s.holds).toBe(false);
  });
  it("lying still it holds on, even with the tremble of a real thumb, and lets go when lifted or moved away", () => {
    const s = createStroll();
    s.down(2, 500, 200, 750); s.tick(0.05); expect(s.holds).toBe(false);
    for (let i = 0; i < 60; i++) { s.tick(1 / 60); s.move(2, 500 + (i % 2) * 0.4, 200); } expect(s.holds).toBe(true);
    s.move(2, 540, 200); expect(s.holds).toBe(false);
    for (let i = 0; i < 20; i++) s.tick(1 / 60); expect(s.holds).toBe(true);
    s.up(2); expect(s.holds).toBe(false);
  });
  it("both at once, and a third finger changes nothing", () => {
    const s = createStroll();
    s.down(1, 100, 200, 750); s.down(2, 600, 200, 750); s.down(3, 620, 100, 750);
    s.move(1, 100, 130); s.move(3, 700, 100); expect(s.y).toBe(1); expect(s.turn).toBe(0);
    s.clear(); expect(s.steer).toBeNull(); expect(s.hand).toBeNull();
  });
});

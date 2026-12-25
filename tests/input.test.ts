import { describe, expect, it } from "vitest";
import { createTouch, curve, PULL, REACH } from "../src/input/stick";

const W = 800;
describe("two thumbs", () => {
  it("steers with the left one from wherever it lands", () => {
    const t = createTouch();
    t.down(1, 120, 300, W);
    expect(t.controls).toMatchObject({ x: 0, y: 0, beat: 0 });
    t.move(1, 120 + REACH, 300);
    expect(t.controls.x).toBeCloseTo(1, 5);
    t.move(1, 120 + REACH, 300 - REACH);
    expect(Math.hypot(t.controls.x, t.controls.y)).toBeLessThanOrEqual(1.001);
    expect(t.controls.y).toBeGreaterThan(0.4);
    t.up(1);
    expect(t.controls).toMatchObject({ x: 0, y: 0 });
  });

  it("beats with the right one, folds when pulled down, beats again when pushed back, glides when let go", () => {
    const t = createTouch();
    t.down(2, 600, 200, W);
    expect(t.controls).toMatchObject({ beat: 1, fold: 0 });
    t.move(2, 603, 200 + PULL);
    expect(t.controls).toMatchObject({ beat: 0, fold: 1 });
    t.move(2, 603, 200 + PULL - 6); // a trembling thumb changes nothing
    expect(t.controls.fold).toBe(1);
    t.move(2, 603, 204);
    expect(t.controls).toMatchObject({ beat: 1, fold: 0 });
    t.up(2);
    expect(t.controls).toMatchObject({ beat: 0, fold: 0 });
  });

  it("does both at once, and a third finger changes nothing", () => {
    const t = createTouch();
    t.down(1, 100, 100, W); t.down(2, 700, 100, W); t.move(1, 60, 100);
    t.down(3, 650, 50, W); t.move(3, 650, 300); t.up(3);
    expect(t.controls.x).toBeLessThan(-0.3);
    expect(t.controls).toMatchObject({ beat: 1, fold: 0 });
  });

  it("answers at once when the thumb turns back from far out, if the stick follows it", () => {
    const t = createTouch(); t.trails = true;
    t.down(1, 100, 300, W); t.move(1, 380, 300); t.move(1, 380 - REACH * 1.6, 300);
    expect(t.controls.x).toBeLessThan(-0.2);
  });
  it("stays where it was first touched otherwise, however far the thumb goes", () => {
    const t = createTouch(); t.down(1, 100, 200, 800); t.move(1, 320, 90);
    expect(t.steer).toMatchObject({ x0: 100, y0: 200 }); expect(Math.hypot(t.controls.x, t.controls.y)).toBeGreaterThan(0.8);
    t.move(1, 100, 200); expect(t.controls).toMatchObject({ x: 0 }); expect(t.controls.y).toBeCloseTo(0);
  });

  it("lets go of everything", () => {
    const t = createTouch();
    t.down(1, 100, 100, W); t.move(1, 160, 60); t.down(2, 700, 100, W);
    t.clear();
    expect(t.controls).toEqual({ x: 0, y: 0, beat: 0, fold: 0 });
    t.move(1, 10, 10);
    expect(t.controls.x).toBe(0);
  });

  it("is calm in the middle and full at the edge", () => {
    expect(curve(0.05)).toBe(0);
    expect(curve(0.3)).toBeLessThan(0.3);
    expect(curve(1)).toBe(1);
    expect(curve(-0.5)).toBe(-curve(0.5));
  });
});

import { describe, expect, it } from "vitest";
import { createAim } from "../src/input/aim";

describe("where the mouse points", () => {
  it("adds up what the mouse moves, goes round, and never quite over the top", () => { const a = createAim(); a.move(100, -50, 0.002); expect(a.yaw).toBeCloseTo(0.2); expect(a.pitch).toBeCloseTo(0.1); a.move(0, -5000, 0.002); expect(a.pitch).toBe(1.25); a.reset(3, 0); a.move(200, 0, 0.002); expect(a.yaw).toBeCloseTo(3.4 - 2 * Math.PI); });
  it("turns on at the rim of the window, stands still inside of it, and stops when the mouse has left", () => { const a = createAim(); a.edge({ x: 0.8, y: 0.5 }, 1); expect(a.yaw).toBe(0); expect(a.pitch).toBe(0); a.edge({ x: 1, y: 0 }, 0.5); expect(a.yaw).toBeGreaterThan(0.4); const was = a.yaw; a.edge(null, 5); expect(a.yaw).toBe(was); a.edge({ x: 0, y: -1 }, 0.5); expect(a.pitch).toBeLessThan(-0.2); });
  it("stays before one in the cabin", () => { const a = createAim(); a.reset(2, 0); a.within(1, 0.6); expect(a.yaw).toBeCloseTo(1.6); a.reset(-3.1, 0); a.within(3.1, 0.6); expect(a.yaw).toBeCloseTo(-3.1); });
});

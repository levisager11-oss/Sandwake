import { afterEach, describe, expect, it, vi } from "vitest";
import { stepped } from "../src/inside/stepped";

describe("what is made in steps", () => {
  afterEach(() => { vi.restoreAllMocks(); });
  /** Every step takes so long (ms). */
  function slow(ms: number[], waits = -1): Generator<unknown, string> { let t = 0; vi.spyOn(performance, "now").mockImplementation(() => t); return (function* () { for (let k = 0; k < ms.length; k++) { t += ms[k]; yield k === waits; } return "done"; })(); }
  const pictures = (g: Generator<unknown, string>, ms: number): number => { for (let n = 1; ; n++) { if (stepped(g, ms)?.value === "done") return n; } };
  it("does as many as fit, never one that would hardly be done in time", () => { expect(pictures(slow(Array(12).fill(1)), 4)).toBe(4); expect(pictures(slow(Array(5).fill(3)), 4)).toBe(6); expect(pictures(slow([9, 9]), 4)).toBe(3); });
  it("does not go round in circles while it waits for a file", () => { const g = slow([0, 0, 0], 1); expect(stepped(g, 4)).toBe(null); expect(stepped(g, 4)).toEqual({ value: "done" }); });
});

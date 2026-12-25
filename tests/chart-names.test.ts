import { describe, expect, it } from "vitest";
import { turned } from "../src/ui/map-marks";

describe("a name on the chart", () => {
  const side = (signs: [number, number][], px = 400): boolean => turned(px, 200, 15, 60, 900, 1, [[px, 200], ...signs]);
  it("stands to the right of its sign, as long as there is room", () => { expect(side([])).toBe(false); expect(side([], 850)).toBe(true); });
  it("goes to the left if it would lie over another sign, and stays if it would there as well", () => {
    expect(side([[440, 205]])).toBe(true); expect(side([[440, 205], [360, 195]])).toBe(false); expect(side([[440, 240]])).toBe(false);
    // Too near to the left end of the chart there is no choice.
    expect(side([[80, 205]], 50)).toBe(false);
  });
});

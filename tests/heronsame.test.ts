import { describe, expect, it } from "vitest";
import { ride } from "./heronride";
import before from "./heronride.json";

describe("the Heron", () => {
  // The owner tuned it by hand and loves it. The numbers were taken before there were other aircraft.
  it("flies number for number as it did when it was the only one", () => {
    const now = ride();
    expect(now.length).toBe(before.length);
    now.forEach((row, i) => { expect(row.length).toBe(before[i].length); row.forEach((v, k) => expect(Math.abs(v - before[i][k]), `row ${i}, number ${k}`).toBeLessThan(1e-7 * Math.max(1, Math.abs(v)))); });
  });
});

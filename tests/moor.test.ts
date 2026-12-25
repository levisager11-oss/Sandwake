import { describe, expect, it } from "vitest";
import { fast, gnaws, left, make, moorStep, newMoor, RAGES, REGAINS, ROPES, THINS, tied } from "../src/run/moor";
import { dice } from "../src/render/craft/paint";

/** Lets the storm roll over somebody who has driven `pegs` and makes fast again what tears after `slow` seconds each (Infinity: never). */
function ride(pegs: number, slow: number, seed: number, lee = 0) {
  const m = newMoor(lee), roll = dice(seed); for (let k = 0; k < pegs; k++) make(m, k);
  let hull = 1, torn = 0, t = seed * 10, busy = 0;
  while (left(m) > 0 && hull > 0) {
    hull -= moorStep(m, left(m), t, roll(), 1 / 60); t += 1 / 60;
    if (m.torn >= 0) torn++;
    const k = m.ropes.indexOf("loose");
    if (k >= 0 && (busy += 1 / 60) > slow) { make(m, k); busy = 0; } else if (k < 0) busy = 0;
  }
  return { hull, torn, m };
}
const mean = (n: number, f: (seed: number) => number): number => Array.from({ length: n }, (_, i) => f(i + 1)).reduce((a, b) => a + b, 0) / n;

describe("tied down in the storm", () => {
  it("four ropes and quick hands bring one through nearly whole, with a few that tear", () => {
    const all = Array.from({ length: 40 }, (_, i) => ride(4, 5 + REGAINS, i + 1));
    expect(Math.min(...all.map((q) => q.hull))).toBeGreaterThan(0.5);
    expect(mean(40, (s) => ride(4, 5 + REGAINS, s).hull)).toBeGreaterThan(0.8);
    const torn = mean(40, (s) => ride(4, 5 + REGAINS, s).torn); expect(torn).toBeGreaterThan(2.2); expect(torn).toBeLessThan(6);
  });
  it("whoever ties it and then only watches pays for it", () => {
    const idle = mean(40, (s) => ride(4, Infinity, s).hull), busy = mean(40, (s) => ride(4, 6, s).hull);
    expect(idle).toBeLessThan(busy - 0.25);
  });
  it("two ropes are much worse than four, and none is the end", () => {
    expect(mean(40, (s) => ride(2, 6, s).hull)).toBeLessThan(mean(40, (s) => ride(4, 6, s).hull) - 0.3);
    expect(ride(0, 6, 3).hull).toBeLessThanOrEqual(0); expect(gnaws(ROPES)).toBe(0);
  });
  it("behind a rock less tears", () => { expect(mean(40, (s) => ride(4, 6, s, 1).torn)).toBeLessThan(0.6 * mean(40, (s) => ride(4, 6, s).torn)); });
  it("it rages about a minute and then thins out", () => {
    const m = newMoor(); let t = 0; while (left(m) > 0) { moorStep(m, 1, t, 1, 1 / 60); t += 1 / 60; }
    expect(t).toBeCloseTo(RAGES + THINS, 0); expect(tied(m)).toBe(false); make(m, 2); expect(tied(m)).toBe(true); expect(fast(m)).toBe(1);
  });
});

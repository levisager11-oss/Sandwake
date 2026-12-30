// The bucket wheel over the well in the dunes: what one sees of it while one turns it, long before it has brought up what lies at the bottom.
import { expect, it } from "vitest";
import { LAST, MEETS, newWheel, turnWheel } from "../src/inside/dunes/wheel";

it("water comes round the well past whoever turns the wheel, before the last bucket is up; and stays there when nobody turns any more", () => {
  const w = newWheel(); let past = 0, up = 0, t = 0; while (!up && t < 60) { t += 1 / 60; if (turnWheel(w, true, 1 / 60) === "brings") up = t; if (!past && w.came > MEETS / 2) past = t; }
  expect(w.poured).toBe(LAST); expect(up).toBeLessThan(26); expect(past).toBeGreaterThan(6); expect(past).toBeLessThan(up - 4); expect(w.came).toBeCloseTo(MEETS, 1); expect(w.fills).toBeGreaterThan(0.8);
  for (let i = 0; i < 60 * 30; i++) turnWheel(w, false, 1 / 60); expect(w.fills).toBeLessThan(0.05); expect(w.came).toBeCloseTo(MEETS, 1);
});

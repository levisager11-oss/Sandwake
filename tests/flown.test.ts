import { describe, expect, it } from "vitest";
import { FULMAR, HERON, LAMMER, RAIDER, SHRIKE, SWIFT, type Spec } from "../src/flight/spec";
import { flown, HANDS } from "./flown";
import before from "./flown.json";

const ALL: Record<keyof typeof before, Spec> = { heron: HERON, swift: SWIFT, lammer: LAMMER, shrike: SHRIKE, fulmar: FULMAR, raider: RAIDER };
describe("the five there were before the Kestrel, and what the raiders fly", () => {
  // Taken on 2026-12-30, before one of them learnt to stand still in the air: eighty seconds with each pair of hands.
  for (const [name, spec] of Object.entries(ALL)) for (const hand of Object.keys(HANDS)) it(`the ${name}, ${hand}: number for number as it was`, () => {
    const now = flown(spec, hand), was = (before as Record<string, Record<string, number[][]>>)[name][hand];
    expect(now.length).toBe(was.length);
    now.forEach((row, i) => { expect(row.length).toBe(was[i].length); row.forEach((v, k) => expect(Math.abs(v - was[i][k]), `row ${i}, number ${k}`).toBeLessThan(1e-7 * Math.max(1, Math.abs(v)))); });
  });
});

// The way with one claw is the game as it was before there were dangers: number for number as ways-before.ts wrote it down on the day before.
import { describe, expect, it } from "vitest";
import { dayOf } from "../src/run/day";
import { ways } from "../src/run/journey";
import before from "./ways-before.json";
import { flown, line, opens, opensOf, rest, shared, sum, walks } from "./ways-before";

const kept = before as { sums: string[]; lines: string[]; journeys: { kind: "heron"; seed: number; legs: string[] }[]; days: { id: string; legs: string[] }[]; groups: { seed: number; legs: string[] }[] };

describe("the safe way is the game as it was", () => {
  it("two hundred journeys of twelve legs find the same ways, storm, raiders, cargo and pay", () => {
    let row: string[] = []; const lines: string[] = [];
    for (const { seed, leg, j, list } of walks(ways)) {
      row.push(list.map((w) => sum(line(w) + rest(j.seed, leg, w))).join(","));
      if (seed <= 6) lines.push(seed + " " + leg + ": " + list.map((w) => line(w) + " = " + rest(j.seed, leg, w)).join("; "));
      if (leg === 12) { if (seed === 6) expect(lines).toEqual(kept.lines); expect(row.join(" "), "journey " + seed).toBe(kept.sums[seed - 1]); row = []; }
    }
  }, 120000);
  it("whole journeys through the course, always the most open way", () => {
    for (const { kind, seed, legs } of kept.journeys) expect(flown(kind, seed, opens), kind + " " + seed).toEqual(legs);
  }, 60000);
  it("days before the ways changed stay as they were, whatever one chooses", () => {
    for (const { id, legs } of kept.days) expect(flown(dayOf(id).craft, 1, (list, leg) => list[leg % list.length], 7, dayOf(id)), id).toEqual(legs);
  }, 60000);
  it("friends: the same legs, leads and great loads", () => {
    for (const { seed, legs } of kept.groups) expect(shared(seed, opensOf), "group " + seed).toEqual(legs);
  }, 60000);
});

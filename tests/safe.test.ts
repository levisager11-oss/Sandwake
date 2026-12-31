// The way with one claw is the game as it was before there were dangers: number for number as ways-before.ts wrote it down on the day before.
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { dayOf } from "../src/run/day";
import { back, plainWays } from "../src/run/journey";
import before from "./ways-before.json";
import { flown, line, rest, shared, sum, walks } from "./ways-before";

const kept = before as { sums: string[]; lines: string[]; journeys: { kind: "heron"; seed: number; legs: string[] }[]; days: { id: string; legs: string[] }[]; groups: { seed: number; legs: string[] }[] };

describe("the safe way is the game as it was", () => {
  // (But for one thing: today it also keeps a little away from where the storm comes from, and so sometimes leads to another haven. Without that all is as it was.)
  const counts = back.counts; beforeAll(() => { back.counts = 0; }); afterAll(() => { back.counts = counts; });
  it("two hundred journeys of twelve legs find the same ways, storm, raiders, cargo and pay", () => {
    let row: string[] = []; const lines: string[] = [];
    for (const { seed, leg, j, list } of walks(plainWays)) {
      row.push(list.map((w) => sum(line(w) + rest(j.seed, leg, w))).join(","));
      if (seed <= 6) lines.push(seed + " " + leg + ": " + list.map((w) => line(w) + " = " + rest(j.seed, leg, w)).join("; "));
      if (leg === 12) { if (seed === 6) expect(lines).toEqual(kept.lines); expect(row.join(" "), "journey " + seed).toBe(kept.sums[seed - 1]); row = []; }
    }
  }, 120000);
  it("whole journeys through the course, always the most open way", () => {
    for (const { kind, seed, legs } of kept.journeys) expect(flown(kind, seed, (list) => list.find((w) => w.danger === 0)!), kind + " " + seed).toEqual(legs);
  }, 60000);
  it("days before the ways changed stay as they were, whatever one chooses", () => {
    for (const { id, legs } of kept.days) expect(flown(dayOf(id).craft, 1, (list, leg) => list[leg % list.length], 7, dayOf(id)), id).toEqual(legs);
  }, 60000);
  it("friends: the same legs, leads and great loads", () => {
    const bare = (s: string): string => s.replace(/\*.*/, ""), great = (s: string): string[] => s.split(" ").filter((q) => q.includes("*"));
    for (const { seed, legs } of kept.groups) {
      const now = shared(seed, (s) => s.offers.findIndex((o) => o[2] === 0));
      expect(now.filter((_, k) => k % 2 === 0), "group " + seed).toEqual(legs.filter((_, k) => k % 2 === 0));
      // (The great load has become a way of its own: it leads where it did, and brings what it did.)
      now.forEach((s, k) => { if (k % 2 === 0) return; expect(great(s)).toEqual(great(legs[k])); expect(legs[k].split(" ").map(bare)).toContain(s.split(" ")[0]); expect(s.split(" ").length).toBe(3 + great(s).length); });
    }
  }, 60000);
});

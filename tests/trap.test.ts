// The trap: two raiders lie in wait at a cold wreck and come out of the sun once somebody is low over it, stands there, or has climbed out and walks up to it.
import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { lay, lurks, trapStep, type Trap } from "../src/run/flares";
import { hide, newRaid, raidStep, type Raid } from "../src/run/raiders";
import { newRun, runStep, standStep, type Run } from "../src/run/run";
import { height } from "../src/world/dunes";
import { islandsNear, table } from "../src/world/rocks";

const STEP = 1 / 120, SUN = { x: 0.62, y: 0.40, z: -0.67 }, still = { x: 0, y: 0, beat: 0, fold: 0 };
/** Open sand for the wreck, and the courier so high over it and so far off. */
function scene(up: number, off: number, stands = false): { f: Flight; run: Run; raid: Raid; trap: Trap; x: number; z: number } {
  let x = 3000, z = -8000; while (islandsNear(x, z, 900).length) x += 700;
  const f = createFlight(SPECS.heron, { x: x + off, z, y: height(x + off, z) + SPECS.heron.stand + up, heading: 1, speed: stands ? 0 : 45 }); f.above = up; if (stands) { f.onSand = true; f.rest = 1; }
  const run = newRun(f, 1, 5, 6000, null, 1, table(x + 5000, z)), raid = newRaid(run, f, 11, 2, 0); return { f, run, raid, trap: lay(raid, { x, z }), x, z };
}
/** So many seconds in which the courier stays where it is, on its feet or on foot at `foot`. */
function waits(s: ReturnType<typeof scene>, seconds: number, foot: { x: number; z: number } | null = null, stirs = 0): { shut: number; least: number; darts: number } {
  let shut = -1, least = Infinity, darts = 0; for (let t = 0; t < seconds; t += STEP) {
    if (trapStep(s.trap, s.raid, s.f, foot, SUN, STEP)) shut = t; standStep(s.run, s.f, foot ? { ...foot, y: height(foot.x, foot.z) } : s.f, 0.2, STEP); if (foot && s.raid.stirs !== null) s.raid.stirs = stirs; raidStep(s.raid, s.run, s.f, s.run.world, STEP);
    for (const r of s.raid.raiders) if (!r.done) least = Math.min(least, Math.hypot(r.f.x - s.f.x, r.f.z - s.f.z)); darts += s.raid.events.filter((e) => e.type === "fires").length; s.raid.events.length = 0;
  } return { shut, least, darts };
}

describe("a trap", () => {
  it("lies there unseen and unheard, whoever flies over it high up or passes by low", () => {
    for (const [up, off] of [[90, 0], [20, 600]]) {
      const s = scene(up, off); expect(lurks(s.raid)).toBe(true); for (let t = 0; t < 4; t += STEP) { expect(trapStep(s.trap, s.raid, { ...s.f, above: up }, null, SUN, STEP)).toBe(false); raidStep(s.raid, s.run, s.f, s.run.world, STEP); }
      expect(s.trap.shut).toBe(-1); expect(s.raid.events).toEqual([]); for (const r of s.raid.raiders) { expect(r.done).toBe(true); expect(r.f.y).toBeLessThan(height(s.x, s.z)); }
    }
  });
  it("shuts over whoever is low there: both come out of the sun and are over them within half a minute", () => {
    const s = scene(25, 120); expect(trapStep(s.trap, s.raid, s.f, null, SUN, STEP)).toBe(true); expect(lurks(s.raid)).toBe(false);
    for (const r of s.raid.raiders) { expect(r.done).toBe(false); const dx = r.f.x - s.x, dz = r.f.z - s.z, l = Math.hypot(dx, dz); expect(l).toBeGreaterThan(1000); expect((dx * SUN.x + dz * SUN.z) / l / Math.hypot(SUN.x, SUN.z)).toBeGreaterThan(0.97); expect(r.f.y - height(r.f.x, r.f.z)).toBeGreaterThan(120); }
    expect(s.raid.events.some((e) => e.type === "seen")).toBe(true); let least = Infinity; for (let t = 0; t < 30; t += STEP) { runStep(s.run, s.f, { ...still, beat: s.f.above < 30 ? 1 : 0, y: 0.1 }, STEP); s.f.events.length = 0; trapStep(s.trap, s.raid, s.f, null, SUN, STEP); raidStep(s.raid, s.run, s.f, s.run.world, STEP); s.raid.events.length = 0; for (const r of s.raid.raiders) least = Math.min(least, r.far); } expect(least).toBeLessThan(140);
  });
  it("is heard at once, twice, near enough to start at; and nobody shoots before one has had time to get away", () => {
    for (const [up, off, stands] of [[25, 120, false], [0, 40, true]] as const) {
      const s = scene(up, off, stands), horns: number[] = []; let first = -1, shut = -1; for (let t = 0; t < 30 && first < 0; t += STEP) {
        if (trapStep(s.trap, s.raid, s.f, null, SUN, STEP)) shut = t; if (stands) standStep(s.run, s.f, s.f, 0.2, STEP); else { runStep(s.run, s.f, { ...still, beat: s.f.above < 30 ? 1 : 0, y: 0.1 }, STEP); s.f.events.length = 0; } raidStep(s.raid, s.run, s.f, s.run.world, STEP);
        for (const e of s.raid.events) if (e.type === "seen" || e.type === "horn") { horns.push(t - shut); expect(Math.hypot(e.x - s.f.x, e.z - s.f.z)).toBeLessThan(260); expect((e.x - s.f.x) * SUN.x + (e.z - s.f.z) * SUN.z).toBeGreaterThan(0); } else if (e.type === "fires") first = t - shut; s.raid.events.length = 0;
      }
      expect(horns.length).toBeGreaterThanOrEqual(2); expect(horns[0]).toBeLessThan(0.05); expect(horns[1]).toBeGreaterThan(0.4); expect(horns[1]).toBeLessThan(1); expect(first < 0 || first > 8, "the first dart after " + first.toFixed(1) + " s").toBe(true);
    }
  });
  it("shuts as well when one has set down farther off, climbed out and walks up to the wreck, though climbing out sends all others away", () => {
    const s = scene(0, 330, true); expect(waits(s, 3).shut).toBe(-1); hide(s.raid, s.f); expect(waits(s, 3, { x: s.x + 320, z: s.z }).shut).toBe(-1); expect(s.raid.raiders.every((r) => r.done)).toBe(true);
    const q = waits(s, 30, { x: s.x + 60, z: s.z }, 1); expect(q.shut).toBeGreaterThanOrEqual(0); expect(q.least).toBeLessThan(420); expect(s.raid.raiders.some((r) => !r.done)).toBe(true);
  });
  it("is over for whoever climbs out and keeps still: they look for them, and fly off", () => {
    const s = scene(0, 40, true); expect(waits(s, 4).shut).toBeGreaterThanOrEqual(0); hide(s.raid, s.f); expect(s.raid.raiders.every((r) => r.mood === "searches")).toBe(true); waits(s, 60, { x: s.x + 44, z: s.z }, 0); expect(s.raid.raiders.every((r) => r.done || r.mood === "leaves")).toBe(true); expect(s.run.hull).toBeGreaterThan(0.6);
  });
  it("shuts for a whole group when a friend is caught, in the game that moves the raiders; the others only hear of it", () => {
    const s = scene(200, 2500), friend = scene(10, 30).f; s.raid.pack = { others: [friend], patience: 100 }; s.raid.raiders[1].told = true; expect(trapStep(s.trap, s.raid, s.f, null, SUN, STEP)).toBe(true); expect(s.raid.raiders.map((r) => r.done)).toEqual([false, true]);
  });
});

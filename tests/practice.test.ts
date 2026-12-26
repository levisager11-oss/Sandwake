import { describe, expect, it } from "vitest";
import { createFlight, step } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { keepBeside } from "../src/practice";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

describe("the practice pilots of test builds", () => {
  it("keep beside somebody who flies calmly, and find back after bends", () => {
    const world = { ground: height, wind: windAt }, lead = createFlight(SPECS.heron, { x: 3000, y: height(3000, -8000) + 150, z: -8000, heading: 1, speed: 40 }), hands = { x: 0, y: 0, beat: 0, fold: 0 }, own = { ...hands };
    for (const kind of ["heron", "swift", "lammer"] as const) {
      const f = createFlight(SPECS[kind], { x: lead.x - 60, y: lead.y + 10, z: lead.z - 30, heading: 1, speed: 40 }), far: number[] = [];
      for (let i = 0; i < 120 * 60; i++) {
        own.x = 0.5 * Math.sin(i / 700); own.y = Math.max(-0.3, Math.min(0.4, (150 - lead.above) * 0.02)); own.beat = lead.above < 140 ? 0.8 : 0.2;
        step(lead, own, world, 1 / 120); keepBeside(f, lead, [-22, -9, 2], hands); step(f, hands, world, 1 / 120); lead.events.length = f.events.length = 0;
        if (i > 1500) far.push(Math.hypot(f.x - lead.x, f.y - lead.y, f.z - lead.z));
      }
      far.sort((a, b) => a - b); expect(far[Math.floor(far.length * 0.9)], kind).toBeLessThan(100); expect(f.crashed).toBe(false);
    }
  });
});

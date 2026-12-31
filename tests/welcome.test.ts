// Whoever waits at the haven for the animal, and what its sign on the screen shows.
import { describe, expect, it } from "vitest";
import { gateOf, tableSolid } from "../src/inside/table";
import { footprint } from "../src/render/craft";
import { CRAFTS } from "../src/flight/spec";
import { inArms, welcomeAt, welcomeStep, type Mood, type Welcome } from "../src/run/welcome";
import type { Hull } from "../src/run/stranded";
import { faceOf } from "../src/ui/freight";
import { havensNear } from "../src/world/havens";

const DT = 1 / 60, some = havensNear(0, 0, 60000).filter((_, k) => k % 6 === 0).concat(havensNear(0, -76000, 30000).slice(0, 4));
describe("whoever waits for the animal", () => {
  it("stands on the table, comes to where one has landed, takes it, and carries it in, at every haven and with every aircraft", () => {
    let n = 0;
    for (const h of some) {
      const g = gateOf(h), world = { ground: () => h.table.top, firm: () => 1 }, table = [tableSolid(h)], craft = CRAFTS[n++ % CRAFTS.length], a = n * 1.7, x = h.x + Math.cos(a) * 6, z = h.z + Math.sin(a) * 6;
      const hull: Hull = { x, z, heading: a * 2, ...footprint(craft), hip: { x, z }, vx: 0, vz: 0, above: 0, stands: false }, c: Welcome = welcomeAt({ x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, h, world), moods: Mood[] = [c.mood];
      const far = (): number => Math.hypot(c.w.x - h.x, c.w.z - h.z); for (let t = 0; t < 5; t += DT) welcomeStep(c, hull, { x: x + 100, y: 60, z }, world, table, DT); expect(c.mood).toBe("waits"); expect(far()).toBeLessThan(h.table.r); expect(far()).toBeGreaterThan(12);
      hull.stands = true; let took = 0, home = 0; for (let t = 0; t < 90 && c.mood !== "gone"; t += DT) { const was = inArms(c); welcomeStep(c, hull, hull as unknown as { x: number; y: number; z: number }, world, table, DT); expect(inArms(c)).toBeGreaterThanOrEqual(was); if (moods.at(-1) !== c.mood) { moods.push(c.mood); if (c.mood === "holds") took = t; } home = t; }
      expect(moods, h.name).toEqual(["waits", "runs", "calls", "takes", "holds", "home", "gone"]); expect(took, h.name).toBeLessThan(12); expect(home, h.name).toBeLessThan(45);
    }
    expect(n).toBeGreaterThan(8);
  }, 40000);
  it("goes home alone if one flies on before that", () => {
    const h = some[0], g = gateOf(h), world = { ground: () => h.table.top, firm: () => 1 }, c = welcomeAt({ x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, h, world), hull: Hull = { x: h.x, z: h.z, heading: 0, ...footprint("heron"), hip: { x: h.x, z: h.z }, vx: 0, vz: 0, above: 0, stands: true };
    for (let t = 0; t < 1; t += DT) welcomeStep(c, hull, { x: h.x, y: 0, z: h.z }, world, [], DT); expect(c.mood).toBe("runs"); welcomeStep(c, null, { x: h.x, y: 90, z: h.z }, world, [], DT); expect(c.mood).toBe("home"); expect(c.mood === "home" && inArms(c)).toBe(1);
  });
});
describe("the sign of the animal", () => {
  it("shows four faces, one after the other, and does not flicker between two", () => {
    expect([0, 0.2, 0.45, 0.8].map((m) => faceOf(m))).toEqual([0, 1, 2, 3]); let face = 0, changes = 0; for (let k = 0; k < 400; k++) { const now = faceOf(0.36 + 0.015 * Math.sin(k), face); if (now !== face) changes++; face = now; } expect(changes).toBeLessThan(3);
    for (let m = 1; m >= 0; m -= 0.01) face = faceOf(m, face); expect(face).toBe(0);
  });
});

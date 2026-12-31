// Whoever waits at the haven for the animal, and what its sign on the screen shows.
import { describe, expect, it } from "vitest";
import { gateOf, tableSolid } from "../src/inside/table";
import { footprint } from "../src/render/craft";
import { CRAFTS } from "../src/flight/spec";
import { basketBy, letDown, lifted, welcomeAt, welcomeStep, type Mood } from "../src/run/welcome";
import type { Hull } from "../src/run/stranded";
import { faceOf } from "../src/ui/freight";
import { havensNear } from "../src/world/havens";

const DT = 1 / 60, some = havensNear(0, 0, 60000).filter((_, k) => k % 6 === 0).concat(havensNear(0, -76000, 30000).slice(0, 4));
describe("whoever waits for the animal", () => {
  const setup = (h: (typeof some)[number], craft: (typeof CRAFTS)[number], a: number) => {
    const g = gateOf(h), world = { ground: () => h.table.top, firm: () => 1 }, table = [tableSolid(h)], x = h.x + Math.cos(a) * 6, z = h.z + Math.sin(a) * 6, hull: Hull = { x, z, heading: a * 2, ...footprint(craft), hip: { x: x - Math.sin(a * 2) * 0.8, z: z + Math.cos(a * 2) * 0.8 }, vx: 0, vz: 0, above: 0, stands: false };
    return { hull, world, table, c: welcomeAt({ x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, h, world), eyes: { x: h.x, y: h.table.top + 4, z: h.z + 9 } };
  };
  it("stands on the table, comes to where one has landed, lets the basket down, lifts the animal out, strokes it, greets one and carries it in, at every haven and with every aircraft", () => {
    let n = 0;
    for (const h of some) for (const fears of [false, true]) {
      const { hull, world, table, c } = setup(h, CRAFTS[n % CRAFTS.length], ++n * 1.7), moods: Mood[] = [c.mood], eyes = { x: h.x, y: h.table.top + 4, z: h.z }; c.fears = fears;
      const far = (): number => Math.hypot(c.w.x - h.x, c.w.z - h.z); for (let t = 0; t < 5; t += DT) welcomeStep(c, hull, { x: h.x + 100, y: 60, z: h.z }, 0.45, world, table, DT); expect(c.mood).toBe("waits"); expect(far()).toBeLessThan(h.table.r); expect(far()).toBeGreaterThan(12);
      hull.stands = true; let took = 0, greets = 0, home = 0, down = 0, out = 0; for (let t = 0; t < 90 && c.mood !== "gone"; t += DT) {
        welcomeStep(c, hull, eyes, 0.45, world, table, DT); if (moods.at(-1) !== c.mood) { moods.push(c.mood); if (c.mood === "lifts") took = t; if (c.mood === "home") greets = t; } home = t; expect(letDown(c)).toBeGreaterThanOrEqual(down); expect(letDown(c) - down).toBeLessThan(0.05); expect(lifted(c)).toBeGreaterThanOrEqual(out); expect(lifted(c) - out).toBeLessThan(0.02); down = letDown(c); out = lifted(c); if (c.mood !== "lifts" && c.mood !== "greets") continue;
        // (They stand before it, look at it, and it is within their reach; and the basket hangs beside the hull, not in it.)
        const b = basketBy(hull, c.side, 0.45), l = Math.hypot(b.x - c.w.x, b.z - c.w.z); expect(l, h.name).toBeLessThan(0.95); expect(l).toBeGreaterThan(0.5); if (c.been > 0.5) expect(((b.x - c.w.x) * Math.sin(c.w.yaw) - (b.z - c.w.z) * Math.cos(c.w.yaw)) / l).toBeGreaterThan(0.95);
        const s = Math.sin(hull.heading), k = Math.cos(hull.heading), a = (b.x - hull.x) * s - (b.z - hull.z) * k + hull.back, d = (b.x - hull.x) * k + (b.z - hull.z) * s; expect(Math.hypot(a / hull.long, (Math.abs(d) - 0.45) / hull.wide)).toBeGreaterThan(1);
      }
      expect(moods, h.name).toEqual(["waits", "runs", "draws", "greets", "lifts", "strokes", "bids", "home", "gone"]); expect(took, h.name).toBeLessThan(fears ? 14 : 12.5); expect(greets - took).toBeLessThan(9); expect(home, h.name).toBeLessThan(55); expect(down).toBe(1); expect(out).toBe(1);
    }
    expect(n).toBeGreaterThan(8);
  }, 40000);
  it("goes home alone if one flies on before that, and with the animal once they have it", () => {
    const { hull, world, c, eyes } = setup(some[0], "heron", 1); hull.stands = true;
    for (let t = 0; t < 1; t += DT) welcomeStep(c, hull, eyes, 0.45, world, [], DT); expect(c.mood).toBe("runs"); welcomeStep(c, null, eyes, 0.45, world, [], DT); expect(c.mood).toBe("home"); expect(lifted(c)).toBe(0);
    const q = setup(some[0], "heron", 1); q.hull.stands = true; for (let t = 0; t < 30 && q.c.mood !== "strokes"; t += DT) welcomeStep(q.c, q.hull, eyes, 0.45, world, [], DT); welcomeStep(q.c, null, eyes, 0.45, world, [], DT); expect(q.c.mood).toBe("home"); expect(lifted(q.c)).toBe(1);
  });
});
describe("the sign of the animal", () => {
  it("shows four faces, one after the other, and does not flicker between two", () => {
    expect([0, 0.2, 0.45, 0.8].map((m) => faceOf(m))).toEqual([0, 1, 2, 3]); let face = 0, changes = 0; for (let k = 0; k < 400; k++) { const now = faceOf(0.36 + 0.015 * Math.sin(k), face); if (now !== face) changes++; face = now; } expect(changes).toBeLessThan(3);
    for (let m = 1; m >= 0; m -= 0.01) face = faceOf(m, face); expect(face).toBe(0);
  });
});

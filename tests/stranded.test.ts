// Somebody who waits to be fetched walks to the aircraft from every side and never through it, climbs up, and at the haven is met and goes in.
import { describe, expect, it } from "vitest";
import { CRAFTS, type Craft } from "../src/flight/spec";
import { gateOf, tableSolid } from "../src/inside/table";
import { footprint } from "../src/render/craft";
import { comesHome, footOf, holds, homeStep, hullSolid, PATIENCE, strandedAt, strandedStep, type Hull, type Mood, type Stranded } from "../src/run/stranded";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";

const world = { ground: height }, STEP = 1 / 60;
/** How far behind its zero point the seat is (m). */
const SEAT: Record<string, number> = { heron: 0.75, swift: 0.6, lammer: 0.4, shrike: 0.6, fulmar: 0.8 };
const hull = (kind: Craft, x: number, z: number, heading: number, more: Partial<Hull> = {}): Hull => ({ x, z, heading, ...footprint(kind), hip: { x: x - Math.sin(heading) * (SEAT[kind] ?? 0.6), z: z + Math.cos(heading) * (SEAT[kind] ?? 0.6) }, vx: 0, vz: 0, above: 0, stands: true, ...more });
/** How deep somebody stands in the hull (m), 0 outside of it. */
function deep(at: { x: number; z: number }, h: Hull): number { const q = { x: at.x, z: at.z }; hullSolid({ ...h, long: h.long - 0.35, wide: h.wide - 0.35 })(q, 0); return Math.hypot(q.x - at.x, q.z - at.z); }
const waits = (x: number, z: number): Stranded => strandedAt({ x, z, by: "sand" }, { x, z, top: 0, r: 16 }, world);

describe("somebody who is fetched", () => {
  for (const kind of CRAFTS) it("comes to the " + kind + " from every side, round it and never through it, and climbs up beside its seat", () => {
    let worst = 0, longest = 0; const missed: string[] = [];
    for (let k = 0; k < 24; k++) for (const [x, z] of [[900, 300], [-2600, 1800]]) {
      const a = k / 24 * 2 * Math.PI, h = hull(kind, x, z, 0.7 + k), far = 18 + (k % 4) * 14, s = waits(x + Math.sin(a) * far, z - Math.cos(a) * far); let t = 0;
      for (; t < 60 && s.mood !== "rides"; t += STEP) { strandedStep(s, h, height(x, z) + 3, world, [], STEP); worst = Math.max(worst, deep(s.w, h)); if (s.mood === "boards") { const to = footOf(h, s.side); expect(Math.hypot(s.w.x - to.x, s.w.z - to.z)).toBeLessThan(0.3); } }
      longest = Math.max(longest, t); if (s.mood !== "rides") missed.push([k, x, s.mood, s.w.x - x, s.w.z - z].join(" "));
    }
    expect(missed).toEqual([]); expect(worst).toBeLessThan(0.02); expect(longest).toBeLessThan(40);
  });
  it("sits until somebody flies near, lights one flare, and stays when the aircraft leaves again before they are there", () => {
    const s = waits(900, 300), told: Mood[] = [], go = (h: Hull | null, seconds: number): void => { for (let t = 0; t < seconds; t += STEP) { strandedStep(s, h, 60, world, [], STEP); if (told.at(-1) !== s.mood) told.push(s.mood); } };
    go(null, 5); expect(s.lit).toBe(-1); go(hull("heron", 3000, 300, 0, { stands: false, above: 60 }), 3); expect(told).toEqual(["sits"]);
    go(hull("heron", 1500, 300, 0, { stands: false, above: 60 }), 3); expect(told).toEqual(["sits", "stands"]); expect(s.lit).toBeGreaterThan(2); const lit = s.lit;
    go(hull("heron", 960, 300, 0), 3); expect(s.mood).toBe("runs"); expect(holds(s, 12)).toBe(true); go(hull("heron", 980, 300, 0, { stands: false, above: 5, vx: 42 }), 2); expect(s.mood).toBe("stands"); expect(holds(s, 12)).toBe(false); expect(s.lit).toBeGreaterThan(lit);
    go(hull("heron", 960, 300, 0, { taken: true }), 4); expect(s.mood).toBe("stands"); go(hull("heron", 960, 300, 0), 30); expect(s.mood).toBe("rides"); expect(holds(s, 12)).toBe(false);
  });
  it("the storm waits for whoever comes in to them, also while they turn round, but not for whoever flies past, far off or high over them", () => {
    const s = waits(900, 300), on = (x: number, more: Partial<Hull>): boolean => { strandedStep(s, hull("heron", x, 300, 0, { stands: false, above: 50, ...more }), 60, world, [], STEP); return holds(s, 12); };
    on(1700, { vx: -45 }); expect(on(1450, { vx: -45 })).toBe(false); expect(on(1300, { vx: -45 })).toBe(true); expect(on(1000, { vx: -60 })).toBe(true); expect(on(800, { vx: -45 })).toBe(false); expect(on(700, { vx: -30 })).toBe(true); expect(on(300, { vx: -30 })).toBe(false);
    expect(on(1100, { vx: -45, above: 200 })).toBe(false); expect(on(1100, { vx: -45, taken: true })).toBe(false); s.waited = PATIENCE; expect(on(1100, { vx: -45 })).toBe(false);
  });
  it("gets out of the way of an aircraft that comes down right on top of them", () => {
    for (const kind of CRAFTS) for (let k = 0; k < 8; k++) {
      const a = k * Math.PI / 4, s = waits(900, 300); let least = Infinity;
      for (let t = 0; t < 9; t += STEP) { const v = 17, d = -75 + v * t, h = hull(kind, 900 + Math.sin(a) * d, 300 - Math.cos(a) * d, a, { stands: false, above: Math.max(0.5, 7 - t), vx: Math.sin(a) * v, vz: -Math.cos(a) * v }); strandedStep(s, h, 30, world, [], STEP); least = Math.min(least, Math.hypot(h.x - s.w.x, h.z - s.w.z)); }
      expect(least, kind + " " + k).toBeGreaterThan(5.5);
    }
  });
  it("is met at the haven, waves, and goes in with whoever has met them", () => {
    for (const h of havensNear(0, 0, 32000).slice(0, 8)) for (const kind of ["heron", "lammer", "swift"] as const) for (const [off, a] of [[0, 0.3], [12, 2], [18, 4.4]]) {
      const at = hull(kind, h.x + Math.cos(a) * off, h.z + Math.sin(a) * off, a * 2), g = gateOf(h), floor = { ground: () => h.table.top }, c = comesHome(at, { x: g.x, z: g.z, atX: g.at.x, atZ: g.at.z }, floor), table = [tableSolid(h)], told = new Set<Mood>(); let worst = 0, t = 0, near = Infinity;
      for (; t < 70 && !(c.one.mood === "gone" && c.kin.mood === "gone"); t += STEP) { homeStep(c, at, { x: h.x, y: h.table.top + 8, z: h.z }, floor, table, STEP); told.add(c.one.mood); for (const p of [c.one, c.kin]) if (p.mood !== "gone" && !(p === c.one && p.mood === "leaves")) { worst = Math.max(worst, deep(p.w, at)); expect(Math.hypot(p.w.x - h.x, p.w.z - h.z)).toBeLessThan(h.table.r + 0.1); } if (c.one.mood === "greets" && c.kin.mood === "greets") near = Math.min(near, Math.hypot(c.one.w.x - c.kin.w.x, c.one.w.z - c.kin.w.z)); }
      expect([c.one.mood, c.kin.mood], h.name + " " + kind + " " + off).toEqual(["gone", "gone"]); expect(worst).toBeLessThan(0.02); expect(near).toBeGreaterThan(0.4); expect(near).toBeLessThan(1.5); for (const m of ["leaves", "goes", "greets", "waves", "home"] as const) expect(told.has(m), m).toBe(true); expect(t).toBeLessThan(60);
    }
  });
});

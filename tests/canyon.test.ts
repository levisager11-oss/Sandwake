import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { freeRun, runStep } from "../src/run/run";
import { windAt } from "../src/world/air";
import { deepAt, draughtAt, wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { cutAt, FLOOR, GORGES, landAt, rimAt } from "../src/world/lands";
import { rand2 } from "../src/world/noise";

const STEP = 1 / 120, out = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Places in the middle of gorges of one kind. */
function middles(k: 0 | 1, many: number, seed: number): [number, number][] {
  const found: [number, number][] = [];
  for (let i = 0; found.length < many && i < 60000; i++) { const x = 4000 + (rand2(i, 1, seed) - 0.5) * 36000, z = -80000 + (rand2(i, 2, seed) - 0.5) * 30000, c = cutAt(x, z, k); if (c.off < 5 && landAt(x, z).share >= 1 && (k === 0 || cutAt(x, z, 0).off > 400)) found.push([x, z]); }
  return found;
}

describe("the canyon", () => {
  it("its walls are where the ground rises: in free air no rock, a little beyond the wall no air", () => {
    let free = 0, rock = 0, wrong = 0;
    for (const [x0, z0] of [...middles(0, 60, 71), ...middles(1, 60, 72)]) for (let q = 0; q < 12; q++) {
      const x = x0 + (rand2(q, 3, Math.round(x0)) - 0.5) * 260, z = z0 + (rand2(q, 4, Math.round(x0)) - 0.5) * 260, y = 50 + rand2(q, 5, Math.round(x0)) * 150;
      if (!wallNear(x, y, z, out)) continue;
      const g = height(x, z);
      if (out.d > 9) { free++; if (g > y) wrong++; } else if (out.d < -9) { rock++; if (g < y) wrong++; }
    }
    expect(free).toBeGreaterThan(300); expect(rock).toBeGreaterThan(100); expect(wrong / (free + rock)).toBeLessThan(0.03);
  });
  it("whoever goes the way it names is out of the rock", () => {
    let bad = 0, n = 0;
    for (const [x0, z0] of middles(1, 80, 73)) { const c = cutAt(x0, z0, 1), far = c.wide + 30, x = x0 + c.ax * far, z = z0 + c.az * far, y = 90; if (!wallNear(x, y, z, out) || out.d > 0 || out.d < -60) continue; const go = -out.d + 6; n++; const px = x + out.nx * go, pz = z + out.nz * go, was = { ...out }; if (!wallNear(px, y, pz, out) || out.d < 0) bad++; expect(Math.hypot(was.nx, was.ny, was.nz)).toBeCloseTo(1, 2); }
    expect(n).toBeGreaterThan(20); expect(bad / n).toBeLessThan(0.1);
  });
  it("every gorge has room for every aircraft, from the floor up", () => {
    for (const k of [0, 1] as const) for (const [x, z] of middles(k, 150, 74 + k)) { expect(wallNear(x, FLOOR + GORGES[k].up + 12, z, out)).toBe(true); expect(out.d, `${k} at ${Math.round(x)}, ${Math.round(z)}`).toBeGreaterThan(SPECS.lammer.span / 2 + 6); }
  });
  it("the wind blows along the gorges, hard in the narrow ones, turns round behind bends, and dies over the rim", () => {
    let fast = 0, with_ = 0, against = 0; const w = { x: 0, y: 0, z: 0 };
    for (const [x, z] of middles(1, 200, 76)) { const c = cutAt(x, z, 1), y = FLOOR + 50, d = { ...draughtAt(x, y, z) }, v = Math.hypot(d.x, d.z); if (v > 14) fast++; if (v > 1) { expect(Math.abs(d.x * c.ax + d.z * c.az) / v).toBeLessThan(0.75); if (d.x > 0) with_++; else against++; } windAt(x, y, z, 5, w); expect(Math.hypot(w.x - d.x, w.z - d.z)).toBeLessThan(4 + 8 * (1 - d.much)); expect(draughtAt(x, rimAt(x, z) + 10, z).much).toBe(0); }
    expect(fast).toBeGreaterThan(80); expect(with_).toBeGreaterThan(40); expect(against).toBeGreaterThan(40);
  });
  /** A pilot who keeps to the middle. */
  function through(craft: Craft, x: number, z: number, k: 0 | 1, seconds: number): { f: Flight; far: number; best: number; hull: number } {
    const c = cutAt(x, z, k), spec = SPECS[craft], heading = Math.atan2(-c.az * c.side, -(c.ax * c.side)), f = createFlight(spec, { x, z, y: FLOOR + 80, heading, speed: 42 }), run = freeRun(f, false); let far = 0;
    for (let i = 0; i < seconds * 120 && !f.crashed; i++) {
      const look = 1.5 + 0.02 * f.speed, px = f.x + f.vx * look, pz = f.z + f.vz * look, a = cutAt(px, pz, k), aim = Math.atan2(px - a.ax * a.off * 0.9 - f.x, -(pz - a.az * a.off * 0.9 - f.z)), off = Math.atan2(Math.sin(aim - f.heading), Math.cos(aim - f.heading));
      const x0 = f.x, z0 = f.z; runStep(run, f, { x: Math.max(-1, Math.min(1, off * 2.6)), y: Math.max(-0.6, Math.min(0.6, (FLOOR + 85 - f.y) * 0.03 - f.vy * 0.05)), beat: f.y < FLOOR + 70 || f.speed < 33 ? 1 : 0, fold: 0 }, STEP); far += Math.hypot(f.x - x0, f.z - z0);
    }
    return { f, far, best: run.score.best, hull: run.hull };
  }
  it("can be flown through by every aircraft, for kilometres, and pays for it", () => {
    for (const craft of CRAFTS) for (const k of [0, 1] as const) { let good = 0, best = 0; const starts = middles(k, 6, 80 + k); for (const [x, z] of starts) { const r = through(craft, x, z, k, 40); if (!r.f.crashed && r.hull > 0.75) good++; best = Math.max(best, r.best); } expect(good, `${craft} ${k}`).toBeGreaterThanOrEqual(k ? 4 : 5); expect(best, craft).toBeGreaterThan(1.8); }
  }, 60000);
  it("nobody is lifted up a wall by flying into it", () => {
    let hit = 0;
    for (const [x, z] of middles(1, 25, 90)) { const c = cutAt(x, z, 1), f = createFlight(SPECS.heron, { x, z, y: FLOOR + 90, heading: Math.atan2(c.ax, -c.az), speed: 45 }), run = freeRun(f, false), y = f.y; let up = 0; for (let i = 0; i < 120 * 3 && !f.crashed; i++) { const was = f.y; runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0 }, STEP); up = Math.max(up, f.y - was); } expect(up).toBeLessThan(2.5); if (f.crashed || run.hull < 1) hit++; expect(deepAt(f.x, y, f.z)).toBeGreaterThan(0.2); }
    expect(hit).toBeGreaterThan(20);
  });
});

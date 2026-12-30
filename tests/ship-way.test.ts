import { Euler, Vector3 } from "three";
import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { crosses, DECK, HIGH, insideRim, newShipPose, PACE, planeAt, shipAt, type Passage } from "../src/world/ship-way";

const at = (p: Passage, t: number) => shipAt(p, t, newShipPose()), lines: Passage[] = Array.from({ length: 16 }, (_, k) => ({ seed: k, x: (rand2(k, 0, 1) - 0.5) * 78000, z: (rand2(k, 1, 1) - 0.5) * 78000, way: rand2(k, 2, 1) * 2 * Math.PI }));

describe("the way of the trader's ship", () => {
  it("is the same for everybody, whenever and in whatever order one asks", () => {
    const [p] = lines, there = [900, 3, 411.7, 0, 2400, 411.7].map((t) => at(p, t)), told = JSON.parse(JSON.stringify(p)) as Passage;
    expect([2400, 411.7, 900, 0, 3, 411.7].map((t) => at(told, t))).toEqual([4, 2, 0, 3, 1, 5].map((k) => there[k]));
  });
  it("is straight, and its speed is that of its place", () => {
    for (const p of lines) for (const t of [0, 17, 333.3, 1200]) {
      const a = at(p, t), b = at(p, t + 1e-3), c = at(p, t - 1e-3);
      expect(Math.hypot(a.vx, a.vz)).toBeCloseTo(PACE, 9); for (const [v, q] of [["vx", "x"], ["vy", "y"], ["vz", "z"]] as const) expect((b[q] - c[q]) / 2e-3).toBeCloseTo(a[v], 4);
      expect(Math.hypot(a.x - p.x - Math.sin(p.way) * PACE * t, a.z - p.z + Math.cos(p.way) * PACE * t)).toBeLessThan(1e-9);
    }
  });
  it("lies some 150 m over the land, rises and sinks softly, and never through a dune or a rock", () => {
    const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let least = Infinity, rock = Infinity, quick = 0, jerk = 0, sum = 0, n = 0;
    for (const p of lines) for (let t = 0; t < 2400; t += 4) {
      const s = at(p, t), over = s.y - height(s.x, s.z); least = Math.min(least, over); sum += over; n++; quick = Math.max(quick, Math.abs(s.vy)); jerk = Math.max(jerk, Math.abs(at(p, t + 1).vy - s.vy));
      for (const a of [-30, 0, 30]) rock = Math.min(rock, nearestStone(s.x + Math.sin(p.way) * a, s.y - 12, s.z - Math.cos(p.way) * a, o).d);
    }
    console.log(`over the sand ${(sum / n).toFixed(0)} m, at the least ${least.toFixed(0)}; rock no nearer than ${rock.toFixed(0)} m; up and down at most ${quick.toFixed(2)} m/s, changing by ${jerk.toFixed(3)} m/s²`);
    expect(sum / n).toBeGreaterThan(HIGH - 15); expect(sum / n).toBeLessThan(HIGH + 40); expect(least).toBeGreaterThan(45); expect(rock).toBeGreaterThan(18); expect(quick).toBeLessThan(3); expect(jerk).toBeLessThan(0.12);
  });
  it("leans by less than a degree, and its deck is where the picture shows it", () => {
    const v = new Vector3(), e = new Euler(0, 0, 0, "YXZ"); let most = 0;
    for (const p of lines) for (let t = 0; t < 300; t += 0.9) {
      const s = at(p, t); most = Math.max(most, Math.hypot(s.roll, s.nod)); e.set(s.nod, -s.way, -s.roll);
      for (const [x, z] of [[13, -40], [-13, 40], [5, 12]]) { v.set(x, 0, z).applyEuler(e); expect(planeAt(s, v.x, v.z)).toBeCloseTo(v.y, 9); }
      v.set(DECK.wide / 2 - 0.01, 0, -DECK.long / 2 + 0.01).applyEuler(e); expect(insideRim(s, v.x, v.z)).toBeGreaterThan(0); v.set(DECK.wide / 2 + 0.01, 0, 0).applyEuler(e); expect(insideRim(s, v.x, v.z)).toBeLessThan(0);
    }
    expect(most).toBeLessThan(Math.PI / 180); expect(most).toBeGreaterThan(0.004);
  });
  it("crosses somebody's way right before them", () => {
    const sides = new Set<number>();
    for (let k = 0; k < 20; k++) { const h = k * 0.7, s = at(crosses(k, 5000, -7000, h, 700, 16), 16); expect(Math.hypot(s.x - 5000 - Math.sin(h) * 700, s.z + 7000 + Math.cos(h) * 700)).toBeLessThan(1); const over = Math.atan2(Math.sin(s.way - h), Math.cos(s.way - h)); sides.add(Math.sign(over)); expect(Math.abs(over)).toBeGreaterThan(0.6); expect(Math.abs(over)).toBeLessThan(1.4); }
    expect(sides.size).toBe(2);
  });
});

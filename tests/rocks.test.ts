import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { CELL, islandIn, islandsNear, nearest, reach, SIGHT, table, type Near } from "../src/world/rocks";

const out: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
const all = islandsNear(0, 0, 40000);

describe("the rock islands", () => {
  it("are of all three kinds, with open desert between them", () => {
    const n = (k: string) => all.filter((i) => i.kind === k).length;
    expect(n("cliff")).toBeGreaterThan(60);
    expect(n("needles")).toBeGreaterThan(60);
    expect(n("wreck")).toBeGreaterThan(50);
    expect(all.length / (Math.PI * (40000 / CELL) ** 2)).toBeLessThan(0.75);
    for (const a of all.slice(0, 80)) for (const b of all) if (a !== b) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan((a.size + b.size) * 0.55);
  });

  it("are the same every time, and wherever one asks from", () => {
    const a = JSON.stringify(islandIn(3, -4)), b = JSON.stringify(islandIn(2, 2));
    for (let i = 0; i < 900; i++) islandIn(i, 7);
    expect(JSON.stringify(islandIn(3, -4))).toBe(a);
    expect(JSON.stringify(islandIn(2, 2))).toBe(b);
  });

  it("stand in the sand all round, and tower over it", () => {
    for (const is of all.slice(0, 60)) for (const k of is.rocks) {
      for (let i = 0; i < 16; i++) {
        const a = i / 16 * Math.PI * 2, r = reach(k, a, 0);
        expect(k.foot).toBeLessThan(height(k.x + Math.cos(a) * r, k.z + Math.sin(a) * r) + 12);
      }
      if (k.kind === "cliff") expect(k.top - height(k.x, k.z)).toBeGreaterThan(150);
    }
  });

  it("know the way out: following the normal leaves the rock", () => {
    let tried = 0;
    for (const is of all.slice(0, 60)) for (const k of is.rocks) for (const u of [0.35, 0.6, 0.85]) for (const a of [0.3, 2.1, 4.4]) {
      const r = reach(k, a, u) * 0.93, x = k.x + k.leanX * u * u + Math.cos(a) * r, z = k.z + k.leanZ * u * u + Math.sin(a) * r, y = k.foot + (k.top - k.foot) * u;
      nearest(x, y, z, out);
      expect(out.d).toBeLessThan(0);
      expect(Math.hypot(out.nx, out.ny, out.nz)).toBeCloseTo(1, 5);
      const d = out.d, step = -d * 1.6 + 1.5;
      nearest(x + out.nx * step, y + out.ny * step, z + out.nz * step, out);
      expect(out.d).toBeGreaterThan(d);
      tried++;
    }
    expect(tried).toBeGreaterThan(300);
  });

  it("leave room for wings between the needles", () => {
    for (const is of all.filter((i) => i.kind === "needles").slice(0, 30)) for (const a of is.rocks) for (const b of is.rocks) {
      if (a === b) continue;
      expect(Math.hypot(a.x - b.x, a.z - b.z) - a.r - b.r).toBeGreaterThan(30);
    }
  });

  it("have wrecks one can fly through: some gaps between ribs are wide enough", () => {
    for (const is of all.filter((i) => i.wreck).slice(0, 25)) {
      const w = is.wreck!, s = Math.sin(w.heading), c = Math.cos(w.heading);
      // Through the hull from side to side, between two ribs, at some height over the sand.
      let best = 0;
      for (let l = -0.35; l <= 0.35; l += 0.02) for (const up of [9, 13, 18]) {
        let tight = SIGHT;
        for (let q = -w.width; q <= w.width; q += 3) {
          const x = w.x + c * q + s * l * w.length, z = w.z + s * q - c * l * w.length;
          tight = Math.min(tight, nearest(x, height(w.x, w.z) + up, z, out).d);
        }
        best = Math.max(best, tight);
      }
      expect(best).toBeGreaterThan(8.5);
    }
  });

  it("see nothing where nothing is, quickly", () => {
    const t = performance.now();
    let free = 0;
    for (let i = 0; i < 20000; i++) if (nearest(Math.sin(i) * 9000, 200, Math.cos(i * 1.7) * 9000, out).d === SIGHT) free++;
    expect(free).toBeGreaterThan(15000);
    expect((performance.now() - t) / 20000).toBeLessThan(0.05);
  });

  it("make a landing table with a flat, wide top over the sand", () => {
    const k = table(1200, 900);
    for (const a of [0, 1, 2, 3, 4, 5]) {
      expect(reach(k, a, 0.98)).toBeGreaterThan(29);
      expect(k.top - height(k.x + Math.cos(a) * 30, k.z + Math.sin(a) * 30)).toBeGreaterThan(20);
    }
    nearest(1200, k.top + 5, 900, out, [k]);
    expect(out.d).toBeCloseTo(5, 5);
    expect(out.ny).toBe(1);
  });
});

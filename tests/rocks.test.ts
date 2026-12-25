import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { between, CELL, driftAt, drifted, formOf, islandIn, islandsNear, nearest, nearRock, rampAt, reach, SIGHT, table, type Drift, type Near } from "../src/world/rocks";
import { LEGS } from "../src/world/rockforms";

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
      if (k.kind === "cliff" && is.kind === "cliff") expect(k.top - height(k.x, k.z)).toBeGreaterThan(80);
    }
  });

  it("know the way out: following the normal leaves the rock", () => {
    let tried = 0, long = 0;
    for (const is of all.slice(0, 60)) for (const k of is.rocks) for (const u of [0.35, 0.6, 0.85]) for (const a of [0.3, 2.1, 4.4]) {
      const r = reach(k, a, u) * 0.93, x = k.x + k.leanX * u * u + Math.cos(a) * r, z = k.z + k.leanZ * u * u + Math.sin(a) * r, y = k.foot + (k.top - k.foot) * u;
      nearest(x, y, z, out);
      expect(out.d).toBeLessThan(0);
      // (Where two bodies have grown together the way out of one can lead a little into the other.)
      let px = x, py = y, pz = z, steps = 0;
      while (out.d < 0 && steps++ < 12) {
        expect(Math.hypot(out.nx, out.ny, out.nz)).toBeCloseTo(1, 5);
        const step = -out.d * 1.3 + 1;
        px += out.nx * step; py += out.ny * step; pz += out.nz * step;
        nearest(px, py, pz, out);
      }
      if (steps > 5) long++;
      tried++;
    }
    expect(tried).toBeGreaterThan(300);
    expect(long / tried).toBeLessThan(0.04);
  });

  it("have ways between them that are wide enough for wings, or plainly closed", () => {
    let open = 0, shut = 0;
    for (const is of all.filter((i) => !i.wreck).slice(0, 60)) for (const a of is.rocks) for (const b of is.rocks) {
      // (The two legs of an arch meet high up.)
      if (a === b || (a.kind === "needle" && b.kind === "needle" && formOf(a) >= LEGS && formOf(b) >= LEGS)) continue;
      const way = between(a, b);
      if (way < 0) { shut++; expect(way).toBeLessThan(-0.1 * Math.min(a.r, b.r)); continue; }
      open++;
      expect(way).toBeGreaterThan(44);
      // Measured on the rocks themselves, half way up the lower one.
      const y = Math.max(a.foot, b.foot) + 0.45 * Math.min(a.top - a.foot, b.top - b.foot);
      let least = Infinity;
      for (let q = 0; q < 48; q++) {
        const t = q / 48 * Math.PI * 2, u = (y - a.foot) / (a.top - a.foot), r = reach(a, t, u);
        out.d = 1e3; nearRock(b, a.x + a.leanX * u * u + Math.cos(t) * r, y, a.z + a.leanZ * u * u + Math.sin(t) * r, out); least = Math.min(least, out.d);
      }
      expect(least).toBeGreaterThan(30);
    }
    expect(open).toBeGreaterThan(100);
    expect(shut).toBeGreaterThan(20);
  });

  it("are mountains: wide ranges of a few bodies, 125 to 500 metres high", () => {
    for (const is of all.filter((i) => i.kind === "cliff").slice(0, 40)) {
      const bodies = is.rocks.filter((k) => k.kind === "cliff");
      expect(bodies.length).toBeLessThanOrEqual(6);
      let long = 0;
      for (const a of bodies) for (const b of bodies) long = Math.max(long, Math.hypot(a.x - b.x, a.z - b.z) + a.r + b.r);
      expect(long).toBeLessThan(1400);
      for (const k of bodies) { expect(k.top - height(k.x, k.z)).toBeGreaterThan(80); expect(k.top - height(k.x, k.z)).toBeLessThan(560); }
      expect(Math.max(...bodies.map((k) => k.top - height(k.x, k.z)))).toBeGreaterThan(150);
    }
  });

  it("have ramps of blown sand that begin at the wall, fall softly and end in the open sand", () => {
    const d: Drift = { from: 0, high: 0, wide: 0 };
    for (const is of all.filter((i) => i.rocks.length).slice(0, 30)) for (const k of is.rocks) for (const a of [0.4, 2, 3.7, 5.2]) {
      driftAt(k, a, d);
      expect(d.high).toBeGreaterThan(0);
      expect(2 * d.high / d.wide).toBeLessThan(0.72);
      expect(rampAt(d, d.wide)).toBe(0);
      const at = (off: number): number => { const x = k.x + Math.cos(a) * (d.from + off), z = k.z + Math.sin(a) * (d.from + off); return drifted(x, z, 0); };
      // (The game reads the ramps from a table of 64 directions, so it is a little off between two of them.)
      expect(at(d.wide * 0.3)).toBeGreaterThanOrEqual(d.high * 0.36 - 2.5);
    }
    expect(drifted(50000, 50000, 12)).toBeGreaterThanOrEqual(12);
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

import { describe, expect, it } from "vitest";
import { wallNear } from "../src/world/canyon";
import { height } from "../src/world/dunes";
import { fallNear, worldOf, type Fall } from "../src/world/falls-site";
import { NET } from "../src/world/havens";
import { canyon, cutAt, depthOf, GORGES, rimAt, SHELF } from "../src/world/lands";
import { rand2 } from "../src/world/noise";
import { FANS, freeOf, profileAt, villageIn, VILLAGES, WIDTH } from "../src/world/shelves";

/** Follows the middle of a gorge, so many metres a step: gives a place in it and the way across, to the side that is 1. */
function along(kind: 0 | 1, x: number, z: number, step: number, many: number): [x: number, z: number, ax: number, az: number, wide: number][] {
  const way: [number, number, number, number, number][] = []; let tx = 1, tz = 0;
  for (let k = 0; k < many; k++) {
    for (let q = 0; q < (k ? 6 : 30); q++) { const c = cutAt(x, z, kind), m = Math.min(60, c.off * c.real) * 0.8; x -= c.ax * m; z -= c.az * m; }
    const c = cutAt(x, z, kind), ax = c.ax * c.side, az = c.az * c.side; if (-az * tx + ax * tz < 0) { tx = az; tz = -ax; } else { tx = -az; tz = ax; }
    if (c.off > 4 || depthOf("canyon", x, z) < 1500) break; way.push([x, z, ax, az, c.wide]); x += tx * step; z += tz * step;
  }
  return way;
}
const runs = ([[0, 2335, -68191], [0, -7000, -81000], [0, 592, -90320], [1, -3061, -63338], [1, 7600, -75200], [1, -5400, -68170]] as const).map(([kind, x, z]) => ({ kind, way: along(kind, x, z, 100, 50) }));
const shapeOn = (kind: 0 | 1, [x, z, ax, az]: readonly number[], side: number): number[] => { const px = x + ax * side * 130, pz = z + az * side * 130; return [...profileAt(px, pz, kind ? cutAt(px, pz, 0).side : side, kind ? side : cutAt(px, pz, 1).side, GORGES[kind].wall, freeOf(px, pz))].map((v) => v ?? 0); };

describe("the walls of the canyon", () => {
  it("are not the same in any two bends, nor on both sides of one", () => {
    for (const { kind, way } of runs) {
      expect(way.length).toBeGreaterThan(20); const low = [1, -1].map((s) => way.map((p) => shapeOn(kind, p, s)[2]));
      for (const l of low) expect(Math.max(...l) - Math.min(...l), "how much higher the shelf lies here than there").toBeGreaterThan(0.2);
      expect(low[0].reduce((n, v, k) => n + Math.abs(v - low[1][k]), 0) / way.length, "and on the other side").toBeGreaterThan(0.08);
      // But it goes up and down over hundreds of metres, not in steps.
      // (Behind the mouth of a side gorge begins another wall.)
      const other = (k: number): number => { const [x, z] = way[k]; const c = cutAt(x, z, kind ? 0 : 1); return c.off < 420 ? 0 : c.side; };
      for (const l of low) for (let k = 1; k < l.length; k++) if (other(k) && other(k) === other(k - 1)) expect(Math.abs(l[k] - l[k - 1])).toBeLessThan(0.2);
    }
  });
  it("always have a shelf, if only a ledge, and are as steep above and below it as they were", () => {
    let ledges = 0, wide = 0, n = 0;
    for (let k = 0; k < 6000; k++) {
      const x = (rand2(k, 1, 71) - 0.5) * 60000, z = -58000 - 40000 * rand2(k, 2, 71), kind = (k & 1) as 0 | 1, thick = GORGES[kind].wall, [a, b, low, high, foot = 0, rim = 1] = profileAt(x, z, k & 2 ? 1 : -1, k & 4 ? 1 : -1, thick, rand2(k, 3, 71));
      n++; expect(b - a).toBeGreaterThan(WIDTH.least / thick - 1e-9); if ((b - a) * thick < 8) ledges++; if ((b - a) * thick > thick * 0.6) wide++;
      expect(foot).toBeGreaterThanOrEqual(0); expect(rim).toBeLessThan(1.26); expect(low).toBeGreaterThan(0.16); expect(high).toBeLessThan(0.9);
      expect((a - foot) / low).toBeCloseTo(SHELF[0] / SHELF[2], 6); expect((rim - b) / (1 - high)).toBeCloseTo((1 - SHELF[1]) / (1 - SHELF[3]), 6);
    }
    expect(ledges / n).toBeGreaterThan(0.015); expect(wide / n).toBeGreaterThan(0.1);
    const was = profileAt(1234, -70000, 1, -1, 88, 0); [...SHELF, 0, 1].forEach((v, k) => expect(was[k] ?? 0).toBeCloseTo(v ?? 0, 9));
  });
  it("leave the floor as wide as it was, but for the rubble at its edges: a fifth of its half width at the most", () => {
    let fans = 0, high = 0; const sizes = new Set<number>();
    for (const { kind, way } of runs) for (const [x, z, ax, az, wide] of way) for (const s of [1, -1]) {
      for (const share of [0.2, 0.5, 0.75, 0.8]) { const d = wide * share, c = cutAt(x + ax * s * d, z + az * s * d, kind); if (c.off > c.wide * 0.801 || cutAt(x + ax * s * d, z + az * s * d, kind ? 0 : 1).off < 200) continue; expect(canyon(x + ax * s * d, z + az * s * d, 0) - canyon(x + ax * s * d, z + az * s * d, 0, true)).toBeLessThan(0.01); expect(height(x + ax * s * d, z + az * s * d)).toBeLessThan(canyon(x + ax * s * d, z + az * s * d, 1, true) + 0.01); }
      // (How high it lies against the foot of the wall, which stands back.)
      let most = 0; for (let d = wide * 0.8; d < wide * 1.5; d += 2) { const px = x + ax * s * d, pz = z + az * s * d, more = height(px, pz) - canyon(px, pz, 1, true); if (height(px, pz) < 90) most = Math.max(most, more); }
      if (most > 4) { fans++; high = Math.max(high, most); sizes.add(Math.round(most)); }
    }
    expect(fans).toBeGreaterThan(10); expect(high).toBeGreaterThan(9); expect(sizes.size, "no row of equal heaps").toBeGreaterThan(3); expect(FANS.reach).toBeLessThan(0.2);
  });
  it("are what they were round a village and by a waterfall", () => {
    expect(VILLAGES).toBe(NET); let n = 0; const falls: Fall[] = [];
    for (let i = -3; i < 3; i++) for (let j = -9; j < -5; j++) {
      const v = villageIn(i, j); if (!v) continue; const s = Math.sin(v.wall), c = -Math.cos(v.wall); n++;
      for (let a = -84; a <= 84; a += 12) for (let b = -344; b <= 110; b += 14) { const x = v.x + s * b - c * a, z = v.z + c * b + s * a; expect(freeOf(x, z)).toBe(0); if (cutAt(x, z, 1).off > 300) expect(canyon(x, z)).toBeCloseTo(canyon(x, z, 1, true), 6); }
      expect(freeOf(v.x + 1500, v.z)).toBe(1); const f = fallNear(v.x, v.z, 5000); if (f && !falls.includes(f)) falls.push(f);
    }
    expect(n).toBeGreaterThan(12); expect(falls.length).toBeGreaterThan(3);
    for (const f of falls) for (let x = -80; x <= 80; x += 10) for (let z = -35; z <= 60; z += 10) { const [wx, wz] = worldOf(f, x, z); if (cutAt(wx, wz, 1).off > 300) expect(canyon(wx, wz, 0)).toBeCloseTo(canyon(wx, wz, 0, true), 6); }
  });
  it("are the same whoever asks first: also where a village has to be looked for in between", () => {
    // (Squares nobody has asked for yet, each place asked twice.)
    const out = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (let k = 0; k < 24; k++) {
      let x = (20 + k * 2 + 0.3) * VILLAGES * (k & 1 ? 1 : -1), z = -(12 + (k % 5)) * VILLAGES - 3000 * rand2(k, 1, 72); if (depthOf("canyon", x, z) < 1000) { x = (k - 12) * VILLAGES + 900; z = -(24 + k) * VILLAGES - 400; }
      for (let q = 0; q < 6; q++) { const c = cutAt(x, z, 0), m = Math.min(400, Math.abs(c.off - c.wide - 30)) * Math.sign(c.off - c.wide - 30); x -= c.ax * m; z -= c.az * m; }
      if (k % 2) { const y = 90; const a = wallNear(x, y, z, out) ? out.d : 1e9, b = wallNear(x, y, z, out) ? out.d : 1e9; expect(a).toBe(b); } else expect(height(x, z)).toBe(height(x, z));
    }
  });
  it("stop one where one sees them, and so does the rubble", () => {
    const out = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let seen = 0, wrong = 0;
    for (const { kind, way } of runs) for (const [x, z, ax, az, wide] of way) for (const s of [1, -1]) for (const y of [48, 80, 120, 170, 205]) {
      const d = wide * 0.7 + 130 * rand2(Math.round(x), Math.round(z) + y * s, 73), px = x + ax * s * d, pz = z + az * s * d; if (y > rimAt(px, pz) - 12 || fallNear(px, pz, 420) || !wallNear(px, y, pz, out) || Math.abs(out.d) < 4) continue;
      seen++; if (height(px, pz) < y !== out.d > 0) wrong++; void kind;
    }
    expect(seen).toBeGreaterThan(800); expect(wrong / seen).toBeLessThan(0.01);
  });
});

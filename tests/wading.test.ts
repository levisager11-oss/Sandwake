import { describe, expect, it } from "vitest";
import { createWading } from "../src/render/wading";
import type { Step } from "../src/walk/walker";

interface Ring { x: number; z: number; much: number; later: number }
interface Drop { x: number; y: number; z: number; vx: number; vy: number; vz: number; size: number }
function all(): { rings: Ring[]; drops: Drop[]; prints: number[]; sprays: { n: number }; w: ReturnType<typeof createWading> } {
  const rings: Ring[] = [], drops: Drop[] = [], prints: number[] = [], sprays = { n: 0 };
  return { rings, drops, prints, sprays, w: createWading({ tread: (x, z, much, later = 0) => rings.push({ x, z, much, later }) }, { wet: (_, much) => prints.push(much), drop: (x, y, z, vx, vy, vz, size) => drops.push({ x, y, z, vx, vy, vz, size }) }, { spray: () => { sprays.n++; } }) };
}
const step = (n: number, yaw = 0): Step => ({ x: 0.1 * (n & 1), z: -n, yaw, left: n % 2 === 0, deep: 0.6 });

describe("feet in shallow water", () => {
  it("every step makes a ring where the foot comes down, and throws a few drops ahead that fall back within a moment", () => {
    const q = all(); q.w.step(step(3), 2.1, "water", 24);
    expect(q.rings.length).toBeGreaterThan(0); expect(q.rings[0].later).toBe(0); expect(Math.hypot(q.rings[0].x - 0.1, q.rings[0].z + 3)).toBeLessThan(0.3);
    expect(q.drops.length).toBeGreaterThan(5); expect(q.drops.length).toBeLessThan(30);
    for (const d of q.drops) { expect(d.y).toBeGreaterThanOrEqual(24); expect(d.vy).toBeGreaterThan(0); expect(d.vy * d.vy / 19.6).toBeLessThan(0.35); expect(d.size).toBeLessThan(0.02); expect(d.vz).toBeLessThan(0.3); }
    expect(q.prints).toEqual([]);
  });
  it("running throws more of it, and higher", () => {
    const a = all(), b = all(); for (let n = 0; n < 9; n++) { a.w.step(step(n), 2.1, "water", 0); b.w.step(step(n), 4.9, "water", 0); }
    expect(b.drops.length).toBeGreaterThan(a.drops.length * 1.5); const high = (d: Drop[]): number => Math.max(...d.map((o) => o.vy)); expect(high(b.drops)).toBeGreaterThan(high(a.drops)); expect(b.rings[0].much).toBeGreaterThan(a.rings[0].much);
  });
  it("whoever comes out of it leaves wet prints on the crust, each fainter, and after a dozen steps none", () => {
    const q = all(); q.w.step(step(0), 2, "water", 0); const drops = q.drops.length; for (let n = 1; n < 40; n++) q.w.step(step(n), 2, "salt", 0);
    expect(q.prints.length).toBeGreaterThan(5); expect(q.prints.length).toBeLessThan(14); expect(q.prints[0]).toBe(1); for (let i = 1; i < q.prints.length; i++) expect(q.prints[i]).toBeLessThan(q.prints[i - 1]); expect(q.drops.length).toBe(drops);
  });
  it("on dry ground there is nothing, and sand takes the water off the soles", () => {
    const q = all(); for (let n = 0; n < 5; n++) { q.w.step(step(n), 2, "salt", 0); q.w.step(step(n), 4, "sand", 0); } expect([q.rings, q.drops, q.prints]).toEqual([[], [], []]);
    q.w.step(step(5), 2, "water", 0); q.w.step(step(6), 2, "sand", 0); q.w.step(step(7), 2, "salt", 0); expect(q.prints).toEqual([]);
  });
});
describe("an aircraft's feet in shallow water", () => {
  const feet = [{ x: -1, y: 24, z: 0 }, { x: 1, y: 24, z: 0 }];
  it("throw spray to both sides as long as they run, and nothing once it stands", () => {
    const q = all(); for (let i = 0; i < 60; i++) q.w.runs(feet, 0, -14, 1, 1 / 60);
    expect(q.drops.length).toBeGreaterThan(60); expect(q.drops.length).toBeLessThan(400); expect(q.drops.filter((d) => d.vx < -1).length).toBeGreaterThan(20); expect(q.drops.filter((d) => d.vx > 1).length).toBeGreaterThan(20); expect(q.rings.length).toBeLessThan(9);
    expect(q.sprays.n).toBeGreaterThan(10); for (const s of [-1, 1]) expect(q.drops.filter((d) => Math.sign(d.x) === s).length).toBeGreaterThan(q.drops.length * 0.35); const n = q.drops.length, m = q.rings.length; for (let i = 0; i < 60; i++) q.w.runs(feet, 0, -0.1, 1, 1 / 60); expect(q.drops.length).toBe(n); expect(q.rings.length).toBe(m);
  });
  it("a hard landing throws more than a soft one", () => { const a = all(), b = all(); a.w.lands(feet, 0, -9, 0.5, 1); b.w.lands(feet, 0, -9, 6, 1); expect(b.drops.length).toBeGreaterThan(a.drops.length * 1.5); expect(a.rings.length).toBe(2); });
});

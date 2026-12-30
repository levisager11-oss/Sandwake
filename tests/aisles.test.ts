// Whether one can pass everywhere where one could without the people of the house: every place is measured from the gate, once in the empty house and once with everybody in it.
import { describe, expect, it } from "vitest";
import type { House } from "../src/inside/house";
import { HOUSES } from "../src/inside/kinds";
import { newLife, type Guest, type Life } from "../src/inside/life";

const GRID = 0.25, MOVES = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]] as const;
interface Cell { x: number; z: number; y: number; far: number }
/** How far one has to walk from the gate to every place that can be reached (m), with people or without. */
function walks(h: House, life: Life | null): Map<string, Cell> {
  const { gate } = h.parts[0].room, id = (i: number, j: number, y: number): string => `${i},${j},${Math.round(y / 1.5)}`, i0 = Math.round(gate.x / GRID), j0 = Math.round((gate.z - 0.5) / GRID), y0 = h.floor(gate.x, gate.z - 0.5, gate.y ?? 0), out = new Map<string, Cell>([[id(i0, j0, y0), { x: i0 * GRID, z: j0 * GRID, y: y0, far: 0 }]]);
  const buckets: [number, number, Cell][][] = [[[i0, j0, [...out.values()][0]]]];
  for (let b = 0; b < buckets.length; b++) for (const [i, j, c] of buckets[b] ?? []) {
    if (Math.floor(c.far / 0.25) !== b) continue;
    for (const [a, e] of MOVES) {
      const x = (i + a) * GRID, z = (j + e) * GRID, y = h.floor(x, z, c.y); if (y < -99 || Math.abs(y - c.y) > 0.42) continue; const far = c.far + Math.hypot(a, e) * GRID, k = id(i + a, j + e, y), was = out.get(k); if (was && was.far <= far + 1e-9) continue;
      const at = { x, z }; h.solid(at, y, () => true); life?.solid(at, y); if (Math.hypot(at.x - x, at.z - z) > 0.04) continue;
      const cell = { x, z, y, far }; out.set(k, cell); (buckets[Math.floor(far / 0.25)] ??= []).push([i + a, j + e, cell]);
    }
  }
  return out;
}

describe("the ways through a house", () => {
  for (const kind of ["dunes", "salt", "iron", "canyon", "coast"] as const) it("nobody stands where one has to pass: " + kind, () => {
    for (const v of [0, 1, 2]) for (const hour of [13, 22]) {
      const h = HOUSES[kind]!(v), free = walks(h, null); expect(free.size).toBeGreaterThan(1500);
      for (const seed of [5, 77, 912]) {
        const life = newLife(h, seed, hour), away: Guest = { x: 999, y: 0, z: 999, yaw: 0, pace: 0 }; life.step(0.1, away); const full = walks(h, life); const near = (c: Cell, r: number): boolean => life.people.some((p) => !!p && Math.abs(p.y - c.y) < 1.5 && Math.hypot(p.x - c.x, p.z - c.z) < r); let lost = 0;
        // (Right beside them one cannot stand, and a corner behind somebody who works there may be out of reach: nothing else.)
        for (const [k, c] of free) { if (near(c, 1.4)) continue; const f = full.get(k); if (!f) lost++; else expect(f.far - c.far, `${kind} ${v}, ${hour} o'clock: a way round to ${c.x} ${c.z} ${c.y.toFixed(1)}`).toBeLessThan(2); }
        expect(lost, `${kind} ${v}, ${hour} o'clock: places nobody gets to any more`).toBeLessThan(40);
      }
    }
  }, 120000);
});

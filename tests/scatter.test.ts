import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { createScatter } from "../src/render/scatter";
import { block, drift, drum, face, finger, stone, tree } from "../src/render/scatter/forms";
import { fillPatch, free, KINDS, MOST, newPatch, PATCH, ruinIn, RUINS, STRIDE, type RuinKind } from "../src/render/scatter/place";
import { CAST, HIGHEST, newHeap, raise, SAND } from "../src/render/scatter/ruins";
import { groundAt, height, type Lie } from "../src/world/dunes";

describe("what lies on the sand", () => {
  const lie: Lie = { y: 0, floor: 0, pan: 0 };

  it("lies there again on every flight, on the ground, never on a slip face or in rock", () => {
    const a = newPatch(), b = newPatch();
    let things = 0, bare = 0, most = 0;
    for (let i = -14; i < 14; i++) for (let j = -14; j < 14; j++) {
      fillPatch(a, i, j); fillPatch(b, i, j);
      let here = 0;
      for (const k of KINDS) {
        expect(a.count[k]).toBe(b.count[k]);
        expect(a.count[k]).toBeLessThanOrEqual(MOST[k]);
        for (let n = 0; n < a.count[k]; n++) {
          const d = a.data[k], o = n * STRIDE;
          expect(d[o]).toBe(b.data[k][o]);
          expect(Math.abs(d[o + 1] - height(d[o], d[o + 2]))).toBeLessThan(0.05);
          expect(Math.hypot(d[o + 6], d[o + 7])).toBeLessThan(0.31);
          expect(free(d[o], d[o + 2], 1)).toBe(true);
          expect(Math.hypot(d[o] - (i + 0.5) * PATCH, d[o + 2] - (j + 0.5) * PATCH)).toBeLessThan(PATCH * 1.2);
          if (k === "trees") { groundAt(d[o], d[o + 2], lie); expect(lie.floor).toBeGreaterThan(0.7); }
          here++;
        }
      }
      things += here; most = Math.max(most, here);
      if (here === 0) bare++;
    }
    // In groups, with much empty sand between them.
    expect(things / 784).toBeGreaterThan(3);
    expect(bare / 784).toBeGreaterThan(0.4);
    expect(most).toBeGreaterThan(30);
  }, 60000);

  it("holds a ruin of every kind, a few kilometres apart, none higher than it may be", () => {
    const heap = newHeap(), met: Partial<Record<RuinKind, number>> = {};
    let squares = 0, ruins = 0;
    for (let i = -9; i < 9; i++) for (let j = -9; j < 9; j++) {
      squares++;
      const r = ruinIn(i, j);
      if (!r) continue;
      ruins++;
      expect(Math.floor(r.x / RUINS)).toBe(i); expect(Math.floor(r.z / RUINS)).toBe(j);
      met[r.kind] = (met[r.kind] ?? 0) + 1;
      if (met[r.kind]! > 4) continue;
      raise(r, heap);
      expect(heap.points).toBeGreaterThan(300);
      let top = 0, shade = 0;
      for (let n = 0; n < heap.points; n++) {
        const x = heap.at[n * 3], y = heap.at[n * 3 + 1], z = heap.at[n * 3 + 2], what = heap.base[n * 4 + 3];
        expect(Number.isFinite(x + y + z + what)).toBe(true);
        expect(Math.abs(Math.hypot(heap.normal[n * 3], heap.normal[n * 3 + 1], heap.normal[n * 3 + 2]) - 1)).toBeLessThan(1e-3);
        if (what >= CAST) shade++; else if (what < SAND) top = Math.max(top, y - height(x, z));
      }
      expect(shade).toBeGreaterThan(100);
      expect(top).toBeGreaterThan(1);
      expect(top).toBeLessThan(HIGHEST + 1);
      for (let n = 0; n < heap.indices; n++) expect(heap.index[n]).toBeLessThan(heap.points);
    }
    expect(Object.keys(met).length).toBe(5);
    expect(ruins / squares).toBeGreaterThan(0.3);
    expect(ruins / squares).toBeLessThan(0.7);
  }, 60000);

  it("is made of shapes whose outsides face out", () => {
    for (const [name, s, share] of [["stone", stone(), 0.9], ["block", block(2), 0.99], ["drum", drum(1, false), 0.95], ["finger", finger(1), 0.8]] as const) {
      let out = 0, mid = [0, 0, 0];
      for (let n = 0; n < s.points; n++) for (let c = 0; c < 3; c++) mid[c] += s.at[n * 3 + c] / s.points;
      for (let n = 0; n < s.points; n++) if ([0, 1, 2].reduce((sum, c) => sum + (s.at[n * 3 + c] - mid[c]) * s.normal[n * 3 + c], 0) > -1e-6) out++;
      expect(out / s.points, name).toBeGreaterThan(share);
    }
    const up = (s: { points: number; normal: number[] }, c: number): number => { let sum = 0; for (let n = 0; n < s.points; n++) sum += s.normal[n * 3 + c] / s.points; return sum; };
    expect(up(drift(), 1)).toBeGreaterThan(0.3);
    expect(up(face(true), 2)).toBeGreaterThan(0.2);
    expect(tree().index.length / 3).toBeLessThan(700);
  });

  it("is quick to lay out", () => {
    const p = newPatch(), t = performance.now();
    for (let n = 0; n < 200; n++) fillPatch(p, 100 + n, 40);
    expect((performance.now() - t) / 200).toBeLessThan(2);
  });
});

describe("the scatter in flight", () => {
  it("follows a long flight on every level, with one, two or no ruins in sight, and never draws too much", () => {
    for (const level of [0, 1, 2, 3] as const) {
      const scatter = createScatter({}), camera = new PerspectiveCamera(64, 2.16, 0.4, 40000), origin = { x: 0, z: 0 };
      scatter.setLevel(level);
      let most = 0, calls = 0, seen = 0;
      for (let n = 0; n < 700; n++) {
        const x = 1026 + n * 14, z = -1348 + Math.sin(n * 0.01) * 2400;
        if (Math.hypot(x - origin.x, z - origin.z) > 1536) { origin.x = Math.round(x / 1024) * 1024; origin.z = Math.round(z / 1024) * 1024; }
        camera.position.set(x - origin.x, height(x, z) + 40, z - origin.z);
        camera.rotation.set(-0.08, -n * 0.013, 0, "YXZ");
        camera.updateMatrixWorld();
        scatter.update(camera, origin, [{ x: x + 200, z }], n === 0);
        most = Math.max(most, scatter.triangles); calls = Math.max(calls, scatter.calls); if (scatter.triangles > 0) seen++;
      }
      expect(seen).toBeGreaterThan(100);
      expect(calls).toBeLessThanOrEqual(4);
      expect(most, "level " + level).toBeLessThan(level < 2 ? 30000 : 60000);
      scatter.dispose();
    }
  }, 60000);
});

import { describe, expect, it } from "vitest";
import { PerspectiveCamera } from "three";
import { createScatter } from "../src/render/scatter";
import { block, drum, stone, tree } from "../src/render/scatter/forms";
import { fillPatch, free, KINDS, MOST, newPatch, PATCH, ruinIn, RUINS, STRIDE, type RuinKind } from "../src/render/scatter/place";
import { HIGHEST, newHeap, raise, SAND, settle } from "../src/render/scatter/ruins";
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
      raise(r, heap); settle();
      expect(heap.points).toBeGreaterThan(300);
      let top = 0, sand = 0;
      for (let n = 0; n < heap.points; n++) {
        const x = heap.at[n * 3], y = heap.at[n * 3 + 1], z = heap.at[n * 3 + 2], what = heap.base[n * 4 + 1];
        expect(Number.isFinite(x + y + z + what)).toBe(true);
        expect(Math.abs(Math.hypot(heap.normal[n * 3], heap.normal[n * 3 + 1], heap.normal[n * 3 + 2]) - 1)).toBeLessThan(1e-3);
        if (what >= SAND) { sand++; expect(y - height(x, z)).toBeGreaterThan(-0.1); expect(y - height(x, z)).toBeLessThan(3); } else top = Math.max(top, y - height(x, z));
        expect(Math.hypot(x - heap.x, z - heap.z)).toBeLessThan(95);
      }
      expect(sand).toBeGreaterThan(200);
      expect(top).toBeGreaterThan(1);
      expect(top).toBeLessThan(HIGHEST + 1);
      expect(heap.stone).toBeGreaterThan(300); expect(heap.stone).toBeLessThan(heap.indices);
      for (let n = 0; n < heap.indices; n++) expect(heap.index[n]).toBeLessThan(heap.points);
    }
    expect(Object.keys(met).length).toBe(4);
    expect(ruins / squares).toBeGreaterThan(0.3);
    expect(ruins / squares).toBeLessThan(0.7);
  }, 60000);

  it("is made of shapes whose outsides face out", () => {
    for (const [name, s, share] of [["stone", stone(), 0.9], ["block", block(2, 1.2, 0.5, 0.6), 0.98], ["standing stone", block(5, 0.7, 2.6, 0.5, 0.3, 0.15, true), 0.98], ["drum", drum(1, 1, 0.7, false), 0.95]] as const) {
      let out = 0, turned = 0; const mid = [0, 0, 0];
      for (let n = 0; n < s.points; n++) for (let c = 0; c < 3; c++) mid[c] += s.at[n * 3 + c] / s.points;
      for (let n = 0; n < s.points; n++) if ([0, 1, 2].reduce((sum, c) => sum + (s.at[n * 3 + c] - mid[c]) * s.normal[n * 3 + c], 0) > -1e-6) out++;
      expect(out / s.points, name).toBeGreaterThan(share);
      // And the triangles go round the same way as their normals point.
      for (let t = 0; t < s.index.length; t += 3) {
        const [i, j, k] = [0, 1, 2].map((e) => s.index[t + e] * 3), u = [0, 1, 2].map((c) => s.at[j + c] - s.at[i + c]), v = [0, 1, 2].map((c) => s.at[k + c] - s.at[i + c]);
        const n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
        if (n[0] * s.normal[i] + n[1] * s.normal[i + 1] + n[2] * s.normal[i + 2] < -1e-7) turned++;
      }
      expect(turned / (s.index.length / 3), name).toBeLessThan(0.05);
    }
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
    for (const level of [0, 1, 2, 3, 4] as const) {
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
      expect(calls).toBeLessThanOrEqual(5);
      expect(most, "level " + level).toBeLessThan(level < 2 ? 20000 : level < 4 ? 60000 : 90000);
      scatter.dispose();
    }
  }, 60000);
});

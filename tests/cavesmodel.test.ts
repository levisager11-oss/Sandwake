// The caves as they are drawn: that their skin has no gap, that all of it fits, and that it lies where one walks.
import { describe, expect, it } from "vitest";
import { cut } from "../src/render/places/cave-cut";
import { artOf, need } from "../src/render/places/cave-art";
import { raiseCave } from "../src/render/places/cave";
import { ROCK } from "../src/render/places/cave-stone.glsl";
import { BIRD, Mould, SAND, type Parts } from "../src/render/places/mould";
import { flock } from "../src/render/places/raise";
import { between } from "../src/world/cave-ground";
import { CAVES, nearCave, raiseCave as place } from "../src/world/caves";

const run = <T>(g: Generator<void, T>): T => { for (;;) { const r = g.next(); if (r.done) return r.value; } };
const sand = (x: number, z: number): number => 0.05 * x - 0.03 * z + 0.3 * Math.sin(x / 8) * Math.cos(z / 10);

CAVES.forEach((plan, layout) => describe(plan.name, () => {
  const p = place(7 + layout, 4, 900, -700, layout, sand), ground = (x: number, z: number): number => Math.max(sand(x, z) + p.mound(x, z), p.floor!(x, z));

  it("has a skin without a gap over the sand", () => {
    const m = run(cut(p.cave)), edges = new Map<number, number>(), on = p.cave.ground().on;
    for (const t of [m.outer, m.inner]) for (let i = 0; i < t.length; i += 3) for (let e = 0; e < 3; e++) { const k = t[i + e] * 65536 + t[i + (e + 1) % 3]; edges.set(k, (edges.get(k) ?? 0) + 1); }
    let open = 0;
    for (const [k, c] of edges) { const a = Math.floor(k / 65536), b = k % 65536; if (c > (edges.get(b * 65536 + a) ?? 0) && m.at[a * 3 + 1] > between(on, m.at[a * 3], m.at[a * 3 + 2]) - 0.05) open++; }
    expect(open).toBeLessThan(3);
    for (let k = 0; k < m.points; k += 7) expect(Math.abs(p.cave.form.rock(m.at[k * 3], m.at[k * 3 + 1], m.at[k * 3 + 2]))).toBeLessThan(0.6);
  }, 30000);

  it("fits into its place, birds and all, and is seen where one bumps into it", () => {
    const m = new Mould(), zero = ground(p.x, p.z);
    m.clear(p.turn, p.mirror); m.ground = () => 0;
    const parts = run(raiseCave(m, p, zero, flock)) as Required<Parts>, many = (r: [number, number]): number => (r[1] - r[0]) / 3;
    expect(m.lost).toBe(0); expect(m.points).toBeLessThan(40000);
    expect(many(parts.near)).toBeLessThan(34000); expect(many(parts.middle)).toBeLessThan(17000); expect(many(parts.far)).toBeLessThan(4000);
    const what = (k: number): number => m.how[m.index[k] * 4] & 15;
    for (let k = 0; k < m.corners; k++) expect(what(k) === BIRD).toBe(k >= parts.birds[0] && k < parts.birds[1]);
    for (const r of [parts.near, parts.middle, parts.far]) { expect(r[0]).toBeLessThanOrEqual(parts.birds[0]); expect(r[1]).toBeGreaterThanOrEqual(parts.birds[1]); }
    for (let k = 0; k < m.points * 3; k++) if (!Number.isFinite(m.at[k])) throw new Error("no place for a point");
    // The floor one sees is the floor one walks on.
    let floors = 0;
    for (let k = parts.near[0]; k < parts.near[1]; k += 3) if (what(k) === SAND) { const q = m.index[k] * 3, x = p.x + m.at[q], z = p.z + m.at[q + 2]; if (nearCave(p, x, m.at[q + 1] + zero + 1, z) < 0.3) continue; floors++; expect(Math.abs(m.at[q + 1] + zero - ground(x, z))).toBeLessThan(0.05); }
    expect(floors).toBeGreaterThan(50);
    // It is dark deep inside: hardly any of the stone there has more than a hundredth of the day.
    let deep = 0, dark = 0;
    for (let k = parts.middle[1]; k < parts.near[1]; k++) if (what(k) === ROCK) { deep++; if ((m.how[m.index[k] * 4 + 1] / 255) ** 3 < 0.12) dark++; }
    expect(dark / deep).toBeGreaterThan(0.7);
  }, 30000);

  it("has its wall painted, and not all of it is gone", () => {
    run(need(layout));
    const d = artOf(layout)!.image.data as Uint8Array;
    for (let p = 0; p < 3; p++) { let n = 0; for (let k = p; k < d.length; k += 4) if (d[k] > 110) n++; expect(n / (d.length / 4)).toBeGreaterThan(p === 2 ? 0.0008 : 0.004); }
  });
}));

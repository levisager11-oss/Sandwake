import { describe, expect, it } from "vitest";
import { freeTexts } from "../src/ui/free-texts";
import { EACH, frontOf, lay, outline, SQUARE, type Square } from "../src/world/chart";
import { height, WIND } from "../src/world/dunes";
import { islandIn, nearest, type Near } from "../src/world/rocks";
import { before } from "../src/world/storm";

const whole = (i: number, j: number): Square => { const w = lay(i, j); for (;;) { const r = w.next(); if (r.done) return r.value; } };
const squares = [[-9, -3], [-8, -3], [-9, -2], [1, -13], [12, 9], [-12, 7]].map(([i, j]) => whole(i, j));

describe("the chart", () => {
  it("draws the crests where the sand breaks off: steep behind them, and not before them", () => {
    let points = 0, steep = 0, gentle = 0, along = 0;
    for (const s of squares) for (const c of s.crests) for (let k = 0; k < c.length; k += EACH) {
      if (c[k + 2] < 30) continue;
      const l = Math.hypot(c[k + 3], c[k + 4]), ux = c[k + 3] / l, uz = c[k + 4] / l, y = (d: number): number => height(c[k] + ux * d, c[k + 1] + uz * d);
      points++;
      if ((y(l * 0.2) - y(l * 0.7)) / (l * 0.5) > 0.4) steep++;
      if ((y(-70) - y(-20)) / 50 < 0.3) gentle++;
      if (ux * WIND.x + uz * WIND.z > 0) along++;
    }
    expect(points).toBeGreaterThan(400);
    // (Where a giant or a lesser dune lies across it, it is not quite so.)
    expect(steep / points).toBeGreaterThan(0.85); expect(gentle / points).toBeGreaterThan(0.9); expect(along / points).toBeGreaterThan(0.97);
  });
  it("goes on from square to square: a crest that ends at an edge begins at the same place beyond it", () => {
    const [a, b] = [whole(-9, -3), whole(-8, -3)], edge = -8 * SQUARE, ends = (s: Square): number[] => s.crests.flatMap((c) => [0, c.length - EACH].filter((k) => Math.abs(c[k] - edge) < 0.5).map((k) => c[k + 1])).sort((p, q) => p - q);
    expect(ends(a).length).toBeGreaterThan(0); expect(ends(a).length).toBe(ends(b).length);
    ends(a).forEach((z, k) => expect(ends(b)[k]).toBeCloseTo(z, 0));
  });
  it("finds giants, and follows their arms down from the peak along the ridge", () => {
    const arms = squares.concat(...Array.from({ length: 9 }, (_, k) => whole(-9 + k % 3, -6 + Math.floor(k / 3)))).flatMap((s) => s.arms);
    expect(arms.length).toBeGreaterThan(2);
    for (const a of arms) {
      expect(height(a[0], a[1])).toBeGreaterThan(250);
      const n = a.length / EACH; let last = Infinity;
      for (let k = 1; k < n; k++) { const x = a[k * EACH], z = a[k * EACH + 1], y = height(x, z), fx = a[k * EACH + 3], fz = a[k * EACH + 4]; expect(y).toBeLessThan(last + 25); last = y; expect(Math.min(y - height(x + fx, z + fz), y - height(x - fx, z - fz))).toBeGreaterThan(0); }
    }
  });
  it("works in small steps and remembers what it has worked out", () => {
    const w = lay(40, 41); let n = 0; while (!w.next().done) n++;
    expect(n).toBeGreaterThan(8);
    expect(lay(40, 41).next().done).toBe(true);
  });
  it("shows rock as wide as it is", () => {
    const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    let seen = 0;
    for (let i = -10; i < -4; i++) for (let j = -6; j < 0; j++) {
      const is = islandIn(i, j);
      if (is?.kind !== "cliff") continue;
      const k = is.rocks[0], o = outline(k, 0.42, 24), y = k.foot + (k.top - k.foot) * 0.42;
      for (let q = 0; q < 24; q += 4) { nearest(o[q * 2], y, o[q * 2 + 1], near); expect(near.d).toBeLessThan(6); seen++; }
    }
    expect(seen).toBeGreaterThan(5);
  });
  it("draws the storm's front where the storm begins, and in the same spots wherever one looks from", () => {
    const s = { x: 400, z: -900, heading: 0.9 }, { line, first } = frontOf(s, 33, 2000, 1000, 6000, 200), other = frontOf(s, 33, 2900, 1730, 6000, 200);
    for (let k = 0; k < line.length; k += 2) expect(Math.abs(before(s, line[k], 0, line[k + 1], 33))).toBeLessThan(0.5);
    const by = other.first - first; expect(by).toBeGreaterThan(0);
    for (let k = by * 2; k < line.length; k++) expect(line[k]).toBeCloseTo(other.line[k - by * 2], 1);
  });
  it("has its words in both languages, written the Swiss way", () => {
    expect(Object.keys(freeTexts.de).sort()).toEqual(Object.keys(freeTexts.en).sort());
    for (const t of [...Object.values(freeTexts.de), ...Object.values(freeTexts.en)]) { expect(t.trim().length).toBeGreaterThan(0); expect(t).not.toMatch(/[ß–—]/); }
  });
});

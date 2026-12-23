import { describe, expect, it } from "vitest";
import { CELLS, cellOf, createClipmap, FINE, POINTS, RINGS, startFor, STEP, wrap, type Clipmap, type Strip } from "../src/render/clipmap";

/** Stands in for the graphics card: remembers which place in the world each data point was worked out for. */
function layers() {
  const x = Array.from({ length: RINGS }, () => new Float64Array(POINTS).fill(NaN));
  const z = Array.from({ length: RINGS }, () => new Float64Array(POINTS).fill(NaN));
  const place = (k: number, first: number): number => first + wrap(k - first, POINTS);
  return {
    x, z,
    // A strip is either a full column or a full row, so it renews one axis (a whole ring renews both).
    fill(map: Clipmap, s: Strip): void {
      const r = map.rings[s.ring];
      if (s.h === POINTS) for (let i = s.x; i < s.x + s.w; i++) x[s.ring][i] = place(i, r.x * FINE);
      if (s.w === POINTS) for (let i = s.z; i < s.z + s.h; i++) z[s.ring][i] = place(i, r.z * FINE);
    },
  };
}

describe("the rings of ground", () => {
  it("fill up coarse first, and no more at once than asked", () => {
    const map = createClipmap(), seen: number[] = [];
    for (let i = 0; i < RINGS; i++) {
      const strips = map.follow(100, -40, 2);
      expect(strips.length).toBeLessThanOrEqual(2);
      seen.push(...strips.map((s) => s.ring));
    }
    expect(seen).toEqual(Array.from({ length: RINGS }, (_, i) => RINGS - 1 - i));
    expect(map.follow(100, -40, 2)).toEqual([]);
  });

  it("hold the right place everywhere after a long flight, also 100 km out", () => {
    for (const from of [0, 100000]) {
      const map = createClipmap(), card = layers();
      let x = from, z = -from, turn = 0;
      for (let i = 0; i < RINGS; i++) for (const s of map.follow(x, z, 3)) card.fill(map, s);
      for (let i = 0; i < 3000; i++) {
        turn += Math.sin(i * 0.011) * 0.02;
        x += Math.cos(turn) * 130 / 60; z += Math.sin(turn) * 130 / 60;
        for (const s of map.follow(x, z, 3)) card.fill(map, s);
      }
      map.rings.forEach((r, i) => {
        for (let k = 0; k < POINTS; k++) {
          expect(card.x[i][k]).toBe(r.x * FINE + wrap(k - r.x * FINE, POINTS));
          expect(card.z[i][k]).toBe(r.z * FINE + wrap(k - r.z * FINE, POINTS));
        }
      });
    }
  });

  it("never fall more than one step behind, and never have much to do at once", () => {
    const map = createClipmap();
    let x = 0, most = 0;
    for (let i = 0; i < RINGS; i++) map.follow(0, 0, 3);
    for (let i = 0; i < 4000; i++) {
      x += 130 / 60;
      const strips = map.follow(x, x * 0.7, 3);
      most = Math.max(most, strips.length);
      map.rings.forEach((r, k) => {
        expect(Math.abs(startFor(x, k) - r.x)).toBeLessThanOrEqual(STEP);
        expect(Math.abs(startFor(x * 0.7, k) - r.z)).toBeLessThanOrEqual(STEP);
      });
    }
    expect(most).toBeLessThanOrEqual(4);
  });

  it("keep the eye inside every ring, and start again after a jump", () => {
    const map = createClipmap();
    for (let i = 0; i < RINGS; i++) map.follow(5, 5, 9);
    expect(map.follow(50000, 5, 99)).toHaveLength(RINGS);
    map.rings.forEach((r, i) => {
      const cell = 50000 / cellOf(i) - r.x;
      expect(cell).toBeGreaterThan(CELLS / 2 - STEP);
      expect(cell).toBeLessThan(CELLS / 2 + STEP);
    });
  });

  it("forget everything when told to", () => {
    const map = createClipmap();
    map.follow(0, 0, 99);
    map.clear();
    expect(map.rings.every((r) => r.empty)).toBe(true);
    expect(map.follow(0, 0, 99)).toHaveLength(RINGS);
  });
});

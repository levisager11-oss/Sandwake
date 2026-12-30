import { describe, expect, it } from "vitest";
import { height } from "../src/world/dunes";
import { islandsNear, nearRock, type Near } from "../src/world/rocks";
import { besideOnTop, rim, topUnder } from "../src/walk/tops";
import { newWalker, walk } from "../src/walk/walker";

const cliffs = [[0, 0], [9000, -7000], [-12000, 5000], [6000, 15000]].flatMap(([x, z]) => islandsNear(x, z, 5000)).flatMap((i) => i.rocks).filter((k) => k.kind === "cliff");

describe("the flat heads of the great cliffs", () => {
  it("there are some, and whoever stands up there stands on rock, not on the sand below", () => {
    expect(cliffs.length).toBeGreaterThan(8); const n: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
    for (const k of cliffs) { expect(topUnder(k.x, k.z, k.top)).toBeGreaterThanOrEqual(k.top); expect(k.top - height(k.x, k.z)).toBeGreaterThan(5); n.d = 99; nearRock(k, k.x, k.top + 1, k.z, n); expect(n.d).toBeGreaterThan(0.7); /* Down beside it one stands on the sand. */ expect(topUnder(k.x, k.z, height(k.x, k.z))).toBe(-Infinity); }
  });
  it("whoever climbs out near the rim finds a place with rock under it", () => { for (const k of cliffs) for (let a = 0; a < 6.28; a += 0.5) { const x = k.x + Math.cos(a) * k.r * 0.5, z = k.z + Math.sin(a) * k.r * 0.5; if (topUnder(x, z, k.top) !== k.top) continue; const p = besideOnTop({ x: x + 7, z }, x, z, k.top); if (p) expect(topUnder(p.x, p.z, k.top)).toBeGreaterThanOrEqual(k.top - 0.01); } });
  it("whoever runs about up there blindly does not fall down", () => {
    for (const k of cliffs.slice(0, 12)) { let y = k.top; const world = { ground: (x: number, z: number): number => Math.max(height(x, z), topUnder(x, z, y)), firm: () => 1 }, w = newWalker(k.x, k.z, 0, world); w.y = k.top; let turn = 0;
      for (let i = 0; i < 60 * 40; i++) { if (i % 70 === 0) turn = Math.sin(i * 12.9898 + k.seed) * 0.05; y = w.y; walk(w, { x: 0, y: 1, run: true, turn, tilt: 0 } as never, world, [rim], 1 / 60); if (w.y < k.top - 1) break; } expect(w.y, "cliff at " + k.x.toFixed(0) + ", " + k.z.toFixed(0) + ", " + Math.hypot(w.x - k.x, w.z - k.z).toFixed(1) + " m out").toBeGreaterThan(k.top - 1); }
  });
});

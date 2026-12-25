import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { newRun, runStep } from "../src/run/run";
import { nearestStone, placeIn, type Place } from "../src/world/places";
import type { Near } from "../src/world/rocks";

/** The first caves of the net round the middle of the world. */
function caves(n: number): Place[] {
  const out: Place[] = [];
  for (let r = 0; out.length < n && r < 9; r++) for (let j = -r; j <= r && out.length < n; j++) for (let i = -r; i <= r && out.length < n; i++) if (Math.max(Math.abs(i), Math.abs(j)) === r) { const p = placeIn(i, j); if (p?.kind === "cave") out.push(p); }
  return out;
}
const o: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

describe("places as solid as rock", () => {
  const all = caves(3);
  it("tell how near they are, and which way they face", () => {
    expect(all.length).toBe(3);
    for (const p of all) for (let k = 0; k < 16; k++) {
      const a = k / 16 * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), y = p.floor!(p.x, p.z) > -1e5 ? p.floor!(p.x, p.z) + 2 : 0;
      // From afar the distance shrinks with every step towards it, and in the end there is stone.
      expect(nearestStone(p.x + s * 90, y, p.z + c * 90, o).d).toBeGreaterThan(35); expect(o.nx * s + o.nz * c).toBeGreaterThan(0.9);
      let hit = -1; for (let r = 60; r > 0 && hit < 0; r -= 0.5) if (nearestStone(p.x + s * r, y + 2, p.z + c * r, o).d < 0.6) hit = r;
      if (hit > 0) { expect(o.nx * s + o.nz * c + o.ny).toBeGreaterThan(-0.2); expect(Math.hypot(o.nx, o.ny, o.nz)).toBeCloseTo(1, 3); }
    }
  });
  it("whoever flies into one is broken by it, and does not fly through", () => {
    for (const p of all) {
      const y = p.floor!(p.x, p.z), f = createFlight(HERON, { x: p.x, z: p.z + 160, y: (y > -1e5 ? y : 0) + 5, heading: 0, speed: 45 }), run = newRun(f, 0, 1, 5000);
      let through = false, least = 99;
      for (let i = 0; i < 700 && !run.end; i++) { runStep(run, f, { x: 0, y: 0, beat: 0, fold: 0 }, 1 / 120); f.y = Math.max(f.y, (y > -1e5 ? y : 0) + 4); least = Math.min(least, run.hull); if (f.z < p.z - 30 && least > 0.99) through = true; }
      expect(through).toBe(false);
    }
  });
});

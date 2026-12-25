import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { freeRun, runStep } from "../src/run/run";
import { breezeAt, edgeAt, ridingAt, shoreNear } from "../src/world/coast";
import { height } from "../src/world/dunes";
import { browAt, depthOf, floorAt, landAt, SEA, seaward, stackFar, stackIn, STACKS, type Stack } from "../src/world/lands";

const STEP = 1 / 120, none = { x: 0, y: 0, beat: 0, fold: 0 }, near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** The edge of the cliffs at an x near the middle of the south. */
const edgeZ = (x: number): number => { let z = 47000; while (z < 62000 && seaward(x, z, depthOf("coast", x, z)) < 0) z += 4; return z; };
const EDGES = Array.from({ length: 40 }, (_, k) => -24000 + k * 1200).map((x) => [x, edgeZ(x)] as const);
const stacks: Stack[] = []; for (let i = -8; i < 8; i++) for (let j = 11; j < 17; j++) { const s = stackIn(i, j); if (s) stacks.push(s); }

describe("the coast", () => {
  it("the cliffs stop whoever flies into them, and the way they name leads out over the sea", () => {
    let wrong = 0, n = 0;
    for (const [x, z] of EDGES) for (const [far, y] of [[60, 80], [40, 40], [-30, 60], [-20, 110]] as const) {
      const e = { ...edgeAt(x, z) }, px = x + e.nx * far, pz = z + e.nz * far; if (!shoreNear(px, y, pz, near)) { if (far < 0) wrong++; continue; } n++;
      if (near.d > 9 && height(px, pz) > y || near.d < -9 && height(px, pz) < y) wrong++;
      if (far < 0) { const go = -near.d + 8; shoreNear(px + near.nx * go, y, pz + near.nz * go, near); if (near.d < 0) wrong++; }
    }
    expect(n).toBeGreaterThan(120); expect(wrong / n).toBeLessThan(0.1); // (in narrow bays the nearest way out is not always the straight one)
  });
  it("stacks stand out at sea, far enough apart, high and wide enough to land on", () => {
    expect(stacks.length).toBeGreaterThan(15);
    for (const s of stacks) { expect(height(s.x, s.z)).toBeGreaterThan(SEA + 55); expect(landAt(s.x, s.z).land).toBe("coast"); let wide = 1e9; for (let a = 0; a < 6.3; a += 0.3) { let r = 0; while (stackFar(s, s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) < 0) r += 4; wide = Math.min(wide, r); } expect(wide).toBeGreaterThan(45); expect(height(s.x + s.r * 1.6 + 60, s.z)).toBeLessThan(8); for (const o of stacks) if (o !== s) expect(Math.hypot(o.x - s.x, o.z - s.z)).toBeGreaterThan(600); }
  });
  /** Along the edge without a beat, a little out from it: how far, and whether it kept its height. */
  function ride(craft: Craft, x0: number, seconds: number): { far: number; low: number; beats: number; best: number; f: Flight } {
    const spec = SPECS[craft], z0 = edgeZ(x0) + 16, top = browAt(x0, z0), f = createFlight(spec, { x: x0, z: z0, y: top + 34, heading: Math.PI / 2, speed: spec.calmFrom + 3 }), run = freeRun(f, false); let far = 0, low = 1e9;
    for (let i = 0; i < seconds * 120 && !f.crashed; i++) {
      const look = 1.6, px = f.x + f.vx * look, pz = f.z + f.vz * look, e = edgeAt(px, pz, 30), aim = Math.atan2(px - e.nx * (e.out - 18) - f.x, -(pz - e.nz * (e.out - 18) - f.z)), off = Math.atan2(Math.sin(aim - f.heading), Math.cos(aim - f.heading)), x = f.x, z = f.z;
      runStep(run, f, { ...none, x: Math.max(-1, Math.min(1, off * 2.2)) }, STEP); far += Math.hypot(f.x - x, f.z - z); low = Math.min(low, f.y - browAt(f.x, f.z));
    }
    return { far, low, beats: 0, best: run.score.best, f };
  }
  it("whoever rides the edge gets on for kilometres without a single beat, and it pays", () => {
    for (const craft of CRAFTS) { let good = 0; for (const x of [-20000, -9000, 2000, 12000]) { const r = ride(craft, x, 75); if (!r.f.crashed && r.far > 2400 && r.low > -70) good++; if (craft === "heron") expect(r.best).toBeGreaterThan(1.8); } expect(good, craft).toBeGreaterThanOrEqual(craft === "shrike" || craft === "swift" ? 2 : 3); }
  }, 60000);
  it("the air rises at the edge and nowhere else: not over the open sea, not far behind it", () => {
    for (const [x, z] of EDGES.slice(4, 30)) { const e = { ...edgeAt(x, z, 45) }, top = browAt(x, z), at = (far: number): number => breezeAt(x + e.nx * far, top + 20, z + e.nz * far).y; expect(at(15)).toBeGreaterThan(5.5); expect(Math.abs(at(700))).toBeLessThan(0.1); expect(at(-600)).toBeLessThanOrEqual(0); }
    expect(ridingAt(0, 60, 90000)).toBe(0); expect(ridingAt(0, 60, 0)).toBe(0);
  });
  it("the sea keeps what touches it; beaches, stacks and the land do not", () => {
    const [x, z] = EDGES[20], down = (px: number, pz: number): Flight => { const f = createFlight(SPECS.heron, { x: px, z: pz, y: height(px, pz) + SPECS.heron.stand + 3, heading: 0, speed: 10 }), run = freeRun(f, false); for (let i = 0; i < 120 * 6 && !f.crashed; i++) runStep(run, f, none, STEP); return f; };
    expect(floorAt(x, z + 900, height(x, z + 900))).toBe("sea"); expect(down(x, z + 900).crashed).toBe(true); expect(down(x, z - 500).crashed).toBe(false); expect(down(stacks[3].x, stacks[3].z).crashed).toBe(false);
    expect(STACKS).toBeGreaterThan(3000);
  });
});

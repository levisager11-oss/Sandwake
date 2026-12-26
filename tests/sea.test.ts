// The open sea: its waves, and where it ends.
import { describe, expect, it } from "vitest";
import { SEA_GLSL, stillAt } from "../src/render/sea.glsl";
import { AGO, roll, swellUniforms, UNEVEN, WAVES } from "../src/render/swell";
import { BAYS } from "../src/world/bays";
import { height } from "../src/world/dunes";
import { depthOf, FALL, floorAt, seaward, stackFar, stackIn, STACKS, type Stack } from "../src/world/lands";
import { noise } from "../src/world/noise";

const TURN = 2 * Math.PI, out = (x: number, z: number): number => seaward(x, z, depthOf("coast", x, z));
const stacks: Stack[] = []; for (let i = -8; i < 8; i++) for (let j = 11; j < 17; j++) { const s = stackIn(i, j); if (s) stacks.push(s); }

describe("the sea", () => {
  it("has waves that fit into the steps in which the scene moves on, and that all run towards the land", () => {
    expect(WAVES.length).toBeGreaterThan(8); expect(new Set(WAVES.map((w) => w.x + " " + w.z)).size).toBe(WAVES.length);
    for (const w of WAVES) { expect(Number.isInteger(w.x) && Number.isInteger(w.z)).toBe(true); expect(w.z).toBeLessThan(0); }
    expect(Math.sqrt(UNEVEN)).toBeGreaterThan(0.08); expect(Math.sqrt(UNEVEN)).toBeLessThan(0.22);
  });
  it("lets each run as fast as a wave of its length does", () => {
    for (const w of WAVES) { const long = 1024 / Math.hypot(w.x, w.z), fast = w.quick / TURN * long; expect(fast / Math.sqrt(9.81 * long / TURN)).toBeCloseTo(1, 6); }
    const at = swellUniforms.uWave.value as Float32Array, ago = swellUniforms.uAgo.value as Float32Array;
    // From one moment to the next each has turned on by as much, also after hours; and how it stood a while ago is what is said of it.
    for (const t of [0, 1234.5, 40000]) WAVES.forEach((w, i) => {
      roll(t); const a = at[i * 4 + 2]; roll(t + 0.5); const b = at[i * 4 + 2], d = ((b - a - w.quick * 0.5) % TURN + TURN * 1.5) % TURN - Math.PI; expect(Math.abs(d)).toBeLessThan(2e-3);
      roll(t - AGO[1]); const c = at[i * 4 + 2]; expect(Math.sin(a - c)).toBeCloseTo(ago[i * 4 + 3], 2);
    });
    roll(0);
  });
  it("stands still where the sand is as high as it, at every beach", () => {
    let seen = 0;
    for (let x = -24000; x < 24000; x += 300) {
      if (BAYS.some((b) => Math.abs(x - b.x) < 1400)) continue; // (before a bay it is the bar that tells)
      let z = 47000; while (z < 62000 && out(x, z) < FALL + 2) z += 2;
      const heap = 11 * (0.35 + noise(x / 260, z / 260, 446)); if (heap < 3) continue;
      // (Straight out from here: until the ground is no higher than that.)
      let k = 0; while (k < 200 && height(x, z + k) > 0.30) k += 0.5; const far = out(x, z + k) - FALL, there = 11 * (0.35 + noise(x / 260, (z + k) / 260, 446));
      if (there < 2 || k >= 200) continue; seen++; expect(Math.abs(far - stillAt(there))).toBeLessThan(1.5);
    }
    expect(seen).toBeGreaterThan(12);
  });
  it("washes round the foot of every stack, and what looks like water there is water", () => {
    for (const s of stacks) for (let a = 0; a < 6.2; a += 0.7) {
      let r = s.r * 0.5; while (stackFar(s, s.x + Math.cos(a) * r, s.z + Math.sin(a) * r) < FALL + 4) r += 1; const x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r;
      expect(floorAt(x, z, height(x, z))).toBe("sea");
    }
    for (const s of stacks) expect(floorAt(s.x, s.z, height(s.x, s.z))).toBe("sand");
  });
  it("asks no picture for its large waves", () => { expect(SEA_GLSL.match(/Sea seaAt\([\s\S]*?\n}/)![0]).not.toMatch(/texture/); });
});

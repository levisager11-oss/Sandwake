// The way up to the second seat, held against the models as they stand: onto the wing and along it, never through it and never through the air.
import { beforeAll, describe, expect, it } from "vitest";
import { Vector3, type Mesh, type SkinnedMesh } from "three";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { createCraft, footprint, type Berth, type Craft } from "../src/render/craft";
import { newOne, step } from "../src/render/pilot";
import { PELVIS } from "../src/render/pilot/form";
import { climbing, foothold, slope, wayUp } from "../src/run/climb";

beforeAll(() => { const pen = new Proxy({}, { get: (_, name) => name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() { /* nothing */ } }), set: () => true }); Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } }); });
/** Every corner that is drawn of its hard parts and its cloth, where the pose has put it. */
function corners(m: Craft, take: (x: number, y: number, z: number) => void): void {
  const [body] = m.group.children as SkinnedMesh[], b = body.skeleton.boneMatrices!, g = body.geometry, e = body.matrix.elements, p = g.getAttribute("position").array, si = g.getAttribute("skinIndex").array, sw = g.getAttribute("skinWeight").array, seen = new Uint8Array(p.length / 3), { start, count } = g.drawRange, put = (x: number, y: number, z: number): void => take(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]);
  for (let i = start; i < start + count; i++) { const v = g.index!.array[i]; if (seen[v]) continue; seen[v] = 1; const q = [0, 0, 0]; for (let k = 0; k < 2; k++) { const w = sw[v * 4 + k], j = si[v * 4 + k] * 16; if (w) for (let r = 0; r < 3; r++) q[r] += w * (b[j + r] * p[v * 3] + b[j + 4 + r] * p[v * 3 + 1] + b[j + 8 + r] * p[v * 3 + 2] + b[j + 12 + r]); } put(q[0], q[1], q[2]); }
  const cloth = m.group.children[1] as Mesh, q = cloth.geometry.getAttribute("position").array, r = cloth.geometry.drawRange, known = new Uint8Array(q.length / 3); for (let i = 0; i < r.count; i++) { const v = cloth.geometry.index!.array[i]; if (!known[v]) { known[v] = 1; put(q[v * 3], q[v * 3 + 1], q[v * 3 + 2]); } }
}

describe("the way up to the second seat", () => {
  for (const kind of CRAFTS) it("of the " + kind + " goes over the folded wing: feet on it, not in it", () => {
    const m = createCraft(kind, { level: 2 }), spec = SPECS[kind], f = createFlight(spec, { x: 0, z: 0, y: spec.stand, heading: 0, speed: 0 }), pose = newPose(); Object.assign(f, { onSand: true, rest: 9, above: 0, speed: 0 }); m.seat!(1, true);
    for (let i = 0; i < 300; i++) { f.t += 1 / 60; poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, pose, 1 / 60); m.update(pose, 0, i / 60, 1 / 60); }
    const at: Berth = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 }; m.berth!(at); const hip = at.hip.y + spec.stand, { wide } = footprint(kind), way = wayUp(kind, hip, wide);
    // The highest thing at every distance from the middle, beside the seat and a little behind it.
    const top = new Float64Array(40).fill(-9); corners(m, (x, y, z) => { if (z < at.hip.z - 0.15 || z > at.hip.z + 0.75) return; const k = Math.round(Math.abs(x) * 10); if (k < 40) top[k] = Math.max(top[k], y + spec.stand); });
    // (Where the wing has a step the foot may be on either side of it.)
    const over = (out: number): [number, number] => { let high = -9, low = 9; for (let k = Math.max(0, Math.round((out - 0.12) * 10)); k <= Math.round((out + 0.12) * 10); k++) { high = Math.max(high, top[k]); low = Math.min(low, top[k]); } return [low, high]; };
    let was: { out: number; high: number } | null = null;
    for (let u = 0; u <= 1.0001; u += 0.01) {
      const c = climbing(way, hip, wide + 0.47, Math.min(1, u)); if (c.part === "up") { expect(c.out).toBeGreaterThan(wide + 0.3); expect(c.high).toBe(0); continue; }
      const [low, high] = over(c.out), where = `at ${u.toFixed(2)}: ${c.out.toFixed(2)} out, ${c.high.toFixed(2)} high`; expect(c.high - low, where).toBeGreaterThan(-0.25); expect(c.high - high, where).toBeLessThan(0.3); expect(slope(way, c.out)).toBeCloseTo(c.high, 5);
      if (was) expect(Math.hypot(c.out - was.out, c.high - was.high)).toBeLessThan(0.2); was = c;
    }
    const last = climbing(way, hip, wide + 0.47, 1); expect(last.part).toBe("over"); expect(last.done).toBe(1); expect(hip - last.high).toBeGreaterThan(0.25); expect(hip - last.high).toBeLessThan(0.75);
  });
  it("is one movement, up as well as down: nobody leaps", () => {
    for (const [kind, hip] of [["heron", 2.89], ["swift", 1.97], ["lammer", 5.12], ["shrike", 2.65], ["fulmar", 2.49]] as const) for (const down of [false, true]) {
      const o = newOne(0, true), { wide } = footprint(kind), way = wayUp(kind, hip, wide), from = wide + 0.47; let was: number[] | null = null, most = 0;
      for (let i = 0; i < way.lasts * 60; i++) {
        const t = i / 60 / way.lasts, u = Math.min(0.999, down ? 1 - t : t), c = climbing(way, hip, from, u), up = c.part === "up", over = c.part === "over";
        step(o, { x: up ? from : c.out, y: up ? 0 : c.high, z: 0, yaw: -Math.PI / 2, pitch: 0, pace: c.part === "along" ? 1.2 : 0, gait: t * 16, slide: 0, wind: { x: 0, z: 0 }, climbs: true, deed: c.part === "along" ? "mend" : "board", done: c.done, at: over ? { x: 0, y: hip, z: -0.3 } : { x: c.to[0], y: c.to[1], z: 0 }, faces: over ? Math.PI : -Math.PI / 2, seat: 0.4 }, 1, (x) => up ? 0 : foothold(way, Math.abs(x), c.high), 1 / 60, false);
        const s = o.bones.spots, T = o.turn, p = [0, 1, 2].map((k) => [o.x, o.y, o.z][k] + T[k] * s[PELVIS * 3] + T[3 + k] * s[PELVIS * 3 + 1] + T[6 + k] * s[PELVIS * 3 + 2]); if (was) most = Math.max(most, Math.hypot(...p.map((v, k) => v - was![k])) * 60); was = p;
      }
      expect(most, kind + (down ? " down" : " up")).toBeLessThan(down ? 9.5 : 7.5);
    }
  });
});

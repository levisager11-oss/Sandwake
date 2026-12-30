// The second seat on every aircraft, checked without a picture: it costs nothing while it is folded, nothing of the aircraft gets
// into whoever sits there, whatever the wings do, and they see what they are to see.
import { beforeAll, describe, expect, it } from "vitest";
import { Vector3, type Mesh, type SkinnedMesh } from "three";
import type { Pose } from "../src/core/types";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft as Kind } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { createCraft, type Berth, type Craft } from "../src/render/craft";
import { CELLS } from "../src/render/craft/cells";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { HERON_KIT } from "../src/render/craft/heron";
import { jointsFor, SIDES } from "../src/render/craft/joints";
import type { Kit } from "../src/render/craft/kit";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { buildPillion, foldPillion } from "../src/render/craft/pillion";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { AFAR, CAST, FULL, Solid } from "../src/render/craft/solid";
import { SWIFT_KIT } from "../src/render/craft/swift";

const KITS: Record<Kind, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };

beforeAll(() => {
  // Nobody looks at the paint here: a pen that draws nothing.
  const pen = new Proxy({}, { get: (_, name) => name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() { /* nothing */ } }), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
});

const calm = { ground: () => 0, wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = o.y = o.z = 0; return o; } };
const berth = (): Berth => ({ hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 });
/** Metres from a place to the line between two others. */
const off = (px: number, py: number, pz: number, a: Vector3, b: Vector3): number => {
  const x = b.x - a.x, y = b.y - a.y, z = b.z - a.z, t = Math.min(1, Math.max(0, ((px - a.x) * x + (py - a.y) * y + (pz - a.z) * z) / (x * x + y * y + z * z)));
  return Math.hypot(px - a.x - x * t, py - a.y - y * t, pz - a.z - z * t);
};

/** Every corner that is drawn, where the pose has put it, in the space of the group: `take` gets its place and its first joint (-1: cloth). */
function corners(m: Craft, take: (x: number, y: number, z: number, joint: number) => void): void {
  const [body, , ] = m.group.children as SkinnedMesh[], b = body.skeleton.boneMatrices!, g = body.geometry, e = body.matrix.elements, p = g.getAttribute("position").array, si = g.getAttribute("skinIndex").array, sw = g.getAttribute("skinWeight").array, seen = new Uint8Array(p.length / 3), { start, count } = g.drawRange;
  for (let i = start; i < start + count; i++) {
    const v = g.index!.array[i]; if (seen[v]) continue; seen[v] = 1;
    let x = 0, y = 0, z = 0;
    for (let k = 0; k < 2; k++) { const w = sw[v * 4 + k], j = si[v * 4 + k] * 16; if (!w) continue; x += w * (b[j] * p[v * 3] + b[j + 4] * p[v * 3 + 1] + b[j + 8] * p[v * 3 + 2] + b[j + 12]); y += w * (b[j + 1] * p[v * 3] + b[j + 5] * p[v * 3 + 1] + b[j + 9] * p[v * 3 + 2] + b[j + 13]); z += w * (b[j + 2] * p[v * 3] + b[j + 6] * p[v * 3 + 1] + b[j + 10] * p[v * 3 + 2] + b[j + 14]); }
    take(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], si[v * 4]);
  }
  const cloth = m.group.children[1] as Mesh, q = cloth.geometry.getAttribute("position").array, r = cloth.geometry.drawRange, known = new Uint8Array(q.length / 3);
  for (let i = 0; i < r.count; i++) { const v = cloth.geometry.index!.array[i]; if (known[v]) continue; known[v] = 1; const x = q[v * 3], y = q[v * 3 + 1], z = q[v * 3 + 2]; take(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14], -1); }
}
/** Room for whoever sits there: from the hips to the crown, the thighs, the shins. How deep a place lies inside (m), 0 outside. */
function body(o: Berth): (x: number, y: number, z: number) => number {
  const up = new Vector3(0, Math.cos(o.lean), Math.sin(o.lean)), low = o.hip.clone().addScaledVector(up, 0.2), neck = o.hip.clone().addScaledVector(up, 0.58), head = o.hip.clone().addScaledVector(up, 0.8), limbs = o.boots.map((boot, i) => { const hip = o.hip.clone().addScaledVector(up, 0.09).add(new Vector3(i ? 0.1 : -0.1, 0, 0)), knee = hip.clone().lerp(boot, 0.5).addScaledVector(up, 0.2); return [hip, knee, boot.clone().addScaledVector(up, 0.1)]; });
  return (x, y, z) => Math.max(0, 0.2 - off(x * 0.8, y, z, low, neck), 0.13 - off(x, y, z, neck, head), ...limbs.flatMap(([h, k, f]) => [0.09 - off(x, y, z, h, k), 0.07 - off(x, y, z, k, f)]));
}

describe.each(CRAFTS.map((c) => [c] as const))("the second seat of the %s", (kind: Kind) => {
  let m: Craft;
  const at = berth(), drawn = (): number => (m.group.children[0] as Mesh).geometry.drawRange.count / 3;
  const run = (pose: Pose, seconds: number, speed: number): void => { for (let i = 0; i < seconds * 30; i++) m.update(pose, speed, i / 30, 1 / 30); };
  beforeAll(() => { m = createCraft(kind, { fine: false, level: 3 }); run(newPose(), 2, 40); });

  it("is a bundle of few triangles while it is folded, and no draw of its own when it is out", () => {
    const kit = KITS[kind], size = (detail: number, name: string): number => { const s = new Solid(detail, kit.seen, kit.spare?.[detail]); for (const _ of buildPillion(s, kit.pillion!, CELLS)) { /* piece by piece */ } expect(s.triangles).toBe(0); return (s.extras.get(name)?.length ?? 0) / 3; };
    expect(size(FULL, "pack")).toBeLessThan(500); expect(size(AFAR, "pack")).toBeLessThan(260); expect(size(CAST, "pack")).toBe(0);
    expect(size(FULL, "seat") + size(FULL, "belt")).toBeLessThan(3200); expect(size(AFAR, "seat") + size(AFAR, "belt")).toBeLessThan(900); expect(size(CAST, "seat")).toBeLessThan(120);
    const parts = m.group.children.length, bundle = drawn();
    m.seat!(0.001); const open = drawn(); m.seat!(1, true);
    expect(drawn()).not.toBe(bundle); expect(open).not.toBe(bundle);
    m.seat!(0); expect(drawn()).toBe(bundle);
    expect(m.group.children.length).toBe(parts);
    // Joints are numbered with one byte.
    expect(jointsFor(12)).toBeLessThanOrEqual(256);
  });

  it("unfolds in one smooth movement, on the hull and never through it", () => {
    const { pillion, skin } = KITS[kind], was = new Map<number, number[]>();
    for (let i = 0; i <= 200; i++) foldPillion(pillion!, i / 200, (joint, f) => {
      const now = [...f], old = was.get(joint); was.set(joint, now);
      for (const v of now) expect(Number.isFinite(v)).toBe(true);
      if (old) for (let k = 0; k < 9; k++) expect(Math.abs(now[k] - old[k]), `joint ${joint} at ${i / 200}`).toBeLessThan(0.03);
      if (i === 200) [1, 0, 0, 0, 1, 0, 0, 0, 1, 0, 0, 0].forEach((v, k) => expect(now[k]).toBeCloseTo(v, 1));
      // What one sits on stays above the back.
      if (joint === SIDES - 3) { const [, y, z] = pillion!.hip; expect(f[10] + f[4] * y + f[7] * z).toBeGreaterThan(skin.floor(f[11] + f[5] * y + f[8] * z) - 0.13); }
    });
  });

  it("gives a free view to the rear, and nothing so near that the lens would cut it", () => {
    const pose = newPose(), f = createFlight(SPECS[kind], { x: 0, z: 0, y: 600, heading: 0, speed: 42 });
    m.seat!(1, false);
    for (let i = 0; i < 240; i++) { step(f, { x: 0, y: 0, beat: 0, fold: 0 }, calm, 1 / 60); f.events.length = 0; poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, pose, 1 / 60); m.update(pose, f.speed, f.t, 1 / 60); }
    m.berth!(at);
    expect(at.eye.y - at.hip.y).toBeCloseTo(0.76, 2);
    let high = -9, near = 9;
    corners(m, (x, y, z) => { const dx = x - at.eye.x, dy = y - at.eye.y, dz = z - at.eye.z; near = Math.min(near, Math.hypot(dx, dy, dz)); if (dz > 0.4 && Math.abs(dx) < 1.3 * dz) high = Math.max(high, dy / dz); });
    // (62 degrees high: the lower third of the picture ends 0.2 below the middle, as long as the aircraft flies level.)
    expect(high).toBeLessThan(-0.2 + 0.015);
    expect(near).toBeGreaterThan(0.42);
    m.seat!(0);
  });

  it("leaves whoever sits there alone, whatever the wings do", () => {
    m.seat!(1, true);
    const worst: string[] = [];
    const flown = (name: string, hands: (t: number) => { x: number; y: number; beat: number; fold: number }, sand = false): void => {
      const f = createFlight(SPECS[kind], { x: 0, z: 0, y: sand ? SPECS[kind].stand : 600, heading: 0, speed: sand ? 0 : 42 }), pose = newPose();
      for (let i = 0; i < 120 * 7; i++) {
        const h = hands(i / 120);
        step(f, h, calm, 1 / 120); f.events.length = 0;
        if (i % 4) continue;
        poseWings(f, h, pose, 1 / 30); m.update(pose, f.speed, f.t, 1 / 30);
        if (i % 12) continue;
        m.berth!(at);
        const inside = body(at);
        let deep = 0, what = 0;
        // (Of the hard parts only those of wings, legs and tail: the seat itself has to touch.)
        corners(m, (x, y, z, joint) => { if (joint >= 0 && joint < SIDES && joint !== 3) return; const d = inside(x, y, z); if (d > deep) { deep = d; what = joint; } });
        if (deep > 0.01) worst.push(`${name} ${(i / 120).toFixed(1)}s ${deep.toFixed(2)} joint ${what}`);
      }
    };
    flown("beats", () => ({ x: 0, y: 0.2, beat: 1, fold: 0 }));
    flown("dives", (t) => ({ x: 0, y: t > 3 ? 1 : 0, beat: 0, fold: t < 3 ? 1 : 0 }));
    flown("turns", (t) => ({ x: Math.sin(t * 2) > 0 ? 1 : -1, y: 0.5, beat: t > 4 ? 1 : 0, fold: 0 }));
    flown("rests", () => ({ x: 0, y: 0, beat: 0, fold: 0 }), true);
    expect(worst.slice(0, 6)).toEqual([]);
    m.seat!(0);
  });
});

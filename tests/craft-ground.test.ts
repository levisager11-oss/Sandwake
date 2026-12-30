// The aircraft as one finds it on foot: how it rests on the sand, what is broken on it and how that is mended. Without a picture.
import { beforeAll, beforeEach, describe, expect, it } from "vitest";
import type { Mesh, SkinnedMesh } from "three";
import type { Pose } from "../src/core/types";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft as Kind } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { createCraft, footprint, type Craft } from "../src/render/craft";
import { FULMAR_KIT } from "../src/render/craft/fulmar";
import { KESTREL_KIT } from "../src/render/craft/kestrel";
import { HERON_KIT } from "../src/render/craft/heron";
import { TOES, sideOf } from "../src/render/craft/joints";
import type { Kit } from "../src/render/craft/kit";
import { LAMMER_KIT } from "../src/render/craft/lammer";
import { createLife } from "../src/render/craft/life";
import { createRest } from "../src/render/craft/rest";
import { NODES, createRig, solve } from "../src/render/craft/rig";
import { SHRIKE_KIT } from "../src/render/craft/shrike";
import { SWIFT_KIT } from "../src/render/craft/swift";
import { oval } from "../src/walk/walker";

const KITS: Record<Kind, Kit> = { heron: HERON_KIT, swift: SWIFT_KIT, lammer: LAMMER_KIT, shrike: SHRIKE_KIT, fulmar: FULMAR_KIT, kestrel: KESTREL_KIT };
/** How far a walker's eyes keep from what they cannot walk through (m), and how far a hand reaches from there. */
const ROOM = 0.35, REACH = 1.75;

beforeAll(() => {
  // Nobody looks at the paint here: a pen that draws nothing.
  const pen = new Proxy({}, { get: (_, name) => name === "getImageData" ? (_x: number, _y: number, w: number, h: number) => ({ data: new Uint8ClampedArray(w * h * 4) }) : () => ({ addColorStop() { /* nothing */ } }), set: () => true });
  Object.assign(globalThis, { document: { createElement: () => ({ getContext: () => pen }) } });
});

/** As the flight has it a while after landing; `t` runs on so that everything that sways is seen. */
function rested(kind: Kind): Pose {
  const pose = newPose(), f = createFlight(SPECS[kind], { x: 0, z: 0, y: SPECS[kind].stand, heading: 0, speed: 0 });
  Object.assign(f, { onSand: true, rest: 9, speed: 0, above: 0, power: 0, phase: 0 });
  for (let i = 0; i < 300; i++) poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, pose, 1 / 60);
  return pose;
}
const drawn = (m: Craft): number => m.group.children.reduce((n, o) => n + ((o as Mesh).visible ? (o as Mesh).geometry.drawRange.count === Infinity ? (o as Mesh).geometry.index!.count : (o as Mesh).geometry.drawRange.count : 0), 0) / 3;
const run = (m: Craft, pose: Pose, seconds: number, speed = 0, from = 0): void => { for (let i = 0; i < seconds * 30; i++) m.update(pose, speed, from + i / 30, 1 / 30); };

describe.each(CRAFTS.map((c) => [c] as const))("the %s on the sand", (kind) => {
  const kit = KITS[kind], { stand } = SPECS[kind], pose = rested(kind), at = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  let m: Craft;
  beforeAll(() => { m = createCraft(kind, { fine: false, level: 3 }); m.vacant(true); run(m, pose, 4); });
  beforeEach(() => m.sores.forEach((_, i) => m.harm(i, -1)));

  it("rests on its feet and touches the sand with nothing else", () => {
    for (let t = 0; t < 30; t += 2.7) {
      run(m, pose, 0.2, 0, 4 + t);
      const cloth = m.group.children[1] as Mesh, p = cloth.geometry.getAttribute("position").array, e = cloth.matrix.elements;
      let low = Infinity;
      for (const i of cloth.geometry.index!.array.slice(0, cloth.geometry.drawRange.count)) low = Math.min(low, e[1] * p[i * 3] + e[5] * p[i * 3 + 1] + e[9] * p[i * 3 + 2] + e[13] + stand);
      expect(low).toBeGreaterThan(0);
      // The bones of the wings, and with them their thickest ends.
      const { boneMatrices: b } = (m.group.children[0] as SkinnedMesh).skeleton;
      for (let j = 0; j < b!.length / 16; j++) {
        const x = b![j * 16 + 12], y = b![j * 16 + 13], z = b![j * 16 + 14];
        if (b![j * 16 + 15] && (x || y || z)) expect(e[1] * x + e[5] * y + e[9] * z + e[13] + stand, `joint ${j}`).toBeGreaterThan(-0.01);
      }
    }
  });

  it("puts each foot on its own bit of sand", () => {
    const { boneMatrices: b } = (m.group.children[0] as SkinnedMesh).skeleton, e = (m.group.children[0] as Mesh).matrix.elements, { stout, toes } = kit.legs, ribs = kit.skin.wing.ribs.length;
    // A crest that falls away to both sides and rises to the rear.
    const crest = (x: number, z: number): number => 50 - stand - 0.12 * Math.abs(x) + 0.1 * z;
    m.group.position.set(0, 50, 0); m.underfoot(crest); run(m, pose, 3);
    for (let left = 0; left < 2; left++) {
      const j = (sideOf(left, ribs) + TOES) * 16, at = (along: number): number[] => [0, 1, 2].map((i) => b![j + 12 + i] + b![j + i] * along);
      for (const along of [0, toes * 0.8]) {
        const [x, y, z] = at(along), high = e[1] * x + e[5] * y + e[9] * z + e[13] + 50;
        // (The joint sits above the sole, and the sole has sunk in.)
        expect(high - crest(x, e[2] * x + e[6] * y + e[10] * z + e[14]), `${left ? "left" : "right"}, ${along}`).toBeCloseTo((0.066 - 0.055) * stout, 1);
      }
    }
    m.underfoot(null); m.group.position.set(0, 0, 0); run(m, pose, 3);
  });

  it("keeps its rams in one piece", () => {
    const rest = createRest(kit.sits, kit.legs), rig = createRig(kit.skin.wing), p = kit.manner?.(pose, 0, 0, newPose()) ?? pose;
    for (let share = 0; share <= 1; share += 0.1) for (let t = 0; t < 40; t += 1.3) {
      const q = { ...p, stand: 1, right: { ...p.right, fold: p.right.fold * share }, left: { ...p.left, fold: p.left.fold * share } };
      rest.update(q, t, false);
      solve(kit.skin.wing, rig, rest.wing(q.right, 0), 0, t, 0, null, 0, rest.roof);
      kit.rams.forEach(({ from, to, barrel, rod }, i) => {
        const a = rig.arm, d = Math.hypot(...[0, 1, 2].map((c) => a[9 + c] + a[c] * to[0] + a[3 + c] * to[1] + a[6 + c] * to[2] - from[c]));
        expect(d, `ram ${i}`).toBeGreaterThan(Math.max(barrel, rod));
        if (rod) expect(d, `ram ${i}`).toBeLessThan(barrel + rod - 0.02);
      });
    }
  });

  it("has five sore places all round it, each within reach of somebody who stands beside it", () => {
    expect(m.sores.length).toBe(5);
    for (const k of ["cloth", "rib", "cable"]) expect(m.sores.some((s) => s.kind === k), k).toBe(true);
    const { long, wide, back } = footprint(kind), sides = [0, 0];
    for (const much of [1, 0]) m.sores.forEach((_, i) => {
      m.harm(i, 1); m.harm(i, much); run(m, pose, 1);
      m.sore(i, at);
      expect(at.y + stand, `place ${i}`).toBeGreaterThan(0.4); expect(at.y + stand, `place ${i}`).toBeLessThan(2.12);
      expect(Math.hypot(at.nx, at.ny, at.nz)).toBeCloseTo(1, 1);
      const eye = { x: at.x, z: at.z };
      oval(eye, 0, back, 0, long, wide, ROOM);
      expect(Math.hypot(eye.x - at.x, eye.z - at.z), `place ${i}`).toBeLessThan(REACH);
      if (Math.abs(at.x) > 0.3) sides[at.x > 0 ? 0 : 1]++;
      m.harm(i, -1);
    });
    expect(Math.min(...sides)).toBeGreaterThan(0);
  });

  it("costs nothing while it is whole, and is as new again when one asks for it", () => {
    const whole = drawn(m), meshes = m.group.children.length, sail = (m.group.children[1] as Mesh).geometry, before = [...sail.index!.array.slice(0, sail.drawRange.count)];
    m.sores.forEach((s, i) => {
      m.harm(i, 1); run(m, pose, 0.1);
      const torn = drawn(m);
      if (s.kind !== "rib") expect(torn).not.toBe(whole);
      // Mended bit by bit: always more to be seen of it, and at the end a patch or a splint that stays.
      for (let much = 1; much >= 0; much -= 0.05) { m.harm(i, Math.max(0, much)); run(m, pose, 0.05); }
      m.harm(i, 0);
      expect(drawn(m), `place ${i}, mended`).toBeGreaterThan(whole);
      m.harm(i, 0); m.harm(i, -1);
      expect(drawn(m), `place ${i}, new`).toBe(whole);
    });
    expect(m.group.children.length).toBe(meshes);
    expect([...sail.index!.array.slice(0, sail.drawRange.count)]).toEqual(before);
    // One that never was torn gets no patch.
    m.harm(0, 0); expect(drawn(m)).toBe(whole);
  });

  it("holds together torn and mended, also in the wildest air", () => {
    const wild = newPose(), sail = (m.group.children[1] as Mesh).geometry, p = sail.getAttribute("position").array, n = sail.getAttribute("normal").array, uv = sail.getAttribute("uv").array;
    m.sores.forEach((_, i) => m.harm(i, 1));
    for (let i = 0; i < 200; i++) {
      for (const w of [wild.left, wild.right]) { w.flap = 0.7 * Math.cos(i * 0.3); w.fold = Math.min(1, Math.max(0, Math.sin(i * 0.05))); w.billow = 1.4 * Math.sin(i * 0.2); }
      wild.power = 1; wild.phase = (i * 0.05) % 1; wild.shiver = (i % 60) / 60; wild.stand = i > 150 ? 1 : 0;
      if (i > 100) m.sores.forEach((_, k) => m.harm(k, Math.max(0, 1.6 - i / 100)));
      m.update(wild, i > 150 ? 0 : 60, i / 30, 1 / 30);
      const index = sail.index!.array, { count } = sail.drawRange;
      for (let k = 0; k < count; k++) { const v = index[k]; if (!(Math.hypot(p[v * 3], p[v * 3 + 1], p[v * 3 + 2]) < 40) || !(Math.hypot(n[v * 3], n[v * 3 + 1], n[v * 3 + 2]) > 0.4) || !(uv[v * 2] >= 0 && uv[v * 2] <= 1 && uv[v * 2 + 1] >= 0 && uv[v * 2 + 1] <= 1)) throw new Error(`point ${v} is lost in picture ${i}`); }
    }
    m.sores.forEach((_, i) => m.harm(i, -1));
  });

  it("offers rings to tie it down by, on the hull and wherever that is", () => {
    run(m, pose, 2);
    const ring = ([0, 1, 2, 3] as const).map((i) => { const o = { x: 0, y: 0, z: 0 }; m.hitch(i, o); return o; });
    expect(ring[0].z).toBeLessThan(ring[2].z); expect(ring[2].z).toBeLessThan(ring[1].z);
    expect(ring[2].x).toBeGreaterThan(0.2); expect(ring[3].x).toBeCloseTo(-ring[2].x, 5); expect(ring[3].y).toBeCloseTo(ring[2].y, 5);
    m.group.position.set(100, 7, -40); m.group.updateMatrixWorld();
    const o = { x: 0, y: 0, z: 0 }; m.hitch(1, o);
    expect([o.x - 100, o.y - 7, o.z + 40]).toEqual([ring[1].x, ring[1].y, ring[1].z].map((v) => expect.closeTo(v, 4)));
    m.group.position.set(0, 0, 0);
  });

  it("takes off without digging a wing into the sand", () => {
    const calm = { ground: () => 0, wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = o.y = o.z = 0; return o; } };
    const f = createFlight(SPECS[kind], { x: 0, y: stand, z: 0, heading: 0, speed: 0 }), up = newPose(), own = newPose(), life = createLife(kit.soft), rig = createRig(kit.skin.wing);
    let low = Infinity;
    for (let i = 0; i < 9 * 120; i++) {
      const hands = { x: 0, y: 0.1, beat: i > 360 ? 1 : 0, fold: 0 };
      step(f, hands, calm, 1 / 120); f.events.length = 0;
      if (i % 2) continue;
      poseWings(f, hands, up, 1 / 60);
      const p = kit.manner?.(up, f.speed, f.t, own) ?? up;
      life.update(p, f.speed, 1 / 60); solve(kit.skin.wing, rig, p.right, 0, 0, 0, life.sides[0]);
      if (i > 360) for (const r of rig.ribs) low = Math.min(low, f.y + r[NODES - 1][10]);
    }
    expect(low).toBeGreaterThan(0.4);
  });

  it("stands up again for the flight, exactly as it was built", () => {
    const up = newPose();
    m.vacant(false); run(m, up, 3, 40);
    const e = (m.group.children[0] as Mesh).matrix.elements;
    expect([...e]).toEqual([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]);
    m.vacant(true);
  });
});

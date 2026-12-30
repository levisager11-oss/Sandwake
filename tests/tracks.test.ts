import { Mesh, Vector2, Vector3, Vector4, type BufferGeometry, type DataTexture, type InterleavedBufferAttribute } from "three";
import { describe, expect, it } from "vitest";
import type { Light } from "../src/render/api";
import { figureUniforms, LIMBS, stand } from "../src/render/figure";
import { ACROSS, ALONG, paintPrints, printAt, SHAPES, TALL, WIDE } from "../src/render/prints";
import { boulder } from "../src/render/scatter/forms";
import { createTracks, PRINTS, RESTS, trodUniforms, type Tracks } from "../src/render/tracks";
import { DRIES } from "../src/render/tracks.glsl";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";

const flat = { ground: () => 0 }, face = { ground: (x: number) => -0.72 * x }, origin = { x: 0, z: 0 };
const light = { dir: new Vector3(-0.8, 0.6, 0), direct: 1 } as unknown as Light;
const go = (t: Tracks, w: Walker, legs: Partial<Legs>, world: { ground(x: number, z: number): number }, seconds: number): void => {
  for (let i = 0; i < seconds * 60; i++) {
    w.steps.length = 0;
    walk(w, { x: 0, y: 0, run: false, turn: 0, tilt: 0, ...legs }, world, [], 1 / 60);
    t.update(w, light, 1, world.ground, origin, 1 / 60);
    for (const s of w.steps) t.step(s);
  }
};
const shown = (t: Tracks): { mesh: Mesh; geometry: BufferGeometry; prints: number } => { const mesh = t.group.children[0] as Mesh, geometry = mesh.geometry; return { mesh, geometry, prints: PRINTS - geometry.drawRange.start / 12 }; };
/** How far the ripples are gone at a place in the world, 0 to 1. */
const trodden = (x: number, z: number): number => { const at = trodUniforms.uTrodAt.value as Vector4, p = (trodUniforms.uTrod.value as DataTexture).image, n = p.width; return (p.data as Uint8Array)[Math.floor(((z - at.y) * at.z + 0.5) * n) * n + Math.floor(((x - at.x) * at.z + 0.5) * n)] / 255; };

describe("the shapes that feet leave", () => {
  it("are deep at heel and ball, less between them, with a rim round about and nothing farther out", () => {
    for (const s of [0, 1, 2]) {
      const heel = printAt(s, 0, -0.1), ball = printAt(s, 0, 0.07), waist = printAt(s, 0, -0.03);
      expect(heel).toBeLessThan(-0.022); expect(ball).toBeLessThan(-0.022); expect(waist).toBeGreaterThan(Math.min(heel, ball));
      let rim = -1; for (let u = 0.05; u < 0.14; u += 0.005) rim = Math.max(rim, printAt(s, u, 0.07));
      expect(rim).toBeGreaterThan(0.002); expect(rim).toBeLessThan(0.02);
      expect(Math.abs(printAt(s, ACROSS / 2, 0.1))).toBeLessThan(1e-3);
    }
    expect(printAt(2, 0, 0.09)).toBeLessThan(printAt(0, 0, 0.09)); // running digs
  });
  it("end flat at their edges, and a furrow goes on where it began", () => {
    const p = paintPrints(), high = (s: number, i: number, j: number): number => p[(j * SHAPES * WIDE + s * WIDE + i) * 4];
    for (let s = 0; s < SHAPES; s++) for (let j = 0; j < TALL; j++) for (const i of [0, WIDE - 1]) expect(Math.abs(high(s, i, j) - 127.5)).toBeLessThan(1.6);
    for (let i = 0; i < WIDE; i++) { expect(Math.abs(high(0, i, 0) - 127.5)).toBeLessThan(1.6); expect(Math.abs(high(3, i, 0) - high(3, i, TALL - 1))).toBeLessThan(9); }
  });
});

describe("tracks", () => {
  const sand = { uSunSoft: { value: 0.006 } }, X = 2934, Z = -30582; // on the back of a dune
  it("follow the walker, one print for every step, and level the ripples there", () => {
    const t = createTracks(sand), w = newWalker(X, Z, 0, flat);
    expect(shown(t).mesh.visible).toBe(false);
    go(t, w, { y: 1 }, flat, 5);
    const s = shown(t), at = s.geometry.getAttribute("position") as InterleavedBufferAttribute;
    expect(s.mesh.visible).toBe(true); expect(s.prints).toBeGreaterThan(8); expect(s.prints).toBeLessThan(16);
    // Left and right in turn, each ahead of the last.
    const mid = (n: number): Vector2 => { const m = new Vector2(); for (let k = 0; k < 6; k++) m.add(new Vector2(at.getX(n * 6 + k), at.getZ(n * 6 + k))); return m.multiplyScalar(1 / 6); };
    for (let n = 2; n < s.prints; n++) { expect(mid(n).y).toBeLessThan(mid(n - 1).y - 0.5); expect(Math.sign(mid(n).x - X)).toBe(-Math.sign(mid(n - 1).x - X)); }
    const last = mid(s.prints - 1);
    expect(trodden(last.x, last.y)).toBeGreaterThan(0.9); expect(trodden(last.x + 0.6, last.y)).toBe(0);
    t.dispose();
  });
  it("are deep in the sand of a dune and hardly to be seen on hard clay", () => {
    const deep = [[X, Z], [2357.5, -29025.8]].map(([x, z]) => {
      const t = createTracks(sand), w = newWalker(x, z, 0, flat);
      go(t, w, { y: 1 }, flat, 1.5);
      const d = shown(t).geometry.getAttribute("aLife").getY(0);
      t.dispose();
      return d;
    });
    expect(deep[0]).toBeGreaterThan(0.8); expect(deep[1]).toBeLessThan(0.45);
  });
  it("are gone after the storm, and never more than there is room for", () => {
    const t = createTracks(sand), w = newWalker(0, 0, 0, flat);
    go(t, w, { y: 1, run: true, turn: 0.004 }, flat, 3);
    t.wipe(); t.update(w, light, 1, flat.ground, origin, 1 / 60);
    expect(shown(t).mesh.visible).toBe(false); expect((trodUniforms.uTrodAt.value as Vector4).w).toBe(0);
    for (let i = 0; i < PRINTS + 50; i++) t.step({ x: i * 0.7, z: 0, yaw: Math.PI / 2, left: i % 2 === 0, deep: 0.5 });
    t.update(null, light, 0, flat.ground, origin, 1 / 60);
    expect(shown(t).prints).toBe(PRINTS); expect(shown(t).geometry.drawRange.start).toBe(0);
    t.dispose();
  });
  it("become a furrow without gaps where one slides", () => {
    const t = createTracks(sand), w = newWalker(0, 0, Math.PI / 2, face);
    go(t, w, {}, face, 6);
    const s = shown(t), at = s.geometry.getAttribute("position") as InterleavedBufferAttribute;
    expect(w.x).toBeGreaterThan(6); expect(s.prints).toBeGreaterThan(12);
    const n = s.prints - 1;
    for (let k = 0; k < 2; k++) expect(Math.hypot(at.getX(n * 6 + k) - at.getX((n - 1) * 6 + 4 + k), at.getZ(n * 6 + k) - at.getZ((n - 1) * 6 + 4 + k))).toBeLessThan(0.02);
    expect(at.getY(n * 6)).toBeCloseTo(face.ground(at.getX(n * 6)), 3);
    t.dispose();
  });
});

describe("water under feet", () => {
  const life = (t: Tracks, at: number): number[] => { const a = shown(t).geometry.getAttribute("aLife"), k = shown(t).geometry.getAttribute("aShape"); return [k.getZ(at), a.getX(at), a.getY(at)]; };
  it("a wet foot leaves a print on crust that has dried within twenty seconds, and lays no ripple flat", () => {
    const t = createTracks({}); t.update(null, light, 0, flat.ground, origin, 1 / 60); t.wet({ x: 3, z: 4, yaw: 0, left: true, deep: 0.6 }, 0.7); t.update(null, light, 0, flat.ground, origin, 1 / 60);
    expect(shown(t).prints).toBe(1); expect(shown(t).mesh.visible).toBe(true); const [shape, , wet] = life(t, 0); expect(shape).toBeGreaterThanOrEqual(8); expect(wet).toBeCloseTo(0.7, 5); expect((trodUniforms.uTrodAt.value as Vector4).w).toBe(0);
    expect(DRIES).toBeLessThanOrEqual(20); expect(DRIES).toBeGreaterThan(10); t.dispose();
  });
  it("dry soles leave none", () => { const t = createTracks({}); t.update(null, light, 0, flat.ground, origin, 1 / 60); t.wet({ x: 3, z: 4, yaw: 0, left: true, deep: 0.6 }, 0); t.update(null, light, 0, flat.ground, origin, 1 / 60); expect(shown(t).mesh.visible).toBe(false); t.dispose(); });
  it("drops are drawn while they fly and not after", () => {
    const t = createTracks({}); t.update(null, light, 0, flat.ground, origin, 1 / 60); for (let i = 0; i < 500; i++) t.drop(0, 0, 0, 1, 2, 0, 0.005, 1.4); t.update(null, light, 0, flat.ground, origin, 1 / 60); expect(shown(t).mesh.visible).toBe(true);
    for (let i = 0; i < 90; i++) t.update(null, light, 0, flat.ground, origin, 1 / 60); expect(shown(t).mesh.visible).toBe(false); t.dispose();
  });
});

describe("what stands on the sand", () => {
  it("is shown where it stands, also when nobody has walked, and is gone when it leaves", () => {
    const t = createTracks({}), slope = { ground: (x: number) => 0.2 * x };
    t.rest([{ x: 10, z: 4, yaw: 0, long: 0.6, wide: 0.3 }], slope.ground);
    t.update(null, light, 0, slope.ground, origin, 1 / 60);
    const { mesh, geometry } = shown(t), at = geometry.getAttribute("position") as InterleavedBufferAttribute, first = PRINTS * 6;
    expect(mesh.visible).toBe(true); expect(geometry.drawRange.count).toBe(RESTS * 6);
    for (let k = 0; k < 4; k++) { expect(Math.abs(at.getX(first + k) - 10)).toBeCloseTo(0.3, 4); expect(Math.abs(at.getZ(first + k) - 4)).toBeCloseTo(0.6, 4); expect(at.getY(first + k)).toBeCloseTo(0.2 * at.getX(first + k), 4); }
    t.rest([], slope.ground); t.update(null, light, 0, slope.ground, origin, 1 / 60);
    expect(shown(t).mesh.visible).toBe(false);
    t.dispose();
  });
});

describe("one's own shadow", () => {
  const limbs = figureUniforms.uLimbs.value as Vector4[], sun = new Vector3(0.98, 0.2, 0).normalize();
  const pose = (gait: number, pace: number, over: Partial<Walker> = {}): void => stand({ ...newWalker(5, 9, 0, flat), gait, pace, vz: -pace, ...over }, sun, 0.005, 1, flat.ground, 0, 0, 0.016);
  // (Looking along -z with the sun at the right, "across" is the way one walks.)
  const ahead = (i: number): number => limbs[i].z * Math.sign((figureUniforms.uFigureX.value as Vector4).z || 1) * -1;
  it("walks: the left foot is in front with even steps, the right one with odd ones", () => {
    pose(4, 2); expect(ahead(2)).toBeGreaterThan(ahead(5) + 0.4);
    pose(5, 2); expect(ahead(5)).toBeGreaterThan(ahead(2) + 0.4);
    pose(4, 0); expect(Math.abs(ahead(2) - ahead(5))).toBeLessThan(0.1);
  });
  it("is as tall as a person, stands on the ground, and lies away from the sun", () => {
    for (const [gait, pace, slide] of [[0, 0, 0], [2.3, 2, 0], [3.7, 4.9, 0], [1.4, 2.5, 1]] as const) {
      pose(gait, pace, { slide });
      const thick = figureUniforms.uThick.value as Float32Array;
      let top = -9, low = 9;
      for (let i = 0; i < 16; i++) { top = Math.max(top, limbs[i].y + thick[i * 2], limbs[i].w + thick[i * 2 + 1]); low = Math.min(low, limbs[i].y - thick[i * 2], limbs[i].w - thick[i * 2 + 1]); }
      expect(top - low).toBeGreaterThan(1.5); expect(top - low).toBeLessThan(2.05);
      expect(low).toBeGreaterThan(-1.02);
    }
    expect(limbs.length).toBe(LIMBS);
    const z = figureUniforms.uFigureZ.value as Vector4, behind = (x: number): number => z.x * x + z.y * 0 + z.z * 9 + z.w;
    expect(behind(1)).toBeGreaterThan(2); expect(behind(9)).toBeLessThan(0);
  });
  it("is gone in the shade, at night without a moon, and when nobody walks", () => {
    pose(0, 0); expect(figureUniforms.uFigure.value).toBeGreaterThan(0);
    stand(newWalker(0, 0, 0, flat), sun, 0.005, 0, flat.ground, 0, 0, 0.016); expect(figureUniforms.uFigure.value).toBe(0);
    pose(0, 0); stand(null, sun, 0.005, 1, flat.ground, 0, 0, 0.016); expect(figureUniforms.uFigure.value).toBe(0);
  });
});

describe("a stone seen from close by", () => {
  it("is closed at the top and about as large as the one seen from afar", () => {
    const s = boulder(), n = s.points;
    expect(Math.max(...s.index)).toBe(n - 1); expect(s.at.every(Number.isFinite)).toBe(true);
    let wide = 0, high = 0;
    for (let i = 0; i < n; i++) { wide = Math.max(wide, Math.hypot(s.at[i * 3], s.at[i * 3 + 2])); high = Math.max(high, s.at[i * 3 + 1]); expect(Math.hypot(s.normal[i * 3], s.normal[i * 3 + 1], s.normal[i * 3 + 2])).toBeCloseTo(1, 4); }
    expect(wide).toBeGreaterThan(0.42); expect(wide).toBeLessThan(0.85); expect(high).toBeGreaterThan(0.25); expect(high).toBeLessThan(0.65);
    expect(s.normal[(n - 1) * 3 + 1]).toBeGreaterThan(0.6);
  });
});

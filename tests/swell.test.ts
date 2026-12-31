import { afterEach, describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { newWalker, walk } from "../src/walk/walker";
import { liftAt, REACH, slopeOf, swell, SWELL_GLSL, swellAt, type Swell } from "../src/world/swell";

const some = (k: number): number => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); }, waves: Swell[] = [{ x: 0, z: 0, way: 0, speed: 16, bend: 0, high: 14 }, { x: 50300, z: -41200, way: 2.3, speed: 16, bend: 0.004, high: 9 }, { x: -800, z: 90, way: -1.1, speed: 16, bend: -0.006, high: 12 }];
const places = (s: Swell, n: number): [number, number][] => Array.from({ length: n }, (_, k) => { const a = some(k) * 6.283, r = some(k + 0.5) ** 0.6 * 340; return [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r]; });
afterEach(() => { swell.high = 0; });

describe("the wave in the sand", () => {
  it("is as high as it is said to be, steep before and long behind, and nowhere far off", () => { const s = waves[0]; expect(swellAt(0, 0, s)).toBeCloseTo(14, 1); expect(swellAt(0, -30, s)).toBeLessThan(1.2); expect(swellAt(0, 30, s)).toBeGreaterThan(7); expect(swellAt(0, REACH + 1, s)).toBe(0); expect(Math.abs(swellAt(200, 0, s))).toBeLessThan(0.01); expect(swellAt(0, 0, { ...s, high: 0 })).toBe(0); });
  it("has no edges: a step is never more than a slope, and where it ends it has ended before", () => { for (const s of waves) for (const [x, z] of places(s, 400)) for (const [u, v] of [[0.1, 0], [0, 0.1]]) expect(Math.abs(swellAt(x + u, z + v, s) - swellAt(x, z, s))).toBeLessThan(0.1); });
  it("slopes as it rises", () => { const o = { x: 0, z: 0 }; for (const s of waves) for (const [x, z] of places(s, 200)) { slopeOf(x, z, o, s); const h = 0.02; expect(o.x).toBeCloseTo((swellAt(x + h, z, s) - swellAt(x - h, z, s)) / (2 * h), 1); expect(o.z).toBeCloseTo((swellAt(x, z + h, s) - swellAt(x, z - h, s)) / (2 * h), 1); } });
  it("is the same in the picture: the text of the shader gives the same height", () => {
    const body = /float swellAt\(float x, float z\) \{([\s\S]*?)\n\}/.exec(SWELL_GLSL)![1].replace(/\bfloat\b/g, "let");
    const card = new Function("x", "z", "uSwellA", "uSwellB", "const max = Math.max, bell = (v) => Math.exp(-v * v), smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };" + body) as (x: number, z: number, a: object, b: object) => number;
    // (The scene has its own middle near the eye: only differences go to the card.)
    for (const s of waves) { const ox = Math.round(s.x / 1000) * 1000, oz = Math.round(s.z / 1000) * 1000, A = { x: s.x - ox, y: s.z - oz, z: Math.sin(s.way), w: Math.cos(s.way) }, B = { x: s.bend, y: s.high }; for (const [x, z] of places(s, 400)) if (Math.hypot(x - s.x, z - s.z) < REACH) expect(card(x - ox, z - oz, A, B)).toBeCloseTo(swellAt(x, z, s), 2); }
  });
});
describe("a wave that goes by under somebody", () => {
  const world = { ground: (x: number, z: number): number => 20 + swellAt(x, z), lifts: (x: number, z: number): number => liftAt(x, z), wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = o.y = o.z = 0; return o; } };
  for (const kind of CRAFTS) it("lifts and lets down the " + kind + " that stands there, without harm", () => {
    const spec = SPECS[kind], f = createFlight(spec, { x: 0, z: 0, y: 20 + spec.stand, heading: 0.6, speed: 0 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; Object.assign(f, { onSand: true, rest: 1 }); Object.assign(swell, { x: -260, z: 6, way: Math.PI / 2, speed: 16, bend: 0, high: 13 }); let top = 0, off = 0, hard = 0, deep = 0;
    for (let n = 0; n < 40 * 120; n++) { swell.x += 16 / 120; step(f, c, world, 1 / 120); top = Math.max(top, f.y - spec.stand - 20); off = Math.max(off, f.y - spec.stand - world.ground(f.x, f.z)); deep = Math.max(deep, world.ground(f.x, f.z) - f.y + spec.stand); for (const e of f.events) if ("hard" in e) hard = Math.max(hard, e.hard); f.events.length = 0; }
    expect(f.crashed).toBe(false); expect(top, "it is lifted").toBeGreaterThan(9); expect(off, "it hangs in the air").toBeLessThan(1.5); expect(deep, "it is under the sand").toBeLessThan(0.6); expect(hard, "a blow").toBeLessThan(6); expect(f.onSand).toBe(true);
  });
  it("carries a walker", () => { Object.assign(swell, { x: -200, z: 0, way: Math.PI / 2, speed: 16, bend: 0, high: 13 }); const w = newWalker(0, 0, 0, world), still = { x: 0, y: 0, turn: 0, tilt: 0, run: false } as never; let top = 0, gap = 0; for (let n = 0; n < 30 * 60; n++) { swell.x += 16 / 60; walk(w, still, { ground: world.ground, firm: () => 0 }, [], 1 / 60); top = Math.max(top, w.y - 20); gap = Math.max(gap, Math.abs(w.y - world.ground(w.x, w.z))); } expect(top).toBeGreaterThan(9); expect(gap).toBeLessThan(0.5); expect(Math.hypot(w.x, w.z), "one slides down its slopes a little").toBeLessThan(25); });
});

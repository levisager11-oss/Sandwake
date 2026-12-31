import { afterEach, describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { newWalker, walk } from "../src/walk/walker";
import { calmed, DENTED, liftAt, newSwell, REACH, slopeOf, swell, SWELL_GLSL, swellAt, type Dent, type Swell } from "../src/world/swell";

const some = (k: number): number => { const v = Math.sin(k * 127.1) * 43758.5453; return v - Math.floor(v); }, made = (o: Partial<Swell>, ...dents: Partial<Dent>[]): Swell => { const s = Object.assign(newSwell(), o); dents.forEach((d, k) => Object.assign(s.dents[k], d)); return s; };
/** The wave alone, near and far from the middle of the world; a dome that swells; a leap: a trench, and the trough where it has fallen. */
const waves: Swell[] = [made({ way: 0, speed: 16, high: 14 }), made({ x: 50300, z: -41200, way: 2.3, speed: 16, bend: 0.004, high: 9 }), made({ x: -800, z: 90, way: -1.1, speed: 16, bend: -0.006, high: 12 }), made({ x: 40, z: 10, way: 0.4, speed: 30, high: 3 }, { x: 60, z: -20, way: 0.4, wide: 16, deep: -10.5 }), made({}, { x: 300, z: 800, way: 2, long: 21, wide: 9.6, deep: 5, rim: 3.4 }, { x: 390, z: 830, way: 2, long: 36, wide: 12.5, deep: 8, rim: 4 })];
const places = (s: Swell, n: number): [number, number][] => Array.from({ length: n }, (_, k) => { const a = some(k) * 6.283, r = some(k + 0.5) ** 0.6 * 340; const c = s.high ? s : s.dents[k % 2]; return [c.x + Math.cos(a) * r * (s.high ? 1 : 0.4), c.z + Math.sin(a) * r * (s.high ? 1 : 0.4)]; });
afterEach(() => calmed());

describe("the wave in the sand", () => {
  it("is as high as it is said to be, steep before and long behind, and nowhere far off", () => { const s = waves[0]; expect(swellAt(0, 0, s)).toBeGreaterThan(12.5); expect(swellAt(0, 0, s)).toBeLessThan(15.5); expect(swellAt(0, -30, s)).toBeLessThan(1.2); expect(swellAt(0, 30, s)).toBeGreaterThan(7); expect(swellAt(0, REACH + 1, s)).toBe(0); expect(Math.abs(swellAt(200, 0, s))).toBeLessThan(0.01); expect(swellAt(0, 0, { ...s, high: 0 })).toBe(0); for (const { dents } of waves) for (const d of dents) { expect(d.long + d.wide * 5).toBeLessThan(DENTED); expect(Math.abs(swellAt(d.x + DENTED + 1, d.z, made({}, d)))).toBe(0); } });
  it("has no edges: a step is never more than a slope, and where it ends it has ended before", () => { for (const s of waves) for (const [x, z] of places(s, 400)) for (const [u, v] of [[0.1, 0], [0, 0.1]]) expect(Math.abs(swellAt(x + u, z + v, s) - swellAt(x, z, s))).toBeLessThan(0.16); });
  it("slopes as it rises", () => { const o = { x: 0, z: 0 }; for (const s of waves) for (const [x, z] of places(s, 200)) { slopeOf(x, z, o, s); const h = 0.02; expect(o.x).toBeCloseTo((swellAt(x + h, z, s) - swellAt(x - h, z, s)) / (2 * h), 1); expect(o.z).toBeCloseTo((swellAt(x, z + h, s) - swellAt(x, z - h, s)) / (2 * h), 1); } });
  /** What the graphics card works out, run as it stands. */
  const card = ((): (what: string, x: number, z: number, s: Swell) => { x: number; y: number } & number => {
    const text = SWELL_GLSL.slice(SWELL_GLSL.indexOf("float dentAt"), SWELL_GLSL.indexOf("bool swells")) + SWELL_GLSL.slice(SWELL_GLSL.indexOf("vec2 swellSlope"));
    const code = text.replace("vec2 s = uSwellB.y > 0.0 ? waveSlope(p.x, p.y) : vec2(0.0);", "const s = { x: 0, y: 0 }, plus = (q) => { s.x += q.x; s.y += q.y; }; if (uSwellB.y > 0.0) plus(waveSlope(p.x, p.y));").replace(/s \+= (dentSlope\([^;]*\));/g, "plus($1);")
      .replace(/(?:float|vec2) (\w+)\(([^)]*)\) \{/g, (_, name, list) => "function " + name + "(" + String(list).replace(/\b(float|vec4|vec2) /g, "") + ") {").replace(/\bfloat\b/g, "let");
    const run = new Function("what", "x", "z", "uSwellA", "uSwellB", "uDentA", "uDentB", "const { max, abs, sqrt, sin, cos } = Math, vec2 = (x, y) => ({ x, y }), bell = (v) => Math.exp(-v * v), clamp = (v, a, b) => Math.min(b, Math.max(a, v)), smoothstep = (a, b, v) => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };" + code + "return what === 'slope' ? swellSlope({ x, y: z }) : what === 'steepest' ? steepest() : swellAt(x, z);") as (...o: unknown[]) => { x: number; y: number } & number;
    // (The scene has its own middle near the eye: only differences go to the card.)
    return (what, x, z, s) => { const c = s.high ? s : s.dents[0], ox = Math.round(c.x / 1000) * 1000, oz = Math.round(c.z / 1000) * 1000, at = (p: { x: number; z: number; way: number }): object => ({ x: p.x - ox, y: p.z - oz, z: Math.sin(p.way), w: Math.cos(p.way) }); return run(what, x - ox, z - oz, at(s), { x: s.bend, y: s.high }, s.dents.map(at), s.dents.map((d) => ({ x: d.long, y: d.wide, z: d.deep, w: d.rim }))); };
  })(), within = (s: Swell, x: number, z: number): boolean => (!s.high || Math.hypot(x - s.x, z - s.z) < REACH) && s.dents.every((d) => !d.deep || Math.hypot(x - d.x, z - d.z) < DENTED);
  it("is the same in the picture: the text of the shader gives the same height", () => { for (const s of waves) for (const [x, z] of places(s, 400)) if (within(s, x, z)) expect(card("height", x, z, s)).toBeCloseTo(swellAt(x, z, s), 2); });
  it("slopes in the picture as it rises: worked out in one go, and never far from what four heights give", () => {
    const h = 1e-3; for (const s of waves) for (const [x, z] of places(s, 1500)) if (within(s, x, z)) { const q = card("slope", x, z, s), at = String([s.x, s.z, x, z]); expect(Math.abs(q.x - (swellAt(x + h, z, s) - swellAt(x - h, z, s)) / (2 * h)), at).toBeLessThan(0.004); expect(Math.abs(q.y - (swellAt(x, z + h, s) - swellAt(x, z - h, s)) / (2 * h)), at).toBeLessThan(0.004); }
  });
  it("is nowhere steeper than the picture thinks, which leaves its shadow out when the sun stands higher than that", () => {
    const o = { x: 0, z: 0 }; for (const s of waves) { let most = 0; for (const [x, z] of places(s, 4000)) { slopeOf(x, z, o, s); most = Math.max(most, Math.hypot(o.x, o.z)); } const said = card("steepest", 0, 0, s); expect(most).toBeLessThan(said); expect(said, "far too careful").toBeLessThan(most * 2.6); }
  });
});
describe("how fast the sand rises", () => {
  it("is what it does from one moment to the next, for a wave, a dome that swells and a hollow that falls in", () => {
    const dt = 1e-3, moves: [Swell, (s: Swell, t: number) => void][] = [[made({ way: 0.7, speed: 20, high: 12, rises: 1.5 }), (s, t) => { s.x = Math.sin(0.7) * 20 * t; s.z = -Math.cos(0.7) * 20 * t; s.high = 12 + 1.5 * t; }], [made({}, { way: 1, wide: 16, deep: -5, goes: 27, sinks: -6 }), (s, t) => { const d = s.dents[0]; d.x = Math.sin(1) * 27 * t; d.z = -Math.cos(1) * 27 * t; d.deep = -5 - 6 * t; }], [made({}, { way: 2, long: 30, wide: 12, deep: 6, rim: 3, sinks: 2, grows: -1 }), (s, t) => { const d = s.dents[0]; d.deep = 6 + 2 * t; d.rim = 3 - t; }]];
    for (const [s, go] of moves) for (let k = 0; k < 200; k++) { const x = (some(k) - 0.5) * 120, z = (some(k + 0.3) - 0.5) * 120; go(s, 0); const v = liftAt(x, z, s); go(s, dt); const b = swellAt(x, z, s); go(s, -dt); const a = swellAt(x, z, s); go(s, 0); expect(Math.abs((b - a) / (2 * dt) - v), String([x, z])).toBeLessThan(0.35); }
  });
});
describe("a wave that goes by under somebody", () => {
  const world = { ground: (x: number, z: number): number => 20 + swellAt(x, z), lifts: (x: number, z: number): number => liftAt(x, z), wind: (_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) => { o.x = o.y = o.z = 0; return o; } };
  for (const kind of CRAFTS) it("lifts and lets down the " + kind + " that stands there, without harm", () => {
    const spec = SPECS[kind], f = createFlight(spec, { x: 0, z: 0, y: 20 + spec.stand, heading: 0.6, speed: 0 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; Object.assign(f, { onSand: true, rest: 1 }); Object.assign(swell, { x: -260, z: 6, way: Math.PI / 2, speed: 16, bend: 0, high: 13, rises: 0 }); let top = 0, off = 0, hard = 0, deep = 0;
    for (let n = 0; n < 40 * 120; n++) { swell.x += 16 / 120; step(f, c, world, 1 / 120); top = Math.max(top, f.y - spec.stand - 20); off = Math.max(off, f.y - spec.stand - world.ground(f.x, f.z)); deep = Math.max(deep, world.ground(f.x, f.z) - f.y + spec.stand); for (const e of f.events) if ("hard" in e) hard = Math.max(hard, e.hard); f.events.length = 0; }
    expect(f.crashed).toBe(false); expect(top, "it is lifted").toBeGreaterThan(9); expect(off, "it hangs in the air").toBeLessThan(1.5); expect(deep, "it is under the sand").toBeLessThan(0.6); expect(hard, "a blow").toBeLessThan(6); expect(f.onSand).toBe(true);
  });
  it("carries a walker", () => { Object.assign(swell, { x: -200, z: 0, way: Math.PI / 2, speed: 16, bend: 0, high: 13 }); const w = newWalker(0, 0, 0, world), still = { x: 0, y: 0, turn: 0, tilt: 0, run: false } as never; let top = 0, gap = 0; for (let n = 0; n < 30 * 60; n++) { swell.x += 16 / 60; walk(w, still, { ground: world.ground, firm: () => 0 }, [], 1 / 60); top = Math.max(top, w.y - 20); gap = Math.max(gap, Math.abs(w.y - world.ground(w.x, w.z))); } expect(top).toBeGreaterThan(9); expect(gap).toBeLessThan(0.5); expect(Math.hypot(w.x, w.z), "one slides down its slopes a little").toBeLessThan(25); });
});

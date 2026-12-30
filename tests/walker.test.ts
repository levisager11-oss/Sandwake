import { describe, expect, it } from "vitest";
import { newWalker, oval, RUN, walk, WALK, type Legs, type Walker } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { look } from "../src/walk/eyes";
import { Quaternion, Vector3 } from "three";

const flat = { ground: () => 0 }, slope = (k: number) => ({ ground: (x: number) => k * x }), desert = { ground: height };
const none: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
const go = (w: Walker, legs: Partial<Legs>, world: { ground(x: number, z: number): number }, seconds: number, each = (_: Walker): void => {}): Walker => { for (let i = 0; i < seconds * 60; i++) { walk(w, { ...none, ...legs }, world, [], 1 / 60); each(w); } return w; };

describe("walking on sand", () => {
  it("goes where one looks, at a walk or a run", () => {
    const w = go(newWalker(0, 0, 0, flat), { y: 1 }, flat, 4);
    expect(w.pace).toBeCloseTo(WALK, 2); expect(w.z).toBeLessThan(-7); expect(Math.abs(w.x)).toBeLessThan(1e-6);
    expect(go(newWalker(0, 0, Math.PI / 2, flat), { y: 1, run: true }, flat, 4).vx).toBeCloseTo(RUN, 2);
    expect(go(newWalker(0, 0, 0, flat), { x: 1 }, flat, 2).x).toBeGreaterThan(3);
    expect(go(newWalker(0, 0, 0, flat), { y: -1, run: true }, flat, 3).pace).toBeCloseTo(WALK, 2);
  });
  it("the eyes go up and down with every step, without a jolt when a foot comes down", () => {
    for (const run of [false, true]) {
      const w = newWalker(0, 0, 0, flat), eye = new Vector3(), turn = new Quaternion(), up: number[] = []; for (let i = 0; i < 360; i++) { walk(w, { ...none, y: 1, run }, flat, [], 1 / 60); look(w, 0, false, eye, turn); if (i > 120) up.push(eye.y); }
      const speed = up.slice(1).map((y, i) => (y - up[i]) * 60), jolts = speed.slice(1).map((v, i) => Math.abs(v - speed[i]));
      expect(Math.max(...up) - Math.min(...up)).toBeGreaterThan(0.028); expect(Math.max(...jolts)).toBeLessThan(run ? 0.2 : 0.08); // (it was 1.53 and 0.58)
    }
  });
  it("whoever is moved out of something stands beside it, and is not thrown", () => {
    const w = newWalker(0.1, 0, 0, { ground: () => 0 }), post = (at: { x: number; z: number }): void => { const d = Math.hypot(at.x, at.z) || 1e-6; if (d < 0.45) { at.x *= 0.45 / d; at.z *= 0.45 / d; } }; for (let i = 0; i < 120; i++) walk(w, { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, { ground: () => 0, firm: () => 1 }, [post], 1 / 60); expect(Math.hypot(w.x, w.z)).toBeLessThan(0.56); expect(w.pace).toBeLessThan(0.05);
  });
  it("beside an edge one walks as anywhere: a drop is no slope one would have to climb", () => {
    const pace = (firm: number, off: number): number => { const w = newWalker(0.3, 0, off, { ground: () => 5 }); for (let i = 0; i < 60; i++) walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, { ground: (x) => x < 0 ? 0 : 5, firm: () => firm }, [(at) => { at.x = Math.max(at.x, 0.3); }], 1 / 60); return w.pace; };
    for (const off of [-0.6, -0.2, 0, 0.2]) expect(pace(1, off), String(off)).toBeGreaterThan(WALK * 0.78); expect(pace(0, 0.2)).toBeLessThan(WALK * 0.78);
  });
  it("is slow up a slope, quicker down it, and stops when one stops", () => {
    const up = go(newWalker(0, 0, Math.PI / 2, slope(0.35)), { y: 1 }, slope(0.35), 3), down = go(newWalker(0, 0, -Math.PI / 2, slope(0.35)), { y: 1 }, slope(0.35), 3);
    expect(up.pace).toBeLessThan(WALK * 0.55); expect(up.pace).toBeGreaterThan(0.4); expect(down.pace).toBeGreaterThan(WALK * 1.05);
    expect(go(up, {}, slope(0.35), 1).pace).toBeLessThan(0.05);
  });
  it("slides down a face that is too steep, even against one's will", () => {
    const w = go(newWalker(0, 0, Math.PI / 2, slope(0.72)), { y: 1 }, slope(0.72), 4);
    expect(w.vx).toBeLessThan(-0.5); expect(w.slide).toBeGreaterThan(0.9);
  });
  it("leaves a step on either side in turn, evenly spaced", () => {
    const w = go(newWalker(0, 0, 0, flat), { y: 1 }, flat, 6), s = w.steps.slice(3);
    expect(s.length).toBeGreaterThan(8);
    for (let i = 1; i < s.length; i++) { expect(s[i].left).toBe(!s[i - 1].left); expect(s[i - 1].z - s[i].z).toBeCloseTo(s[1].z - s[2].z, 0); expect(Math.sign(s[i].x)).toBe(s[i].left ? -1 : 1); }
  });
  it("never sinks into the dunes or floats over them", () => {
    let worst = 0;
    const w = newWalker(2579, -30152, 0.4, desert);
    go(w, { y: 1, run: true, turn: 0.002 }, desert, 60, (q) => { worst = Math.max(worst, Math.abs(q.y - height(q.x, q.z))); });
    expect(worst).toBeLessThan(0.4);
  });
  it("one looks up and down, but not over one's own back", () => {
    expect(go(newWalker(0, 0, 0, flat), { tilt: 0.1 }, flat, 2).pitch).toBeLessThan(1.3);
    expect(go(newWalker(0, 0, 0, flat), { tilt: -0.1 }, flat, 2).pitch).toBeGreaterThan(-1.3);
  });
  it("cannot be walked through: an oval pushes one to its edge, whichever way one comes", () => {
    for (const [x, z] of [[0.4, 0.2], [-1, 3], [0, 0], [1.2, -4]] as const) {
      const at = { x: 10 + x, z: 20 + z };
      oval(at, 10, 20, 0.7, 5, 1.5, 0.3);
      const s = Math.sin(0.7), c = Math.cos(0.7), a = (at.x - 10) * s - (at.z - 20) * c, b = (at.x - 10) * c + (at.z - 20) * s;
      expect((a / 5.3) ** 2 + (b / 1.8) ** 2).toBeGreaterThan(0.999);
    }
    const free = { x: 30, z: 20 }; oval(free, 10, 20, 0.7, 5, 1.5); expect(free).toEqual({ x: 30, z: 20 });
  });
});

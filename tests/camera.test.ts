import { describe, expect, it } from "vitest";
import type { World } from "../src/core/types";
import { createFlight, step } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { CLEAR, createChase } from "../src/render/camera";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

const dunes: World = { ground: height, wind: windAt };
const flat: World = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } };
const run = (world: World, seconds: number, hands: (t: number) => { x?: number; y?: number; beat?: number; fold?: number }, y: number, calm = false) => {
  const f = createFlight(HERON, { x: 40, y: world.ground(40, 90) + y, z: 90, heading: 0.6, speed: 40 });
  const c = createChase();
  c.calm = calm; c.reset(f);
  let low = Infinity, shook = 0, leant = 0;
  for (let i = 0; i < seconds * 60; i++) {
    for (let k = 0; k < 2; k++) step(f, { x: 0, y: 0, beat: 0, fold: 0, ...hands(i / 60) }, world, 1 / 120);
    if (f.crashed) break;
    c.update(f, world, 16 / 9, 1 / 60);
    low = Math.min(low, c.y - world.ground(c.x, c.z));
    shook = Math.max(shook, Math.abs(c.shakeX)); leant = Math.max(leant, Math.abs(c.roll));
  }
  return { f, c, low, shook, leant };
};

describe("the camera", () => {
  it("never goes under the sand", () => {
    for (const bend of [0, 0.3, -0.5, 0.8]) expect(run(dunes, 40, (t) => ({ x: bend, beat: t % 6 < 2 ? 1 : 0 }), 12).low).toBeGreaterThan(CLEAR - 0.01);
  });

  it("settles behind the aircraft and looks the same way", () => {
    const { f, c } = run(flat, 12, () => ({}), 400);
    const dx = f.x - c.x, dz = f.z - c.z, d = Math.hypot(dx, dz);
    expect(d).toBeGreaterThan(11);
    expect(d).toBeLessThan(20);
    expect(Math.atan2(dx, -dz)).toBeCloseTo(f.heading, 2);
    expect(c.heading).toBeCloseTo(f.heading, 2);
    expect(c.y).toBeGreaterThan(f.y);
  });

  it("falls back and opens up with speed", () => {
    const slow = run(flat, 8, () => ({}), 1500), fast = run(flat, 8, () => ({ fold: 1 }), 1500);
    const away = (r: typeof slow) => Math.hypot(r.f.x - r.c.x, r.f.y - r.c.y, r.f.z - r.c.z);
    expect(away(fast)).toBeGreaterThan(away(slow) + 3);
    expect(fast.c.fov).toBeGreaterThan(slow.c.fov + 8);
  });

  it("neither leans nor shakes when asked to be calm", () => {
    const wild = run(flat, 6, (t) => ({ x: 1, fold: t < 3 ? 1 : 0 }), 900), calm = run(flat, 6, (t) => ({ x: 1, fold: t < 3 ? 1 : 0 }), 900, true);
    expect(wild.leant).toBeGreaterThan(0.2);
    expect(wild.shook).toBeGreaterThan(0);
    expect(calm.leant).toBe(0);
    expect(calm.shook).toBe(0);
  });
  it("looks back at something behind and keeps one's own aircraft in the picture, and never goes into the sand for it", () => {
    for (const world of [flat, dunes]) {
      const f = createFlight(HERON, { x: 40, y: world.ground(40, 90) + 30, z: 90, heading: 0.6, speed: 45 }), c = createChase(); c.reset(f); let off = 0, low = Infinity, most = 0;
      for (let i = 0; i < 300; i++) { for (let k = 0; k < 2; k++) step(f, { x: 0, y: 0.1, beat: 0.6, fold: 0 }, world, 1 / 120); c.glanceX = i < 180 ? 2.4 : 0; c.round = i < 280 ? 0.86 : 0; c.update(f, world, 16 / 9, 1 / 60); most = Math.max(most, c.lookX); low = Math.min(low, c.y - world.ground(c.x, c.z)); const to = Math.atan2(f.x - c.x, c.z - f.z); off = Math.max(off, Math.abs(Math.atan2(Math.sin(to - c.heading - c.lookX), Math.cos(to - c.heading - c.lookX)))); }
      expect(most).toBeGreaterThan(2.3); expect(off, "radians from the middle").toBeLessThan(0.62); expect(low).toBeGreaterThanOrEqual(CLEAR - 1e-6); expect(Math.abs(c.lookX)).toBeLessThan(0.2);
    }
  });
});

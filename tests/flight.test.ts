import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { HERON, NEUTRAL, type Tuning } from "../src/flight/spec";

const calm: World = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } };
const hands = (c: Partial<Controls> = {}): Controls => ({ x: 0, y: 0, beat: 0, fold: 0, ...c });
const DT = 1 / 120;

function fly(f: Flight, seconds: number, c: Partial<Controls> | ((t: number) => Partial<Controls>) = {}, world = calm, dt = DT): Flight {
  const n = Math.round(seconds / dt);
  for (let i = 0; i < n; i++) step(f, hands(typeof c === "function" ? c(i * dt) : c), world, dt);
  return f;
}
const up = (y = 600, speed = 38, tuning: Tuning = NEUTRAL) => createFlight(HERON, { x: 0, y, z: 0, heading: 0, speed, tuning });

describe("the Heron", () => {
  it("glides by itself, far and without surprises", () => {
    const f = fly(up(), 20);
    const y = f.y, x = f.x, z = f.z;
    fly(f, 20);
    expect(f.speed).toBeGreaterThan(30);
    expect(f.speed).toBeLessThan(46);
    expect((y - f.y) / 20).toBeGreaterThan(1.5);
    expect((y - f.y) / 20).toBeLessThan(3.5);
    expect(Math.hypot(f.x - x, f.z - z)).toBeGreaterThan(600);
    expect(Math.abs(f.roll)).toBeLessThan(0.01);
  });

  it("climbs with its wings, at least 5 m/s", () => {
    const f = fly(up(300), 4, { beat: 1 });
    const y = f.y;
    fly(f, 4, { beat: 1 });
    expect((f.y - y) / 4).toBeGreaterThan(5);
    expect((f.y - y) / 4).toBeLessThan(18);
  });

  it("answers a beat at once", () => {
    const a = fly(up(), 0.35, { beat: 1 }), b = fly(up(), 0.35);
    expect(a.speed - b.speed).toBeGreaterThan(0.8);
  });

  it("drops like a stone with folded wings and turns the speed back into height", () => {
    const f = fly(up(900), 10);
    const y = f.y, v = f.speed;
    fly(f, 4, { fold: 1 });
    // Falling 145 m can give 30 m/s at the very most: nearly all of it has to arrive.
    expect(f.speed - v).toBeGreaterThan(27);
    expect(y - f.y).toBeGreaterThan(110);
    let low = f.y, top = -Infinity;
    for (let i = 0; i < 14 * 120; i++) {
      step(f, hands({ y: 0.8 }), calm, DT);
      if (f.y < low) low = f.y; else top = Math.max(top, f.y);
    }
    expect((top - low) / (y - low)).toBeGreaterThan(0.45);
    expect((top - low) / (y - low)).toBeLessThan(0.95);
  });

  it("swoops up by itself when the wings open after a dive", () => {
    const f = fly(up(900), 4, { fold: 1 });
    let climbed = false;
    for (let i = 0; i < 6 * 120; i++) { step(f, hands(), calm, DT); if (f.climb > 5) climbed = true; }
    expect(climbed).toBe(true);
  });

  it("turns a quarter in 2 to 4.5 seconds, leaning into it, and pays with speed or height", () => {
    const f = fly(up(), 10);
    const e = f.y + f.speed * f.speed / 22;
    let t = 0;
    const from = f.heading;
    while (f.heading - from < Math.PI / 2 && t < 10) { step(f, hands({ x: 1 }), calm, DT); t += DT; }
    expect(t).toBeGreaterThan(2);
    expect(t).toBeLessThan(4.5);
    expect(f.roll).toBeGreaterThan(0.9);
    const straight = fly(up(), 10 + t);
    expect(f.y + f.speed * f.speed / 22).toBeLessThan(straight.y + straight.speed ** 2 / 22 - 3);
    expect(e).toBeGreaterThan(f.y);
    fly(f, 3);
    expect(Math.abs(f.roll)).toBeLessThan(0.1);
  });

  it("turns to the left just the same", () => {
    const r = fly(up(), 3, { x: 1 }), l = fly(up(), 3, { x: -1 });
    expect(l.heading).toBeCloseTo(-r.heading, 6);
    expect(l.x).toBeCloseTo(-r.x, 4);
  });

  it("comes out of a stall by itself", () => {
    const f = fly(up(600, 38), 7, { y: 1 });
    const low = fly(f, 6);
    expect(low.speed).toBeGreaterThan(25);
    expect(low.y).toBeGreaterThan(380);
  });

  it("lifts off from the sand within 3 seconds", () => {
    const f = createFlight(HERON, { x: 0, y: HERON.stand, z: 0, heading: 0, speed: 0 });
    fly(f, 1);
    expect(f.onSand).toBe(true);
    expect(f.y).toBeCloseTo(HERON.stand, 2);
    fly(f, 3, { beat: 1 });
    expect(f.onSand).toBe(false);
    expect(f.y).toBeGreaterThan(HERON.stand + 2);
  });

  it("strains its wings by beating hard until they seize, and cools them by gliding", () => {
    const f = up(600);
    let t = 0;
    while (!f.seized && t < 40) { step(f, hands({ beat: 1 }), calm, DT); t += DT; }
    expect(t).toBeGreaterThan(9);
    expect(t).toBeLessThan(20);
    // Holding on does nothing while they are seized.
    fly(f, 1, { beat: 1 });
    expect(f.power).toBeLessThan(0.05);
    t = 0;
    while (f.seized && t < 20) { step(f, hands(), calm, DT); t += DT; }
    expect(t).toBeLessThan(7);
  });

  it("strains more in a pull-out at 100 m/s than at 50", () => {
    const pull = (v: number) => { const f = up(900, v); f.strain = 0.2; fly(f, 1.2, { y: 1 }); return f.strain; };
    expect(pull(100)).toBeGreaterThan(pull(50) + 0.05);
  });

  it("glides further close to the sand", () => {
    const near = createFlight(HERON, { x: 0, y: 6, z: 0, heading: 0, speed: 45 });
    const high = up(600, 45);
    fly(near, 5); fly(high, 5);
    expect(near.speed ** 2 / 22 + near.y - 6).toBeGreaterThan(high.speed ** 2 / 22 + high.y - 600 + 2);
  });

  it("forgives a soft touch and not a hard one", () => {
    const touch = (down: number) => {
      const f = createFlight(HERON, { x: 0, y: HERON.stand + 0.3, z: 0, heading: 0, speed: 30 });
      f.vy = -down;
      fly(f, 1);
      return f.crashed;
    };
    expect(touch(5.5)).toBe(false);
    expect(touch(25)).toBe(true);
  });

  it("slides to a stop on the sand and never sinks in", () => {
    const slope: World = { ...calm, ground: (x, z) => 0.12 * x - 0.08 * z };
    const f = createFlight(HERON, { x: 0, y: HERON.stand + 0.5, z: 0, heading: 0.4, speed: 24 });
    for (let i = 0; i < 12 * 120; i++) {
      step(f, hands({ y: -0.3 }), slope, DT);
      expect(f.y - slope.ground(f.x, f.z)).toBeGreaterThan(HERON.stand - 0.05);
    }
    expect(f.crashed).toBe(false);
    expect(Math.hypot(f.vx, f.vy, f.vz)).toBeLessThan(0.5);
  });

  it("flies the same at 60 and at 120 steps a second", () => {
    const plan = (t: number) => t < 2 ? { beat: 1 } : t < 4 ? { x: 0.7 } : t < 6 ? { fold: 1 } : { y: 0.5, x: -0.4 };
    const a = fly(up(), 9, plan, calm, 1 / 120), b = fly(up(), 9, plan, calm, 1 / 60);
    const way = Math.hypot(a.x, a.z);
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z) / way).toBeLessThan(0.03);
  });

  it("never breaks, whatever the hands do", () => {
    const f = up(200);
    const world: World = { ground: (x, z) => 20 * Math.sin(x / 60) * Math.cos(z / 45), wind: (x, _y, _z, t, o) => { o.x = 8 * Math.sin(t); o.y = 5 * Math.cos(x / 50); o.z = -6; return o; } };
    let c = hands(), seed = 7;
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let i = 0; i < 600 * 120; i++) {
      if (i % 40 === 0) c = { x: rnd() * 2 - 1, y: rnd() * 2 - 1, beat: rnd() > 0.5 ? 1 : 0, fold: rnd() > 0.75 ? 1 : 0 };
      step(f, c, world, DT);
      if (f.crashed) { f.crashed = false; f.y = world.ground(f.x, f.z) + 80; f.vy = 0; }
      if (!Number.isFinite(f.x + f.y + f.z + f.vx + f.vy + f.vz + f.roll + f.pitch + f.heading + f.strain)) throw new Error("broke at step " + i);
      if (Math.hypot(f.vx, f.vy, f.vz) > 190) throw new Error("too fast at step " + i);
    }
  });

  it("follows the tuning sheet", () => {
    const heavy = fly(up(600, 38, { ...NEUTRAL, weight: 1.5 }), 0.5, { x: 1 }), light = fly(up(600, 38, { ...NEUTRAL, weight: 0.6 }), 0.5, { x: 1 });
    expect(heavy.roll).toBeLessThan(light.roll);
    const weak = fly(up(600, 38, { ...NEUTRAL, power: 0.7 }), 4, { beat: 1 }), strong = fly(up(600, 38, { ...NEUTRAL, power: 1.4 }), 4, { beat: 1 });
    expect(strong.y).toBeGreaterThan(weak.y);
    const wide = fly(up(600, 38, { ...NEUTRAL, turning: 0.7 }), 3, { x: 1 }), tight = fly(up(600, 38, { ...NEUTRAL, turning: 1.3 }), 3, { x: 1 });
    expect(tight.heading).toBeGreaterThan(wide.heading);
    const tough = fly(up(600, 38, { ...NEUTRAL, strain: 0.5 }), 4, { beat: 1 }), frail = fly(up(600, 38, { ...NEUTRAL, strain: 1.5 }), 4, { beat: 1 });
    expect(frail.strain).toBeGreaterThan(tough.strain);
  });
});

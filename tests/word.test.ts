import { describe, expect, it } from "vitest";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { lay, say, take } from "../src/net/word";
import { height } from "../src/world/dunes";
import { windAt } from "../src/world/air";

const world = { ground: height, wind: windAt }, still = { x: 0, y: 0, beat: 0, fold: 0 };
/** One in the middle of something: turning, beating, a little tired. */
function busy(kind = CRAFTS[0]) {
  const f = createFlight(SPECS[kind], { x: 71234.567, y: height(71234.567, -48211.12) + 90, z: -48211.12, heading: 2.4, speed: 41 }), hands = { x: 0.7, y: 0.3, beat: 0.8, fold: 0 };
  for (let i = 0; i < 400; i++) step(f, hands, world, 1 / 120);
  return { f, hands };
}

describe("what one game says to the others", () => {
  it("puts back everything a flight goes on from", () => {
    for (const kind of CRAFTS) {
      const { f, hands } = busy(kind), w = take(JSON.parse(JSON.stringify(say(kind, null, f, hands, 7, 123456.7))))!, g = createFlight(SPECS[w.k], { x: 0, y: 0, z: 0, heading: 0, speed: 0 });
      lay(w, g);
      expect(w.n).toBe(7); expect(w.k).toBe(kind); expect(w.s).toBe(null);
      for (const k of ["x", "y", "z", "vx", "vy", "vz"] as const) expect(Math.abs(g[k] - f[k]), k).toBeLessThan(0.0051);
      for (const k of ["pitch", "roll", "headingRate", "pitchRate", "rollRate", "power", "fold", "phase"] as const) expect(Math.abs(g[k] - f[k]), k).toBeLessThan(0.00051);
      expect(Math.abs(Math.sin(g.heading - f.heading))).toBeLessThan(0.00051); expect(Math.cos(g.heading - f.heading)).toBeGreaterThan(0.9);
      for (const k of ["strain", "settle", "stalled", "lift", "burden", "cushion"] as const) expect(Math.abs(g[k] - f[k]), k).toBeLessThan(0.0051);
      for (const k of ["seized", "onSand", "crashed", "dropped"] as const) expect(g[k], k).toBe(f[k]);
      // And both go the same way from there.
      for (let i = 0; i < 60; i++) { step(f, hands, world, 1 / 120); step(g, { x: w.h[0], y: w.h[1], beat: w.h[2], fold: w.h[3] }, world, 1 / 120); }
      expect(Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z), kind).toBeLessThan(0.05);
    }
  });

  it("is short", () => {
    const { f, hands } = busy(), w = say("heron", "heron-feather", f, hands, 123456, 98765432.1); w.e = { abcdefgh12345678: [98765432.1, 87], bbcdefgh12345678: [98765432.1, 87], cbcdefgh12345678: [98765432.1, 87] };
    expect(JSON.stringify(w).length).toBeLessThan(420);
  });

  it("is not believed when it makes no sense", () => {
    const { f, hands } = busy(), good = (): Record<string, unknown> => JSON.parse(JSON.stringify(say("heron", null, f, hands, 7, 1000)));
    expect(take(good())).not.toBe(null);
    for (const bad of [null, undefined, "x", 3, [], {}]) expect(take(bad)).toBe(null);
    expect(take({ ...good(), k: "zeppelin" })).toBe(null); expect(take({ ...good(), k: "__proto__" })).toBe(null);
    expect(take({ ...good(), n: "7" })).toBe(null); expect(take({ ...good(), c: null })).toBe(null); expect(take({ ...good(), h: [0, 0, 0] })).toBe(null); expect(take({ ...good(), h: [0, 0, 0, 9] })).toBe(null);
    const list = good().f as number[];
    for (let i = 0; i < list.length; i++) for (const v of [NaN, null, 1e9, -1e9, "0"]) { const f2: unknown[] = [...list]; f2[i] = v; expect(take({ ...good(), f: f2 }), i + " " + v).toBe(null); }
    expect(take({ ...good(), f: list.slice(1) })).toBe(null);
    // What does not matter is left out, not the whole word.
    expect(take({ ...good(), s: "lammer-dunes" })?.s).toBe(null); expect(take({ ...good(), e: { a: "x", b: [1, 2], c: [NaN, 1] } })?.e).toEqual({ b: [1, 2] });
  });
});

import { describe, expect, it } from "vitest";
import { createFlight, step } from "../src/flight/flight";
import { RAIDER, SPECS } from "../src/flight/spec";
import { say, take } from "../src/net/word";
import { layRaider, sayRaider, sayWild, takeWild, type Flying, type Wild } from "../src/net/wild";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

const world = { ground: height, wind: windAt }, from = { x: 71234.56, y: 210.4, z: -48211.12 };
/** One in the middle of a bend, some way off from whoever tells of it. */
function busy() {
  const f = createFlight(RAIDER, { x: from.x + 812.3, y: from.y + 96.2, z: from.z - 1433.8, heading: 2.4, speed: 61 }), hands = { x: -0.7, y: 0.3, beat: 1, fold: 0 };
  for (let i = 0; i < 200; i++) step(f, hands, world, 1 / 120);
  return { f, hands, known: { mood: "aims" as const, done: false, side: -1, sure: 0.8, ready: 0.6, all: 41.3 } };
}
const dart = (n: number): Flying => ({ n, at: n % 3, so: 0, x: 120.4 - n, y: -30.2, z: 88.8, vx: -101.2, vy: 14.4, vz: 60.6 });
const full = (): Wild => { const { f, hands, known } = busy(); return { leg: 7, struck: 2, enough: 1, raiders: [sayRaider(0, f, hands, known, from), sayRaider(1, f, hands, { ...known, mood: "falls", side: 1 }, from)], darts: [1, 2, 3, 4, 5].map(dart) }; };

describe("what a game says of raiders and darts", () => {
  it("fits into 160 letters even with two raiders and five darts", () => { expect(sayWild(full()).length).toBeLessThanOrEqual(160); expect(sayWild({ leg: 40, struck: 0, enough: 0, raiders: [], darts: [] }).length).toBe(3); });
  it("puts back all a raider flies on from, and what whoever takes it over has to know", () => {
    const { f, hands } = busy(), w = takeWild(sayWild(full()))!, g = createFlight(RAIDER, { x: 0, y: 0, z: 0, heading: 0, speed: 0 }), c = { x: 0, y: 0, beat: 0, fold: 0 };
    expect(w.leg).toBe(7); expect(w.struck).toBe(2); expect(w.enough).toBe(1); expect(w.raiders.map((r) => r.i)).toEqual([0, 1]);
    const k = layRaider(w.raiders[0], from, g, c); expect(k).toMatchObject({ mood: "aims", done: false, side: -1, all: 41 }); expect(k.sure).toBeCloseTo(0.8, 1); expect(k.ready).toBeCloseTo(0.6, 1);
    for (const key of ["x", "y", "z", "vx", "vy", "vz"] as const) expect(Math.abs(g[key] - f[key]), key).toBeLessThan(0.06);
    for (const key of ["pitch", "roll", "headingRate", "pitchRate", "rollRate", "power", "fold", "phase", "strain"] as const) expect(Math.abs(g[key] - f[key]), key).toBeLessThan(0.0121);
    expect(Math.cos(g.heading - f.heading)).toBeGreaterThan(0.99999); expect(c.x).toBeCloseTo(hands.x, 1); expect(c.beat).toBe(1);
    // And both go the same way from there.
    for (let i = 0; i < 24; i++) { step(f, hands, world, 1 / 120); step(g, hands, world, 1 / 120); } expect(Math.hypot(g.x - f.x, g.y - f.y, g.z - f.z)).toBeLessThan(0.12);
    expect(layRaider(w.raiders[1], from, g, c)).toMatchObject({ mood: "falls", side: 1 });
    for (const [i, d] of w.darts.entries()) { const was = dart(i + 1); expect([d.n, d.at, d.so]).toEqual([was.n, was.at, was.so]); for (const key of ["x", "y", "z", "vx", "vy", "vz"] as const) expect(Math.abs(d[key] - was[key])).toBeLessThan(0.11); }
  });
  it("is not believed when it makes no sense, and the word it came with still counts", () => {
    const good = sayWild(full()); for (const bad of [null, undefined, 3, {}, "", "A", good + "A", good.slice(1), good.slice(0, -1), "ä" + good.slice(1), " " + good.slice(1), "_".repeat(149), "A".repeat(4000)]) expect(takeWild(bad)).toBe(null);
    // (Whatever else is in it, it is within what can be told.)
    let seed = 7; const any = (n: number): string => Array.from({ length: n }, () => "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_"[(seed = seed * 48271 % 2147483647) % 64]).join("");
    for (let i = 0; i < 300; i++) { const w = takeWild(good.slice(0, 3) + any(good.length - 3)); if (w) for (const r of w.raiders) { expect(Math.abs(r.x)).toBeLessThan(27000); expect(Math.abs(r.vx)).toBeLessThan(206); expect(Object.values(r).every(Number.isFinite)).toBe(true); } }
    const f = createFlight(SPECS.heron, { x: 0, y: 90, z: 0, heading: 1, speed: 40 }), word = (r: unknown): unknown => ({ ...JSON.parse(JSON.stringify(say("heron", null, f, { x: 0, y: 0, beat: 0, fold: 0 }, 7, 1000))), r });
    expect(take(word(good))?.r).toBe(good); expect(take(word("nonsense"))).not.toBe(null); expect(take(word("nonsense"))!.r).toBe(undefined); expect(take(word({ length: 149 }))!.r).toBe(undefined);
  });
});

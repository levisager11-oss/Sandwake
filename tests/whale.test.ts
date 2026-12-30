import { beforeEach, describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { autopilot } from "../src/flight/autopilot";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { bites, HEARS, lay, move, newMind, REACHED, think, type Heard, type Home, type Mind, type Mood, type Scar, type Told, type Waters } from "../src/run/whale";
import { calmed, newSwell, swellAt } from "../src/world/swell";
import { newBody } from "../src/world/whale-body";
import { FALLS, GONE, SWELLS } from "../src/world/whale-moves";

/** Wide low dunes without anything in them. */
const land = (x: number, z: number): number => 40 + 9 * Math.sin(x / 210) + 6 * Math.sin(z / 170 + 1), open: Waters = { land, clear: () => 400, deep: () => true }, home: Home = { x: 0, z: 0, far: 4000, yard: 0, sun: false };
export interface Tale { m: Mind; f: Flight; told: { what: Told; at: number }[]; moods: Set<Mood>; swallowed: number; t: number }
/** Somebody flies, and a whale swims `far` metres off. `hands`: what the pilot does, told how the whale is. */
function fly(kind: Craft, up: number, far: number, seconds: number, hands: (f: Flight, m: Mind, t: number, c: Controls) => void, o: { w?: Waters; speed?: number; begin?(m: Mind): void; quiet?: number; until?(q: Tale): boolean } = {}): Tale {
  const w = o.w ?? open, spec = SPECS[kind], f = createFlight(spec, { x: 0, z: 0, y: w.land(0, 0) + spec.stand + up, heading: 0, speed: o.speed ?? 36 }), m = newMind(home, 7, far * 0.6, -far * 0.8, 2), b = newBody(), s = newSwell(), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  const world = { ground: (x: number, z: number): number => w.land(x, z) + swellAt(x, z, s), wind: (_x: number, _y: number, _z: number, _t: number, a: { x: number; y: number; z: number }) => { a.x = a.y = a.z = 0; return a; } }; o.begin?.(m);
  const tale: Tale = { m, f, told: [], moods: new Set(), swallowed: -1, t: 0 }; let scar: Scar | null = null; const DT = 1 / 120;
  for (let n = 0; n < seconds * 120 && !f.crashed; n++) {
    const t = tale.t = n * DT; Object.assign(c, { x: 0, y: 0, beat: 0, fold: 0 }); hands(f, m, t, c); step(f, c, world, DT); f.events.length = 0;
    const h: Heard = { who: "a", x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, above: f.y - spec.stand - w.land(f.x, f.z), loud: f.loud, quiet: o.quiet ?? 1, sort: f.onSand ? "stands" : "flies" };
    think(m, [h], w, 9, DT); move(m, w, DT); if (m.mood === "bursts") scar = { leap: m.leap!, t: m.been - m.leap!.swells }; else if (scar && (scar.t += DT) > 60) scar = null;
    lay(m, 0, b, s, w.land, scar); for (const what of m.events) tale.told.push({ what, at: t }); m.events.length = 0; tale.moods.add(m.mood);
    if (tale.swallowed < 0 && bites(m, b, f, 1.5)) { tale.swallowed = t; m.shut = m.been - m.leap!.swells; }
    if (o.until?.(tale)) break;
  }
  return tale;
}
const at = (q: Tale, what: Told): number => q.told.find((e) => e.what === what)?.at ?? -1;
/** Beats on at a height over the sand, straight on. */
const low = (up: number) => { let beats = true; return (f: Flight, _m: Mind, _t: number, c: Controls): void => { const y = land(f.x + f.vx * 1.2, f.z + f.vz * 1.2), want = y + f.spec.stand + up - f.y; if (f.strain > 0.75) beats = false; else if (f.strain < 0.35) beats = true; c.beat = beats ? 1 : 0; c.y = Math.max(-0.5, Math.min(0.6, (want - f.vy * 1.1) * 0.05)); }; };

/** What one does from the moment at which the sand begins to swell. */
const then = (before: (f: Flight, m: Mind, t: number, c: Controls) => void, after: (f: Flight, c: Controls, since: number) => void) => (f: Flight, m: Mind, t: number, c: Controls): void => { if (m.mood === "bursts") after(f, c, m.been); else before(f, m, t, c); };
const over = (q: Tale): boolean => q.m.mood === "holds" || q.m.mood === "rests";
/** It has come already, and is about to lose its patience. */
const near = (m: Mind): void => { Object.assign(m, { mood: "below", been: 3, heat: 0.95, prey: "a", x: 20, z: 30, speed: 40, way: 0 }); };

describe("the whale listens", () => {
  for (const kind of CRAFTS) it("comes to a " + kind + " that beats low over the sand, swims below it, and bursts out of the dune", () => {
    const q = fly(kind, 14, 600, 150, low(14), { until: over });
    expect(at(q, "hears")).toBeGreaterThan(0); expect(at(q, "below")).toBeGreaterThan(at(q, "hears")); expect(at(q, "swells")).toBeGreaterThan(at(q, "below") + 4); expect(at(q, "breaks") - at(q, "swells")).toBeCloseTo(SWELLS, 1); expect(at(q, "gone") - at(q, "breaks")).toBeCloseTo(GONE, 1);
  });
  it("hears nothing of whoever glides or flies high, or is too far off", () => {
    expect(fly("heron", 40, 300, 25, (f, _m, _t, c) => { c.y = -0.02; void f; }).told).toEqual([]);
    expect(fly("heron", 150, 300, 40, low(150)).told).toEqual([]); expect(fly("heron", 14, HEARS + 1500, 12, low(14)).told).toEqual([]);
  });
  for (const kind of CRAFTS) it("forgets a " + kind + " that glides for some seconds, wherever it has got to", () => {
    // (It is right below, and at the end of its patience.)
    const q = fly(kind, 45, 60, 14, (_f, _m, _t, c) => { c.beat = 0; }, { speed: 44, begin(m) { near(m); m.been = 0; m.heat = 1; }, until: (t) => at(t, "forgets") > 0 }); expect(at(q, "swells")).toBe(-1); expect(at(q, "forgets")).toBeGreaterThan(3); expect(at(q, "forgets")).toBeLessThan(8.5);
  });
  it("hears quiet wings half as far", () => { const one = fly("heron", 14, 900, 5, low(14)), two = fly("heron", 14, 900, 5, low(14), { quiet: 0.5 }); expect(at(one, "hears")).toBeGreaterThan(0); expect(at(two, "hears")).toBe(-1); });
});
describe("the leap", () => {
  for (const kind of CRAFTS) for (const up of [12, 20, 30]) it("catches a " + kind + " that flies straight on at " + up + " m, and not before the sand has swelled a deep breath long", () => { const q = fly(kind, up, 60, 60, low(up), { until: over, begin: near }); expect(q.swallowed).toBeGreaterThan(at(q, "swells") + SWELLS); });
  // Half a second later, as somebody does who has first to see it.
  const ways: Record<string, (f: Flight, c: Controls, since: number) => void> = {
    "turns away": (_f, c, s) => { if (s > 0.5) { c.x = 1; c.y = 0.35; } }, "turns away to the left": (_f, c, s) => { if (s > 0.5) { c.x = -1; c.y = 0.35; } }, "turns away beating": (_f, c, s) => { c.beat = 1; if (s > 0.5) { c.x = 1; c.y = 0.4; } }, "climbs": (f, c, s) => { c.beat = f.seized ? 0 : 1; if (s > 0.5) c.y = 1; },
  };
  for (const kind of CRAFTS) for (const [name, does] of Object.entries(ways)) it("lets a " + kind + " go that " + name, () => { const bad: string[] = []; for (const up of [10, 16, 24, 34]) { const q = fly(kind, up, 60, 60, then(low(up), does), { until: over, begin: near }); if (at(q, "swells") < 0) bad.push(up + ": it never leapt"); if (q.swallowed > 0) bad.push(up + ": swallowed after " + (q.swallowed - at(q, "swells")).toFixed(2)); } expect(bad).toEqual([]); });
});

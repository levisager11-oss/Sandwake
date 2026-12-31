// Coming in fast: whoever clearly wants to set down does so on the first pass or the second, softly, with every aircraft; and whoever wants past is let past as ever.
import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { turnTo } from "../src/flight/guide";
import { alight, help, type Place } from "../src/flight/landing";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";

const DT = 1 / 120, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), TABLE: Place = { x: 0, z: 0, top: 44, r: 34 }, CAMP: Place = { x: 0, z: 0, top: 0, r: 16 };
const worldOf = (p: Place): World => ({ ground: (x, z) => p.top && Math.hypot(x, z) < p.r ? p.top : 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } });
const start = (kind: Craft, p: Place, speed: number, high: number, aside: number): Flight => createFlight(SPECS[kind], { x: aside, z: 520, y: p.top + SPECS[kind].stand + high, heading: 0, speed, pitch: -0.03 });
/** The hands of somebody who comes in: the nose at the place, a little late; near by they pull up because they are too fast; or the mouse that points there. Whoever has flown past turns round. */
type Hand = "nose" | "late" | "mouse";
function lands(kind: Craft, p: Place, hand: Hand, speed: number, high: number, aside: number) {
  const f = start(kind, p, speed, high, aside), { spec } = f, world = worldOf(p), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, out = { pass: 1, stands: false, hard: 0, brakes: 0, reached: 0 }; let least = Infinity, turns = false, sx = 0, sy = 0;
  for (let t = 0; t < 80 && !f.crashed && !(f.onSand && f.rest > 0.4); t += DT) {
    const far = Math.hypot(f.x, f.z), up = f.y - spec.stand - p.top, v = Math.hypot(f.vx, f.vz), to = Math.atan2(-f.x, f.z), off = turnTo(f.heading, to); least = Math.min(least, far); c.x = c.y = c.beat = c.fold = 0; c.pulls = undefined;
    if (!turns && far > least + 40 && far > p.r + 25 && Math.abs(off) > 1.2) { turns = true; out.pass++; }
    if (turns && !f.onSand) { c.x = far < 190 * spec.approach ? 0 : clamp(1.4 * off, -0.8, 0.8); c.y = clamp((34 - up) * 0.02 - f.vy * 0.03, -0.3, 0.4); c.beat = !f.seized && f.strain < 0.85 && (v < 38 || up < 20) ? 1 : 0; if (spec.hangs) c.pulls = 0; if (far > 190 * spec.approach && Math.abs(off) < 0.4) { turns = false; least = far; } }
    else if (!f.onSand) {
      const path = Math.atan2(f.vy, Math.max(10, v)), want = Math.atan2(2 - up, Math.max(25, far)), late = 1 - Math.exp(-5 * DT); sx += (clamp(1.4 * off, -1, 1) - sx) * late; sy += (clamp((want - path) * 1.6, -0.8, 0.6) + (hand === "late" && far < 130 && v > 30 ? 0.8 : 0) - sy) * late; c.x = sx; c.y = clamp(sy, -1, 1);
      if (hand === "mouse") steer(f, { yaw: to, pitch: far < 110 && v > 26 ? 0.12 : want }, c); if (up < 1 && far > p.r) { c.beat = f.seized ? 0 : 1; c.y = Math.max(c.y, 0.2); }
    }
    const k = help(f, p, c, DT), slower = (v - Math.hypot(f.vx, f.vz)) / DT; if (!f.onSand) out.brakes = Math.max(out.brakes, slower); if (k > 0.5) out.reached = Math.max(out.reached, far);
    if (!p.top && k <= 0) alight(f, c, world, DT); step(f, c, world, DT); for (const e of f.events) if (e.type === "touch") out.hard = Math.max(out.hard, e.hard); f.events.length = 0;
  }
  out.stands = f.onSand && !f.crashed && Math.hypot(f.x, f.z) < p.r * 1.05; return out;
}
/** So far from the rim the helping hand has always begun (m). */
const usual = (kind: Craft, p: Place): number => p.r + 210 * SPECS[kind].approach;

describe("coming in to land", () => {
  for (const kind of CRAFTS) it(kind + ": at fifty and sixty metres a second, from as many metres up, it comes down on a table and beside a fire, softly, and is never braked harder than a body can bear", () => {
    let first = 0, n = 0; const reached: number[] = [];
    for (const p of [TABLE, CAMP]) for (const speed of [50, 60]) for (const [high, aside] of [[25, 0], [45, 60], [60, -40]]) for (const hand of ["nose", "late", "mouse"] as const) {
      const q = lands(kind, p, hand, speed, high, aside), what = [p === TABLE ? "table" : "camp", speed, high, aside, hand, JSON.stringify(q)].join(" "); n++;
      expect(q.stands, what).toBe(true); expect(q.pass, what).toBeLessThan(3); expect(q.hard, what).toBeLessThan(6 * SPECS[kind].sturdy + 1.5); expect(q.brakes, what).toBeLessThan(15); if (q.pass === 1) first++; reached.push(q.reached - usual(kind, p));
    }
    expect(first / n).toBeGreaterThan(0.95); expect(Math.max(...reached)).toBeGreaterThan(-60 * SPECS[kind].approach);
  }, 60000);

  /** The hands of whoever wants something else than to land there. */
  const AWAY: Record<string, (f: Flight, c: Controls, y0: number) => void> = {
    "beats, level": (f, c) => { c.beat = 1; }, "beats and climbs": (f, c) => { c.beat = 1; c.y = 0.6; }, "pulls up": (f, c) => { c.y = 0.7; if (f.spec.hangs) c.pulls = 0.7; }, "beats now and again": (f, c) => { c.beat = f.t % 1.2 < 0.6 ? 1 : 0; }, "folds": (f, c, y0) => { c.fold = f.y > y0 - 30 ? 1 : 0; c.beat = 1 - c.fold; },
  };
  it("whoever beats, climbs, pulls up or dives is noticed no sooner than ever, however fast", () => {
    for (const kind of CRAFTS) for (const p of [TABLE, CAMP]) for (const speed of [48, 60]) for (const high of [25, 60]) for (const [what, hand] of Object.entries(AWAY)) {
      const f = start(kind, p, speed, high, 0), world = worldOf(p), y0 = f.y; let most = 0;
      for (let t = 0; t < 20 && !f.crashed && f.z > -200; t += DT) { const c: Controls = { x: clamp(-1.5 * f.heading, -1, 1), y: clamp((y0 - f.y) * 0.03 - f.vy * 0.05, -0.3, 0.45), beat: 0, fold: 0 }; if (f.spec.hangs) c.pulls = 0; hand(f, c, y0); const far = Math.hypot(f.x, f.z), k = help(f, p, c, DT); if (far > usual(kind, p)) most = Math.max(most, k); step(f, c, world, DT); f.events.length = 0; }
      expect(most, [kind, p === TABLE ? "table" : "camp", speed, high, what].join(" ")).toBeLessThan(0.25);
    }
  }, 60000);
  it("nor whoever skims low over it with resting wings, or comes as slowly as one usually does", () => {
    for (const kind of CRAFTS) for (const [speed, high] of [[60, 5], [50, 4], [40, 30], [32, 45]]) { const f = start(kind, CAMP, speed, high, 0), world = worldOf(CAMP), y0 = f.y; for (let t = 0; t < 20 && Math.hypot(f.x, f.z) > usual(kind, CAMP) + 1; t += DT) { const c: Controls = { x: 0, y: clamp((y0 - f.y) * 0.05 - f.vy * 0.08, -0.4, 0.44), beat: 0, fold: 0 }; const k = help(f, CAMP, c, DT); /* (Long wings bob up from there at first.) */ if (f.y - f.spec.stand < 9 || speed < 45) expect(k, [kind, speed, high].join(" ")).toBeLessThan(0.01); step(f, c, world, DT); f.events.length = 0; } }
  });
  it("lets whoever turns away from it turn away, hardly slower than if it had not noticed them yet", () => {
    for (const kind of CRAFTS) for (const p of [TABLE, CAMP]) for (const speed of [50, 60]) for (const way of [0.6, -0.9]) {
      const [a, b] = [true, false].map((helps) => { const f = start(kind, p, speed, 40, 0), world = worldOf(p); for (let t = 0; t < 7; t += DT) { const c: Controls = { x: clamp(1.4 * turnTo(f.heading, t < 0.7 ? 0 : way), -1, 1), y: 0, beat: 0, fold: 0 }; if (helps && Math.hypot(f.x, f.z) > usual(kind, p)) help(f, p, c, DT); step(f, c, world, DT); f.events.length = 0; } return { v: Math.hypot(f.vx, f.vz), way: Math.atan2(f.vx, -f.vz) }; });
      expect(a.v, [kind, speed, way].join(" ")).toBeGreaterThan(0.85 * b.v); expect(Math.abs(turnTo(a.way, b.way)), [kind, speed, way].join(" ")).toBeLessThan(0.12);
    }
  });
  it("lets go of whoever changes their mind: a beat, and a moment later nothing holds them that did not hold them before", () => {
    for (const kind of CRAFTS) {
      const f = start(kind, CAMP, 58, 40, 0), world = worldOf(CAMP); let most = 0, after = 9; const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
      for (let t = 0, since = 0; t < 12 && since < 0.6; t += DT) { const want = Math.atan2(2 - (f.y - f.spec.stand), Math.max(25, f.z)), path = Math.atan2(f.vy, Math.hypot(f.vx, f.vz)); Object.assign(c, { x: 0, y: clamp((want - path) * 1.6, -0.8, 0.44), beat: 0, fold: 0 }); if (most > 0.9) { since += DT; c.beat = 1; c.y = 0.2; } const k = help(f, CAMP, c, DT); most = Math.max(most, k); after = k; step(f, c, world, DT); f.events.length = 0; }
      expect(most, kind).toBeGreaterThan(0.9); if (f.z > usual(kind, CAMP)) expect(after, kind).toBeLessThan(0.05);
    }
  });
});

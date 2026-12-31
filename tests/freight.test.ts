// What is on board and minds how one flies: the clock, glass, a frightened animal; and a long load on a rope for one alone.
import { describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { freightStep, kick, KICKS, newFreight, WARNING, type Freight } from "../src/run/freight";
import { launch, wayOf, type Way } from "../src/run/journey";
import type { Raid } from "../src/run/raiders";
import { newRun, runStep, type Run } from "../src/run/run";
import { ASKS, type Ask } from "../src/run/tasks";
import { newTow, stands, taken, towStep } from "../src/run/tow";
import { guide } from "../src/flight/guide";
import { height } from "../src/world/dunes";
import { havenIn } from "../src/world/havens";
import { nearestStone } from "../src/world/places";

const FROM = havenIn(0, 0)!, TO = havenIn(1, 0)!, DT = 1 / 120;
const wayFor = (ask: Ask, danger: 1 | 2 = 1): Way => wayOf(TO, danger, [TO.x, TO.z, danger, ASKS.indexOf(ask)], 5, 3, FROM);
interface Trip { f: Flight; run: Run; q: Freight; way: Way; seen: Record<string, number>; times: { type: string; t: number }[] }
/** Flies for so long over the dunes, as the autopilot does, or as `how` wants it. */
function trip(ask: Ask, seconds: number, how: (f: Flight, c: Controls, t: number) => void = () => {}, craft: Craft = "heron", each: (q: Trip) => void = () => {}, raid: Raid | null = null): Trip {
  const way = wayFor(ask), f = createFlight(SPECS[craft], { x: 0, z: 0, y: height(0, 0) + 90, heading: 1, speed: 42 }), run = newRun(f, 1, 3, 1e5), q = newFreight(way, { seed: 5, leg: 3 })!, c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, o: Trip = { f, run, q, way, seen: {}, times: [] };
  for (let i = 0; i < seconds * 120 && !run.end; i++) {
    autopilot(f, run.world, c, nearestStone, 1); how(f, c, i * DT); kick(q, c); runStep(run, f, c, DT); freightStep(q, run, f, raid, run.time, DT); f.events.length = 0;
    for (const e of q.events) { o.seen[e.type] = (o.seen[e.type] ?? 0) + 1; o.times.push({ type: e.type, t: i * DT }); } q.events.length = 0; each(o);
  }
  return o;
}
const wild = (f: Flight, c: Controls, t: number): void => { c.x = Math.sign(Math.sin(t * 1.1)); c.y = f.above < 40 ? 0.6 : 0.3 * Math.sin(t); c.beat = f.strain < 0.8 ? 1 : 0; };
const dives = (f: Flight, c: Controls, t: number): void => { if (t % 16 < 8) { c.beat = f.strain < 0.85 ? 1 : 0; c.y = 0.7; } else if (f.above > 90 && f.vy > -45) { c.fold = 1; c.beat = 0; c.y = -0.6; } else { c.fold = 0; c.y = 1; } };

describe("against the clock", () => {
  it("melts second by second, on the ground too, and is gone in the end; whoever is quick has more of it left", () => {
    const q = newFreight(wayFor("ice"), { seed: 5, leg: 3 })!, f = createFlight(SPECS.heron, { x: 0, z: 0, y: 200, heading: 1, speed: 40 }), run = newRun(f, 1), lasts = q.task.type === "clock" ? q.task.lasts : 0; expect(lasts).toBeGreaterThan(300);
    freightStep(q, run, f, null, lasts / 4, DT); expect(q.cargo.state).toBeCloseTo(0.75, 5); freightStep(q, run, f, null, lasts / 2, DT, true); expect(q.cargo.state).toBeCloseTo(0.5, 5); freightStep(q, run, f, null, 2 * lasts, DT); expect(q.cargo.state).toBe(0);
    // At an ordinary pace a good half arrives, and less of it the more one has dared.
    const left = (d: 1 | 2): number => { const w = wayFor("medicine", d); return w.task.type === "clock" ? 1 - w.far / 42 / w.task.lasts : 0; }; expect(left(1)).toBeCloseTo(0.55, 2); expect(left(2)).toBeCloseTo(0.5, 2);
  });
});

describe("glass", () => {
  it("arrives whole with whoever flies calmly, whatever they fly, though now and then one hears it", () => {
    for (const c of CRAFTS) { const o = trip("glass", 150, undefined, c); expect(o.run.end, c).toBe(null); expect(o.q.cargo.state, c).toBeGreaterThan(0.95); }
  }, 30000);
  it("clinks and breaks when one tears the aircraft about, bit by bit, and every time it is told", () => {
    const o = trip("glass", 30, dives); expect(o.seen.clinks).toBeGreaterThan(2); expect(o.seen.breaks).toBeGreaterThan(1); expect(o.q.cargo.state).toBeLessThan(0.9); expect(o.q.cargo.state).toBeGreaterThan(0.1);
    const quiet = o.times.filter((e) => e.type === "breaks"); expect(quiet.length).toBeLessThan(40);
  }, 20000);
  it("does not mind a soft landing, but a hard one", () => {
    const after = (harm: number): number => { const f = createFlight(SPECS.heron, { x: 0, z: 0, y: 200, heading: 1, speed: 40 }), run = newRun(f, 1), q = newFreight(wayFor("glass"), { seed: 5, leg: 3 })!; run.harm = harm; f.onSand = true; freightStep(q, run, f, null, 1, DT); return q.cargo.state; };
    expect(after(0)).toBe(1); expect(after(0.15)).toBeCloseTo(0.67, 2);
  });
});

describe("a frightened animal", () => {
  it("is calm with whoever flies calmly, and never kicks", () => {
    for (const c of CRAFTS) { const o = trip("animal", 150, undefined, c); expect(o.q.worst, c).toBeLessThan(KICKS); expect(o.seen.kicks ?? 0).toBe(0); expect(o.seen.breathes).toBeGreaterThan(30); expect(o.q.cargo.state, c).toBeGreaterThan(0.95); }
  }, 30000);
  it("is frightened by dives, by hard bends and by raiders; it warns eight tenths of a second before it kicks, and calm flying soothes it again", () => {
    const o = trip("animal", 50, wild); expect(o.q.worst).toBeGreaterThan(KICKS); expect(o.seen.kicks).toBeGreaterThan(1); expect(o.q.cargo.state).toBeLessThan(1);
    for (const e of o.times) if (e.type === "kicks") { const before = o.times.filter((q) => q.type === "stirs" && q.t < e.t).at(-1)!; expect(e.t - before.t).toBeGreaterThan(WARNING - 0.02); expect(e.t - before.t).toBeLessThan(WARNING + 0.05); }
    // Then quietly on: after some twenty seconds nothing is left of it.
    let calm = 0; const p = trip("animal", 75, (f, c, t) => { if (t < 35) wild(f, c, t); }, "heron", (q) => { if (q.run.time > 60) calm = Math.max(calm, q.q.mood); }); expect(p.q.worst).toBeGreaterThan(KICKS); expect(calm).toBeLessThan(0.3);
    expect(trip("animal", 30, dives).q.worst).toBeGreaterThan(0.4);
    // (A raider close by: it no longer sleeps, but whoever flies on quietly has a quarter of a minute to get away; from farther off it does not smell them.)
    const hunted = (far: number): Raid => ({ raiders: [{ done: false, far, mood: "hunts" }] }) as unknown as Raid, near = (t: number, far = 300): number => trip("animal", t, undefined, "heron", undefined, hunted(far)).q.worst;
    expect(near(8)).toBeGreaterThan(0.2); expect(near(12)).toBeLessThan(KICKS); expect(near(20)).toBeGreaterThan(KICKS); expect(near(20, 500)).toBeLessThan(0.1);
  }, 30000);
  it("pushes the stick no harder than the storm does, for less than half a second, and not close to the ground or while one is helped down", () => {
    const f = createFlight(SPECS.heron, { x: 0, z: 0, y: 400, heading: 1, speed: 40 }), run = newRun(f, 1), go = (above: number, helped: number): { most: number; long: number; kicks: number } => {
      const q = newFreight(wayFor("animal"), { seed: 9, leg: 4 })!; let most = 0, long = 0, now = 0, kicks = 0;
      for (let i = 0; i < 120 * 40; i++) { q.mood = 0.95; run.helped = helped; f.above = above; freightStep(q, run, f, null, 1, DT); const c = { x: 0, y: 0, beat: 0, fold: 0 }; kick(q, c); most = Math.max(most, Math.hypot(c.x, c.y)); now = c.x || c.y ? now + DT : 0; long = Math.max(long, now); kicks += q.events.filter((e) => e.type === "kicks").length; q.events.length = 0; }
      return { most, long, kicks };
    };
    const free = go(100, 0); expect(free.kicks).toBeGreaterThan(8); expect(free.most).toBeLessThan(0.75); expect(free.long).toBeLessThan(0.5); expect(go(6, 0).kicks).toBe(0); expect(go(100, 0.5).kicks).toBe(0);
  });
});

describe("a long load on a rope, for one alone", () => {
  /** Off the table, on to the next haven high enough for what hangs below, and down: the load first. */
  function haul(craft: Craft, what: "bell" | "mast", high = 44): { run: Run; lost: number; there: boolean; low: number; pull: number; rang: number; time: number } {
    const spec = SPECS[craft], way = Math.atan2(TO.x - FROM.x, -(TO.z - FROM.z)), a = launch(FROM.x, FROM.table.top + 3, FROM.z, way), f = createFlight(spec, { x: FROM.x + 4, z: FROM.z - 3, y: FROM.table.top + spec.stand, heading: a, speed: 0 }); f.onSand = true; f.rest = 1;
    const run = newRun(f, way, 3, 1e5, FROM.table, 1, TO.table), q = newTow(what, f, FROM.table, TO.table, a), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let up = false, rest = false, lost = 0, wants = f.y + 30, low = 1e9, pull = 0, rang = 0, free = 0;
    expect(Math.hypot(q.load.x - FROM.table.x, q.load.z - FROM.table.z)).toBeLessThan(FROM.table.r - 3); expect(Math.hypot(q.load.x - f.x, q.load.z - f.z)).toBeGreaterThan(8);
    for (let i = 0; i < 120 * 420 && !run.end; i++) {
      if (f.strain > 0.72) rest = true; else if (f.strain < 0.35) rest = false;
      const dx = TO.table.x - f.x, dz = TO.table.z - f.z, far = Math.hypot(dx, dz);
      if (!up) { Object.assign(c, { x: 0, y: 0.34, beat: 1, fold: 0 }); up = f.y - FROM.table.top > 38 || f.strain > 0.72; }
      else if (far > 850) { autopilot(f, run.world, c, nearestStone, Math.atan2(dx, -dz)); const x = c.x; let top = -1e9; for (const s of [0, 1.5, 3, 5, 7, 9]) top = Math.max(top, run.world.ground(f.x + f.vx * s, f.z + f.vz * s)); wants += Math.max(-4 * DT, Math.min(7 * DT, top + high - wants)); guide(f, c, 200, f.heading, Math.max(-0.14, Math.min(0.2, (wants - f.y) * 0.02 - f.vy * 0.004)), 42); c.x = x; c.fold = 0; if (rest && f.above > 40) c.beat = 0; }
      else { const h = run.hangs, hung = h?.y ?? 0, ex = dx + (h?.x ?? 0), ez = dz + (h?.z ?? 0), off = Math.atan2(ex, -ez) - f.heading, want = TO.table.top + spec.stand + hung + Math.max(0, Math.min(24, (far - 45) * 0.08)) + (hung ? 1 : 0), v = Math.hypot(f.vx, f.vz); guide(f, c, 200, f.heading, Math.max(-0.22, Math.min(0.2, (want - f.y) * 0.025 - f.vy * 0.012)), far > 260 ? 38 : Math.min(38, 10 + 0.1 * far)); c.fold = 0; c.x = Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(off), Math.cos(off)))); if (far < 260) c.beat = want - f.y > 1.5 || v < 11 && far > TO.table.r * 0.75 ? 1 : 0; if (f.onSand && far < TO.table.r) c.x = c.y = c.beat = 0; if (rest && f.y - want > 6 || f.strain > 0.9 && f.y - TO.table.top > 9 || !hung && f.strain > 0.5 && f.y - want > 3 && far < TO.table.r) c.beat = 0; }
      const vx = f.vx, vy = f.vy, vz = f.vz; lost += towStep(q, run, f, DT); if (q.hung && q.load.rests === 0) { free++; pull = Math.max(pull, Math.hypot(f.vx - vx, f.vy - vy, f.vz - vz) / DT); if (far > 1500) low = Math.min(low, q.load.y - run.world.ground(q.load.x, q.load.z)); }
      runStep(run, f, c, DT); f.events.length = 0; rang = Math.max(rang, taken(q).rings);
    }
    expect(q.load.ropes[0].worn).toBe(0); expect(free).toBeGreaterThan(5000); return { run, lost, there: stands(q), low, pull, rang, time: run.time };
  }
  it("comes along from the table, hangs below without tearing, and is set down on the next one, with every aircraft", () => {
    for (const c of CRAFTS) { const o = haul(c, c === "lammer" || c === "swift" ? "bell" : "mast"); expect(o.run.end, c).toBe("landed"); expect(o.there, c).toBe(true); expect(o.lost, c).toBeLessThan(0.4); expect(o.pull, c).toBeLessThan(6); expect(o.low, c).toBeGreaterThan(3); }
  }, 90000);
  it("loses something of its worth with whoever drags it over the dunes", () => { const o = haul("heron", "bell", 24); expect(o.lost).toBeGreaterThan(0.3); expect(o.rang).toBeGreaterThan(0.2); }, 40000);
});

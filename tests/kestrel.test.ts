// The sixth aircraft can stand still in the air. (Whether it stays there whatever hand holds it and however the wind blows: hover.test.ts.)
import { describe, expect, it } from "vitest";
import type { Aimed, Controls, World } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { guide, turnTo } from "../src/flight/guide";
import { alight, help, helping, type Place } from "../src/flight/landing";
import { CRAFTS, FIRST, HERON, KESTREL, RAIDER, SPECS, SWIFT, type Spec } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { dayOf, idOf } from "../src/run/day";
import { earned, progress, SAVED, type Deeds } from "../src/run/deeds";
import type { Hunter } from "../src/run/hunt";
import { newRaid, raidStep } from "../src/run/raiders";
import { newRun, runStep } from "../src/run/run";
import { height } from "../src/world/dunes";
import { windAt } from "../src/world/air";
import { islandsNear } from "../src/world/rocks";

const DT = 1 / 120, blows = (x: number, y: number, z: number, ground: World["ground"] = () => 0): World => ({ ground, wind: (_x, _y, _z, _t, o) => { o.x = x; o.y = y; o.z = z; return o; } }), calm = blows(0, 0, 0), HANGS = KESTREL.hangs!;
const hands = (c: Partial<Controls> = {}): Controls => ({ x: 0, y: 0, beat: 0, fold: 0, ...c });
const over = (above: number, speed = 36, spec: Spec = KESTREL): Flight => createFlight(spec, { x: 0, y: above + spec.stand, z: 0, heading: 0, speed });
const stands = (): Flight => Object.assign(over(0, 0), { onSand: true, rest: 1 });
type Hand = Partial<Controls> | ((f: Flight, t: number) => Partial<Controls>);
/** Flies for a while; gives back how long it took until something was so. */
function fly(f: Flight, seconds: number, c: Hand = {}, world = calm, until?: (f: Flight) => boolean, dt = DT): number {
  let t = 0; for (; t < seconds && !f.crashed; t += dt) { step(f, hands(typeof c === "function" ? c(f, t) : c), world, dt); if (until?.(f)) break; f.events.length = 0; } return t;
}
/** One that has just come to a stop so high up. */
const hung = (above: number, world = calm): Flight => { const f = over(above, 4); fly(f, 2.5, { beat: 1 }, world); f.strain = 0; return f; };
const pace = (f: Flight): number => Math.hypot(f.vx, f.vz);

describe("the Kestrel stands still in the air", () => {
  it("when one holds the beat and pulls the nose up: within five seconds and eighty metres, without falling and without shooting up", () => {
    const f = over(30); let low = 99, high = 0; const t = fly(f, 9, { beat: 1, y: 1 }, calm, (f) => { low = Math.min(low, f.above); high = Math.max(high, f.above); return f.hang > 0.95 && pace(f) < 2; });
    expect(t).toBeLessThan(5); expect(-f.z).toBeLessThan(85); expect(low).toBeGreaterThan(28); expect(high).toBeLessThan(50);
    // Then one lets go of the stick, and it stays where it is.
    fly(f, 2, { beat: 1 }); const { x, y, z } = f; let far = 0; fly(f, 6, { beat: 1 }, calm, (f) => { far = Math.max(far, Math.hypot(f.x - x, f.y - y, f.z - z)); return false; });
    expect(far).toBeLessThan(0.7); expect(f.hang).toBeGreaterThan(0.99);
  });
  it("as fast as it cruises, too, and a little faster does not mean very much higher", () => {
    const high = [30, 36, 42, 44, 46, 48, 50, 52].map((speed) => { const f = over(60, speed); const t = fly(f, 12, { beat: 1, y: 1 }, calm, (f) => f.hang > 0.9 && pace(f) < 3); expect(t, `${speed}`).toBeLessThan(5.5); return f.above - 60; });
    expect(Math.max(...high)).toBeLessThan(40); for (let i = 1; i < high.length; i++) expect(Math.abs(high[i] - high[i - 1])).toBeLessThan(9);
  });
  it("and none of the others does, whatever one tries", () => {
    for (const c of [...CRAFTS.filter((c) => c !== "kestrel").map((c) => SPECS[c]), RAIDER]) { const f = over(200, 34, c); fly(f, 12, (_f, t) => ({ beat: 1, y: t % 5 < 4 ? 1 : 0 }), calm, (f) => { expect(f.hang).toBe(0); expect(f.leaps).toBe(false); return false; }); expect(c.hangs).toBeUndefined(); }
  });
  it("a short pull, a climb and a tight turn are flown and not hung", () => {
    const tap = over(60); fly(tap, 0.35, { beat: 1, y: 1 }); fly(tap, 1.2, { beat: 1 }); expect(tap.hang).toBeLessThan(0.05); expect(tap.speed).toBeGreaterThan(29);
    const climb = over(60); fly(climb, 8, { beat: 1, y: 0.45 }, calm, (f) => { expect(f.hang).toBe(0); return false; }); expect(climb.above).toBeGreaterThan(130);
    const turn = over(200, 45), t = fly(turn, 9, (f) => ({ x: 1, y: Math.abs(f.roll) > 0.7 ? 1 : 0.3, beat: 1 }), calm, (f) => f.heading > Math.PI); expect(t).toBeLessThan(4.2); expect(turn.speed).toBeGreaterThan(20); expect(turn.hang).toBeLessThan(0.3);
  });
  it("drifts where the stick leans, turns on the spot with it all the way over, goes ahead with the nose down and up with the nose up", () => {
    const side = hung(30), from = { x: side.x, z: side.z, heading: side.heading }; fly(side, 3, { beat: 1, x: 0.4 });
    expect(side.x - from.x).toBeGreaterThan(4.5); expect(Math.abs(side.z - from.z)).toBeLessThan(1.5); expect(Math.abs(side.heading - from.heading)).toBeLessThan(0.3);
    const spin = hung(30), at = { x: spin.x, z: spin.z }; let off = 0; const t = fly(spin, 9, { beat: 1, x: 1 }, calm, (f) => { off = Math.max(off, Math.hypot(f.x - at.x, f.z - at.z)); return f.heading > 2 * Math.PI; }); expect(t).toBeLessThan(4.5); expect(off).toBeLessThan(1.8);
    const ahead = hung(30), y = ahead.y; fly(ahead, 3, { beat: 1, y: -0.5 }); expect(pace(ahead)).toBeGreaterThan(4.5); expect(pace(ahead)).toBeLessThan(8); expect(Math.abs(ahead.y - y)).toBeLessThan(1); expect(ahead.hang).toBeGreaterThan(0.95);
    const rise = hung(30), y0 = rise.y; fly(rise, 3, { beat: 1, y: 1 }); expect(rise.y - y0).toBeGreaterThan(8); expect(rise.y - y0).toBeLessThan(12); expect(pace(rise)).toBeLessThan(1);
    // Let go of, it comes to rest again.
    for (const f of [side, spin, ahead, rise]) { fly(f, 2, { beat: 1 }); expect(pace(f)).toBeLessThan(0.6); expect(Math.abs(f.headingRate)).toBeLessThan(0.02); }
  });
  it("lets it down like a feather when the wings rest, from wherever it is low, on level ground, on a slope and on a ledge hardly wider than its wings", () => {
    for (const above of [2, 8, 20, 40]) { const f = hung(above); let hard = 0; const t = fly(f, 25, {}, calm, (f) => { for (const e of f.events) if (e.type === "touch") hard = Math.max(hard, e.hard); return f.onSand; }); expect(f.onSand, above + " m").toBe(true); expect(hard).toBeGreaterThan(0.5); expect(hard).toBeLessThan(1.9); expect(t).toBeLessThan(13); fly(f, 1); expect(f.rest).toBeGreaterThan(0.6); }
    const slope = blows(0, 0, 0, (_x, z) => 0.62 * z), s = createFlight(KESTREL, { x: 0, y: KESTREL.stand + 12, z: 0, heading: 0, speed: 3 }); fly(s, 2, { beat: 1 }, slope); const z = s.z; fly(s, 9, {}, slope); expect(s.crashed).toBe(false); expect(s.onSand).toBe(true); expect(s.rest).toBeGreaterThan(1); expect(Math.abs(s.z - z)).toBeLessThan(3);
    const ledge = blows(0, 0, 0, (x, z) => Math.hypot(x, z) < 7 ? 40 : 0), l = createFlight(KESTREL, { x: 0, y: 60, z: 5, heading: 0, speed: 3 }); fly(l, 2, { beat: 1 }, ledge); fly(l, 9, (f) => ({ x: Math.max(-0.4, Math.min(0.4, -0.2 * f.x)), y: f.z > 1 ? -0.25 : 0 }), ledge); expect(l.onSand).toBe(true); expect(l.y - KESTREL.stand).toBeCloseTo(40, 1);
  });
  it("rises on the spot from the sand when the nose is up, and flies off like all the others when it is not", () => {
    const up = stands(); fly(up, 5, { beat: 1, y: 1 }); expect(up.above).toBeGreaterThan(12); expect(Math.hypot(up.x, up.z)).toBeLessThan(6); expect(up.hang).toBeGreaterThan(0.95);
    for (const y of [-0.3, 0, 0.3]) { const f = stands(); fly(f, 5, { beat: 1, y }, calm, (f) => { expect(f.hang).toBe(0); return false; }); expect(f.crashed).toBe(false); expect(f.speed).toBeGreaterThan(28); expect(-f.z).toBeGreaterThan(90); }
  });
  it("gets away again: with the nose all the way down level into flight, or gliding if the wings rest meanwhile; let go of high up it comes down like a feather", () => {
    const f = hung(12); let low = 99; const t = fly(f, 6, { beat: 1, y: -1 }, calm, (f) => { low = Math.min(low, f.above); return f.speed > 30; }); expect(t).toBeLessThan(4.6); expect(low).toBeGreaterThan(10); expect(f.hang).toBeLessThan(0.05);
    for (const above of [47, 120]) {
      const g = hung(above); let low = 999; fly(g, 7, (_f, t) => ({ y: t < 1 ? -1 : 0 }), calm, (f) => { low = Math.min(low, f.above); return false; }); expect(low).toBeGreaterThan(above - 32); expect(g.speed).toBeGreaterThan(19); expect(g.stalled).toBeLessThan(0.3);
      const h = hung(above), { x, z } = h; let hard = 0; fly(h, 40, {}, calm, (f) => { for (const e of f.events) if (e.type === "touch") hard = Math.max(hard, e.hard); return f.onSand; }); expect(h.onSand).toBe(true); expect(hard).toBeLessThan(1.9); expect(Math.hypot(h.x - x, h.z - z)).toBeLessThan(1);
    }
  });
  it("is tired after about fourteen seconds, sinks faster then but stays whole, and has rested in six", () => {
    const f = hung(25), t = fly(f, 30, { beat: 1 }, calm, (f) => f.seized); expect(t).toBeGreaterThan(13); expect(t).toBeLessThan(15); expect(HANGS.lasts).toBe(14);
    fly(f, 12, { beat: 1 }, calm, (f) => f.onSand); expect(f.crashed).toBe(false); expect(f.onSand).toBe(true);
    const g = over(300); g.strain = 1; expect(fly(g, 20, {}, calm, (f) => f.strain < 0.15)).toBeLessThan(7);
  });
  it("holds its place in a wind like the one over the dunes, gives way to a storm, and leans into both", () => {
    for (const [x, z] of [[7, 0], [0, 8], [-5, -6]]) { const w = blows(x, 0.8, z), f = hung(20, w); const at = { x: f.x, z: f.z }; fly(f, 8, { beat: 1 }, w); expect(Math.hypot(f.x - at.x, f.z - at.z), x + " " + z).toBeLessThan(1); if (x) expect(Math.sign(f.roll)).toBe(-Math.sign(x)); }
    const w = blows(26, 0, 0), f = hung(60, w); fly(f, 4, { beat: 1 }, w); expect(f.vx).toBeGreaterThan(8); expect(f.crashed).toBe(false);
    // Over the real dunes with the real air.
    const real: World = { ground: height, wind: windAt }, r = createFlight(KESTREL, { x: 2579, z: -30152, y: height(2579, -30152) + 20, heading: 0.4, speed: 5 }); fly(r, 2.5, { beat: 1 }, real); const from = { x: r.x, z: r.z }; fly(r, 8, { beat: 1 }, real); expect(Math.hypot(r.x - from.x, r.z - from.z)).toBeLessThan(1.5);
  });
  it("needs nothing between on and off: a trigger pressed halfway lets it down slowly", () => { const f = hung(30), y = f.y; fly(f, 3, { beat: 0.5 }); expect(y - f.y).toBeGreaterThan(1.5); expect(y - f.y).toBeLessThan(5); expect(f.hang).toBeGreaterThan(0.95); });
  it("is the same at 60 and at 120 steps a second", () => {
    const plan = (_f: Flight, t: number): Partial<Controls> => t < 4 ? { beat: 1, y: 1 } : t < 6 ? { beat: 1, x: 0.4 } : t < 8 ? { beat: 1, y: -0.4 } : {}, [a, b] = [1, 2].map((n) => { const f = over(20); fly(f, 12, plan, calm, undefined, n * DT); return f; });
    expect(Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z)).toBeLessThan(2.5);
  });
  it("never breaks, whatever the hands do", () => {
    let seed = 11; const rnd = (): number => (seed = (seed * 16807) % 2147483647) / 2147483647, world: World = { ground: (x, z) => 14 * Math.sin(x / 40) * Math.cos(z / 35), wind: (x, _y, z, t, o) => { o.x = 14 * Math.sin(t / 3); o.y = 6 * Math.cos(x / 50); o.z = 10 * Math.cos(z / 70 + t / 5); return o; } }, f = over(60), pose = newPose(); let c = hands(), much = 0;
    for (let i = 0; i < 400 * 120; i++) {
      if (i % 90 === 0) c = { x: rnd() * 2 - 1, y: rnd() * 2 - 0.7, beat: rnd() > 0.25 ? 1 : 0, fold: rnd() > 0.93 ? 1 : 0 };
      step(f, c, world, DT); f.events.length = 0; if (f.hang > 0.5) much++; f.strain = Math.min(f.strain, 0.98);
      if (i % 2) { poseWings(f, c, pose, 2 * DT); for (const w of [pose.left, pose.right]) for (const v of Object.values(w)) if (!(Math.abs(v) < 1.4)) throw new Error("wing at " + v); }
      if (f.crashed) { f.crashed = false; f.y = world.ground(f.x, f.z) + 60; f.vy = 0; }
      if (!Number.isFinite(f.x + f.y + f.z + f.vx + f.vy + f.vz + f.roll + f.pitch + f.heading + f.strain + f.hang + f.loud) || Math.hypot(f.vx, f.vy, f.vz) > 160 || f.hang < 0 || f.hang > 1) throw new Error("broke at step " + i);
    }
    expect(much).toBeGreaterThan(8000);
  });
});

describe("those who take its stick get along with that", () => {
  const TOP = 44, table: Place = { x: 0, z: 0, top: TOP, r: 34 }, high: World = blows(3, 0, 2, (x, z) => Math.hypot(x, z) < table.r ? TOP : 0);
  it("the helping hand lets whoever hangs over a table hang there, and sets them down on it when the wings rest", () => {
    for (const [x, z] of [[0, 0], [12, -9], [-30, 6]]) {
      const f = createFlight(KESTREL, { x, z, y: TOP + KESTREL.stand + 14, heading: 1, speed: 3 }); let most = 0, hard = 0;
      const on = (seconds: number, c: Partial<Controls>): void => { for (let i = 0; i < seconds * 120; i++) { const h = hands(c); most = Math.max(most, help(f, table, h, DT)); if (!f.onSand) alight(f, h, high, DT); step(f, h, high, DT); for (const e of f.events) if (e.type === "touch") hard = Math.max(hard, e.hard); f.events.length = 0; } };
      on(1.2, { beat: 1, y: 1 }); on(1.5, { beat: 1 }); most = 0; const y = f.y; on(5, { beat: 1 }); expect(most).toBe(0); expect(Math.abs(f.y - y)).toBeLessThan(0.6); on(12, {}); expect(f.onSand).toBe(true); expect(f.y - KESTREL.stand).toBeCloseTo(TOP, 1); expect(hard).toBeLessThan(4); expect(Math.hypot(f.x, f.z)).toBeLessThan(table.r);
    }
  });
  it("and brings it in as it does the others when it comes gliding", () => { const f = createFlight(KESTREL, { x: 0, z: 260, y: TOP + 34, heading: 0, speed: 32 }); let most = 0; for (let i = 0; i < 30 * 120 && !f.onSand && !f.crashed; i++) { const h = hands(); most = Math.max(most, help(f, table, h, DT)); step(f, h, high, DT); f.events.length = 0; } expect(most).toBeGreaterThan(0.9); expect(f.crashed).toBe(false); expect(f.onSand).toBe(true); expect(helping(f, table, hands())).toBe(0); });
  it("nose up, slow and low without a beat sets it down on open sand as it does all of them", () => { const f = over(18, 26); for (let i = 0; i < 14 * 120 && !f.onSand; i++) { const h = hands({ y: 0.8 }); alight(f, h, calm, DT); step(f, h, calm, DT); f.events.length = 0; } expect(f.onSand).toBe(true); expect(f.crashed).toBe(false); });

  /** The mouse points; the wings do as they are told. */
  function pointed(f: Flight, seconds: number, at: (f: Flight, t: number) => Aimed & { beat: number }, world = calm, until?: (f: Flight) => boolean): number { const c = hands(); let t = 0; for (; t < seconds && !f.crashed; t += DT) { const a = at(f, t); c.beat = a.beat; c.fold = 0; steer(f, a, c); alight(f, c, world, DT); step(f, c, world, DT); if (until?.(f)) break; f.events.length = 0; } return t; }
  it("the mouse: pointing well up while beating it rears up and hangs; it turns to where one points and does not slide away", () => {
    for (const w of [calm, blows(6, 0, -5)]) {
      const f = over(25); expect(pointed(f, 9, () => ({ yaw: 0, pitch: 0.8, beat: 1 }), w, (f) => f.hang > 0.95 && pace(f) < 2)).toBeLessThan(5.5); pointed(f, 1.5, () => ({ yaw: 0, pitch: 0.25, beat: 1 }), w);
      const at = { x: f.x, z: f.z }; pointed(f, 4, () => ({ yaw: 2.4, pitch: 0.25, beat: 1 }), w); expect(Math.abs(turnTo(f.heading, 2.4))).toBeLessThan(0.05); expect(Math.hypot(f.x - at.x, f.z - at.z)).toBeLessThan(1.5); expect(Math.abs(f.headingRate)).toBeLessThan(0.03); expect(f.hang).toBeGreaterThan(0.95);
    }
  });
  it("the mouse: it goes over to a place on the ground close by and is let down there, and flies off to what is far away once the wings rest for a moment", () => {
    // Somebody points at a place twenty-five metres ahead and keeps on pointing there.
    const spot = { x: 4, z: -32 }, to = (f: Flight): Aimed => { const dx = spot.x - f.x, dz = spot.z - f.z, far = Math.hypot(dx, dz); return { yaw: far < 1.5 ? f.heading : Math.atan2(dx, -dz), pitch: -Math.min(1.25, Math.atan2(f.above + KESTREL.stand, far)) }; };
    const f = hung(14); pointed(f, 9, (f) => ({ ...to(f), beat: 1 })); expect(f.above).toBeGreaterThan(12); expect(Math.hypot(f.x - spot.x, f.z - spot.z)).toBeLessThan(5.5); pointed(f, 12, (f) => ({ ...to(f), beat: 0 })); expect(f.onSand).toBe(true); expect(f.crashed).toBe(false); expect(Math.hypot(f.x - spot.x, f.z - spot.z)).toBeLessThan(6);
    const g = hung(20), { x, z } = g; pointed(g, 6, () => ({ yaw: 1, pitch: 0, beat: 1 })); expect(Math.hypot(g.x - x, g.z - z), "it only turns while the wings beat").toBeLessThan(0.5); pointed(g, 6, (_f, t) => ({ yaw: 1, pitch: 0, beat: t < 0.8 ? 0 : 1 })); expect(g.speed).toBeGreaterThan(28); expect(Math.abs(turnTo(Math.atan2(g.vx, -g.vz), 1))).toBeLessThan(0.1); expect(g.above).toBeGreaterThan(15);
  });
  it("whoever flies by themselves does not stay hanging: the autopilot and the good pilot's hands set off", () => {
    const f = hung(20), c = hands(); for (let i = 0; i < 9 * 120; i++) { autopilot(f, calm, c, undefined, 0.5); step(f, c, calm, DT); f.events.length = 0; } expect(f.crashed).toBe(false); expect(f.speed).toBeGreaterThan(26); expect(f.hang).toBe(0);
    const g = hung(20), d = hands(); let most = 0; for (let i = 0; i < 30 * 120; i++) { guide(g, d, g.above - 8, 2, i < 1500 ? 0.6 : 0, 40); step(g, d, calm, DT); if (i > 600) most = Math.max(most, g.hang); g.events.length = 0; } expect(g.crashed).toBe(false); expect(g.speed).toBeGreaterThan(24); expect(most).toBe(0); expect(g.above).toBeGreaterThan(60);
  });
});

describe("raiders and one that stands still", () => {
  it("stay sound of mind: they come, pass it, shoot and come again, and do not fly into what does not get out of their way", () => {
    let x = 0, z = 0; while (islandsNear(x, z, 2600).length) x += 700;
    const f = createFlight(KESTREL, { x, z, y: height(x, z) + 90, heading: 0, speed: 4 }), run = newRun(f, 0, 4, 9000), raid = newRaid(run, f, 5, 1, 0), h = raid.raiders[0] as Hunter, moods = new Set<string>(), told = new Set<string>(); let near = 1e9;
    Object.assign(h.f, createFlight(RAIDER, { x, y: f.y + 60, z: z + 500, heading: 0, speed: 50 })); h.mood = "hunts"; h.sure = 1; h.hunted = true; run.free = true;
    for (let i = 0; i < 90 * 120; i++) {
      f.strain = Math.min(f.strain, 0.5); runStep(run, f, hands({ beat: 1, y: f.above < 70 ? 0.6 : 0 }), DT); f.events.length = 0; raidStep(raid, run, f, run.world, DT); for (const e of raid.events) told.add(e.type); raid.events.length = 0; moods.add(h.mood); if (!h.done) near = Math.min(near, Math.hypot(h.f.x - f.x, h.f.y - f.y, h.f.z - f.z));
      if (!Number.isFinite(h.f.x + h.f.y + h.f.z + h.f.vx + f.x + f.y)) throw new Error("lost at " + i);
    }
    expect(f.crashed).toBe(false); expect(moods.has("aims"), [...moods].join()).toBe(true); expect(told.has("fires")).toBe(true); expect(near).toBeGreaterThan(4); expect(near).toBeLessThan(120);
  });
});

describe("how far one hears them", () => {
  const listen = (spec: Spec, above: number, c: Hand, seconds = 4): number => { const f = over(above, spec === KESTREL && above < 30 ? 34 : 38, spec); fly(f, seconds, c); return f.loud; };
  it("beating low is loud, for all six; gliding and flying high is not", () => {
    for (const k of CRAFTS) { const s = SPECS[k]; expect(listen(s, 6, (f) => ({ beat: 1, y: f.above > 9 ? -0.25 : 0.05 })), k).toBeGreaterThan(0.75); expect(listen(s, 45, { y: 0.05 }), k).toBeLessThan(0.02); expect(listen(s, 400, { beat: 1 }), k).toBe(0); }
    // A hard touch is heard as well, and forgotten.
    const f = over(0.4, 20, HERON); f.vy = -6; fly(f, 0.2); expect(f.loud).toBeGreaterThan(0.4); fly(f, 4); expect(f.loud).toBeLessThan(0.02);
  });
  it("the Kestrel hanging low is hardly heard, and not at all while it is let down", () => { const f = hung(5); fly(f, 3, { beat: 1 }); expect(f.above).toBeLessThan(8); expect(f.loud).toBeLessThan(0.12); fly(f, 2, {}); expect(f.loud).toBeLessThan(0.05); });
});

describe("as an aircraft it is a small falcon", () => {
  /** Metres a second it keeps up while it beats as long as it can and rests; and metres across a half turn. */
  const keeps = (s: Spec): number => { const f = over(900, 45, s); let rests = false; const z = f.z; fly(f, 60, (f) => { if (f.strain > 0.75) rests = true; else if (f.strain < 0.3) rests = false; return { beat: rests ? 0 : 1, y: -0.1 }; }); return (z - f.z) / 60; }, wide = (s: Spec): number => { const f = over(900, 45, s); fly(f, 30, { x: 1, y: 0.3 }, calm, (f) => f.heading > Math.PI); return Math.abs(f.x); };
  it("quick round a corner, slow on long ways, light and easily broken", () => {
    expect(wide(KESTREL)).toBeLessThan(0.72 * wide(HERON)); expect(wide(KESTREL)).toBeGreaterThan(wide(SWIFT));
    expect(keeps(KESTREL)).toBeLessThan(0.95 * keeps(HERON)); expect(keeps(KESTREL)).toBeLessThan(0.88 * keeps(SWIFT)); expect(keeps(KESTREL)).toBeGreaterThan(44);
    expect(KESTREL.sturdy).toBeLessThan(HERON.sturdy); expect(KESTREL.crash).toBeLessThan(HERON.crash); expect(KESTREL.takes).toBe("light"); expect(KESTREL.darts).toBe(0);
  });
  it("is earned by five people brought home, and by nothing else; the daily run does not know it", () => {
    const d: Deeds = { farthest: 99, loads: 99, shaken: 99, sea: 9, saved: 0 }; expect(SAVED).toBe(5); expect(earned("kestrel", d)).toBe(false);
    d.saved = 4; expect(progress("kestrel", d)).toEqual([4, 5]); expect(earned("kestrel", d)).toBe(false); d.saved = 5; expect(earned("kestrel", d)).toBe(true);
    expect(CRAFTS.at(-1)).toBe("kestrel"); expect(FIRST).not.toContain("kestrel"); for (let k = 0; k < 40; k++) expect(FIRST).toContain(dayOf(idOf(new Date(Date.UTC(2027, 0, 1 + k)))).craft);
  });
});

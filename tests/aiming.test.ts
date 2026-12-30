import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { turnTo } from "../src/flight/guide";
import { alight } from "../src/flight/landing";
import { CRAFTS, SPECS } from "../src/flight/spec";

const air: World = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } }, DT = 1 / 120, DEG = 180 / Math.PI;
const path = (f: Flight): number => Math.asin(f.vy / Math.max(1, Math.hypot(f.vx, f.vy, f.vz))), way = (f: Flight): number => Math.atan2(f.vx, -f.vz);

/** The heavy one and the great glider take their time in a half turn (s). */
const LASTS: Partial<Record<(typeof CRAFTS)[number], number>> = { lammer: 24, fulmar: 24 };
/** Flies for a while with that hand on the stick; upwards and level it beats now and then, as every pilot does. */
function flown(kind: (typeof CRAFTS)[number], yaw: number, pitch: number, seconds: number, hand: (f: Flight, c: Controls) => void): { f: Flight; there: number; sway: number; roll: number; least: number } {
  const f = createFlight(SPECS[kind], { x: 0, z: 0, y: 2500, heading: 0, speed: 35 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let there = -1, sway = 0, roll = 0, least = 9;
  for (let n = 0; n < seconds * 120; n++) { c.beat = pitch >= 0 && f.speed < 34 && !f.seized && f.strain < 0.9 ? 1 : 0; hand(f, c); step(f, c, air, DT); f.events.length = 0; if (there < 0 && Math.abs(turnTo(way(f), yaw)) < 0.105) there = n * DT; if (n > (seconds - 1.5) * 120) { sway = Math.max(sway, Math.abs(f.rollRate)); roll = Math.max(roll, Math.abs(f.roll)); least = Math.min(least, Math.abs(path(f) - pitch)); } }
  return { f, there, sway, roll, least };
}
describe("one flies where one points", () => {
  // (What an aircraft can do is what it does with the stick held over as far as it goes.)
  for (const kind of CRAFTS) for (const yaw of [0, 0.6, -0.6, 2.8, -2.8]) for (const pitch of [-0.7, 0, 0.3]) it(`${kind}: ${(yaw * DEG).toFixed(0)}° to the side, ${(pitch * DEG).toFixed(0)}° up`, () => {
    const { f, there, sway, roll, least } = flown(kind, yaw, pitch, LASTS[kind] ?? 13, (q, c) => steer(q, { yaw, pitch }, c)), best = yaw ? flown(kind, yaw, pitch, LASTS[kind] ?? 13, (q, c) => { steer(q, { yaw, pitch }, c); c.x = Math.sign(yaw); }).there : 0, steepest = path(flown(kind, 0, pitch, LASTS[kind] ?? 13, (_q, c) => { c.x = 0; c.y = Math.sign(pitch); }).f);
    expect(f.crashed).toBe(false); expect(there, "seconds until it flies there; at best " + best.toFixed(1)).toBeGreaterThanOrEqual(0); expect(there).toBeLessThan(best * 1.3 + 1.2); expect(Math.abs(turnTo(way(f), yaw)) * DEG).toBeLessThan(3);
    if (pitch <= 0) expect(Math.min(least, Math.max(0, path(f) - steepest)) * DEG, "slope " + (path(f) * DEG).toFixed(1) + ", at the steepest " + (steepest * DEG).toFixed(1)).toBeLessThan(5); else { expect(f.y, "it has climbed").toBeGreaterThan(2500 + 8); expect(f.stalled, "it falls out of the air").toBeLessThan(0.15); }
    expect(sway, "it swings").toBeLessThan(0.05); expect(roll * DEG).toBeLessThan(3);
  });
  for (const kind of CRAFTS) it(kind + " sets down when one points up, slow and low; not while the wings beat", () => {
    const go = (beat: number): Flight => { const f = createFlight(SPECS[kind], { x: 0, z: 0, y: 8 + SPECS[kind].stand, heading: 0, speed: 16 }), c: Controls = { x: 0, y: 0, beat, fold: 0 }; for (let n = 0; n < 6 * 120 && !f.onSand; n++) { c.beat = beat; steer(f, { yaw: 0, pitch: 0.35 }, c); alight(f, c, air, DT); step(f, c, air, DT); } return f; };
    const down = go(0); expect(down.onSand).toBe(true); expect(down.crashed).toBe(false); expect(down.events.some((e) => e.type === "crash")).toBe(false); expect(go(1).onSand).toBe(false);
  });
  for (const kind of CRAFTS) for (const blows of [8, -8]) it(kind + " gets there in a wind from the side, too, and does not swing: " + blows + " m/s", () => {
    const wind: World = { ground: () => 0, wind: (_x, _y, _z, _t, o) => { o.x = blows; o.y = 0; o.z = 0; return o; } }, f = createFlight(SPECS[kind], { x: 0, z: 0, y: 1500, heading: 0.8, speed: 35 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let worst = 0, sway = 0;
    for (let n = 0; n < 16 * 120; n++) { steer(f, { yaw: 0, pitch: -0.12 }, c); step(f, c, wind, DT); f.events.length = 0; if (n > 13 * 120) { worst = Math.max(worst, Math.abs(way(f))); sway = Math.max(sway, Math.abs(f.rollRate)); } } expect(worst * DEG).toBeLessThan(2.5); expect(sway).toBeLessThan(0.05);
  });
  it("whoever climbs with beating wings does not mean to land", () => { const f = createFlight(SPECS.heron, { x: 0, z: 0, y: 30, heading: 0, speed: 34 }), c: Controls = { x: 0, y: 0, beat: 1, fold: 0 }; for (let n = 0; n < 360; n++) { steer(f, { yaw: 0, pitch: 0.3 }, c); step(f, c, air, DT); } expect(c.pulls).toBeLessThan(0.4); });
});

import { describe, expect, it } from "vitest";
import { createConductor } from "../src/audio/music";
import { createFlight } from "../src/flight/flight";
import { RAIDER } from "../src/flight/spec";
import { createDarts } from "../src/render/darts";
import type { Raid, Raider } from "../src/run/raiders";
import { Color, Vector3 } from "three";

const light = { dir: new Vector3(0.5, 0.6, 0.6), sun: new Color(3, 2.6, 2), sky: new Color(0.6, 0.7, 0.9), bounce: new Color(0.3, 0.2, 0.1) };
const raider = (mood: Raider["mood"], ready = 0): Raider => { const f = createFlight(RAIDER, { x: 9e5, y: 90, z: -7e5, heading: 1, speed: 60 }); return { f, last: { ...f }, hands: { x: 0, y: 0, beat: 0, fold: 0 }, mood, sure: 1, far: 100, ready, done: false }; };
const raid = (...raiders: Raider[]): Raid => ({ raiders, darts: [], lock: { on: null, share: 0 }, left: 0, events: [], shaken: 0, stirs: null });
const origin = { x: 9e5, z: -7e5 }, dim = { sun: 1, sky: 1 };

describe("darts, lamps and soot", () => {
  const cards = (d: ReturnType<typeof createDarts>): number => (d.mesh.geometry as unknown as { instanceCount: number }).instanceCount;
  it("draws nothing while there is nothing", () => {
    const d = createDarts(light as never);
    d.update(null, (r) => r.f, origin, dim, 1, 1 / 60); expect(d.mesh.visible).toBe(false); expect(cards(d)).toBe(0);
  });
  it("shows a lamp that flares before a shot, and none on one that goes down", () => {
    const d = createDarts(light as never), sizes: number[] = [];
    for (const ready of [0, 0.5, 1]) { d.update(raid(raider(ready ? "aims" : "hunts", ready)), (r) => r.f, origin, dim, 1, 1 / 60); sizes.push((d.mesh.geometry.getAttribute("aPlace").array as Float32Array)[3]); }
    expect(sizes[1]).toBeGreaterThan(sizes[0] * 1.5); expect(sizes[2]).toBeGreaterThan(sizes[1] * 1.8);
    const down = createDarts(light as never); down.update(raid(raider("falls")), (r) => r.f, origin, dim, 1, 0); expect(cards(down)).toBe(0);
  });
  it("leaves a trail that goes away again, never holds more than it has room for, and keeps its places small", () => {
    const d = createDarts(light as never), r = raid();
    const dart = { x: 9e5, y: 50, z: -7e5, vx: 90, vy: 0, vz: 0, age: 0, mine: false, at: null, spent: false };
    r.darts.push(dart, { ...dart, z: -7e5 + 9 }, { ...dart, z: -7e5 - 9 });
    let most = 0;
    for (let i = 0; i < 600; i++) { for (const q of r.darts) { q.x += q.vx / 60; q.age += 1 / 60; if (q.age > 5) q.spent = true; } d.update(r, (x) => x.f, origin, dim, i / 60, 1 / 60); most = Math.max(most, cards(d)); if (i === 200) d.burst(9e5, 40, -7e5, 1); }
    expect(most).toBeGreaterThan(120); expect(most).toBeLessThanOrEqual(350); expect(cards(d)).toBe(0);
    const at = d.mesh.geometry.getAttribute("aPlace").array as Float32Array;
    expect(Math.max(...at.map(Math.abs))).toBeLessThan(2000); // (measured from the scene's zero point, or a phone's numbers would tremble)
  });
});

describe("the music while one is hunted", () => {
  it("turns to danger although the storm is far away, and lets go some time after", () => {
    const c = createConductor(), far = { flying: true, landed: false, ahead: 4000 };
    for (let t = 0; t < 1; t += 0.1) expect(c.step({ ...far, hunted: true }, 0.1, false)).toBe(null);
    let piece: unknown = null; for (let t = 0; t < 20; t += 0.1) piece = c.step({ ...far, hunted: true }, 0.1, false);
    expect(piece).toBe("danger");
    for (let t = 0; t < 8; t += 0.1) piece = c.step(far, 0.1, false);
    expect(piece).toBe(null);
  });
});

import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { SPECS } from "../src/flight/spec";
import { canLeave, choose, hold, leave, sores, type Chance } from "../src/run/afoot";
import { follow, hullOf, mend, newWounds, PLACES, SHARE } from "../src/run/wounds";
import { EYES, walk } from "../src/walk/walker";

const flat = { ground: () => 0 };
const parked = () => { const f = createFlight(SPECS.heron, { x: 100, y: 2, z: 50, heading: 0.5, speed: 0 }); f.onSand = true; f.rest = 2; return f; };

describe("harm that sits somewhere", () => {
  it("always adds up to what the hull has lost", () => {
    const w = newWounds(7);
    for (const hull of [1, 0.93, 0.6, 0.61, 0.2, 0, 0.25, 0.9, 1]) { follow(w, hull); expect(hullOf(w)).toBeCloseTo(hull, 6); expect(w.at.every((v) => v >= -1e-9 && v <= 1 + 1e-9)).toBe(true); }
  });
  it("breaks one place after the other, in an order of its own", () => {
    const w = newWounds(3); follow(w, 1 - 1.5 * SHARE);
    expect(w.at.filter((v) => v > 0.99)).toHaveLength(1); expect(w.at.filter((v) => v > 0.4 && v < 0.6)).toHaveLength(1);
    expect(new Set(Array.from({ length: 30 }, (_, i) => newWounds(i * 77 + 1).order.join())).size).toBeGreaterThan(8);
    expect([...newWounds(9).order].sort().join()).toBe(Array.from({ length: PLACES }, (_, i) => i).join());
  });
  it("mending gives back just that place's share, and its patch stays", () => {
    const w = newWounds(5); follow(w, 0.5);
    const k = w.order[0], gained = mend(w, k);
    expect(gained).toBeCloseTo(SHARE, 6); expect(hullOf(w)).toBeCloseTo(0.7, 6); expect(w.patched[k]).toBe(true);
    follow(w, 0.7); expect(w.at[k]).toBe(0);
  });
});

describe("out of the aircraft", () => {
  const outline = { long: 5, wide: 1.6, back: 1 };
  it("one can climb out where it stands still on open sand, not in flight and not in a haven", () => {
    const f = parked();
    expect(canLeave(f, 5000)).toBe(true); expect(canLeave(f, 20)).toBe(false);
    f.rest = 0; expect(canLeave(f, 5000)).toBe(false);
  });
  it("one stands beside it, outside what is solid, and cannot walk through it", () => {
    const f = parked(), a = leave(f, outline, flat), w = a.walker, side = (x: number, z: number): number => (x - f.x) * Math.cos(f.heading) + (z - f.z) * Math.sin(f.heading);
    expect(side(w.x, w.z)).toBeLessThan(-outline.wide); expect(Math.hypot(w.x - f.x, w.z - f.z)).toBeLessThan(5);
    w.yaw = f.heading + Math.PI / 2; // straight at the hull
    for (let i = 0; i < 300; i++) walk(w, { x: 0, y: 1, run: true, turn: 0, tilt: 0 }, flat, a.solids, 1 / 60);
    const s = Math.sin(f.heading), c = Math.cos(f.heading), dx = w.x - (f.x - s * outline.back), dz = w.z - (f.z + c * outline.back), along = dx * s - dz * c, across = dx * c + dz * s;
    expect((along / outline.long) ** 2 + (across / outline.wide) ** 2).toBeGreaterThan(1);
  });
  it("what one looks at from near enough can be done, and is done by holding on", () => {
    const f = parked(), a = leave(f, outline, flat), w = a.walker, w0 = newWounds(1); follow(w0, 0.6);
    const list: Chance[] = [{ kind: "take", which: 0, need: 1, able: true, x: w.x + 30, y: 1.5, z: w.z }];
    sores(w0, [{ kind: "cloth" }, { kind: "rib" }, { kind: "cable" }, { kind: "cloth" }, { kind: "rib" }], (k, o) => { o.x = w.x + Math.sin(w.yaw + k * 1.2) * 1.8; o.z = w.z - Math.cos(w.yaw + k * 1.2) * 1.8; o.y = 1.4; }, 1, list);
    expect(list).toHaveLength(3);
    w.yaw += list[1].which * 1.2; w.pitch = -0.1;
    const q = choose(a, EYES, list)!;
    expect(q).toBe(list[1]);
    let t = 0, got = null;
    while (!got && t < 20) { got = hold(a, choose(a, EYES, list), true, 1 / 60); t += 1 / 60; }
    expect(got!.which).toBe(q.which); expect(t).toBeCloseTo(q.need, 1);
    w.yaw += 2; expect(choose(a, EYES, list)).not.toBe(q);
  });
  it("letting go, it slips back; without spares nothing happens", () => {
    const a = leave(parked(), outline, flat), w = a.walker, q: Chance = { kind: "rib", which: 2, need: 4, able: true, x: w.x + Math.sin(w.yaw), y: 1.6, z: w.z - Math.cos(w.yaw) };
    for (let i = 0; i < 60; i++) hold(a, q, true, 1 / 60);
    const far = a.done; expect(far).toBeCloseTo(0.25, 2);
    for (let i = 0; i < 6; i++) hold(a, q, false, 1 / 60);
    expect(a.done).toBeLessThan(far);
    for (let i = 0; i < 600; i++) expect(hold(a, { ...q, able: false }, true, 1 / 60)).toBeNull();
  });
});

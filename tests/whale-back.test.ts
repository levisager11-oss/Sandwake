import { afterEach, beforeAll, describe, expect, it } from "vitest";
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { freeRun, runStep, standStep, type Run } from "../src/run/run";
import { bites, lay, lieDown, move, newMind, PATIENT, seekBed, think, WAKES, type Bed, type Heard, type Mind, type Waters } from "../src/run/whale";
import { newWalker, walk } from "../src/walk/walker";
import { height } from "../src/world/dunes";
import { calmed, swell, swellAt } from "../src/world/swell";
import { backUnder, keepsOut, newBody, placeOn, rides, standOn, whale as solid } from "../src/world/whale-body";
import { skinAt, wideAt } from "../src/world/whale-form";
import { clear, deepSand, known } from "../src/world/whale-way";

const AT = { x: -4700, z: -33300 }, waters: Waters = { land: height, clear, deep: deepSand }, DT = 1 / 120, still: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let bed: Bed;
beforeAll(() => { while (!known(AT.x, AT.z, 2600, 1e4)); const m = newMind({ ...AT, far: 3000, yard: 0, sun: true }, 5, AT.x, AT.z, 1); for (let n = 0; n < 400; n++) { const b = seekBed(m, waters); if (b) { bed = b; break; } } });
afterEach(() => { calmed(); solid.there = solid.lies = false; });
/** One lies there, and somebody has set down on it, `s` metres from its nose and `r` to its right. */
function lying(kind: Craft, s = 46, r = 0): { m: Mind; f: Flight; run: Run; step(hands: Controls, o?: { afoot?: boolean }): void } {
  const m = newMind({ ...AT, far: 3000, yard: 0, sun: true }, 5, AT.x, AT.z, 1); lieDown(m, bed); lay(m, 0, solid, swell, height, null); const p = { x: 0, y: 0, z: 0 }; placeOn(solid, s, r, skinAt(s, r), p); const spec = SPECS[kind], f = createFlight(spec, { x: p.x, z: p.z, y: p.y + spec.stand + 0.25, heading: bed.way + 0.5, speed: 0 }), run = freeRun(f, false); f.vy = -0.5; const was = new Float64Array(solid.at.length);
  return { m, f, run, step(hands, o = {}) { const h: Heard = { who: "me", x: f.x, y: f.y - spec.stand, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, above: f.above, loud: f.loud, quiet: 1, sort: f.onSand ? "stands" : "flies" }; think(m, [h], waters, 12, DT); move(m, waters, DT); was.set(solid.at); lay(m, 0, solid, swell, height, null); for (let k = 0; k < was.length; k++) solid.moves[k] = (solid.at[k] - was[k]) / DT; if (o.afoot) standStep(run, f, f, 1, DT); else runStep(run, f, hands, DT); f.events.length = 0; } };
}
describe("where it lies in the sun", () => {
  it("is free deep sand, as straight as a body can lie, and its back stands out of it as high as a house", () => {
    expect(bed).toBeTruthy(); expect(clear(bed.x, bed.z)).toBeGreaterThan(100); lying("heron"); let least = Infinity, most = 0; for (let s = 28; s < 72; s += 4) { const p = { x: 0, y: 0, z: 0 }; placeOn(solid, s, 0, skinAt(s, 0), p); const up = p.y - height(p.x, p.z) - swellAt(p.x, p.z); least = Math.min(least, up); most = Math.max(most, up); } expect(least).toBeGreaterThan(3.5); expect(most).toBeLessThan(12.5);
  });
  it("tells to a millimetre how high its skin is under somebody", () => { lying("heron"); const p = { x: 0, y: 0, z: 0 }; for (const s of [6, 14, 22, 30, 41, 55, 66, 78, 92]) for (const q of [-0.7, -0.3, 0, 0.2, 0.6]) { const r = q * wideAt(s); placeOn(solid, s, r, skinAt(s, r), p); const on = standOn(solid, p.x, p.z, { s: 0, r: 0, y: 0 }); if (!(Math.abs(on.s - s) < 0.05)) continue; /* (Where it bends one place can lie over two.) */ expect(Math.abs(on.y - p.y), s + " " + r).toBeLessThan(1e-3); } });
});
describe("on its back", () => {
  for (const kind of CRAFTS) it("the " + kind + " stands still to a millimetre while it breathes", () => {
    const { f, run, step } = lying(kind); for (let n = 0; n < 240; n++) step(still); expect(f.onSand).toBe(true); expect(f.rest).toBeGreaterThan(0.5); expect(run.hull).toBeGreaterThan(0.99);
    const { x, z } = f; let low = Infinity, high = -Infinity, off = 0; for (let n = 0; n < 24 * 120; n++) { step(still, { afoot: n > 1500 }); low = Math.min(low, f.y); high = Math.max(high, f.y); off = Math.max(off, Math.abs(f.y - f.spec.stand - backUnder(f.x, f.z, f.y - f.spec.stand))); } expect(high - low, "it goes up and down with it").toBeGreaterThan(0.2); expect(off).toBeLessThan(1e-3); expect(Math.hypot(f.x - x, f.z - z)).toBeLessThan(1e-3); expect(f.onSand).toBe(true);
  });
  it("somebody on foot stands still on it, whatever the picture rate is, and walks along it", () => {
    for (const rate of [() => 1 / 60, () => 1 / 30, (n: number) => n % 3 ? 1 / 24 : 1 / 13]) {
      const { m } = lying("heron"), pict = newBody(), p = { x: 0, y: 0, z: 0 }; placeOn(solid, 50, 1.2, skinAt(50, 1.2), p); const ground = (x: number, z: number): number => { const y = backUnder(x, z, w.y); return y > -Infinity ? y : height(x, z) + swellAt(x, z); }; let w = { x: p.x, y: p.y, z: p.z } as ReturnType<typeof newWalker>; w = newWalker(p.x, p.z, bed.way, { ground }); lay(m, 0, pict, swell, height, null); const legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 }; let off = 0, far = 0;
      for (let t = 0, n = 0; t < 30; n++) { const dt = rate(n); t += dt; move(m, waters, dt); lay(m, 0, solid, swell, height, null); rides(w, pict, solid); walk(w, legs, { ground, firm: () => 1 }, [], dt); /* (The picture shows a moment that lies a little back.) */ lay(m, 0.005, pict, swell, height, null); rides(w, solid, pict); off = Math.max(off, Math.abs(w.y - standOn(pict, w.x, w.z, { s: 0, r: 0, y: 0 }).y)); far = Math.max(far, Math.hypot(w.x - p.x, w.z - p.z)); }
      expect(off).toBeLessThan(1e-3); expect(far).toBeLessThan(1e-6);
      Object.assign(legs, { y: 1 }); const from = standOn(solid, w.x, w.z, { s: 0, r: 0, y: 0 }).s; for (let n = 0; n < 60 * 8; n++) { move(m, waters, 1 / 60); lay(m, 0, solid, swell, height, null); rides(w, pict, solid); walk(w, legs, { ground, firm: () => 1 }, [], 1 / 60); lay(m, 0, pict, swell, height, null); } const to = standOn(solid, w.x, w.z, { s: 0, r: 0, y: 0 }); expect(from - to.s, "towards its head").toBeGreaterThan(9); expect(Math.abs(w.y - to.y)).toBeLessThan(0.12);
    }
  });
  it("cannot be walked into from the sand beside it, from either side, at any place, and one can walk along its flank", () => {
    for (const from of [4, 14, 24, 40, 58, 72]) for (const side of [1, -1]) { lying("heron"); const p = { x: 0, y: 0, z: 0 }; placeOn(solid, from, side * (wideAt(from) + 6), 0, p); const ground = (x: number, z: number): number => { const y = backUnder(x, z, w.y); return y > -Infinity ? y : height(x, z) + swellAt(x, z); }; let w = { x: p.x, y: height(p.x, p.z), z: p.z } as ReturnType<typeof newWalker>; w = newWalker(p.x, p.z, bed.way - side * Math.PI / 2 + 0.25, { ground }); let deep = Infinity, jump = 0;
      for (let n = 0; n < 60 * 9; n++) { const { x, z } = w; keepsOut(w, solid); jump = Math.max(jump, Math.hypot(w.x - x, w.z - z)); walk(w, { x: 0, y: 1, run: false, turn: 0, tilt: 0 }, { ground, firm: () => 0 }, [], 1 / 60); const q = standOn(solid, w.x, w.z, { s: 0, r: 0, y: 0 }); if (q.y > w.y + 0.7 && q.s > 1) deep = Math.min(deep, wideAt(q.s) - Math.abs(q.r)); } expect(deep === Infinity ? 0 : deep, "in its flank at " + from).toBeLessThan(0.05); expect(jump).toBeLessThan(0.12); }
  });
  it("wakes by itself after a minute and a half, at once if somebody beats on it, and not when somebody sets down softly", () => {
    const a = lying("heron"); let t = 0; for (; t < PATIENT + 20 && a.m.mood === "sleeps"; t += DT) a.step(still); expect(t).toBeGreaterThan(PATIENT - 1); expect(t).toBeLessThan(PATIENT + 3);
    const b = lying("heron"); for (t = 0; t < 2; t += DT) b.step(still); expect(b.m.mood).toBe("sleeps"); for (t = 0; t < 4 && b.m.mood === "sleeps"; t += DT) b.step({ ...still, beat: 1, y: -1 }); expect(b.m.mood).toBe("wakes"); expect(t).toBeLessThan(1.5);
  });
  for (const kind of CRAFTS) it("gives a " + kind + " twelve seconds to get away, and they are enough", () => {
    const { m, f, step } = lying(kind); for (let n = 0; n < 200; n++) step(still); m.ridden = PATIENT + 1; step(still); expect(m.mood).toBe("wakes"); let up = 0, bitten = false;
    // (One needs three seconds to climb in; then the wings beat.)
    for (let t = 0; t < WAKES + 22; t += DT) { step(t < 3 ? still : { x: 0, y: f.above < 70 ? 0.5 : 0, beat: f.seized || f.above > 90 ? 0 : 1, fold: 0 }); if (m.mood === "wakes") up = f.above; bitten ||= bites(m, solid, f, 1); } expect(up, "when it goes down").toBeGreaterThan(12); expect(bitten).toBe(false); expect(f.crashed).toBe(false);
  });
  it("lets whoever stays there down onto the sand when it dives, without harm", () => { const { m, f, run, step } = lying("heron"); for (let n = 0; n < 200; n++) step(still); m.ridden = PATIENT + 1; for (let t = 0; t < WAKES + 16; t += DT) step(still); expect(m.mood).not.toBe("wakes"); expect(f.crashed).toBe(false); expect(run.hull).toBeGreaterThan(0.95); expect(Math.abs(f.y - f.spec.stand - height(f.x, f.z) - swellAt(f.x, f.z))).toBeLessThan(0.6); });
});

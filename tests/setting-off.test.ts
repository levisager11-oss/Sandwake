import { describe, expect, it } from "vitest";
import type { Controls, World } from "../src/core/types";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { help, helping } from "../src/flight/landing";
import { CRAFTS, SPECS } from "../src/flight/spec";

const TOP = 60, R = 34, DT = 1 / 60, place = { x: 0, z: 0, top: TOP, r: R };
const world: World = { ground: (x, z) => Math.hypot(x, z) < R ? TOP : 0, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } };
const far = (f: Flight): number => Math.hypot(f.x, f.z);
const fly = (f: Flight, seconds: number, hands: (t: number, f: Flight) => Partial<Controls>, until: (f: Flight) => boolean = () => false): Flight => { for (let n = 0; n < seconds * 60 && !f.crashed && !until(f); n++) { const c: Controls = { x: 0, y: 0, beat: 0, fold: 0, ...hands(n * DT, f) }; help(f, place, c, DT); step(f, c, world, DT); f.events.length = 0; } return f; };

describe("setting off from a table", () => {
  for (const kind of CRAFTS) {
    const spec = SPECS[kind], stands = (): Flight => { const f = createFlight(spec, { x: 0, z: 10, y: TOP + spec.stand, heading: 0, speed: 0 }); return Object.assign(f, { onSand: true, rest: 1 }); };
    // (With the nose well up the Kestrel rises on the spot and hangs there: that is what it is for, see kestrel.test.ts.)
    for (const y of spec.hangs ? [0, 0.3] : [0, 0.3, 1]) it(kind + " gets away by beating its wings alone, whatever the stick does: " + y, () => { const f = fly(stands(), 25, () => ({ beat: 1, y }), (q) => far(q) > R + 130); expect(far(f)).toBeGreaterThan(R + 130); });
    it(kind + " gets away with wings that have seized on the way, gliding on", () => { const f = fly(stands(), 25, (t) => ({ beat: t < 7 ? 1 : 0 }), (q) => far(q) > R + 110); expect(f.onSand || far(f) > R + 110, "at " + far(f).toFixed(0)).toBe(true); expect(far(f)).toBeGreaterThan(R); });
    it(kind + " is helped down again when it comes back", () => { const f = createFlight(spec, { x: 0, z: 240, y: TOP + 26, heading: 0, speed: 30 }); f.departs = true; let most = 0; for (let n = 0; n < 60 * 30 && !f.onSand && !f.crashed; n++) { const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; most = Math.max(most, help(f, place, c, DT)); step(f, c, world, DT); f.events.length = 0; } expect(most).toBeGreaterThan(0.9); expect(f.crashed).toBe(false); expect(f.onSand).toBe(true); expect(far(f)).toBeLessThan(R); });
  }
  it("under a table nothing holds anybody", () => { const f = createFlight(SPECS.heron, { x: 5, z: 5, y: TOP - 14, heading: 0, speed: 8 }); expect(helping(f, place, { x: 0, y: 0, beat: 0, fold: 0 })).toBe(0); });
});

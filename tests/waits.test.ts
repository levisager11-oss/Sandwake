import { describe, expect, it } from "vitest";
import { alight, help } from "../src/flight/landing";
import { createFlight, step } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { comesTo } from "../src/run/comes";
import { windAt } from "../src/world/air";
import { height } from "../src/world/dunes";

const world = { ground: height, wind: windAt };
/** Somebody waits; one glides towards them, low and with a quiet hand, from `far` metres. How far from them does one stand in the end? */
function lands(kind: (typeof CRAFTS)[number], x: number, z: number, helped: boolean, far = 220): number {
  const at = comesTo(x, z, 1)!, spec = SPECS[kind], f = createFlight(spec, { x: at.x - far, z: at.z, y: 0, heading: Math.PI / 2, speed: 40 }), top = height(at.x, at.z); f.y = Math.max(height(f.x, f.z), top) + spec.stand + 26;
  for (let k = 0; k < 40 * 120 && !(f.onSand && f.speed < 1); k++) { const h = { x: 0, y: 0, beat: 0, fold: 0 }; if (helped) help(f, { ...at, top, r: 16 }, h, 1 / 120); alight(f, h, world, 1 / 120); step(f, h, world, 1 / 120); f.events.length = 0; if (f.crashed) return 999; }
  return Math.hypot(f.x - at.x, f.z - at.z);
}
describe("landing beside a friend who waits", () => {
  it("the helping hand brings one down next to them, whatever one flies", () => {
    for (const kind of CRAFTS) { const all = [[900, 300], [-2600, 1800], [3300, -4100], [5200, 2700]].map(([x, z]) => lands(kind, x, z, true)); expect(all.filter((d) => d < 25).length, kind + " " + all.map(Math.round)).toBeGreaterThanOrEqual(3); }
  });
  it("without it one glides past", () => { expect(lands("heron", 900, 300, false)).toBeGreaterThan(40); });
});

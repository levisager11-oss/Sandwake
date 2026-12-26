import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { freeRun, runStep, type Run } from "../src/run/run";
import { dig } from "../src/run/salt";
import { height } from "../src/world/dunes";
import { crustAt, SALT, type Crust } from "../src/world/lands";

const STEP = 1 / 120, none = { x: 0, y: 0, beat: 0, fold: 0 }, beat = { ...none, beat: 1 };
/** A place in the salt round which it is as asked for, `r` metres to all sides. */
function find(what: (c: Crust) => boolean, r: number): [number, number] {
  for (let k = 0; k < 40000; k++) { const x = -84000 + (k % 200) * 90, z = -9000 + Math.floor(k / 200) * 90; let all = true; for (let q = 0; q <= r && all; q += r / 4 || 1) for (let a = 0; a < 8 && all; a++) all = what(crustAt(x + Math.cos(a * 0.785) * q, z + Math.sin(a * 0.785) * q)); if (all) return [x, z]; }
  throw new Error("there is no such place");
}
const FIRM = find((c) => c.water < 0.05 && c.thin < 0.05, 200), THIN = find((c) => c.thin > 0.9, 60), WATER = find((c) => c.water > 0.95, 1400);
/** Hangs a little over a place and lets itself down. */
function down(craft: typeof CRAFTS[number], [x, z]: [number, number]): [Run, Flight] {
  const spec = SPECS[craft], f = createFlight(spec, { x, z, y: SALT + spec.stand + 1.5, heading: 0.4, speed: 9 }), run = freeRun(f, false);
  for (let i = 0; i < 120 * 6 && !(f.onSand && f.rest > 1); i++) runStep(run, f, none, STEP);
  return [run, f];
}

describe("the salt", () => {
  it("thin crust breaks under every aircraft, firm crust and water hold", () => {
    for (const c of CRAFTS) {
      const [run, f] = down(c, THIN); expect(run.salt.bog, c).not.toBeNull(); expect(f.crashed, c).toBe(false); expect(f.events.filter((e) => e.type === "breaks"), c).toHaveLength(1);
      expect(down(c, FIRM)[0].salt.bog, c).toBeNull(); expect(down(c, WATER)[0].salt.bog, c).toBeNull();
    }
  });
  it("whoever has broken in does not get off again before both feet have been dug out", () => {
    const [run, f] = down("heron", THIN), y = f.y, x = f.x;
    for (let i = 0; i < 120 * 5; i++) runStep(run, f, beat, STEP);
    expect(f.y).toBeCloseTo(y, 1); expect(f.x).toBeCloseTo(x, 3); expect(run.salt.bog!.tugs).toBeGreaterThan(4.9); expect(run.salt.bog!.sunk).toBeGreaterThan(0.99);
    dig(run.salt, 1); for (let i = 0; i < 120 * 2; i++) runStep(run, f, beat, STEP); expect(f.y).toBeCloseTo(y, 1);
    dig(run.salt, 0); expect(run.salt.bog).toBeNull();
    // It does not break in once more on the same spot, and it flies away.
    for (let i = 0; i < 120 * 8; i++) runStep(run, f, beat, STEP); expect(run.salt.bog).toBeNull(); expect(f.above).toBeGreaterThan(12); expect(run.salt.bedded).toBe(false);
  });
  it("low over the water one glides farther, and flying low there counts more than over sand", () => {
    const glide = (x: number, z: number): { far: number; times: number } => { const spec = SPECS.heron, f = createFlight(spec, { x, z, y: height(x, z) + spec.stand + 7, heading: 0, speed: 42 }), run = freeRun(f, false); run.world = { ground: () => SALT, wind: (_x, _y, _z, _t, o) => { o.x = o.y = o.z = 0; return o; } }; let i = 0; for (; i < 120 * 60 && f.speed > 24; i++) runStep(run, f, none, STEP); return { far: Math.hypot(f.x - x, f.z - z), times: run.score.best }; };
    const salt = glide(...WATER), sand = glide(0, 0);
    expect(salt.far).toBeGreaterThan(sand.far * 1.25); expect(salt.times).toBeGreaterThan(sand.times);
  });
  it("nothing of it is felt anywhere else", () => { const f = createFlight(SPECS.heron, { x: 0, z: 0, y: height(0, 0) + 20, heading: 0, speed: 40 }), run = freeRun(f, false); for (let i = 0; i < 600; i++) runStep(run, f, none, STEP); expect(run.salt.glass).toBe(0); expect(f.cushion).toBe(1); });
});

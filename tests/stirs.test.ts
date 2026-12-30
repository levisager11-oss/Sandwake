import { describe, expect, it } from "vitest";
import { saltUniforms, WAKES } from "../src/render/salt.glsl";
import { createStirs, type Stirs } from "../src/render/stirs";

const home = { x: 0, z: 0 }, data = saltUniforms.uStirred.value;
/** The rings the water is told of: where, how far they have run, how strong they are. */
const seen = (): { x: number; z: number; r: number; much: number; small: boolean; times: number }[] => Array.from({ length: saltUniforms.uStirring.value[3] }, (_, i) => ({ x: data[i * 4], z: data[i * 4 + 1], r: data[i * 4 + 2], much: Math.abs(data[i * 4 + 3]) % 4, small: data[i * 4 + 3] < 0, times: 1 + Math.floor(-data[i * 4 + 3] / 4) }));
const wait = (s: Stirs, t: number, origin = home): void => { for (let i = 0; i < Math.round(t * 60); i++) s.update(origin, 1 / 60); };

describe("rings on the water of the salt", () => {
  it("there are none before anybody has stirred it", () => { const s = createStirs(); s.update(home, 1 / 60); expect(seen()).toEqual([]); });
  it("a step makes one small ring that runs out no faster than a finger of water lets it, grows weaker and is gone", () => {
    const s = createStirs(); s.tread(5, -3, 0.5); s.update(home, 1 / 60);
    const first = seen(); expect(first.length).toBe(1); expect(first[0].small).toBe(true); expect(first[0]).toMatchObject({ x: 5, z: -3 }); expect(first[0].r).toBeLessThan(0.15);
    wait(s, 1); const then = seen()[0]; expect(then.r - first[0].r).toBeGreaterThan(0.4); expect(then.r - first[0].r).toBeLessThan(0.7); expect(then.much).toBeLessThan(first[0].much);
    wait(s, 3); expect(seen()).toEqual([]);
  });
  it("one that is to come later is not there before", () => { const s = createStirs(); s.tread(0, 0, 0.3, 0.5); wait(s, 0.4); expect(seen()).toEqual([]); wait(s, 0.2); expect(seen().length).toBe(1); });
  it("a larger foot makes a larger one, and it keeps its strength", () => { const s = createStirs(); s.tread(0, 0, 0.8, 0, 3); s.update(home, 1 / 60); const [o] = seen(); expect(o.times).toBe(3); expect(o.much).toBeGreaterThan(0.75); expect(o.much).toBeLessThan(0.8); });
  it("an aircraft's are wide and quick", () => { const s = createStirs(); s.stir(0, 0, 1); wait(s, 1); const [o] = seen(); expect(o.small).toBe(false); expect(o.r).toBeGreaterThan(3); wait(s, 3); expect(seen()).toEqual([]); });
  it("never more than there is room for, and the newest are always there", () => {
    const s = createStirs();
    for (let i = 0; i < 60; i++) { if (i % 3) s.tread(i, 0, 0.4); else s.stir(i, 0, 0.8); wait(s, 0.05); expect(seen().length).toBeLessThanOrEqual(WAKES); expect(seen().some((o) => o.x === i)).toBe(true); }
    expect(WAKES).toBeLessThanOrEqual(12);
  });
  it("all lie inside the circle the water asks before it looks for them, wherever the scene begins", () => {
    const s = createStirs(), origin = { x: 1024, z: -2048 }; for (let i = 0; i < 7; i++) { s.tread(1000 + i * 0.9, -2050 + i, 0.4); wait(s, 0.3, origin); }
    const [x, z, wide] = saltUniforms.uStirring.value; expect(seen().length).toBeGreaterThan(5);
    for (const o of seen()) { expect(Math.hypot(o.x - x, o.z - z) + o.r).toBeLessThan(wide); expect(Math.abs(o.x)).toBeLessThan(40); }
  });
});

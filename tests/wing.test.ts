import { describe, expect, it } from "vitest";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { CRAFTS, SPECS, type Craft } from "../src/flight/spec";
import { count, newScore } from "../src/run/score";
import { carriedBy, newWing, spare, wingStep } from "../src/run/wing";

const still = { ground: () => 0, wind: (_x: number, _y: number, _z: number, _t: number, out: { x: number; y: number; z: number }) => { out.x = out.y = out.z = 0; return out; } };
/** Two in the air, flying north; the second so far behind (m), aside and above. */
const pair = (behind: number, aside: number, up = 0, a: Craft = "heron", b: Craft = "heron"): [Flight, Flight] => [createFlight(SPECS[a], { x: 0, y: 120, z: 0, heading: 0, speed: 40 }), createFlight(SPECS[b], { x: aside, y: 120 + up, z: behind, heading: 0, speed: 40 })];
const place = (a: Craft, b: Craft): number => (SPECS[a].span + SPECS[b].span) / 2 + 1;

describe("formation", () => {
  it("the air carries behind a wingtip, on either side, for any two of them, and nowhere else", () => {
    for (const a of CRAFTS) for (const b of CRAFTS) for (const side of [-1, 1]) { const [o, f] = pair(10, side * place(a, b), 0, a, b); expect(carriedBy(f, o), a + " " + b).toBeGreaterThan(0.9); expect(carriedBy(o, f)).toBe(0); }
    const w = place("heron", "heron"); for (const [behind, aside, up] of [[10, 0, 0], [0, w, 0], [-10, w, 0], [60, w, 0], [10, w + 20, 0], [10, w, 14]]) { const [o, f] = pair(behind, aside, up); expect(carriedBy(f, o), [behind, aside, up].join()).toBeLessThan(0.05); }
    const [o, f] = pair(10, w); f.fold = 1; expect(carriedBy(f, o)).toBe(0); f.fold = 0; f.onSand = true; expect(carriedBy(f, o)).toBe(0);
  });
  it("there the wings tire a third less, and it counts as daring", () => {
    const run = (follows: boolean): number => { const [o, f] = pair(10, place("heron", "heron")), w = newWing(), c = { x: 0, y: 0, beat: 0.9, fold: 0 }; w.carries = follows ? 1 : 0; for (let k = 0; k < 4 * 120; k++) { const was = f.strain; step(f, { ...c }, still, 1 / 120); spare(w, f, was); step(o, { ...c }, still, 1 / 120); } return f.strain; };
    expect(run(true) / run(false)).toBeGreaterThan(0.6); expect(run(true) / run(false)).toBeLessThan(0.72);
    const times = (wing: number): number => { const s = newScore(), [, f] = pair(10, 16); for (let k = 0; k < 600; k++) count(s, f, 999, 999, 0.3, 1 / 60, 1, { wing }); return s.times; }; expect(times(0)).toBe(1); expect(times(1)).toBeGreaterThan(1.8);
  });
  it("one is held there softly: whoever comes in a little too fast stays, and nothing jerks", () => {
    const fly = (held: boolean): number => { const [o, f] = pair(16, place("heron", "heron")), w = newWing(); f.vz -= 2.2; let most = 0; for (let k = 0; k < 9 * 120; k++) { const c = { x: 0, y: 0, beat: 0.35, fold: 0 }; step(o, { ...c }, still, 1 / 120); step(f, { ...c }, still, 1 / 120); const v = f.vz; if (held) wingStep(w, f, [o], 1 / 120); most = Math.max(most, Math.abs(f.vz - v) * 120); } expect(most).toBeLessThan(1.6); return Math.abs(f.z - o.z - 10); };
    expect(fly(true)).toBeLessThan(fly(false)); expect(fly(true)).toBeLessThan(9);
  });
});

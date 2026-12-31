// What one is told the first times one flies the aircraft that can stand still in the air.
import { describe, expect, it } from "vitest";
import { createFlight, type Flight } from "../src/flight/flight";
import { HERON, KESTREL } from "../src/flight/spec";
import { createTells, read, TELLS, type Known } from "../src/hover";

const one = (spec = KESTREL): Flight => createFlight(spec, { x: 0, y: 40, z: 0, heading: 0, speed: 36 }), { hang, down, on } = TELLS.en;
/** Everything that is told in so many seconds, each once. */
const heard = (t: ReturnType<typeof createTells>, f: Flight, seconds: number, points = false, flies = true): string[] => { const out: string[] = []; for (let i = 0; i < seconds * 20; i++) { const s = t.frame(f, flies, points, 0.05); if (s && out.at(-1) !== s) out.push(s); } return out; };
describe("the first times", () => {
  it("one hears how it hangs, then how it comes down, then how it flies on, each once and in its moment", () => {
    const known: Known = { done: 0, told: [0, 0, 0] }, t = createTells(known, () => {}, () => false), f = one();
    expect(heard(t, f, 2.5)).toEqual([]); expect(heard(t, f, 5)).toEqual([hang[1]]); f.hang = 1; expect(heard(t, f, 0.5)).toEqual([]); expect(heard(t, f, 13)).toEqual([down[1], on[1]]); expect(known.done & 1).toBe(1);
    f.hang = 0; heard(t, f, 1); expect(known.done).toBe(5); expect(heard(t, f, 20), "that it has done").toEqual([]); f.hang = 1; expect(heard(t, f, 20), "it is not said twice in one flight").toEqual([]); f.onSand = true; heard(t, f, 1); expect(known.done).toBe(7);
  });
  it("with the mouse it is told by pointing", () => { const t = createTells({ done: 0, told: [0, 0, 0] }, () => {}, () => false), f = one(); expect(heard(t, f, 8, true)).toEqual([hang[0]]); f.hang = 1; expect(heard(t, f, 14, true)).toEqual([down[0], on[0]]); });
  it("nobody is told a thing on more than three flights, nor by an aircraft that cannot do it, nor while somebody else flies", () => {
    const known: Known = { done: 0, told: [0, 0, 0] }, t = createTells(known, () => {}, () => false); let many = 0; for (let k = 0; k < 6; k++) { many += heard(t, one(), 15).length; heard(t, one(), 1, false, false); } expect(many).toBe(3); expect(known.told[0]).toBe(3);
    const u = createTells({ done: 0, told: [0, 0, 0] }, () => {}, () => false); expect(heard(u, one(HERON), 20)).toEqual([]); expect(heard(u, one(), 20, false, false)).toEqual([]);
  });
  it("nonsense in the store does no harm, and what is kept is known again", () => { for (const bad of [null, "", "{", "7", '{"done":1}', '{"done":"x","told":[1,2,3]}', '{"done":1,"told":[1,2]}']) expect(read(bad)).toEqual({ done: 0, told: [0, 0, 0] }); expect(read('{"done":5,"told":[2,0,1]}')).toEqual({ done: 5, told: [2, 0, 1] }); });
  it("is short, in two languages, and written the Swiss way", () => { for (const l of [TELLS.en, TELLS.de]) for (const two of Object.values(l)) for (const s of two) { expect(s.length).toBeLessThan(60); expect(s).not.toMatch(/[ß–—]/); } });
});

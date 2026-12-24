import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { HERON } from "../src/flight/spec";
import { choose, leave, type Chance } from "../src/run/afoot";
import { BURDEN, drop, newHaul, offers, pick } from "../src/run/haul";
import { choices, crateWorth, newJourney, rarePart, take } from "../src/run/journey";
import type { Find } from "../src/world/places";
import { newWalker, RUN, WALK, walk } from "../src/walk/walker";

const flat = { ground: () => 0 }, hatch = { x: 0, y: 1.2, z: 0 };
const crate = (x: number, z: number, kind: Find["kind"] = "cargo"): Find => ({ x, y: 0.2, z, kind, turn: 0, tilt: 0 });

describe("what one finds and carries", () => {
  it("one thing at a time: with something in one's arms there is only the aircraft to take it to", () => {
    const h = newHaul(), out: Chance[] = [], lying = [crate(0, -2), crate(3, -2, "part")];
    offers(h, lying, hatch, out); expect(out.map((q) => q.kind)).toEqual(["take", "take"]);
    pick(h, lying[0]); out.length = 0; offers(h, lying, hatch, out);
    expect(h.arms).toBe("cargo"); expect(out.map((q) => q.kind)).toEqual(["stow"]);
  });
  it("it can be set down for one's hands to be free, and lies within reach to be taken again", () => {
    const f = createFlight(HERON, { x: 0, z: 0, y: 2, heading: 0, speed: 0 }), a = leave(f, { long: 4, wide: 1.5, back: 0 }, flat), h = newHaul();
    pick(h, crate(0, 0)); const q = drop(h, a, flat.ground)!;
    expect(h.arms).toBeNull(); expect(h.down).toEqual([q]); expect(Math.hypot(q.x - a.walker.x, q.z - a.walker.z)).toBeLessThan(1.2);
    a.walker.yaw = Math.atan2(q.x - a.walker.x, -(q.z - a.walker.z)); a.walker.pitch = -1.05;
    const out: Chance[] = []; offers(h, h.down, hatch, out); expect(choose(a, 1.68, out)?.kind).toBe("take");
    pick(h, q); expect(h.down).toEqual([]);
  });
  it("a crate slows one down, and nobody runs with it", () => {
    const go = (burden: number, run: boolean): number => { const w = newWalker(0, 0, 0, flat); for (let i = 0; i < 240; i++) walk(w, { x: 0, y: 1, run, turn: 0, tilt: 0, burden }, flat, [], 1 / 60); return w.pace; };
    expect(go(1, true)).toBeCloseTo(RUN, 0); expect(go(BURDEN.cargo.pace, BURDEN.cargo.runs)).toBeCloseTo(WALK * 0.6, 1);
  });
  it("a crate is worth something, and more far out", () => {
    const j = newJourney(4), near = crateWorth(j); expect(near).toBeGreaterThan(200); expect(near).toBeLessThan(320);
    let far = 0; for (let s = 0; s < 20; s++) far += crateWorth({ ...newJourney(s), legs: 6 }) / 20; expect(far).toBeGreaterThan(450);
  });
  it("a rare part improves something a haven could have offered, and never one thing too often", () => {
    for (let s = 0; s < 40; s++) {
      const j = newJourney(s); let n = 0;
      for (let id = rarePart(j); id; id = rarePart(j)) { take(j, { type: "gain", id }); expect(++n).toBeLessThan(20); }
      expect(n).toBe(13); expect(new Set(j.gains).size).toBe(8); expect(choices(j).every((c) => c.type === "repair")).toBe(true);
    }
  });
});

import { describe, expect, it } from "vitest";
import { load } from "../src/ui/settings";
import { newFind, nearness, PIECES, sinks, stepFind } from "../src/inside/tiles";

const DT = 1 / 60, run = (f: ReturnType<typeof newFind>, seconds: number, holds: boolean, leaves = false): (string | null)[] => { const out: (string | null)[] = []; for (let t = 0; t < seconds; t += DT) { const w = stepFind(f, holds, leaves, DT); if (w) out.push(w); } return out; };
describe("the tile in the hidden room", () => {
  it("is taken by holding on to it, comes up to the eyes, and is one's own then", () => {
    const f = newFind(false); expect(run(f, 0.5, true)).toEqual([]); expect(f.held).toBeGreaterThan(0.4); expect(run(f, 0.6, false)).toEqual([]); expect(f.held).toBe(0); // (let go of too early)
    expect(run(f, 1.1, true)).toEqual(["takes"]); let last = 0; for (let t = 0; t < 1.3; t += DT) { stepFind(f, false, false, DT); expect(nearness(f)).toBeGreaterThanOrEqual(last); last = nearness(f); } expect(last).toBeGreaterThan(0.95);
    expect(run(f, 8, false)).toEqual(["has"]); expect(f.state).toBe("gone"); expect(run(f, 3, true)).toEqual([]); expect(nearness(f)).toBe(0);
  });
  it("goes sooner when one wants to walk on, but not before one has seen it", () => { const f = newFind(false); run(f, 1, true); run(f, 1.45, false, true); expect(f.state).toBe("near"); run(f, 1.3, false, true); expect(f.state).toBe("goes"); expect(sinks(f)).toBeGreaterThanOrEqual(0); expect(run(f, 1, false)).toEqual(["has"]); });
  it("is not there any more for whoever has it", () => { const f = newFind(true); expect(run(f, 3, true)).toEqual([]); expect(f.state).toBe("gone"); });
  it("every kind of haven has a piece of its own", () => { expect(Object.values(PIECES).sort()).toEqual([0, 1, 2, 3, 4, 5]); });
  it("what is kept is read back, and nonsense is not", () => { expect(load('{"tiles":[4,4,2,9,"x",-1]}').tiles).toEqual([4, 2]); expect(load("{}").tiles).toEqual([]); expect(load('{"tiles":7}').tiles).toEqual([]); });
});

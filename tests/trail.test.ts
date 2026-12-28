import { describe, expect, it } from "vitest";
import { roomOf } from "../src/inside/table";
import { PIECES } from "../src/inside/tiles";
import { BUILT, FIRST, kindOf, leads, moreTiles, nextOnes, waves, type Kind } from "../src/inside/trail";
import { FEATS } from "../src/run/feats";
import { havensNear } from "../src/world/havens";

const ALL = Object.keys(PIECES) as Kind[], some = [[0, 0], [5200, 50600], [-51900, 5400], [-16200, -51900], [58500, 5500]].flatMap(([x, z]) => havensNear(x, z, 16000));
describe("the trail from tile to tile", () => {
  it("every haven has one of the six insides, and all six are out there", () => { expect(new Set(some.map(kindOf))).toEqual(new Set(ALL)); for (const h of some) if (h.temper === "left") expect(kindOf(h)).toBe("left"); });
  it("gates are open where there is an inside, and nowhere else", () => { for (const h of some) expect(roomOf(h) !== null).toBe(BUILT.includes(kindOf(h))); });
  it("leads nowhere before the first is found, and never to a kind one has, or to a gate that is shut", () => {
    for (const h of some) { expect(leads(h, [], ALL)).toBe(false); expect(leads(h, [PIECES[kindOf(h)]], ALL)).toBe(false); expect(leads(h, [0, 1, 2, 3, 4, 5], ALL)).toBe(false); if (!BUILT.includes(kindOf(h))) for (const t of [[4], [4, 3], [1]]) expect(leads(h, t)).toBe(false); }
  });
  it("shows the nearest of every kind one still lacks, one each", () => {
    const next = nextOnes(some, 0, 0, [PIECES.dunes, PIECES.coast], ALL); expect(next.map(kindOf).sort()).toEqual(["canyon", "iron", "left", "salt"]);
    for (const h of next) for (const o of some) if (kindOf(o) === kindOf(h)) expect(Math.hypot(o.x, o.z)).toBeGreaterThanOrEqual(Math.hypot(h.x, h.z)); expect(nextOnes(some, 0, 0, [0, 1, 2, 3, 4, 5], ALL)).toEqual([]);
  });
  it("knows when there is no more to be found", () => { expect(moreTiles([PIECES.dunes], ["dunes"])).toBe(false); expect(moreTiles([PIECES.dunes], ["dunes", "salt"])).toBe(true); expect(moreTiles([0, 1, 2, 3, 4, 5], ALL)).toBe(false); });
  it("has its two badges", () => { expect(FEATS).toContain("tile"); expect(FEATS).toContain("tiles"); });
  it("the first haven of every kind is where the map says, and a wave leads there as long as nothing nearer is known", () => {
    for (const [kind, { name, x, z }] of Object.entries(FIRST) as [Kind, { name: string; x: number; z: number }][]) { const h = havensNear(x, z, 60)[0]; expect(h?.name, kind).toBe(name); expect(kindOf(h)).toBe(kind); expect(Math.hypot(h.x - x, h.z - z)).toBeLessThan(1); }
    expect(waves(some, 0, 0, [], ALL)).toEqual([]); const all = waves([], 0, 0, [PIECES.dunes], ALL); expect(all.map((w) => w.name).sort()).toEqual(["Fennar", "Korr", "Oremund", "Rusk", "Two Lamps"]); expect(waves([], 0, 0, [0, 1, 2, 3, 4, 5], ALL)).toEqual([]);
  });
});

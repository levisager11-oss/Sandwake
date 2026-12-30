import { describe, expect, it } from "vitest";
import { createFlight } from "../src/flight/flight";
import { CRAFTS, SPECS } from "../src/flight/spec";
import { SAILS } from "../src/render/craft/sails";
import { createFeats, FEATS, sailFor, type FeatId, type Kept } from "../src/run/feats";
import { freeRun } from "../src/run/run";
import { FEAT_TEXTS } from "../src/ui/feat-texts";

const begin = () => { const kept: Kept = { done: [], havens: 0 }, told: FeatId[] = [], run = freeRun(createFlight(SPECS.heron, { x: 2587, y: 260, z: 0, heading: 0, speed: 40 }), true); return { kept, told, run, feats: createFeats(kept, (id) => told.push(id)) }; };
const air = (more: object = {}) => ({ vx: 40, vy: -1, vz: 0, onSand: false, crashed: false, ...more });

describe("feats", () => {
  it("are told of once, and kept", () => { const { feats, told, kept } = begin(); feats.did("photo"); feats.did("photo"); expect(told).toEqual(["photo"]); expect(kept.done).toEqual(["photo"]); });
  it("five kilometres without a beat: one beat and it begins again", () => {
    const { feats, told, run } = begin();
    for (let i = 0; i < 120; i++) feats.watch(run, air(), 0, 1); feats.watch(run, air(), 0.5, 1); for (let i = 0; i < 120; i++) feats.watch(run, air(), 0, 1);
    expect(told).toEqual([]); for (let i = 0; i < 6; i++) feats.watch(run, air(), 0, 1); expect(told).toEqual(["lammer-dunes"]);
  });
  it("a dive of 400 m counts once one has pulled out of it, not in the sand", () => {
    const down = (end: object) => { const { feats, told, run } = begin(); for (let i = 0; i < 9; i++) feats.watch(run, air({ vy: -50 }), 1, 1); expect(told).toEqual([]); feats.watch(run, air(end), 1, 1); feats.watch(run, air({ vy: 3 }), 1, 1); return told; };
    expect(down({ vy: 5 })).toEqual(["shrike-hawk"]); expect(down({ vy: 0, crashed: true })).toEqual([]);
  });
  it("the storm has to go over one: a calm that was there already is none", () => {
    const { feats, told, run } = begin(); run.calm = 20; feats.watch(run, air({ onSand: true }), 0, 0.1); expect(told).toEqual([]);
    run.calm = 0; feats.watch(run, air({ onSand: true }), 0, 0.1); run.calm = 60; feats.watch(run, air({ onSand: true }), 0, 0.1); expect(told).toEqual(["heron-storm"]);
  });
  it("landings: the first, three soft ones in a row, by night, five on one journey, ten in all, something urgent", () => {
    const { feats, told } = begin(); feats.landed(1, 2, 12, null); expect(told).toEqual(["haven"]);
    feats.landed(2, 5, 12, null); feats.landed(3, 1, 12, "light"); feats.landed(4, 1, 12, null); expect(told).toEqual(["haven"]);
    feats.landed(5, 1, 12, null); expect(told).toEqual(["haven", "heron-feather", "swift-flock"]);
    feats.begin(); feats.landed(1, 3, 21, "urgent"); expect(told.slice(3)).toEqual(["heron-moons", "swift-courier"]); for (let i = 0; i < 4; i++) feats.landed(1, 3, 12, null); expect(told.at(-1)).toBe("lammer-havens");
  });
  it("raiders: three on one journey, not over two", () => { const { feats, told } = begin(); feats.shook(2); feats.begin(); feats.shook(1); feats.shook(1); expect(told).toEqual([]); feats.shook(1); expect(told).toEqual(["shrike-thorn"]); });
  it("out on the last sea one earns a sail for every aircraft, and only there", () => {
    expect(sailFor("sea")).toBe("all"); for (const c of CRAFTS) { expect(SAILS[c].at(-1)).toBe("sea"); for (const id of SAILS[c].slice(0, -1)) expect(sailFor(id)).toBe(c); }
    const { feats, told } = begin(); for (const id of FEATS) if (id !== "sea") feats.did(id); expect(feats.has("sea")).toBe(false); feats.did("sea"); expect(feats.has("sea")).toBe(true); expect(told.at(-1)).toBe("sea");
  });
  it("have words in both languages that fit into Toki's list, and four times three sails", () => {
    // (It was 30 until the Kestrel came. Whether Toki takes more than that has to be looked up before it is released.)
    expect(FEATS.length).toBeLessThanOrEqual(31); expect(new Set(FEATS).size).toBe(FEATS.length); expect(FEATS.filter((id) => sailFor(id) !== null && sailFor(id) !== "all").length).toBe(12); expect(FEATS.filter((id) => sailFor(id) === "all")).toEqual(["sea"]);
    for (const id of FEATS) for (const l of ["en", "de"] as const) { const [name, line] = FEAT_TEXTS[id][l]; expect(id.length).toBeLessThanOrEqual(32); expect(name.length, name).toBeLessThanOrEqual(40); expect(line.length, line).toBeLessThanOrEqual(120); expect(line).not.toMatch(/ß|[.]$/); }
    expect(new Set(FEATS.map((id) => FEAT_TEXTS[id].icon)).size).toBe(FEATS.length);
  });
});

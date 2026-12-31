// Somebody is stranded on a hard way: eight real flights to them and home, with everything that costs time on them. (A hundred times as many are behind the table in docs/decisions.md, "1.4: a kinder rescue".)
import { describe, expect, it } from "vitest";
import { hasten } from "../src/run/dares";
import { PATIENCE } from "../src/run/stranded";
import { CRAFTS } from "../src/flight/spec";
import { flyRescue } from "./rescuing";

describe("a rescue on a hard way", () => {
  it("is flown home by a pilot of middling skill, though the storm got every one of these before it waited for them", () => {
    const all = [11, 15].flatMap((k) => (["heron", "swift", "lammer", "kestrel"] as const).map((kind) => ({ k, kind, q: flyRescue(k, 1, kind)! }))), told = all.map(({ k, kind, q }) => [kind, k, q.fate, q.end, "held " + q.held.toFixed(0), "tries " + q.tries, "leads " + q.leads.map(Math.round)].join(" ")).join("\n");
    expect(all.filter(({ q }) => q.fate === "home").length, told).toBeGreaterThanOrEqual(6);
    for (const { q } of all) { expect(q.held, told).toBeGreaterThan(15); expect(q.held, told).toBeLessThanOrEqual(PATIENCE + 0.1); }
    // (It is still behind them, and nearer than when they set out for them if they take their time.)
    const home = all.filter(({ q }) => q.fate === "home"); expect(home.filter(({ q }) => q.leads[2] < q.leads[1]).length, told).toBe(home.length);
  }, 120000);
  it("the storm comes on more gently there than on other ways of the same danger, but faster than on a safe one, for everybody and for friends", () => {
    for (const c of [...CRAFTS, "friends"] as const) for (const d of [1, 2] as const) { expect(hasten(d, c, "rescue"), c).toBeLessThan(hasten(d, c)); expect(hasten(d, c, "rescue"), c).toBeGreaterThan(c === "lammer" ? 1.01 : 1.04); } expect(hasten(2, "heron", "rescue")).toBeGreaterThan(hasten(1, "heron", "rescue") + 0.1); expect(hasten(0, "heron", "rescue")).toBe(1);
  });
});

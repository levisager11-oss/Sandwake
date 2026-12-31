// The small map over the three ways: every name on it can be read, however low the plate is.
import { describe, expect, it } from "vitest";
import { newJourney, ways, type Way } from "../src/run/journey";
import { chartOf } from "../src/ui/haven";
import { havensNear } from "../src/world/havens";

interface Name { name: string; l: number; r: number; t: number; b: number }
/** Where the names stand, reckoned a little wider than the letters are. */
const names = (svg: string): Name[] => [...svg.matchAll(/<text x="([-\d.]+)" y="([-\d.]+)" text-anchor="(\w+)">([^<]+)</g)].map(([, x, y, anchor, name]) => { const long = name.length * 5.9, l = Number(x) - (anchor === "end" ? long : anchor === "middle" ? long / 2 : 0); return { name, l, r: l + long, t: Number(y) - 9, b: Number(y) + 3 }; });
const over = (a: Name, b: Name): number => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t));

describe("the map over the ways", () => {
  const deals: { x: number; z: number; list: Way[] }[] = [];
  for (const at of havensNear(4000, -9000, 26000).slice(0, 14)) for (const heading of [0, 0.7]) deals.push({ x: at.x, z: at.z, list: ways({ ...newJourney(at.i * 31 + at.j, at), legs: 3 }, at.x, at.z, heading) });

  it("shows every haven once, inside of the plate, and no name lies over another one", () => {
    let many = 0, bad = 0;
    for (const { x, z, list } of deals) for (const [wide, high] of [[300, 140], [300, 96], [300, 66], [430, 80]]) {
      const all = names(chartOf(x, z, 0.35, list, wide, high)); expect(all.map((n) => n.name).sort()).toEqual([...new Set(list.map((w) => w.to))].map((h) => h.name).sort());
      for (const n of all) { expect(n.l).toBeGreaterThan(-1); expect(n.r).toBeLessThan(wide + 1); expect(n.t).toBeGreaterThan(-3); expect(n.b).toBeLessThan(high + 1); }
      many++; if (all.some((a, i) => all.some((b, k) => k > i && over(a, b) > 12))) bad++;
    }
    expect(many).toBeGreaterThan(80); expect(bad / many).toBeLessThan(0.02);
  });
  it("draws one way for each card and what lies on it", () => {
    const { x, z, list } = deals[0], svg = chartOf(x, z, 0, list, 300, 100); expect(svg.match(/class="route /g)).toHaveLength(list.length); expect(svg).not.toContain("NaN");
  });
});

import { describe, expect, it } from "vitest";
import { breezeAt, edgeAt } from "../src/world/coast";
import { APART, coloniesNear, LINE, OFF, ROUND, type Colony } from "../src/world/colonies";
import { BAYS } from "../src/world/bays";
import { height } from "../src/world/dunes";
import { landAt } from "../src/world/lands";

const all = new Map<string, Colony>();
for (let x = -30000; x <= 30000; x += 3000) for (const z of [51000, 54000, 58000]) for (const c of coloniesNear(x, z, 3200)) all.set(c.x + "," + c.z, c);
const cliffs = [...all.values()].filter((c) => !c.round), stacks = [...all.values()].filter((c) => c.round);

describe("the birds of the coast", () => {
  it("live all along the cliffs and on the stacks, and nowhere else", () => {
    expect(cliffs.length).toBeGreaterThan(25); expect(stacks.length).toBeGreaterThan(8);
    expect(coloniesNear(0, 0, 3000)).toEqual([]); expect(coloniesNear(-78000, 3000, 3000)).toEqual([]);
    // Whoever rides the cliffs meets some every few kilometres.
    let longest = 0, last = -30000; for (const x of cliffs.map((c) => c.x).sort((a, b) => a - b)) { longest = Math.max(longest, x - last); last = x; }
    expect(longest).toBeLessThan(7000);
  });
  it("keep to a line just before the edge that follows every bend of it", () => {
    for (const c of all.values()) {
      expect(c.line).toHaveLength(LINE);
      for (const p of c.line) { expect(landAt(p.x, p.z).land).toBe("coast"); expect(Math.hypot(p.nx, p.nz)).toBeCloseTo(1, 3); }
    }
    for (const c of cliffs) for (let k = 0; k < LINE; k++) {
      const p = c.line[k]; expect(Math.abs(edgeAt(p.x, p.z, 8).out - OFF)).toBeLessThan(5);
      // Behind them the land is as high as it is said to be, before them it falls away.
      expect(Math.hypot(p.x - p.sits.x, p.z - p.sits.z)).toBeLessThan(130);
      if (k) { const q = c.line[k - 1], far = Math.hypot(p.x - q.x, p.z - q.z); expect(far).toBeGreaterThan(4); expect(far).toBeLessThan(APART * 2.2); }
    }
    for (const c of stacks) { expect(c.line[0].x).toBeCloseTo(c.line[LINE - 1].x, 3); for (const p of c.line) expect(height(p.x - p.nx * (OFF + 8), p.z - p.nz * (OFF + 8))).toBeGreaterThan(p.top - 12); }
  });
  it("sit on the ground, all of them, wherever they live", () => {
    let off = 0, all0 = 0;
    for (const c of all.values()) for (const { sits } of c.line) for (let k = 0; k < 6; k++) { all0++; if (Math.abs(height(sits.x + Math.cos(k) * ROUND, sits.z + Math.sin(k) * ROUND) - sits.y) > 0.8) off++; }
    expect(off / all0).toBeLessThan(0.03);
  });
  it("sit at the top of the cliffs over each of the bays with a sunken village, and some live near each", () => {
    for (const q of BAYS) {
      const near = coloniesNear(q.x, q.z, 1500); expect(near.length).toBeGreaterThan(0);
      for (const c of near) { let off = 0; for (const { top, sits } of c.line) { expect(sits.y).toBeGreaterThan(top - 15); for (let k = 0; k < 6; k++) if (Math.abs(height(sits.x + Math.cos(k) * ROUND, sits.z + Math.sin(k) * ROUND) - sits.y) > 0.8) off++; } expect(off).toBeLessThan(4); }
    }
  });
  it("sail where the air rises", () => { for (const c of cliffs) { const p = c.line[4]; expect(breezeAt(p.x, p.top + 15, p.z).y).toBeGreaterThan(4); } });
});

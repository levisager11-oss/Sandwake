import { describe, expect, it } from "vitest";
import { RINGS } from "../src/render/clipmap";
import groundText from "../src/render/ground.ts?raw";
import { SHORT } from "../src/render/onto";
import sandText from "../src/render/sand.ts?raw";
import { bayBy } from "../src/world/bays";
import { fallNear } from "../src/world/falls-site";
import { rand2 } from "../src/world/noise";
import { beside, edgesBeside, movedOf, netAt, pass, rimFrom, rowsOf, type OnRim, type Walled } from "./drawnnet";

const TEXTS = { "ground.ts": groundText, "sand.ts": sandText }, moved = movedOf(sandText), SIDES = [80, 88, 104, 120];

/** Stretches of real rim, up to a kilometre each, away from falls and bays. */
function rims(land: Walled, kind: 0 | 1, many: number): OnRim[][] {
  const found: OnRim[][] = [];
  for (let k = 0; k < 4000 && found.length < many; k++) {
    const x = (rand2(k, 1, 77) - 0.5) * (land === "canyon" ? 40000 : 60000), z = land === "canyon" ? -58000 - 40000 * rand2(k, 2, 77) : 50000 + 9000 * rand2(k, 2, 77), way = rimFrom(land, x, z, 100, kind);
    if (way.length > (kind ? 30 : 60) && !way.some(([x, z]) => { const b = bayBy(x); return land === "canyon" ? fallNear(x, z, 700) : Math.hypot(b.x - x, b.z - z) < 1700; })) found.push(way);
  }
  return found;
}
/** Which share of all cuts through a wall has each of its edges (rim, foot of the upper wall, edge of the shelf, foot) more than `limit` metres beside its place: seen from places so far from it, where the cells are so wide.
 * `slid`: how far the points there may have slid to the next ring. */
function out(land: Walled, kind: 0 | 1, far: number[], cells: number[], slid: number, side = 80, limit = 6): number[] {
  const bad = [0, 0, 0, 0]; let cuts = 0;
  rims(land, kind, 8).forEach((way, n) => {
    for (const d of far) {
      const [mx, mz] = way[way.length >> 1], ex = mx + Math.cos(n * 1.7 + d) * d, ez = mz + Math.sin(n * 1.7 + d) * d, net = netAt(land, ex, ez, side, moved);
      for (let k = 0; k < way.length; k += 3) {
        const [x, z] = way[k], cell = 2 ** net.ring(x, z), off = Math.max(Math.abs(x - ex), Math.abs(z - ez)) / cell; if (!cells.includes(cell) || (off - side * 0.33) / (side * 0.17 - 3) > slid) continue;
        cuts++; edgesBeside(land, net.height, way[k], cell, kind).forEach((v, e) => { if (!(Math.abs(v) < limit)) bad[e]++; });
      }
    }
  });
  expect(cuts, "cuts looked at").toBeGreaterThan(100);
  return bad.map((n) => n / cuts);
}

describe("the edges of walls in the net", () => {
  it("have no square beside them that is wider than the others: its middle would know of no edge", () => {
    for (let k = 0; k < 100; k++) for (const side of SIDES) {
      const eye = (rand2(k, 1, 5) - 0.5) * 200000;
      for (let ring = 1; ring < RINGS; ring++) {
        const { first, cells } = rowsOf(eye, ring, side, moved);
        for (let i = 0; i < side; i++) {
          const wide = cells[i + 1] - cells[i]; expect(wide).toBeGreaterThanOrEqual(0);
          // (Only at the very border of a ring, where all points have slid to the next one, and there it is one of its squares.)
          if (wide > 1) { expect(wide).toBe(2); expect(cells[i] & 1).toBe(0); const near = Math.min(Math.abs(cells[i] - eye / 2 ** ring), Math.abs(cells[i + 1] - eye / 2 ** ring)); expect(near).toBeGreaterThanOrEqual(side / 2 - 3 - 1e-6); }
        }
        expect(Math.abs(cells[0] - first) + Math.abs(cells[side] - first - side)).toBe(0);
        // The hole is where the next finer ring lies.
        const fine = rowsOf(eye, ring - 1, side, moved).first; expect(Math.abs(cells[side / 4] * 2 - fine) + Math.abs(cells[side * 3 / 4] * 2 - fine - side)).toBe(0);
      }
    }
  });

  it("have the points on them that have moved there, whatever the size of the cells", () => {
    for (const [land, kind] of [["canyon", 0], ["canyon", 1], ["coast", 0]] as const) for (const cell of [2, 8, 32]) {
      let worst = 0, many = 0; const P = cell / 2;
      for (const way of rims(land, kind, 3)) for (const [x, z, ox, oz] of way) for (let d = -40; d < 130; d += Math.max(3, P)) for (const half of [0, 1]) {
        const i = 2 * Math.floor((x + ox * d) / cell) + half, j = 2 * Math.floor((z + oz * d) / cell) + half, v = pass(land, P, i, j); if (Number.isNaN(v.line)) continue;
        many++; worst = Math.max(worst, Math.abs(beside(land, v)));
        // (And the level before a wall stays where it is as long as the cells are small: from farther away its points would bend the banks of a river.)
        if (cell < 8) expect(Math.hypot(v.x - i * P, v.z - j * P)).toBeLessThan(cell * (SHORT + 0.02));
      }
      expect(many).toBeGreaterThan(100); expect(worst, `${land} ${kind}, cells of ${cell} m`).toBeLessThan(0.02 + cell * 0.034);
    }
  });

  it("are lines and not rows of teeth where one ring ends and the next begins", () => {
    // Where there were some: the far side of a gorge to the left of (592, -90320), five hundred metres and more away.
    const way = rimFrom("canyon", -60, -90000, 60), net = netAt("canyon", 592, -90320, 80, moved); expect(way.length).toBeGreaterThan(40);
    for (const at of way) for (const v of edgesBeside("canyon", net.height, at, 2 ** net.ring(at[0], at[1]))) expect(Math.abs(v), `at ${at[0].toFixed(0)}, ${at[1].toFixed(0)}`).toBeLessThan(6);
  });

  it("are where they are in reality as long as the cells are small", () => {
    for (const [land, kind] of [["canyon", 0], ["canyon", 1], ["coast", 0]] as const) for (const side of [80, 104]) {
      const [rim, upper, shelf, foot] = out(land, kind, [150, 420], [1, 2, 4, 8, 16], 1, side), what = `${land} ${kind}, net ${side}`;
      expect(rim, `rim, ${what}`).toBeLessThan(0.002); expect(upper, `foot of the upper wall, ${what}`).toBeLessThan(0.005); expect(shelf, `edge of the shelf, ${what}`).toBeLessThan(0.005);
      if (land === "canyon") expect(foot, `foot, ${what}`).toBeLessThan(0.01); // (that of the coast lies in the surf, with rubble before it)
    }
  });

  it("are whole kilometres away as well: no notches in the rim, and the shelf is there as long as there is room for it", () => {
    const wide = out("canyon", 0, [900, 1500, 2000], [32, 64], 0), narrow = out("canyon", 1, [700, 900], [32], 0), coast = out("coast", 0, [700, 900], [32], 0);
    for (const [name, [rim, upper, shelf]] of Object.entries({ wide, narrow, coast })) { expect(rim, `rim, ${name}`).toBeLessThan(0.025); expect(upper, `foot of the upper wall, ${name}`).toBeLessThan(0.03); expect(shelf, `edge of the shelf, ${name}`).toBeLessThan(0.045); }
  });

  it("have a whole rim where the points slide from one ring to the next as well, with every net", () => {
    // (The points for the rim in one ring may be those for the foot of the upper wall in the next. First those have to come that keep their height, or nicks hang along the rim meanwhile: here, 700 m away.)
    const way = rimFrom("canyon", -60, -90000, 60);
    for (const side of SIDES) { const net = netAt("canyon", 592, -90320, side, moved), off = way.map((at) => Math.abs(edgesBeside("canyon", net.height, at, 2 ** net.ring(at[0], at[1]))[0])); expect(off.filter((v) => !(v < 2)).length / off.length, `net ${side}`).toBeLessThan(0.05); }
    // (And points that lie far apart have to ask for the rim from farther off.)
    expect(out("canyon", 1, [700, 1900], [64], 0.5, 80)[0], "rim, narrow, cells of 64 m").toBeLessThan(0.07);
  });

  it("leave no gap in the net, nor does a ring where the next one begins", () => {
    for (const [land, mx, mz] of [["canyon", 4000, -80000], ["coast", 2000, 52500]] as const) for (let k = 0; k < 12; k++) {
      const ex = mx + (rand2(k, 5, 7) - 0.5) * 24000, ez = mz + (rand2(k, 6, 7) - 0.5) * (land === "canyon" ? 24000 : 3000), net = netAt(land, ex, ez, SIDES[k & 3], moved);
      for (let n = 0; n < 250; n++) { const far = 4 + 3000 * rand2(n, k, 9) ** 2, a = 7 * rand2(n, k, 10), x = ex + Math.cos(a) * far, z = ez + Math.sin(a) * far; expect(net.height(x, z), `${land}, ${x.toFixed(0)}, ${z.toFixed(0)} seen from ${ex.toFixed(0)}, ${ez.toFixed(0)}`).toBeGreaterThan(-50); }
    }
  });

  it("are looked at here as the graphics card draws them", () => {
    // (Last time: the dunes under the border of the canyon and of the coast have taken over the rule for walls. Where such a land is alone, and only that is done here once more, nothing has changed.)
    // tests/drawnnet.ts does once more what these pieces of the shaders do. Whoever changes one of them changes it there as well, and then writes the new number here.
    const sum = (name: keyof typeof TEXTS, from: string, to: string): number => { const all = TEXTS[name], a = all.indexOf(from), b = all.indexOf(to, a); expect(a, name).toBeGreaterThan(0); expect(b, name).toBeGreaterThan(a); let n = 7; for (const c of all.slice(a, b).replace(/\/\/.*$/gm, "").replace(/\s+/g, "")) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0; return n; };
    expect([sum("ground.ts", "for (int k = 0; k < last; k++)", "// Between points that lie"), sum("sand.ts", "int moved(int i", "#if defined(LAND) && defined(ALONE)")]).toEqual([459925024, 1501745574]);
  });
});

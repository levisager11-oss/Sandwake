// The Shrike's wings: blued steel and dark horn, thorns at the ends of the ribs, and rams a size too large.
// Below each wing's root a rail, and on it a dart.
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { DART } from "../joints";
import type { Ram } from "../model";
import { bar } from "../parts";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing } from "./hull";
import { THORN, WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.44, -1.0, -0.16], to: [0.72, -0.2, 0.0], r: 0.085, barrel: 1.0, rod: 1.0 },
  { from: [0.34, 0.72, 0.08], to: [0.7, 0.26, 0.02], r: 0.06, barrel: 0.3, rod: 0 },
  { from: [0.56, -0.66, 0.78], to: [0.38, -0.16, 0.1], r: 0.05, barrel: 0.69, rod: 0.7 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 1.08, bearing: 0.46, pulley: 0.23,
  made: { arm: "bronze", rods: ["bronze", "steel"], ribs: "horn", rings: "steel" },
  palm: [[-0.02, -0.11], [0.16, -0.16], [0.32, -0.19], [0.42, -0.16], [0.44, -0.07], [0.4, 0.05], [0.33, 0.13], [0.24, 0.23], [0.12, 0.29], [0.03, 0.25], [-0.04, 0.1]],
  sides: 7, rings: (r) => r > 1 ? [0.4, 0.72] : [0.5], thorn: (r) => THORN[r],
};

/** Middle of the right dart, on its rail. */
export const DARTS = [[1.16, -0.6, -0.1], [-1.16, -0.6, -0.1]] as const;

export function buildWings(s: Solid, left: number, j: number, cells: Cells): void {
  s.mirror = left === 1; s.bone = 0; s.cell = cells.bronze;
  bar(s, [0.34, 0.72, 0.08], [0.3, 0.48, -0.24], 0.06, 0.08, [1, 0, 0]);
  bar(s, [0.34, 0.72, 0.08], [0.3, 0.48, 0.4], 0.06, 0.08, [1, 0, 0]);
  bar(s, [0.34, 0.72, 0.08], [0, 0.7, 0.08], 0.06, 0.06);
  // The rail stands on two struts off the flank.
  const [x, y, z] = DARTS[0];
  s.cell = cells.steel;
  bar(s, [x, y + 0.1, z - 0.62], [x, y + 0.1, z + 0.6], 0.06, 0.07);
  s.cell = cells.bronze;
  for (const at of [-0.32, 0.34]) { bar(s, [x, y + 0.11, z + at], [0.62, -0.34, z + at * 0.8], 0.05, 0.05, [0, 0, 1]); bar(s, [x, y + 0.11, z + at], [0.6, -0.62, z + at * 0.8], 0.04, 0.04, [0, 0, 1]); }
  s.cell = cells.leather;
  for (const at of [-0.4, 0.38]) bar(s, [x, y + 0.14, z + at], [x, y - 0.07, z + at], 0.05, 0.13, [1, 0, 0]);
  buildWing(s, left, j, cells, BONES);
}

/** A dart as long as a man: a shaft bound in wire, four barbs, and a head of coils that sparks. In its joint's own space, pointing forwards. */
export function buildDarts(s: Solid, cells: Cells): void {
  const g = frame(), o = frame();
  s.shade = 1; s.bend = null;
  for (let i = 0; i < 2; i++) {
    s.bone = DART + i; s.mirror = false;
    // x runs forwards.
    aim(g, 0, 0, 0.82, 0, 0, -0.82, 0, 1, 0);
    s.cell = cells.horn;
    s.place(g).turned([{ x: 0.06, r: 0.03 }, { x: 0.2, r: 0.042 }, { x: 0.95, r: 0.042 }, { x: 1.06, r: 0.034 }], 8);
    s.cell = cells.canvas;
    for (const x of [0.32, 0.62, 0.9]) s.place(g).turned([{ x: x - 0.045, r: 0.046 }, { x: x - 0.03, r: 0.054 }, { x: x + 0.03, r: 0.054 }, { x: x + 0.045, r: 0.046 }], 8, false);
    // The head: two copper coils round a core that glows, and before them the point.
    s.cell = cells.enamel; s.glow = 1;
    s.place(g).turned([{ x: 1.07, r: 0.038 }, { x: 1.27, r: 0.038 }], 8, false);
    s.cell = cells.rod; s.glow = 0.45;
    for (const x of [1.1, 1.17, 1.24]) s.place(g).turned([{ x: x - 0.02, r: 0.05 }, { x: x - 0.008, r: 0.066 }, { x: x + 0.008, r: 0.066 }, { x: x + 0.02, r: 0.05 }], 9, false);
    s.cell = cells.steel; s.glow = (_x, _y, z) => Math.max(0, 0.5 - 2.6 * (-0.45 - z));
    s.place(g).turned([{ x: 1.28, r: 0.03 }, { x: 1.31, r: 0.068 }, { x: 1.36, r: 0.06 }, { x: 1.64, r: 0.004 }], 8);
    // Barbs that look back, and at the end pale fins: by them one sees from behind how many are left.
    s.glow = 0;
    for (let k = 0; k < 4; k++) {
      const a = (k + 0.5) / 4 * Math.PI * 2, c = Math.cos(a), d = Math.sin(a);
      bar(s, [c * 0.05, d * 0.05, -0.52], [c * 0.13, d * 0.13, -0.34], 0.018, 0.03, [-d, c, 0]);
      s.cell = cells.canvas;
      aim(o, 0, 0, 0.8, 0, 0, 0, c, d, 0);
      // (A plate lies across its frame's y axis: turned up on its edge.)
      const p = frame(); place(p, 0, 0, 0.8);
      p[0] = 0; p[1] = 0; p[2] = -1; p[3] = -d; p[4] = c; p[5] = 0; p[6] = c; p[7] = d; p[8] = 0;
      s.place(p).plate([[0.0, 0.03], [0.34, 0.03], [0.2, 0.17], [-0.06, 0.2]], 0.012, 0.004);
      s.cell = cells.steel;
    }
  }
  s.bone = 0;
}

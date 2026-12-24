// The Lammer's wings: timber in iron bands, and rams as thick as a leg.
import type { Cells } from "../cells";
import type { Ram } from "../model";
import { bar } from "../parts";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing } from "./hull";
import { PANELS, WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.66, -1.72, -0.2], to: [1.35, -0.33, 0.0], r: 0.125, barrel: 1.66, rod: 1.66 },
  { from: [0.62, 1.02, 0.18], to: [1.3, 0.4, 0.03], r: 0.09, barrel: 0.6, rod: 0 },
  { from: [0.84, -1.15, 1.5], to: [0.7, -0.27, 0.16], r: 0.075, barrel: 1.19, rod: 1.2 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 1.62, bearing: 0.74, pulley: 0.34,
  made: { arm: "horn", rods: ["horn", "horn"], ribs: "horn", rings: "steel" },
  palm: [[-0.06, -0.2], [0.2, -0.3], [0.62, -0.5], [0.82, -0.44], [0.86, -0.2], [0.76, 0.06], [0.62, 0.24], [0.44, 0.4], [0.2, 0.54], [0.02, 0.5], [-0.08, 0.2]],
  sides: 7, rings: (r) => r < PANELS ? [0.45] : [0.2, 0.44],
};

export function buildWings(s: Solid, left: number, j: number, cells: Cells): void {
  s.mirror = left === 1; s.bone = 0; s.cell = cells.bronze;
  bar(s, [0.62, 1.02, 0.18], [0.6, 0.94, 0], 0.09, 0.12, [1, 0, 0]);
  buildWing(s, left, j, cells, BONES);
}

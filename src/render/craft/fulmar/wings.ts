// The Fulmar's wings: spars of ash, bound every arm's length, and wires as in a ship's rigging. Little pulls them down, for
// they hardly beat; a bellows on a low mast lifts them.
import type { Cells } from "../cells";
import { frame, place } from "../frame";
import { ARM } from "../joints";
import type { Ram } from "../kit";
import { bar } from "../parts";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing } from "./hull";
import { WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.38, -0.86, -0.1], to: [0.86, -0.16, 0.0], r: 0.062, barrel: 0.99, rod: 1.0 },
  { from: [0.2, 0.66, 0.1], to: [0.8, 0.2, 0.02], r: 0.046, barrel: 0.34, rod: 0 },
  { from: [0.44, -0.6, 0.86], to: [0.42, -0.13, 0.1], r: 0.036, barrel: 0.71, rod: 0.72 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 0.82, bearing: 0.44, pulley: 0.2,
  made: { arm: "horn", rods: ["horn", "horn"], ribs: "horn", rings: "bronze" },
  palm: [[-0.03, -0.09], [0.1, -0.14], [0.26, -0.14], [0.34, -0.1], [0.34, -0.02], [0.24, 0.06], [0.14, 0.17], [0.03, 0.18], [-0.05, 0.08]],
  sides: 6, rings: (r) => r === 11 ? [0.18, 0.38, 0.58, 0.78] : [],
};
const g = frame();

export function buildWings(s: Solid, left: number, j: number, cells: Cells): void {
  s.mirror = left === 1; s.bone = 0; s.cell = cells.bronze;
  // The mast on the back: two legs and a cross-tree.
  bar(s, [0.2, 0.66, 0.1], [0.24, 0.3, -0.34], 0.036, 0.05, [1, 0, 0]);
  bar(s, [0.2, 0.66, 0.1], [0.24, 0.3, 0.4], 0.036, 0.05, [1, 0, 0]);
  bar(s, [0.2, 0.66, 0.1], [0, 0.66, 0.1], 0.04, 0.04);
  buildWing(s, left, j, cells, BONES);
  // Bindings of tarred cord along the arm.
  s.mirror = left === 1; s.bone = j + ARM; s.cell = cells.canvas; s.shade = 0.9;
  for (const [x, r] of [[1.72, 0.136], [2.52, 0.122]] as const) s.place(place(g, 0, 0, 0)).turned([{ x: x - 0.09, r: r * 0.93, q: r * 1.17 }, { x: x - 0.07, r: r * 1.06, q: r * 1.3 }, { x: x + 0.07, r: r * 1.04, q: r * 1.28 }, { x: x + 0.09, r: r * 0.92, q: r * 1.16 }], 10, false);
  s.mirror = false; s.shade = 1; s.bone = 0;
}

// The Heron's wings in metal and horn, the rams that drive them, and the vents beside them.
import type { Cells } from "../cells";
import { GILL, GILLS } from "../joints";
import type { Ram } from "../model";
import { bar } from "../parts";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { gillAt, lacing, patch } from "./hull";
import { WING } from "./plan";

export const RAMS: readonly Ram[] = [
  // Pulls the wing down: the big one, from the breastbone.
  { from: [0.4, -1.12, -0.12], to: [0.82, -0.2, 0.0], r: 0.075, barrel: 0.99, rod: 1.04 },
  // Raises it: from the rack on the back. No rod could reach that far, so it is a bellows.
  { from: [0.24, 0.6, 0.12], to: [0.78, 0.25, 0.02], r: 0.055, barrel: 0.38, rod: 0 },
  // Trims it: low on the flank, to the rear of the arm.
  { from: [0.5, -0.75, 0.95], to: [0.42, -0.16, 0.1], r: 0.045, barrel: 0.7, rod: 0.74 },
];

const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 1, bearing: 0.44, pulley: 0.21,
  made: { arm: "bronze", rods: ["bronze", "steel"], ribs: "horn", rings: "bronze" },
  palm: [[-0.02, -0.1], [0.16, -0.15], [0.34, -0.19], [0.44, -0.17], [0.46, -0.08], [0.43, 0.04], [0.35, 0.12], [0.25, 0.23], [0.13, 0.29], [0.04, 0.25], [-0.03, 0.1]],
  sides: 7, rings: (r) => r > 1 ? [0.34, 0.66] : [0.45],
};

/** `j` is the first joint of this side. */
export function buildWings(s: Solid, left: number, j: number, cells: Cells): void {
  s.mirror = left === 1; s.bone = 0; s.cell = cells.bronze;
  // The rack on the back that the raising ram pushes against.
  bar(s, [0.24, 0.6, 0.12], [0.2, 0.36, -0.2], 0.05, 0.07, [1, 0, 0]);
  bar(s, [0.24, 0.6, 0.12], [0.2, 0.36, 0.44], 0.05, 0.07, [1, 0, 0]);
  bar(s, [0.24, 0.6, 0.12], [0, 0.58, 0.12], 0.05, 0.05);
  for (let k = 0; k < GILLS; k++) {
    const { z, angle, half } = gillAt(k);
    s.bone = j + GILL + k;
    patch(s.home(), z, z + 0.23, () => angle, (u) => half * (1 - 0.35 * u ** 3), 0.022, 0.026, 6, 5, 0, true);
  }
  buildWing(s, left, j, cells, BONES);
}

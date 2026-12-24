// The Swift's wings: ash and brass, and two rams a side that beat them four times a second.
import type { Cells } from "../cells";
import type { Ram } from "../model";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing } from "./hull";
import { WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.2, -0.62, -0.12], to: [0.42, -0.1, 0.0], r: 0.042, barrel: 0.6, rod: 0.6 },
  { from: [0.27, -0.42, 0.42], to: [0.24, -0.09, 0.06], r: 0.028, barrel: 0.41, rod: 0.42 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 0.56, bearing: 0.26, pulley: 0.12,
  made: { arm: "horn", rods: ["horn", "steel"], ribs: "horn", rings: "bronze" },
  palm: [[-0.02, -0.06], [0.1, -0.09], [0.24, -0.09], [0.27, -0.05], [0.24, 0.0], [0.14, 0.05], [0.07, 0.12], [0.0, 0.13], [-0.03, 0.06]],
  sides: 6, rings: (r) => r === 7 ? [0.2, 0.4, 0.6, 0.8] : [],
};

export function buildWings(s: Solid, left: number, j: number, cells: Cells): void { buildWing(s, left, j, cells, BONES); }

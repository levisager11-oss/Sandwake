// The raider's wings: charred poles in iron bands, driven by whatever rams could be taken from wrecks.
import type { Cells } from "../cells";
import type { Ram } from "../model";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing } from "./hull";
import { WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.34, -0.78, 0.0], to: [0.86, -0.16, 0.0], r: 0.075, barrel: 1.1, rod: 1.1 },
  { from: [0.4, -0.5, 1.0], to: [0.5, -0.14, 0.1], r: 0.05, barrel: 0.45, rod: 0 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 0.95, bearing: 0.42, pulley: 0.22,
  made: { arm: "horn", rods: ["horn", "steel"], ribs: "horn", rings: "bronze" },
  palm: [[-0.03, -0.12], [0.2, -0.18], [0.42, -0.17], [0.46, -0.06], [0.38, 0.08], [0.24, 0.24], [0.1, 0.3], [0.0, 0.26], [-0.05, 0.1]],
  sides: 6, rings: (r) => r === 5 ? [0.2, 0.42, 0.66] : [], thorn: (r) => r === 3 ? 0.4 : r === 0 ? 0.3 : 0.22,
};
export function buildWings(s: Solid, left: number, j: number, cells: Cells): void { buildWing(s, left, j, cells, BONES); }

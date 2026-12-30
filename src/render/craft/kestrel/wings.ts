// The Kestrel's wings: laths of ash bound with brass, and what beats them six times a second: no long rams that heave, but two short
// quick ones a side, and over the back a bow of horn and sinew that gives every stroke back.
import type { Cells } from "../cells";
import { aim, frame } from "../frame";
import type { Ram } from "../kit";
import { bar, tubeThrough } from "../parts";
import type { Solid } from "../solid";
import { buildWing, type Bones } from "../wing";
import { lacing, section } from "./hull";
import { PANELS, WING } from "./plan";

export const RAMS: readonly Ram[] = [
  { from: [0.3, -0.76, -0.14], to: [0.5, -0.13, 0.0], r: 0.05, barrel: 0.68, rod: 0.7 },
  { from: [0.34, -0.56, 0.5], to: [0.3, -0.11, 0.07], r: 0.034, barrel: 0.54, rod: 0.55 },
];
const BONES: Bones = {
  plan: WING, rams: RAMS, lacing, stout: 0.66, bearing: 0.32, pulley: 0.145,
  made: { arm: "horn", rods: ["horn", "bronze"], ribs: "horn", rings: "bronze" },
  palm: [[-0.02, -0.06], [0.1, -0.1], [0.24, -0.12], [0.29, -0.07], [0.28, 0.0], [0.22, 0.07], [0.13, 0.14], [0.04, 0.16], [-0.03, 0.07]],
  sides: 6, rings: (r) => r === 9 ? [0.16, 0.34, 0.54] : r >= PANELS ? [0.2] : [],
};
const g = frame();

export function buildWings(s: Solid, left: number, j: number, cells: Cells): void {
  s.mirror = left === 1; s.bone = 0; s.shade = 1;
  // The bow: it stands on the ridge and reaches from one bearing to the other, wound with sinew where it bends.
  const top = section(-0.1).top;
  s.cell = cells.horn;
  tubeThrough(s, [[0, top + 0.13, -0.1], [0.14, top + 0.125, -0.1], [0.29, top + 0.07, -0.1], [0.41, top - 0.06, -0.1], [0.47, 0.13, -0.1]], (t) => 0.036 - 0.014 * t, 7);
  s.cell = cells.canvas;
  for (const [a, b] of [[[0.12, top + 0.127], [0.2, top + 0.108]], [[0.31, top + 0.055], [0.37, top - 0.012]]] as const) { aim(g, a[0], a[1], -0.1, b[0], b[1], -0.1, 0, 0, 1); s.place(g).turned([{ x: 0, r: 0.034 }, { x: 0.012, r: 0.041 }, { x: Math.hypot(b[0] - a[0], b[1] - a[1]) - 0.012, r: 0.039 }, { x: Math.hypot(b[0] - a[0], b[1] - a[1]), r: 0.032 }], 8, false); }
  s.cell = cells.bronze;
  if (!left) { bar(s, [0, top - 0.02, -0.1], [0, top + 0.12, -0.1], 0.07, 0.09, [0, 0, 1]); aim(g, -0.055, top + 0.13, -0.1, 0.055, top + 0.13, -0.1, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.038 }, { x: 0.012, r: 0.052 }, { x: 0.098, r: 0.052 }, { x: 0.11, r: 0.038 }], 10); }
  buildWing(s, left, j, cells, BONES);
}

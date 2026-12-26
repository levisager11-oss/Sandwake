// The Heron's second seat: a courier's, of bent steel tube with a sling of canvas and a cushion of the red leather all of it is
// trimmed with. It stands astride the backbone, where the two shoulder blades leave room.
import type { Cells } from "../cells";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "../joints";
import { bar } from "../parts";
import { band, buckle, pad, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";
import { section } from "./hull";

const BACK: readonly [number, number] = [0.65, 0.77];
const A = { foot: [0.4, 0.8], head: [0.64, 0.8] } as const, B = { foot: [0.35, 1.08], head: [0.64, 1.1] } as const;
const STEP = { at: [0.625, 1.13], end: [0.32, 1.56], deck: (z: number): number => section(z).top + 0.05 } as const;

export const PILLION: PillionPlan = {
  hip: [0, 0.705, 0.95], boot: [0.13, 0.35, 1.52], grip: [0.25, 0.76, 1.02],
  legs: [A, B], lie: -1.12, tip: 0.1, rest: { at: BACK, lie: 1.5 }, step: STEP,

  build(s: Solid, cells: Cells): void {
    s.cell = cells.steel;
    [A, B].forEach(({ foot, head }, i) => {
      s.bone = SEAT_LEG + i;
      // One tube bent to a bow, its feet flattened and bolted down.
      tube(s, [[0.17, foot[0] - 0.02, foot[1]], [0.17, head[0] - 0.012, head[1]], [-0.17, head[0] - 0.012, head[1]], [-0.17, foot[0] - 0.02, foot[1]]], 0.0125, 0.05);
    });
    s.bone = SEAT_PAN;
    tube(s, [[0, 0.64, 0.765], [0.2, 0.64, 0.765], [0.2, 0.64, 1.15], [-0.2, 0.64, 1.15], [-0.2, 0.64, 0.765], [0, 0.64, 0.765]], 0.014, 0.06);
    // A bow at each side to hold on to, wound with leather.
    for (const w of [1, -1]) {
      s.cell = cells.steel; tube(s, [[w * 0.2, 0.64, 0.9], [w * 0.245, 0.755, 0.925], [w * 0.245, 0.755, 1.1], [w * 0.2, 0.64, 1.125]], 0.0105, 0.045);
      s.cell = cells.leather; tube(s, [[w * 0.245, 0.755, 0.965], [w * 0.245, 0.755, 1.06]], 0.018);
    }
    s.cell = cells.leather;
    pad(s, [0, 0.64, 0.955], 0.37, 0.37, 0.07, 0, 2);
    s.bone = SEAT_REST;
    s.cell = cells.steel;
    tube(s, [[0.175, 0.65, 0.77], [0.17, 0.99, 0.7], [-0.17, 0.99, 0.7], [-0.175, 0.65, 0.77]], 0.0125, 0.07);
    s.cell = cells.canvas; pad(s, [0, 0.855, 0.728], 0.33, 0.21, 0.02, Math.PI / 2 - 0.2, 0, 6, 4);
    s.cell = cells.leather; pad(s, [0, 0.86, 0.735], 0.29, 0.15, 0.045, Math.PI / 2 - 0.2, 1);
    s.bone = SEAT_STEP;
    s.cell = cells.steel;
    for (const w of [1, -1]) tube(s, [[w * 0.17, 0.625, 1.13], [w * 0.17, 0.32, 1.56]], 0.011);
    tube(s, [[0.24, 0.32, 1.56], [-0.24, 0.32, 1.56]], 0.014);
    s.cell = cells.leather; for (const w of [1, -1]) tube(s, [[w * 0.065, 0.32, 1.56], [w * 0.155, 0.32, 1.56]], 0.021);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.leather;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.205, 0.65, 0.84], [w * 0.2, 0.78, 0.97], [w * 0.13, 0.862, 1.02], [0, 0.885, 1.03]], 0.05, 0.008, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.03, 0.89, 1.03], [1, 0, 0], [0, 1, 0.3], 0.06);
      return;
    }
    band(s, [[0.205, 0.65, 0.84], [0.17, 0.716, 0.88], [0.05, 0.713, 0.98], [-0.04, 0.712, 1.05]], 0.05, 0.008);
    buckle(s, cells, [-0.05, 0.716, 1.058], [-0.09, 0, 0.07], [0, 1, 0], 0.06);
    s.cell = cells.leather;
    band(s, [[-0.205, 0.65, 0.84], [-0.222, 0.62, 0.85], [-0.225, 0.47, 0.87]], 0.05, 0.008, [1, 0, 0]);
  },

  pack(s, cells): void {
    s.cell = cells.steel;
    [A, B].forEach(({ foot, head }, i) => { s.bone = SEAT_LEG + i; for (const w of [1, -1]) bar(s, [w * 0.17, foot[0] - 0.02, foot[1]], [w * 0.17, head[0], head[1]], 0.02); });
    s.bone = SEAT_PAN;
    for (const w of [1, -1]) bar(s, [w * 0.2, 0.64, 0.76], [w * 0.2, 0.64, 1.16], 0.024);
    for (const z of [0.765, 1.15]) bar(s, [0.2, 0.64, z], [-0.2, 0.64, z], 0.024);
    s.cell = cells.leather; pad(s, [0, 0.64, 0.955], 0.37, 0.37, 0.07, 0, 0, 4, 4);
    s.bone = SEAT_REST;
    s.cell = cells.canvas; pad(s, [0, 0.83, 0.735], 0.35, 0.34, -0.035, Math.PI / 2 - 0.2, 0, 4, 4);
    s.bone = SEAT_STEP;
    s.cell = cells.steel;
    for (const w of [1, -1]) bar(s, [w * 0.17, 0.625, 1.13], [w * 0.17, 0.32, 1.56], 0.018);
    bar(s, [0.24, 0.32, 1.56], [-0.24, 0.32, 1.56], 0.022);
    // Two straps hold it down.
    s.bone = SEAT_PAN;
    for (const z of [0.86, 1.04]) { s.cell = cells.leather; band(s, [[0.25, 0.53, z], [0.19, 0.765, z], [-0.19, 0.765, z], [-0.25, 0.53, z]], 0.045, 0.01, [0, 1, 0.01]); buckle(s, cells, [0.08, 0.775, z], [1, 0, 0], [0, 1, 0], 0.05); }
  },
};

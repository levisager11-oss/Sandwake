// The Heron's second seat: a courier's, of bent steel tube with a sling of canvas and a cushion of the red leather all of it is
// trimmed with. It stands astride the backbone, where the two shoulder blades leave room.
import type { Cells } from "../cells";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "../joints";
import { bar } from "../parts";
import { band, buckle, clamp, foot, pad, sling, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";
import { section } from "./hull";

const BACK: readonly [number, number] = [0.65, 0.77];
const A = { foot: [0.4, 0.8], head: [0.64, 0.8] } as const, B = { foot: [0.35, 1.08], head: [0.64, 1.1] } as const;
const STEP = { at: [0.625, 1.13], end: [0.32, 1.56], deck: (z: number): number => section(z).top + 0.05 } as const;
/** The back leans away from the seat, and hollows out in the middle. */
const leans = (x: number, y: number): number => 0.79 - 0.24 * (y - 0.65) - 0.09 * Math.max(0, y - 0.86) + 1.1 * x * x - 0.042;

export const PILLION: PillionPlan = {
  hip: [0, 0.705, 0.95], boot: [0.13, 0.35, 1.52], grip: [0.25, 0.76, 1.02],
  legs: [A, B], lie: -1.12, tip: 0.1, rest: { at: BACK, lie: 1.5 }, step: STEP,

  build(s: Solid, cells: Cells): void {
    [A, B].forEach(({ foot: f, head }, i) => {
      s.bone = SEAT_LEG + i; s.cell = cells.steel;
      // One tube bent to a bow, its feet bolted down.
      tube(s, [[0.175, f[0] - 0.02, f[1]], [0.165, head[0] - 0.012, head[1]], [-0.165, head[0] - 0.012, head[1]], [-0.175, f[0] - 0.02, f[1]]], 0.014, 0.06);
      for (const w of [1, -1]) foot(s, cells, w * 0.175, f[0] - 0.012, f[1]);
    });
    s.bone = SEAT_PAN; s.cell = cells.steel;
    tube(s, [[0, 0.64, 0.765], [0.2, 0.64, 0.765], [0.2, 0.64, 1.15], [-0.2, 0.64, 1.15], [-0.2, 0.64, 0.765], [0, 0.64, 0.765]], 0.0145, 0.07);
    // A bow at each side to hold on to, wound with leather.
    for (const w of [1, -1]) {
      s.cell = cells.steel; tube(s, [[w * 0.2, 0.64, 0.9], [w * 0.245, 0.755, 0.925], [w * 0.245, 0.755, 1.1], [w * 0.2, 0.64, 1.125]], 0.0105, 0.055);
      s.cell = cells.leather; tube(s, [[w * 0.245, 0.755, 0.965], [w * 0.245, 0.755, 1.06]], 0.018);
      clamp(s, cells, w * 0.178, 0.647, 0.77, 0.024); clamp(s, cells, w * 0.165, 0.632, 1.12, 0.021);
    }
    s.cell = cells.leather;
    pad(s, [0, 0.64, 0.955], 0.38, 0.38, 0.07, 0, 2);
    // Its back: a bow of tube, and leather laced into it.
    s.bone = SEAT_REST; s.cell = cells.steel;
    tube(s, [[0.178, 0.65, 0.77], [0.196, 0.86, 0.752], [0.15, 1.0, 0.71], [-0.15, 1.0, 0.71], [-0.196, 0.86, 0.752], [-0.178, 0.65, 0.77]], 0.013, 0.1);
    s.cell = cells.leather; sling(s, cells, 0.155, 0.735, 0.955, leans, 0.186);
    s.bone = SEAT_STEP; s.cell = cells.steel;
    for (const w of [1, -1]) tube(s, [[w * 0.165, 0.625, 1.13], [w * 0.165, 0.32, 1.56]], 0.0115);
    tube(s, [[0.24, 0.32, 1.56], [-0.24, 0.32, 1.56]], 0.014);
    s.cell = cells.leather; for (const w of [1, -1]) tube(s, [[w * 0.065, 0.32, 1.56], [w * 0.148, 0.32, 1.56]], 0.021);
    for (const w of [1, -1]) clamp(s, cells, w * 0.165, 0.32, 1.56, 0.022, 0.028);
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
    s.cell = cells.leather; pad(s, [0, 0.84, 0.735], 0.34, 0.26, -0.03, Math.PI / 2 - 0.2, 0, 4, 4);
    s.cell = cells.steel; for (const w of [1, -1]) bar(s, [w * 0.18, 0.65, 0.77], [w * 0.17, 0.99, 0.71], 0.022); bar(s, [0.17, 0.99, 0.71], [-0.17, 0.99, 0.71], 0.022);
    s.bone = SEAT_STEP;
    s.cell = cells.steel;
    for (const w of [1, -1]) bar(s, [w * 0.17, 0.625, 1.13], [w * 0.17, 0.32, 1.56], 0.018);
    bar(s, [0.24, 0.32, 1.56], [-0.24, 0.32, 1.56], 0.022);
    // Two straps hold it down.
    s.bone = SEAT_PAN;
    for (const z of [0.86, 1.04]) { s.cell = cells.leather; band(s, [[0.27, 0.54, z], [0.215, 0.728, z], [-0.215, 0.728, z], [-0.27, 0.54, z]], 0.045, 0.01, [1, 0.3, 0]); buckle(s, cells, [0.08, 0.735, z], [1, 0, 0], [0, 1, 0], 0.05); }
  },
};

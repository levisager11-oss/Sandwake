// The Fulmar's second seat is a thwart: slats of cedar on two bows of bent ash, lashed and not nailed, as everything in a boat that has
// to give. Folded it lies over the coil of rope.
import type { Cells } from "../cells";
import { aim, frame } from "../frame";
import { BODY, SEAT_LEG, SEAT_PAN, SEAT_REST } from "../joints";
import { bar } from "../parts";
import { band, buckle, pad, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";

const A = { foot: [0.345, 0.54], head: [0.6, 0.54] } as const, B = { foot: [0.31, 1.0], head: [0.6, 0.9] } as const;
const g = frame();
const SLATS = [0.545, 0.62, 0.695, 0.77, 0.845, 0.918] as const;
/** Some turns of cord round a joint. */
function lashing(s: Solid, a: readonly [number, number, number], b: readonly [number, number, number], r: number): void {
  const d = aim(g, ...a, ...b, 0.3, 1, 0.2);
  s.place(g).turned([0, 0.2, 0.3, 0.5, 0.6, 0.8, 0.9, 1].map((t, i) => ({ x: d * t, r: r * (i % 2 ? 0.88 : 1) })), 6);
}

export const PILLION: PillionPlan = {
  hip: [0, 0.655, 0.72], boot: [0.235, 0.29, 1.2], grip: [0.235, 0.71, 0.82],
  legs: [A, B], lie: -1.32, tip: 0.04, rest: { at: [0.62, 0.545], lie: 1.45 },

  build(s: Solid, cells: Cells): void {
    [A, B].forEach(({ foot, head }, i) => {
      s.bone = SEAT_LEG + i; s.cell = cells.horn;
      tube(s, [[0.215, foot[0] - 0.04, foot[1]], [0.18, head[0] - 0.02, head[1]], [-0.18, head[0] - 0.02, head[1]], [-0.215, foot[0] - 0.04, foot[1]]], 0.0165, 0.09);
      s.cell = cells.canvas; for (const w of [1, -1]) lashing(s, [w * 0.213, foot[0] - 0.02, foot[1]], [w * 0.204, foot[0] + 0.035, foot[1] + (head[1] - foot[1]) * 0.2], 0.026);
    });
    s.bone = SEAT_PAN;
    s.cell = cells.horn;
    for (const w of [1, -1]) bar(s, [w * 0.16, 0.6, 0.505], [w * 0.16, 0.6, 0.955], 0.032, 0.036);
    // The slats dip a little in the middle.
    for (const z of SLATS) for (const w of [1, -1]) bar(s, [w * 0.215, 0.632, z], [0, 0.624, z], 0.058, 0.014);
    s.cell = cells.canvas; for (const w of [1, -1]) for (const z of [0.54, 0.9]) lashing(s, [w * 0.128, 0.598, z], [w * 0.192, 0.598, z], 0.027);
    // Beckets of rope at both sides.
    for (const w of [1, -1]) tube(s, [[w * 0.18, 0.612, 0.72], [w * 0.23, 0.7, 0.76], [w * 0.235, 0.71, 0.86], [w * 0.18, 0.612, 0.91]], 0.0115, 0.04, 6);
    s.cell = cells.leather; pad(s, [0, 0.63, 0.73], 0.32, 0.31, 0.035, 0, 1);
    s.bone = SEAT_REST;
    s.cell = cells.horn;
    tube(s, [[0.165, 0.6, 0.545], [0.19, 0.93, 0.475], [-0.19, 0.93, 0.475], [-0.165, 0.6, 0.545]], 0.0155, 0.13);
    for (const [y, z] of [[0.78, 0.512], [0.865, 0.494]] as const) band(s, [-1, -0.6, -0.2, 0.2, 0.6, 1].map((x) => [x * 0.18, y, z - 0.026 * (1 - x * x)]), 0.064, 0.013, [0, 0.2, -1], 0.03);
    s.cell = cells.canvas; for (const w of [1, -1]) lashing(s, [w * 0.168, 0.615, 0.542], [w * 0.174, 0.675, 0.529], 0.025);
    // Cleats for the feet, one each side of the floats.
    s.bone = BODY; s.cell = cells.horn;
    for (const w of [1, -1]) bar(s, [w * 0.175, 0.272, 1.27], [w * 0.305, 0.208, 1.25], 0.045, 0.045);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.leather;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.18, 0.61, 0.6], [w * 0.2, 0.73, 0.74], [w * 0.13, 0.815, 0.79], [0, 0.835, 0.8]], 0.046, 0.008, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.03, 0.84, 0.8], [1, 0, 0], [0, 1, 0.3], 0.055);
      return;
    }
    band(s, [[0.18, 0.61, 0.6], [0.14, 0.672, 0.63], [0.03, 0.67, 0.74], [-0.05, 0.668, 0.8]], 0.046, 0.008);
    buckle(s, cells, [-0.055, 0.672, 0.808], [-0.08, 0, 0.06], [0, 1, 0], 0.055);
    s.cell = cells.leather;
    band(s, [[-0.18, 0.61, 0.6], [-0.235, 0.61, 0.61], [-0.24, 0.45, 0.63]], 0.046, 0.008, [1, 0, 0]);
  },

  pack(s, cells): void {
    // (The rear legs lie under the oilskin then.)
    s.cell = cells.horn; s.bone = SEAT_LEG;
    for (const w of [1, -1]) bar(s, [w * 0.215, A.foot[0] - 0.04, A.foot[1]], [w * 0.18, A.head[0] - 0.02, A.head[1]], 0.028);
    s.bone = SEAT_PAN;
    for (const w of [1, -1]) bar(s, [w * 0.16, 0.6, 0.505], [w * 0.16, 0.6, 0.955], 0.032, 0.036);
    for (const z of SLATS) bar(s, [0.215, 0.628, z], [-0.215, 0.628, z], 0.058, 0.014);
    s.cell = cells.leather; pad(s, [0, 0.63, 0.73], 0.32, 0.31, 0.035, 0, 0, 4, 4);
    s.bone = SEAT_REST;
    s.cell = cells.horn;
    for (const w of [1, -1]) bar(s, [w * 0.165, 0.6, 0.545], [w * 0.185, 0.92, 0.477], 0.026); bar(s, [0.12, 0.93, 0.475], [-0.12, 0.93, 0.475], 0.026);
    for (const [y, z] of [[0.78, 0.512], [0.865, 0.494]] as const) bar(s, [-0.178, y, z], [0.178, y, z], 0.062, 0.013, [0, 0.2, 1]);
    // Tied down with a line.
    s.bone = SEAT_PAN; s.cell = cells.canvas;
    for (const z of [0.6, 0.84]) band(s, [[0.28, 0.5, z], [0.222, 0.7, z], [-0.222, 0.7, z], [-0.28, 0.5, z]], 0.02, 0.012, [1, 0.3, 0]);
  },
};

// The Shrike's second seat is a gunner's: a pan of pressed steel as on a plough, worn bright by use, with a thin pad of leather,
// and a steel band for the small of the back. There never was a gun.
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "../joints";
import { bar } from "../parts";
import { band, buckle, foot, pad, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";
import { section } from "./hull";

const A = { foot: [0.47, 0.6], head: [0.68, 0.6] } as const, B = { foot: [0.41, 0.86], head: [0.685, 0.86] } as const;
const STEP = { at: [0.665, 0.92], end: [0.3, 1.42], deck: (z: number): number => section(z).top + 0.05 } as const;
const g = frame();

/** The pan: a shallow dish, its rim turned up round the hips and cut out between the thighs. */
function dish(s: Solid, nu: number, nv: number, under: boolean): void {
  place(g, 0, under ? 0.69 : 0.698, 0.735);
  s.place(g).sheet(nu, nv, (i, j, out) => {
    const a = i / nu * 2 * Math.PI, r = Math.sin(j / nv * Math.PI / 2), c = Math.cos(a), d = Math.sin(a), front = Math.max(0, d);
    out[0] = c * r * 0.205; out[2] = d * r * (0.19 - 0.035 * front ** 4 * (1 - Math.abs(c)) * r); out[1] = r ** 3 * (0.055 - 0.05 * front) + (under && j === nv ? 0.006 : 0);
  }, s.spread(nu, nv, 1.2, 0.2), !under, (_, j) => (under ? 0.6 : j < nv ? 0.92 : 1), (_, j) => (j >= nv - 1 ? 0.95 : 0.25));
}

export const PILLION: PillionPlan = {
  hip: [0, 0.725, 0.72], boot: [0.15, 0.335, 1.39], grip: [0.235, 0.765, 0.85],
  legs: [A, B], lie: 1.15, tip: 0.24, rest: { at: [0.7, 0.57], lie: 1.45 }, step: STEP,

  build(s: Solid, cells: Cells): void {
    [A, B].forEach(({ foot: f, head }, i) => {
      s.bone = SEAT_LEG + i; s.cell = cells.steel;
      for (const w of [1, -1]) bar(s, [w * (i ? 0.11 : 0.165), f[0] - 0.03, f[1]], [w * (i ? 0.08 : 0.125), head[0], head[1]], 0.042, 0.014, [0, 0, 1]);
      const x = i ? 0.1 : 0.153; tube(s, [[x, f[0] + 0.05, f[1]], [-x, f[0] + 0.05, f[1]]], 0.009, 0, 6);
      for (const w of [1, -1]) foot(s, cells, w * (i ? 0.11 : 0.165), f[0] - 0.02, f[1], 0.036);
    });
    s.bone = SEAT_PAN;
    dish(s, 20, 5, false); dish(s, 20, 5, true);
    for (const w of [1, -1]) {
      s.cell = cells.steel;
      bar(s, [w * 0.08, 0.683, 0.57], [w * 0.08, 0.683, 0.92], 0.034, 0.014);
      tube(s, [[w * 0.18, 0.715, 0.72], [w * 0.235, 0.765, 0.75], [w * 0.235, 0.765, 0.9], [w * 0.15, 0.7, 0.9]], 0.0105, 0.035, 6);
      s.cell = cells.leather; tube(s, [[w * 0.235, 0.765, 0.785], [w * 0.235, 0.765, 0.87]], 0.0175);
    }
    pad(s, [0, 0.7, 0.735], 0.3, 0.27, 0.03, 0, 0, 8, 8);
    s.bone = SEAT_REST;
    s.cell = cells.steel;
    for (const w of [1, -1]) bar(s, [w * 0.09, 0.69, 0.57], [w * 0.09, 0.96, 0.515], 0.034, 0.012, [0, 0, 1]);
    // The band bends round the back, its edges rolled; leather is riveted into it.
    const round = (y: number, z: number, wide = 0.21): [number, number, number][] => [-1, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 1].map((x) => [x * wide, y, z + 1.7 * (x * wide) ** 2]);
    band(s, round(0.965, 0.51), 0.13, 0.012, [0, 0, -1], 0.03);
    for (const y of [0.9, 1.03]) tube(s, round(y, 0.51), 0.0095, 0.03, 6);
    s.cell = cells.leather; for (const y of [0.94, 0.985]) band(s, round(y, 0.524, 0.17), 0.05, 0.016, [0, 0, -1], 0.03);
    s.cell = cells.bronze; for (const x of [-0.185, 0.185]) for (const y of [0.935, 0.995]) { aim(g, x, y, 0.5, x, y, 0.6, 0, 1, 0); s.place(g).turned([{ x: 0.06, r: 0.009 }, { x: 0.082, r: 0.009 }, { x: 0.087, r: 0.005 }], 6); }
    s.bone = SEAT_STEP;
    s.cell = cells.steel;
    for (const w of [1, -1]) bar(s, [w * 0.08, 0.665, 0.92], [w * 0.12, 0.3, 1.42], 0.034, 0.013, [1, 0, 0]);
    tube(s, [[0.23, 0.3, 1.42], [-0.23, 0.3, 1.42]], 0.0135);
    s.cell = cells.dark; for (const w of [1, -1]) tube(s, [[w * 0.1, 0.3, 1.42], [w * 0.22, 0.3, 1.42]], 0.021);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.canvas;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.19, 0.72, 0.62], [w * 0.2, 0.81, 0.74], [w * 0.13, 0.885, 0.8], [0, 0.905, 0.81]], 0.05, 0.007, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.03, 0.91, 0.81], [1, 0, 0], [0, 1, 0.3], 0.06);
      return;
    }
    band(s, [[0.19, 0.72, 0.62], [0.13, 0.735, 0.66], [0.02, 0.735, 0.74], [-0.04, 0.733, 0.83]], 0.05, 0.007);
    buckle(s, cells, [-0.045, 0.738, 0.84], [-0.05, 0, 0.09], [0, 1, 0], 0.06);
    s.cell = cells.canvas;
    band(s, [[-0.19, 0.72, 0.62], [-0.225, 0.7, 0.63], [-0.23, 0.54, 0.65]], 0.05, 0.007, [1, 0, 0]);
  },

  pack(s, cells): void {
    s.cell = cells.steel;
    [A, B].forEach(({ foot, head }, i) => { s.bone = SEAT_LEG + i; for (const w of [1, -1]) bar(s, [w * (i ? 0.1 : 0.16), foot[0] - 0.03, foot[1]], [w * (i ? 0.075 : 0.12), head[0], head[1]], 0.036, 0.012, [0, 0, 1]); });
    s.bone = SEAT_PAN;
    dish(s, 10, 2, false); dish(s, 10, 1, true);
    for (const w of [1, -1]) bar(s, [w * 0.235, 0.765, 0.75], [w * 0.235, 0.765, 0.9], 0.026);
    s.bone = SEAT_REST;
    for (const w of [1, -1]) bar(s, [w * 0.09, 0.69, 0.57], [w * 0.09, 0.96, 0.515], 0.034, 0.012, [0, 0, 1]);
    band(s, [[-0.21, 0.965, 0.585], [0, 0.965, 0.5], [0.21, 0.965, 0.585]], 0.13, 0.012, [0, 0, -1], 0.2);
    s.bone = SEAT_STEP;
    for (const w of [1, -1]) bar(s, [w * 0.08, 0.665, 0.92], [w * 0.12, 0.3, 1.42], 0.034, 0.013, [1, 0, 0]);
    bar(s, [0.23, 0.3, 1.42], [-0.23, 0.3, 1.42], 0.026);
    s.bone = SEAT_PAN; s.cell = cells.leather;
    band(s, [[0.27, 0.58, 0.78], [0.225, 0.785, 0.78], [-0.225, 0.785, 0.78], [-0.27, 0.58, 0.78]], 0.045, 0.01, [1, 0.3, 0]);
    buckle(s, cells, [0.08, 0.8, 0.78], [1, 0, 0], [0, 1, 0], 0.05);
  },
};

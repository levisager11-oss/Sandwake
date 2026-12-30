// The Kestrel's second seat is what it is there for: whoever is fetched out of the desert sits in it. A basket of split cane, deep and
// round at the back, on four thin legs; a rim one can hold on to with both hands, and a blanket that nobody takes out any more.
import type { Cells } from "../cells";
import { aim, frame } from "../frame";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "../joints";
import { bar } from "../parts";
import { band, buckle, foot, pad, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";
import { section } from "./hull";

type At = [number, number, number];
const A = { foot: [0.33, 0.42], head: [0.5, 0.42] } as const, B = { foot: [0.27, 0.78], head: [0.505, 0.76] } as const;
const STEP = { at: [0.49, 0.8], end: [0.24, 1.24], deck: (z: number): number => section(z).top + 0.05 } as const;
const g = frame();
/** Its back seen from above: half round, open towards the tail. */
const ring = (y: number, r: number, z: number, n = 9): At[] => Array.from({ length: n }, (_, i): At => { const a = Math.PI * (i / (n - 1)); return [Math.cos(a) * r, y, z - Math.sin(a) * r * 0.72]; });

export const PILLION: PillionPlan = {
  hip: [0, 0.555, 0.58], boot: [0.16, 0.27, 1.2], grip: [0.215, 0.66, 0.68],
  legs: [A, B], lie: -1.25, tip: 0.05, rest: { at: [0.52, 0.42], lie: 1.4 }, step: STEP,

  build(s: Solid, cells: Cells): void {
    [A, B].forEach(({ foot: f, head }, i) => {
      s.bone = SEAT_LEG + i; s.cell = cells.bronze;
      tube(s, [[0.15 - 0.02 * i, f[0] - 0.03, f[1]], [0.14, head[0], head[1]], [-0.14, head[0], head[1]], [-0.15 + 0.02 * i, f[0] - 0.03, f[1]]], 0.0105, 0.06, 6);
      for (const w of [1, -1]) foot(s, cells, w * (0.15 - 0.02 * i), f[0] - 0.02, f[1], 0.026);
    });
    s.bone = SEAT_PAN; s.cell = cells.horn;
    // The bottom: a hoop, and canes across it.
    tube(s, [[0.19, 0.515, 0.42], [0.2, 0.515, 0.74], [0.12, 0.51, 0.8], [-0.12, 0.51, 0.8], [-0.2, 0.515, 0.74], [-0.19, 0.515, 0.42]], 0.0125, 0.07, 6);
    for (const z of [0.46, 0.53, 0.6, 0.67, 0.74]) bar(s, [0.195, 0.516, z], [-0.195, 0.516, z], 0.03, 0.009);
    // Its low sides end in a rim bound with leather, just where one's hands are.
    for (const w of [1, -1]) {
      tube(s, [[w * 0.2, 0.52, 0.47], [w * 0.225, 0.655, 0.5], [w * 0.215, 0.66, 0.72], [w * 0.19, 0.52, 0.76]], 0.011, 0.05, 6);
      for (const z of [0.54, 0.6, 0.66]) bar(s, [w * 0.2, 0.52, z], [w * 0.221, 0.655, z], 0.016, 0.006, [0, 0, 1]);
      s.cell = cells.leather; tube(s, [[w * 0.223, 0.657, 0.55], [w * 0.216, 0.66, 0.7]], 0.0175); s.cell = cells.horn;
    }
    s.cell = cells.canvas; pad(s, [0, 0.524, 0.59], 0.34, 0.33, 0.036, 0, 0);
    s.bone = SEAT_REST; s.cell = cells.horn;
    // The back: rods that stand in a half circle, three rows of weave round them, and a thick plait on top.
    const low = ring(0.53, 0.19, 0.47), high = ring(0.9, 0.225, 0.45);
    for (let i = 0; i < low.length; i++) bar(s, low[i], high[i], 0.012, 0.012);
    for (const t of [0.24, 0.5, 0.76]) band(s, low.map((p, i): At => [p[0] + (high[i][0] - p[0]) * t, p[1] + (high[i][1] - p[1]) * t, p[2] + (high[i][2] - p[2]) * t + (i % 2 ? 0.008 : -0.008)]), 0.05, 0.008, [0, 0.1, -1], 0.03);
    s.cell = cells.leather; tube(s, high, 0.019, 0.03, 6);
    // The blanket lies over it, rolled.
    s.cell = cells.enamel; aim(g, -0.16, 0.945, 0.3, 0.16, 0.945, 0.3, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.02 }, { x: 0.012, r: 0.05 }, { x: 0.3, r: 0.052 }, { x: 0.32, r: 0.022 }], 9);
    s.cell = cells.leather; for (const x of [-0.09, 0.09]) { aim(g, x - 0.012, 0.945, 0.3, x + 0.012, 0.945, 0.3, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.05 }, { x: 0.004, r: 0.056 }, { x: 0.02, r: 0.056 }, { x: 0.024, r: 0.05 }], 9, false); }
    s.bone = SEAT_STEP;
    s.cell = cells.bronze; for (const w of [1, -1]) tube(s, [[w * 0.09, 0.49, 0.8], [w * 0.13, 0.24, 1.24]], 0.0095, 0, 6);
    tube(s, [[0.21, 0.24, 1.24], [-0.21, 0.24, 1.24]], 0.0095, 0, 6);
    s.cell = cells.leather; for (const w of [1, -1]) tube(s, [[w * 0.1, 0.24, 1.24], [w * 0.205, 0.24, 1.24]], 0.0155);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.leather;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.18, 0.52, 0.48], [w * 0.195, 0.62, 0.58], [w * 0.13, 0.71, 0.65], [0, 0.73, 0.665]], 0.04, 0.007, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.025, 0.735, 0.665], [1, 0, 0], [0, 1, 0.3], 0.05);
      return;
    }
    band(s, [[0.18, 0.52, 0.48], [0.13, 0.566, 0.52], [0.03, 0.565, 0.62], [-0.04, 0.563, 0.68]], 0.04, 0.007);
    buckle(s, cells, [-0.045, 0.567, 0.688], [-0.08, 0, 0.06], [0, 1, 0], 0.05);
    s.cell = cells.leather;
    band(s, [[-0.18, 0.52, 0.48], [-0.24, 0.6, 0.5], [-0.245, 0.45, 0.52]], 0.04, 0.007, [1, 0, 0]);
  },

  pack(s, cells): void {
    s.cell = cells.bronze;
    [A, B].forEach(({ foot, head }, i) => { s.bone = SEAT_LEG + i; for (const w of [1, -1]) bar(s, [w * (0.15 - 0.02 * i), foot[0] - 0.03, foot[1]], [w * 0.14, head[0], head[1]], 0.018); });
    s.bone = SEAT_PAN; s.cell = cells.horn;
    for (const w of [1, -1]) { bar(s, [w * 0.195, 0.515, 0.42], [w * 0.195, 0.515, 0.76], 0.022); bar(s, [w * 0.225, 0.655, 0.5], [w * 0.215, 0.66, 0.72], 0.022); bar(s, [w * 0.2, 0.52, 0.47], [w * 0.225, 0.655, 0.5], 0.018); bar(s, [w * 0.19, 0.52, 0.76], [w * 0.215, 0.66, 0.72], 0.018); }
    for (const z of [0.46, 0.6, 0.74]) bar(s, [0.195, 0.516, z], [-0.195, 0.516, z], 0.05, 0.01);
    s.cell = cells.canvas; pad(s, [0, 0.524, 0.59], 0.34, 0.33, 0.036, 0, 0, 4, 4);
    s.bone = SEAT_REST; s.cell = cells.horn;
    const low = ring(0.53, 0.19, 0.47, 5), high = ring(0.9, 0.225, 0.45, 5);
    for (let i = 0; i < 5; i++) bar(s, low[i], high[i], 0.018); for (const t of [0.3, 0.7]) for (let i = 0; i < 4; i++) { const q = (p: At, r: At): At => [p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t, p[2] + (r[2] - p[2]) * t]; bar(s, q(low[i], high[i]), q(low[i + 1], high[i + 1]), 0.075, 0.01); }
    s.cell = cells.leather; for (let i = 0; i < 4; i++) bar(s, high[i], high[i + 1], 0.034);
    s.bone = SEAT_STEP;
    s.cell = cells.bronze; for (const w of [1, -1]) bar(s, [w * 0.09, 0.49, 0.8], [w * 0.13, 0.24, 1.24], 0.016); bar(s, [0.21, 0.24, 1.24], [-0.21, 0.24, 1.24], 0.022);
    s.bone = SEAT_PAN; s.cell = cells.leather;
    for (const z of [0.5, 0.7]) band(s, [[0.29, 0.34, z], [0.235, 0.7, z], [-0.235, 0.7, z], [-0.29, 0.34, z]], 0.03, 0.008, [1, 0.3, 0]);
  },
};

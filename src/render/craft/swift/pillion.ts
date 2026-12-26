// The Swift's second seat is hardly more than a saddle: a racer's, of dark leather on two springs, a bow of steel before it to
// hold on to, and two pegs on a rod for the feet. Whoever sits there lies on the wind.
import type { Cells } from "../cells";
import { frame, place, pitch } from "../frame";
import { SEAT_LEG, SEAT_PAN, SEAT_REST, SEAT_STEP } from "../joints";
import { bar } from "../parts";
import { band, buckle, foot, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";
import { section } from "./hull";

const A = { foot: [0.215, 0.52], head: [0.36, 0.52] } as const, B = { foot: [0.19, 0.78], head: [0.365, 0.78] } as const;
const STEP = { at: [0.35, 0.82], end: [0.185, 1.36], deck: (z: number): number => section(z).top + 0.045 } as const;
const g = frame();

/** Broad behind, narrow before, dished in between. */
function saddle(s: Solid, nu: number, nv: number): void {
  pitch(place(g, 0, 0.37, 0.65), -0.04);
  s.place(g).sheet(nu, nv, (i, j, out) => {
    const u = Math.sin((i / nu - 0.5) * Math.PI), v = j / nv, wide = 0.145 - 0.085 * v * v * (3 - 2 * v) - 0.05 * Math.max(0, 1 - v / 0.12) ** 2 - 0.03 * Math.max(0, (v - 0.9) / 0.1) ** 2;
    out[0] = u * wide; out[2] = (v - 0.5) * 0.36; out[1] = 0.055 * Math.max(0, 1 - Math.abs(u) ** 2.6) ** 0.5 + 0.028 * (2 * v - 1) ** 2 - 0.035 * Math.max(0, Math.abs(u) - 0.8);
  }, s.spread(nu, nv, 0.4, 0.4), true, (i) => (i && i < nu ? 1 : 0.55), (i, j) => (i === 1 || i === nu - 1 || j === 0 || j === nv ? 0.6 : 0.1));
}
/** Stuffed leather, thicker in the middle. */
function roll(s: Solid, sides: number): void {
  s.place(place(g, -0.135, 0.53, 0.462)).turned([[0, 0.012], [0.012, 0.03], [0.06, 0.037], [0.135, 0.04], [0.21, 0.037], [0.258, 0.03], [0.27, 0.012]].map(([x, r]) => ({ x, r: r * 1.15, q: r, z: 2.2 * (x - 0.135) ** 2 })), sides);
}

export const PILLION: PillionPlan = {
  hip: [0, 0.425, 0.62], boot: [0.17, 0.215, 1.33], grip: [0.075, 0.5, 0.86],
  legs: [A, B], lie: 1.12, tip: 0.1, rest: { at: [0.37, 0.5], lie: 1.35 }, step: STEP,

  build(s: Solid, cells: Cells): void {
    [A, B].forEach(({ foot: f, head }, i) => { s.bone = SEAT_LEG + i; s.cell = cells.steel; tube(s, [[0.095, f[0] - 0.02, f[1]], [i ? 0.03 : 0.08, head[0], head[1]], [i ? -0.03 : -0.08, head[0], head[1]], [-0.095, f[0] - 0.02, f[1]]], 0.0095, 0.03, 6); for (const w of [1, -1]) foot(s, cells, w * 0.095, f[0] - 0.012, f[1], 0.024); });
    s.bone = SEAT_PAN; s.cell = cells.steel;
    for (const w of [1, -1]) {
      tube(s, [[w * 0.085, 0.362, 0.5], [w * 0.075, 0.36, 0.66], [w * 0.028, 0.366, 0.83]], 0.009, 0.05, 6);
      // A spring under each side of the broad end.
      s.place(place(g, 0, 0, 0)); tube(s, Array.from({ length: 13 }, (_, i): [number, number, number] => { const a = i / 12 * Math.PI * 6; return [w * 0.085 + Math.cos(a) * 0.02, 0.362 + 0.032 * i / 12, 0.515 + Math.sin(a) * 0.02]; }), 0.0045, 0, 4);
    }
    // The bow to hold on to.
    tube(s, [[0.05, 0.365, 0.82], [0.105, 0.5, 0.865], [-0.105, 0.5, 0.865], [-0.05, 0.365, 0.82]], 0.01, 0.04);
    s.cell = cells.leather;
    for (const w of [1, -1]) tube(s, [[w * 0.03, 0.5, 0.865], [w * 0.075, 0.5, 0.865]], 0.0165);
    saddle(s, 8, 10);
    s.bone = SEAT_REST;
    s.cell = cells.steel; tube(s, [[0.09, 0.37, 0.5], [0.12, 0.545, 0.475], [-0.12, 0.545, 0.475], [-0.09, 0.37, 0.5]], 0.0095, 0.07, 6);
    // A roll for the small of the back, bent as that is.
    s.cell = cells.leather; roll(s, 9);
    s.bone = SEAT_STEP;
    s.cell = cells.steel; tube(s, [[0, 0.35, 0.82], [0, 0.185, 1.36]], 0.0115, 0, 6);
    tube(s, [[0.215, 0.185, 1.36], [-0.215, 0.185, 1.36]], 0.0095, 0, 6);
    s.cell = cells.leather; for (const w of [1, -1]) tube(s, [[w * 0.115, 0.185, 1.36], [w * 0.21, 0.185, 1.36]], 0.0155);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.leather;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.085, 0.37, 0.53], [w * 0.175, 0.46, 0.6], [w * 0.13, 0.575, 0.68], [0, 0.6, 0.7]], 0.036, 0.007, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.02, 0.605, 0.7], [1, 0, 0], [0, 1, 0.3], 0.046);
      return;
    }
    band(s, [[0.085, 0.37, 0.53], [0.15, 0.4, 0.56], [0.168, 0.3, 0.6]], 0.036, 0.007, [1, 0.2, 0]);
    band(s, [[-0.085, 0.37, 0.53], [-0.15, 0.4, 0.56], [-0.16, 0.26, 0.63]], 0.036, 0.007, [1, -0.2, 0]);
    buckle(s, cells, [0.17, 0.29, 0.603], [0.02, -0.1, 0.04], [1, 0, 0], 0.046);
  },

  pack(s, cells): void {
    s.cell = cells.steel;
    [A, B].forEach(({ foot, head }, i) => { s.bone = SEAT_LEG + i; for (const w of [1, -1]) bar(s, [w * 0.095, foot[0] - 0.02, foot[1]], [w * (i ? 0.03 : 0.08), head[0], head[1]], 0.016); });
    s.bone = SEAT_PAN;
    for (const w of [1, -1]) bar(s, [w * 0.085, 0.362, 0.5], [w * 0.028, 0.366, 0.83], 0.016);
    bar(s, [0.1, 0.5, 0.865], [-0.1, 0.5, 0.865], 0.018); for (const w of [1, -1]) bar(s, [w * 0.05, 0.365, 0.82], [w * 0.1, 0.5, 0.865], 0.018);
    s.cell = cells.leather; saddle(s, 4, 6);
    s.bone = SEAT_REST; roll(s, 5);
    s.bone = SEAT_STEP;
    s.cell = cells.steel; bar(s, [0, 0.35, 0.82], [0, 0.185, 1.36], 0.018); bar(s, [0.215, 0.185, 1.36], [-0.215, 0.185, 1.36], 0.022);
    s.bone = SEAT_PAN; s.cell = cells.leather;
    band(s, [[0.2, 0.28, 0.66], [0.145, 0.452, 0.66], [-0.145, 0.452, 0.66], [-0.2, 0.28, 0.66]], 0.034, 0.008, [1, 0.3, 0]);
    buckle(s, cells, [0.05, 0.458, 0.66], [1, 0, 0], [0, 1, 0], 0.04);
  },
};

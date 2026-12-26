// The Lammer's second seat is a bench: two old planks before the great beam, with a quilt over them and a board to lean on. Let
// down, the planks lean against the beam like the lid of a chest.
import type { Cells } from "../cells";
import { frame, place, pitch } from "../frame";
import { BODY, SEAT_PAN, SEAT_REST } from "../joints";
import { bar } from "../parts";
import { band, buckle, pad, tube, type PillionPlan } from "../pillion";
import type { Solid } from "../solid";

const A = { foot: [0.68, 0.3], head: [1.02, 0.3] } as const, B = { foot: [0.68, 0.72], head: [1.02, 0.7] } as const;
const g = frame();
const plank = (s: Solid, x: number, y: number, z: number, w: number, h: number, d: number, turn = 0): void => { pitch(place(g, x, y, z), turn); s.place(g).block(w, h, d, 0.01); };

export const PILLION: PillionPlan = {
  hip: [0, 1.13, 0.54], boot: [0.17, 0.72, 0.83], grip: [0.45, 1.13, 0.64],
  legs: [A, B], lie: 0, tip: 0.78, rest: { at: [1.05, 0.3], lie: 1.45 },

  build(s: Solid, cells: Cells): void {
    // Two iron hooks hold it to the beam, two legs of timber and a stretcher carry it.
    s.bone = SEAT_PAN;
    s.cell = cells.horn;
    plank(s, 0, 1.035, 0.41, 0.98, 0.036, 0.2); plank(s, 0.012, 1.033, 0.622, 0.95, 0.036, 0.205);
    for (const w of [1, -1]) { bar(s, [w * 0.36, 1.02, 0.7], [w * 0.38, 0.63, 0.72], 0.055, 0.045, [0, 0, 1]); s.cell = cells.steel; bar(s, [w * 0.36, 1.012, 0.3], [w * 0.36, 1.012, 0.73], 0.05, 0.014); s.cell = cells.horn; }
    bar(s, [0.37, 0.86, 0.71], [-0.37, 0.86, 0.71], 0.03, 0.045);
    // Loops of rope at both ends to hold on to.
    s.cell = cells.canvas;
    for (const w of [1, -1]) tube(s, [[w * 0.43, 1.05, 0.52], [w * 0.44, 1.14, 0.56], [w * 0.45, 1.15, 0.66], [w * 0.43, 1.05, 0.7]], 0.0135, 0.04);
    s.cell = cells.enamel; pad(s, [0, 1.05, 0.515], 0.62, 0.4, 0.085, 0, 2, 10, 8);
    s.bone = SEAT_REST;
    s.cell = cells.steel; for (const w of [1, -1]) bar(s, [w * 0.33, 1.04, 0.3], [w * 0.33, 1.42, 0.235], 0.045, 0.016, [0, 0, 1]);
    s.cell = cells.horn; plank(s, 0, 1.36, 0.262, 0.92, 0.03, 0.15, Math.PI / 2 - 0.17);
    s.cell = cells.canvas; pad(s, [0, 1.3, 0.28], 0.6, 0.24, 0.05, Math.PI / 2 - 0.17, 1);
    // A batten nailed across the planks of the back, for the heels.
    s.bone = BODY; s.cell = cells.horn; plank(s, 0, 0.72, 0.72, 0.62, 0.05, 0.05);
  },

  belt(s, cells, taken): void {
    s.bone = SEAT_PAN; s.cell = cells.leather;
    if (taken) {
      for (const w of [1, -1]) band(s, [[w * 0.27, 1.05, 0.38], [w * 0.235, 1.2, 0.53], [w * 0.14, 1.29, 0.6], [0, 1.31, 0.61]], 0.06, 0.01, [w * 0.6, 0.5, 0.6]);
      buckle(s, cells, [0.04, 1.316, 0.61], [1, 0, 0], [0, 1, 0.3], 0.075);
      return;
    }
    band(s, [[0.27, 1.05, 0.38], [0.2, 1.142, 0.42], [0.05, 1.142, 0.52], [-0.03, 1.138, 0.6]], 0.06, 0.01);
    buckle(s, cells, [-0.035, 1.145, 0.61], [-0.08, 0, 0.08], [0, 1, 0], 0.075);
    s.cell = cells.leather;
    band(s, [[-0.27, 1.05, 0.38], [-0.33, 1.075, 0.45], [-0.345, 1.06, 0.7], [-0.35, 0.92, 0.745]], 0.06, 0.01);
  },

  pack(s, cells): void {
    s.bone = SEAT_PAN;
    s.cell = cells.horn;
    for (const [z, x] of [[0.41, 0], [0.622, 0.012]]) bar(s, [x - 0.49, 1.035, z], [x + 0.49, 1.035, z], 0.2, 0.036);
    s.cell = cells.enamel; pad(s, [0, 1.05, 0.515], 0.62, 0.4, 0.085, 0, 0, 4, 4);
    s.bone = SEAT_REST;
    s.cell = cells.horn; bar(s, [-0.46, 1.36, 0.262], [0.46, 1.36, 0.262], 0.15, 0.03, [0, 0.17, 1]);
    s.cell = cells.canvas; pad(s, [0, 1.3, 0.255], 0.6, 0.24, -0.03, Math.PI / 2 - 0.17, 0, 4, 4);
    s.bone = SEAT_PAN;
    for (const x of [-0.24, 0.26]) { s.cell = cells.leather; band(s, [[x, 1.05, 0.24], [x, 1.165, 0.33], [x, 1.15, 0.69], [x, 1.0, 0.75]], 0.055, 0.012, [0, 0.5, -1]); buckle(s, cells, [x, 1.163, 0.52], [0, 0, 1], [0, 1, 0], 0.06); }
  },
};

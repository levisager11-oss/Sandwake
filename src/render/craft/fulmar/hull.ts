// The Fulmar's body: a whaler's boat with wings. Thin strakes of cedar lap over each other from the stem to the tail, painted
// white below and grey above; in front a bird's head with two copper tubes along its bill, through which it tastes the wind.
import { createBody, type Lines } from "../body";
import { buildCage, buildDeck, buildPilot, hingeOf, panes, sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { BEAK, BLADE, BODY, HEAD } from "../joints";
import { bar, tubeThrough } from "../parts";
import { plates, strakes, underWings } from "../plating";
import type { Solid } from "../solid";

const LINES: Lines = [
  // The bill: full up to its hook, which hangs over the shorter lower half.
  [-3.76, 0.012, -0.6, -0.585, -0.615, 2, 2],
  [-3.745, 0.04, -0.5, -0.405, -0.62, 2, 2],
  [-3.69, 0.062, -0.43, -0.32, -0.6, 2, 2],
  [-3.6, 0.078, -0.39, -0.268, -0.535, 2, 2],
  [-3.46, 0.085, -0.375, -0.25, -0.485, 2, 2],
  [-3.25, 0.095, -0.372, -0.242, -0.505, 2.1, 2],
  [-3.0, 0.118, -0.365, -0.213, -0.54, 2.2, 2],
  [-2.78, 0.185, -0.34, -0.13, -0.6, 2.2, 2],
  [-2.45, 0.325, -0.29, 0.0, -0.71, 2.3, 2],
  [-2.0, 0.42, -0.25, 0.1, -0.82, 2.3, 2],
  [-1.45, 0.455, -0.23, 0.18, -0.9, 2.3, 1.95],
  [-0.8, 0.52, -0.22, 0.28, -1.0, 2.3, 1.9],
  [-0.1, 0.585, -0.22, 0.35, -1.08, 2.3, 1.85],
  [0.6, 0.57, -0.21, 0.35, -1.05, 2.3, 1.85],
  [1.3, 0.47, -0.18, 0.28, -0.88, 2.2, 1.9],
  [2.0, 0.335, -0.12, 0.2, -0.62, 2.1, 2],
  [2.7, 0.22, -0.06, 0.13, -0.37, 2, 2],
  [3.4, 0.15, -0.02, 0.1, -0.19, 2, 2],
];
export const FORM = createBody(LINES, -3.8, 3.6);
export const { section, onHull } = FORM;
/** The bill and the collar it moves in; then the planks begin. */
export const LAPS = [-3.76, -2.86, -2.62] as const, PLANKED = { from: -2.62, to: 3.36 } as const;
/** Edges of the strakes on one flank, from the ridge (0) to the keel (half a turn): narrower where the hull bends most. */
export const STRAKES = [0, 0.4, 0.74, 1.05, 1.34, 1.64, 1.96, 2.3, 2.68, Math.PI] as const;

export function lacing(t: number, out: number[]): number[] { return onHull(-0.08 + 1.92 * t, (68 + 12 * t) * Math.PI / 180, 0.02, out); }

export const NECK = [0, -0.18, -0.7] as const, JAW = [0, -0.36, -2.82] as const;
/** The neck bends softly before the shoulders, and the bill moves in its collar. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -2.5) return { bone: HEAD, next: Math.min(1, Math.max(0, (-2.78 - z) / 0.08)) };
  const t = Math.min(1, Math.max(0, (-0.4 - z) / 0.85));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

const HOOPS: Hoops = [[-2.6, 0.18, -0.07, 0.05], [-2.24, 0.285, -0.01, 0.33], [-1.82, 0.335, 0.04, 0.5], [-1.38, 0.33, 0.1, 0.49], [-0.98, 0.29, 0.16, 0.34]];
export const glass = () => panes(HOOPS), LID = hingeOf(HOOPS);
const g = frame();

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  const shade = underWings(-0.4, 1.8);
  s.home(); s.bone = BODY; s.bend = sinking(s, FORM, -2.2, -1.1, 0.62, neckAt); s.shade = 1;
  plates(s, FORM, LAPS, 28, (r) => r ? 0.012 : 0.016, shade, 0.06);
  strakes(s, FORM, PLANKED.from, PLANKED.to, STRAKES, 30, shade);
  // Stem, keel and sternpost: one long timber, scarfed twice.
  for (const [z0, z1] of [[-2.3, -0.7], [-0.78, 0.9], [0.82, 2.5]] as const) FORM.patch(s, z0, z1, () => Math.PI, (u) => 0.1 + 0.05 * Math.sin(Math.PI * u), 0.05, 0.02, 4, 8);
  s.bend = null;
  // Over the bearings a fairing each, drawn out to the rear like the coverts of a folded wing.
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    FORM.patch(s, -0.72, 1.5, (u) => way * (0.8 - 0.16 * u), (u) => 0.32 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * u) ** 0.8) ** 0.75 + 0.012, 0.075, 0.03, 8, 15);
  }
  s.bone = BODY; s.cell = cells.bronze;
  for (const z of [-0.4, 0.4]) FORM.hoop(s, z, 0.055, 0.05, 30);
  FORM.hoop(s, 3.3, 0.09, 0.03, 18);
  s.bone = HEAD; FORM.hoop(s, -2.84, 0.06, 0.026, 20);
  bill(s, cells);
  gear(s, cells);

  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, FORM, HOOPS, 0.95, 0.22, 0.02);
  s.bend = null;
  buildPilot(s, cells, 0.02, 0.05, 0.42);
  s.bone = BODY;
}

/** What makes it a petrel: two tubes side by side, sunk into the ridge of the bill and open to the wind. */
function bill(s: Solid, cells: Cells): void {
  s.bone = BEAK; s.cell = cells.horn; s.shade = 1; s.mirror = false;
  const top = (z: number): number => section(z).top;
  for (const way of [1, -1]) {
    const x = way * 0.036, mouth = -3.34;
    tubeThrough(s, [[x, top(-2.9) - 0.05, -2.9], [x, top(-3.02) - 0.004, -3.02], [x, top(-3.2) + 0.004, -3.18], [x, top(mouth) + 0.004, mouth]], (t) => 0.052 - 0.01 * t, 11);
    // A copper lip at the mouth, cut slanting, and the dark inside it.
    s.cell = cells.bronze;
    aim(g, x, top(mouth) + 0.006, mouth + 0.014, x, top(mouth) - 0.002, mouth - 0.02, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: 0.041 }, { x: 0.004, r: 0.047 }, { x: 0.024, r: 0.046 }, { x: 0.03, r: 0.039 }, { x: 0.026, r: 0.032 }], 12, false);
    s.cell = cells.dark; s.place(g).turned([{ x: 0.0201, r: 0.034 }, { x: 0.02, r: 0.001 }], 10, false); s.cell = cells.horn;
  }
  // Bound on with wire.
  s.cell = cells.steel;
  for (const z of [-2.97, -3.24]) FORM.hoop(s, z, 0.02, 0.005, 16);
}

/** What it takes along at sea: a coil of rope, an oilskin rolled up, a drogue in its sack, and two floats of cork. */
function gear(s: Solid, cells: Cells): void {
  s.bone = BODY; s.mirror = false; s.bend = null; s.shade = 1;
  const y = (z: number): number => section(z).top;
  s.cell = cells.canvas;
  // The coil lies flat behind the glass, four turns on two.
  for (const [r, high] of [[0.15, 0.03], [0.105, 0.03], [0.128, 0.068]] as const) tubeThrough(s, Array.from({ length: 19 }, (_, i) => { const a = i / 18 * Math.PI * 2; return [Math.cos(a) * r, y(0.42) + 0.02 + high, 0.42 + Math.sin(a) * r]; }), () => 0.021, 6);
  s.cell = cells.enamel;
  aim(g, -0.24, y(0.86) + 0.075, 0.86, 0.24, y(0.86) + 0.075, 0.86, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.045 }, { x: 0.02, r: 0.068 }, { x: 0.12, r: 0.066 }, { x: 0.13, r: 0.056 }, { x: 0.15, r: 0.056 }, { x: 0.16, r: 0.07 }, { x: 0.32, r: 0.07 }, { x: 0.33, r: 0.056 }, { x: 0.35, r: 0.056 }, { x: 0.36, r: 0.066 }, { x: 0.46, r: 0.068 }, { x: 0.48, r: 0.045 }], 10);
  s.cell = cells.leather;
  for (const x of [-0.1, 0.1]) { bar(s, [x, y(0.86) + 0.13, 0.8], [x, y(0.86) + 0.13, 0.92], 0.034, 0.01); for (const z of [0.76, 0.96]) bar(s, [x, y(0.86) + 0.13, z > 0.86 ? 0.92 : 0.8], [x, y(0.86) - 0.02, z], 0.034, 0.01, [1, 0, 0]); }
  s.cell = cells.horn;
  for (const way of [1, -1]) { aim(g, way * 0.13, y(1.3) - 0.01, 1.16, way * 0.105, y(1.5) - 0.01, 1.44, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.03 }, { x: 0.02, r: 0.056 }, { x: 0.24, r: 0.056 }, { x: 0.27, r: 0.03 }], 9); }
  s.place(place(g, 0, 0, 0));
}

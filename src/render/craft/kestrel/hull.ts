// The Kestrel's body: a round head close to the shoulders, a short hooked bill, a breast like a fist, and hardly anything behind it. Its
// back is shingled: thin tongues of steamed wood in rows, each lying over the gap between two of the next, as a falcon's feathers do.
import { createBody, type Lines } from "../body";
import { buildCage, buildDeck, buildPilot, hingeOf, panes, sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { BLADE, BODY, HEAD } from "../joints";
import { plates, shingles, stringers, underWings } from "../plating";
import type { Solid } from "../solid";

const LINES: Lines = [
  // The bill: short, and bent down to a point from its root on.
  [-2.66, 0.01, -0.565, -0.557, -0.573, 2, 2],
  [-2.645, 0.032, -0.48, -0.385, -0.565, 2, 2],
  [-2.58, 0.06, -0.39, -0.262, -0.478, 2, 2],
  [-2.46, 0.093, -0.338, -0.17, -0.452, 2, 2],
  [-2.32, 0.14, -0.31, -0.1, -0.465, 2.1, 2],
  [-2.14, 0.245, -0.27, -0.02, -0.52, 2.2, 2],
  [-1.86, 0.36, -0.22, 0.07, -0.61, 2.3, 2],
  [-1.46, 0.425, -0.19, 0.145, -0.69, 2.3, 1.95],
  [-1.02, 0.45, -0.18, 0.205, -0.765, 2.4, 1.9],
  [-0.5, 0.52, -0.175, 0.3, -0.89, 2.4, 1.85],
  [0.02, 0.54, -0.165, 0.33, -0.92, 2.4, 1.85],
  [0.52, 0.455, -0.14, 0.275, -0.76, 2.3, 1.9],
  [0.98, 0.325, -0.1, 0.195, -0.52, 2.2, 2],
  [1.42, 0.225, -0.06, 0.13, -0.315, 2.1, 2],
  [1.82, 0.165, -0.03, 0.1, -0.2, 2, 2],
  [2.2, 0.14, -0.01, 0.088, -0.155, 2, 2],
];
export const FORM = createBody(LINES, -2.74, 2.36);
export const { section, onHull } = FORM;
/** The bill and its collar; then rows of shingles as far as the waist; then cloth over laths. */
export const LAPS = [-2.66, -2.27, -2.1] as const, SHINGLED = { from: -2.1, to: 1.16, rows: 11, across: 13 } as const, BOOM = { from: 1.1, to: 2.16, stringers: 9 } as const;

export function lacing(t: number, out: number[]): number[] { return onHull(-0.12 + 1.42 * t, (74 + 9 * t) * Math.PI / 180, 0.02, out); }

export const NECK = [0, -0.12, -0.62] as const, JAW = [0, -0.27, -2.24] as const;
/** The head turns on a short neck, two rows of shingles before the shoulders, and the bill moves in its collar. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -1.98) return { bone: HEAD, next: Math.min(1, Math.max(0, (-2.2 - z) / 0.07)) };
  const t = Math.min(1, Math.max(0, (-0.4 - z) / 0.5));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

const HOOPS: Hoops = [[-2.1, 0.15, -0.04, 0.05], [-1.8, 0.265, 0.03, 0.3], [-1.42, 0.325, 0.08, 0.45], [-1.02, 0.315, 0.13, 0.43], [-0.66, 0.27, 0.2, 0.28]];
export const glass = () => panes(HOOPS), LID = hingeOf(HOOPS);

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  const shade = underWings(-0.4, 1.35);
  s.home(); s.bone = BODY; s.bend = sinking(s, FORM, -1.8, -0.78, 0.66, neckAt); s.shade = 1;
  plates(s, FORM, LAPS, 28, (r) => r ? 0.012 : 0.014, shade, 0.06);
  shingles(s, FORM, SHINGLED, shade);
  stringers(s, FORM, BOOM.from, BOOM.to, BOOM.stringers, 7, shade, 0.02);
  // A breastbone of ash.
  for (const [z0, z1] of [[-1.1, -0.3], [-0.38, 0.62]] as const) FORM.patch(s, z0, z1, () => Math.PI, (u) => 0.1 + 0.05 * Math.sin(Math.PI * u), 0.05, 0.025, 5, 7);
  s.bend = null;
  // Over each bearing three long tongues, one over the other: the coverts of a folded wing. The arm lifts them.
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    for (const [z0, z1, a, wide, high] of [[-0.5, 1.12, 0.94, 0.2, 0.05], [-0.56, 0.92, 0.72, 0.2, 0.072], [-0.6, 0.66, 0.5, 0.18, 0.094]] as const)
      FORM.patch(s, z0, z1, (u) => way * (a - 0.1 * u), (u) => wide * Math.sin(Math.PI * Math.min(1, 0.24 + 0.76 * u) ** 0.8) ** 0.7 + 0.01, high, 0.022, 6, 12, 0.012);
  }
  s.bone = BODY; s.cell = cells.bronze;
  for (const z of [-0.42, 0.24]) FORM.hoop(s, z, 0.055, 0.046, 28);
  FORM.hoop(s, 2.08, 0.07, 0.024, 16);
  s.bone = HEAD; FORM.hoop(s, -2.25, 0.045, 0.02, 20);

  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, FORM, HOOPS, 0.72, 0.22, 0.012);
  s.bend = null;
  buildPilot(s, cells, -0.09, 0.27, 0.36);
  s.bone = BODY;
}

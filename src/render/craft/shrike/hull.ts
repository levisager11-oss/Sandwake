// The Shrike's body: a fighter's, all chest and shoulders. A big head sits straight on them with a hooked
// beak and a brow over the glass; behind the wings there is little more than what holds the tail.
import { createBody, type Lines } from "../body";
import { buildCage, buildDeck, buildPilot, hingeOf, panes, sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { BLADE, BODY, HEAD } from "../joints";
import { plates, stringers, underWings } from "../plating";
import type { Solid } from "../solid";

const LINES: Lines = [
  [-3.44, 0.012, -0.77, -0.76, -0.78, 2, 2],
  [-3.41, 0.036, -0.6, -0.43, -0.76, 2, 2],
  [-3.28, 0.085, -0.42, -0.25, -0.58, 2, 2],
  [-3.04, 0.145, -0.33, -0.13, -0.48, 2.1, 2],
  [-2.74, 0.215, -0.28, -0.05, -0.5, 2.2, 2],
  [-2.42, 0.35, -0.24, 0.03, -0.58, 2.3, 2],
  [-1.95, 0.47, -0.22, 0.13, -0.67, 2.4, 1.95],
  [-1.45, 0.52, -0.21, 0.22, -0.78, 2.4, 1.9],
  [-0.95, 0.61, -0.21, 0.34, -0.98, 2.5, 1.85],
  [-0.4, 0.76, -0.21, 0.52, -1.24, 2.6, 1.75],
  [0.12, 0.76, -0.2, 0.57, -1.27, 2.6, 1.75],
  [0.65, 0.6, -0.17, 0.46, -1.02, 2.4, 1.85],
  [1.15, 0.42, -0.12, 0.32, -0.7, 2.2, 1.9],
  [1.65, 0.28, -0.07, 0.21, -0.43, 2.1, 2],
  [2.1, 0.2, -0.03, 0.14, -0.26, 2, 2],
  [2.45, 0.165, -0.01, 0.12, -0.19, 2, 2],
];
export const FORM = createBody(LINES, -3.5, 2.6);
export const { section, onHull } = FORM;
export const LAPS = [-3.44, -2.72, -1.95, -1.12, -0.5, 0.3, 0.95] as const;
export const BOOM = { from: 0.95, to: 2.4, stringers: 10 } as const;

export function lacing(t: number, out: number[]): number[] { return onHull(0.02 + 1.9 * t, (74 + 10 * t) * Math.PI / 180, 0.015, out); }

export const NECK = [0, -0.16, -0.95] as const, JAW = [0, -0.34, -2.72] as const;
/** Hardly any neck: the head turns in two rows of plates right before the shoulders. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -2.3) return { bone: HEAD, next: Math.min(1, Math.max(0, (-2.68 - z) / 0.08)) };
  const t = Math.min(1, Math.max(0, (-0.7 - z) / 0.5));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

const HOOPS: Hoops = [[-2.5, 0.2, -0.02, 0.05], [-2.16, 0.33, 0.06, 0.3], [-1.74, 0.385, 0.11, 0.46], [-1.3, 0.37, 0.17, 0.47], [-0.94, 0.34, 0.24, 0.36]];
export const glass = () => panes(HOOPS), LID = hingeOf(HOOPS);

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  const shade = underWings(-0.5, 1.9);
  s.home(); s.bone = BODY; s.bend = sinking(s, FORM, -2.16, -1.08, 0.69, neckAt); s.shade = 1;
  plates(s, FORM, LAPS, 32, (r) => r < 1 ? 0.008 : 0.032, shade, 0.17);
  stringers(s, FORM, BOOM.from, BOOM.to, BOOM.stringers, 8, shade, 0.026);
  // A breastbone as deep as that of a pigeon: here pull the rams of an aircraft twice its size.
  for (const [z0, z1] of [[-1.35, -0.4], [-0.48, 0.55], [0.48, 1.2]] as const) FORM.patch(s, z0, z1, () => Math.PI, () => 0.13, 0.06, 0.03, 5, 7);
  s.bend = null;
  // The shoulders: two shields each side, one over the other, that stand higher than the back between them.
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    FORM.patch(s, -0.82, 1.15, (u) => way * (0.8 - 0.12 * u), (u) => 0.4 * Math.sin(Math.PI * Math.min(1, 0.22 + 0.78 * u) ** 0.8) ** 0.65 + 0.012, 0.1, 0.05, 8, 15, 0.05);
    FORM.patch(s, -0.7, 0.35, (u) => way * (0.98 - 0.1 * u), (u) => 0.24 * Math.sin(Math.PI * Math.min(1, 0.25 + 0.75 * u) ** 0.9) ** 0.7 + 0.012, 0.17, 0.05, 6, 9, 0.035);
  }
  s.bone = BODY; s.cell = cells.bronze;
  for (const z of [-0.42, 0.34]) FORM.hoop(s, z, 0.11, 0.08, 30);
  s.cell = cells.steel; FORM.hoop(s, 2.32, 0.1, 0.03, 18);
  s.bone = HEAD; FORM.hoop(s, -2.74, 0.07, 0.028, 20);
  // The brow: a heavy visor over the front panes, drawn back along the sills.
  s.cell = cells.dark;
  for (const way of [1, -1]) FORM.patch(s, -2.78, -0.98, (u) => way * (0.78 + 0.14 * u), (u) => 0.03 + 0.17 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * u)) ** 0.7, 0.055, 0.045, 5, 11, 0.03, true);

  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, FORM, HOOPS, 0.85, 0.24, 0.05);
  s.bend = null;
  buildPilot(s, cells, 0.01, 0.0, 0.5);
  s.bone = BODY;
}

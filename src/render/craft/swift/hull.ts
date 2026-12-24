// The Swift's body: a slim drop of lacquered plates in front, behind it dark silk over ash stringers.
import { createBody, type Lines } from "../body";
import { buildCage, buildDeck, buildPilot, hingeOf, panes, sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { BLADE, BODY, HEAD } from "../joints";
import { plates, stringers, underWings } from "../plating";
import type { Solid } from "../solid";

const LINES: Lines = [
  [-2.3, 0.012, -0.17, -0.158, -0.182, 2, 2],
  [-2.16, 0.085, -0.17, -0.09, -0.24, 2, 2],
  [-1.92, 0.19, -0.16, 0.005, -0.335, 2.1, 2],
  [-1.55, 0.285, -0.15, 0.095, -0.45, 2.2, 2],
  [-1.1, 0.345, -0.14, 0.165, -0.545, 2.3, 1.95],
  [-0.6, 0.39, -0.13, 0.22, -0.62, 2.3, 1.9],
  [-0.1, 0.41, -0.13, 0.25, -0.65, 2.3, 1.9],
  [0.4, 0.375, -0.12, 0.235, -0.6, 2.2, 1.9],
  [0.9, 0.295, -0.09, 0.185, -0.46, 2.1, 2],
  [1.4, 0.2, -0.06, 0.125, -0.29, 2, 2],
  [1.8, 0.135, -0.04, 0.085, -0.18, 2, 2],
  [2.1, 0.105, -0.03, 0.07, -0.135, 2, 2],
];
export const FORM = createBody(LINES, -2.35, 2.25);
export const { section, onHull } = FORM;
export const LAPS = [-2.3, -1.98, -1.3, -0.5, 0.3] as const;
export const BOOM = { from: 0.3, to: 2.06, stringers: 12 } as const;

export function lacing(t: number, out: number[]): number[] { return onHull(-0.1 + 1.5 * t, (76 + 8 * t) * Math.PI / 180, 0.01, out); }

export const NECK = [0, -0.1, -0.5] as const;
/** The head hardly moves on its own: it bends in the plates before the shoulders. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  const t = Math.min(1, Math.max(0, (-0.3 - z) / 0.45));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

const HOOPS: Hoops = [[-1.74, 0.11, 0.03, 0.05], [-1.42, 0.21, 0.08, 0.24], [-1.02, 0.255, 0.13, 0.35], [-0.6, 0.21, 0.19, 0.25]];
export const glass = () => panes(HOOPS), LID = hingeOf(HOOPS);

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  const shade = underWings(-0.4, 1.4);
  s.home(); s.bone = BODY; s.bend = sinking(s, FORM, -1.68, -0.72, 0.69, neckAt); s.shade = 1;
  plates(s, FORM, LAPS, 32, (r) => r < 1 ? 0.006 : 0.018, shade, 0.14);
  stringers(s, FORM, BOOM.from, BOOM.to, BOOM.stringers, 10, shade, 0.022);
  // A low keel under the shoulders takes the pull of the rams.
  FORM.patch(s, -0.75, 0.5, () => Math.PI, () => 0.13, 0.03, 0.02, 5, 10);
  s.bend = null;
  // Shoulder plates, drawn out to a point like folded wing coverts.
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    FORM.patch(s, -0.55, 1.05, (u) => way * (0.8 - 0.22 * u), (u) => 0.34 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * u) ** 0.85) ** 0.75 + 0.012, 0.045, 0.02, 7, 14);
  }
  s.bone = BODY; s.cell = cells.bronze;
  for (const z of [-0.36, 0.2]) FORM.hoop(s, z, 0.06, 0.042, 28);
  FORM.hoop(s, 1.98, 0.06, 0.02, 16);
  s.bone = HEAD;
  FORM.hoop(s, -1.97, 0.035, 0.014, 20);
  // Two round lamps, where a bird has its eyes.
  for (const way of [1, -1]) {
    s.cell = cells.bronze;
    FORM.patch(s.home(), -1.86, -1.68, () => way * 1.12, (u) => 0.02 + 0.3 * Math.sqrt(Math.max(0, 1 - (2 * u - 1) ** 2)), 0.018, 0, 6, 6, 0.008, true);
  }

  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, FORM, HOOPS, 0.62, 0.22);
  s.bend = null;
  buildPilot(s, cells, -0.235, 0.42, 0.3);
  s.bone = BODY;
}

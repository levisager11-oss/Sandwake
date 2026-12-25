// The Lammer's body: a barge of old planks with a vulture's head, canvas over ribs behind, a keel to hang loads on.
import { createBody, type Lines } from "../body";
import { buildCage, buildDeck, buildPilot, hingeOf, panes, sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { BLADE, BODY, HEAD } from "../joints";
import { bar } from "../parts";
import { plates, stringers, underWings } from "../plating";
import type { Solid } from "../solid";

const LINES: Lines = [
  [-5.12, 0.02, -1.06, -1.04, -1.08, 2, 2],
  [-5.02, 0.075, -0.9, -0.76, -1.08, 2, 2],
  [-4.78, 0.135, -0.7, -0.48, -0.98, 2, 2],
  [-4.42, 0.19, -0.58, -0.3, -0.88, 2.1, 2],
  [-4.05, 0.34, -0.48, -0.08, -0.93, 2.2, 2],
  [-3.55, 0.5, -0.4, 0.1, -1.05, 2.3, 2],
  [-2.9, 0.6, -0.37, 0.25, -1.24, 2.4, 1.95],
  [-2.1, 0.7, -0.37, 0.37, -1.5, 2.4, 1.9],
  [-1.3, 0.88, -0.39, 0.53, -1.84, 2.5, 1.85],
  [-0.4, 1.07, -0.42, 0.67, -2.12, 2.5, 1.8],
  [0.6, 1.1, -0.42, 0.69, -2.15, 2.5, 1.8],
  [1.6, 0.93, -0.36, 0.59, -1.84, 2.4, 1.85],
  [2.5, 0.7, -0.28, 0.45, -1.36, 2.3, 1.9],
  [3.4, 0.5, -0.2, 0.33, -0.92, 2.1, 2],
  [4.3, 0.37, -0.14, 0.23, -0.6, 2, 2],
  [5.3, 0.3, -0.1, 0.17, -0.42, 2, 2],
];
export const FORM = createBody(LINES, -5.2, 5.5);
export const { section, onHull } = FORM;
export const LAPS = [-5.12, -4.3, -3.3, -2.05, -0.7, 0.75, 2.0] as const;
export const BOOM = { from: 2.0, to: 5.2, stringers: 10 } as const;

export function lacing(t: number, out: number[]): number[] { return onHull(0.1 + 3.5 * t, (78 + 8 * t) * Math.PI / 180, 0.02, out); }

export const NECK = [0, -0.3, -1.5] as const, JAW = [0, -0.6, -4.3] as const;
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -3.8) return { bone: HEAD, next: Math.min(1, Math.max(0, (-4.22 - z) / 0.1)) };
  const t = Math.min(1, Math.max(0, (-0.75 - z) / 1.5));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

const HOOPS: Hoops = [[-3.72, 0.17, 0.04, 0.05], [-3.28, 0.32, 0.12, 0.42], [-2.78, 0.41, 0.2, 0.62], [-2.24, 0.41, 0.28, 0.6], [-1.78, 0.36, 0.34, 0.44]];
export const glass = () => panes(HOOPS), LID = hingeOf(HOOPS);
const g = frame();

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  const shade = underWings(-0.8, 4);
  s.home(); s.bone = BODY; s.bend = sinking(s, FORM, -3.2, -2.05, 0.49, neckAt); s.shade = 1;
  plates(s, FORM, LAPS, 32, (r) => r < 1 ? 0.015 : 0.05, shade, 0.34);
  stringers(s, FORM, BOOM.from, BOOM.to, BOOM.stringers, 10, shade, 0.05);
  // The keel: three baulks scarfed into each other, shod with iron, that carry whatever hangs below.
  for (const [z0, z1] of [[-2.3, -0.75], [-0.85, 0.95], [0.85, 2.5]] as const) FORM.patch(s, z0, z1, () => Math.PI, () => 0.16, 0.13, 0.03, 5, 8);
  s.bend = null; s.cell = cells.steel;
  for (const z of [-1.55, -0.8, 0.05, 0.9, 1.75]) { const b = section(z).bot; s.place(place(g, 0, b - 0.1, z)).block(0.4, 0.16, 0.1, 0.02); }

  // Shoulders: broad shields over the bearings, and across the back the beam that takes the pull of both wings.
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    FORM.patch(s, -1.0, 2.3, (u) => way * (0.8 - 0.14 * u), (u) => 0.36 * Math.sin(Math.PI * Math.min(1, 0.18 + 0.82 * u) ** 0.8) ** 0.7 + 0.012, 0.11, 0.05, 8, 14);
  }
  s.bone = BODY; s.cell = cells.bronze;
  for (const z of [-0.62, 0.62]) FORM.hoop(s, z, 0.17, 0.12, 30);
  s.cell = cells.horn;
  aim(g, -0.98, 0.94, 0, 0.98, 0.94, 0, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.1 }, { x: 0.04, r: 0.13, q: 0.15 }, { x: 0.98, r: 0.16, q: 0.18 }, { x: 1.92, r: 0.13, q: 0.15 }, { x: 1.96, r: 0.1 }], 9);
  s.cell = cells.canvas;
  for (const x of [0.32, 0.72, 1.24, 1.64]) s.place(g).turned([{ x: x - 0.09, r: 0.155, q: 0.175 }, { x: x - 0.07, r: 0.178, q: 0.198 }, { x: x + 0.07, r: 0.178, q: 0.198 }, { x: x + 0.09, r: 0.155, q: 0.175 }], 9, false);
  s.cell = cells.bronze;
  for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.5]) bar(s, [x, 0.92, z * 0.1], [x * 0.95, 0.52, z], 0.09, 0.09, [1, 0, 0]);
  s.cell = cells.steel; FORM.hoop(s, 5.1, 0.16, 0.05, 20);
  s.bone = HEAD; FORM.hoop(s, -4.28, 0.1, 0.04, 20);
  // Brows over the eyes: they give it its look.
  for (const way of [1, -1]) {
    s.cell = cells.bronze;
    FORM.patch(s.home(), -4.12, -3.5, (u) => way * (1.16 - 0.14 * u), (u) => 0.03 + 0.17 * Math.sin(Math.PI * Math.min(1, 0.12 + u)) ** 0.8, 0.05, 0.02, 5, 7, 0.02, true);
  }
  // What a long life leaves on a back: a rolled tarpaulin, blankets, a water skin.
  s.bone = BODY;
  const roll = (x: number, y: number, z: number, long: number, r: number, along: boolean): void => {
    aim(g, x, y, z, along ? x : x + 1, y, along ? z + 1 : z, 0, 1, 0);
    s.place(g).turned([{ x: -long / 2, r: r * 0.7 }, { x: -long / 2 + 0.04, r }, { x: -long / 4, r: r * 0.9 }, { x: 0, r }, { x: long / 4, r: r * 0.9 }, { x: long / 2 - 0.04, r }, { x: long / 2, r: r * 0.7 }], 9);
  };
  s.cell = cells.canvas; roll(0, 0.83, 1.12, 1.05, 0.16, false); roll(0.14, 0.72, 1.98, 0.8, 0.12, true); roll(-0.14, 0.71, 2.0, 0.7, 0.11, true);
  s.cell = cells.leather; roll(0, 0.79, 1.46, 0.7, 0.12, false);

  buildCage(s, cells, HOOPS);
  s.bend = neckAt;
  buildDeck(s, FORM, HOOPS, 1.3, 0.21, 0.09);
  s.bend = null;
  buildPilot(s, cells, 0.13, -1.05, 0.46);
  s.bone = BODY;
}

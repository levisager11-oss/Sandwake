// The body: a deep-chested hull of lapped plates that narrows to a waist and a slim boom.
import { createBody, type Lines } from "../body";
import { sinking, type Hoops } from "../canopy";
import type { Cells } from "../cells";
import { BLADE, BODY, HEAD } from "../joints";
import { plates, stringers, underWings } from "../plating";
import type { Solid } from "../solid";

// z, half width, belt, top, bottom, squareness above and below. The beak hangs a little, the chest
// is deepest under the shoulders, the back is flat enough to work on.
const LINES: Lines = [
  [-4.15, 0.012, -0.46, -0.448, -0.472, 2, 2],
  [-3.7, 0.052, -0.43, -0.372, -0.495, 2, 2],
  [-3.25, 0.098, -0.39, -0.295, -0.535, 2.1, 2],
  [-2.92, 0.165, -0.35, -0.19, -0.605, 2.2, 2],
  [-2.6, 0.29, -0.28, -0.03, -0.74, 2.3, 2],
  [-2.15, 0.415, -0.24, 0.07, -0.88, 2.4, 1.95],
  [-1.65, 0.46, -0.22, 0.15, -0.98, 2.4, 1.9],
  [-1.2, 0.47, -0.22, 0.22, -1.08, 2.4, 1.85],
  [-0.75, 0.545, -0.24, 0.32, -1.27, 2.4, 1.8],
  [-0.2, 0.665, -0.26, 0.43, -1.47, 2.4, 1.75],
  [0.35, 0.67, -0.26, 0.45, -1.48, 2.4, 1.75],
  [0.95, 0.565, -0.22, 0.38, -1.25, 2.3, 1.8],
  [1.5, 0.42, -0.17, 0.28, -0.90, 2.2, 1.9],
  [2.05, 0.31, -0.13, 0.195, -0.62, 2.1, 2],
  [2.6, 0.235, -0.10, 0.13, -0.43, 2, 2],
  [3.1, 0.19, -0.075, 0.095, -0.30, 2, 2],
  [3.55, 0.165, -0.06, 0.08, -0.23, 2, 2],
];

export const BODY_FORM = createBody(LINES, -4.2, 3.8);
export const { section, onHull, hullU, hullV, patch, hoop } = BODY_FORM;

/** Where the skin of the wing is laced to the body, from the shoulder to the waist (t 0 to 1). */
export function lacing(t: number, out: number[]): number[] {
  const z = 0.05 + t * 2.3;
  onHull(z, (80 + 8 * t) * Math.PI / 180, 0.015, out);
  return out;
}

/** The vents of the drive, high on the flank behind the shoulder: where gill plate `g` is hinged. */
export const gillAt = (g: number): { z: number; angle: number; half: number } => ({ z: 0.6 + g * 0.18, angle: 1.24 - 0.03 * g, half: 0.25 + 0.015 * g });

/** Where one row of plates ends and the next slips under it. */
export const LAPS = [-4.15, -3.42, -2.92, -1.95, -0.98, -0.36, 0.5, 1.08, 1.62] as const;
/** The boom behind the last plates: cloth over lengthwise stringers, from here to the tail. */
export const BOOM = { from: 1.62, to: 3.55, stringers: 10 } as const;

/** Where the neck turns: between the plates in front of the shoulders. And where the beak sits. */
export const NECK = { x: 0, y: -0.2, z: -0.62 }, JAW = { x: 0, y: -0.36, z: -2.9 };
/** The neck bends evenly over two rows of plates, and the beak moves in its collar. */
export function neckAt(_: number, z: number): { bone: number; next: number } {
  if (z < -2.5) return { bone: HEAD, next: Math.min(1, Math.max(0, (-2.86 - z) / 0.08)) };
  const t = Math.min(1, Math.max(0, (-0.34 - z) / 0.72));
  return { bone: BODY, next: t * t * (3 - 2 * t) };
}

/** Hoops of the canopy: z, half width at the sill, height of the sill, height of the glass. */
export const HOOPS: Hoops = [
  [-2.86, 0.15, -0.12, 0.05],
  [-2.42, 0.285, -0.01, 0.36],
  [-1.93, 0.35, 0.03, 0.58],
  [-1.43, 0.36, 0.08, 0.60],
  [-0.98, 0.345, 0.13, 0.48],
];
const shadeAt = underWings(-0.4, 2.6);

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  s.home();
  s.bone = BODY;
  s.bend = sinking(s, BODY_FORM, -2.16, -1.1, 0.69, neckAt);
  s.shade = 1;

  // Plates lap from nose to tail like feathers.
  plates(s, BODY_FORM, LAPS, 32, (r) => r < 2 ? 0.012 : 0.034, shadeAt);
  // The boom is ribbed lengthwise only, so that it stays the back of a bird and never becomes the ringed body of an insect.
  stringers(s, BODY_FORM, BOOM.from, BOOM.to, BOOM.stringers, 10, shadeAt);

  // The backbone: scutes riding on each other down to the waist.
  const bones = 7;
  for (let k = 0; k < bones; k++) {
    const t = k / bones, z0 = -0.36 + 2.1 * t, half = 0.19 - 0.075 * t;
    patch(s, z0, z0 + 0.43 - 0.06 * t, () => 0, (u) => half * (1 - 0.62 * u ** 3.2) / section(z0).w, 0.026 + 0.05 * (1 - t), 0.035, 8, 8, 0.035);
  }

  // Shoulder blades: two long plates over the bearings, the strongest shape seen from behind.
  s.bend = null;
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE;
    patch(s, -0.62, 1.62, (u) => way * (0.74 - 0.12 * u + 0.1 * u * u), (u) => 0.36 * Math.sin(Math.PI * Math.min(1, 0.16 + 0.84 * u) ** 0.8) ** 0.7 + 0.012,
      0.075, 0.03, 10, 18);
  }
  // The keel: a breastbone that takes the pull of the rams.
  s.bone = BODY; s.bend = neckAt;
  for (const [z0, z1] of [[-1.5, -0.55], [-0.62, 0.5], [0.42, 1.35]] as const) {
    patch(s, z0, z1, () => Math.PI, () => 0.13, 0.05, 0.03, 6, 8);
  }

  s.bend = null;
  // The yoke: two cast hoops round the chest that carry the shoulder bearings.
  s.cell = cells.bronze;
  for (const [z, w] of [[-0.36, 0.11], [0.36, 0.11]] as const) hoop(s, z, w, 0.075, 32);
  s.cell = cells.steel;
  hoop(s, 3.5, 0.1, 0.035, 20);
  s.bone = HEAD;
  hoop(s, -2.92, 0.07, 0.03, 20);
  s.bone = BODY;
}

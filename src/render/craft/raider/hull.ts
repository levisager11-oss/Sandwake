// The raider's body: a keel, a backbone and a cage of iron ribs with a few plates and hides hung on it.
// Whoever flies it sits bent over on its back, in the open. In front the hooked ram, and under it the lamp.
import { createBody, type Lines } from "../body";
import { buildPilot } from "../canopy";
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { BLADE, BODY, LAMP as LAMP_JOINT, LOOK } from "../joints";
import { bar } from "../parts";
import type { Solid } from "../solid";

const LINES: Lines = [
  [-2.7, 0.08, 0.04, 0.12, -0.05, 2, 2],
  [-2.3, 0.2, 0.0, 0.2, -0.24, 2.1, 2],
  [-1.8, 0.33, -0.05, 0.28, -0.46, 2.2, 1.9],
  [-1.2, 0.42, -0.08, 0.36, -0.66, 2.3, 1.8],
  [-0.5, 0.5, -0.08, 0.5, -0.84, 2.4, 1.7],
  [0.1, 0.52, -0.06, 0.6, -0.88, 2.4, 1.7],
  [0.7, 0.44, -0.03, 0.52, -0.74, 2.3, 1.8],
  [1.3, 0.31, 0.01, 0.38, -0.5, 2.1, 1.9],
  [1.9, 0.2, 0.04, 0.26, -0.27, 2, 2],
  [2.5, 0.13, 0.06, 0.18, -0.08, 2, 2],
  [2.9, 0.1, 0.06, 0.15, -0.03, 2, 2],
];
export const FORM = createBody(LINES, -2.8, 3);
export const { section, onHull } = FORM;
export function lacing(t: number, out: number[]): number[] { return onHull(0.1 + 1.55 * t, (70 + 14 * t) * Math.PI / 180, 0.02, out); }
/** Where the lamp hangs. (The glow in the air is drawn at the same place, see render/darts.ts.) */
export const LAMP = [0, -0.35, -3.4] as const;

const g = frame();
/** A blade along a bent line in the ship's middle: half as thick as `thick`, half as high as `high` at a share of its length. */
function blade(s: Solid, line: readonly (readonly [number, number])[], thick: (t: number) => number, high: (t: number) => number, sides = 6): void {
  const n = line.length - 1, uv = s.home().spread(sides, n, 1.6, 0.6);
  s.sheet(sides, n, (i, k, out) => {
    const [z, y] = line[k], a = line[Math.max(0, k - 1)], b = line[Math.min(n, k + 1)], dz = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dz, dy) || 1;
    const t = i / sides * Math.PI * 2, c = Math.cos(t) * high(k / n), d = Math.sin(t) * thick(k / n);
    out[0] = d; out[1] = y + dz / l * c; out[2] = z - dy / l * c;
  }, uv, false, undefined, (i) => (i % 3 === 0 ? 0.7 : 0.1));
}

export function buildHull(s: Solid, cells: Cells, side: (left: number) => number): void {
  s.home(); s.bone = BODY; s.bend = null; s.shade = 1; s.glow = 0;
  // What stands in the lamp's light shows it, less with the square of the way.
  const lit = (x: number, y: number, z: number): number => 0.72 / (1 + 2.6 * (x * x + (y - LAMP[1]) ** 2 + (z - LAMP[2]) ** 2));
  s.glow = lit;
  // The keel, black with soot, and the drive in it: a narrow core inside the cage.
  s.cell = cells.dark; s.shade = 0.7;
  s.sheet(12, 9, (i, j, out) => { onHull(-2.6 + 5.3 * j / 9, (i / 12 - 0.5) * Math.PI * 2, 0, out); out[0] *= 0.62; out[1] = -0.05 + (out[1] + 0.05) * 0.74; }, s.home().spread(12, 9, 1.6, 1.2), true);
  s.shade = 1;
  // Ribs of the cage, bent by hand and set at uneven distances.
  s.cell = cells.bronze;
  for (const [z, w] of [[-2.2, 0.07], [-1.66, 0.06], [-1.05, 0.07], [-0.45, 0.11], [0.5, 0.11], [1.02, 0.06], [1.62, 0.06], [2.24, 0.06]] as const) FORM.hoop(s, z, w, 0.05, 16);
  // Plates and hides that are left: none has its counterpart on the other side.
  for (const [z0, z1, mid, half] of [[-2.35, -1.5, 0.6, 0.55], [-2.2, -1.1, -1.0, 0.5], [-1.2, -0.3, 1.5, 0.45], [-1.7, -0.6, 2.7, 0.5], [0.45, 1.5, -1.5, 0.5], [-0.3, 0.6, -2.5, 0.5], [0.9, 1.9, 0.7, 0.5], [0.2, 1.1, 2.4, 0.45]] as const)
    FORM.patch(s, z0, z1, (u) => mid + 0.12 * u, (u) => half * (1 - 0.3 * u * u), 0.035, 0.05, 4, 4);
  // Backbone and shoulders: a hump of iron, spined.
  FORM.patch(s, -1.0, 2.5, () => 0, (u) => 0.32 * (1 - 0.6 * u), 0.05, 0.04, 4, 10, 0.05);
  s.cell = cells.steel;
  for (let k = 0; k < 7; k++) { const z = -0.55 + 0.43 * k, y = section(z).top + 0.08, h = 0.34 - 0.03 * k; aim(g, 0, y, z, 0, y + h, z + h * 0.9, 1, 0, 0); s.place(g).turned([{ x: 0, r: 0.05, q: 0.035 }, { x: h * 1.35, r: 0.006 }], 5, false); }
  for (const way of [1, -1]) {
    s.bone = side(way > 0 ? 0 : 1) + BLADE; s.cell = cells.bronze;
    FORM.patch(s, -0.75, 1.0, (u) => way * (0.82 - 0.1 * u), (u) => 0.42 * Math.sin(Math.PI * Math.min(1, 0.2 + 0.8 * u) ** 0.8) ** 0.7 + 0.02, 0.1, 0.05, 5, 8, 0.05);
  }
  s.bone = BODY;

  // The ram: a beam like the beak of something that has died long ago, hooked, with a second hook looking back.
  s.cell = cells.steel;
  blade(s, [[-1.5, 0.2], [-2.2, 0.27], [-2.9, 0.3], [-3.6, 0.25], [-4.25, 0.08], [-4.75, -0.24], [-5.08, -0.68], [-5.2, -1.18], [-5.14, -1.55]], (t) => 0.1 * (1 - t) ** 0.6 + 0.012, (t) => (0.13 + 0.12 * Math.sin(Math.PI * Math.min(1, t * 1.35)) ** 2) * (1 - t ** 5) + 0.01, 8);
  blade(s, [[-4.0, 0.16], [-4.12, 0.45], [-4.02, 0.72], [-3.78, 0.9]], (t) => 0.055 * (1 - t) + 0.008, (t) => 0.12 * (1 - t) + 0.01, 6);
  s.cell = cells.bronze;
  for (const z of [-2.35, -2.95, -3.75]) s.place(place(g, 0, z < -3.5 ? 0.21 : 0.28, z)).block(0.3, 0.42, 0.11, 0.02);
  // Two stays from the ram's middle back to the flanks.
  for (const way of [1, -1]) bar(s, [way * 0.06, 0.12, -3.5], [way * 0.34, -0.3, -1.62], 0.045, 0.045);

  // The lamp in its cage, hung on a hook.
  const [x, y, z] = LAMP;
  s.cell = cells.steel;
  bar(s, [x, y + 0.24, z], [x, 0.14, z], 0.035, 0.035);
  s.bone = LAMP_JOINT;
  aim(g, 0, -0.2, 0, 0, 0.26, 0, 1, 0, 0);
  s.cell = cells.enamel; s.glow = 1;
  s.place(g).turned([{ x: 0.08, r: 0.04 }, { x: 0.12, r: 0.085 }, { x: 0.2, r: 0.105 }, { x: 0.27, r: 0.085 }, { x: 0.31, r: 0.04 }], 9);
  s.cell = cells.steel; s.glow = 0.5;
  s.place(g).turned([{ x: -0.06, r: 0.05 }, { x: 0, r: 0.12 }, { x: 0.1, r: 0.14 }, { x: 0.13, r: 0.115 }], 9); s.place(g).turned([{ x: 0.26, r: 0.13 }, { x: 0.3, r: 0.155 }, { x: 0.42, r: 0.09 }, { x: 0.5, r: 0.03 }], 9);
  for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2, c = Math.cos(a) * 0.15, d = Math.sin(a) * 0.15; bar(s, [c * 0.85, -0.12, d * 0.85], [c * 0.9, 0.1, d * 0.9], 0.03, 0.022); }
  s.bone = BODY; s.glow = lit;

  // The rider: bent forwards, in a hood that ends in a rag.
  buildPilot(s, cells, 0.26, 0.42, 0.2);
  s.bone = LOOK; s.cell = cells.canvas;
  aim(g, 0, 0.72, -1.28, 0, 0.84, -0.6, 0, 1, 0);
  s.place(g).turned([{ x: -0.04, r: 0.13 }, { x: 0.08, r: 0.18, q: 0.165 }, { x: 0.24, r: 0.15 }, { x: 0.42, r: 0.07, y: -0.05 }, { x: 0.62, r: 0.012, y: -0.14 }], 8);
  s.bone = BODY; s.glow = 0;
}

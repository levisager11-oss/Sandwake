// A greenhouse canopy of bars and panes, and the pilot under it.
import { BufferAttribute, BufferGeometry } from "three";
import type { Body } from "./body";
import type { Cells } from "./cells";
import { aim, frame, place } from "./frame";
import { FLOOR, HEAD, LID, LOOK, PILOT } from "./joints";
import { bar, tubeThrough } from "./parts";
import type { Solid } from "./solid";

/** Hoops of a canopy from front to rear: z, half width at the sill, height of the sill, height of the glass. */
export type Hoops = readonly (readonly [number, number, number, number])[];
/** The section of a hoop from the right sill over the top to the left one: share of width, share of height. */
export const BENT: readonly (readonly [number, number])[] = [[1, 0], [0.95, 0.52], [0.5, 0.93], [-0.5, 0.93], [-0.95, 0.52], [-1, 0]];

function corner(hoops: Hoops, h: number, k: number): [number, number, number] {
  const [z, w, sill, high] = hoops[h], [a, b] = BENT[k];
  return [a * w, sill + b * high, z];
}

/** Where it is hinged when it opens: at the top of the last hoop. */
export const hingeOf = (hoops: Hoops): [number, number, number] => { const [z, , sill, high] = hoops[hoops.length - 1]; return [0, sill + 0.93 * high, z]; };

/** The hull between the coaming (`from`) and the back of the seat, `wide` radians to each side, sinks when the glass opens; the rest of it bends as it does. */
export function sinking(s: Solid, body: Body, from: number, to: number, wide: number, bend: (x: number, z: number) => { bone: number; next: number }): (x: number, z: number, y: number) => { bone: number; next: number } {
  if (!s.opens) return bend;
  return (x, z, y) => {
    if (z < from || z > to) return bend(x, z);
    const { w, belt, nt } = body.section(z);
    return y > belt && Math.abs(x) < w * Math.sin(wide) ** (2 / nt) ? { bone: FLOOR, next: 0 } : bend(x, z);
  };
}

/** Thin dark bars rubbed bright by hands: the glass should be seen, not its cage. */
export function buildCage(s: Solid, cells: Cells, hoops: Hoops): void {
  s.bone = LID; s.shade = 1; s.cell = cells.bronze;
  for (let h = 0; h < hoops.length; h++) {
    const w = h === 0 || h === hoops.length - 1 ? 0.044 : 0.024;
    for (let k = 0; k < 5; k++) bar(s, corner(hoops, h, k), corner(hoops, h, k + 1), w, 0.026, [0, 0, 1]);
    if (h) for (let k = 0; k < 6; k++) bar(s, corner(hoops, h - 1, k), corner(hoops, h, k), k === 0 || k === 5 ? 0.05 : 0.019, k === 0 || k === 5 ? 0.034 : 0.022);
  }
}

/** The deck behind the glass: runs `long` metres from the shape of the last hoop down into the back, there `wide` half turns broad. `over` keeps it above plates that stand off the hull. */
export function buildDeck(s: Solid, body: Body, hoops: Hoops, long: number, wide: number, over = 0): void {
  const { hullU, hullV, onHull } = body, back = hoops[hoops.length - 1], rows = 8, p = [0, 0, 0], round = (i: number): number => Math.PI * wide * (1 - (2 * i) / 10);
  s.home().sheet(10, rows, (i, j, out) => {
    const t = j / rows, a = (i / 10) * (BENT.length - 1), k = Math.min(4, Math.floor(a)), q = a - k;
    const x = (BENT[k][0] + (BENT[k + 1][0] - BENT[k][0]) * q) * back[1], y = back[2] + (BENT[k][1] + (BENT[k + 1][1] - BENT[k][1]) * q) * back[3], z = back[0] + t * long;
    onHull(z, round(i), over * (1 - t ** 6) - 0.02, p);
    const m = t * t * (3 - 2 * t);
    out[0] = x + (p[0] - x) * m; out[1] = y + (p[1] - y) * m; out[2] = z;
  }, (i, j) => [hullU(back[0] + (j / rows) * long), hullV(round(i))], false);
  s.extra("open", () => buildRim(s, hoops));
}

/** What one sees of the edge when the glass is up: a padded roll along both sills, and behind the seat a quilted wall under the deck. */
function buildRim(s: Solid, hoops: Hoops): void {
  const bend = s.bend, [z, w, sill, high] = hoops[hoops.length - 1], g = frame();
  s.bend = null; s.bone = HEAD; s.shade = 0.85;
  for (const k of [0, 5]) tubeThrough(s.home(), hoops.slice(1).map((_, h) => { const [x, y, at] = corner(hoops, h + 1, k); return [x * 0.97, y - 0.005, at]; }), () => 0.032, 7);
  // (A plate lies flat: this one is set upright, its face to the front.)
  g[3] = 0; g[4] = 0; g[5] = 1; g[6] = 0; g[7] = -1; g[8] = 0; g[9] = 0; g[10] = 0; g[11] = z + 0.015;
  const line = BENT.map(([a, b]): [number, number] => [a * w * 0.98, -(sill + b * high * 0.98)]);
  s.place(g).plate([...line, [-w * 0.86, 0.5 - sill], [w * 0.86, 0.5 - sill]].reverse() as [number, number][], 0.03, 0.01);
  s.bend = bend; s.shade = 1;
}

/** Seated with the shoulders at (0, 0.16, -1.5) plus (0, `dy`, `dz`). `panel` is the coaming over the instruments. */
export function buildPilot(s: Solid, cells: Cells, dy = 0, dz = 0, panel = 0.46): void {
  const g = frame();
  s.bone = HEAD;
  // Seat back with a leather head pad.
  s.cell = cells.leather;
  place(g, 0, 0.2 + dy, -1.2 + dz); s.place(g).block(0.4, 0.44, 0.09, 0.03);
  place(g, 0, 0.47 + dy, -1.21 + dz); s.place(g).block(0.22, 0.14, 0.1, 0.035);
  s.bone = PILOT;
  // Shoulders and chest in a dust coat.
  s.cell = cells.canvas;
  s.place(place(g, 0, 0.16 + dy, -1.5 + dz));
  const bust = (x: number): number => Math.sqrt(Math.max(0, 1 - x * x));
  const stops = [-1, -0.92, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.92, 1].map((x) => ({ x: x * 0.25, r: 0.03 + 0.15 * bust(x) ** 0.7, q: 0.02 + 0.12 * bust(x) ** 0.7, y: 0.035 * bust(x) }));
  s.turned(stops, 12);
  for (const way of [-1, 1]) {
    // Arms reach forward to the sticks.
    bar(s, [way * 0.24, 0.17 + dy, -1.52 + dz], [way * 0.27, 0.0 + dy, -1.78 + dz], 0.11, 0.11);
    bar(s, [way * 0.27, 0.01 + dy, -1.76 + dz], [way * 0.14, 0.03 + dy, -2.05 + dz], 0.085, 0.085);
  }
  // Harness.
  s.cell = cells.leather;
  for (const way of [-1, 1]) {
    bar(s, [way * 0.1, 0.36 + dy, -1.44 + dz], [way * 0.12, 0.3 + dy, -1.36 + dz], 0.05, 0.02);
    bar(s, [way * 0.1, 0.36 + dy, -1.44 + dz], [way * 0.09, 0.2 + dy, -1.66 + dz], 0.05, 0.02, [0, 0, 1]);
  }
  // Neck cloth, helmet, goggles.
  s.cell = cells.enamel;
  s.place(place(g, 0, 0.3 + dy, -1.53 + dz));
  const up = frame(); aim(up, 0, 0.29 + dy, -1.52 + dz, 0, 0.6 + dy, -1.54 + dz, 0, 0, 1);
  s.place(up).turned([{ x: 0, r: 0.105 }, { x: 0.05, r: 0.1 }, { x: 0.09, r: 0.07 }], 12);
  // The head turns in the neck cloth.
  s.bone = LOOK;
  s.cell = cells.leather;
  aim(up, 0, 0.37 + dy, -1.55 + dz, 0, 0.7 + dy, -1.56 + dz, 0, 0, 1);
  s.place(up).turned([
    { x: 0, r: 0.075 }, { x: 0.03, r: 0.108, q: 0.098 }, { x: 0.08, r: 0.128, q: 0.112 }, { x: 0.13, r: 0.132, q: 0.114 },
    { x: 0.18, r: 0.118, q: 0.102 }, { x: 0.215, r: 0.086, q: 0.075 }, { x: 0.235, r: 0.04, q: 0.036 }, { x: 0.24, r: 0 },
  ], 14);
  s.cell = cells.bronze;
  aim(up, 0, 0.455 + dy, -1.55 + dz, 0, 0.7 + dy, -1.555 + dz, 0, 0, 1);
  s.place(up).turned([{ x: -0.012, r: 0.136, q: 0.12 }, { x: 0.02, r: 0.137, q: 0.121 }], 14, false);
  for (const way of [-1, 1]) {
    aim(up, way * 0.05, 0.47 + dy, -1.66 + dz, way * 0.055, 0.47 + dy, -1.705 + dz, 0, 1, 0);
    s.place(up).turned([{ x: 0, r: 0.042 }, { x: 0.03, r: 0.042 }, { x: 0.04, r: 0.032 }], 10);
  }
  s.bone = HEAD;
  // The coaming over the instruments.
  s.cell = cells.dark;
  place(g, 0, 0.08 + dy, -2.22 + dz); s.place(g).block(panel, 0.18, 0.2, 0.05);
  s.shade = 1;
  s.extra("vacant", () => buildEmpty(s, cells, dy, dz));
}

/** What the pilot sat on and held on to: a worn cushion, belts thrown aside, two sticks. */
function buildEmpty(s: Solid, cells: Cells, dy: number, dz: number): void {
  // (A slim hull has no more room below.)
  const g = frame(), floor = Math.max(dy - 0.42, -0.4), high = dy - 0.08 - floor;
  s.shade = 0.85; s.cell = cells.leather;
  s.place(place(g, 0, -0.04 + dy, -1.44 + dz)).block(0.38, 0.1, 0.42, 0.04);
  s.place(place(g, 0, floor + high / 2, -1.44 + dz)).block(0.3, high, 0.32, 0.02);
  for (const way of [-1, 1]) {
    // Over the back of the seat, down it, and across the cushion; the right one has slid off.
    const path = [[0.11, 0.3, -1.13], [0.11, 0.43, -1.16], [0.1, 0.42, -1.25], [0.11, 0.2, -1.265], [0.13, 0.05, -1.3], [0.12 + 0.03 * way, 0.022, -1.42], ...(way > 0 ? [[0.2, 0.02, -1.5], [0.25, -0.12, -1.53]] : [[0.06, 0.022, -1.55]])];
    s.cell = cells.canvas;
    for (let i = 1; i < path.length; i++) { const a = path[i - 1], b = path[i]; bar(s, [a[0] * way, a[1] + dy, a[2] + dz], [b[0] * way, b[1] + dy, b[2] + dz], 0.05, 0.012, i < 3 || i > 4 ? [0, 1, 0.2] : [0, 0.2, 1]); }
    const [x, y, z] = path[path.length - 1];
    s.cell = cells.bronze;
    s.place(place(g, x * way, y + dy + 0.004, z + dz - 0.02)).block(0.07, 0.02, 0.06, 0.006);
    // A stick on its rod, with a grip of horn, left leaning.
    aim(g, way * 0.15, floor, -1.92 + dz, way * 0.135, 0.02 + dy, -1.98 + dz - 0.05 * way, 0, 0, 1);
    s.cell = cells.steel; s.place(g).turned([{ x: 0, r: 0.022 }, { x: 0.03, r: 0.012 }, { x: 0.36 + dy - 0.42 - floor, r: 0.011 }], 7);
    s.cell = cells.horn; s.place(g).turned([[0.33, 0.015], [0.35, 0.024], [0.41, 0.02], [0.45, 0.026], [0.465, 0.012]].map(([x, r]) => ({ x: x + dy - 0.42 - floor, r })), 9);
  }
  s.shade = 1;
}

/** The panes, a hair inside the bars. */
export function panes(hoops: Hoops): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  for (let h = 1; h < hoops.length; h++) for (let k = 0; k < 5; k++) {
    const q = [corner(hoops, h - 1, k), corner(hoops, h - 1, k + 1), corner(hoops, h, k + 1), corner(hoops, h, k)];
    const ax = q[1][0] - q[3][0], ay = q[1][1] - q[3][1], az = q[1][2] - q[3][2];
    const bx = q[2][0] - q[0][0], by = q[2][1] - q[0][1], bz = q[2][2] - q[0][2];
    let nx = ay * bz - az * by, ny = az * bx - ax * bz, nz = ax * by - ay * bx;
    const l = Math.hypot(nx, ny, nz); nx /= l; ny /= l; nz /= l;
    const at = pos.length / 3;
    q.forEach((p, i) => {
      pos.push(p[0] - nx * 0.008, p[1] - ny * 0.008, p[2] - nz * 0.008);
      // Every pane is blown a little round, so that the sky slides across it instead of blinking.
      const mx = p[0] - (q[0][0] + q[2][0]) / 2, my = p[1] - (q[0][1] + q[2][1]) / 2, mz = p[2] - (q[0][2] + q[2][2]) / 2;
      nor.push(nx + mx * 0.9, ny + my * 0.9, nz + mz * 0.9);
      uv.push(i === 0 || i === 3 ? 0 : 1, i < 2 ? 0 : 1);
    });
    index.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute("normal", new BufferAttribute(new Float32Array(nor), 3));
  g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

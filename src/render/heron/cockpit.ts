// The greenhouse canopy, the pilot under it and the deck behind it.
import { BufferAttribute, BufferGeometry } from "three";
import { aim, frame, place } from "./frame";
import { hullU, hullV, neckAt, onHull } from "./hull";
import { BODY, HEAD } from "./joints";
import type { Cell, Solid } from "./solid";

/** Hoops of the canopy: z, half width at the sill, height of the sill, height of the glass. */
const HOOPS: readonly (readonly [number, number, number, number])[] = [
  [-2.86, 0.15, -0.12, 0.05],
  [-2.42, 0.285, -0.01, 0.36],
  [-1.93, 0.35, 0.03, 0.58],
  [-1.43, 0.36, 0.08, 0.60],
  [-0.98, 0.345, 0.13, 0.48],
];
/** The section of a hoop from the right sill over the top to the left one: share of width, share of height. */
const BENT: readonly (readonly [number, number])[] = [[1, 0], [0.95, 0.52], [0.5, 0.93], [-0.5, 0.93], [-0.95, 0.52], [-1, 0]];

function corner(h: number, k: number): [number, number, number] {
  const [z, w, sill, high] = HOOPS[h], [a, b] = BENT[k];
  return [a * w, sill + b * high, z];
}

/** Length of the deck behind the glass. */
const DECK = 0.86;

const f = frame();

/** A square bar between two points. */
export function bar(s: Solid, a: readonly number[], b: readonly number[], wide: number, high = wide, up: readonly number[] = [0, 1, 0]): void {
  const d = aim(f, a[0], a[1], a[2], b[0], b[1], b[2], up[0], up[1], up[2]);
  s.place(f).turned([{ x: 0, r: high * 0.707, q: wide * 0.707 }, { x: d, r: high * 0.707, q: wide * 0.707 }], 4, false);
}

export function buildCockpit(s: Solid, cells: Record<"bronze" | "steel" | "leather" | "rod" | "canvas" | "dark" | "enamel", Cell>): void {
  s.bone = HEAD; s.shade = 1;
  // Thin dark bars rubbed bright by hands: the glass should be seen, not its cage.
  s.cell = cells.bronze;
  for (let h = 0; h < HOOPS.length; h++) {
    const w = h === 0 || h === HOOPS.length - 1 ? 0.044 : 0.024;
    for (let k = 0; k < 5; k++) bar(s, corner(h, k), corner(h, k + 1), w, 0.026, [0, 0, 1]);
    if (h) for (let k = 0; k < 6; k++) bar(s, corner(h - 1, k), corner(h, k), k === 0 || k === 5 ? 0.05 : 0.019, k === 0 || k === 5 ? 0.034 : 0.022);
  }
  // The deck behind the glass runs down into the back.
  const back = HOOPS[HOOPS.length - 1], rows = 8, p = [0, 0, 0];
  s.bend = neckAt;
  s.home().sheet(10, rows, (i, j, out) => {
    const t = j / rows, a = (i / 10) * (BENT.length - 1), k = Math.min(4, Math.floor(a)), q = a - k;
    const x = (BENT[k][0] + (BENT[k + 1][0] - BENT[k][0]) * q) * back[1];
    const y = back[2] + (BENT[k][1] + (BENT[k + 1][1] - BENT[k][1]) * q) * back[3];
    const z = back[0] + t * DECK;
    // From the hoop's shape to a low ridge on the hull.
    onHull(z, Math.PI * 0.27 * (1 - (2 * i) / 10), -0.02, p);
    const m = t * t * (3 - 2 * t);
    out[0] = x + (p[0] - x) * m; out[1] = y + (p[1] - y) * m; out[2] = z;
  }, (i, j) => [hullU(back[0] + (j / rows) * DECK), hullV(Math.PI * 0.27 * (1 - (2 * i) / 10))], false);

  s.bend = null;
  buildPilot(s, cells);
  s.bone = BODY;
}

function buildPilot(s: Solid, cells: Record<"bronze" | "steel" | "leather" | "rod" | "canvas" | "dark" | "enamel", Cell>): void {
  const g = frame();
  // Seat back with a leather head pad.
  s.cell = cells.leather;
  place(g, 0, 0.2, -1.2); s.place(g).block(0.4, 0.44, 0.09, 0.03);
  place(g, 0, 0.47, -1.21); s.place(g).block(0.22, 0.14, 0.1, 0.035);
  // Shoulders and chest in a dust coat.
  s.cell = cells.canvas;
  s.place(place(g, 0, 0.16, -1.5));
  const bust = (x: number): number => Math.sqrt(Math.max(0, 1 - x * x));
  const stops = [-1, -0.92, -0.75, -0.5, -0.25, 0, 0.25, 0.5, 0.75, 0.92, 1].map((x) => ({ x: x * 0.25, r: 0.03 + 0.15 * bust(x) ** 0.7, q: 0.02 + 0.12 * bust(x) ** 0.7, y: 0.035 * bust(x) }));
  s.turned(stops, 12);
  for (const way of [-1, 1]) {
    // Arms reach forward to the sticks.
    bar(s, [way * 0.24, 0.17, -1.52], [way * 0.27, 0.0, -1.78], 0.11, 0.11);
    bar(s, [way * 0.27, 0.01, -1.76], [way * 0.14, 0.03, -2.05], 0.085, 0.085);
  }
  // Harness.
  s.cell = cells.leather;
  for (const way of [-1, 1]) {
    bar(s, [way * 0.1, 0.36, -1.44], [way * 0.12, 0.3, -1.36], 0.05, 0.02);
    bar(s, [way * 0.1, 0.36, -1.44], [way * 0.09, 0.2, -1.66], 0.05, 0.02, [0, 0, 1]);
  }
  // Neck cloth, helmet, goggles.
  s.cell = cells.enamel;
  s.place(place(g, 0, 0.3, -1.53));
  const up = frame(); aim(up, 0, 0.29, -1.52, 0, 0.6, -1.54, 0, 0, 1);
  s.place(up).turned([{ x: 0, r: 0.105 }, { x: 0.05, r: 0.1 }, { x: 0.09, r: 0.07 }], 12);
  s.cell = cells.leather;
  aim(up, 0, 0.37, -1.55, 0, 0.7, -1.56, 0, 0, 1);
  s.place(up).turned([
    { x: 0, r: 0.075 }, { x: 0.03, r: 0.108, q: 0.098 }, { x: 0.08, r: 0.128, q: 0.112 }, { x: 0.13, r: 0.132, q: 0.114 },
    { x: 0.18, r: 0.118, q: 0.102 }, { x: 0.215, r: 0.086, q: 0.075 }, { x: 0.235, r: 0.04, q: 0.036 }, { x: 0.24, r: 0 },
  ], 14);
  s.cell = cells.bronze;
  aim(up, 0, 0.455, -1.55, 0, 0.7, -1.555, 0, 0, 1);
  s.place(up).turned([{ x: -0.012, r: 0.136, q: 0.12 }, { x: 0.02, r: 0.137, q: 0.121 }], 14, false);
  for (const way of [-1, 1]) {
    aim(up, way * 0.05, 0.47, -1.66, way * 0.055, 0.47, -1.705, 0, 1, 0);
    s.place(up).turned([{ x: 0, r: 0.042 }, { x: 0.03, r: 0.042 }, { x: 0.04, r: 0.032 }], 10);
  }
  // The coaming over the instruments.
  s.cell = cells.dark;
  place(g, 0, 0.08, -2.22); s.place(g).block(0.46, 0.18, 0.2, 0.05);
  s.shade = 1;
}

/** The panes, a hair inside the bars. */
export function glassGeometry(): BufferGeometry {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], index: number[] = [];
  for (let h = 1; h < HOOPS.length; h++) for (let k = 0; k < 5; k++) {
    const q = [corner(h - 1, k), corner(h - 1, k + 1), corner(h, k + 1), corner(h, k)];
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

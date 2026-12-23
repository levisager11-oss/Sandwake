// The hard parts of a wing: bearing, arm, elbow, the two rods of the forearm, wrist, hand, fingers,
// battens, and the rams and wires that move them. Built for the right side; the left is mirrored.
import { bar } from "./cockpit";
import { aim, frame, place } from "./frame";
import { gillAt, lacing, patch } from "./hull";
import { ARM, EDGE, EDGE_JOINTS, FORE, GILL, GILLS, HAND, RAM, RIB, RIB_JOINTS, WIRE, sideOf } from "./joints";
import { ARM as ARM_LONG, BATTEN, FOREARM, KNUCKLES, PLAN, RIBS, SHOULDER, ribTaper, ribThick } from "./rig";
import type { Cell, Solid, Stop } from "./solid";

type Cells = Record<"bronze" | "steel" | "leather" | "rod" | "canvas" | "dark" | "horn", Cell>;

/**
 * Where the rams take hold: on the body (aircraft space) and on the arm (the arm's own space).
 * `barrel` and `rod` must fit into each other at the shortest distance and still meet at the
 * longest; tests/heron.test.ts goes through the whole beat. Without a rod a bellows fills the gap.
 */
export const RAMS = [
  // Pulls the wing down: the big one, from the breastbone.
  { from: [0.4, -1.12, -0.12], to: [0.82, -0.2, 0.0], r: 0.075, barrel: 0.99, rod: 1.04 },
  // Raises it: from the rack on the back. No rod could reach that far, so it is a bellows.
  { from: [0.24, 0.6, 0.12], to: [0.78, 0.25, 0.02], r: 0.055, barrel: 0.38, rod: 0 },
  // Trims it: low on the flank, to the rear of the arm.
  { from: [0.5, -0.75, 0.95], to: [0.42, -0.16, 0.1], r: 0.045, barrel: 0.7, rod: 0.74 },
] as const;

const g = frame();

/** A pin standing upright through a joint: axis along y. */
function pin(s: Solid, x: number, y: number, z: number, r: number, high: number, cell: Cell, sides = 14): void {
  s.cell = cell;
  aim(g, x, y - high / 2, z, x, y + high / 2, z, 1, 0, 0);
  const c = Math.min(0.015, r * 0.3);
  s.place(g).turned([{ x: 0, r: r - c }, { x: c, r }, { x: high - c, r }, { x: high, r: r - c }], sides);
}

/** A ring of bolt heads round an upright pin. */
function bolts(s: Solid, x: number, y: number, z: number, ring: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    aim(g, x + Math.cos(a) * ring, y, z + Math.sin(a) * ring, x + Math.cos(a) * ring, y + 1, z + Math.sin(a) * ring, 1, 0, 0);
    s.place(g).turned([{ x: -0.01, r }, { x: r * 0.7, r }, { x: r, r: r * 0.7 }], 6);
  }
}

export function buildWing(s: Solid, side: number, cells: Cells): void {
  const j = sideOf(side);
  s.mirror = side === 1;
  s.shade = 1;

  // On the body: the bearing the whole wing turns in, held between the two hoops of the yoke.
  s.bone = 0;
  const { x: sx } = SHOULDER;
  aim(g, sx, 0, -0.44, sx, 0, 0.44, 0, 1, 0);
  s.cell = cells.bronze;
  s.place(g).turned([{ x: 0, r: 0.1 }, { x: 0.01, r: 0.17 }, { x: 0.03, r: 0.19 }, { x: 0.13, r: 0.19 }, { x: 0.15, r: 0.17 }, { x: 0.155, r: 0.1 }], 18);
  s.place(g).turned([{ x: 0.725, r: 0.1 }, { x: 0.73, r: 0.17 }, { x: 0.75, r: 0.19 }, { x: 0.85, r: 0.19 }, { x: 0.87, r: 0.17 }, { x: 0.88, r: 0.1 }], 18);
  s.cell = cells.rod;
  s.place(g).turned([{ x: -0.05, r: 0.05 }, { x: -0.03, r: 0.07 }, { x: 0.91, r: 0.07 }, { x: 0.93, r: 0.05 }], 12);
  // Lugs for the rams.
  s.cell = cells.steel;
  for (const ram of RAMS) {
    const [x, y, z] = ram.from;
    aim(g, x, y, z - 0.09, x, y, z + 0.09, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: ram.r * 0.9 }, { x: 0.03, r: ram.r * 1.05 }, { x: 0.15, r: ram.r * 1.05 }, { x: 0.18, r: ram.r * 0.9 }], 12);
  }
  // The rack on the back that the raising ram pushes against.
  s.cell = cells.bronze;
  bar(s, [0.24, 0.6, 0.12], [0.2, 0.36, -0.2], 0.05, 0.07, [1, 0, 0]);
  bar(s, [0.24, 0.6, 0.12], [0.2, 0.36, 0.44], 0.05, 0.07, [1, 0, 0]);
  bar(s, [0.24, 0.6, 0.12], [0, 0.58, 0.12], 0.05, 0.05);

  // The skin is laced to a leather roll along the flank.
  s.cell = cells.leather;
  const roll: number[][] = [];
  for (let i = 0; i <= 12; i++) roll.push([...lacing(i / 12, [0, 0, 0])]);
  tubeThrough(s, roll, (t) => 0.045 - 0.015 * t, 8);

  for (let k = 0; k < GILLS; k++) {
    const { z, angle, half } = gillAt(k);
    s.bone = j + GILL + k;
    s.cell = cells.bronze;
    patch(s.home(), z, z + 0.23, () => angle, (u) => half * (1 - 0.35 * u ** 3), 0.022, 0.026, 6, 5, 0, true);
  }

  buildArm(s, j, cells);
  buildForearm(s, j, cells);
  buildHand(s, j, cells);
  for (let r = 0; r < RIBS; r++) buildRib(s, j, r, cells);

  // Leading edge: a leather roll from the shoulder to the wrist. It is bent along at every step.
  s.cell = cells.leather;
  const steps = EDGE_JOINTS - 1;
  s.bend = (x) => {
    const k = Math.min(steps - 1, Math.max(0, Math.floor(x)));
    return { bone: j + EDGE + k, next: Math.min(1, Math.max(0, x - k)) };
  };
  const edge: Stop[] = [];
  for (let i = 0; i <= steps * 3; i++) edge.push({ x: i / 3, r: 0.05 - 0.012 * (i / (steps * 3)), q: 0.062 - 0.016 * (i / (steps * 3)) });
  s.place(place(g, 0, 0, 0)).turned(edge, 9, false);
  s.bend = null;

  RAMS.forEach((ram, i) => {
    const r = ram.r;
    s.bone = j + RAM + i * 2;
    s.cell = cells.steel;
    const long = ram.barrel;
    s.place(place(g, 0, 0, 0)).turned([
      { x: -0.02, r: r * 0.7 }, { x: 0.06, r: r * 0.8 }, { x: 0.08, r }, { x: 0.13, r }, { x: 0.14, r: r * 0.86 },
      { x: long - 0.1, r: r * 0.86 }, { x: long - 0.09, r: r * 1.08 }, { x: long - 0.02, r: r * 1.08 }, { x: long, r: r * 0.8 },
    ], 12);
    s.bone = j + RAM + i * 2 + 1;
    if (ram.rod) {
      s.cell = cells.rod;
      s.place(place(g, 0, 0, 0)).turned([{ x: 0.04, r: r * 0.5 }, { x: ram.rod, r: r * 0.5 }], 10);
    } else {
      // Folds of leather, modelled one metre long and squeezed to what is needed.
      s.cell = cells.leather;
      const folds: Stop[] = [];
      for (let k = 0; k < 10; k++) folds.push({ x: k / 10, r: r * 0.72 }, { x: (k + 0.5) / 10, r: r * (1.32 - 0.12 * Math.abs(k - 4.5) / 4.5) });
      folds.push({ x: 1, r: r * 0.72 });
      s.place(place(g, 0, 0, 0)).turned(folds, 12);
      s.bone = j + ARM;
    }
    // The eye it is pinned with. On the bellows it sits on the arm, so that it is never squeezed.
    const [ex, ey, ez] = ram.rod ? [0, 0, 0] : ram.to;
    s.cell = cells.bronze;
    s.place(place(g, ex, ey, ez)).turned([{ x: -0.06, r: r * 0.6 }, { x: -0.03, r: r * 0.95 }, { x: 0.05, r: r * 0.95 }, { x: 0.09, r: r * 0.6 }], 12);
  });

  // Tendons: thin wires of length one, stretched to fit.
  s.cell = cells.rod;
  for (let w = 0; w < 4; w++) {
    s.bone = j + WIRE + w;
    s.place(place(g, 0, 0, 0)).turned([{ x: 0, r: 0.013 }, { x: 1, r: 0.013 }], 5, false);
  }
  s.mirror = false;
}

/** A round tube through points, for parts that do not move. */
export function tubeThrough(s: Solid, pts: readonly (readonly number[])[], radius: (t: number) => number, sides: number): void {
  const n = pts.length - 1, uv = s.home().spread(sides, n, 1.5, 0.3);
  s.sheet(sides, n, (i, k, out) => {
    const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)];
    aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], 0, 1, 0);
    const t = (i / sides) * Math.PI * 2, r = radius(k / n), c = Math.cos(t) * r, d = Math.sin(t) * r;
    for (let q = 0; q < 3; q++) out[q] = p[q] + g[3 + q] * c + g[6 + q] * d;
  }, uv, true);
}

function buildArm(s: Solid, j: number, cells: Cells): void {
  s.bone = j + ARM;
  // The hub that turns in the bearing, under a leather gaiter.
  aim(g, 0, 0, -0.26, 0, 0, 0.26, 0, 1, 0);
  s.cell = cells.steel;
  s.place(g).turned([{ x: 0, r: 0.13 }, { x: 0.02, r: 0.155 }, { x: 0.5, r: 0.155 }, { x: 0.52, r: 0.13 }], 16);
  s.cell = cells.leather;
  s.place(place(g, 0, 0, 0)).turned([
    { x: 0.02, r: 0.17, q: 0.25 }, { x: 0.09, r: 0.2, q: 0.27 }, { x: 0.13, r: 0.17, q: 0.235 }, { x: 0.18, r: 0.19, q: 0.25 },
    { x: 0.22, r: 0.16, q: 0.215 }, { x: 0.27, r: 0.172, q: 0.225 }, { x: 0.31, r: 0.145, q: 0.19 },
  ], 16, false);
  // The arm: an oval spar, clad in three lapped sleeves.
  s.cell = cells.bronze;
  s.place(g).turned([
    { x: 0.26, r: 0.13, q: 0.18 }, { x: 0.29, r: 0.185, q: 0.245 }, { x: 0.35, r: 0.196, q: 0.255 }, { x: 0.62, r: 0.176, q: 0.225 },
    { x: 0.63, r: 0.155, q: 0.2 }, { x: 0.95, r: 0.142, q: 0.18 }, { x: 0.96, r: 0.156, q: 0.195 }, { x: 1.0, r: 0.156, q: 0.195 }, { x: 1.01, r: 0.134, q: 0.17 },
    { x: ARM_LONG - 0.2, r: 0.118, q: 0.14 },
  ], 14);
  s.cell = cells.leather;
  s.place(g).turned([{ x: 0.66, r: 0.152, q: 0.196 }, { x: 0.68, r: 0.167, q: 0.21 }, { x: 0.91, r: 0.157, q: 0.198 }, { x: 0.93, r: 0.142, q: 0.18 }], 14, false);
  // Horns for the rams.
  s.cell = cells.steel;
  for (const ram of RAMS) {
    const [x, y, z] = ram.to;
    bar(s, [x, y * 0.4, z], [x, y, z], 0.07, 0.05, [1, 0, 0]);
    aim(g, x, y, z - 0.07, x, y, z + 0.07, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: 0.035 }, { x: 0.14, r: 0.035 }], 10);
  }
  // Elbow: two cheeks above and below, a barrel between them on the forearm.
  for (const y of [0.125, -0.125]) {
    s.cell = cells.bronze;
    s.place(place(g, ARM_LONG, y, 0)).plate(teardrop(0.17, 0.38, 14), 0.05, 0.012);
    pin(s, ARM_LONG, y, 0, 0.085, 0.09, cells.steel);
  }
  s.cell = cells.rod;
  bolts(s, ARM_LONG, 0.15, 0, 0.125, 7, 0.014);
}

/** A plate round at x = 0 and drawn out towards -x: the cheek of a hinge. */
function teardrop(r: number, tail: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * Math.PI * 1.15;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  out.push([-tail, r * 0.55], [-tail - 0.03, 0], [-tail, -r * 0.55]);
  return out;
}

function buildForearm(s: Solid, j: number, cells: Cells): void {
  s.bone = j + FORE;
  pin(s, 0, 0, 0, 0.135, 0.19, cells.steel, 18);
  const L = FOREARM;
  // Two rods like radius and ulna, the rear one stronger and slightly bowed.
  s.cell = cells.bronze;
  s.place(place(g, 0, 0, 0)).turned([
    { x: 0.05, r: 0.075, q: 0.07, z: 0.045 }, { x: 0.16, r: 0.085, q: 0.08, z: 0.075 }, { x: 0.18, r: 0.07, q: 0.068, z: 0.08 }, { x: 0.7, r: 0.066, q: 0.064, z: 0.1 },
    { x: 1.3, r: 0.06, q: 0.058, z: 0.095 }, { x: L - 0.24, r: 0.056, q: 0.055, z: 0.07 }, { x: L - 0.22, r: 0.07, q: 0.066, z: 0.07 }, { x: L - 0.06, r: 0.062, z: 0.045 },
  ], 11);
  s.cell = cells.steel;
  s.place(g).turned([
    { x: 0.05, r: 0.06, z: -0.045 }, { x: 0.15, r: 0.062, z: -0.075 }, { x: 0.17, r: 0.044, z: -0.08 }, { x: 0.8, r: 0.04, z: -0.1 },
    { x: 1.4, r: 0.04, z: -0.09 }, { x: L - 0.2, r: 0.04, z: -0.065 }, { x: L - 0.18, r: 0.052, z: -0.062 }, { x: L - 0.05, r: 0.05, z: -0.045 },
  ], 9);
  // Clamps that tie them together.
  s.cell = cells.steel;
  for (const x of [0.42, 0.78, 1.42, 1.72]) s.place(place(g, x, 0, 0.002)).block(0.065, 0.13, 0.31 - 0.05 * (x / L), 0.018);
  // The hinge of the second batten.
  s.cell = cells.bronze;
  s.place(place(g, L * BATTEN, 0, 0.03)).block(0.15, 0.17, 0.3, 0.02);
  pin(s, L * BATTEN, 0, 0.09, 0.055, 0.22, cells.steel, 12);
  // Pulley for the tendons on the elbow.
  pin(s, 0, 0.21, 0, 0.075, 0.05, cells.rod, 14);
  // Wrist cheeks.
  for (const y of [0.09, -0.09]) {
    s.cell = cells.bronze;
    s.place(place(g, L, y, 0)).plate(teardrop(0.13, 0.26, 12), 0.04, 0.01);
    pin(s, L, y, 0, 0.065, 0.075, cells.steel, 12);
  }
}

function buildHand(s: Solid, j: number, cells: Cells): void {
  s.bone = j + HAND;
  pin(s, 0, 0, 0, 0.1, 0.14, cells.steel, 16);
  // Two palm plates carry the pins of the four fingers.
  const palm: [number, number][] = [
    [-0.02, -0.1], [0.16, -0.15], [0.34, -0.19], [0.44, -0.17], [0.46, -0.08], [0.43, 0.04], [0.35, 0.12], [0.25, 0.23], [0.13, 0.29], [0.04, 0.25], [-0.03, 0.1],
  ];
  for (const y of [0.066, -0.066]) {
    s.cell = cells.bronze;
    s.place(place(g, 0, 0, 0)).plate(palm, 0.034, 0.009, y);
  }
  for (const k of KNUCKLES) pin(s, k.x, 0, k.z, 0.05, 0.2, cells.rod, 12);
  s.cell = cells.leather;
  s.place(place(g, 0.12, 0.085, 0.02)).block(0.16, 0.03, 0.22, 0.012);
}

function buildRib(s: Solid, j: number, r: number, cells: Cells): void {
  const rib = PLAN[r], L = rib.length, step = L / (RIB_JOINTS - 1);
  const finger = r > 1;
  // Fingers are thick at the knuckle and end thin as a pencil; the leading one is the strongest.
  const thick = ribThick(r);
  const at = (x: number): number => thick * ribTaper(x / L);
  s.bend = (x) => {
    const k = Math.min(RIB_JOINTS - 2, Math.max(0, Math.floor(x / step)));
    return { bone: j + RIB + r * RIB_JOINTS + k, next: Math.min(1, Math.max(0, x / step - k)) };
  };
  // Shafts of dark horn between bronze knuckles.
  const joints = finger ? [0.34, 0.66] : [0.45];
  s.cell = cells.horn;
  const shaft: Stop[] = [];
  const n = 14;
  for (let i = 0; i <= n; i++) {
    const x = 0.06 + (L - 0.06) * (i / n), k = at(x);
    shaft.push({ x, r: k * 0.95, q: k * 1.08 });
  }
  s.place(place(g, 0, 0, 0)).turned(shaft, 8);
  s.cell = cells.bronze;
  const k0 = at(0);
  s.place(g).turned([{ x: -0.05, r: k0 * 0.8, q: k0 * 1.1 }, { x: -0.03, r: k0 * 1.05, q: k0 * 1.35 }, { x: 0.1, r: k0 * 1.2, q: k0 * 1.3 }, { x: 0.22, r: k0 * 1.08, q: k0 * 1.18 }, { x: 0.23, r: k0 * 0.9 }], 10);
  for (const t of joints) {
    const x = L * t, k = at(x);
    s.place(g).turned([
      { x: x - 0.1, r: k * 1.0 }, { x: x - 0.085, r: k * 1.32 }, { x: x - 0.04, r: k * 1.4 }, { x: x - 0.02, r: k * 1.75, q: k * 1.6 }, { x: x + 0.02, r: k * 1.75, q: k * 1.6 },
      { x: x + 0.04, r: k * 1.4 }, { x: x + 0.085, r: k * 1.32 }, { x: x + 0.1, r: k * 1.0 },
    ], 10, false);
  }
  // A shoe at the end holds the hem.
  const e = at(L);
  s.place(g).turned([{ x: L - 0.1, r: e * 1.1 }, { x: L - 0.08, r: e * 1.7 }, { x: L + 0.02, r: e * 1.5 }, { x: L + 0.05, r: e * 0.6 }], 8);
  s.bend = null;
}

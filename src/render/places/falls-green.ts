// What grows where the spray of the waterfall gets to: ferns on the ledge and round the mouth of the cave, more of them that hang from the
// brow, reeds in the shallows, grass on the bank, and long creepers on every ledge up to the edge of the plateau.
import { between } from "../../world/cave-ground";
import { steepAt } from "../../world/canyon";
import { LEDGE, outletAt, poolFar, worldOf, bankAt } from "../../world/falls-site";
import type { FallsPlace } from "../../world/falls";
import { offPath } from "../../world/falls-form";
import { FLOOR } from "../../world/lands";
import { rand2 } from "../../world/noise";
import { late, rest } from "../../world/steps";
import { LEAF, SAND, WHOLE, WITHIN, type Mould, type Point } from "./mould";

const { abs, cos, hypot, max, min, PI, sin } = Math, TAU = PI * 2;
type Three = readonly [number, number, number];
/** The kinds of leaves the shader knows, as `worn` tells them: a frond with its small leaves on both sides, and a blade. */
const FROND = 0, BLADE = 0.5;

/** A leaf that leaves its root along `way` (sideways) as steeply as `rise` tells and bends over: `long`, half as wide as `wide`, `parts` pieces. `vee`: how far its two halves are folded up. */
function leaf(m: Mould, root: Three, way: number, rise: number, bend: number, long: number, wide: number, parts: number, kind: number, age: number, vee = 0.25, sway = 0.05): void {
  const p: Point = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: kind }, c = cos(way), s = sin(way), row = kind === BLADE ? 2 : 3;
  let along = 0, up = 0, a = rise; const first = m.points; m.age = age;
  for (let k = 0; k <= parts; k++) {
    const t = k / parts, w = kind === BLADE ? wide * (1 - t * t) + 0.002 : wide * min(1, 0.35 + t * 3) * (1 - t ** 2.6) + 0.002, nx = -sin(a), ny = cos(a);
    for (let q = 0; q < row; q++) {
      const e = row === 2 ? q * 2 - 1 : q - 1, lift = vee * abs(e) * w;
      p.x = root[0] + c * along - s * e * w + c * nx * lift; p.y = root[1] + up + ny * lift; p.z = root[2] + s * along + c * e * w + s * nx * lift;
      p.nx = c * nx + s * e * vee; p.ny = ny; p.nz = s * nx - c * e * vee; p.sway = sway * t * t;
      m.put(p, SAND, [t, e, WHOLE, 9]);
    }
    if (k < parts) { along += cos(a) * long / parts; up += sin(a) * long / parts; a -= bend / parts; }
  }
  for (let k = 0; k < parts; k++) for (let q = 0; q + 1 < row; q++) { const o = first + k * row + q; m.tri(o, o + row, o + 1); m.tri(o + 1, o + row, o + row + 1); }
}

/** What hangs from the ledges of the great wall, for whoever comes from afar as well. */
export function* creepers(m: Mould, p: FallsPlace, zero: number): Generator<void> {
  const seed = Math.floor(p.seed * 9973), d = (k: number, n: number): number => rand2(k, n + 40, seed), { fall } = p;
  m.sheet = LEAF;
  for (const [n, [from, many]] of ([[50, 15], [116, 14], [178, 15], [203, 12]] as const).entries()) for (let k = 0; k < many; k++) {
    const o = n * 40 + k, x = (d(o, 1) - 0.5) * 92, y = from * (fall.top - FLOOR - LEDGE) / 207 - 1 + (d(o, 2) - 0.6) * 9; if (abs(x) < 4.5) continue;
    const z = steepAt(fall, x, FLOOR + LEDGE + y), long = 3 + 10 * d(o, 3) ** 2;
    for (let q = 0; q < 7; q++) leaf(m, [x + (d(o, 10 + q) - 0.5) * 6.5, y + (d(o, 20 + q) - 0.3) * 2.6 + LEDGE + FLOOR - zero, z - 0.1], -PI / 2 + (d(o, 30 + q) - 0.5) * 1.3, 0.5 + 0.3 * d(o, 44 + q), 1.9 + 0.3 * d(o, 48 + q), long * (0.3 + 0.7 * d(o, 24 + q)), 0.10 + 0.16 * d(o, 28 + q), 4, BLADE, 0.1 + 0.6 * d(o, 34 + q), 0.2, 0.03);
    if (late()) yield* rest();
  }
}

/** All that stands near the ledge, which lies `lift` over the mesh's own zero. Its light is still to come (see `lit` in cave.ts). */
export function* green(m: Mould, p: FallsPlace, lift: number): Generator<void> {
  const g = p.cave.ground(), { rock } = p.cave.form, seed = Math.floor(p.seed * 9973), d = (k: number, n: number): number => rand2(k, n, seed);
  m.sheet = WITHIN + LEAF;
  /** A fern: fronds all round, the outer ones lower. `open`: to which side there is room, if not to all. */
  const fern = (k: number, x: number, y: number, z: number, big: number, open: number | null, hangs = false): void => {
    const many = 6 + Math.floor(d(k, 1) * 4);
    for (let q = 0; q < many; q++) {
      const way = open === null ? (q + 0.6 * d(k, 10 + q)) / many * TAU : open + (d(k, 10 + q) - 0.5) * 2.7, inner = d(k, 20 + q);
      leaf(m, [x + cos(way) * 0.04, y + lift, z + sin(way) * 0.04], way, hangs ? 0.3 - 0.8 * inner : 0.75 + 0.55 * inner, hangs ? 1.1 : 1.35 + 0.5 * d(k, 30 + q), big * (0.7 + 0.45 * d(k, 40 + q)), big * 0.13, 5, FROND, d(k, 50 + q) ** 1.5, 0.22, 0.045 * big);
    }
  };
  // On the ledge, wherever nobody treads: along the wall, on its edge, on and beside the boulders, and round the mouth.
  let ferns = 0;
  for (let k = 0; k < 900 && ferns < 38; k++) {
    const x = (d(k, 60) - 0.5) * 46, z = -25 + 18.5 * d(k, 61), y = p.tread(x, z), free = between(g.out, x, z);
    if (late()) yield* rest();
    if (free < -0.35 || free > 0.9 || y < -1.9 || y > 2.6 || rock(x, y + 0.25, z) < 0.03 || rock(x, y - 0.12, z) > 0.10 && offPath(x, z) < 0.4) continue;
    // (Away from what stands beside it.)
    const e = 0.3, gx = rock(x + e, y + 0.4, z) - rock(x - e, y + 0.4, z), gz = rock(x, y + 0.4, z + e) - rock(x, y + 0.4, z - e), close = rock(x, y + 0.4, z) < 0.5;
    fern(k, x, y - 0.03, z, 0.42 + 0.62 * d(k, 62) ** 1.5, close && hypot(gx, gz) > 0.1 ? Math.atan2(gz, gx) : null); ferns++;
  }
  // From the brow.
  for (let k = 0; k < 24; k++) {
    const x = -14.5 + 29 * (k + 0.8 * d(k, 70)) / 24, z = -15.2 + 1.2 * d(k, 71); let y = 2.6; while (y < 9 && rock(x, y, z) > 0.02) y += 0.12;
    if (late()) yield* rest();
    if (y < 9) fern(1000 + k, x, y, z, 0.6 + 0.7 * d(k, 72), -PI / 2, true);
  }
  // Reeds stand in the shallows, and grass farther up.
  const { fall } = p, ground = (x: number, z: number): number => bankAt(fall, ...worldOf(fall, x, z)) - FLOOR - LEDGE;
  let tufts = 0;
  for (let k = 0; k < 1500 && tufts < 56; k++) {
    const reed = k % 5 < 2, x = (d(k, 80) - 0.5) * (reed ? 44 : 84), z = -58 + 40 * d(k, 81);
    const far = min(poolFar(x, z), abs(x - outletAt(z)) - 2.4), y = ground(x, z);
    if (late()) yield* rest();
    // (Nobody lands among reeds: the bank is left bare in the middle on both sides.)
    if (reed ? far < -0.9 || far > 0.9 : far < 0.8 || far > 5 + 30 * d(k, 82) ** 3 || y > 4) continue;
    if (abs(x) < 24.8 && z > -24.8 && (between(g.out, x, z) > 0.6 || rock(x, y + 0.2, z) < 0.05)) continue;
    const many = reed ? 9 : 8; tufts++;
    for (let q = 0; q < many; q++) {
      const a = d(k, 100 + q) * TAU, r = (reed ? 0.30 : 0.13) * d(k, 110 + q), long = reed ? 0.9 + 0.9 * d(k, 120 + q) : 0.22 + 0.34 * d(k, 120 + q);
      leaf(m, [x + cos(a) * r, max(y, -LEDGE) - 0.05 + lift, z + sin(a) * r], a, 1.45 - 0.35 * d(k, 130 + q), reed ? 0.5 + 0.6 * d(k, 140 + q) : 0.9, long, reed ? 0.014 : 0.010, reed ? 4 : 3, BLADE, 0.2 + 0.7 * d(k, 150 + q), 0, 0.05 * long);
    }
  }
}

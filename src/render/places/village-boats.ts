// Boats that lie where they sank: two on the sand before the quay, one of them down to its ribs, and a small one that some high water has carried into the nave. An anchor, and its chain.
import { ways } from "../../world/giant";
import type { Half } from "../../world/giant-ground";
import { late, rest } from "../../world/steps";
import { noise, rand2 } from "../../world/noise";
import { BOATS, type Sunk } from "../../world/village-form";
import { HARD, PAINTED, WHOLE, WOOD } from "./mould";
import { IRON } from "./goods";
import { grain } from "./observatory-slip";
import { VillageSlip, type Spot } from "./village-slip";

const { abs, cos, max, min, PI, sin, sqrt } = Math, UP: Spot = [0, 1, 0];
/** Rows of planks on each side. */
const ROWS = 7;

/** One of them, on a slip of its own: s from its bow (0) to its stern, y up from its keel. */
function* hull(from: VillageSlip, b: Sunk, k: number): Generator<void> {
  const { m, of, detail, zero } = from, fine = detail === 2, g = of.land(b.x, b.z), h: Half = { stern: false, s0: b.long / 2, o: [b.x, g + b.up, b.z], ...ways(b.turn, b.pitch, b.roll), holes: [] }, y = new VillageSlip(m, of, detail, zero, h), L = b.long, W = b.wide, D = b.deep;
  const keel = (s: number): number => 0.16 * D * abs(s / L * 2 - 1) ** 3.5, edge = (s: number): number => D * (1 + 0.55 * max(0, 1 - s / L * 2) ** 2.2 + 0.22 * max(0, s / L * 2 - 1) ** 2), half = (s: number, v: number): number => max(0.03, W * max(0, 1 - max(0, 1 - s / L * 2) ** 2.2 - 0.45 * max(0, s / L * 2 - 1) ** 2.4) ** 0.75 * sqrt(max(0, 1 - max(0, 1 - v) ** 2.2)));
  const at = (s: number, v: number, side: number, off: number): Spot => [side * (half(s, v) + off), keel(s) + (edge(s) - keel(s)) * v, s], d = (a: number, c: number): number => rand2(a, c, 581 + k * 7 + of.village.n * 31), N = fine ? 12 : 6, step = fine ? 1 : 3;
  /** How much of a plank is left at a place: more low down, and on the side it lies on. */
  const lost = (s: number, j: number, side: number): number => b.gone * 1.5 * (j + 1) / ROWS * (side > 0 === b.roll > 0 ? 0.35 : 1) + 0.9 * noise(s * 0.6 + k * 9, j * 0.7 + side * 5, 582) - 0.55;
  for (const side of [1, -1]) for (let j = 0; j < ROWS; j += step) for (const inner of fine && j % 2 === 0 ? [false, true] : [false]) {
    if (late()) yield* rest();
    let last: number[] | null = null; const v0 = (j / ROWS) ** 1.2, v1 = (min(ROWS, j + (inner ? 2 : step)) / ROWS) ** 1.2, u0 = grain(d(j, side + 2)); m.age = 0.62 + 0.3 * d(j, side + 5); m.sheet = b.paint && j >= ROWS - 3 && !inner ? PAINTED : 0;
    for (let q = 0; q <= N; q++) {
      const s = 0.03 + (L - 0.06) * q / N, e = inner ? -1 : 1, t = s / L * 2 - 1, n: Spot = [side * e * (0.45 + 0.6 * v1), -0.75 * (1 - v1) * e, t * abs(t) * 1.1 * e], gone = -lost(s, j, side) * 0.8;
      const row = [[v0, inner ? -0.025 : 0.032], [v1, inner ? -0.025 : 0.006]].map(([v, off], i) => y.put(WOOD, ...at(s, v, side, off), n, s + j, u0 + 0.104 * i, min(WHOLE, gone), inner ? 0.5 + 0.45 * v : 0.65 + 0.35 * v));
      if (last) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); } last = row;
    }
    if (j % 3 === 2) yield;
  }
  m.sheet = 0; m.age = 0.8;
  y.beam(WOOD, Array.from({ length: 6 }, (_, q): Spot => { const s = L * q / 5; return [0, keel(s) - 0.07, s]; }), () => UP, 0.12, 0.2);
  for (const s of [0, L]) y.beam(WOOD, [0, 0.35, 0.7, s ? 1.02 : 1.3].map((v): Spot => [0, keel(s) + (edge(s) - keel(s)) * v - (v ? 0 : 0.15), s + (s ? 0.03 : -0.05 - 0.10 * v)]), () => [0, 0, 1], 0.10, 0.17);
    // Ribs: where the planks have gone they stand up by themselves.
  const ribs = fine ? Math.round(L / 0.75) : 0; for (let q = 1; q < ribs; q++) for (const side of [1, -1]) { if (late()) yield* rest(); const s = L * q / ribs, end = 0.75 + 0.33 * d(q, side + 8); m.age = 0.7 + 0.25 * d(q, side + 11); y.beam(WOOD, (fine ? [0.03, 0.3, 0.65, 1] : [0.05, 0.5, 1]).map((v): Spot => at(s, v * end, side, -0.06)), (i) => [-side, 0.9 - i * 0.2, 0], 0.075, 0.07, [true, true, true], (i) => i === (fine ? 3 : 2) && end < 0.98 ? 0.01 : WHOLE); if (q % 5 === 4) yield; }
  if (fine) for (const [q, t] of [0.30, 0.52, 0.78].entries()) { const s = L * t, v = 0.68, w = half(s, v) - 0.05, high = keel(s) + (edge(s) - keel(s)) * v; if (d(q, 14) < b.gone * 0.8) continue; m.age = 0.8; y.beam(WOOD, d(q, 15) < 0.3 ? [[-w, high, s], [0.1, high - 0.06, s]] : [[-w, high, s], [w, high, s]], () => UP, 0.24, 0.045, undefined, (i) => i && d(q, 15) < 0.3 ? -0.03 : WHOLE); }
  if (b.mast) y.round(WOOD, [[0, keel(L * 0.36), L * 0.36], [0.05, b.mast * 0.5, L * 0.37], [0.12, b.mast, L * 0.385]], (q) => 0.11 - 0.015 * q, fine ? 8 : 5, (q) => q === 2 ? -0.03 : WHOLE);
  yield;
}
export function* boats(y: VillageSlip): Generator<void> { for (const [k, b] of BOATS.entries()) yield* hull(y, b, k); }

/** An anchor as tall as a man, one arm in the sand, and what is left of its chain. */
export function* anchor(y: VillageSlip): Generator<void> {
  const { m, of } = y, fine = y.detail === 2, x = -13.5, z = -50.4, g = of.land(x, z), w = 0.9, c = cos(w), s = sin(w), lean = 0.62, at = (a: number, h: number, b = 0): Spot => { const q = h * cos(lean) - b * sin(lean), r = h * sin(lean) + b * cos(lean); return [x + a * c - r * s, g - 0.25 + q, z + a * s + r * c]; }, sides = fine ? 7 : 4, from = m.points; m.sheet = 0; m.age = 0.95;
  y.round(HARD, [at(0, 0.1), at(0, 1.2), at(0, 2.3)], (k) => 0.085 - 0.012 * k, sides); y.round(HARD, Array.from({ length: 9 }, (_, k): Spot => { const a = (k / 8 * 2 - 1) * 1.15; return at(sin(a) * 0.95, 1.05 - cos(a) * 0.95); }), (k) => 0.075 - 0.010 * abs(k - 4), sides);
  for (const e of [-1, 1]) y.beam(HARD, [at(e * 0.80, 0.86), at(e * 0.90, 0.55)], () => [c, 0, s], (k) => 0.05 + 0.22 * k, 0.05);
  y.round(HARD, [at(0, 2.05, -0.75), at(0, 2.05, 0.75)], () => 0.06, sides); y.hoop(HARD, at(0, 2.42), [c, 0, s], UP, 0.14, 0.045, 0.045, fine ? 12 : 6);
  yield;
  // (Every second link lies on its side.)
  if (fine) for (let k = 0; k < 10; k++) { if (late()) yield* rest(); const t = k * 0.155, a = at(0, 2.42), px = a[0] + 0.3 + t * 0.9, pz = a[2] - 0.2 - t * 0.7 + 0.18 * sin(t * 2.4), q = 0.65 + 0.4 * cos(t * 2.4), e: Spot = [cos(q), 0, -sin(q)]; y.hoop(HARD, [px, max(of.land(px, pz) + 0.035, a[1] - t * t * 6), pz], e, k & 1 ? UP : [sin(q), 0, cos(q)], 0.085, 0.030, 0.030, 6, 0, 2 * PI); }
  y.metal(from, IRON); m.age = 0; yield;
}

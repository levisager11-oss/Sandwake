// The great telescope: a tube of wood in hoops of brass, as long as a boat, in a fork on an iron pillar; the small one that found the way for
// it, circles with their degrees, weights and wheels. And what stands round it: the steps for whoever looks, a table.
import { deg, HIGH, PIER, TUBE, tubeAt } from "../../world/observatory-form";
import { LADDER, STAND } from "../../world/observatory-things";
import { rand2 } from "../../world/noise";
import { BRASS, DARK, LEATHER, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { CLOTH, GLASS, HARD, WITHIN, WOOD } from "./mould";

const { cos, PI, sin } = Math, UP: Spot = [0, 1, 0];
/** The way it points, up across it, and to its right. */
const T: Spot = [0, sin(TUBE.up), -cos(TUBE.up)], OVER: Spot = [0, cos(TUBE.up), sin(TUBE.up)], SIDE: Spot = [1, 0, 0];
const at = (t: number, up = 0, side = 0): Spot => { const [x, y, z] = tubeAt(t); return [x + side, y + OVER[1] * up, z + OVER[2] * up]; };
const wide = (t: number): number => TUBE.narrow + (TUBE.wide - TUBE.narrow) * (t + 2.6) / 7.8;

export function* telescope(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, sides = fine ? 18 : detail ? 9 : 5, sheet = detail ? WITHIN : 0;
  m.sheet = sheet; m.age = 0.13;
  const long = fine ? 9 : 2;
  y.turned(WOOD, at(-2.6), at(5.2), Array.from({ length: long + 1 }, (_, k): [number, number] => [7.8 * k / long, wide(-2.6 + 7.8 * k / long)]), sides, 0, 0.3); yield;
  let from = m.points; m.age = 0.10;
  // Its two ends, and the hoops between.
  y.turned(HARD, at(5.12), at(TUBE.ahead), [[0, wide(5.1) + 0.012], [0.02, wide(5.2) + 0.03], [0.10, wide(5.2) + 0.03], [0.12, wide(5.2) + 0.01], [0.50, TUBE.wide + 0.035], [0.54, TUBE.wide + 0.06], [0.61, TUBE.wide + 0.06], [0.63, TUBE.wide + 0.02], [0.60, TUBE.wide - 0.03], [0.14, TUBE.wide - 0.05]].slice(0, fine ? 10 : 7) as [number, number][], sides, 0.7); yield;
  y.turned(HARD, at(-2.55), at(-TUBE.back - 1), [[0, TUBE.narrow + 0.02], [0.04, TUBE.narrow + 0.03], [0.09, TUBE.narrow + 0.01], [0.20, 0.17], [0.26, 0.115], [0.30, 0.125], [0.34, 0.095], [0.62, 0.088], [0.63, 0.062], [0.76, 0.060], [0.77, 0.075], [0.80, 0.072], [0.80, 0.03], [0.77, 0.012]].slice(0, fine ? 14 : 8) as [number, number][], sides, 0.8); yield;
  if (fine) { for (const t of [-2.0, -1.15, -0.42, 0.42, 1.4, 2.5, 3.6, 4.6]) y.turned(HARD, at(t - 0.045), at(t + 0.045), [[-0.005, wide(t) - 0.01], [0, wide(t) + 0.012], [0.02, wide(t) + 0.016], [0.07, wide(t) + 0.016], [0.09, wide(t) + 0.012], [0.095, wide(t) - 0.01]], sides, 0.6); yield; }
  if (!detail) { y.metal(from, BRASS); m.sheet = 0; m.age = 0.7; from = m.points; y.beam(HARD, [[0, HIGH, 0], [0, TUBE.y, 0]], () => SIDE, 0.7, 0.7); y.metal(from, STEEL); return; }
  if (fine) {
    // The small one beside it, on two feet; rods along the tube by which whoever looked could turn it; a wheel to see sharply.
    for (const t of [-1.9, -0.7]) y.turned(HARD, at(t - 0.02, 0.44, 0.14), at(t + 0.02, 0.44, 0.14), [[0, 0.045], [0, 0.062], [0.04, 0.062], [0.04, 0.045]], 10, 0.5); for (const t of [-1.9, -0.7]) y.beam(HARD, [at(t, wide(t) - 0.02, 0.06), at(t, 0.40, 0.13)], () => T, 0.02, 0.05);
    y.turned(HARD, at(-2.5, 0.44, 0.14), at(0.1, 0.44, 0.14), [[0, 0.018], [0, 0.034], [0.05, 0.034], [0.06, 0.022], [0.22, 0.024], [0.24, 0.043], [2.0, 0.043], [2.02, 0.055], [2.3, 0.057], [2.3, 0.045], [2.2, 0.04]], 10, 0.7); yield;
    for (const e of [-1, 1]) { y.round(HARD, [at(-2.85, -0.10, e * 0.30), at(-2.3, -0.12, e * 0.32), at(-0.2, -0.12, e * 0.38)], () => 0.010, 5); y.hoop(HARD, at(-2.86, -0.10, e * 0.30), SIDE, OVER, 0.085, 0.014, 0.016, 14); y.hoop(HARD, at(-3.0, 0, e * 0.125), OVER, T, 0.045, 0.02, 0.03, 10); y.round(HARD, [at(-3.0, 0, e * 0.08), at(-3.0, 0, e * 0.14)], () => 0.012, 5); }
  }
  y.metal(from, BRASS); yield;
  m.sheet = sheet; m.age = 0.15;
  { const c = y.put(GLASS, ...at(5.25), T, 0, 0), ring = Array.from({ length: 14 }, (_, k) => { const a = k / 14 * 2 * PI, s = cos(a) * 0.40, u = sin(a) * 0.40; return y.put(GLASS, ...at(5.24, u, s), [T[0] + s * 0.5, T[1] + OVER[1] * u * 0.5, T[2] + OVER[2] * u * 0.5], s, u); }); for (let k = 0; k < 14; k++) m.face(c, ring[k], ring[(k + 1) % 14]); }

  // The pillar, and the fork in which it hangs between two circles.
  from = m.points; m.age = 0.45; const pivot = TUBE.y, neck = pivot - 1.12, z = TUBE.z;
  y.turned(HARD, [0, HIGH, z], [0, neck, z], fine ? [[0, PIER + 0.06], [0.05, PIER + 0.06], [0.07, PIER - 0.02], [0.16, PIER - 0.05], [0.22, 0.33], [0.40, 0.27], [1.40, 0.215], [1.52, 0.23], [1.55, 0.30], [1.62, 0.30], [1.66, 0.24], [1.86, 0.24], [1.90, 0.44], [2.02, 0.46], [2.05, 0.40], [2.13, 0.38], [2.13, 0.02]] : [[0, PIER], [0.2, 0.33], [1.4, 0.22], [1.9, 0.44], [2.13, 0.4]], fine ? 16 : 8, 0.2); yield;
  if (fine) for (let k = 0; k < 8; k++) { const a = (k + 0.5) / 8 * 2 * PI; y.turned(HARD, [cos(a) * 0.50, HIGH + 0.05, z + sin(a) * 0.50], [cos(a) * 0.50, HIGH + 0.10, z + sin(a) * 0.50], [[0, 0.028], [0.03, 0.028], [0.035, 0.01]], 6); }
  for (const e of [-1, 1]) y.beam(HARD, fine ? [[e * 0.12, neck - 0.02, z], [e * 0.42, neck + 0.10, z], [e * 0.60, neck + 0.42, z], [e * 0.62, pivot - 0.25, z], [e * 0.60, pivot + 0.10, z]] : [[e * 0.2, neck, z], [e * 0.6, neck + 0.4, z], [e * 0.6, pivot + 0.1, z]], (k) => k < 1 ? UP : [e, k < 3 ? 0.5 : 0, 0], (k) => fine ? [0.30, 0.28, 0.22, 0.17, 0.20][k] : 0.22, 0.11);
  y.metal(from, STEEL); yield;
  from = m.points; m.age = 0.12;
  for (const e of [-1, 1]) y.turned(HARD, [e * 0.30, pivot, z], [e * 0.78, pivot, z], [[0, 0.10], [0.22, 0.10], [0.22, 0.13], [0.40, 0.13], [0.42, 0.075], [0.48, 0.06], [0.48, 0.005]], fine ? 12 : 6, 0.6);
  if (fine) {
    // A toothed circle as high as a child, its degrees struck into the rim, and a smaller one on the other side.
    for (const [x, r, teeth] of [[0.50, 0.78, 72], [-0.50, 0.50, 0]] as const) {
      y.hoop(HARD, [x, pivot, z], UP, [0, 0, 1], r, 0.075, 0.022, 48); for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI + TUBE.up; y.beam(HARD, [[x, pivot + cos(a) * 0.08, z + sin(a) * 0.08], [x, pivot + cos(a) * (r - 0.03), z + sin(a) * (r - 0.03)]], () => SIDE, (q) => q ? 0.03 : 0.055, 0.014); }
      for (let k = 0; k < teeth; k++) { const a = k / teeth * 2 * PI, c = (q: number, w: number, s: number): Spot => [x + s, pivot + cos(a + w) * q, z + sin(a + w) * q]; y.quad(HARD, c(r + 0.03, -0.022, 0.011), c(r + 0.03, 0.022, 0.011), c(r + 0.075, 0.013, 0.011), c(r + 0.075, -0.013, 0.011), SIDE, 0, 0); if (k % 2) y.quad(HARD, c(r - 0.02, -0.003, 0.0125), c(r - 0.02, 0.003, 0.0125), c(r + 0.025, 0.003, 0.0125), c(r + 0.025, -0.003, 0.0125), SIDE, 0, 0); }
      yield;
    }
    // The worm that moved it, with its wheel; and weights behind, so that a finger was enough.
    y.round(HARD, [[0.50, pivot - 0.86, z - 0.30], [0.50, pivot - 0.86, z + 0.42]], () => 0.035, 8); y.hoop(HARD, [0.50, pivot - 0.86, z + 0.44], SIDE, UP, 0.12, 0.018, 0.02, 14); y.round(HARD, [[0.50, pivot - 0.80, z + 0.44], [0.50, pivot - 0.92, z + 0.44]], () => 0.008, 4);
    for (const e of [-1, 1]) { const c = at(-1.62, -0.44, e * 0.12); y.turned(HARD, [c[0] - 0.09, c[1], c[2]], [c[0] + 0.09, c[1], c[2]], [[0, 0.01], [0, 0.115], [0.015, 0.125], [0.165, 0.125], [0.18, 0.115], [0.18, 0.01]], 14, 0.5); y.beam(HARD, [c, at(-1.55, -0.26, e * 0.10)], () => T, 0.03, 0.05); }
  }
  y.metal(from, BRASS); yield;
}

/** The steps for whoever looked through it, and the table with what belongs to it. */
export function* beside(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  m.sheet = WITHIN;
  { const { x, z, turn, a, b } = LADDER, p = (u: number, h: number, v: number): Spot => [x + cos(turn) * u - sin(turn) * v, HIGH + h, z + sin(turn) * u + cos(turn) * v];
    for (const [k, h] of [0.24, 0.48, 0.72].entries()) { m.age = 0.3 + 0.1 * k; y.board(p(-a, h - 0.02, b - 0.18 - k * 0.38), p(a, h - 0.02, b - 0.18 - k * 0.38), UP, k === 2 ? 0.42 : 0.30, 0.04, 0.2 + k * 0.27, 0); }
    m.age = 0.35; for (const e of [-1, 1]) { y.board(p(e * (a - 0.03), 0, b), p(e * (a - 0.03), 0.72, -b + 0.35), [0, 0.6, 0.8], 0.05, 0.12, 0.5 + e * 0.1); y.board(p(e * (a - 0.03), 0, -b + 0.05), p(e * (a - 0.03), 1.62, -b + 0.08), [0, 0, 1], 0.05, 0.07, 0.7); y.board(p(e * (a - 0.03), 0.95, b - 0.45), p(e * (a - 0.03), 1.60, -b + 0.08), UP, 0.045, 0.045, 0.1); y.board(p(e * (a - 0.03), 0.22, b - 0.42), p(e * (a - 0.03), 0.98, b - 0.45), [0, 0, 1], 0.045, 0.045, 0.3); }
    yield; }
  const { x, z, turn, a, b, high } = STAND, p = (u: number, h: number, v: number): Spot => [x + cos(turn) * u - sin(turn) * v, HIGH + h, z + sin(turn) * u + cos(turn) * v];
  m.age = 0.3; for (let k = 0; k < 3; k++) y.board(p(-a, high - 0.02, -b + (k + 0.5) * b * 2 / 3), p(a, high - 0.02, -b + (k + 0.5) * b * 2 / 3), UP, b * 2 / 3 - 0.006, 0.04, 0.15 + k * 0.3, 0);
  for (const u of [-1, 1]) for (const v of [-1, 1]) y.board(p(u * (a - 0.06), 0, v * (b - 0.06)), p(u * (a - 0.06), high - 0.04, v * (b - 0.06)), [0, 0, 1], 0.06, 0.06, 0.4 + u * 0.1); for (const v of [-1, 1]) y.board(p(-a + 0.06, high - 0.10, v * (b - 0.06)), p(a - 0.06, high - 0.10, v * (b - 0.06)), [0, 0, 1], 0.09, 0.03, 0.6); yield;
  // A case with eyepieces, two of them beside it, a book left open, a lamp with a red pane.
  m.age = 0.4; y.board(p(-0.32, high + 0.035, -0.12), p(0.02, high + 0.035, -0.12), UP, 0.20, 0.07, 0.8); y.board(p(-0.32, high + 0.15, -0.235), p(0.02, high + 0.15, -0.235), [0, 0, 1], 0.19, 0.02, 0.3);
  let from = m.points; m.age = 0.08; for (let k = 0; k < 5; k++) { const c = k < 4 ? p(-0.27 + k * 0.08, high + 0.07, -0.12) : p(0.18, high, 0.10), r = 0.017 + 0.007 * rand2(k, 1, 825); y.turned(HARD, c, [c[0], c[1] + 0.1, c[2]], [[0, r], [0.035, r], [0.036, r + 0.008], [0.05, r + 0.008], [0.052, 0.004]], 9, 0.9); } y.metal(from, BRASS);
  from = m.points; m.age = 0.35; const c = p(0.40, high, -0.12); y.turned(HARD, c, [c[0], c[1] + 1, c[2]], [[0, 0.075], [0.02, 0.078], [0.03, 0.055], [0.15, 0.058], [0.16, 0.08], [0.175, 0.03], [0.22, 0.026], [0.225, 0.034], [0.23, 0.005]], 11, 0.4); y.hoop(HARD, [c[0], c[1] + 0.23, c[2]], SIDE, UP, 0.075, 0.008, 0.008, 9, 0, PI); y.metal(from, BRASS); yield;
  book(y, p(0.02, high + 0.004, 0.16), turn + 0.25, 0.8); from = m.points; m.age = 0.5; for (const e of [0, 1]) { const q = p(-0.36, high + 0.012 + e * 0.045, 0.14); y.board([q[0] - cos(turn + e * 0.4) * 0.13, q[1] + 0.01, q[2] - sin(turn + e * 0.4) * 0.13], [q[0] + cos(turn + e * 0.4) * 0.13, q[1] + 0.01, q[2] + sin(turn + e * 0.4) * 0.13], UP, 0.19, 0.042, e * 0.4 + 0.2); } y.metal(from, LEATHER); void DARK; yield;
}
/** A book that lies open: two curved leaves of old paper on their cover. */
export function book(y: WorkSlip, c: Spot, turn: number, size: number, tilt = 0): void {
  const { m } = y, was = m.age, p = (u: number, h: number, v: number): Spot => [c[0] + (cos(turn) * u - sin(turn) * v) * size, c[1] + h * size + tilt * u, c[2] + (sin(turn) * u + cos(turn) * v) * size];
  m.age = 0.95; for (const e of [-1, 1]) y.patch(CLOTH, 4, 2, (i, j) => { const t = i / 4, h = 0.012 + 0.045 * sin(t * PI * 0.92 + 0.12) * (1 - 0.35 * t); return { p: p(e * t * 0.23, h, (j / 2 - 0.5) * 0.33), n: [e * (t - 0.3) * 0.5 * cos(turn), 1, e * (t - 0.3) * 0.5 * sin(turn)], u: 0.30 + 0.02 * t, v: 0.30 + 0.02 * j, shade: 0.93 }; });
  m.age = 0.6; y.board(p(-0.25, 0.003, 0), p(0.25, 0.003, 0), UP, 0.36 * size, 0.008, 0.3); m.age = was;
}
void deg;

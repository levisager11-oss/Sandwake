// The bell: cast of bronze for a tower that stands no more, as high as two men can reach, brown where hands and ropes have rubbed it and green in every fold.
// Two rows of letters run round it that nobody can read any more. Its crown is six horned beasts that have bitten into its shoulder, and from its lip a piece is missing.
import { aim, frame } from "../craft/frame";
import { bar, bolts } from "../craft/parts";
import { noise, rand2 } from "../../world/noise";
import { CLAY } from "../places/cave-stone.glsl";
import { COPPER, WOOD } from "../places/mould";
import { curve, late, rest, smooth, unit, type Shop, type Spot } from "./shop";

const { abs, cos, max, min, PI, sin } = Math;
/** Its lip, its shoulder, the ring of its harness (heights round its middle, m). */
const LIP = -1.35, TOP = 0.78, RING = 2.7;
/** Its outline without any ornament: height, radius; and inside. */
const OUTER = [[-1.35, 1.185], [-1.24, 1.175], [-1.08, 1.115], [-0.88, 1.018], [-0.6, 0.922], [-0.25, 0.842], [0.1, 0.788], [0.38, 0.752], [0.55, 0.722], [0.66, 0.665], [0.735, 0.565], [0.77, 0.42], [0.782, 0.1]] as const;
const INNER = [[-1.35, 1.075], [-1.2, 1.035], [-0.9, 0.93], [-0.5, 0.835], [0, 0.735], [0.4, 0.672], [0.58, 0.58], [0.66, 0.40], [0.68, 0.02]] as const;
/** Bands that stand out round it: from where, how high, how far (m). */
const BANDS = [[-1.175, 0.045, 0.026], [-1.105, 0.026, 0.014], [-0.80, 0.030, 0.014], [-0.755, 0.052, 0.026], [-0.685, 0.030, 0.014], [0.115, 0.028, 0.013], [0.16, 0.042, 0.022], [0.505, 0.042, 0.022], [0.565, 0.026, 0.013]] as const;
/** Where a piece of the lip is gone: on which side, how wide and how high (radians, m). */
const CHIP = { at: 2.15, wide: 0.23, high: 0.27 };
const chipped = (a: number): number => { const d = Math.atan2(sin(a - CHIP.at), cos(a - CHIP.at)) / CHIP.wide; return abs(d) >= 1 ? 0 : CHIP.high * (1 - d * d) ** 0.7 * (0.82 + 0.18 * cos(d * 11 + 1)); };

const radius = (y: number): number => curve(OUTER, y);
/** The surface: at an angle, at a height, so far out of it. */
const on = (a: number, y: number, off = 0): Spot => { const r = radius(y) + off; return [cos(a) * r, y, sin(a) * r]; };
const facing = (a: number, y: number): Spot => { const e = 0.01, lean = (radius(y + e) - radius(y - e)) / (2 * e); return unit([cos(a), -lean, sin(a)]); };
/** How much still shines brown: where it has been touched, on every edge, and where the wind has blown sand against it. */
const rubbed = (a: number, y: number): number => 0.40 + 0.34 * noise(cos(a) * 1.5 + 4, sin(a) * 1.5 + y * 1.1, 731) + 0.16 * smooth(-0.95, -1.3, y) - 0.12 * smooth(0.6, 0.76, y);

function* cast(y: Shop): Generator<void> {
  const { m } = y, round = y.some(36, 18), rows: [number, number, number, number][] = []; m.sheet = COPPER; m.age = 0.62;
  const plain = y.detail === 2 ? [-1.35, -1.29, -1.22, -1.04, -0.93, -0.58, -0.40, -0.2, 0, 0.27, 0.40, 0.62, 0.68, 0.735, 0.765, 0.78] : [-1.35, -1.24, -1.05, -0.86, -0.55, -0.15, 0.2, 0.52, 0.66, 0.75, 0.78];
  for (const h of plain) rows.push([h, 0, 0, 1]);
  if (y.detail === 2) for (const [from, high, out] of BANDS) rows.push([from, 0, -0.4, 0.5], [from + high * 0.22, out, 0.4, 1], [from + high * 0.78, out, 0.45, 1], [from + high, 0, -0.4, 0.58]);
  rows.sort((a, b) => a[0] - b[0]);
  // (`v` is the number of the row.)
  const N = rows.length - 1, row = (v: number): [number, number, number, number] => { const k = min(N - 1, max(0, Math.floor(v * N + 1e-6))), t = v * N - k; return [0, 1, 2, 3].map((q) => rows[k][q] + (rows[k + 1][q] - rows[k][q]) * t) as [number, number, number, number]; };
  /** Near the piece that is gone everything ends higher up. */
  const lifts = (h: number, a: number): number => { const c = chipped(a), top = LIP + CHIP.high * 1.15; return h >= top ? h : max(h, LIP + c + (h - LIP) * (top - LIP - c) / (top - LIP)); };
  yield* y.skins(CLAY, round, rows.map((_, k) => k / N), (u, v) => { const [h, out] = row(v), a = u * 2 * PI, q = lifts(h, a); return on(a, q, out * smooth(LIP + CHIP.high * 1.1, LIP + CHIP.high * 1.3, q + (chipped(a) ? 0 : 9))); }, (u, v, p) => { const [h, , worn, shade] = row(v), a = u * 2 * PI, c = chipped(a); return { u: a * 1.05, v: p[1], worn: min(1, max(0, rubbed(a, h) + worn) + (c > 0.02 && h < -1.3 ? 0.5 : 0)), shade }; }, -1);
  yield;
  // The edge below, and the inside, which has never been polished: grey and green, and dark further up.
  const lip: number[][] = [[], []], a0 = y.some(36, 18);
  for (let i = 0; i <= a0; i++) { const a = i / a0 * 2 * PI, h = LIP + chipped(a), r1 = radius(h), r0 = curve(INNER, h), c = chipped(a) > 0.02; for (const [k, r] of [[0, r1], [1, r0]] as const) lip[k].push(y.put(CLAY, cos(a) * r, h - 0.004, sin(a) * r, c ? [-cos(a) * 0.2, -0.9, -sin(a) * 0.2] : [0, -1, 0], a, r, undefined, 0.85, c ? 0.95 : 0.8)); }
  for (let i = 0; i < a0; i++) { m.face(lip[0][i], lip[0][i + 1], lip[1][i]); m.face(lip[1][i], lip[0][i + 1], lip[1][i + 1]); }
  const inside = y.detail === 2 ? [-1.35, -1.2, -0.9, -0.4, 0.2, 0.5, 0.68] : [-1.35, -0.9, 0, 0.6];
  yield* y.skins(CLAY, y.some(24, 12), inside.map((h) => (h + 1.35) / 2.03), (u, v) => { const a = u * 2 * PI, h = lifts(-1.35 + v * 2.03, a), r = curve(INNER, h); return [cos(a) * r, h, sin(a) * r]; }, (u, v, p) => ({ u: u * 6, v: p[1], worn: 0.15, shade: 0.62 - 0.5 * v }), 1);
  yield;
}
/** Letters: a stem or two, and strokes that go out from it. Every one is another, and all are of one hand. */
function* letters(y: Shop): Generator<void> {
  if (y.detail < 2) return;
  y.m.sheet = COPPER; y.m.age = 0.55;
  for (const [n, many, base, high, seed] of [[0, 23, 0.235, 0.215, 733], [1, 26, -1.045, 0.150, 737]] as const) for (let i = 0; i < many; i++) {
    const d = (k: number): number => rand2(i, k, seed), a0 = (i + 0.5) / many * 2 * PI + n * 0.1, r = radius(base + high / 2), wide = high * 0.62; if (n === 0 && i === 0 || n === 1 && i % 13 === 0) { const c = facing(a0, base + high / 2); for (const h of [0.3, 0.7]) { const p = on(a0, base + high * h, 0.004); y.ridge(CLAY, [p[0], p[1] - 0.014, p[2]], [p[0], p[1] + 0.014, p[2]], c, 0.034, 0.014, { u: a0, v: base, worn: 0.8 }); } continue; }
    if (n === 1 && chipped(a0) > 0) continue;
    const at = (x: number, h: number): Spot => on(a0 + (x - 0.5) * wide / r, base + high * h, 0.002), stroke = (x0: number, h0: number, x1: number, h1: number): void => y.ridge(CLAY, at(x0, h0), at(x1, h1), facing(a0 + ((x0 + x1) / 2 - 0.5) * wide / r, base + high * (h0 + h1) / 2), high * 0.15, 0.013 + 0.006 * (1 - n), { u: a0, v: base, worn: 0.75 + 0.25 * d(9) });
    const x = d(1) < 0.5 ? 0.18 : d(1) < 0.8 ? 0.5 : 0.82, s = x > 0.6 ? -1 : 1; stroke(x, 0, x, 1);
    if (d(2) < 0.55) stroke(x, 1, x + s * 0.6, d(3) < 0.5 ? 0.78 : 1); else if (d(2) < 0.8) { stroke(x, 0.62, x + s * 0.55, 0.98); }
    if (d(4) < 0.6) stroke(x, 0.5, x + s * 0.62, 0.5 - 0.22 * d(5)); if (d(6) < 0.5) stroke(x + s * 0.6, d(4) < 0.6 ? 0.45 : 0.7, x + s * 0.6, 0.02); else if (d(6) < 0.75) stroke(x - 0.02, 0.02, x + s * 0.6, 0.12);
    if (late()) yield* rest();
  }
  yield;
}
/** Six beasts: each a neck that comes out of the post in the middle, bends over and down, and a horned head that has bitten into the shoulder of the bell. */
function* crown(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2; m.sheet = COPPER; m.age = 0.5;
  y.spar(CLAY, [[0, TOP - 0.02, 0], [0, TOP + 0.06, 0], [0, 1.16, 0], [0, 1.26, 0]], [0.19, 0.125, 0.105, 0.13], y.some(10, 6), 0, (k) => [0, 0.1, 0.4, 0.7][k], undefined, (k) => [0.4, 0.5, 0.7, 0.9][k]);
  for (let i = 0; i < 6; i++) {
    const a = (i + 0.5) / 6 * 2 * PI, c = cos(a), s = sin(a), at = (r: number, h: number, side = 0): Spot => [c * r - s * side, h, s * r + c * side];
    const neck = fine ? [[0.10, 1.11, 0.088], [0.17, 1.215, 0.084], [0.27, 1.268, 0.078], [0.37, 1.248, 0.074], [0.448, 1.18, 0.075], [0.488, 1.095, 0.080]] : [[0.10, 1.12, 0.09], [0.27, 1.26, 0.08], [0.45, 1.17, 0.08], [0.51, 0.99, 0.10], [0.50, 0.76, 0.05]];
    y.spar(CLAY, neck.map(([r, h]) => at(r, h)), neck.map((q) => q[2]), fine ? 7 : 4, i, (k) => [0.2, 0.5, 0.6, 0.6, 0.5, 0.4][k] ?? 0.5, undefined, (k) => [0.6, 0.8, 1, 1, 1, 0.95][k] ?? 1);
    if (!fine) continue;
    // The skull with a long muzzle, seen from outside, and the jaw behind it. (How far out, how high, half its width, half its depth.)
    const skull = (path: readonly (readonly number[])[], worn: readonly number[], shade: readonly number[], under: number): void => y.skin(CLAY, 8, path.map((_, k) => k / (path.length - 1)), (u, v) => {
      const n = path.length - 1, k = min(n - 1, Math.floor(v * n + 1e-6)), t = v * n - k, q = [0, 1, 2, 3].map((j) => path[k][j] + (path[k + 1][j] - path[k][j]) * t), w = u * 2 * PI, x = cos(w), z = sin(w);
      return at(q[0] + Math.sign(z) * abs(z) ** 0.8 * q[3] * (z > 0 ? 1 : under), q[1], Math.sign(x) * abs(x) ** 0.8 * q[2]);
    }, (u, v) => { const k = Math.round(v * (path.length - 1)), top = max(0, sin(u * 2 * PI)); return { u: u * 0.6 + i, v: v * 0.4, worn: worn[k] * (0.3 + 0.7 * top), shade: shade[k] * (0.7 + 0.3 * top) }; });
    skull([[0.482, 1.12, 0.060, 0.058], [0.505, 1.055, 0.098, 0.086], [0.512, 0.99, 0.104, 0.086], [0.510, 0.935, 0.076, 0.058], [0.506, 0.88, 0.062, 0.048], [0.503, 0.835, 0.068, 0.056], [0.500, 0.795, 0.052, 0.040], [0.500, 0.765, 0.030, 0.020]], [0.4, 0.8, 0.9, 0.5, 0.8, 1, 0.8, 0.2], [0.8, 1, 1, 0.85, 1, 1, 0.85, 0.5], 0.6);
    skull([[0.440, 1.04, 0.058, 0.036], [0.425, 0.96, 0.056, 0.030], [0.425, 0.87, 0.046, 0.028], [0.432, 0.80, 0.036, 0.022]], [0.1, 0.2, 0.3, 0.1], [0.5, 0.55, 0.55, 0.4], 1);
    for (let k = 1; k < 5; k++) { const [r, h, w] = neck[k], [r1, h1, w1] = neck[k + 1], l = Math.hypot(h1 - h, r1 - r), nr = -(h1 - h) / l, nh = (r1 - r) / l; y.ridge(CLAY, at(r + nr * w * 0.9, h + nh * w * 0.9), at(r1 + nr * w1 * 0.85, h1 + nh * w1 * 0.85), unit([c * nr, nh, s * nr]), 0.05, 0.040, { u: i, v: h, worn: 0.9 }); }
    for (const e of [-1, 1]) {
      // Horns that stand out and up, brows, the eyes under them, nostrils.
      y.spar(CLAY, [at(0.545, 1.10, e * 0.055), at(0.610, 1.155, e * 0.092), at(0.655, 1.235, e * 0.108), at(0.650, 1.325, e * 0.090)], [0.033, 0.027, 0.018, 0.005], 5, i + e, (k) => 0.4 + 0.2 * k);
      y.ridge(CLAY, at(0.590, 1.075, e * 0.058), at(0.572, 0.965, e * 0.086), unit([c, 0.25, s]), 0.046, 0.034, { u: i, v: 1, worn: 1 });
      y.spar(CLAY, [at(0.560, 1.005, e * 0.080), at(0.578, 1.000, e * 0.104)], [0.024, 0.012], 5, i, () => 1);
      y.ridge(CLAY, at(0.556, 0.862, e * 0.030), at(0.548, 0.812, e * 0.040), unit([c, 0, s]), 0.030, 0.020, { u: i, v: 1, worn: 1 });
      if (late()) yield* rest();
    }
    if (late()) yield* rest();
  }
  yield;
}
/** What it once hung on in its tower, and hangs on now: the beam with its irons, two strops, the ring. */
function* stock(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2, Y = 1.57; m.sheet = 0; m.age = 0.72;
  // An oaken beam, thicker in its middle, with split ends.
  const long = [-1.02, -0.72, -0.34, 0.34, 0.72, 1.02]; y.beam(WOOD, long.map((x): Spot => [x, Y + (abs(x) < 0.5 ? 0.015 : 0), 0]), () => [0, 1, 0], (k) => [0.26, 0.30, 0.36, 0.36, 0.30, 0.26][k], (k) => [0.24, 0.30, 0.40, 0.40, 0.30, 0.24][k], undefined, undefined, 3);
  for (const e of [-1, 1]) y.quad(WOOD, [e * 1.02, Y - 0.12, -0.13], [e * 1.02, Y - 0.12, 0.13], [e * 1.02, Y + 0.12, 0.13], [e * 1.02, Y + 0.12, -0.13], [e, 0, 0], 0.26, 0.24, 5, 0.3);
  if (fine) {
    m.age = 0.62;
    // Straps of iron that go through the crown and over the beam, and bands round its ends.
    y.iron("steel", (s) => {
      for (const x of [-0.27, 0.27]) for (const [z, w] of [[-0.193, 0.075], [0.193, 0.075]] as const) { bar(s, [x, 1.08, z], [x, Y + 0.225, z], w, 0.024, [0, 0, 1]); }
    }, 0.5); if (late()) yield* rest();
    y.iron("steel", (s) => {
      for (const x of [-0.27, 0.27]) { bar(s, [x, Y + 0.225, -0.205], [x, Y + 0.225, 0.205], 0.075, 0.024); bar(s, [x, 1.09, -0.20], [x, 1.09, 0.20], 0.05, 0.05); }
      for (const x of [-0.86, 0.86]) for (const [p, q, up] of [[[x, Y - 0.145, -0.15], [x, Y - 0.145, 0.15], [0, 1, 0]], [[x, Y + 0.145, -0.15], [x, Y + 0.145, 0.15], [0, 1, 0]], [[x, Y - 0.15, -0.15], [x, Y + 0.15, -0.15], [0, 0, 1]], [[x, Y - 0.15, 0.15], [x, Y + 0.15, 0.15], [0, 0, 1]]] as const) bar(s, p, q, 0.085, 0.014, up);
    }, 0.5); if (late()) yield* rest();
    y.iron("steel", (s) => {
      const g = frame(); for (const x of [-0.27, 0.27]) for (const z of [-0.13, 0.13]) { aim(g, x, Y + 0.235, z, x, Y + 0.30, z, 1, 0, 0); s.place(g).turned([{ x: 0, r: 0.030 }, { x: 0.026, r: 0.030 }, { x: 0.03, r: 0.016 }, { x: 0.055, r: 0.016 }], 6); }
      s.home(); bolts(s, 0, Y + 0.222, 0, 0.11, 4, 0.02);
    }, 0.5);
  }
  yield;
  // Two strops, each twice round the beam, up to the ring.
  for (const e of [-1, 1]) {
    const x = e * 0.60, up: Spot[] = fine ? [[x, Y + 0.17, -0.155], [x * 0.88, Y + 0.38, -0.12], [x * 0.52, RING - 0.62, -0.075], [x * 0.12, RING - 0.13, -0.03]] : [[x, Y + 0.15, 0], [0, RING - 0.1, 0]];
    y.strop(up, 0.036); y.strop(up.map(([a, b, c]): Spot => [a, b, -c]), 0.036);
    if (late()) yield* rest();
    if (fine) for (const q of [-0.045, 0.045]) { if (late()) yield* rest(); y.strop([[x + q, Y + 0.17, -0.165], [x + q, Y - 0.17, -0.175], [x + q, Y - 0.17, 0.175], [x + q, Y + 0.17, 0.165]], 0.034, 0.2); }
  }
  y.eye(RING);
  yield;
}
/** Its clapper hangs by itself, round this place (m): a shank, a heavy head, and the end below it. */
export const PIVOT: Spot = [0, 0.56, 0];
function* clapper(y: Shop): Generator<void> {
  y.m.sheet = 0; y.m.age = 0.75;
  y.iron("steel", (s) => { const g = frame(); aim(g, ...PIVOT, PIVOT[0], PIVOT[1] - 1, PIVOT[2], 1, 0, 0); s.place(g).turned([{ x: -0.04, r: 0.05 }, { x: 0.05, r: 0.05 }, { x: 0.08, r: 0.034 }, { x: 1.18, r: 0.045 }, { x: 1.30, r: 0.10 }, { x: 1.42, r: 0.165 }, { x: 1.54, r: 0.165 }, { x: 1.65, r: 0.09 }, { x: 1.72, r: 0.05 }, { x: 1.93, r: 0.045 }, { x: 1.96, r: 0.02 }], y.some(10, 5)); }, 0.7);
  yield;
}
/** In small steps. The clapper is the last of it: what it gives back is where its points begin. */
export function* raiseBell(y: Shop): Generator<void, number> { yield* cast(y); yield* letters(y); yield* crown(y); yield* stock(y); const from = y.m.points; yield* clapper(y); return from; }

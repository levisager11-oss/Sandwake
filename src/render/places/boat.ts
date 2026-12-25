// Puts the boat in the salt together: planks, ribs and seats, the salt it is full of and the rim that has grown round it, a
// stump of mast with a rag, and the oar beside it.
import { edgeAt, fillAt, halfAt, keelAt, LONG, type BoatPlace } from "../../world/boat";
import { hull } from "../../world/giant-ground";
import { noise, rand2 } from "../../world/noise";
import { PAINTED, SALTY, SAND, WHOLE, WOOD, type Mould, type Parts } from "./mould";
import { LINEN } from "./ship-masts";
import { grain } from "./ship-slip";
import { Slip, type Detail, type Spot } from "./slip";
import { rag } from "./things";

const { abs, cos, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0];
class BoatSlip extends Slip {
  constructor(m: Mould, readonly of: BoatPlace, detail: Detail, zero: number) { super(m, of.boat.h, detail, zero); }
  day(): number { return 1; }
}

/** Rows of planks on each side. */
const ROWS = 6;
function* shell(y: BoatSlip): Generator<void> {
  const { m, detail, of: { seed } } = y, fine = detail === 2, N = fine ? 14 : 6, step = fine ? 1 : 2, dice = (a: number, b: number): number => rand2(a, b, 693 + Math.floor(seed * 97));
  const at = (s: number, v: number, side: number, off: number): Spot => [side * (halfAt(s, v) + off), keelAt(s) + (edgeAt(s) - keelAt(s)) * v, s], gone = (j: number, side: number, k: number): boolean => fine && side < 0 && j === 4 && k > 7 && k < 11 || dice(j * 2 + side, 9) < 0.06 && k > 3 && k < 8;
  for (const side of [1, -1]) for (let j = 0; j < ROWS; j += step) for (const inner of fine ? [false, true] : [false]) {
    let last: number[] | null = null; const v0 = (j / ROWS) ** 1.25, v1 = ((j + step) / ROWS) ** 1.25, g = grain(dice(j, side + 2)); m.age = 0.55 + 0.4 * dice(j, side + 5);
    m.sheet = SALTY + (j === ROWS - 2 && !inner ? PAINTED : 0);
    for (let k = 0; k <= N; k++) {
      const s = 0.03 + (LONG - 0.06) * k / N, e = inner ? -1 : 1, t = k / N * 2 - 1, n: Spot = [side * e * (0.55 + 0.45 * v1), (0.62 - 1.0 * v1 - 0.25 * (inner ? -1 : 0)) * -e * 0.8 + 0.12, t * abs(t) * 1.3 * e], torn = !gone(j, side, k) && (gone(j, side, k + 1) || gone(j, side, k - 1)) ? 0.02 + 0.3 * dice(k, j) : gone(j, side, k) ? -0.4 : WHOLE;
      const low = 0.75 * (1 - v0) + 0.25, row = [[v0, inner ? -0.02 : 0.028], [v1, inner ? -0.02 : 0.004]].map(([v, off], q) => y.put(WOOD, ...at(s, v, side, off), n, s + j, g + 0.104 * q, torn, inner ? 0.55 + 0.45 * v : 0.6 + 0.4 * v, inner ? 0.5 : min(1, low * 0.9)));
      if (last) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); } last = row;
    }
    if (j % 2) yield;
  }
  m.sheet = SALTY; m.age = 0.7;
  // The edge, both posts, and inside ribs and seats.
  for (const side of [1, -1]) y.beam(WOOD, Array.from({ length: N + 1 }, (_, k): Spot => at(0.05 + (LONG - 0.1) * k / N, 1, side, 0.0)), () => UP, 0.075, 0.06, [true, true, true]);
  for (const s of [0, LONG]) y.beam(WOOD, (fine ? [0, 0.3, 0.7, 1, 1.22] : [0, 1.2]).map((v): Spot => [0, keelAt(s) + (edgeAt(s) - keelAt(s)) * v - (v ? 0 : 0.2), s + (s ? 1 : -1) * (0.01 + 0.03 * v * v)]), () => [0, 0, 1], 0.075, 0.11);
  yield;
  if (!fine) return;
  for (let k = 1; k < 10; k++) for (const side of [1, -1]) { const s = LONG * k / 10; m.age = 0.45 + 0.4 * dice(k, side + 8); y.beam(WOOD, [0.12, 0.35, 0.65, 1].map((v): Spot => at(s, v, side, -0.045)), (q) => [-side, 0.9 - q * 0.3, 0], 0.05, 0.045, [true, true, true], undefined, k); }
  yield;
  for (const [n, s] of [1.75, 3.3, 5.75].entries()) { const h = keelAt(s) + (edgeAt(s) - keelAt(s)) * 0.72, w = halfAt(s, 0.72) - 0.03; m.age = 0.75; if (n !== 1) y.beam(WOOD, [[-w, h, s], [w, h, s]], () => UP, 0.24, 0.035); else y.beam(WOOD, [[-w, h, s], [0.2, h - 0.10, s + 0.05]], () => UP, 0.24, 0.035, undefined, (q) => q ? -0.04 : WHOLE); }
  yield;
}
/** What it is full of, and the rim round it; both of salt, given over the salt round about. */
function* salt(y: BoatSlip): Generator<void> {
  const { m, detail, of: { seed, boat: { h, level } } } = y, fine = detail === 2; m.sheet = SALTY;
  if (fine) {
    const N = 16, M = 7, rows: number[][] = [];
    for (let k = 0; k <= N; k++) { const s = 0.35 + (LONG - 0.7) * k / N; rows.push(Array.from({ length: M + 1 }, (_, q) => { const t = q / M * 2 - 1, high = keelAt(s) + fillAt(s, t, seed), v = min(0.97, max(0.05, (high - keelAt(s)) / (edgeAt(s) - keelAt(s)))), x = t * (halfAt(s, v) - 0.015); m.age = 0.25 + 0.2 * noise(s, x, 694); const id = y.put(SAND, x, high, s, [-0.1 - 0.2 * t, 1, 0.1 * sin(s * 2)], x, s, WHOLE, 0.72 + 0.28 * (1 - t * t)); m.on[id * 4 + 3] = 9; return id; })); if (k) for (let q = 0; q < M; q++) { m.face(rows[k - 1][q], rows[k - 1][q + 1], rows[k][q]); m.face(rows[k][q], rows[k - 1][q + 1], rows[k][q + 1]); } }
    yield;
  }
  // Two rims, one in the other, highest where it leans.
  const N = fine ? 44 : 14; let first: number[] = [], last: number[] = [];
  for (let k = 0; k <= N; k++) {
    if (k === N) { for (let q = 0; q + 1 < last.length; q++) { m.face(last[q], last[q + 1], first[q]); m.face(first[q], last[q + 1], first[q + 1]); } break; }
    const a = k / N * 2 * PI, c = cos(a), e = sin(a), [s, , low] = hull(h, 0, level, e * LONG * 0.47), lean = max(0, c), wave = noise(c * 2.1 + seed * 30, e * 2.1, 695), out = 0.30 + 0.35 * lean + 0.22 * wave, wide = max(0.12, halfAt(max(0.2, min(LONG - 0.2, s)), max(0.05, (0.15 - low) * 0.4 + 0.45))), x0 = c * wide, z0 = e * LONG * 0.485, nx = c, nz = e * 0.8, high = 0.16 + 0.12 * lean + 0.05 * wave;
    m.age = 0.3 + 0.3 * wave;
    const row = (fine ? [[out + 0.06, -0.05, 1, 0.1, 0.6], [out + 0.09, high * 0.55, 1, 0.2, 0.95], [out, high * 0.62, 0.3, 1, 1], [out * 0.45, high * 0.60, 0, 1, 0.7], [out * 0.44, high * 1.05, 0.9, 0.4, 0.95], [-0.10, high * 1.15, 0, 1, 0.8]] : [[out + 0.08, -0.05, 1, 0.3, 0.9], [-0.1, high, 0.2, 1, 1]]).map(([o, up, side, top, shade]) => m.put({ x: x0 + nx * o, y: up, z: z0 + nz * o, nx: nx * side, ny: top, nz: nz * side, u: 0, v: 0, left: WHOLE, sway: 0, shade, worn: 0 }, SAND, [x0, z0, WHOLE, 9]));
    if (k) for (let q = 0; q + 1 < row.length; q++) { m.face(last[q], last[q + 1], row[q]); m.face(row[q], last[q + 1], row[q + 1]); } else first = row;
    last = row;
  }
  yield;
}
/** The stump of its mast with what is left of a sail, and the oar somebody planted beside it. */
function* spars(y: BoatSlip): Generator<void> {
  const { m, detail, of: { boat: { oar } }, h } = y, fine = detail === 2, thick = fine ? 1 : 1.8; m.sheet = SALTY; m.age = 0.65;
  y.beam(WOOD, [[0, 0.1, 2.55], [0.02, 1.5, 2.62], [0.05, 2.75, 2.72]], () => [0, 0, 1], (k) => (0.085 - 0.012 * k) * thick, (k) => (0.085 - 0.012 * k) * thick, undefined, (k) => k === 2 ? -0.03 : WHOLE);
  /** A rag of plain linen (that part of the painted sheet, see ship-masts.ts). */
  const linen = (a: readonly number[], b: readonly number[], along: readonly number[], long: number): void => { const from = m.points; m.sheet = 0; rag(m, a, b, along, long, 0, 0.9); for (let k = from; k < m.points; k++) { m.on[k * 4] = LINEN[0] + (m.on[k * 4] - 0.2) / 0.09 * (LINEN[1] - LINEN[0]); m.on[k * 4 + 1] = LINEN[2] + m.on[k * 4 + 1] / 0.1 * (LINEN[3] - LINEN[2]); } m.sheet = SALTY; };
  const top = y.at(0.04, 2.6, 2.70), low = y.at(0.03, 1.55, 2.62); m.age = 0.35; linen(top, low, [0.88, -0.42, 0.2], 1.5); m.age = 0.8;
  yield;
  const { x, z, lean } = oar, X = (t: number): [number, number, number] => [x + lean * t * 0.6, t - 0.35, z - lean * t], f = (t: number): Spot => { const [a, b, c] = X(t), [s, q, e] = hull(h, a, b + y.of.boat.level, c); return [q, e, s]; };
  y.beam(WOOD, [f(0), f(1.4), f(2.35)], () => [0, 0, 1], 0.05 * thick, 0.05 * thick); y.beam(WOOD, [f(2.3), f(2.5), f(3.05)], () => [0, 0, 1], (k) => [0.05, 0.15, 0.17][k], 0.026, undefined, (k) => k === 2 ? 0.02 : WHOLE);
  // A strip of cloth is tied to it.
  m.age = 0.2; const c = X(2.28); linen([c[0], c[1] + 0.06, c[2]], [c[0], c[1] - 0.12, c[2]], [0.92, -0.35, 0.15], 0.9);
  yield;
}

/** In small steps. */
export function* raiseBoat(m: Mould, p: BoatPlace, zero: number, flock: (m: Mould, seed: number) => void): Generator<void, Parts> {
  let plain = 0, full = 0;
  for (const detail of [1, 2] as const) {
    const y = new BoatSlip(m, p, detail, zero);
    yield* shell(y); yield* salt(y); yield* spars(y);
    if (detail === 1) { plain = m.corners; m.body = m.points; flock(m, p.seed); full = m.corners; }
  }
  return { near: [plain, m.corners], far: [0, full], birds: [plain, full], cast: [0, plain] };
}

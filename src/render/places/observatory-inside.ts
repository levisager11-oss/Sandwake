// What was left in the room of the tower: charts of the sky painted on its plaster, a round table under the orrery with the work of the last
// evening still on it, shelves, a desk, a clock, a globe of the stars, a sphere of rings, and under the stair what nobody needed any more.
import { deg, FOOT, INNER, round, TAU } from "../../world/observatory-form";
import { CASE, CHAIR, CLOCK, DESK, GLOBE, SHELF, SPHERE, TABLE } from "../../world/observatory-things";
import { noise, rand2 } from "../../world/noise";
import { BRASS, CANVAS, DARK, ENAMEL, LEATHER, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { barrel, crate } from "./goods";
import { book } from "./observatory-telescope";
import { CHART, CLOTH, GLASS, HARD, WHOLE, WITHIN, WOOD } from "./mould";
import { CLAY } from "./cave-stone.glsl";
import { unit } from "./slip";

const { abs, cos, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0];
type On = (u: number, h: number, v: number) => Spot;
/** The space of something that stands on the floor: `u` to its right, up from the floor, `v` out of its front, which looks to the middle of the room. */
const stands = (q: { x: number; z: number; turn: number }): { p: On; e: Spot; n: Spot } => { const c = cos(q.turn), s = sin(q.turn), e: Spot = [c, 0, s], n: Spot = [-s, 0, c]; return { e, n, p: (u, h, v) => [q.x + e[0] * u + n[0] * v, FOOT + h, q.z + e[2] * u + n[2] * v] }; };

/** A chart on the wall: where round it, how high its middle, how wide; `sort`: which stars. */
function chart(y: WorkSlip, a: number, h: number, r: number, sort: number, age: number): void {
  const { m } = y; m.sheet = CHART + WITHIN; m.age = age;
  y.patch(CLAY, 28, 4, (i, j) => { const w = i / 28 * TAU, q = max(0.001, [0, 0.4, 0.75, 0.96, 1.045][j]), s = sin(w) * q, t = cos(w) * q, b = a + s * r / INNER, d = round(b, INNER - 0.055, h + t * r); return { p: d, n: [-sin(b), 0, cos(b)], u: s, v: t, worn: sort }; });
}
export function* charts(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  chart(y, deg(248), 5.15, 1.95, 0.1, 0.42); yield; chart(y, deg(299), 4.75, 1.22, 0.33, 0.30); yield; chart(y, deg(157), 2.05, 1.12, 0.57, 0.62); yield; chart(y, deg(91), 5.25, 1.24, 0.8, 0.36); yield;
  // Beside the door a quarter of a circle of brass, taller than a man, with an arm that slid along its degrees.
  let from = m.points; m.sheet = WITHIN; m.age = 0.16;
  const a0 = deg(36), R = 1.75, h0 = 4.55, c = (w: number, r: number, off = 0.05): Spot => { const s = -sin(w) * r + 0.85, b = a0 + s / INNER, q = round(b, INNER - off, h0 - cos(w) * r); return q; }, N = (w: number, r: number): Spot => { const b = a0 + (-sin(w) * r + 0.85) / INNER; return [-sin(b), 0, cos(b)]; };
  for (const [r, wide] of [[R, 0.10], [R * 0.52, 0.04]] as const) y.patch(HARD, 22, 1, (i, j) => { const w = i / 22 * PI / 2, q = r + (j - 0.5) * wide; return { p: c(w, q), n: N(w, q), u: 0, v: 0, worn: 0.6 }; });
  for (const w of [0, PI / 2, PI / 4]) y.patch(HARD, 4, 1, (i, j) => { const q = 0.02 + (R - 0.02) * i / 4, e = (j - 0.5) * 0.05 / max(0.1, q); return { p: c(w + e, q, 0.045), n: N(w, q), u: 0, v: 0, worn: 0.5 }; });
  y.metal(from, BRASS); yield;
  from = m.points; m.age = 0.5; for (let k = 0; k <= 60; k++) { const w = k / 60 * PI / 2, l = k % 5 ? 0.03 : 0.07, e = 0.0014 / R; y.quad(HARD, c(w - e, R + 0.045 - l, 0.053), c(w + e, R + 0.045 - l, 0.053), c(w + e, R + 0.045, 0.053), c(w - e, R + 0.045, 0.053), N(w, R), 0, 0); } y.metal(from, DARK); yield;
  from = m.points; m.age = 0.10; { const w = 0.98; y.beam(HARD, [c(w, -0.12, 0.09), c(w, R * 0.5, 0.09), c(w, R + 0.10, 0.09)], () => N(w, R * 0.5), 0.035, 0.012); for (const r of [0.10, R - 0.02]) y.turned(HARD, c(w, r, 0.09), c(w, r, 0.15), [[0, 0.03], [0.05, 0.03], [0.055, 0.008]], 8, 0.7); } y.metal(from, BRASS); yield;
}

/** The backs of a row of books, from `u0` to `u1`: some are gone, and the next one leans over. */
function books(y: WorkSlip, p: On, e: Spot, n: Spot, u0: number, u1: number, h: number, seed: number, full: number): void {
  const { m } = y; let u = u0;
  for (let k = 0; u < u1 - 0.05 && k < 40; k++) {
    const d = (c: number): number => rand2(seed, k * 7 + c, 840), w = 0.028 + 0.045 * d(1) ** 1.5, high = 0.19 + 0.13 * d(2), deep = 0.15 + 0.05 * d(3); if (d(4) > full) { u += 0.05 + 0.10 * d(5); continue; }
    const lean = d(4) > full * 0.86 ? 0.16 : 0, front = 0.02 + 0.05 * d(6), from = m.points, c = (s: number, t: number, v: number): Spot => p(u + s * w + lean * t * high, h + t * high * (1 - lean * 0.2), v), of = [LEATHER, LEATHER, ENAMEL, DARK, CANVAS][Math.floor(d(7) * 5)];
    m.sheet = WITHIN; m.age = 0.35 + 0.5 * d(8);
    y.quad(HARD, c(0, 0, front), c(1, 0, front), c(1, 1, front), c(0, 1, front), n, 0, 0); y.quad(HARD, c(0, 1, front), c(1, 1, front), c(1, 1, front - deep), c(0, 1, front - deep), UP, 0, 0);
    y.quad(HARD, c(0, 0, front), c(0, 1, front), c(0, 1, front - deep), c(0, 0, front - deep), [-e[0], 0, -e[2]], 0, 0); y.quad(HARD, c(1, 0, front), c(1, 1, front), c(1, 1, front - deep), c(1, 0, front - deep), e, 0, 0);
    y.metal(from, of); u += w + 0.003 + lean * high;
  }
}
/** A book that lies shut: leather round a block of pages. `c`: the middle of its lower side. */
export function tome(y: WorkSlip, c: Spot, turn: number, long: number, wide: number, thick: number, of: readonly [number, number], age: number): void {
  const { m } = y, was = m.age, cs = cos(turn), sn = sin(turn), p = (u: number, h: number, v: number): Spot => [c[0] + cs * u - sn * v, c[1] + h, c[2] + sn * u + cs * v], from = m.points, a = long / 2, b = wide / 2, e: Spot = [cs, 0, sn], g: Spot = [-sn, 0, cs], t = 0.005;
  m.age = age; for (const h of [0, thick - t]) { y.quad(HARD, p(-a, h + t, -b), p(a, h + t, -b), p(a, h + t, b), p(-a, h + t, b), UP, 0, 0); y.quad(HARD, p(-a, h, b), p(a, h, b), p(a, h + t, b), p(-a, h + t, b), g, 0, 0); for (const s of [-1, 1]) y.quad(HARD, p(a * s, h, -b), p(a * s, h, b), p(a * s, h + t, b), p(a * s, h + t, -b), [e[0] * s, 0, e[2] * s], 0, 0); }
  y.quad(HARD, p(-a, 0, -b), p(a, 0, -b), p(a, thick, -b), p(-a, thick, -b), [-g[0], 0, -g[2]], 0, 0); y.metal(from, of);
  m.age = 0.9; const q = 0.006; y.quad(CLOTH, p(-a + q, t, b - q), p(a - q, t, b - q), p(a - q, thick - t, b - q), p(-a + q, thick - t, b - q), g, 0.01, 0.01, 0.3, 0.3); for (const s of [-1, 1]) y.quad(CLOTH, p((a - q) * s, t, -b), p((a - q) * s, t, b - q), p((a - q) * s, thick - t, b - q), p((a - q) * s, thick - t, -b), [e[0] * s, 0, e[2] * s], 0.01, 0.01, 0.3, 0.3); m.age = was;
}
/** A rolled chart. */
function scroll(y: WorkSlip, a: Spot, b: Spot, r: number, age: number): void { y.m.sheet = WITHIN; y.m.age = age; const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); y.turned(CLOTH, a, b, [[0.012, r * 0.15], [0, r * 0.7], [0, r], [l, r * 0.97], [l, r * 0.7], [l - 0.012, r * 0.15]], 8, 0, 0.25); }

export function* shelves(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const { p, e, n } = stands(SHELF), { a, b, high } = SHELF, tiers = [0.06, 0.62, 1.10, 1.56, 2.0]; m.sheet = WITHIN;
  for (const u of [-a, 0, a]) { m.age = 0.25; y.board(p(u, 0, 0), p(u, high, 0), n, 0.045, 2 * b, 0.3 + u * 0.1); }
  for (const h of [...tiers, high]) { m.age = 0.3; y.board(p(-a, h, 0), p(a, h - (h === tiers[2] ? 0.035 : 0), 0), UP, 2 * b, 0.032, h * 0.3); } y.board(p(-a, high * 0.5, -b), p(a, high * 0.5, -b), n, high, 0.02, 0.55); yield;
  for (const [k, h] of tiers.entries()) for (const bay of [0, 1]) {
    const u0 = bay ? 0.05 : -a + 0.05, u1 = bay ? a - 0.05 : -0.05, seed = k * 2 + bay, top = h + 0.017;
    if (seed === 0 || seed === 5) { for (let q = 0; q < 9; q++) { const d = (c: number): number => rand2(q, seed * 9 + c, 841), r = 0.03 + 0.02 * d(1), low = q % 3, u = u0 + 0.10 + (q % 3) * 0.13 + 0.03 * d(2) + (q > 5 ? 0.45 : 0); scroll(y, p(u, top + r + Math.floor(q / 3) % 2 * 0.075, -b + 0.03), p(u + 0.02 * (d(3) - 0.5), top + r + Math.floor(q / 3) % 2 * 0.075, 0.12 + 0.10 * d(4)), r, 0.6 + 0.3 * d(5)); void low; } }
    else if (seed === 3) { const from = m.points; m.age = 0.1; for (const [u, r, t] of [[0.22, 0.055, 0.16], [0.44, 0.04, 0.22], [0.70, 0.07, 0.10], [0.95, 0.035, 0.18]] as const) { const c = p(u, top, 0.02); y.turned(HARD, c, [c[0], c[1] + 1, c[2]], [[0, r], [0.01, r], [0.015, r * 0.35], [t * 0.7, r * 0.25], [t * 0.75, r * 0.9], [t, r * 0.9], [t + 0.01, 0.004]], 10, 0.8); } y.metal(from, BRASS); }
    else books(y, p, e, n, u0, u1, top, seed, [0, 0.95, 0.85, 0, 0.6, 0, 0.92, 0.7, 0.5, 0.88][seed]);
    yield;
  }
  // Two that fell, and were not picked up again.
  book(y, p(0.35, 0.012, 0.75), SHELF.turn + 0.9, 0.9); tome(y, p(-0.7, 0.002, 0.62), 1.1, 0.24, 0.17, 0.045, LEATHER, 0.6); yield;
}

export function* desk(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const { p, n } = stands(DESK), { a, b, high } = DESK; m.sheet = WITHIN;
  m.age = 0.22; for (let k = 0; k < 3; k++) y.board(p(-a, high - 0.02, -b + (k + 0.5) * b * 2 / 3), p(a, high - 0.02, -b + (k + 0.5) * b * 2 / 3), UP, b * 2 / 3 - 0.004, 0.04, 0.2 + k * 0.23);
  for (const u of [-a + 0.05, a - 0.05]) y.board(p(u, 0, 0), p(u, high - 0.04, 0), n, 0.04, 2 * b - 0.06, 0.5 + u * 0.1); y.board(p(-a + 0.06, high - 0.12, b - 0.05), p(a - 0.06, high - 0.12, b - 0.05), n, 0.15, 0.03, 0.75); yield;
  book(y, p(-0.18, high + 0.002, 0.02), DESK.turn + 0.1, 1.05); scroll(y, p(0.45, high + 0.035, -0.22), p(0.85, high + 0.035, -0.10), 0.034, 0.7);
  // Loose leaves, a glass on a handle, ink.
  for (const [u, v, w] of [[0.32, 0.14, 0.4], [0.50, 0.08, -0.3], [-0.62, 0.05, 0.15]] as const) { m.age = 0.95; const c = cos(w), s = sin(w), q = (i: number, j: number): Spot => p(u + c * i - s * j, high + 0.003 + 0.004 * abs(w), v + s * i + c * j); y.quad(CLOTH, q(-0.10, -0.14), q(0.10, -0.14), q(0.10, 0.14), q(-0.10, 0.14), UP, 0.02, 0.02, 0.3, 0.3); }
  let from = m.points; m.age = 0.1; { const c = p(0.10, high + 0.01, 0.26), d = p(0.27, high + 0.01, 0.30); y.hoop(HARD, c, [1, 0, 0], [0, 0, 1], 0.05, 0.010, 0.012, 14); y.round(HARD, [[c[0] + (d[0] - c[0]) * 0.3, c[1], c[2] + (d[2] - c[2]) * 0.3], d], () => 0.009, 6); } { const c = p(-0.80, high, -0.16); y.turned(HARD, c, [c[0], c[1] + 1, c[2]], [[0, 0.04], [0.05, 0.042], [0.06, 0.02], [0.085, 0.022], [0.085, 0.01]], 9, 0.4); } y.metal(from, BRASS); yield;
  // The chair has been pushed back.
  const q = stands(CHAIR), r = 0.34, c2 = (u: number, h: number, v: number): Spot => { const c = cos(r), s = sin(r); return q.p(c * u - s * v, h, s * u + c * v); }, w = CHAIR.a; m.age = 0.3;
  for (let k = 0; k < 3; k++) y.board(c2(-w, CHAIR.high, (k - 1) * 0.145), c2(w, CHAIR.high, (k - 1) * 0.145), UP, 0.14, 0.03, 0.3 + k * 0.2); for (const u of [-1, 1]) { y.board(c2(u * (w - 0.03), 0, 0.19), c2(u * (w - 0.03), 1.0, 0.24), q.n, 0.045, 0.045, 0.6); y.board(c2(u * (w - 0.03), 0, -0.19), c2(u * (w - 0.03), CHAIR.high, -0.19), q.n, 0.045, 0.045, 0.2); } for (const h of [0.66, 0.90]) y.board(c2(-w + 0.02, h, 0.215 + 0.04 * h), c2(w - 0.02, h, 0.215 + 0.04 * h), q.n, 0.10, 0.02, h); y.board(c2(-w + 0.03, 0.2, 0), c2(w - 0.03, 0.2, 0), UP, 0.03, 0.03, 0.4); yield;
  from = 0;
}

/** A tall clock. It shows two times at once, and neither of them is right. */
export function* clock(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const { p, e, n } = stands(CLOCK), { a, b, high } = CLOCK; m.sheet = WITHIN; m.age = 0.16;
  for (const u of [-1, 1]) y.board(p(u * (a - 0.02), 0, 0), p(u * (a - 0.02), high, 0), n, 0.04, 2 * b, 0.3 + u * 0.1); y.board(p(0, 0, -b + 0.02), p(0, high, -b + 0.02), n, 2 * a - 0.06, 0.03, 0.8);
  for (const [h, w] of [[0.05, 0.10], [0.62, 0.05], [1.62, 0.05], [high, 0.07]] as const) y.board(p(-a - 0.03, h, 0.01), p(a + 0.03, h, 0.01), UP, 2 * b + 0.06, w, h * 0.3); y.board(p(0, 0.09, b - 0.03), p(0, 0.60, b - 0.03), n, 2 * a - 0.07, 0.03, 0.45); for (const u of [-1, 1]) y.board(p(u * (a - 0.075), 0.64, b - 0.03), p(u * (a - 0.075), 1.60, b - 0.03), n, 0.07, 0.03, 0.6); yield;
  let from = m.points; m.age = 0.22; const face = p(0, 1.98, b - 0.06); y.turned(HARD, face, [face[0] + n[0], face[1], face[2] + n[2]], [[0, 0.33], [0.012, 0.33], [0.014, 0.30], [0.006, 0.29]], 28, 0.7); y.metal(from, BRASS);
  from = m.points; m.age = 0.45; { const c = y.put(HARD, face[0] + n[0] * 0.007, face[1], face[2] + n[2] * 0.007, n, 0, 0), rim = Array.from({ length: 25 }, (_, k) => { const w = k / 24 * TAU; return y.put(HARD, face[0] + n[0] * 0.007 + e[0] * cos(w) * 0.29, face[1] + sin(w) * 0.29, face[2] + n[2] * 0.007 + e[2] * cos(w) * 0.29, n, 0, 0); }); for (let k = 0; k < 24; k++) m.face(c, rim[k], rim[k + 1]); } y.metal(from, ENAMEL); yield;
  from = m.points; m.age = 0.3; const f = (w: number, r: number, off: number): Spot => [face[0] + e[0] * sin(w) * r + n[0] * off, face[1] + cos(w) * r, face[2] + e[2] * sin(w) * r + n[2] * off];
  for (let k = 0; k < 24; k++) { const w = k / 24 * TAU, d = 0.004 + (k % 6 ? 0 : 0.004); y.quad(HARD, f(w - d / 0.25, 0.235, 0.009), f(w + d / 0.25, 0.235, 0.009), f(w + d / 0.28, 0.28, 0.009), f(w - d / 0.28, 0.28, 0.009), n, 0, 0); } for (const [w, l, t] of [[2.2, 0.21, 0.010], [5.1, 0.15, 0.014], [3.7, 0.24, 0.005]] as const) y.quad(HARD, f(w + 1.57, t, 0.014 + t * 0.3), f(w, l, 0.014 + t * 0.3), f(w - 1.57, t, 0.014 + t * 0.3), f(w + PI, l * 0.25, 0.014 + t * 0.3), n, 0, 0); y.metal(from, DARK); yield;
  from = m.points; m.age = 0.12; { const top = p(0.03, 1.60, 0.02), low = p(0.045, 0.86, 0.02); y.round(HARD, [top, low], () => 0.007, 5); y.turned(HARD, [low[0] - n[0] * 0.02, low[1] - 0.07, low[2] - n[2] * 0.02], [low[0] + n[0], low[1] - 0.07, low[2] + n[2]], [[0, 0.01], [0, 0.10], [0.02, 0.115], [0.04, 0.10], [0.045, 0.01]], 14, 0.7); } for (const u of [-0.14, 0.17]) { const c = p(u, u > 0 ? 0.72 : 1.05, -0.04); y.round(HARD, [[c[0], FOOT + 1.6, c[2]], c], () => 0.003, 3); y.turned(HARD, c, [c[0], c[1] - 1, c[2]], [[0, 0.01], [0.01, 0.045], [0.24, 0.045], [0.25, 0.01]], 9, 0.6); } y.metal(from, BRASS); yield;
}

/** The globe of the stars on its four legs, and the sphere of rings on its foot. */
export function* spheres(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  { const { x, z, r } = GLOBE, h = FOOT + 0.98, tilt = 0.55, axis: Spot = [sin(tilt), cos(tilt), 0], e: Spot = [cos(tilt), -sin(tilt), 0], g: Spot = [0, 0, 1];
    m.sheet = CHART + WITHIN; m.age = 0.30;
    for (const s of [1, -1]) y.patch(CLAY, 22, 6, (i, j) => { const w = i / 22 * TAU, t = max(0.002, j / 6), c = cos(t * PI / 2) * s, q = sin(t * PI / 2), n: Spot = [axis[0] * c + (e[0] * cos(w) + g[0] * sin(w)) * q, axis[1] * c + (e[1] * cos(w) + g[1] * sin(w)) * q, axis[2] * c + (e[2] * cos(w) + g[2] * sin(w)) * q]; return { p: [x + n[0] * r, h + n[1] * r, z + n[2] * r], n, u: sin(w) * t * 0.99, v: cos(w) * t * 0.99, worn: s > 0 ? 0.2 : 0.7 }; }); yield;
    let from = m.points; m.sheet = WITHIN; m.age = 0.14; y.hoop(HARD, [x, h, z], axis, e, r + 0.045, 0.012, 0.035, 36); for (const s of [1, -1]) y.round(HARD, [[x + axis[0] * r * s, h + axis[1] * r * s, z], [x + axis[0] * (r + 0.09) * s, h + axis[1] * (r + 0.09) * s, z]], () => 0.014, 6); y.metal(from, BRASS); yield;
    m.age = 0.2; y.hoop(WOOD, [x, h, z], [1, 0, 0], g, r + 0.12, 0.10, 0.035, 32); for (let k = 0; k < 4; k++) { const w = k * PI / 2 + 0.6, c = cos(w), s = sin(w); y.round(WOOD, [[x + c * (r + 0.11), h - 0.02, z + s * (r + 0.11)], [x + c * (r + 0.07), h - 0.35, z + s * (r + 0.07)], [x + c * (r - 0.02), h - 0.55, z + s * (r - 0.02)], [x + c * (r + 0.04), FOOT, z + s * (r + 0.04)]], (q) => [0.028, 0.02, 0.034, 0.022][q], 7); } for (const w of [0.6, 0.6 + PI / 2]) y.beam(WOOD, [[x + cos(w) * r, FOOT + 0.24, z + sin(w) * r], [x - cos(w) * r, FOOT + 0.24, z - sin(w) * r]], () => UP, 0.04, 0.035); from = 0; yield; }
  const { x, z, r, high } = SPHERE, c: Spot = [x, FOOT + high - r + 0.06, z], from = m.points, two: readonly [boolean, boolean, boolean] = [true, true, true], tip = 0.5, ax: Spot = [0, cos(tip), sin(tip)], q: Spot = [0, -sin(tip), cos(tip)]; m.age = 0.11;
  y.hoop(HARD, c, [1, 0, 0], [0, 0, 1], r + 0.03, 0.045, 0.012, 32, 0, TAU, two); y.hoop(HARD, c, UP, [0, 0, 1], r, 0.012, 0.034, 32, 0, TAU, two); yield;
  y.hoop(HARD, c, [1, 0, 0], ax, r - 0.03, 0.010, 0.02, 28); y.hoop(HARD, c, [1, 0, 0], q, r - 0.03, 0.010, 0.030, 28); for (const s of [1, -1]) y.hoop(HARD, [c[0] + ax[0] * s * 0.21, c[1] + ax[1] * s * 0.21, c[2] + ax[2] * s * 0.21], [1, 0, 0], q, 0.47, 0.010, 0.016, 24); yield;
  const slant = 0.41, band: Spot = [0, -sin(tip + slant), cos(tip + slant)]; y.hoop(HARD, c, [1, 0, 0], band, r - 0.045, 0.010, 0.085, 30); y.hoop(HARD, c, unit([0.8, 0.5, 0.33]), unit([-0.3, 0.1, 0.9]), 0.30, 0.008, 0.012, 22); y.hoop(HARD, c, unit([0.7, -0.6, 0.38]), unit([0.2, 0.68, 0.7]), 0.20, 0.008, 0.010, 18);
  y.round(HARD, [[c[0] - ax[0] * (r + 0.06), c[1] - ax[1] * (r + 0.06), c[2] - ax[2] * (r + 0.06)], [c[0] + ax[0] * (r + 0.06), c[1] + ax[1] * (r + 0.06), c[2] + ax[2] * (r + 0.06)]], () => 0.009, 6); y.ball(HARD, c, 0.075, 12, 0.9); yield;
  y.turned(HARD, [x, FOOT, z], [x, FOOT + 1, z], [[0, 0.26], [0.03, 0.26], [0.05, 0.20], [0.09, 0.07], [0.16, 0.045], [0.24, 0.075], [0.32, 0.04], [0.38, 0.03], [high - 2 * r + 0.03, 0.035]], 14, 0.5); y.beam(HARD, Array.from({ length: 9 }, (_, k): Spot => { const w = -PI / 2 + (k / 8 - 0.5) * PI; return [c[0] + cos(w) * (r + 0.05), c[1] + sin(w) * (r + 0.05), c[2]]; }), (k) => { const w = -PI / 2 + (k / 8 - 0.5) * PI; return [cos(w), sin(w), 0]; }, 0.03, 0.02); y.metal(from, BRASS); yield;
}

/** The table in the middle: a chart spread out on it and held down, what one measures with, a light that has burned down. */
export function* table(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  const top = FOOT + TABLE.high, r = TABLE.r; m.sheet = WITHIN; m.age = 0.24;
  y.patch(WOOD, 30, 3, (i, j) => { const w = i / 30 * TAU, q = r * [0.02, 0.5, 0.97, 1][j]; return { p: [cos(w) * q, top - (j === 3 ? 0.012 : 0), sin(w) * q], n: j === 3 ? unit([cos(w), 1, sin(w)]) : UP, u: cos(w) * q + 3, v: sin(w) * q * 0.62 + 0.45 }; }); y.patch(WOOD, 30, 1, (i, j) => { const w = i / 30 * TAU; return { p: [cos(w) * r, top - 0.012 - j * 0.055, sin(w) * r], n: [cos(w), 0, sin(w)], u: w * r, v: 0.3 + j * 0.055 }; }); yield;
  y.turned(WOOD, [0, FOOT, 0], [0, FOOT + 1, 0], [[0, 0.46], [0.07, 0.46], [0.10, 0.36], [0.16, 0.17], [0.26, 0.12], [0.38, 0.19], [0.50, 0.20], [0.60, 0.12], [0.70, 0.15], [0.78, 0.42]], 14); yield;
  // The sheet lies a little uneven, two corners rolled up.
  m.sheet = CHART + WITHIN; m.age = 0.12; y.patch(CLAY, 8, 8, (i, j) => { const s = i / 4 - 1, t = j / 4 - 1, w = 0.4, k = 0.62, curl = max(0, abs(s) + abs(t) - 1.62) * (s * t > 0 ? 1 : 0.25), px = s * k - 0.12, pz = t * k - 0.05; return { p: [cos(w) * px - sin(w) * pz, top + 0.004 + 0.004 * noise(s * 2, t * 2, 842) + curl * curl * 0.45, sin(w) * px + cos(w) * pz], n: unit([-curl * s * 0.8, 1, -curl * t * 0.8]), u: s * 1.12, v: t * 1.12, worn: 0.45 }; }); yield;
  m.sheet = WITHIN; let from = m.points; m.age = 0.09;
  { // An astrolabe: plates in a ring, its rule laid across.
    const c: Spot = [-0.62, top + 0.02, 0.62], x: Spot = [1, 0, 0], g: Spot = [0, 0, 1]; y.turned(HARD, [c[0], top + 0.006, c[2]], [c[0], top + 1, c[2]], [[0, 0.155], [0.012, 0.155], [0.014, 0.135], [0.008, 0.13], [0.008, 0.002]], 26, 0.7); y.hoop(HARD, [c[0] + 0.03, c[1] + 0.002, c[2]], x, g, 0.075, 0.014, 0.004, 18); y.hoop(HARD, [c[0] - 0.01, c[1] + 0.001, c[2] - 0.02], x, g, 0.045, 0.008, 0.004, 14); y.board([c[0] - 0.13, c[1] + 0.008, c[2] - 0.06], [c[0] + 0.13, c[1] + 0.008, c[2] + 0.06], UP, 0.018, 0.005, 0); y.hoop(HARD, [c[0] + 0.165, c[1], c[2] + 0.04], x, g, 0.022, 0.007, 0.007, 9);
    // Dividers, still set to a distance.
    const j: Spot = [0.24, top + 0.030, -0.32]; for (const w of [2.2, 2.75]) y.round(HARD, [j, [j[0] + cos(w) * 0.13, j[1] - 0.004, j[2] + sin(w) * 0.13], [j[0] + cos(w) * 0.27, top + 0.006, j[2] + sin(w) * 0.27]], (k) => [0.010, 0.007, 0.0015][k], 5); y.turned(HARD, [j[0], j[1] - 0.012, j[2]], [j[0], j[1] + 1, j[2]], [[0, 0.015], [0.026, 0.015], [0.028, 0.002]], 9, 0.8); }
  y.metal(from, BRASS); yield;
  { const c: Spot = [0.12, top, 0.90]; from = m.points; m.age = 0.2; y.turned(HARD, c, [c[0], c[1] + 1, c[2]], [[0, 0.075], [0.008, 0.078], [0.012, 0.03], [0.02, 0.018], [0.06, 0.016], [0.065, 0.024], [0.085, 0.024], [0.085, 0.012]], 12, 0.6); y.metal(from, BRASS); m.age = 0.1; y.turned(WOOD, [c[0], c[1] + 0.08, c[2]], [c[0], c[1] + 1, c[2]], [[0, 0.013], [0.035, 0.012], [0.045, 0.010], [0.043, 0.002]], 8, 1); }
  for (let k = 0; k < 3; k++) tome(y, [0.86, top + 0.002 + k * 0.05, -0.36], 0.5 + k * 0.35, 0.26, 0.19 - k * 0.02, 0.048, k === 1 ? ENAMEL : LEATHER, 0.45 + 0.2 * k);
  { const c: Spot = [0.86, top + 0.156, -0.36]; from = m.points; m.age = 0.1; y.hoop(HARD, [c[0], c[1] + 0.012, c[2]], [1, 0, 0], [0, 0, 1], 0.055, 0.010, 0.022, 14); y.metal(from, BRASS); m.age = 0.1; const g = y.put(GLASS, c[0], c[1] + 0.022, c[2], UP, 0, 0), ring = Array.from({ length: 10 }, (_, k) => y.put(GLASS, c[0] + cos(k / 10 * TAU) * 0.05, c[1] + 0.014, c[2] + sin(k / 10 * TAU) * 0.05, [cos(k / 10 * TAU) * 0.4, 1, sin(k / 10 * TAU) * 0.4], 0, 0)); for (let k = 0; k < 10; k++) m.face(g, ring[k], ring[(k + 1) % 10]); }
  void WHOLE; void STEEL; void min; yield;
}

/** Under the stair: a crate, a barrel, a ladder against the wall, planks. */
export function* corner(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  m.sheet = WITHIN; m.age = 0.4;
  { const { p, e, n } = stands(CASE); crate(y, { at: (q, h, s) => p(q, h, s), way: (q, h, s) => [e[0] * q + n[0] * s, h, e[2] * q + n[2] * s], a: CASE.a, b: CASE.b, h: CASE.high / 2, n: 3 }); yield; }
  { const [x, , z] = round(deg(116), 4.95), t = 0.4; barrel(y, { at: (q, h, s) => [x + cos(t) * q - sin(t) * s, FOOT + h, z + sin(t) * q + cos(t) * s], way: (q, h, s) => [cos(t) * q - sin(t) * s, h, sin(t) * q + cos(t) * s], a: 0.33, b: 0.33, h: 0.43, n: 5 }); yield; }
  m.age = 0.35; for (const e of [-1, 1]) { const a = round(deg(174) + e * 0.042, INNER - 1.05, FOOT), b = round(deg(174) + e * 0.036, INNER - 0.09, 3.55); y.round(WOOD, [a, b], () => 0.032, 6); } for (let k = 1; k < 9; k++) { const t = k / 9.3, r = INNER - 1.05 + 0.96 * t, h = FOOT + (3.55 - FOOT) * t; y.round(WOOD, [round(deg(174) - 0.041, r, h), round(deg(174) + 0.041, r, h)], () => 0.018, 5); } yield;
  for (const [k, a] of [102, 105, 107.5].entries()) { m.age = 0.4 + 0.1 * k; y.board(round(deg(a), INNER - 0.62 + 0.1 * k, FOOT), round(deg(a + 1), INNER - 0.09, FOOT + 1.75 + 0.2 * k), unit([-sin(deg(a)), 0.25, cos(deg(a))]), 0.24, 0.035, 0.2 + k * 0.3); } yield;
}

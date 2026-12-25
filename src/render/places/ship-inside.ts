// What is left in the ship: jars and crates of its cargo grown into the floor of the hold, a lamp that somebody set down there
// much later, and the great cabin: a table laid for people who got up and went, a chart of the sea scratched into the wall.
import { deckAt, half, PART, poopAt, sternAt } from "../../world/ship-form";
import { BUNK, CHEST, TABLE } from "../../world/ship-things";
import { hull, lies } from "../../world/giant-ground";
import { noise, rand2 } from "../../world/noise";
import { BOWL, jar, SMALL, type Outline } from "./cave-stores";
import { WOOL } from "./cave-stone.glsl";
import { BRONZE } from "./giant-rooms";
import { barrel, crate } from "./goods";
import { metal } from "./ship-decks";
import { cluster } from "./ship-salt";
import { INDOORS, type ShipSlip, type Spot } from "./ship-slip";
import { CLOTH, HARD, WHOLE, WITHIN, WOOD } from "./mould";
import { at, within } from "./things";

const { abs, cos, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0];
/** As tall as a child: such a jar holds what one person drinks in a season. */
const GREAT: Outline = [[0.24, 0.14], [0.345, 0.42], [0.415, 0.74], [0.425, 0.95], [0.375, 1.16], [0.26, 1.34], [0.200, 1.43], [0.250, 1.525], [0.252, 1.55], [0.165, 1.47], [0.20, 1.30], [0.06, 1.2]];
const PLATE: Outline = [[0.01, 0], [0.07, 0.002], [0.115, 0.012], [0.140, 0.022], [0.142, 0.026], [0.112, 0.020], [0.07, 0.010], [0.01, 0.008]], CUP: Outline = [[0.005, 0], [0.034, 0.002], [0.040, 0.03], [0.043, 0.075], [0.044, 0.080], [0.039, 0.078], [0.034, 0.02], [0.005, 0.012]];

/** Something rolled up, cloth or a chart: `long`, so thick, turned so far to the right of straight ahead. */
function wound(y: ShipSlip, x: number, h: number, s: number, turn: number, long: number, r: number, dice: number): void {
  const { m } = y, d: Spot = [sin(turn) * long / 2, 0, cos(turn) * long / 2], N = 11, side: Spot = [cos(turn), 0, -sin(turn)], ids: number[][] = []; m.sheet = WITHIN;
  for (const e of [-1, -0.4, 0.3, 1]) ids.push(Array.from({ length: N + 1 }, (_, j) => { const a = j / N * 2 * PI * 1.08, q = r * (1 + 0.10 * sin(a * 2 + e * 3 + dice * 9) + (j === N ? 0.10 : 0)); return y.put(CLOTH, x + d[0] * e + side[0] * cos(a) * q, h + sin(a) * q, s + d[2] * e + side[2] * cos(a) * q, [side[0] * cos(a), sin(a), side[2] * cos(a)], 0.15 + 0.1 * e + 0.2 * dice, 0.1 + 0.02 * j + 0.4 * dice, abs(e) > 0.9 ? 0.05 + 0.03 * sin(j * 2.3) : WHOLE, 0.85); }));
  for (let k = 0; k < 3; k++) for (let j = 0; j < N; j++) { m.face(ids[k][j], ids[k][j + 1], ids[k + 1][j]); m.face(ids[k + 1][j], ids[k][j + 1], ids[k + 1][j + 1]); }
  for (const e of [-1, 1]) { const n: Spot = [d[0] * e, 0, d[2] * e], c = y.put(CLOTH, x + d[0] * e * 0.94, h, s + d[2] * e * 0.94, n, 0.2, 0.3, WHOLE, 0.25), ring = Array.from({ length: N + 1 }, (_, j) => { const a = j / N * 2 * PI; return y.put(CLOTH, x + d[0] * e * 0.985 + side[0] * cos(a) * r, h + sin(a) * r, s + d[2] * e * 0.985 + side[2] * cos(a) * r, n, 0.3, 0.3, WHOLE, 0.75); }); for (let j = 0; j < N; j++) m.face(c, ring[j], ring[j + 1]); }
}
/** Height of the salt in the hold, up from the old water line. */
function salt(y: ShipSlip, s: number, x: number): number { const { h, form, level } = y.ship, [X, , Z] = lies(h, s, x, -1.6); return hull(h, X, level + form.drift(s, x), Z)[2]; }
/** Where a point of the mesh lies, in the space of the place as the hull has it. */
const world = (y: ShipSlip, k: number): [number, number, number] => { const [X, Y, Z] = y.m.own(k), { h } = y.ship; return [X, Y + h.o[1] - h.a[1] * h.s0 - y.f[10], Z]; };
/** Salt climbs up what stands in it from a point on: `foot` is where it stands. */
function grown(y: ShipSlip, from: number, foot: number, high: number, least = 0.16): void { const { m } = y; for (let k = from; k < m.points; k++) if ((m.how[k * 4] & 15) === WOOD) { const h = hull(y.ship.h, ...world(y, k))[2] - foot; m.how[k * 4 + 2] = 255 * min(1, least + 0.85 * max(0, 1 - h / high)); } }

export function* cargo(y: ShipSlip): Generator<void> {
  const { m, ship: { form } } = y;
  for (const [n, c] of form.cargo.entries()) {
    const foot = salt(y, c.s, c.x), dice = rand2(n, 1, 670), from = m.points, co = cos(c.turn), si = sin(c.turn);
    m.sheet = INDOORS;
    if (c.kind === "jar") {
      // Two of them are broken, and full of it.
      m.sheet = WITHIN; const first = m.points; jar(m, within(y.f, at(c.x, foot - 0.42 + (c.h - 1.25), c.s, dice * 6, 0.12 * (dice - 0.5), 0.16 * (rand2(n, 2, 670) - 0.5))), GREAT, dice, n % 4 === 2 ? 0.30 : 0); m.sheet = INDOORS;
      // (The foot of each has grown in, and what faces up is white.)
      for (let k = first; k < m.points; k++) m.how[k * 4 + 2] = 255 * min(1, 0.22 + 0.55 * max(0, 1 - (hull(y.ship.h, ...world(y, k))[2] - foot) / 0.7) + 0.5 * max(0, m.normal[k * 4 + 1] / 127));
      if (n % 4 === 2) cluster(y, [c.x, foot + 0.35, c.s], [0.1, 1, 0], 0.24, 7, 0.20, 671 + n, 0.6);
    } else {
      m.age = 0.42 + 0.4 * dice;
      const tip = c.kind === "barrel" && n % 3 === 0 ? 0.22 : 0.05 * (dice - 0.5), good = { a: c.a, b: c.b, h: c.h / 2, n, at: (p: number, h: number, q: number): Spot => [c.x + si * p + co * q + tip * h, foot - 0.10 + h - tip * (si * p + co * q), c.s + co * p - si * q], way: (p: number, h: number, q: number): Spot => [si * p + co * q + tip * h, h, co * p - si * q] };
      (c.kind === "barrel" ? barrel : crate)(y, good); grown(y, from, foot, 0.55);
    }
    yield;
  }
  yield* lamp(y);
  // Planks that came down from the deck lie where they fell, and staves of a barrel.
  m.sheet = INDOORS;
  for (const [n, [s, x, turn, long, tip]] of ([[30.2, 2.6, 0.5, 1.9, 0.10], [31.3, 2.1, 1.1, 1.4, 0.03], [29.6, 3.6, -0.3, 1.2, 0.28], [16.0, -2.9, 0.9, 1.7, 0.16], [14.9, -1.9, 0.2, 1.1, 0.05], [25.4, -3.2, -0.6, 1.5, 0.12], [20.8, 1.3, 1.3, 1.3, 0.09], [19.0, -0.9, 0.4, 1.0, 0.20], [26.4, 1.0, 2.0, 0.8, 0.04], [27.0, 1.5, 1.6, 0.8, 0.07], [35.3, 1.5, 0.7, 1.6, 0.06]] as const).entries()) {
    m.age = 0.5 + 0.4 * rand2(n, 5, 670); const c = cos(turn) * long / 2, d = sin(turn) * long / 2; y.board([x - d, salt(y, s - c, x - d) + 0.01, s - c], [x + d, salt(y, s + c, x + d) + 0.03 + tip, s + c], [0.12 * sin(n * 3), 1, 0.12 * cos(n * 5)], n > 7 && n < 10 ? 0.10 : 0.33, 0.045, rand2(n, 6, 670), 0.38);
  }
  yield;
}

/** Bright brass among the grey wood: somebody sat here for a night, long after her. */
function* lamp(y: ShipSlip): Generator<void> {
  const { m, ship: { form } } = y, c = form.cargo.find((o) => o.kind === "crate")!, top = salt(y, c.s, c.x) - 0.10 + c.h + 0.01, x = c.x - 0.05, s = c.s - 0.15, from = m.points;
  m.sheet = WITHIN; m.age = 0.07;
  const ring = (r: number, h: number, wide = 0.012, deep = 0.012): void => y.beam(HARD, Array.from({ length: 13 }, (_, k): Spot => [x + cos(k / 12 * 2 * PI) * r, top + h, s + sin(k / 12 * 2 * PI) * r]), (k) => [cos(k / 12 * 2 * PI), 0, sin(k / 12 * 2 * PI)], wide, deep);
  y.round(HARD, [[x, top, s], [x, top + 0.005, s], [x, top + 0.045, s], [x, top + 0.055, s]], (k) => [0.075, 0.080, 0.072, 0.03][k], 12);
  for (let k = 0; k < 4; k++) { const a = k / 4 * 2 * PI + 0.5; y.beam(HARD, [[x + cos(a) * 0.066, top + 0.04, s + sin(a) * 0.066], [x + cos(a) * 0.060, top + 0.20, s + sin(a) * 0.060]], () => [cos(a), 0, sin(a)], 0.009, 0.009); }
  ring(0.066, 0.12, 0.006, 0.006); y.round(HARD, [[x, top + 0.195, s], [x, top + 0.205, s], [x, top + 0.235, s], [x, top + 0.262, s], [x, top + 0.268, s]], (k) => [0.066, 0.068, 0.035, 0.030, 0.012][k], 12);
  y.beam(HARD, Array.from({ length: 9 }, (_, k): Spot => { const a = k / 8 * PI; return [x + cos(a) * 0.066, top + 0.20 + sin(a) * 0.13, s]; }), (k) => [cos(k / 8 * PI), sin(k / 8 * PI), 0], 0.008, 0.008);
  metal(y, from, BRONZE); yield;
  m.age = 0.5; wound(y, x + 0.05, top + 0.075, s + 0.36, 1.3, 0.55, 0.075, 0.33); yield;
  m.sheet = INDOORS; m.age = 0.8; { const cx = c.x - 0.85, cs = c.s + 0.5, h = salt(y, cs, cx) + 0.015; y.beam(WOOD, Array.from({ length: 38 }, (_, k): Spot => { const w = k / 12 * 2 * PI, r = 0.15 + 0.012 * sin(k * 1.9) - 0.010 * (k > 24 ? 1 : 0) + (k > 34 ? (k - 34) * 0.09 : 0); return [cx + cos(w) * r, h + 0.022 * Math.floor(min(k, 34) / 12) * (k > 34 ? 0 : 1), cs + sin(w) * r]; }), () => UP, 0.024, 0.022, [false, true, true]); } yield;
}

const on = (s: number, x: number, h: number): Spot => [x, deckAt(s, x) + h, s];
/** The lobby before it, where the others slept: two hammocks are still slung there. */
export function* lobby(y: ShipSlip): Generator<void> {
  const { m } = y, g = y.down;
  for (const [n, [x0, s0, x1, s1]] of ([[-4.3, 45.0, -3.6, 50.6], [3.0, 44.8, 4.2, 50.4]] as const).entries()) {
    const a: Spot = [x0, poopAt(s0, x0) - 0.55, s0], b: Spot = [x1, poopAt(s1, x1) - 0.55, s1], N = 9, M = 4, ids: number[] = [], at = (t: number): Spot => { const f = 0.95 * 4 * t * (1 - t); return [a[0] + (b[0] - a[0]) * t + g[0] * f, a[1] + (b[1] - a[1]) * t + g[1] * f, a[2] + (b[2] - a[2]) * t + g[2] * f]; };
    m.sheet = WITHIN; m.age = 0.55;
    for (let k = 0; k <= N; k++) for (let j = 0; j <= M; j++) { const t = 0.18 + 0.64 * k / N, u = j / M * 2 - 1, p = at(t), wide = 0.42 * sin(PI * (0.12 + 0.76 * k / N)) * (n ? 1 : 0.75), up = 0.34 * u * u * sin(PI * k / N) + (n ? 0 : 0.10 * u); ids.push(y.put(CLOTH, p[0] + u * wide, p[1] + up, p[2], [-u * 0.9, 1, 0], 0.255 + 0.08 * k / N, 0.14 + 0.05 * j, 0.10 + 0.3 * min(k, N - k) - (n && k > 5 && j > 2 ? 0.35 : 0), 0.9)); }
    for (let k = 0; k < N; k++) for (let j = 0; j < M; j++) { const o = k * (M + 1) + j; m.face(ids[o], ids[o + 1], ids[o + M + 1]); m.face(ids[o + 1], ids[o + M + 2], ids[o + M + 1]); }
    m.sheet = INDOORS; m.age = 0.4; for (const [from, t] of [[a, 0.19], [b, 0.81]] as const) for (const u of [-1, 0, 1]) { const p = at(t); y.rope(from, [p[0] + u * 0.14, p[1] + 0.03, p[2]], 0, 0.009, 0, 1); }
    yield;
  }
}
/** The great cabin. */
export function* cabin(y: ShipSlip): Generator<void> {
  const { m, ship: { form } } = y, dice = (k: number, n: number): number => rand2(k, n, 672); m.sheet = INDOORS;
  // The table is made fast to the floor; the benches are not, and have been pushed back.
  const { s, x, a, b, high } = TABLE; m.age = 0.55;
  for (let k = 0; k < 4; k++) { const q = x - b + (k + 0.5) * b / 2; y.board(on(s - a, q, high - 0.03), on(s + a, q, high - 0.03), UP, b / 2 - 0.008, 0.055, 0.1 + k * 0.23, 0.30); }
  for (const e of [-1, 1]) { const q = s + e * (a - 0.55); y.board(on(q, x - 0.40, 0.04), on(q, x + 0.40, 0.04), UP, 0.16, 0.08, 0.3, 0.4); y.board(on(q, x, 0.05), on(q, x, high - 0.06), [0, 0, 1], 0.52, 0.09, 0.6, 0.35); y.board(on(q, x - 0.5, high - 0.09), on(q, x + 0.5, high - 0.09), UP, 0.12, 0.08, 0.8, 0.3); }
  y.board(on(s - a + 0.5, x, 0.36), on(s + a - 0.5, x, 0.36), [1, 0, 0], 0.13, 0.05, 0.45, 0.3);
  const bench = (ms: number, mx: number, l: number, turn: number, seed: number): void => { const p = (u: number, v: number, h: number): Spot => on(ms + u * cos(turn) - v * sin(turn), mx + v * cos(turn) + u * sin(turn), h); m.age = 0.5; y.board(p(-l, 0, 0.44), p(l, 0, 0.44), UP, 0.31, 0.05, seed, 0.30); for (const e of [-1, 1]) y.board(p(e * (l - 0.3), 0, 0), p(e * (l - 0.3), 0, 0.42), [cos(turn) * 0 + sin(turn), 0, cos(turn)], 0.27, 0.05, seed + 0.2, 0.4); };
  bench(s - 0.2, x + 1.12, 1.55, 0.05, 0.15); bench(s + 0.5, x - 1.25, 1.35, -0.12, 0.55);
  yield;
  // Laid for six: plates and cups, a jug, a light in the middle. One of them had already begun, one cup lies on its side.
  const white = (from: number): void => { for (let k = from; k < m.points; k++) m.how[k * 4 + 2] = 255 * (0.22 + 0.16 * max(0, m.normal[k * 4 + 1] / 127)); };
  const set = (outline: Outline, u: number, v: number, h: number, d: number, tilt = 0): void => { const from = m.points; m.sheet = WITHIN; jar(m, within(y.f, at(x + v, deckAt(s + u, x + v) + high + h, s + u, d * 6, tilt)), outline, d); m.sheet = INDOORS; white(from); };
  for (let k = 0; k < 6; k++) {
    const u = (Math.floor(k / 2) - 1) * 1.15 + 0.12 * (dice(k, 1) - 0.5), e = k % 2 ? 1 : -1, v = e * (0.38 + 0.04 * dice(k, 2)); set(PLATE, u, v, 0.001, 0.25 + 0.6 * dice(k, 3));
    if (k === 3) set(CUP, u + 0.20, e * 0.16, 0.042, 0.12, 1.52); else set(CUP, u + 0.20, e * 0.24, 0.001, 0.2 + 0.7 * dice(k, 4));
    m.age = 0.45; { const p = on(s + u - 0.20, x + v - 0.09, high + 0.006), q = on(s + u - 0.20 + 0.03 * (dice(k, 5) - 0.5), x + v + 0.11, high + 0.006), from = m.points; m.sheet = WITHIN; y.beam(HARD, [p, q], () => UP, 0.014, 0.005); metal(y, from, [0.375, 0.625]); m.sheet = INDOORS; }
    if (k === 1 || k === 4) cluster(y, on(s + u, x + v, high + 0.02), UP, 0.07, 6, 0.045, 673 + k, 0.8);
  }
  set(SMALL, 0.62, 0.05, 0, 0.4); set(BOWL, -0.70, -0.02, 0, 0.7); cluster(y, on(s - 0.70, x - 0.02, high + 0.03), UP, 0.07, 7, 0.05, 679, 0.8);
  yield;
  { // Two arms of bronze with stumps of candle.
    const from = m.points, c = on(s, x + 0.02, high), arm = (e: number): Spot[] => [[c[0], c[1] + 0.13, c[2]], [c[0], c[1] + 0.11, c[2] + e * 0.06], [c[0], c[1] + 0.15, c[2] + e * 0.11], [c[0], c[1] + 0.20, c[2] + e * 0.115]]; m.sheet = WITHIN; m.age = 0.30;
    y.round(HARD, [0, 0.012, 0.03, 0.10, 0.13, 0.21, 0.25].map((h): Spot => [c[0], c[1] + h, c[2]]), (k) => [0.062, 0.060, 0.016, 0.011, 0.020, 0.010, 0.022][k], 9);
    for (const e of [-1, 1]) y.round(HARD, arm(e), (k) => k === 3 ? 0.018 : 0.007, 6);
    metal(y, from, BRONZE); m.sheet = INDOORS; m.age = 0.1; for (const [e, l] of [[0, 0.05], [-1, 0.03], [1, 0.075]] as const) y.round(WOOD, [[c[0], c[1] + (e ? 0.20 : 0.25), c[2] + e * 0.115], [c[0], c[1] + (e ? 0.20 : 0.25) + l, c[2] + e * 0.115], [c[0], c[1] + (e ? 0.201 : 0.251) + l, c[2] + e * 0.115]], (k) => k === 2 ? 0.001 : 0.012, 6, undefined, 0, () => 1); }
  yield;
  // Over it hangs a lamp: it alone still hangs straight.
  { const top: Spot = [x, poopAt(s, x) - 0.28, s], g = y.down, c = (l: number): Spot => [top[0] + g[0] * l, top[1] + g[1] * l, top[2] + g[2] * l], from = m.points; m.sheet = WITHIN; m.age = 0.34;
    y.round(HARD, [c(0), c(0.42)], () => 0.006, 4); for (let k = 0; k < 3; k++) { const w = k / 3 * 2 * PI, e = c(0.72); y.round(HARD, [c(0.42), [e[0] + cos(w) * 0.17, e[1], e[2] + sin(w) * 0.17]], () => 0.005, 4); }
    y.round(HARD, [c(0.70), c(0.72), c(0.77), c(0.82), c(0.835)], (k) => [0.165, 0.175, 0.15, 0.07, 0.01][k], 14); metal(y, from, BRONZE); }
  yield;
  // A bed built into the side, its blanket half on the floor.
  m.sheet = INDOORS; m.age = 0.5;
  { const w = (q: number): number => -half(q, deckAt(q) + 0.5) + 0.28, s0 = BUNK.s - BUNK.a, s1 = BUNK.s + BUNK.a; y.board([BUNK.x + BUNK.b, deckAt(s0) + 0.28, s0], [BUNK.x + BUNK.b, deckAt(s1) + 0.28, s1], [1, 0, 0], 0.5, 0.05, 0.2, 0.3);
    for (const q of [s0, s1]) y.board([w(q), deckAt(q) + 0.35, q], [BUNK.x + BUNK.b, deckAt(q) + 0.35, q], [0, 0, 1], 0.72, 0.05, 0.4 + q * 0.01, 0.3);
    for (let k = 0; k < 4; k++) { const z = w(BUNK.s) + 0.12 + k * 0.27; y.board([z, deckAt(s0) + 0.42, s0], [z, deckAt(s1) + 0.42, s1], UP, 0.26, 0.03, 0.1 + k * 0.17, 0.25); }
    m.sheet = WITHIN; m.age = 0.8; m.net(16, 12, WOOL, (u, v, p) => { const d = v * 1.75, fold = 0.03 * sin(u * 11 + v * 5) + 0.02 * sin(v * 23 + u * 4), z = BUNK.s - 0.5 + 1.25 * u + 0.25 * v * sin(u * 3), edge = BUNK.x + BUNK.b + 0.06, reach = 0.78, q = d < reach ? [edge - reach + d, 0.47 + fold] : d < reach + 0.42 ? [edge + 0.02 + 0.04 * sin(u * 14), 0.47 - (d - reach) + 0.01] : [edge + 0.05 + (d - reach - 0.42), 0.03 + abs(fold)], [X, Y, Z] = y.at(q[0], deckAt(z, q[0]) + q[1], z); p.x = X; p.y = Y; p.z = Z; p.u = (u - 0.5) * 1.0; p.v = v * 1.6; p.shade = 0.9; p.left = min(u, 1 - u) * 1.2 + 0.01 + 0.03 * sin(v * 31); }); }
  yield;
  // A chest with its lid thrown back; nobody took the time to shut it.
  m.sheet = INDOORS; m.age = 0.45;
  { const c = CHEST, hi = c.high; for (const e of [-1, 1]) { y.board(on(c.s + e * c.a, c.x - c.b, hi / 2), on(c.s + e * c.a, c.x + c.b, hi / 2), [0, 0, 1], hi, 0.04, 0.3 + e * 0.1, 0.25); y.board(on(c.s - c.a, c.x + e * c.b, hi / 2), on(c.s + c.a, c.x + e * c.b, hi / 2), [1, 0, 0], hi, 0.04, 0.6 + e * 0.1, 0.25); }
    y.quad(WOOD, on(c.s - c.a, c.x - c.b, 0.1), on(c.s + c.a, c.x - c.b, 0.1), on(c.s + c.a, c.x + c.b, 0.1), on(c.s - c.a, c.x + c.b, 0.1), UP, 0.8, 0.6); y.board(on(c.s - c.a, c.x + c.b + 0.10, hi + 0.36), on(c.s + c.a, c.x + c.b + 0.10, hi + 0.36), [1, 0.15, 0], 0.74, 0.045, 0.72, 0.25);
    const from = m.points; m.sheet = WITHIN; m.age = 0.6; for (const q of [-0.25, 0.25]) { y.beam(HARD, [on(c.s + q, c.x - c.b - 0.024, 0), on(c.s + q, c.x - c.b - 0.024, hi)], () => [-1, 0, 0], 0.05, 0.012); } metal(y, from, [0.375, 0.625]); m.sheet = WITHIN; m.age = 0.55; wound(y, c.x, deckAt(c.s) + 0.22, c.s, 1.4, 0.95, 0.12, 0.2); }
  yield;
  // The seat under the windows, and two rolls of charts left on it.
  { m.sheet = INDOORS; m.age = 0.5; const q = sternAt(4.7) - 0.52, w = half(q, 4.8) - 0.5; for (let k = 0; k < 2; k++) y.board(on(q + k * 0.22, -w, 0.46), on(q + k * 0.22, w, 0.46), UP, 0.215, 0.045, 0.2 + k * 0.3, 0.55); y.board(on(q - 0.10, -w, 0.22), on(q - 0.10, w, 0.22), [0, 0, 1], 0.44, 0.04, 0.8, 0.5); m.sheet = WITHIN; m.age = 0.75; wound(y, -1.7, deckAt(q) + 0.525, q + 0.05, 1.45, 0.75, 0.042, 0.45); wound(y, -1.5, deckAt(q) + 0.52, q + 0.18, 1.62, 0.6, 0.036, 0.8); }
  yield;
  yield* chart(y, form.seed);
}

/** The sea, as somebody knew it who sailed on it: coasts, islands, the way she went from place to place, and where it ends. Scratched into the wall with the point of a knife. */
function* chart(y: ShipSlip, seed: number): Generator<void> {
  const { m } = y, x0 = -4.15, wide = 4.1, y0 = 0.72, high = 1.72, foot = deckAt(PART + 0.06), z = PART + 0.052; let n = 0;
  m.sheet = WITHIN; m.age = 1;
  /** A scratch along some places of the chart (0 to 1 both ways). */
  const scratch = (path: readonly (readonly [number, number])[], thick = 0.009): void => {
    let last: number[] = []; const at_ = (p: readonly [number, number]): [number, number] => [x0 + p[0] * wide, foot + y0 + p[1] * high];
    for (let k = 0; k < path.length; k++) {
      const [a, b] = at_(path[k]), [c, d] = at_(path[max(0, k - 1)]), [e, f] = at_(path[min(path.length - 1, k + 1)]), l = Math.hypot(e - c, f - d) || 1, w = thick * (0.55 + 0.6 * rand2(n, k, 681)) * 1.25 * (k && k < path.length - 1 ? 1 : 0.4), u = -(f - d) / l * w, v = (e - c) / l * w;
      const row = [-1, 1].map((q) => y.put(WOOD, a + u * q, b + v * q, z, [0, 0, 1], a * 2, b * 0.3, WHOLE, 1, 1)); if (k) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); } last = row;
    }
    n++;
  };
  const wave = (a: number, b: number): number => noise(a + seed * 19, b, 682);
  // The coast in the north and in the west; behind it short strokes, as one draws land.
  const coast = Array.from({ length: 44 }, (_, k): [number, number] => { const t = k / 43; return t < 0.62 ? [t / 0.62 * 0.98, 0.86 + 0.07 * wave(t * 9, 1) + 0.03 * wave(t * 27, 2) - 0.10 * t] : [0.98 - 0.05 * sin((t - 0.62) * 8) - 0.10 * abs(wave(t * 14, 3)), 0.78 - (t - 0.62) / 0.38 * 0.74]; });
  scratch(coast, 0.010); for (let k = 1; k < 43; k += 1) { const [a, b] = coast[k], out: [number, number] = k < 27 ? [0.004, 0.030 + 0.02 * rand2(k, 1, 683)] : [0.018 + 0.012 * rand2(k, 1, 683), 0.004]; scratch([[a, b + (k < 27 ? 0.008 : 0)], [a + out[0], b + out[1]]], 0.005); }
  yield;
  const isles = [[0.22, 0.52, 0.055], [0.33, 0.30, 0.035], [0.52, 0.47, 0.075], [0.63, 0.24, 0.030], [0.75, 0.55, 0.045], [0.11, 0.22, 0.040], [0.44, 0.66, 0.022]] as const;
  for (const [k, [a, b, r]] of isles.entries()) { scratch(Array.from({ length: 13 }, (_, i): [number, number] => { const w = i / 12 * 2 * PI, q = r * (1 + 0.45 * wave(cos(w) * 1.3 + k * 5, sin(w) * 1.3)); return [a + cos(w) * q * 0.62, b + sin(w) * q * 1.25]; }), 0.008); for (let i = 0; i < 3; i++) scratch([[a - r * 0.3 + i * r * 0.22, b + r * 0.5 - i * 0.012], [a - r * 0.2 + i * r * 0.22, b - r * 0.3 - i * 0.010]], 0.004); if (k % 3 === 2) yield; }
  // Her way: from haven to haven, broken lines, a cross at each. It ends in the middle of the sea.
  const way = [[0.06, 0.84], [0.13, 0.30], [0.30, 0.38], [0.45, 0.58], [0.58, 0.36], [0.71, 0.47], [0.86, 0.66], [0.70, 0.13], [0.40, 0.12]] as const;
  for (let k = 0; k + 1 < way.length; k++) { const [a, b] = way[k], [c, d] = way[k + 1], many = Math.round(Math.hypot((c - a) * wide, (d - b) * high) / 0.085); for (let i = 1; i < many; i++) { const t = i / many, bow = 0.05 * sin(t * PI) * (k % 2 ? 1 : -1), p = (q: number): [number, number] => [a + (c - a) * q + bow * (d - b), b + (d - b) * q - bow * (c - a) * 1.4]; scratch([p(t), p(t + 0.55 / many)], 0.0065); } if (k + 2 < way.length) { scratch([[c - 0.009, d - 0.020], [c + 0.009, d + 0.020]], 0.009); scratch([[c - 0.009, d + 0.020], [c + 0.009, d - 0.020]], 0.009); } if (k % 2) yield; }
  // Where the wind comes from: a star of eight points, and its lines across everything.
  const [cx, cy] = [0.235, 0.115]; for (let k = 0; k < 8; k++) { const w = k / 8 * 2 * PI + 0.05, l = k % 2 ? 0.055 : 0.095, side = 0.014, e: [number, number] = [cx + cos(w) * l * 0.42, cy + sin(w) * l]; for (const q of [-1, 1]) scratch([[cx + cos(w + q * PI / 8) * side * 0.6, cy + sin(w + q * PI / 8) * side * 1.6], e], 0.006); }
  scratch(Array.from({ length: 21 }, (_, k): [number, number] => [cx + cos(k / 20 * 2 * PI) * 0.044, cy + sin(k / 20 * 2 * PI) * 0.105]), 0.005);
  yield;
  // And small waves, more of them where the water was deep; then somebody has counted days.
  for (let k = 0; k < 16; k++) { const a = 0.36 + 0.55 * rand2(k, 2, 683), b = 0.06 + 0.62 * rand2(k, 3, 683); if (isles.some(([p, q, r]) => Math.hypot((p - a) * 1.6, (q - b) * 0.8) < r * 1.2)) continue; scratch([[a, b], [a + 0.006, b + 0.012], [a + 0.013, b + 0.002], [a + 0.020, b + 0.013], [a + 0.027, b + 0.003]], 0.005); }
  for (let k = 0; k < 37; k++) { const five = k % 5 === 4, a = 0.02 + Math.floor(k / 5) * 0.036 + (k % 5) * 0.0062, b = -0.13; scratch(five ? [[a - 0.030, b - 0.006], [a - 0.001, b + 0.050]] : [[a, b], [a + 0.001, b + 0.045 + 0.008 * rand2(k, 4, 683)]], 0.0055); }
  yield;
}

// Between the houses of the sunken village: the lane and the square with what paving the sea has left, the basin whose steps lead down into the water, the well, the stone that
// says how high the water comes, the quay with its posts, and the vault for boats.
import { LANE, POOL, QUAY, quayAt, stepInPool, STONE, VAULT, WELL } from "../../world/village-form";
import { HIGH } from "../../world/tide";
import { late, rest } from "../../world/steps";
import { rand2 } from "../../world/noise";
import { CLAY } from "./cave-stone.glsl";
import { BLOCKWORK, COPPER, HARD, WHOLE, WITHIN, WOOD } from "./mould";
import { IRON } from "./goods";
import type { Spot, VillageSlip } from "./village-slip";

const { abs, cos, max, min, PI, sin, sqrt } = Math, UP: Spot = [0, 1, 0];
const diceOf = (y: VillageSlip) => (a: number, b: number): number => rand2(a, b, 561 + y.of.village.n * 17);

/** Flags of the lane and of the square: many are gone, most have sunk in a little. */
export function* paving(y: VillageSlip): Generator<void> {
  const { of } = y, d = diceOf(y), from = y.m.points; y.whole(); let n = 0;
  const flag = (x: number, z: number, a: number, b: number, turn: number): void => { n++; if (d(n, 1) < 0.24) return; y.slab(x, of.land(x, z) + 0.008 + 0.020 * d(n, 2) - 0.05, z, a * (0.86 + 0.12 * d(n, 3)), 0.05, b * (0.86 + 0.12 * d(n, 4)), turn + 0.10 * (d(n, 5) - 0.5), 0.02 * (d(n, 6) - 0.5), 0b000001); };
  // Up the lane from the quay; it bends a little.
  for (let k = 0; k < 17; k++) { const z = -33.4 + k * 1.42, x = -2.6 + 0.9 * sin(k * 0.33); for (let j = 0; j < 3; j++) flag(x + (j - 1) * 1.18 + (k & 1) * 0.25, z, 0.58, 0.68, 0.05 * sin(k)); if (k % 6 === 5) yield; }
  // Round the square, in wide rings about its stone.
  for (let r = 0; r < 6; r++) { const R = 2.5 + r * 1.45, many = Math.floor(2 * PI * R / 1.45); for (let k = 0; k < many; k++) { if (late()) yield* rest(); const a = (k + 0.5 * (r & 1)) / many * 2 * PI, x = STONE.x + cos(a) * R, z = STONE.z + sin(a) * R; if (abs(x - POOL.x) < POOL.a + POOL.apron + 0.4 && abs(z - POOL.z) < POOL.b + POOL.apron + 0.4 || z > 9.2 || x < -6 || Math.hypot(x - WELL.x, z - WELL.z) < WELL.r + 0.5) { n++; continue; } flag(x, z, 0.68, 0.70, a + PI / 2); } yield; }
  y.lies(from); y.out();
}

/** The basin: walls down to where there is always water, a rim of long stones, and steps. */
export function* basin(y: VillageSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, P = POOL, W = P.wall, low = P.low - 0.2; y.rows(0.7);
  const x0 = P.x - P.a, x1 = P.x + P.a, z0 = P.z - P.b, z1 = P.z + P.b, side = (a: Spot, b: Spot, n: Spot, wide: number): void => { const p = (q: Spot, h: number, v: number): Spot => { void v; return [q[0], h, q[2]]; }; y.quad(CLAY, p(a, low, 0), p(b, low, 0), p(b, P.rim - 0.02, 1), p(a, P.rim - 0.02, 1), n, wide, P.rim - low, a[0] + a[2], 0); };
  side([x0, 0, z0], [x0, 0, z1], [1, 0, 0], 2 * P.b); side([x1, 0, z0], [x1, 0, z1], [-1, 0, 0], 2 * P.b); side([x0, 0, z0], [x1, 0, z0], [0, 0, 1], 2 * P.a);
  y.whole();
  // The steps, each hollow from the feet of those who fetched water.
  yield;
  for (let k = 0; k < P.many; k++) { const deep = (P.from - P.to) / P.many, z = P.from - (k + 0.5) * deep, h = stepInPool(z); y.slab(P.x, h - 0.3, z, P.a, 0.3, deep / 2 + 0.02, 0, 0, 0b000011); }
  y.quad(CLAY, [x0, P.deep - 0.35, z0], [x1, P.deep - 0.35, z0], [x1, P.deep - 0.35, P.to], [x0, P.deep - 0.35, P.to], UP, 2 * P.a, 3.4, 3, 0);
  yield;
  const d = diceOf(y), rim = (x: number, z: number, a: number, b: number, k: number): void => { if (fine && d(k, 9) < 0.12) return; y.slab(x, P.rim - 0.06 + 0.02 * d(k, 7), z, a, 0.12, b, 0.02 * (d(k, 8) - 0.5), 0, 0b011111); };
  const N = fine ? 5 : 1; for (let k = 0; k < N; k++) { const b = P.b / N, z = z0 + (2 * k + 1) * b; rim(x0 - W / 2, z, W / 2 + 0.05, b - 0.012, k); rim(x1 + W / 2, z, W / 2 + 0.05, b - 0.012, k + 10); const a = (P.a + W) / N; rim(P.x - P.a - W + (2 * k + 1) * a, z0 - W / 2, a - 0.012, W / 2 + 0.05, k + 20); }
  // Broad flags all round: under them the sand falls away to the water.
  const A = P.apron, flags = (xa: number, xb: number, za: number, zb: number, k: number): void => { const long = xb - xa > zb - za, many = fine ? Math.max(1, Math.round((long ? xb - xa : zb - za) / 1.5)) : 1; for (let i = 0; i < many; i++) { const q = 0.012, u = long ? xa + (xb - xa) * (i + 0.5) / many : (xa + xb) / 2, v = long ? (za + zb) / 2 : za + (zb - za) * (i + 0.5) / many; y.slab(u, P.flags - 0.16 - 0.012 * d(k + i, 71), v, (long ? (xb - xa) / many : xb - xa) / 2 - q, 0.16, (long ? zb - za : (zb - za) / many) / 2 - q, 0, 0.008 * (d(k + i, 72) - 0.5), 0b011111); } };
  { const from = m.points; flags(x0 - A, x0 - W, z0 - A, z1 + A, 0); flags(x1 + W, x1 + A, z0 - A, z1 + A, 20); flags(x0 - W, x1 + W, z0 - A, z0 - W, 40); flags(x0 - W, x1 + W, z1, z1 + A, 60); y.lies(from); }
  // (Two round posts where the steps begin, each with an iron ring.)
  for (const e of [-1, 1]) y.turned(CLAY, [P.x + e * (P.a + W / 2), LANE - 0.2, z1 + 0.3], [P.x + e * (P.a + W / 2), LANE + 1.2, z1 + 0.3], [[0, 0.24], [0.95, 0.22], [1.0, 0.27], [1.12, 0.24], [1.24, 0.12], [1.28, 0.01]], fine ? 10 : 5);
  y.out(); yield;
}

/** The well: a round of stones that ropes have cut into, and the bow of iron over it. */
export function* well(y: VillageSlip): Generator<void> {
  const { m, detail, of } = y, fine = detail === 2, { x, z, r, high } = WELL, g = of.land(x, z); y.rows(0.6);
  y.turned(CLAY, [x, g - 0.3, z], [x, high, z], [[0, r + 0.02], [high - g + 0.12, r]], fine ? 18 : 8); y.whole(); y.turned(CLAY, [x, high - 0.02, z], [x, high + 1, z], [[-0.02, r], [0, r + 0.09], [0.16, r + 0.08], [0.20, r - 0.02], [0.19, r - 0.30], [-1.9, r - 0.32]], fine ? 18 : 8);
  m.sheet = WITHIN; m.age = 1; { const c = y.put(CLAY, x, high - 1.6, z, UP, 0, 0, WHOLE, 0.05), N = 12, rim = Array.from({ length: N }, (_, k) => y.put(CLAY, x + cos(k / N * 2 * PI) * (r - 0.3), high - 1.6, z + sin(k / N * 2 * PI) * (r - 0.3), UP, 0, 0, WHOLE, 0.05)); for (let k = 0; k < N; k++) m.face(c, rim[k], rim[(k + 1) % N]); }
  m.sheet = 0; m.age = 0.9; const from = m.points, N = fine ? 12 : 5; y.round(HARD, Array.from({ length: N + 1 }, (_, k): Spot => { const a = k / N * PI; return [x - cos(a) * (r + 0.02), high + 0.1 + sin(a) * 1.55, z + 0.05 * sin(a * 2)]; }), () => fine ? 0.032 : 0.05, fine ? 6 : 4); if (fine) { y.round(HARD, [[x, high + 1.66, z], [x, high + 1.30, z]], () => 0.018, 5); y.hoop(HARD, [x, high + 1.20, z], [1, 0, 0], UP, 0.13, 0.05, 0.06, 12); } y.metal(from, IRON);
  y.out(); yield;
}

/** The stone in the middle of the square: three round steps and a column. Notches are cut into it all the way up, and a ring of bronze sits where the water comes to every noon. */
export function* stone(y: VillageSlip): Generator<void> {
  const { m, detail, of } = y, fine = detail === 2, { x, z, r, base, top } = STONE, g = of.land(x, z), sides = fine ? 20 : 8, at = (h: number): Spot => [x, h, z]; y.whole();
  y.turned(CLAY, at(g - 0.3), at(top), [[0, base], [0.52, base], [0.53, base - 0.45], [0.76, base - 0.45], [0.77, base - 0.86], [1.02, base - 0.86], [1.03, r + 0.12], [1.12, r + 0.12], [1.24, r]], sides);
  y.turned(CLAY, at(g + 0.9), at(top), [[0, r], [top - g - 1.5, r * 0.84], [top - g - 1.46, r * 0.98], [top - g - 1.28, r * 1.02], [top - g - 1.2, r * 0.6], [top - g - 0.9, r * 0.35]], sides);
  yield;
  y.ball(CLAY, at(top + 0.32), 0.40, fine ? 16 : 6);
  if (!fine) { y.rows(); yield; return; }
  // (One notch for every hand's breadth, a longer one for every step.)
  for (let k = 0; k < 26; k++) { const h = LANE + 1.1 + k * 0.16, q = r * (1 - 0.16 * (h - g - 0.9) / (top - g - 1.5)), long = k % 5 ? 0.09 : 0.17; y.slab(x, h, z - q - 0.004, long, 0.012, 0.02, 0, 0, 0b000011); }
  m.sheet = COPPER; m.age = 0.35; const q = r * (1 - 0.16 * (HIGH - g - 0.9) / (top - g - 1.5)); y.turned(CLAY, at(HIGH - 0.06), at(HIGH + 1), [[0, q], [0.01, q + 0.05], [0.11, q + 0.05], [0.12, q]], sides, 0.8);
  y.out(); yield;
}

/** The quay: its wall, the slabs on it, the steps down to the sand, and the posts to which boats were tied. */
export function* quay(y: VillageSlip): Generator<void> {
  const { m, detail, of } = y, fine = detail === 2, Q = QUAY, s = Q.steps, l = s.x - s.half, r = s.x + s.half, d = diceOf(y), foot = -1.7, front = (a: Spot, b: Spot, n: Spot, wide: number): void => y.quad(CLAY, [a[0], foot, a[2]], [b[0], foot, b[2]], [b[0], Q.y - 0.02, b[2]], [a[0], Q.y - 0.02, a[2]], n, wide, Q.y - foot, a[0] + a[2] + 50, 0);
  y.rows(0.6); front([Q.x0, 0, Q.edge], [l, 0, Q.edge], [0, 0, -1], l - Q.x0); front([r, 0, Q.edge], [Q.x1, 0, Q.edge], [0, 0, -1], Q.x1 - r); front([Q.x0, 0, Q.edge], [Q.x0, 0, Q.end], [-1, 0, 0], Q.end - Q.edge); front([Q.x1, 0, Q.edge], [Q.x1, 0, Q.end], [1, 0, 0], Q.end - Q.edge);
  if (!fine) { y.whole(); const top = (z: number): number => quayAt((Q.x0 + Q.x1) / 2, z); for (const [a, b] of [[Q.edge, Q.back], [Q.back, Q.end]]) y.quad(CLAY, [Q.x0, top(a + 0.01), a], [Q.x1, top(a + 0.01), a], [Q.x1, top(b - 0.01), b], [Q.x0, top(b - 0.01), b], UP, Q.x1 - Q.x0, b - a); }
  yield;
  y.whole();
  for (let k = 0; k < s.many; k++) { const deep = s.out / s.many, z = Q.edge - (k + 0.5) * deep, h = quayAt(s.x, z); y.slab(s.x, (h + foot) / 2, z, s.half, (h - foot) / 2, deep / 2 + 0.01, 0, 0, 0b011011); }
  y.rows(0.6); for (const e of [l - 0.2, r + 0.2]) { y.whole(); const h = s.out; y.beam(CLAY, [[e, Q.y - 0.18, Q.edge + 0.1], [e, Q.y - 0.25, Q.edge - h * 0.35], [e, s.low + 0.10, Q.edge - h - 0.1]], () => UP, 0.42, 0.62); }
  yield;
  if (fine) {
    // Its slabs, with a longer row along the edge; here one has gone, there one has sunk.
    let n = 0; for (let x = Q.x0; x < Q.x1 - 0.3;) {
      const wide = min(Q.x1 - x, 1.3 + 0.9 * d(n, 30)); let z = Q.edge - 0.08;
      for (let j = 0; z < Q.end - 0.3; j++) { if (late()) yield* rest(); const long = j ? 1.2 + 0.8 * d(n, 31) : 0.95; n++; const mz = min(Q.end - 0.05, z + long / 2), mx = x + wide / 2, h = quayAt(mx, max(mz, Q.edge + 0.02)); if (d(n, 32) > (j ? 0.10 : 0.05)) y.slab(mx, h - 0.09 - 0.05 * max(0, d(n, 33) - 0.7), mz, wide / 2 - 0.012, 0.10, long / 2 - 0.012, 0, 0.012 * (d(n, 34) - 0.5), j ? 0b000001 : 0b000011); z += long; }
      x += wide; if (n % 24 < 6) yield;
    }
    // (What shows where one is missing.)
    y.rows(0.9); y.quad(CLAY, [Q.x0, Q.y - 0.2, Q.edge], [Q.x1, Q.y - 0.2, Q.edge], [Q.x1, Q.y - 0.2, Q.back], [Q.x0, Q.y - 0.2, Q.back], UP, Q.x1 - Q.x0, Q.back - Q.edge);
    y.quad(CLAY, [Q.x0, Q.y - 0.2, Q.back], [Q.x1, Q.y - 0.2, Q.back], [Q.x1, Q.y - 0.95, Q.end], [Q.x0, Q.y - 0.95, Q.end], UP, Q.x1 - Q.x0, Q.end - Q.back);
  }
  if (!detail) return;
  // Posts in the sand before it, leaning every way, and a line of worn ones that once was a jetty.
  m.sheet = 0; const post = (x: number, z: number, high: number, k: number): void => { const g = of.land(x, z), a = 0.13 * (d(k, 41) - 0.5), b = 0.13 * (d(k, 42) - 0.5); m.age = 0.55 + 0.35 * d(k, 43); y.round(WOOD, [[x, g - 0.5, z], [x + a * high * 0.5, g + high * 0.5, z + b * high * 0.5], [x + a * high, g + high, z + b * high]], (q) => 0.17 - 0.02 * q, fine ? 8 : 5, (q) => q === 2 ? -0.02 : WHOLE); };
  for (let k = 0; k < 9; k++) { const x = Q.x0 + 2.2 + k * 4.0; if (abs(x - s.x) > s.half + 0.6) post(x, Q.edge - 0.36, 1.9 + 1.0 * d(k, 44), k); if (k % 3 === 2) yield; }
  for (let k = 0; k < 8; k++) for (const e of [-1, 1]) if (d(k, 45 + e) > 0.18) { if (late()) yield* rest(); post(9.5 + e * 1.1 + 0.2 * k, Q.edge - 2.6 - k * 2.3, 1.7 + 1.5 * d(k, 46 + e) - 0.10 * k, 20 + k * 2 + e); }
  yield;
  if (fine) { m.age = 0.8; for (const k of [1, 2, 4]) y.stick(WOOD, [8.6 + 0.2 * k, of.land(9.5, Q.edge - 3) + 1.35, Q.edge - 2.6 - k * 2.3], [10.8 + 0.2 * k, of.land(9.5, Q.edge - 3) + 1.32, Q.edge - 2.6 - k * 2.3], UP, 0.18, 0.12); }
  // Iron rings in its wall.
  if (fine) { m.age = 0.95; const from = m.points; for (let k = 0; k < 6; k++) { const x = Q.x0 + 4.1 + k * 6.2; if (abs(x - s.x) < s.half + 0.5) continue; y.hoop(HARD, [x, 0.30, Q.edge - 0.06], [1, 0, 0], unitDown, 0.15, 0.04, 0.04, 12); } y.metal(from, IRON); }
  y.out(); yield;
}
const unitDown: Spot = [0, -0.97, -0.24];

/** The vault: half a barrel of stone, open towards the sand, with a hole in its back through which some light comes. */
export function* vault(y: VillageSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, V = VAULT, z0 = V.z - V.b, long = 2 * V.b, nu = fine ? 11 : detail ? 4 : 1, R = V.a, out = V.a + 2 * V.wall, d = diceOf(y);
  /** Round the arch: 0 at the foot of its left wall, 1 at that of its right one. */
  const legs = V.spring - V.foot, arc = PI * R, all = 2 * legs + arc, ring = (t: number, r: number): { p: [number, number]; n: [number, number] } => { const w = t * all; if (w < legs) return { p: [-r, V.foot + w], n: [-1, 0] }; if (w > legs + arc) return { p: [r, V.foot + all - w], n: [1, 0] }; const a = (w - legs) / R; return { p: [-cos(a) * r, V.spring + sin(a) * r], n: [-cos(a), sin(a)] }; };
  const nv = fine ? 24 : detail ? 12 : 6, H = V.hole, gone = (i: number, j: number): boolean => { const z = z0 + (i + 0.5) / nu * long, t = (j + 0.5) / nv; return detail > 0 && abs(z - H.z) < H.half + 0.1 && t > 0.5 && t < 0.68; };
  y.rows(0.7);
  if (detail) { m.sheet = BLOCKWORK + WITHIN; y.patch(CLAY, nu, nv, (i, j) => { const { p, n } = ring(j / nv, R); return { p: [V.x + p[0], p[1], z0 + i / nu * long], n: [-n[0], -n[1], 0], u: i / nu * long, v: j / nv * all, worn: 0.18 }; }, gone); m.sheet = BLOCKWORK; }
  // Outside it is only a long back of rough stones under the sand that has blown against it.
  const back = (t: number): { p: [number, number]; n: [number, number] } => { const x = -out + 2 * out * t, e = abs(x) / out; return { p: [x, V.spring + 0.25 + (R + 0.42) * sqrt(max(0, 1 - e * e * 0.92))], n: [x / out * 1.1, 0.8] }; };
  y.patch(CLAY, nu, fine ? 10 : 4, (i, j) => { const { p, n } = back(j / (fine ? 10 : 4)); return { p: [V.x + p[0], p[1] + 0.05 * d(i, j), z0 + i / nu * long], n: [n[0], n[1], 0], u: i / nu * long, v: j * 0.5 + 20 }; }, (i, j) => { const z = z0 + (i + 0.5) / nu * long, x = (-out + 2 * out * (j + 0.5) / (fine ? 10 : 4)); return detail > 0 && abs(z - H.z) < H.half + 0.1 && x > 0 && x < 1.3; });
  const top = back(0).p[1]; for (const e of [-1, 1]) y.quad(CLAY, [V.x + e * out, V.foot, z0], [V.x + e * out, V.foot, z0 + long], [V.x + e * out, top, z0 + long], [V.x + e * out, top, z0], [e, 0, 0], long, top - V.foot, 9 * e, 0);
  yield;
  // Its front with a ring of wedges, and its end.
  const N = fine ? 16 : 6; for (const [z, n, inner] of [[z0, -1, true], [z0 + long, 1, false]] as const) for (let k = 0; k < N; k++) { const p = (q: number, over: boolean): Spot => { const x = -1 + 2 * q; if (over) return [V.x + x * out, back(q).p[1], z]; return inner ? [V.x + x * R, V.spring + sqrt(max(0, 1 - x * x)) * R, z] : [V.x + x * out, V.foot, z]; }; y.quad(CLAY, p(k / N, false), p((k + 1) / N, false), p((k + 1) / N, true), p(k / N, true), [0, 0, n], 2 * out / N, 1.2, k * 2 * out / N, 2); }
  for (const e of [-1, 1]) y.quad(CLAY, [V.x + e * R, V.foot, z0], [V.x + e * out, V.foot, z0], [V.x + e * out, top, z0], [V.x + e * R, V.spring, z0], [0, 0, -1], out - R, top - V.foot, 3 * e, 0);
  if (detail) { m.sheet = BLOCKWORK + WITHIN; const M = fine ? 8 : 4; y.patch(CLAY, M, 1, (i, j) => { const x = -R + 2 * R * i / M; return { p: [V.x + x, j ? V.spring + sqrt(max(0, R * R - x * x)) : V.foot, z0 + long - 0.02], n: [0, 0, -1], u: x + 30, v: j * 4, worn: 0.1 }; }); m.sheet = BLOCKWORK; }
  if (fine) { y.whole(); y.beam(CLAY, Array.from({ length: 13 }, (_, k): Spot => { const a = k / 12 * PI; return [V.x - cos(a) * (R + 0.17), V.spring + sin(a) * (R + 0.17), z0 - 0.02]; }), (k) => [-cos(k / 12 * PI), sin(k / 12 * PI), 0], 0.34, 0.36); for (const e of [-1, 1]) y.slab(V.x + e * (R + 0.17), (V.foot + V.spring) / 2, z0 - 0.02, 0.17, (V.spring - V.foot) / 2, 0.17, 0, 0, 0b011110); }
  y.out(); yield;
}

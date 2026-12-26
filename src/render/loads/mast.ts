// The mast of a ship, broken off over its deck: fourteen metres of it, held together with iron, two yards still across it, what is left of their sails, and the
// ropes that once stayed it. It hangs level in two strops and lies on two timbers when it is set down. Its foot, where it broke, is behind.
import { aim, frame } from "../craft/frame";
import { bar } from "../craft/parts";
import { noise, rand2 } from "../../world/noise";
import { CLOTH, WHOLE, WOOD } from "../places/mould";
import { LINEN } from "../places/ship-masts";
import { curve, late, rest, unit, type Shop, type Spot } from "./shop";

const { abs, cos, max, min, PI, sin } = Math;
/** Where it runs: how high, from its broken foot to its head (along z), and how thick (radius, m). */
const HIGH = -0.18, FOOT = 7.0, HEAD = -7.0, RING = 3.4;
const thick = (z: number): number => curve([[-7, 0.165], [-3.2, 0.215], [0, 0.265], [4, 0.315], [7, 0.335]], z);
/** Its yards: where they cross it, how far they reach to the right and to the left, how much they stand askew (radians) and tilt, how thick they are. */
const YARDS = [{ z: 1.35, right: 5.1, left: 5.3, turn: 0.20, tilt: 0.035, r: 0.155 }, { z: -4.0, right: 3.7, left: 1.55, turn: -0.30, tilt: -0.05, r: 0.115 }] as const;
type Yard = (typeof YARDS)[number];
/** A place on a yard, `x` metres to the right of the mast. */
const upon = (q: Yard, x: number): Spot => [x * cos(q.turn), HIGH + thick(q.z) + q.r * 0.8 + x * q.tilt - 0.0045 * x * x, q.z + x * sin(q.turn)];
const slim = (q: Yard, x: number): number => q.r * (1 - 0.58 * (abs(x) / 5.3) ** 1.5);

function* spar(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2, at = fine ? [7.0, 6.7, 5.4, 3.6, 1.8, 0, -1.8, -3.6, -5.4, -6.6, -7.0] : [7.0, 3, -1.5, -7.0]; m.sheet = 0; m.age = 0.42;
  y.spar(WOOD, at.map((z): Spot => [0.03 * sin(z * 0.5), HIGH + 0.02 * sin(z * 0.8), z]), at.map((z) => thick(z)), y.some(14, 7), 0, () => 0, (k) => k ? WHOLE : 0.05);
  yield;
  if (fine) {
    // Where it broke: long splinters, pale inside, each as deep as the tree was thick.
    for (let k = 0; k < 22; k++) {
      const a = rand2(k, 1, 751) * 2 * PI, q = 0.30 * rand2(k, 2, 751) ** 0.5, l = 0.25 + 1.0 * rand2(k, 3, 751) ** 2.2 * (0.45 + 0.75 * max(0, cos(a - 0.7))), w = 0.045 + 0.055 * rand2(k, 4, 751), c = cos(a), s = sin(a), from: Spot = [c * q, HIGH + s * q, FOOT - 0.35], to: Spot = [c * q * 1.08 + 0.02 * sin(k), HIGH + s * q * 1.1, FOOT + l];
      m.age = 0.25 + 0.4 * rand2(k, 5, 751); y.beam(WOOD, [from, [(from[0] + to[0]) / 2, (from[1] + to[1]) / 2, FOOT + l * 0.35], to], () => [c, s, 0], (i) => [w * 1.7, w * 1.4, 0.008][i], (i) => [w, w * 0.8, 0.006][i], undefined, undefined, k);
    }
    yield;
    // Bands of iron, for it is made of several trees; and ropes wound round it between them.
    m.age = 0.72;
    for (const z of [6.1, 4.6, 2.75, -0.6, -2.4, -5.5]) { if (late()) yield* rest(); m.age = 0.72; y.iron("steel", (s) => { const g = frame(); const r = thick(z); aim(g, 0, HIGH + 0.02 * sin(z * 0.8), z + 0.06, 0, HIGH + 0.02 * sin(z * 0.8), z - 0.06, 1, 0, 0); s.place(g).turned([{ x: 0, r: r + 0.004 }, { x: 0.006, r: r + 0.022 }, { x: 0.114, r: r + 0.022 }, { x: 0.12, r: r + 0.004 }], 14, false); s.home(); bar(s, [0.02, HIGH + r + 0.035, z - 0.05], [0.02, HIGH + r + 0.035, z + 0.05], 0.05, 0.05); }, 0.5); }
    yield;
    for (const [z, n] of [[3.6, 5], [-1.5, 4], [-6.1, 5]] as const) y.winding(0.03 * sin(z * 0.5), HIGH + 0.02 * sin(z * 0.8), z, thick(z), n);
    yield;
  }
  // Its head: a cap of oak with the stump of the next mast in it.
  m.age = 0.38; y.beam(WOOD, [[0, HIGH + 0.10, HEAD + 0.55], [0, HIGH + 0.10, HEAD + 0.23]], () => [0, 1, 0], 0.50, 0.92); if (fine) y.quad(WOOD, [-0.25, HIGH - 0.36, HEAD + 0.23], [0.25, HIGH - 0.36, HEAD + 0.23], [0.25, HIGH + 0.56, HEAD + 0.23], [-0.25, HIGH + 0.56, HEAD + 0.23], [0, 0, -1], 0.5, 0.92, 2, 0.4);
  if (fine) y.quad(WOOD, [-0.25, HIGH - 0.36, HEAD + 0.55], [0.25, HIGH - 0.36, HEAD + 0.55], [0.25, HIGH + 0.56, HEAD + 0.55], [-0.25, HIGH + 0.56, HEAD + 0.55], [0, 0, 1], 0.5, 0.92, 4, 0.1);
  y.spar(WOOD, [[0, HIGH + 0.40, HEAD + 1.05], [0, HIGH + 0.40, HEAD + 0.2], [0.01, HIGH + 0.41, HEAD - 0.42]], [0.115, 0.115, 0.10], y.some(10, 5), 5, () => 0.4, (k) => k === 2 ? -0.02 : WHOLE);
  yield;
  // The two timbers it lies on, lashed below it.
  m.age = 0.7; for (const z of [4.05, -3.15]) { if (late()) yield* rest(); const r = thick(z); y.beam(WOOD, [[-0.85, -0.625, z], [0.85, -0.625, z]], () => [0, 1, 0], 0.24, 0.25); if (fine) { for (const e of [-1, 1]) { y.quad(WOOD, [e * 0.85, -0.75, z - 0.12], [e * 0.85, -0.75, z + 0.12], [e * 0.85, -0.50, z + 0.12], [e * 0.85, -0.50, z - 0.12], [e, 0, 0], 0.24, 0.25); y.beam(WOOD, [[e * (r + 0.30), -0.47, z], [e * (r + 0.02), -0.47, z]], () => [e, 0, 0], 0.18, (k) => k ? 0.02 : 0.02); } y.strop([[-0.55, -0.74, z + 0.13], [-r * 0.8, HIGH + r * 0.75, z + 0.14], [0, HIGH + r + 0.03, z + 0.14], [r * 0.8, HIGH + r * 0.75, z + 0.14], [0.55, -0.74, z + 0.13]], 0.026, 0.2); } }
  yield;
}
/** A yard with its lashings, the irons on its ends and the roll of sail that is still tied to it. */
function* yard(y: Shop, q: Yard, n: number): Generator<void> {
  const { m } = y, fine = y.detail === 2, N = y.some(9, 3), xs = Array.from({ length: N + 1 }, (_, k) => -q.left + (q.right + q.left) * k / N); m.sheet = 0; m.age = 0.5;
  // (The left arm of the smaller one has broken off.)
  y.spar(WOOD, xs.map((x) => upon(q, x)), xs.map((x) => slim(q, x)), y.some(9, 5), n * 4, (k) => k === N || k === 0 && !n ? 0.95 : k === N - 1 ? 0.3 : 0, (k) => n === 1 && k === 0 ? -0.05 : WHOLE);
  if (!fine) return;
  if (n) for (let k = 0; k < 7; k++) { const a = k / 7 * 2 * PI, l = 0.12 + 0.45 * rand2(k, 6, 751), p = upon(q, -q.left + 0.12), e = upon(q, -q.left - l); y.beam(WOOD, [[p[0], p[1] + cos(a) * 0.06, p[2] + sin(a) * 0.06], [e[0], e[1] + cos(a) * 0.07, e[2] + sin(a) * 0.07]], () => [0, cos(a), sin(a)], (i) => i ? 0.006 : 0.06, (i) => i ? 0.005 : 0.05, undefined, undefined, k); }
  // Held to the mast crosswise by many turns of rope.
  const c = upon(q, 0), r = thick(q.z);
  for (const e of [-1, 1]) for (let k = 0; k < 2; k++) { if (late()) yield* rest(); const o = (k - 0.5) * 0.058; y.strop([[-r * 1.02, HIGH - r * 0.4, q.z + e * 0.24 + o], [-r * 0.9, HIGH + r * 0.85, q.z + e * 0.12 + o], [0, c[1] + q.r + 0.03, q.z + o], [r * 0.9, HIGH + r * 0.85, q.z - e * 0.12 + o], [r * 1.02, HIGH - r * 0.4, q.z - e * 0.24 + o]], 0.026, 0.22); }
  yield;
  for (const x of n ? [q.right - 0.1, 1.9] : [q.right - 0.12, -q.left + 0.12, 2.6, -2.6]) { if (late()) yield* rest(); y.iron("steel", (s) => { const g = frame(); const p = upon(q, x), o = upon(q, x + 0.09), R = slim(q, x); aim(g, ...p, ...o, 0, 1, 0); s.place(g).turned([{ x: 0, r: R + 0.002 }, { x: 0.005, r: R + 0.017 }, { x: 0.085, r: R + 0.017 }, { x: 0.09, r: R + 0.002 }], 9, false); }, 0.6); }
  yield;
}
/** Sail that was made fast along a yard and has come loose in places: a roll, and rags that hang from it and stream back. */
function* sail(y: Shop, q: Yard, from: number, to: number, seed: number): Generator<void> {
  const { m } = y, fine = y.detail === 2, l = to - from, U = (w: number): number => LINEN[0] + (LINEN[1] - LINEN[0]) * abs((((w * 0.42) % 2) + 2) % 2 - 1), V = (v: number): number => LINEN[2] + (LINEN[3] - LINEN[2]) * abs((((v * 0.3 + seed) % 2) + 2) % 2 - 1); m.sheet = 0; m.age = 0.16;
  const fat = (x: number): number => (0.13 + 0.10 * noise(x * 0.9 + seed * 7, 1, 752)) * (0.35 + 0.65 * min(1, (x - from) * 1.4, (to - x) * 1.4)) * (1 - 0.35 * max(0, cos(x * 2 * PI / 0.92)) ** 6), n = y.some(Math.round(l / 0.23), Math.round(l / 1.1));
  // The roll lies on the front of the yard, drawn in where a line goes round it.
  yield* y.skins(CLOTH, y.some(9, 5), Array.from({ length: n + 1 }, (_, k) => k / n), (u, v) => { const x = from + l * v, p = upon(q, x), a = u * 2 * PI, r = fat(x) * (1 + 0.22 * sin(a * 3 + x * 4 + seed) + 0.15 * sin(a * 2 - x * 9)), R = slim(q, x); return [p[0], p[1] + R * 0.75 + sin(a) * r, p[2] - (cos(a) * r + R * 0.25)]; }, (u, v) => ({ u: U(v * l + u * 0.7), v: V(u * 1.1 + v), shade: 0.62 + 0.38 * max(0, sin(u * 6 * PI + (from + l * v) * 4 + seed)), left: WHOLE }));
  yield;
  if (fine) for (let x = from + 0.23; x < to - 0.1; x += 0.92) { if (late()) yield* rest(); const p = upon(q, x), r = fat(x) + 0.02, R = slim(q, x); y.strop([[p[0], p[1] - R - 0.012, p[2] + 0.02], [p[0], p[1] + R * 0.4, p[2] + R + 0.02], [p[0], p[1] + R * 0.75 + r, p[2] - R * 0.2], [p[0], p[1] + R * 0.4, p[2] - R * 0.3 - r], [p[0], p[1] - R - 0.012, p[2] - 0.02]], 0.013, 0.3); }
  yield;
  // The rags: torn from below, split along their seams, blown to the rear. Not so long that they would reach the ground below it.
  const nu = y.some(Math.round(l / 0.30), Math.round(l / 1.0)), nv = y.some(7, 2), long = 2.5, ids: number[] = [], hang = (x: number): number => long * (0.12 + 1.0 * max(0, noise(x * 0.62 + seed * 9, 2, 753) + 0.36) ** 1.2), spot = (x: number, t: number): Spot => { const p = upon(q, x), w = noise(x * 0.8, t * 1.1 + seed * 5, 754), f = 0.09 * sin(x * 7.5 + seed * 20 + t * 2) * min(1, t * 2); return [p[0] + 0.25 * w * t + f * 0.3, max(-0.60 + 0.05 * f, p[1] - slim(q, x) * 0.6 - 0.30 * t - 0.07 * t * t + f + 0.16 * w * t), p[2] + 0.10 + 0.88 * t]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    if (late()) yield* rest();
    const x = from + l * i / nu, t = long * (j / nv) ** 1.1, p = spot(x, t), a = spot(x - 0.03, t), b = spot(x + 0.03, t), d = spot(x, t + 0.04), e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], g = [d[0] - p[0], d[1] - p[1], d[2] - p[2]], split = 0.75 * abs(sin(x * 2.3 + seed * 30)) ** 0.5 - 0.75;
    ids.push(y.put(CLOTH, ...p, unit([e[1] * g[2] - e[2] * g[1], e[2] * g[0] - e[0] * g[2], e[0] * g[1] - e[1] * g[0]]), U(x), V(t * 1.4), min((hang(x) - t + split * min(1, t)) * 0.9, 0.35 + 1.2 * noise(x * 0.9 + seed * 3, t * 1.3, 755) + (t < 0.2 ? 1 : 0)), 1, 0, min(0.5, 0.02 + 0.16 * t)));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i, k = [o, o + 1, o + nu + 1, o + nu + 2].map((c) => ids[c]); if (k.every((c) => m.on[c * 4 + 2] < -0.2)) continue; m.face(k[0], k[1], k[2]); m.face(k[1], k[3], k[2]); }
  yield;
}
/** A block: a shell of ash with a wheel in it, on a strop. */
function block(y: Shop, at: Spot, to: Spot, size: number): void {
  const { m } = y, d = unit([to[0] - at[0], to[1] - at[1], to[2] - at[2]]), c: Spot = [at[0] + d[0] * size * 1.5, at[1] + d[1] * size * 1.5, at[2] + d[2] * size * 1.5], e = (k: number): Spot => [c[0] + d[0] * k * size, c[1] + d[1] * k * size, c[2] + d[2] * k * size];
  m.sheet = 0; m.age = 0.5; y.spar(WOOD, [e(-1), e(-0.75), e(0), e(0.75), e(1)], [0.25, 0.6, 0.78, 0.6, 0.2].map((q) => q * size), 7, at[0]); y.strop([at, e(-0.95)], 0.018, 0.3);
}
/** What once stayed it, cut or torn: shrouds that lie along it with their rungs, blocks, ends that trail behind. */
function* rigging(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2, many = y.some(5, 3); m.sheet = 0; m.age = 0.4;
  for (const side of [1, -1]) {
    // From the head back along it, spread like a fan and made fast to the lower yard.
    const top: Spot = [side * 0.16, HIGH + 0.02, HEAD + 0.75], foot = (k: number): Spot => { const x = side * (0.55 + 0.62 * k), p = upon(YARDS[0], x); return [p[0], p[1] - slim(YARDS[0], x) - 0.02, p[2]]; }, on = (k: number, t: number): Spot => { const f = foot(k), sag = 0.16 * 4 * t * (1 - t) * (1 + 0.3 * sin(k * 2 + side)); return [top[0] + (f[0] - top[0]) * t, top[1] + (f[1] - top[1]) * t - sag, top[2] + (f[2] - top[2]) * t]; };
    for (let k = 0; k < many; k++) { if (late()) yield* rest(); const K = fine ? k : k * 2, torn = side < 0 && K === 3; y.strop(Array.from({ length: fine ? 6 : 2 }, (_, i) => on(K, i / (fine ? 5 : 1) * (torn ? 0.6 : 1))), fine ? 0.021 : 0.028, 1.6); }
    yield;
    if (!fine) continue;
    for (let r = 0; r < 8; r++) { if (late()) yield* rest(); const t = 0.22 + r * 0.088; for (let k = 0; k < 4; k++) if (rand2(r * 5 + k, side + 3, 756) > 0.26 && !(side < 0 && (k === 2 || k === 3) && t > 0.55)) { const a = on(k, t), b = on(k + 1, t); y.strop([a, b], 0.011, 2); } }
    yield;
  }
  if (!fine) return;
  for (const [x, l] of [[4.7, 0.5], [2.4, 0.42], [-3.4, 0.5], [-4.9, 0.45]] as const) { const p = upon(YARDS[0], x); block(y, [p[0], p[1] - 0.10, p[2] + 0.06], [p[0] + 0.05, p[1] - 0.24, p[2] + l], 0.125); }
  { const p = upon(YARDS[1], 3.3); block(y, [p[0], p[1] - 0.08, p[2]], [p[0], p[1] - 0.2, p[2] + 0.4], 0.11); } block(y, [0.12, HIGH + 0.52, HEAD + 0.5], [0.3, HIGH + 0.75, HEAD + 0.9], 0.13);
  yield;
  // Ends that hang from it and are carried along.
  for (let k = 0; k < 6; k++) { if (late()) yield* rest(); const q = YARDS[k % 2], x = [-4.4, 2.9, 1.6, 1.2, 4.0, -1.0][k], p = upon(q, x), l = 1.1 + 1.6 * rand2(k, 8, 756), low = min(0.34, 0.2 * l); y.strop([[p[0], p[1] - slim(q, x), p[2] + 0.04], [p[0] + 0.06 * sin(k), p[1] - 0.17 - low * 0.5, p[2] + 0.04 + l * 0.45], [p[0] - 0.08 * sin(k * 2), p[1] - 0.16 - low, p[2] + l]], 0.017, 0.35); }
  yield;
}
/** Two strops that go round it and up to the ring, and lines that keep the great yard from turning. */
function* slings(y: Shop): Generator<void> {
  const fine = y.detail === 2;
  for (const z of [3.15, -2.95]) for (const e of [-1, 1]) {
    if (late()) yield* rest();
    const r = thick(z) + 0.03, x = e * r; y.strop(fine ? [[0, HIGH - r, z], [x * 0.86, HIGH - r * 0.45, z], [x, HIGH + r * 0.3, z * 0.995], [x * 0.55, HIGH + 1.0, z * 0.72], [0.03 * e, RING - 0.14, z * 0.035]] : [[x, HIGH, z], [0, RING - 0.1, 0]], fine ? 0.040 : 0.05, 0.26);
  }
  yield;
  for (const x of [3.3, -3.4]) { const p = upon(YARDS[0], x), r = slim(YARDS[0], x); y.strop(fine ? [[p[0], p[1] - r, p[2]], [p[0], p[1] + r + 0.02, p[2]], [p[0] * 0.5, (p[1] + RING) / 2 - 0.05, p[2] * 0.5], [0, RING - 0.15, 0.02]] : [p, [0, RING - 0.1, 0]], 0.022, 0.4); }
  y.eye(RING);
  yield;
}
export function* raiseMast(y: Shop): Generator<void, number> {
  yield* spar(y); for (const [n, q] of YARDS.entries()) yield* yard(y, q, n);
  yield* sail(y, YARDS[0], 0.75, 4.75, 0.31); yield* sail(y, YARDS[0], -4.6, -1.3, 0.74); yield* sail(y, YARDS[1], 0.6, 3.2, 0.52);
  yield* rigging(y); yield* slings(y); return y.m.points;
}

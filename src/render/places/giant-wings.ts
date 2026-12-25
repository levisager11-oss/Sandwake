// What is left of its wings: the arm that still stands up against the sky with its ribs and a few rags, the one that broke
// off and lies in the sand, and the blades of its tail.
import type { GiantPlace } from "../../world/giant";
import { BENT, MAST, ribsOf, skinAt, within } from "../../world/giant-form";
import { rand2 } from "../../world/noise";
import type { Berth, Spot } from "./giant-berth";
import { BRONZE } from "./giant-rooms";
import { CLOTH, HARD, WHOLE, WITHIN, WOOD } from "./mould";

const { cos, sin, PI } = Math;
/** Where the shoulders sit in the hull: aside, up, along. */
const SHOULDER = [5.1, 3.1, 43] as const;
const mix = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** The joint of a wing as large as a gate: two rings of bronze round a stump. */
function shoulder(y: Berth, side: number): void {
  const { m, detail } = y, [x, h, s] = SHOULDER, n: Spot = [side * 0.83, 0.56, 0], u: Spot = [-side * 0.56, 0.83, 0], N = detail === 2 ? 24 : 10;
  m.sheet = WITHIN; m.age = 0.3;
  // (Its foot follows the hull, which is round.)
  const ring = (r: number, foot: number, k: number): Spot => { const a = k / N * 2 * PI, q = side * x + n[0] * foot + u[0] * sin(a) * r, t = h + n[1] * foot + u[1] * sin(a) * r, l = s + cos(a) * r; if (foot >= 0) return [q, t, l]; const w = within(l, q, t); return w.out > 1.02 ? [q, t, l] : [...skinAt(l, w.a, -0.05), l]; }, out = (k: number, by: number): Spot => { const a = k / N * 2 * PI; return [n[0] * by + u[0] * sin(a), n[1] * by + u[1] * sin(a), cos(a)]; };
  for (const [r0, d0, r1, d1, by] of [[2.0, -0.3, 1.9, 0.35, 0.2], [1.9, 0.35, 1.45, 0.45, 9], [1.35, 0.35, 1.25, 0.95, 0.1], [1.25, 0.95, 0.9, 1.0, 9]]) {
    let last: number[] = [];
    for (let k = 0; k <= N; k++) { const row = [[r0, d0], [r1, d1]].map(([r, d]) => y.put(HARD, ...ring(r, d, k), out(k, by), BRONZE[0] + 0.08 * cos(k), BRONZE[1] + 0.08 * sin(k * 1.7), 9, 1, 0.5)); if (k) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); } last = row; }
  }
}
/** Ribs of a wing, bent, from an arm backwards, each broken off somewhere. */
function rib(y: Berth, from: Spot, to: Spot, up: Spot, bend: number, thick: number, left: number, dice: number): Spot[] {
  const N = y.detail === 2 ? 6 : 3, path: Spot[] = [];
  for (let k = 0; k <= N; k++) { const t = k / N * left, p = mix(from, to, t), b = bend * 4 * t * (1 - 0.5 * t); path.push([p[0] + up[0] * b, p[1] + up[1] * b, p[2] + up[2] * b]); }
  y.beam(WOOD, path, () => up, (k) => thick * (1 - 0.6 * k / N), (k) => thick * 1.5 * (1 - 0.6 * k / N), undefined, (k) => k === N ? -0.04 : 9, dice * 9);
  return path;
}
/** What is left of the sail between two ribs. */
function sail(y: Berth, a: readonly Spot[], b: readonly Spot[], share: number, dice: number): void {
  const { m } = y, nu = y.detail === 2 ? 7 : 3, nv = y.detail === 2 ? 12 : 5, ids: number[] = [], at = (p: readonly Spot[], t: number): Spot => { const q = Math.min(0.999, t) * (p.length - 1), k = Math.floor(q); return mix(p[k], p[k + 1], q - k); };
  const spot = (u: number, v: number): Spot => { const p = mix(at(a, v * share), at(b, v * share), u), sag = sin(u * PI) * (0.35 + 0.5 * v); return [p[0], p[1] - sag, p[2] + 0.2 * sin(v * 6 + dice * 9)]; };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, p = spot(u, v), q = spot(Math.min(1, u + 0.1), v), r = spot(u, Math.min(1, v + 0.1)), o = spot(Math.max(0, u - 0.1), v), w = spot(u, Math.max(0, v - 0.1)), e: Spot = [q[0] - o[0], q[1] - o[1], q[2] - o[2]], f: Spot = [r[0] - w[0], r[1] - w[1], r[2] - w[2]];
    ids.push(y.put(CLOTH, ...p, [e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]], 0.12 + 0.2 * u + 0.4 * dice, 0.1 + 0.5 * v, Math.min(WHOLE, (0.55 + 0.45 * Math.abs(sin(u * 5.3 + dice * 20)) - v) * 3.2), 1, 0, Math.min(1, (0.15 + v) * (0.35 + 0.65 * sin(u * PI)))));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; m.face(ids[o], ids[o + 1], ids[o + nu + 1]); m.face(ids[o + 1], ids[o + nu + 2], ids[o + nu + 1]); }
}

/** An arm: two spars side by side with pieces across, thinner towards its end. */
function arm(y: Berth, path: readonly Spot[], up: Spot, apart: Spot, thick: number): void {
  const n = path.length - 1, w = (k: number): number => thick * (1 - 0.45 * k / n);
  for (const e of [-1, 1]) y.beam(WOOD, path.map((p, k): Spot => [p[0] + apart[0] * e * w(k), p[1] + apart[1] * e * w(k), p[2] + apart[2] * e * w(k)]), () => up, (k) => w(k) * 0.55, (k) => w(k) * 0.9, undefined, (k) => k === n ? -0.1 - 0.1 * e : 9);
  if (y.detail < 2) return;
  for (let k = 0; k < n; k++) for (const t of [0.15, 0.5, 0.85]) { const p = mix(path[k], path[k + 1], t), l = w(k + t) * 1.35; y.stick(WOOD, [p[0] - apart[0] * l, p[1] - apart[1] * l, p[2] - apart[2] * l], [p[0] + apart[0] * l, p[1] + apart[1] * l, p[2] + apart[2] * l], up, 0.22, w(k) * 0.6); }
}

/** At the bow: the arm on its left side stands, the right one is gone from its shoulder. */
export function* wings(y: Berth): Generator<void> {
  const { m, form, detail } = y, d = (n: number, c: number): number => rand2(n, c, 550 + Math.floor(form.seed * 89));
  shoulder(y, -1); shoulder(y, 1);
  yield;
  m.sheet = WITHIN; m.age = 0.65;
  const up: Spot = [0.85, 0.35, 0.1], apart: Spot = [0, 0.05, 1];
  arm(y, MAST, up, apart, 0.62);
  // The stump of the other one.
  arm(y, [[5.9, 3.7, 43], [8.0, 6.0, 43.5], [9.3, 6.9, 44.2]], [-0.7, 0.7, 0], apart, 0.58);
  yield;
  let last: Spot[] | null = null;
  for (const [k, { from, to, left }] of ribsOf(form.seed).entries()) {
    m.age = 0.6; const is = rib(y, from, to, [0, 1, 0], BENT, 0.17, left, d(k, 5));
    if (last && d(k, 2) < 0.62) { m.age = 0.7; sail(y, last, is, 0.35 + 0.55 * d(k, 3), d(k, 4)); }
    last = is;
    if (detail === 2) yield;
  }
}

/** The one that lies beside it, half blown over: its ribs stand up out of the sand like those of a whale. */
export function* fallen(y: Berth, p: GiantPlace): Generator<void> {
  const { m } = y, { x, z, way, long } = p.giant.arm, f = y.f, sx = sin(way), sz = -cos(way), N = 6;
  // (Given in the space of the place: back into that of the hull it once belonged to.)
  const own = (a: number, b: number, up: number): Spot => { const X = x + sx * a - sz * b, Z = z + sz * a + sx * b, q = X - f[9], r = m.ground(X, Z) + up - f[10], t = Z - f[11]; return [q * f[0] + r * f[1] + t * f[2], q * f[3] + r * f[4] + t * f[5], q * f[6] + r * f[7] + t * f[8]]; }, turn = (a: number, b: number, c: number): Spot => { const X = sx * a - sz * b, Z = sz * a + sx * b; return [X * f[0] + c * f[1] + Z * f[2], X * f[3] + c * f[4] + Z * f[5], X * f[6] + c * f[7] + Z * f[8]]; };
  m.sheet = WITHIN; m.age = 0.8;
  arm(y, Array.from({ length: N + 1 }, (_, k): Spot => own(-long / 2 + long * k / N, 0.2 * sin(k * 1.4), 0.28 - 0.5 * Math.abs(sin(k * 0.9 + 0.4)) ** 3 - (k === N ? 0.3 : 0))), turn(0, 0, 1), turn(0, 1, 0), 0.5);
  yield;
  let last: Spot[] | null = null;
  for (let k = 0; k < 8; k++) {
    const a = -long / 2 + 1.6 + k * 2.4, high = 5.4 - 0.45 * Math.abs(k - 2.5), is = rib(y, own(a, 0.1, 0.0), own(a + 1.9, 2.6, high), turn(0.1, -0.85, 0.5), 0.85, 0.16, 0.71 + 0.29 * rand2(k, 3, 561), rand2(k, 5, 561));
    if (k % 2) yield;
    if (last && k % 3 === 2) { m.age = 0.85; sail(y, last, is, 0.8, rand2(k, 4, 561)); m.age = 0.8; }
    last = is;
  }
  yield;
}

/** The end of the stern: long blades of horn, of which one stands up. */
export function* tail(y: Berth): Generator<void> {
  const { m, detail } = y; m.sheet = WITHIN; m.age = 0.6;
  for (const [n, [x, h, s]] of ([[-9.5, 1.2, 128], [-5.2, 2.6, 133], [-1.0, 4.4, 131], [5.5, 3.0, 131]] as Spot[]).entries()) {
    const from: Spot = [x * 0.10, 2.2, 114.5], N = detail === 2 ? 9 : 4, path = Array.from({ length: N + 1 }, (_, k): Spot => { const t = k / N, p = mix(from, [x, h, s], t); return [p[0] + Math.sign(x) * 1.2 * sin(t * PI) * 0.4, p[1] + 0.8 * sin(t * PI), p[2]]; });
    y.beam(WOOD, path, () => [0, 1, 0], (k) => 0.35 + 1.1 * sin(PI * (0.10 + 0.8 * k / N)), 0.10, undefined, (k) => k === N ? (n % 2 ? -0.05 : 9) : 9, n * 3);
    yield;
  }
}

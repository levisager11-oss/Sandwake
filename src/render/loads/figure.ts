// The carved figure from the bow of a ship: a great bird of prey, leaning into a wind that has long died down, its wings thrown back, its claws in a scroll of
// wood. It was white once, its wings a dark sea green, beak and claws gilded; sun and sand have left some of that where they do not get to. It stands in a cradle
// of timbers, with a piece of the stem it was cut from still at its back.
import { aim, frame } from "../craft/frame";
import { bar } from "../craft/parts";
import { CELLS } from "../craft/cells";
import { noise, rand2 } from "../../world/noise";
import { HARD, PAINTED, WHOLE, WOOD } from "../places/mould";
import { cross, curve, late, rest, smooth, unit, type Shop, type Spot } from "./shop";

const { abs, cos, max, min, PI, sin } = Math;
const RING = 3, FLOOR = -2.1;
/** The body from its foot to the neck: how high, how far forward its middle is (z), half its width, half its depth. */
const BODY = [[-1.62, 0.12, 0.20, 0.24], [-1.25, 0.05, 0.36, 0.38], [-0.80, -0.08, 0.52, 0.50], [-0.32, -0.21, 0.635, 0.58], [0.10, -0.32, 0.605, 0.545], [0.46, -0.43, 0.475, 0.44], [0.78, -0.53, 0.325, 0.335], [1.06, -0.62, 0.232, 0.255], [1.36, -0.70, 0.205, 0.23]] as const;
const of = (y: number, n: 1 | 2 | 3): number => curve(BODY, y, n);
/** A place on it: `a` is 0 in front and grows to the right; `off` metres out of it. */
const breast = (a: number, y: number, off = 0): Spot => { const w = of(y, 2) + off, d = of(y, 3) + off, keel = 0.055 * max(0, cos(a)) ** 6 * smooth(-1.3, -0.4, y) * smooth(0.7, 0.2, y); return [sin(a) * w, y, of(y, 1) - cos(a) * (d + keel)]; };
const outward = (a: number, y: number): Spot => { const e = 0.02, p = breast(a, y), q = breast(a + e, y), r = breast(a, y + e); return unit(cross([r[0] - p[0], r[1] - p[1], r[2] - p[2]], [q[0] - p[0], q[1] - p[1], q[2] - p[2]])); };
const mix = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
/** What is left of its paint: most under the wings and the chin, none on the breast, where the sand met it. */
const painted = (p: Spot, more = 0): number => 0.68 * min(1, max(0, 0.55 + more + 0.75 * noise(p[0] * 1.7 + 3, p[1] * 1.3 + p[2], 761) + 0.45 * smooth(-0.55, 0.1, p[2]) + 0.25 * smooth(0.5, 1.1, p[1])));

/** One feather, cut into the wood: from its root along `d`, lying on what faces `n`, with a shaft. Its tip stands off a little. `rim`: how thick its edge is. */
function feather(y: Shop, root: Spot, d: Spot, n: Spot, long: number, wide: number, o: { parts?: number; lift?: number; dark?: number; worn: number; bend?: number; rim?: number; broken?: number; v: number }): void {
  const { m } = y, side = unit(cross(d, n)), N = o.parts ?? 2, cut = o.broken ?? 9, rows: number[][] = [], rims: number[][] = [];
  for (let k = 0; k <= N; k++) {
    const t = k / N, w = wide / 2 * (N === 2 ? [0.80, 1, 0][k] : k === N ? 0.10 : 0.72 + 0.32 * sin(min(1, t * 1.25) * PI * 0.62) - 0.34 * t ** 4), h = (o.lift ?? 0.04) * t + (o.bend ?? 0) * t * t, c: Spot = [root[0] + d[0] * long * t + n[0] * h, root[1] + d[1] * long * t + n[1] * h, root[2] + d[2] * long * t + n[2] * h], left = cut - t * long, shade = min(1, (o.dark ?? 0.5) + (1.2 - (o.dark ?? 0.5)) * t * 1.6), put = (s: number, up: number, nn: Spot, worn: number, light = shade): number => y.put(WOOD, c[0] + side[0] * s + n[0] * up, c[1] + side[1] * s + n[1] * up, c[2] + side[2] * s + n[2] * up, nn, o.v + t * long, 0.12 + s, left, light, worn);
    const lean = (e: number): Spot => [n[0] + side[0] * e * 0.55 - d[0] * 0.12, n[1] + side[1] * e * 0.55 - d[1] * 0.12, n[2] + side[2] * e * 0.55 - d[2] * 0.12];
    rows.push(k === N && N === 2 ? [put(0, 0, n, o.worn * 0.5)] : [put(-w, 0, lean(-1), o.worn * 0.7), put(0, wide * 0.11, n, o.worn), put(w, 0, lean(1), o.worn * 0.7)]);
    if (o.rim) rims.push([-1, 1].map((e) => put(e * w * 0.96, -o.rim!, [side[0] * e, side[1] * e, side[2] * e], 0, shade * 0.6)));
  }
  for (let k = 0; k < N; k++) {
    const a = rows[k], b = rows[k + 1]; if (b.length === 1) { m.face(a[0], a[1], b[0]); m.face(a[1], a[2], b[0]); } else for (const j of [0, 1]) { m.face(a[j], a[j + 1], b[j]); m.face(b[j], a[j + 1], b[j + 1]); }
    if (o.rim) { const p = rims[k], q = rims[k + 1]; for (const [i, j] of [[0, 0], [1, 2]] as const) { m.face(a[j], b[j], p[i]); m.face(p[i], b[j], q[i]); } }
  }
}

function* body(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2; m.sheet = 0; m.age = 0.4;
  const rows = fine ? [-1.62, -1.35, -1.05, -0.7, -0.35, 0, 0.3, 0.6, 0.9, 1.15, 1.36] : [-1.62, -1.0, -0.35, 0.3, 0.85, 1.36];
  yield* y.skins(WOOD, y.some(14, 8), rows.map((h) => (h + 1.62) / 2.98), (u, v) => breast(u * 2 * PI, -1.62 + v * 2.98), (u, v, p) => ({ u: p[1] + 4, v: u * 3, shade: fine ? 0.5 : 0.85, worn: painted(p) * (fine ? 0.6 : 0.8) }));
  yield;
  if (!fine) return;
  // Feathers, row over row, from the throat down: small and narrow there, as broad as two hands on the breast.
  for (let j = 14; j >= 0; j--) {
    const h = 1.22 - j * 0.186, wide = 0.115 + 0.105 * smooth(0, 6, j) - 0.03 * smooth(10, 14, j), reach = 2.35, n = Math.round(2 * reach * (of(h, 2) + of(h, 3)) / 2 / (wide * 0.86));
    for (let i = 0; i <= n; i++) {
      const a = (i / n - 0.5) * 2 * reach + (j & 1 ? reach / n : 0); if (abs(a) > reach) continue; if (late()) yield* rest();
      const at = breast(a, h, 0.006), out = outward(a, h), down = breast(a, h - 0.1), d = unit([down[0] - at[0], down[1] - at[1], down[2] - at[2]]), dice = rand2(j, i, 762), q = painted(at);
      m.age = 0.34 + 0.36 * dice; feather(y, [at[0] - out[0] * 0.012, at[1] - out[1] * 0.012, at[2] - out[2] * 0.012], d, out, 0.30 + 0.03 * dice, wide * (1.0 + 0.1 * dice), { lift: 0.045 + 0.012 * dice, dark: 0.30, worn: q * (0.35 + 0.9 * dice), v: i + j });
    }
  }
}
/** Its head, turned nowhere: brows like a roof, eyes under them, the hooked beak. */
function* head(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2;
  const skull = (what: number, path: readonly (readonly number[])[], sides: number, tell: (k: number, up: number, p: Spot) => { shade?: number; worn?: number; gold?: boolean }): void => y.skin(what, sides, path.map((_, k) => k / (path.length - 1)), (u, v) => {
    const n = path.length - 1, k = min(n - 1, Math.floor(v * n + 1e-6)), t = v * n - k, [h, z, w, d] = [0, 1, 2, 3].map((j) => path[k][j] + (path[k + 1][j] - path[k][j]) * t), a = u * 2 * PI, x = cos(a), up = sin(a);
    return [Math.sign(x) * abs(x) ** 0.85 * w, h + Math.sign(up) * abs(up) ** 0.85 * d, z];
  }, (u, v, p) => { const k = Math.round(v * (path.length - 1)), up = sin(u * 2 * PI), c = CELLS.bronze, q = tell(k, up, p); return what === HARD ? { u: c.u + c.w * (0.1 + 0.7 * v), v: c.v + c.h * (0.1 + 0.6 * abs(u * 2 - 1)), ...q } : { u: p[2] + 7, v: u * 0.9, ...q }; });
  m.sheet = 0; m.age = 0.48;
  skull(WOOD, fine ? [[1.42, -0.42, 0.05, 0.05], [1.455, -0.49, 0.150, 0.135], [1.475, -0.62, 0.212, 0.195], [1.475, -0.79, 0.232, 0.212], [1.455, -0.96, 0.208, 0.190], [1.425, -1.10, 0.150, 0.148], [1.41, -1.17, 0.118, 0.128]] : [[1.43, -0.44, 0.08, 0.08], [1.475, -0.72, 0.23, 0.21], [1.42, -1.16, 0.12, 0.13]], y.some(12, 6), (k, up, p) => ({ shade: 0.75 + 0.25 * up, worn: painted(p, 0.15) * 0.9 }));
  // (The gilding: on the ridge of the beak there is none any more.)
  m.age = 0.17;
  yield; skull(HARD, fine ? [[1.41, -1.155, 0.118, 0.130], [1.408, -1.195, 0.127, 0.138], [1.405, -1.25, 0.098, 0.118], [1.395, -1.35, 0.080, 0.108], [1.362, -1.455, 0.058, 0.088], [1.295, -1.54, 0.038, 0.060], [1.20, -1.578, 0.020, 0.034], [1.12, -1.565, 0.004, 0.008]] : [[1.41, -1.16, 0.12, 0.13], [1.36, -1.45, 0.06, 0.09], [1.13, -1.57, 0.01, 0.02]], y.some(9, 5), (k, up) => ({ shade: 0.7 + 0.3 * up, worn: 0.35 + 0.65 * max(0, up) }));
  yield;
  if (!fine) return;
  skull(HARD, [[1.305, -1.10, 0.080, 0.044], [1.292, -1.25, 0.058, 0.030], [1.283, -1.37, 0.034, 0.020], [1.285, -1.42, 0.006, 0.006]], 7, () => ({ shade: 0.55, worn: 0.2 }));
  for (const e of [-1, 1]) {
    yield; m.sheet = 0; m.age = 0.35;
    // Brow, the hollow under it, the eye with its ring of gold, a line from the corner of the beak.
    y.ridge(WOOD, [e * 0.168, 1.622, -0.70], [e * 0.128, 1.520, -1.145], unit([e * 0.75, 0.65, -0.05]), 0.120, 0.085, { u: 3, v: 0.2, worn: 0.5 }); y.ridge(WOOD, [e * 0.212, 1.582, -0.74], [e * 0.176, 1.478, -1.10], unit([e, 0.12, -0.05]), 0.080, 0.075, { u: 1, v: 0.6, worn: 0.3 });
    y.spar(WOOD, [[e * 0.165, 1.462, -0.965], [e * 0.214, 1.466, -0.985]], [0.074, 0.056], 9, 2, () => 0, undefined, () => 0.28);
    m.age = 0.15; { const c: Spot = [e * 0.202, 1.464, -0.985]; y.iron("bronze", (s) => { const g = frame(); aim(g, ...c, c[0] + e, c[1] + 0.05, c[2] - 0.35, 0, 1, 0); s.place(g).turned([{ x: -0.02, r: 0.052 }, { x: 0.016, r: 0.052 }, { x: 0.024, r: 0.044 }, { x: 0.018, r: 0.036 }], 12, false); s.cell = CELLS.dark; s.place(g).turned([{ x: 0.0, r: 0.038 }, { x: 0.022, r: 0.032 }, { x: 0.034, r: 0.016 }, { x: 0.037, r: 0.002 }], 10, false); }, 0.7); }
    m.age = 0.35; y.ridge(WOOD, [e * 0.205, 1.385, -0.88], [e * 0.128, 1.345, -1.16], unit([e, -0.1, -0.2]), 0.05, 0.022, { u: 1, v: 0.5, worn: 0.4 });
    // Long feathers from the brow back over the nape: a crest, laid flat by the wind.
    for (let k = 0; k < 6; k++) { if (late()) yield* rest(); const a = 0.16 + k * 0.30, c = cos(a), s = sin(a), z = -0.80 + 0.045 * k, root: Spot = [e * s * 0.222, 1.475 + c * 0.200, z], d = unit([e * s * 0.10, 0.13 * c - 0.34 * s * 0.8, 1]); feather(y, root, d, unit([e * s, c, 0.12]), 0.56 - 0.030 * k, 0.120, { lift: 0.075, dark: 0.55, worn: painted(root, 0.25), v: k * 0.7 }); }
    for (let k = 0; k < 4; k++) { const a = 0.35 + k * 0.42, c = cos(a), s = sin(a), root: Spot = [e * s * 0.198, 1.44 + c * 0.15, -0.57], d = unit([e * s * 0.25, -0.75, 0.55 * c + 0.12]); feather(y, root, d, unit([e * s, 0.45 * c + 0.2, 0.75 * c]), 0.40, 0.14, { lift: 0.05, dark: 0.5, worn: painted(root, 0.2), v: k }); }
  }
  yield;
}
/** A wing, thrown back: the arm, two rows of small feathers, the covers, and the long ones, of which a few are gone. */
function* wing(y: Shop, e: number): Generator<void> {
  const { m } = y, fine = y.detail === 2, of3 = (a: readonly Spot[], t: number): Spot => { const n = a.length - 1, k = min(n - 1, Math.floor(t * n)), f = t * n - k, p = a[max(0, k - 1)], q = a[k], r = a[k + 1], s = a[min(n, k + 2)]; return [0, 1, 2].map((j) => 0.5 * (2 * q[j] + (r[j] - p[j]) * f + (2 * p[j] - 5 * q[j] + 4 * r[j] - s[j]) * f * f + (3 * q[j] - p[j] - 3 * r[j] + s[j]) * f ** 3)) as unknown as Spot; };
  const flip = (p: Spot): Spot => [p[0] * e, p[1], p[2]];
  /** Where the long feathers have their roots, from the lowest near the body to the wrist, and where they end. */
  const ROOT: Spot[] = [[0.50, -0.80, 0.06], [0.66, -0.30, 0.10], [0.84, 0.28, 0.14], [1.02, 0.80, 0.24]], TIP: Spot[] = [[0.68, -1.42, 0.98], [0.94, -0.82, 1.62], [1.20, 0.10, 2.12], [1.36, 1.10, 2.36]], N = y.some(13, 5);
  const face = (t: number): Spot => { const a = of3(ROOT, max(0, t - 0.05)), b = of3(ROOT, min(1, t + 0.05)), c = of3(TIP, t), n = unit(cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [c[0] - a[0], c[1] - a[1], c[2] - a[2]])); return flip(n[0] < 0 ? [-n[0], -n[1], -n[2]] : n); };
  for (let k = 0; k < N; k++) {
    if (late()) yield* rest();
    const t = (k + 0.5) / N, r = flip(of3(ROOT, t)), p = flip(of3(TIP, t)), n = face(t), d = unit([p[0] - r[0], p[1] - r[1], p[2] - r[2]]), long = Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]), dice = rand2(k, e + 2, 763), out = (k - N / 2) * 0.010, gone = fine && (e < 0 ? k === 9 || k === 10 : k === 3);
    m.sheet = PAINTED; m.age = 0.12 + 0.35 * dice; feather(y, [r[0] + n[0] * out, r[1] + n[1] * out, r[2] + n[2] * out], d, n, long * (0.97 + 0.05 * dice), (fine ? 0.235 : 0.62) * (0.9 + 0.2 * t), { parts: fine ? 4 : 2, lift: 0.0, bend: 0.10, dark: 0.5, worn: 0, rim: fine ? 0.030 : 0, broken: gone ? long * (0.42 + 0.2 * dice) : WHOLE, v: k * 1.3 });
  }
  yield;
  if (fine) {
    for (const [many, share, wide, off, lift, sheet, seed] of [[12, 0.46, 0.215, 0.045, 0.055, PAINTED, 764], [12, 0.27, 0.185, 0.085, 0.055, 0, 765], [11, 0.155, 0.165, 0.115, 0.05, 0, 766]] as const) {
      for (let k = 0; k < many; k++) { if (late()) yield* rest(); const t = (k + 0.5) / many, r = flip(of3(ROOT, t)), p = flip(of3(TIP, t)), n = face(t), d = unit([p[0] - r[0], p[1] - r[1], p[2] - r[2]]), long = Math.hypot(p[0] - r[0], p[1] - r[1], p[2] - r[2]) * share, dice = rand2(k, e + 2, seed); m.sheet = sheet; m.age = 0.26 + 0.36 * dice; feather(y, [r[0] + n[0] * off - d[0] * 0.05, r[1] + n[1] * off - d[1] * 0.05, r[2] + n[2] * off - d[2] * 0.05], d, n, long * (0.94 + 0.12 * dice), wide * (0.95 + 0.15 * t), { parts: share > 0.4 ? 3 : 2, lift, dark: 0.32, worn: sheet ? 0 : painted(r, 0.1) * (0.6 + 0.5 * dice), v: k * 0.9 + many }); }
      yield;
    }
  }
  // The arm: from the shoulder up to the wrist and along the first of the long feathers.
  m.sheet = 0; m.age = 0.35; const arm: Spot[] = ([[0.34, 0.22, -0.40], [0.58, 0.50, -0.20], [0.83, 0.80, 0.04], [1.03, 0.945, 0.27], [1.105, 0.945, 0.62], [1.18, 0.985, 1.20]] as Spot[]).map(flip);
  y.spar(WOOD, fine ? arm : [arm[0], arm[2], arm[3], arm[5]], fine ? [0.16, 0.150, 0.130, 0.110, 0.070, 0.028] : [0.16, 0.13, 0.11, 0.03], y.some(8, 5), 2, (k) => painted(arm[k] ?? arm[0]) * 0.8, undefined, () => fine ? 0.55 : 0.95);
  // (Small feathers lie over it like tiles, in three rows.)
  if (fine) for (let j = 0; j < 3; j++) for (let k = 0; k < 9; k++) { if (late()) yield* rest(); const t = (k + 0.5 * (j & 1) + 0.2) / 10.2, p = of3(arm, t), q = of3(arm, min(1, t + 0.08)), d = unit([q[0] - p[0], q[1] - p[1], q[2] - p[2]]), a = -0.75 + j * 0.80, f = unit(cross(d, [e, 0, 0])), g = cross(f, d), n = unit([g[0] * cos(a) - f[0] * sin(a) * -1, g[1] * cos(a) - f[1] * sin(a) * -1, g[2] * cos(a) - f[2] * sin(a) * -1]), rr = 0.155 - 0.105 * t ** 1.4, dice = rand2(k + 20 * j, e + 2, 767); m.age = 0.2 + 0.35 * dice; feather(y, [p[0] + n[0] * rr, p[1] + n[1] * rr, p[2] + n[2] * rr], unit([d[0] - n[0] * 0.05, d[1] - n[1] * 0.05, d[2] - n[2] * 0.05]), n, 0.27 - 0.05 * t, 0.155 - 0.05 * t, { lift: 0.03, dark: 0.45, worn: painted(p, 0.15) * (0.5 + 0.7 * dice), v: k }); }
  { const a = flip([0.60, -0.55, -0.12]), b = flip([0.80, 0.40, 0.05]); y.spar(WOOD, [a, mix(a, b, 0.5), b, arm[3]], [0.09, 0.14, 0.14, 0.10], y.some(7, 4), 5, () => 0.3, undefined, () => 0.7); }
  yield;
}
/** What it stands on: the scroll with its claws round it, leaves behind that, and the piece of the stem. */
function* scroll(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2, C: Spot = [0, -1.42, -0.46]; m.sheet = 0; m.age = 0.42;
  const n = y.some(26, 9), turn = (t: number): Spot => { const a = 0.35 + t * 2 * PI * 1.55, r = 0.46 * (1 - t) ** 0.85 + 0.075; return [0, C[1] + sin(a) * r, C[2] + cos(a) * r]; }, path = Array.from({ length: n + 1 }, (_, k) => turn(k / n));
  y.beam(WOOD, [[0, -0.95, 0.12], ...path], (k) => { const p = k ? path[k - 1] : path[0]; return unit([0, p[1] - C[1], p[2] - C[2]]); }, (k) => 0.56 - 0.10 * k / n, (k) => 0.135 - 0.05 * k / n);
  if (fine) { for (const e of [-1, 1]) y.spar(WOOD, [[e * 0.16, C[1], C[2]], [e * 0.29, C[1], C[2]], [e * 0.335, C[1], C[2]]], [0.105, 0.105, 0.05], 9, 1, () => 0.3); m.sheet = PAINTED; for (const e of [-1, 1]) for (let k = 0; k < 5; k++) { const h = -1.72 + k * 0.17, r: Spot = [e * (0.20 + 0.035 * k), h, 0.02 - 0.03 * k]; feather(y, r, unit([e * 0.55, 0.75 - 0.1 * k, 0.55 - 0.25 * k]), unit([e, -0.2, -0.35]), 0.42, 0.20, { parts: 3, lift: 0.02, bend: 0.10, dark: 0.45, worn: 0, rim: 0.02, v: k }); } m.sheet = 0; }
  yield;
  // The stem: sawn off below, broken off above, with the bolts that held it.
  m.age = 0.75; y.beam(WOOD, [[0, FLOOR + 0.42, 0.46], [0, -0.9, 0.44], [0, 0.05, 0.30], [0, 0.42, 0.22]], () => [0, 0, 1], 0.50, 0.40, undefined, (k) => k === 3 ? -0.03 : WHOLE, 6);
  if (fine) y.iron("steel", (s) => { const g = frame(); for (const [x, h, z] of [[-0.12, -1.25, 0.66], [0.13, -0.80, 0.63], [-0.10, -0.32, 0.56]] as const) { aim(g, x, h, z - 0.02, x, h, z + 0.09, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.052 }, { x: 0.02, r: 0.052 }, { x: 0.022, r: 0.032 }, { x: 0.075, r: 0.032 }, { x: 0.08, r: 0.022 }], 6); } }, 0.4);
  // Claws: three toes to the front, one round the side.
  m.age = 0.16; const c = CELLS.bronze;
  if (fine) for (const e of [-1, 1]) for (let k = 0; k < 3; k++) { if (late()) yield* rest(); const x = e * 0.205 + (k - 1) * 0.078, f = (k - 1) * 0.022; const toe: Spot[] = [[e * 0.20 + (k - 1) * 0.04, -0.90, -0.62], [x, -0.905, -0.80], [x + f, -1.00, -0.965], [x + f, -1.16, -1.03]], from = m.points; y.spar(HARD, toe, [0.066, 0.060, 0.050, 0.034], 6, 0, (i) => 0.2 + 0.25 * i, undefined, (i) => 0.7 + 0.1 * i); y.spar(HARD, [toe[3], [x + f, -1.27, -1.015], [x + f, -1.36, -0.94]], [0.036, 0.024, 0.004], 5, 0, () => 0.9); for (let q = from; q < m.points; q++) { m.on[q * 4] = c.u + c.w * (0.1 + 0.8 * abs(((m.on[q * 4] * 1.1) % 2) - 1)); m.on[q * 4 + 1] = c.v + c.h * (0.1 + 0.5 * min(1, m.on[q * 4 + 1])); } }
  yield;
  // Feathers over its thighs, and the tail, that ends in the stem.
  m.age = 0.35; if (fine) for (const e of [-1, 1]) for (let k = 0; k < 7; k++) { if (late()) yield* rest(); const a = e * (0.12 + 0.26 * k), r = breast(a, -0.66 - 0.02 * k, 0.05), n = outward(a, -0.7); feather(y, r, unit([n[0] * 0.15, -1, n[2] * 0.10]), n, 0.42 - 0.02 * k, 0.17, { lift: 0.05, dark: 0.5, worn: painted(r), v: k }); }
  m.sheet = PAINTED; for (let k = 0; k < y.some(7, 3); k++) { if (late()) yield* rest(); const q = (k - (y.some(7, 3) - 1) / 2) * (fine ? 1 : 2.4), r: Spot = [q * 0.085, -0.85, 0.42 + 0.018 * (3 - abs(q))]; feather(y, r, unit([q * 0.09, -0.80, 0.62]), unit([q * 0.05, 0.6, 0.78]), 1.02 - 0.05 * abs(q), fine ? 0.21 : 0.42, { parts: fine ? 4 : 2, lift: 0.0, bend: -0.06, dark: 0.5, worn: 0, rim: fine ? 0.03 : 0, v: k }); }
  m.sheet = 0; yield;
}
/** The cradle, and the ropes that go round it all and up to the ring. */
function* cradle(y: Shop): Generator<void> {
  const { m } = y, fine = y.detail === 2; m.sheet = 0; m.age = 0.7;
  for (const e of [-1, 1]) y.stick(WOOD, [e * 0.62, FLOOR + 0.10, -1.30], [e * 0.62, FLOOR + 0.10, 1.25], [0, 1, 0], 0.20, 0.20);
  for (const z of [-0.80, -0.10, 0.62]) y.stick(WOOD, [-0.86, FLOOR + 0.29, z], [0.86, FLOOR + 0.29, z], [0, 1, 0], 0.18, 0.17);
  if (fine) {
    // Struts from the cross timbers to the stem, wedges under the scroll, spikes.
    for (const e of [-1, 1]) { y.stick(WOOD, [e * 0.70, FLOOR + 0.36, 0.62], [e * 0.22, -0.98, 0.50], [0, 0, 1], 0.12, 0.12); y.stick(WOOD, [e * 0.30, FLOOR + 0.42, -0.95], [e * 0.16, FLOOR + 0.42, -0.42], [0, 1, 0], 0.14, 0.12); }
    y.iron("steel", (s) => { for (const e of [-1, 1]) for (const z of [-0.80, -0.10, 0.62]) { bar(s, [e * 0.62, FLOOR + 0.385, z - 0.07], [e * 0.62, FLOOR + 0.385, z + 0.07], 0.07, 0.014); bar(s, [e * 0.735, FLOOR + 0.05, z], [e * 0.735, FLOOR + 0.385, z], 0.06, 0.014, [1, 0, 0]); } }, 0.4);
  }
  yield;
  // Round its breast under the wings, up beside the neck; and from behind the stem.
  for (const e of [-1, 1]) {
    if (late()) yield* rest();
    if (fine) y.strop([[0, -0.02, of(-0.02, 1) - of(-0.02, 3) - 0.10], [e * 0.42, 0.00, of(0, 1) - of(0, 3) * 0.80 - 0.07], [e * 0.70, 0.08, of(0.08, 1) - 0.04], [e * 0.52, 0.55, -0.12], [e * 0.36, 1.10, -0.12], [e * 0.12, RING - 0.35, -0.03], [e * 0.03, RING - 0.13, 0]], 0.036, 0.16); else y.strop([[e * 0.6, 0.1, -0.2], [0, RING - 0.1, 0]], 0.045);
    y.strop(fine ? [[0, -1.12, 0.70], [e * 0.29, -1.08, 0.62], [e * 0.30, -0.2, 0.50], [e * 0.24, 0.9, 0.42], [e * 0.10, RING - 0.38, 0.06], [e * 0.03, RING - 0.14, 0.02]] : [[e * 0.28, -1.0, 0.5], [0, RING - 0.1, 0]], fine ? 0.034 : 0.045, 0.18);
    if (fine) y.strop([[e * 0.62, FLOOR + 0.0, -0.45], [e * 0.76, FLOOR + 0.18, -0.45], [e * 0.44, -1.32, -0.50], [0, -0.93, -0.56]], 0.024, 0.2);
  }
  y.eye(RING);
  yield;
}
export function* raiseFigure(y: Shop): Generator<void, number> { yield* body(y); yield* head(y); yield* wing(y, 1); yield* wing(y, -1); yield* scroll(y); yield* cradle(y); return y.m.points; }

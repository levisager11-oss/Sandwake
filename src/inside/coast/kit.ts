// What all rooms of a house in the sea are made of: the timber of old ships (tools/stone/coast.py), and the shapes that shipwrights make of it: bars that bend, knees, planks, hoops, coils of rope.
import { ASHLAR, clamp, COURSES, LIMED, mix, TAU, WORN, type P3, type Stuff, type Surface } from "../form";
import type { Make } from "../things";

const of = (skin: Stuff["skin"], tint: P3, rough = 1, shine = 0.03, size = 0): Stuff => ({ skin, size, tint, shine, rough });
/** The skin of hulls, bare or limewashed; the floor; big timber, dark with tar or grey with age. (Shine tells the shader what else it is: see coast.glsl.ts.) */
export const STRAKES = of(ASHLAR, [0.385, 0.325, 0.255], 1, 0.06), DARK_STRAKES = of(ASHLAR, [0.225, 0.178, 0.133], 1, 0.05), LIME = of(LIMED, [0.80, 0.775, 0.70], 1, 0.04), DECK = of(COURSES, [0.475, 0.415, 0.335], 0.8, 0.16), OAK = of(WORN, [0.200, 0.150, 0.106], 1, 0.10), GREY = of(WORN, [0.385, 0.335, 0.27], 1, 0.06), PALE = of(WORN, [0.60, 0.455, 0.30], 0.7, 0.06), TARRED = of(WORN, [0.075, 0.056, 0.042], 1, 0.30);
/** Small things of wood, whose grain is finer. */
export const SPAR: Stuff = { skin: 2, size: 1.3, tint: [0.33, 0.262, 0.19], shine: 0.10, rough: 0.8 }, TEAK = of(WORN, [0.215, 0.142, 0.092], 0.7, 0.20), BLACK_IRON: Stuff = { skin: 3, size: 0.6, tint: [0.075, 0.066, 0.060], shine: 0.25, rough: 0.6 }, RUSTY: Stuff = { skin: 3, size: 0.5, tint: [0.19, 0.105, 0.062], shine: 0.10, rough: 1 }, BRASS: Stuff = { skin: 1, size: 0.4, tint: [0.42, 0.25, 0.10], shine: 0.5, rough: 0.2 }, OLD_BRASS: Stuff = { skin: 1, size: 0.4, tint: [0.215, 0.150, 0.075], shine: 0.45, rough: 0.3 };
export const POTTERY: Stuff = { skin: 1, size: 0.7, tint: [0.40, 0.275, 0.20], shine: 0.10, rough: 0.35 }, GLAZE: Stuff = { skin: 1, size: 0.7, tint: [0.115, 0.180, 0.185], shine: 0.58, rough: 0.12 }, CREAM: Stuff = { skin: 1, size: 0.7, tint: [0.66, 0.60, 0.48], shine: 0.35, rough: 0.12 }, STONE: Stuff = { skin: 1, size: 1.2, tint: [0.215, 0.205, 0.19], shine: 0.05, rough: 1 };
export const ROPE: Stuff = { skin: 15, size: 0, tint: [0.41, 0.315, 0.195], shine: 0, rough: 1 }, TAR_ROPE: Stuff = { skin: 15, size: 0, tint: [0.125, 0.092, 0.062], shine: 0, rough: 1 };
/** Panes of old glass before the sea (drawn by coast.glsl.ts; no light is stopped by them, nor by their bars: tools/bake); water; a ball of glass. */
export const PANE = of(1, [0.05, 0.06, 0.06], 0, 0.944), FLOAT = (tint: P3): Stuff => of(1, tint, 0.05, 0.614);
export const LINEN: P3 = [0.70, 0.64, 0.53], SEABLUE: P3 = [0.085, 0.155, 0.235], WINE: P3 = [0.190, 0.080, 0.068], STRAW: P3 = [0.43, 0.295, 0.13], WEED: P3 = [0.135, 0.185, 0.135], SMOKE: P3 = [0.255, 0.245, 0.225];

const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P3, b: P3): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], norm = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
/** A curve through points given as [t, value, value ...], t from 0 to 1 in even steps. */
export function through3(list: readonly P3[]): (t: number) => P3 {
  const n = list.length - 1; if (n === 1) return (t) => [0, 1, 2].map((q) => mix(list[0][q], list[1][q], t)) as unknown as P3;
  return (t) => { const k = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(n, i + 2)], g = f * f, h = g * f; return [0, 1, 2].map((q) => { const m0 = (c[q] - a[q]) / 2, m1 = (d[q] - b[q]) / 2; return (2 * h - 3 * g + 1) * b[q] + (h - 2 * g + f) * m0 + (-2 * h + 3 * g) * c[q] + (h - g) * m1; }) as unknown as P3; };
}
export interface Bar {
  /** Its way, t from 0 to 1; which way its face looks; how wide and how deep it is. */
  way(t: number): P3; face: P3 | ((t: number) => P3); wide: number | ((t: number) => number); deep: number | ((t: number) => number);
  /** So many pieces along it. */
  n?: number;
  /** It lies against something: `way` runs along its back, which is not there. */
  flat?: boolean;
  /** How much is taken off its corners (m); a face at its beginning and its end. */
  worn?: number; ends?: readonly [boolean, boolean]; /** Where its stuff begins. */ off?: number;
}
/** A squared timber along any way, its corners taken off. */
export function bar(m: Pick<Make, "add">, name: string, stuff: Stuff, b: Bar): void {
  const n = b.n ?? 1, w = (t: number): number => (typeof b.wide === "number" ? b.wide : b.wide(t)) / 2, d = (t: number): number => typeof b.deep === "number" ? b.deep : b.deep(t), c = b.worn ?? 0.012, faceAt = typeof b.face === "function" ? b.face : ((): P3 => b.face as P3), off = b.off ?? name.length * 0.71 + name.charCodeAt(name.length - 1) * 0.313;
  const frame = (t: number): [P3, P3, P3] => { const e = 0.004, T = norm(sub(b.way(Math.min(1, t + e)), b.way(Math.max(0, t - e)))), f = faceAt(t), k = dot(f, T), Q = norm([f[0] - T[0] * k, f[1] - T[1] * k, f[2] - T[2] * k]); return [T, Q, cross(T, Q)]; };
  // (How long it is up to where: only worked out once somebody asks.)
  const L: number[] = [], along = (t: number): number => { if (!L.length) { L.push(0); for (let i = 1; i <= 24; i++) L.push(L[i - 1] + Math.hypot(...sub(b.way(i / 24), b.way((i - 1) / 24)))); } const k = clamp(t, 0, 1) * 24, i = Math.min(23, Math.floor(k)); return mix(L[i], L[i + 1], k - i); };
  /** Round it: from its back on the left over its face to its back on the right (and along its back). */
  const ring = (t: number): [number, number][] => { const x = w(t), y1 = b.flat ? d(t) : d(t) / 2, y0 = b.flat ? 0 : -y1, q = Math.min(c, x * 0.45, y1 * 0.45); return b.flat ? [[-x, y0], [-x, y1 - q], [-x + q, y1], [x - q, y1], [x, y1 - q], [x, y0]] : [[-x, y0 + q], [-x, y1 - q], [-x + q, y1], [x - q, y1], [x, y1 - q], [x, y0 + q], [x - q, y0], [-x + q, y0], [-x, y0 + q]]; };
  const N = ring(0).length - 1, put = (t: number, x: number, y: number): P3 => { const p = b.way(t), [, Q, S] = frame(t); return [p[0] + S[0] * x + Q[0] * y, p[1] + S[1] * x + Q[1] * y, p[2] + S[2] * x + Q[2] * y]; };
  m.add(name, stuff, N, n, (u, v) => { const r = ring(v), k = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(k)), f = k - i; return put(v, mix(r[i][0], r[i + 1][0], f), mix(r[i][1], r[i + 1][1], f)); }, (_, u, v) => { const r = ring(v), k = clamp(u, 0, 1) * N, i = Math.min(N - 1, Math.floor(k)); let s = 0; for (let j = 0; j <= i; j++) s += Math.hypot(r[j + 1][0] - r[j][0], r[j + 1][1] - r[j][1]) * (j < i ? 1 : k - i); return [along(v) + off, s + off * 0.37]; });
  for (const e of [0, 1] as const) if (b.ends?.[e]) m.add(name + (e ? " far end" : " near end"), stuff, 1, 1, (u, v) => { const x = w(e), y1 = b.flat ? d(e) : d(e) / 2, y0 = b.flat ? 0 : -y1, s = mix(-x, x, e ? u : 1 - u); return put(e, s, mix(y0, y1, v)); }, (_, u, v) => [v * 0.13 + off, u * 0.2]);
}
/** A straight one between two places. */
export const strut = (m: Pick<Make, "add">, name: string, stuff: Stuff, a: P3, b: P3, wide: number, deep: number, face: P3 = [0, 1, 0], more: Partial<Bar> = {}): void => bar(m, name, stuff, { way: (t) => [0, 1, 2].map((q) => mix(a[q], b[q], t)) as unknown as P3, face, wide, deep, ends: [true, true], ...more });
/** A knee: a piece of timber that has grown crooked, and holds two others together in their corner. `at` the corner, `a` and `b` (of the length 1) the ways its two arms go. */
export function knee(m: Pick<Make, "add">, name: string, stuff: Stuff, at: P3, a: P3, b: P3, la: number, lb: number, thick: number): void {
  // Between its back, which lies in the corner, and its hollow front: seen from either side, and along the hollow.
  const P = (x: number, y: number, z: number): P3 => { const n = cross(a, b); return [0, 1, 2].map((q) => at[q] + a[q] * x + b[q] * y + n[q] * z) as unknown as P3; }, heel = Math.min(la, lb) * 0.30, root = 0.115;
  const back = (t: number): [number, number] => t < 0.5 ? [la * (1 - 2 * t), 0] : [0, lb * (2 * t - 1)], front = (t: number): [number, number] => { const w = t * Math.PI / 2, c = Math.cos(w), s = Math.sin(w), q = 1 - heel / Math.min(la, lb); void q; return [la - (la - root) * (1 - (1 - s) ** 1.6) * 1, lb - (lb - root) * (1 - (1 - c) ** 1.6)] as [number, number]; };
  const hollow = (t: number): [number, number] => { const [x, y] = front(t); return [Math.max(root, x), Math.max(root, y)]; };
  for (const e of [1, -1]) m.add(`${name} side ${e}`, stuff, 10, 2, (u, v) => { const t = e > 0 ? 1 - u : u, p = back(t), q = hollow(t); return P(mix(p[0], q[0], v), mix(p[1], q[1], v), e * thick / 2); }, (p, u, v) => [u * (la + lb) * 0.8 + at[0], v * 0.25 + p[1] * 0.2]);
  m.add(name + " hollow", stuff, 10, 1, (u, v) => { const q = hollow(u); return P(q[0], q[1], mix(-thick / 2, thick / 2, v)); }, (_, u, v) => [u * (la + lb) * 0.8 + at[0], v * thick]);
  for (const e of [0, 1]) m.add(`${name} toe ${e}`, stuff, 1, 1, (u, v) => { const p = back(e), q = hollow(e); return e ? P(mix(p[0], q[0], v), lb, mix(-thick / 2, thick / 2, u)) : P(la, mix(p[1], q[1], v), mix(thick / 2, -thick / 2, u)); });
}
/** A coil of rope on the floor or on a peg: so many turns, one on the other. `lies`: false, it hangs, and looks along `turn`. */
export function coil(m: Pick<Make, "add">, name: string, stuff: Stuff, at: P3, r: number, thick: number, turns: number, turn = 0, lies = true): void {
  const c = Math.cos(turn), s = Math.sin(turn), rounds = Math.round(11 * turns);
  m.add(name, stuff, rounds, 5, (u, v) => { const a = (lies ? u : -u) * turns * TAU, b = v * TAU, k = u * turns, layer = k % 1, h = (Math.floor(k) + (layer > 0.88 ? (layer - 0.88) / 0.12 : 0)) * thick * 1.72, w = r * (1 - 0.05 * Math.sin(k * 1.9)) + 0.18 * thick * Math.sin(k * 7) + thick * Math.cos(b), y = thick + (lies ? h : 0) + thick * Math.sin(b), x = Math.sin(a) * w, z = Math.cos(a) * w; if (lies) return [at[0] + x, at[1] + y, at[2] + z]; const e = (h * 0.55 + thick * Math.sin(b)), up = z * (1.35 + 0.05 * Math.sin(k * 3)); return [at[0] + c * x + s * e, at[1] - r * 1.25 + up, at[2] - s * x + c * e]; }, (_, u, v) => [u * turns * TAU * r, v * thick * 6]);
}
/** A rope that hangs between two places, `slack` metres lower in its middle. */
export const line = (m: Pick<Make, "add">, name: string, stuff: Stuff, a: P3, b: P3, thick: number, slack = 0, n = slack ? 10 : 1): void => { const way = (t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t) - 4 * slack * t * (1 - t), mix(a[2], b[2], t)], long = Math.hypot(...sub(b, a)) + slack; m.add(name, stuff, 5, n, (u, v) => { const e = 0.01, T = norm(sub(way(Math.min(1, v + e)), way(Math.max(0, v - e)))), k: P3 = Math.abs(T[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], E = norm(cross(k, T)), F = cross(T, E), w = TAU * u, p = way(v), x = Math.cos(w) * thick, y = Math.sin(w) * thick; return [p[0] + E[0] * x + F[0] * y, p[1] + E[1] * x + F[1] * y, p[2] + E[2] * x + F[2] * y]; }, (_, u, v) => [v * long, u * thick * 6.3]); };
/** A block with its sheave, as every rope on a ship runs through one: its middle, how large, which way its cheeks look. */
export function block(m: Make, name: string, at: P3, r: number, turn: number): void {
  const c = Math.cos(turn), s = Math.sin(turn), P = (x: number, y: number, z: number): P3 => [at[0] + c * x + s * z, at[1] + y, at[2] - s * x + c * z];
  for (const e of [1, -1]) m.add(`${name} cheek ${e}`, TEAK, 14, 4, (u, v) => { const a = TAU * u * e, q = Math.sin(v * Math.PI / 2 * 0.999), w = Math.cos(v * Math.PI / 2); return P(Math.cos(a) * r * 0.74 * (1 - v * v * 0.999), Math.sin(a) * r * 1.12 * (1 - v * v * 0.999), e * (r * 0.16 + r * 0.30 * q * (0.3 + 0.7 * (1 - w)) + r * 0.12)); });
  m.add(name + " rim", TEAK, 14, 2, (u, v) => { const a = TAU * u; return P(Math.cos(a) * r * 0.74, Math.sin(a) * r * 1.12, mix(-r * 0.28, r * 0.28, v)); }); m.add(name + " strop", TAR_ROPE, 16, 5, (u, v) => { const a = TAU * u, b = TAU * v, q = 0.10 * r; return P(Math.cos(a) * (r * 0.78 + q * Math.cos(b)), Math.sin(a) * (r * 1.16 + q * Math.cos(b)) + (Math.sin(a) > 0.9 ? r * 0.12 : 0), q * Math.sin(b)); });
}
/** A lantern as ships carry it: a foot, a cap with a chimney, four bars, a ring; the flame stands free in it. Adds its light. */
export function lantern(m: Make, lamps: { at: P3; size: number; light: P3 }[], at: P3, bright: number, hangs = 0): void {
  const k = lamps.length, warm = bright * (0.92 + 0.16 * ((k * 0.618) % 1)); lamps.push({ at, size: 0.05, light: [warm, 0.62 * warm, 0.30 * warm] }); const [x, y, z] = at;
  m.turned("lamp foot " + k, OLD_BRASS, x, y - 0.150, z, [[0.004, 0], [0.074, 0.004], [0.078, 0.030], [0.032, 0.048], [0.026, 0.085], [0.004, 0.088]], { round: 10, fine: 1 }); m.turned("lamp cap " + k, OLD_BRASS, x, y + 0.125, z, [[0.084, 0], [0.072, 0.034], [0.034, 0.062], [0.040, 0.094], [0.004, 0.116]], { round: 10, fine: 1 }); m.turned("lamp cap in " + k, OLD_BRASS, x, y + 0.125, z, [[0.004, 0.05], [0.082, 0.001]], { round: 10, fine: 1, inner: true });
  // (Two hoops of flat iron, up on one side, through the cap, and down on the other.)
  for (const e of [0, 1]) { const c = Math.cos(0.4 + e * Math.PI / 2), s = Math.sin(0.4 + e * Math.PI / 2), W: [number, number][] = [[0.071, -0.125], [0.071, 0.130], [-0.071, 0.130], [-0.071, -0.125]]; m.add(`lamp hoop ${k} ${e}`, OLD_BRASS, 1, 3, (u, v) => { const i = Math.min(2, Math.floor(clamp(v, 0, 0.9999) * 3)), f = v * 3 - i, q = mix(W[i][0], W[i + 1][0], f), h = mix(W[i][1], W[i + 1][1], f), w = (u - 0.5) * 0.011; return [x + s * q + c * w, y + h, z + c * q - s * w]; }); }
  if (hangs > 0) for (const e of [0, 1]) m.add("chain " + k + e, BLACK_IRON, 1, Math.max(1, Math.round(hangs / 2)), (u, v) => { const w = (u - 0.5) * 0.014; return [x + (e ? 0 : w), y + 0.23 + (hangs - 0.23) * v, z + (e ? w : 0)]; });
}
/** A ball of glass, as they carry nets: blown, so not quite round, with a drop at its foot where it was closed. */
export const ball = (m: Pick<Make, "add">, name: string, tint: P3, x: number, y: number, z: number, r: number): void => m.add(name, FLOAT(tint), 12, 6, (u, v) => { const a = TAU * u, b = Math.PI * (v * 0.996 + 0.002 - 0.5), q = Math.cos(b) * r * (1 + 0.02 * Math.sin(a * 2 + x * 9)); return [x + Math.sin(a) * q, y + Math.sin(b) * r * 0.97 - (v < 0.06 ? r * 0.05 : 0), z + Math.cos(a) * q]; });
export const SEAGREEN: P3 = [0.085, 0.185, 0.155], SEAGLASS: P3 = [0.080, 0.150, 0.195], AMBER: P3 = [0.200, 0.130, 0.050];
/** Whatever has been turned out of one piece of timber has its grain along its axis, not round it. Once at the end, for all of a room. */
export function grained(surfaces: Surface[]): void {
  surfaces.forEach((s, k) => {
    if (s.lay || s.stuff.skin !== WORN) return; let round = -1, tall = false;
    s.lay = (r, u) => { if (round < 0) { let y0 = 1e9, y1 = -1e9; for (const a of [0, 0.25, 0.5, 0.75]) for (const v of [0, 0.5, 1]) { const y = s.at(a, v)[1]; y0 = Math.min(y0, y); y1 = Math.max(y1, y); } const p = s.at(0.05, 0.5), q = s.at(0.55, 0.5); round = Math.PI * Math.hypot(p[0] - q[0], p[1] - q[1], p[2] - q[2]); tall = y1 - y0 > 0.05; } return tall ? [r[1] + k * 0.77, u * round + k * 0.31] : [r[0] + k * 0.77, r[2]]; };
  });
}
/** Bedding that lies in the shade of a bunk: soft and four-cornered as `soft`, but of few pieces. */
export const pad = (m: Pick<Make, "add">, name: string, stuff: Stuff, x: number, y: number, z: number, hx: number, h: number, hz: number, turn = 0): void => { const c = Math.cos(turn), s = Math.sin(turn), pow = (q: number, e: number): number => Math.sign(q) * Math.abs(q) ** e; m.add(name, stuff, 16, 5, (u, v) => { const a = TAU * (u + 1 / 32), w = mix(-0.35, 1, v) * Math.PI / 2, k = Math.cos(w * 0.999) ** 0.42, px = pow(Math.sin(a), 0.38) * hx * k, pz = pow(Math.cos(a), 0.38) * hz * k; return [x + c * px + s * pz, y + h * (0.42 + 0.58 * pow(Math.sin(w), 0.7)) + (v > 0.7 ? 0.012 * Math.sin(px * 9 + pz * 5) : 0), z - s * px + c * pz]; }, (p) => [c * (p[0] - x) - s * (p[2] - z), s * (p[0] - x) + c * (p[2] - z) + p[1] * 0.7]); };

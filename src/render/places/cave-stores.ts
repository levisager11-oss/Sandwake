// What somebody once kept in a cave and never came back for: jars of burnt clay, a rack lashed together from poles, a carpet
// rolled up against the damp, a crate.
import type { CavePlace, Store } from "../../world/caves";
import { rand2 } from "../../world/noise";
import type { Frame } from "../craft/frame";
import { stone } from "./cave";
import { CLAY, FLOOR, WOOL } from "./cave-stone.glsl";
import { carry, SAND, WHOLE, WITHIN, WOOD, type Mould, type Point } from "./mould";
import { at, board, coil, crate, line, within } from "./things";

export type Outline = readonly (readonly [number, number])[];
/** From the foot over the belly to the rim, and a little way down inside: how far out, how high (m). */
const TALL: Outline = [[0.02, 0], [0.085, 0.004], [0.115, 0.05], [0.165, 0.16], [0.188, 0.28], [0.180, 0.39], [0.135, 0.48], [0.088, 0.525], [0.074, 0.56], [0.080, 0.60], [0.100, 0.625], [0.104, 0.638], [0.090, 0.640], [0.066, 0.60], [0.072, 0.51], [0.02, 0.44]];
const ROUND: Outline = [[0.02, 0], [0.10, 0.004], [0.150, 0.04], [0.212, 0.13], [0.226, 0.21], [0.205, 0.30], [0.150, 0.355], [0.122, 0.372], [0.126, 0.392], [0.142, 0.405], [0.140, 0.414], [0.114, 0.400], [0.15, 0.32], [0.02, 0.26]];
export const SMALL: Outline = [[0.01, 0], [0.052, 0.003], [0.070, 0.03], [0.098, 0.085], [0.100, 0.13], [0.074, 0.175], [0.042, 0.205], [0.052, 0.25], [0.049, 0.256], [0.034, 0.22], [0.01, 0.17]];
export const BOWL: Outline = [[0.01, 0], [0.045, 0.002], [0.085, 0.025], [0.118, 0.065], [0.124, 0.080], [0.114, 0.080], [0.080, 0.034], [0.01, 0.016]];

/** A jar on its foot at `f`. `gone`: so much of it is broken away, more on one side. */
export function jar(m: Mould, f: Frame, outline: Outline, dice: number, gone = 0): void {
  const high = Math.max(...outline.map((o) => o[1])), rim = outline.findIndex((o) => o[1] === high), big = Math.max(...outline.map((o) => o[0]));
  m.age = 0.55 + 0.4 * dice;
  m.net(big > 0.13 ? 15 : 10, outline.length - 1, CLAY, (u, v, p) => {
    // (Thrown by hand: never quite round.)
    const i = Math.round(v * (outline.length - 1)), r = outline[i][0] * (1 + 0.012 * Math.sin(u * 12.57 + dice * 9)), y = outline[i][1], a = u * Math.PI * 2, inside = i > rim;
    p.x = Math.cos(a) * r; p.y = y; p.z = Math.sin(a) * r; p.u = u * big * 6.283; p.v = inside ? 0.1 : y / high; p.shade = inside ? Math.max(0.1, 0.85 - 4 * (high - y)) : 0.72 + 0.28 * Math.min(1, y / 0.12);
    p.left = gone ? high * (1 - gone) * (1.25 + 0.6 * Math.cos(a - 1)) + 0.05 * Math.sin(a * 5 + dice * 20) + 0.03 * Math.sin(a * 11) - (inside ? 2 * high - y : y) : WHOLE; // (what is broken off takes its inside along)
    carry(p, f);
  });
}
/** A piece of a jar that lies about. */
function shard(m: Mould, f: Frame, w: number, dice: number): void {
  m.age = 0.8;
  m.net(5, 5, CLAY, (u, v, p) => {
    const a = (u - 0.5) * w / 0.2, q = (v - 0.5) * w * 0.9;
    p.x = Math.sin(a) * 0.2; p.y = Math.cos(a) * 0.2 - 0.185 - q * q * 0.9; p.z = q; p.u = u * w; p.v = 0.5 + q; p.left = 0.012 + Math.min(u, 1 - u, v, 1 - v) * w - 0.03 * (0.5 + 0.5 * Math.sin(u * 9 + v * 7 + dice * 30)); carry(p, f);
  });
}
/** A pole with its bark long gone, from one place to another. */
function pole(m: Mould, a: readonly number[], b: readonly number[], r: number, dice: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz), w = [dx / l, dy / l, dz / l], s = Math.abs(w[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0];
  const u0 = [w[1] * s[2] - w[2] * s[1], w[2] * s[0] - w[0] * s[2], w[0] * s[1] - w[1] * s[0]], n = Math.hypot(u0[0], u0[1], u0[2]), U = u0.map((v) => v / n), V = [w[1] * U[2] - w[2] * U[1], w[2] * U[0] - w[0] * U[2], w[0] * U[1] - w[1] * U[0]];
  m.net(6, 5, WOOD, (u, v, p) => {
    const e = v === 0 || v === 1 ? 0.55 : 1, t = v * l, q = -u * 6.283, k = r * e * (1 + 0.14 * Math.sin(v * 9 + dice * 20) * Math.sin(q + dice * 7)), bend = 0.012 * Math.sin(v * 3.1 + dice * 5) * l, c = Math.cos(q) * k + bend, d = Math.sin(q) * k;
    p.x = a[0] + w[0] * t + U[0] * c + V[0] * d; p.y = a[1] + w[1] * t + U[1] * c + V[1] * d; p.z = a[2] + w[2] * t + U[2] * c + V[2] * d; p.u = t + dice * 7; p.v = u * r * 6.283 + dice * 3;
  });
}
const place = (f: Frame, x: number, y: number, z: number): number[] => { const p: Point = { x, y, z, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: 0, sway: 0, shade: 1, worn: 0 }; carry(p, f); return [p.x, p.y, p.z]; };

/** Four posts, two shelves of boards, and what still stands on them. The wall is at -z. */
function* rack(m: Mould, f: Frame, dice: number): Generator<void> {
  const W = 0.62, D = 0.19, tilt = 0.05;
  m.age = 0.8;
  for (const x of [-W, W]) for (const z of [-D, D]) { pole(m, place(f, x + (z > 0 ? 0.03 : 0), -0.18, z), place(f, x * 0.97, (z > 0 ? 1.16 : 1.42) - (x > 0 ? 0.05 : 0), z * 0.9 - 0.02), 0.026, dice + x + z); yield; }
  for (const [n, y] of [[0, 0.36], [1, 0.86]] as const) {
    m.age = 0.8;
    for (const z of [-D, D]) pole(m, place(f, -W - 0.09, y - 0.035, z), place(f, W + 0.09, y - 0.035 - (n ? tilt : 0), z), 0.020, dice + y + z);
    yield;
    for (let k = 0; k < (n ? 2 : 3); k++) { m.age = 0.85; board(m, within(f, at(0.02 * (k - 1), y + 0.002 - (n ? tilt / 2 : 0), (k - 1) * 0.135, 0.01 * (k - 1), 0, n ? tilt / (2 * W) : 0)), 2 * W + 0.12, 0.018, 0.125, dice + k * 0.31 + n); }
    yield;
    // Lashed at every corner.
    for (const x of [-W, W]) for (const z of [-D, D]) { const pts: number[][] = []; for (let k = 0; k <= 9; k++) { const a = k / 9 * 6.283 * 1.5; pts.push(place(f, x + Math.cos(a) * 0.040, y - 0.05 + 0.030 * k / 9 + 0.018 * Math.sin(a), z + Math.sin(a) * 0.040)); } line(m, pts, 0.008, "canvas", 3); yield; }
  }
  jar(m, within(f, at(-0.40, 0.375, 0.0, dice * 6)), ROUND, dice * 0.7); jar(m, within(f, at(0.02, 0.375, 0.01, 2 + dice)), SMALL, dice * 0.3); jar(m, within(f, at(0.24, 0.375, -0.05, 1)), SMALL, 0.9 - dice * 0.5);
  yield;
  m.age = 0.8; coil(m, within(f, at(0.44, 0.372, 0.02, 0.4)), 0.10, 0.013, 2, "canvas", 0.2);
  yield;
  // (Three bowls, one in the other.)
  jar(m, within(f, at(-0.36, 0.875, -0.06, 3)), SMALL, 0.6); for (let k = 0; k < 3; k++) jar(m, within(f, at(-0.02, 0.862 + 0.022 * k, -0.05, k)), BOWL, 0.2 + 0.3 * k);
  yield;
}
/** A carpet, rolled up and tied, with one end that has come loose. Lies along x, the wall at -z. */
function* carpet(m: Mould, f: Frame, dice: number): Generator<void> {
  const long = 1.35, r = 0.125, thick = 0.016, turns = 4.3;
  const wound = (t: number): [number, number] => { const a = t * turns * 6.283, q = r - thick * 0.9 * turns * (1 - t); return [Math.sin(a) * q, Math.cos(a) * q]; };
  m.age = 0.7;
  // Its outermost turn, and what lies loose before it on the sand.
  m.net(10, 34, WOOL, (u, v, p) => {
    const x = (u - 0.5) * long;
    if (v < 0.55) { const [z, y] = wound(1 - (0.55 - v) / 0.55 / turns * 1.35); p.x = x; p.y = y + r; p.z = -z; }
    else { const s = (v - 0.55) / 0.45, [z, y] = wound(1); p.x = x + 0.05 * s * s; p.z = -z + s * 0.52; p.y = (y + r) * Math.max(0, 1 - s * 4.5) ** 2 + 0.014 + 0.014 * s * (1 + Math.sin(s * 11 + u * 3)); }
    p.u = x * 0.62; p.v = v * 1.25 + dice; p.shade = 0.88; p.left = v > 0.97 ? 0.03 * Math.sin(u * 160) : 1.4; carry(p, f);
    if (v > 0.6) p.y = Math.max(p.y, m.ground(p.x, p.z) + 0.022 + 0.012 * Math.sin(v * 30 + u * 5));
  });
  yield;
  // Both ends, where one sees how it is wound.
  for (const e of [-1, 1]) { m.net(56, 1, WOOL, (u, v, p) => { const [z, y] = wound(u), q = 1 - (v - 0.5) * thick * 1.5 / Math.max(0.03, Math.hypot(z, y)); p.x = e * (long / 2 - 0.004 + 0.008 * Math.sin(u * 60)); p.y = y * q + r; p.z = -z * q; p.u = 0.37 + 0.1 * v; p.v = u * 3; p.shade = 0.55 + 0.4 * u; carry(p, f); }); yield; }
  for (const x of [-0.38, 0.33]) { const pts: number[][] = []; for (let k = 0; k <= 12; k++) { const a = k / 12 * 6.283; pts.push(place(f, x + 0.012 * Math.sin(a * 2), r + Math.cos(a) * (r + 0.006), Math.sin(a) * (r + 0.006))); } pts.push(place(f, x + 0.05, 2 * r - 0.02, 0.09), place(f, x + 0.07, 0.10, 0.155)); line(m, pts, 0.008, "canvas", 4); yield; }
}

/** The shade under a thing that stands on the sand: a patch of the same sand, a wide and b deep, so dark (0 to 1) in its middle. */
function contact(m: Mould, x: number, z: number, turn: number, a: number, b: number, dark: number): void {
  const N = 12, c = Math.cos(turn), s = Math.sin(turn), ids: number[][] = [];
  for (const [r, open] of [[0, 1 - dark], [0.55, 1 - dark * 0.8], [1, 1]] as const) {
    const ring: number[] = [];
    for (let k = 0; k < N; k++) { const u = Math.cos(k / N * 6.283) * r * a, v = Math.sin(k / N * 6.283) * r * b, px = x + c * u - s * v, pz = z + s * u + c * v; m.age = open / 2; ring.push(m.put({ x: px, y: m.ground(px, pz) + 0.012, z: pz, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 }, SAND, [px, pz, WHOLE, FLOOR])); }
    ids.push(ring);
  }
  for (let q = 0; q < 2; q++) for (let k = 0; k < N; k++) { const n = (k + 1) % N; m.tri(ids[q][k], ids[q + 1][n], ids[q + 1][k]); m.tri(ids[q][k], ids[q][n], ids[q + 1][n]); }
}
const UNDER: Readonly<Record<Store["kind"], readonly [number, number, number]>> = { rack: [0.95, 0.5, 0.45], tall: [0.26, 0.26, 0.75], round: [0.32, 0.32, 0.75], small: [0.16, 0.16, 0.7], broken: [0.36, 0.30, 0.6], carpet: [0.85, 0.34, 0.65], crate: [0.52, 0.42, 0.75] };

/** In small steps. */
export function* stores(m: Mould, p: CavePlace): Generator<void> {
  m.fine = true; m.sheet = WITHIN;
  const on = (s: Store, x: number, up: number, z: number, turn = 0, tip = 0, side = 0): Frame => { const c = Math.cos(s.turn), q = Math.sin(s.turn), wx = s.x + c * x - q * z, wz = s.z + q * x + c * z; return at(wx, m.ground(wx, wz) + up, wz, s.turn + turn, tip, side); };
  for (const s of p.cave.stores) {
    const { kind, dice } = s, [a, b, dark] = UNDER[kind];
    contact(m, s.x, s.z, s.turn, a, b, dark);
    if (kind === "rack") yield* rack(m, on(s, 0, 0, 0), dice);
    else if (kind === "carpet") yield* carpet(m, on(s, 0, -0.015, 0, 0.06), dice);
    else if (kind === "crate") { m.age = 0.75; yield* crate(m, on(s, 0, 0.15, 0, 0.25 * (dice - 0.5), 0.03, 0.05), dice, dice > 0.4, dice > 0.4 ? 0 : 2); }
    else if (kind === "broken") {
      // It fell long ago; the sand has half covered what is left of it.
      jar(m, on(s, 0, 0.13, 0.05, dice * 6, 1.25, 0.2), TALL, dice, 0.42);
      for (let k = 0; k < 6; k++) { const a = rand2(k, 1, 971) * 6.283, r = 0.26 + 0.34 * rand2(k, 2, 971); shard(m, on(s, Math.cos(a) * r, 0.004, 0.12 + Math.abs(Math.sin(a)) * r, a, 0.3 * (rand2(k, 3, 971) - 0.5), 0.4 * (rand2(k, 4, 971) - 0.3)), 0.10 + 0.09 * rand2(k, 5, 971), rand2(k, 6, 971)); }
    } else jar(m, on(s, 0, kind === "tall" ? -0.05 : -0.03, 0, dice * 6, 0.06 * (dice - 0.5), 0.09 * (dice - 0.6)), kind === "tall" ? TALL : kind === "round" ? ROUND : SMALL, dice);
    yield;
  }
  // Small stones that have come down from the roof, most of them along the walls.
  const seed = Math.floor(p.seed * 9973);
  for (const [x, z, far] of p.cave.form.rooms) for (let k = 0; k < far * 4; k++) {
    const a = rand2(k, 21, seed) * 6.283, r = far * (0.55 + 0.42 * rand2(k, 22, seed)), px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r, size = 0.035 + 0.13 * rand2(k, 23, seed) ** 3;
    if (p.cave.form.rock(px, 0.5, pz) < 0.05 || p.cave.stores.some((s) => Math.hypot(s.x - px, s.z - pz) < 0.6)) continue;
    stone(m, px, m.ground(px, pz) + size * 0.18, pz, size, size * (0.5 + 0.3 * rand2(k, 24, seed)), size * (0.7 + 0.4 * rand2(k, 25, seed)), rand2(k, 26, seed) * 6.28, k + 40, true);
    if (k % 3 === 2) yield;
  }
}

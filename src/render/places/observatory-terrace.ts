// Round the tower: the steps up from the ledge, flags and a low wall, the dial for two moons, the floor and the hearth of the house that is no
// longer on them, and blocks of lava along the edge over the crater.
import { deg, DIAL, HEARTH, paved, PAVED, PLOT, round, STEPS, stepsAt, stumpAt, TAU, TERRACE } from "../../world/observatory-form";
import { BLOCKS, wallAt } from "../../world/observatory-things";
import { LOOKOUT } from "../../world/lands";
import { noise, rand2 } from "../../world/noise";
import { BRASS, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { BLOCKWORK, HARD } from "./mould";
import { CLAY } from "./cave-stone.glsl";
import { cross, unit } from "./slip";

const { cos, hypot, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0];
/** Stone in one piece, without joints: see old-work.glsl.ts. */
const WHOLE_STONE = 1;

/** Four sides and a top of a block of stone: its corners below and above, one after the other. */
function block(y: WorkSlip, low: readonly Spot[], high: readonly Spot[], shade: number, u: number, top = true): void {
  const n = low.length, mid = high.reduce((s, p): Spot => [s[0] + p[0] / n, s[1] + p[1] / n, s[2] + p[2] / n], [0, 0, 0] as Spot);
  for (let k = 0; k < n; k++) { const a = low[k], b = low[(k + 1) % n], c = high[(k + 1) % n], d = high[k], f: Spot = unit([(a[0] + b[0]) / 2 - mid[0], 0, (a[2] + b[2]) / 2 - mid[2]]), l = hypot(b[0] - a[0], b[2] - a[2]), put = (p: Spot, q: number): number => y.put(CLAY, ...p, f, u + q, p[1], 9, shade * (p[1] < mid[1] - 0.01 ? 0.72 : 0.95), 0), i = put(a, 0), j = put(b, l), g = put(c, l), h = put(d, 0); y.m.face(i, j, g); y.m.face(i, g, h); }
  if (!top) return;
  const ids = high.map((p) => y.put(CLAY, ...p, UP, u + p[0], p[2], 9, shade)); for (let k = 1; k < n - 1; k++) y.m.face(ids[0], ids[k], ids[k + 1]);
}
/** A flag: its edges have been rounded by feet, so its sides share their corners. */
function flag(y: WorkSlip, low: readonly Spot[], high: readonly Spot[], shade: number, u: number): void {
  const n = low.length, mx = high.reduce((s, p) => s + p[0] / n, 0), mz = high.reduce((s, p) => s + p[2] / n, 0), put = (p: Spot, f: Spot, s: number): number => y.put(CLAY, ...p, f, u + p[0], p[2] + p[1], 9, s, 0), way = (p: Spot): Spot => unit([p[0] - mx, 0.5, p[2] - mz]);
  const top = high.map((p) => put(p, UP, shade)), rim = high.map((p) => put(p, way(p), shade)), foot = low.map((p) => put(p, way(p), shade * 0.6)); for (let k = 1; k < n - 1; k++) y.m.face(top[0], top[k], top[k + 1]); for (let k = 0; k < n; k++) { const q = (k + 1) % n; y.m.face(rim[k], rim[q], foot[k]); y.m.face(foot[k], rim[q], foot[q]); }
}
/** A lump of lava as it broke. */
function lump(y: WorkSlip, x: number, z: number, big: number, seed: number, foot?: number): void {
  const { m, detail } = y, sides = detail === 2 ? big > 0.6 ? 11 : 8 : 6, rows = detail === 2 ? big > 0.6 ? 6 : 4 : 3, low = foot ?? m.ground(x, z), wide = 0.8 + 0.5 * rand2(seed, 1, 850), turn = rand2(seed, 2, 850) * TAU;
  m.sheet = BLOCKWORK; m.age = WHOLE_STONE;
  const at = (i: number, j: number): Spot => { const a = (i % sides) / sides * TAU, t = j / rows * PI * 0.62, q = big * 0.66 * (1 + 0.42 * noise(cos(a) * 1.3 + seed * 3, sin(a) * 1.3 + t * 1.7, 851) + 0.14 * noise(cos(a) * 3.1 + seed, sin(a) * 3.1 + t * 3, 852)), r = sin(max(0.02, t)) * q, px = cos(a) * r * wide, pz = sin(a) * r / wide; return [x + cos(turn) * px - sin(turn) * pz, low - 0.18 * big + cos(t) * q * 0.95 + 0.05 * big, z + sin(turn) * px + cos(turn) * pz]; };
  y.patch(CLAY, sides, rows, (i, j) => { const p = at(i, j), a = at(i + 1, j), b = at((i + sides - 1) % sides, j), c = at(i, min(rows, j + 1)), d = at(i, max(0, j - 1)), n = cross([a[0] - b[0], a[1] - b[1], a[2] - b[2]], [c[0] - d[0], c[1] - d[1], c[2] - d[2]]), out = n[0] * (p[0] - x) + n[1] * (p[1] - low) + n[2] * (p[2] - z) >= 0 ? 1 : -1; return { p, n: j ? unit([n[0] * out, n[1] * out, n[2] * out]) : UP, u: i * 0.3 + seed, v: j * 0.3, shade: 0.62 + 0.38 * (1 - j / rows) }; });
}

export function* steps(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, { x, half, z0, z1, y0, y1 } = STEPS, many = fine ? STEPS.many : 8, d = (z1 - z0) / many, rise = (y1 - y0) / many;
  m.sheet = BLOCKWORK; m.age = WHOLE_STONE;
  // (From afar a slope is enough. It lies a little lower, since it also throws the shadows.)
  if (!fine) y.patch(CLAY, 1, many, (i, j) => ({ p: [x + (i * 2 - 1) * half, y0 - 0.12 + (y1 - y0) * j / many, z0 + (z1 - z0) * j / many], n: unit([0, z1 - z0, y0 - y1]), u: i * 2 * half, v: j, shade: 0.7 }));
  if (fine) for (let k = 0; k < many; k++) {
    const z = z0 + k * d, h = y0 + (k + 1) * rise - 0.03 - 0.02 * rand2(k, 1, 853), s = 0.72 + 0.28 * rand2(k, 2, 853), tip = 0.012 * (rand2(k, 3, 853) - 0.5), cut = half * (rand2(k, 4, 853) - 0.5) * 1.1, parts = [[x - half, x + cut - 0.006, s], [x + cut + 0.006, x + half, 1.7 - s]] as const;
    for (const [a, b, shade] of parts) { y.patch(CLAY, 1, 1, (i, j) => ({ p: [i ? b : a, h + tip * (i ? 1 : -1), z + j * (d + 0.03)], n: UP, u: k + i, v: j * d, shade: min(1, shade) * (j ? 0.7 : 1) })); y.patch(CLAY, 1, 1, (i, j) => ({ p: [i ? b : a, h + tip * (i ? 1 : -1) - (1 - j) * (rise + 0.04), z + 0.004], n: [0, 0, -1], u: k + i, v: j * rise, shade: min(1, shade) * (j ? 0.9 : 0.5) })); }
    if (k % 6 === 5) yield;
  }
  // The low walls beside them, down to the slope.
  for (const e of [-1, 1]) {
    const n = fine ? 9 : 3, in_ = x + e * half, out_ = in_ + e * 0.42, top = (z: number): number => stepsAt(z) + 0.42, at = (i: number): number => z0 - 0.25 + (z1 + 0.3 - z0) * i / n;
    m.age = 0.7; y.patch(CLAY, n, 3, (i, j) => { const z = at(i), low = min(m.ground(out_, z), stepsAt(z)) - 0.7, h = low + (top(z) - low) * j / 3; return { p: [out_, h, z], n: [e, 0.05, 0], u: z, v: h, shade: 0.55 + 0.45 * j / 3 }; });
    y.patch(CLAY, n, 1, (i, j) => { const z = at(i); return { p: [in_, top(z) - (1 - j) * 0.7, z], n: [-e, 0, 0], u: z, v: j * 0.4, shade: j ? 0.95 : 0.6 }; });
    y.patch(CLAY, 1, 2, (i, j) => { const z = at(0), low = m.ground(out_, z) - 0.5; return { p: [i ? out_ : in_, low + (top(z) - low) * j / 2, z], n: [0, 0, -1], u: i * 0.42, v: j * 0.6, shade: 0.6 + 0.2 * j }; });
    m.age = WHOLE_STONE; for (let i = 0; i < n; i++) { const a = at(i) + 0.012, b = at(i + 1) - 0.012, lift = fine ? 0.02 * rand2(i, 5 + e, 853) : 0, c = (s: number, h: number, z: number): Spot => [s < 0 ? in_ - e * 0.05 : out_ + e * 0.05, top(z) + h + lift, z]; block(y, [c(-1, 0, a), c(1, 0, a), c(1, 0, b), c(-1, 0, b)], [c(-1, 0.12, a), c(1, 0.12, a), c(1, 0.12, b), c(-1, 0.12, b)], 0.75 + 0.25 * rand2(i, 7 + e, 853), i); }
    yield;
    // At the foot of each a pillar with a ball of stone; one of the balls has rolled away.
    if (!detail) continue;
    const px = x + e * (half + 0.24), pz = z0 - 0.62, foot = m.ground(px, pz) - 0.3, c = (r: number, h: number): Spot[] => [[-r, h, -r], [r, h, -r], [r, h, r], [-r, h, r]].map(([a, b, q]): Spot => [px + a, b, pz + q]);
    m.age = 0.8; block(y, c(0.36, foot), c(0.33, y0 + 1.22), 0.9, e * 3 + 9); m.age = WHOLE_STONE; block(y, c(0.42, y0 + 1.22), c(0.42, y0 + 1.36), 0.95, e + 5); block(y, c(0.30, y0 + 1.36), c(0.22, y0 + 1.46), 0.9, e + 6);
    const ball: Spot = e < 0 ? [px, y0 + 1.70, pz] : [px + 1.6, m.ground(px + 1.6, pz - 1.1) + 0.20, pz - 1.1]; y.ball(CLAY, ball, 0.27, fine ? 12 : 6); yield;
  }
}

/** Flags, no two alike, some of them gone; and the wall round them. */
export function* flagstones(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2; if (!detail) return;
  const wide = fine ? 1.30 : 3.4, knot = (i: number, j: number): [number, number] => [i * wide + (j & 1) * wide * 0.5 + (rand2(i, j, 854) - 0.5) * wide * 0.42, j * wide * 0.86 + (rand2(i, j, 855) - 0.5) * wide * 0.36];
  /** (None of them reaches through the wall.) */
  const kept = (p: [number, number]): [number, number] => { const dx = p[0] - TERRACE.x, dz = p[1] - TERRACE.z, r = hypot(dx, dz), most = TERRACE.r - 0.20; return r < most || p[1] < -15 && Math.abs(p[0] - STEPS.x) < STEPS.half + 0.5 ? p : [TERRACE.x + dx * most / r, TERRACE.z + dz * most / r]; };
  m.sheet = BLOCKWORK; m.age = WHOLE_STONE; let work = 0;
  for (let j = Math.floor(-21 / wide); j <= 2; j++) for (let i = Math.floor(-10 / wide); i <= Math.ceil(19 / wide); i++) {
    const c = [knot(i, j), knot(i + 1, j), knot(i + 1, j + 1), knot(i, j + 1)].map(kept), mx = (c[0][0] + c[1][0] + c[2][0] + c[3][0]) / 4, mz = (c[0][1] + c[1][1] + c[2][1] + c[3][1]) / 4, d = (n: number): number => rand2(i * 3 + n, j, 856);
    if (!paved(mx, mz) || hypot(mx - DIAL.x, mz - DIAL.z) < 1.0 || c.some(([x, z]) => hypot(x, z) < 6.95) || fine && d(1) < 0.07) continue;
    const h = PAVED + 0.02 * (d(2) - 0.5), tx = 0.03 * (d(3) - 0.5), tz = 0.03 * (d(4) - 0.5), in_ = (p: readonly [number, number], s: number, y_: number): Spot => { const x = mx + (p[0] - mx) * s, z = mz + (p[1] - mz) * s; return [x, y_ + (x - mx) * tx + (z - mz) * tz, z]; };
    if (fine) flag(y, c.map((p) => in_(p, 0.98, h - 0.12)), c.map((p) => in_(p, 0.955, h)), 0.62 + 0.38 * d(5), i * 1.7 + j); else { const ids = c.map((p) => { const q = in_(p, 0.98, h); return y.put(CLAY, ...q, UP, q[0], q[2], 9, 0.7 + 0.3 * d(5)); }); m.face(ids[0], ids[1], ids[2]); m.face(ids[0], ids[2], ids[3]); }
    if (++work % 6 === 0) yield;
  }
  yield;
  for (const [n, [a0, a1]] of [TERRACE.right, TERRACE.left].entries()) {
    const many = Math.round((a1 - a0) * TERRACE.r / (fine ? 1.05 : 3)), w = TERRACE.thick / 2;
    m.age = 0.75; for (const e of [-1, 1]) y.patch(CLAY, many, 1, (i, j) => { const a = a0 + (a1 - a0) * i / many, h = j ? TERRACE.high - 0.13 : -0.35; return { p: wallAt(a, e * w, h), n: [sin(a) * e, 0.04, -cos(a) * e], u: a * TERRACE.r, v: h, shade: j ? 0.95 : 0.6 }; });
    y.patch(CLAY, many, 1, (i, j) => { const a = a0 + (a1 - a0) * i / many; return { p: wallAt(a, (j * 2 - 1) * w, TERRACE.high - 0.13), n: UP, u: a * TERRACE.r, v: j * 0.36 + 0.02 }; });
    // Its coping: long stones; a few lie beside it, and some are nowhere.
    m.age = WHOLE_STONE; for (let i = 0; i < many; i++) { const d = (k: number): number => rand2(i + n * 40, k, 857), a = a0 + (a1 - a0) * (i + 0.012) / many, b = a0 + (a1 - a0) * (i + 0.988) / many, gone = fine && d(1) < 0.13, off = gone ? 0.85 + 0.5 * d(2) : 0, top = gone ? 0.10 : TERRACE.high, lift = 0.018 * d(3); if (gone && d(4) < 0.4) continue; block(y, [wallAt(a, -w - 0.05 - off, top - 0.14), wallAt(a, w + 0.05 - off, top - 0.14), wallAt(b, w + 0.05 - off * 0.8, top - 0.14), wallAt(b, -w - 0.05 - off * 0.8, top - 0.14)], [wallAt(a, -w - 0.05 - off, top + lift), wallAt(a, w + 0.05 - off, top + lift), wallAt(b, w + 0.05 - off * 0.8, top + lift * 0.4), wallAt(b, -w - 0.05 - off * 0.8, top + lift * 0.4)], 0.7 + 0.3 * d(5), i); if (i % 5 === 4) yield; }
    for (const a of [a0, a1]) y.patch(CLAY, 1, 1, (i, j) => ({ p: wallAt(a, (i * 2 - 1) * w, j ? TERRACE.high - 0.13 : -0.3), n: [cos(a) * (a === a0 ? -1 : 1), 0, sin(a) * (a === a0 ? -1 : 1)], u: i * 0.4, v: j * 0.7, shade: 0.85 }));
    yield;
  }
}

/** A dial for two moons: two rings of bronze stand as their ways in the sky do, so the shadow of the ball between them runs along the one or the other all night, and tells the hour. */
export function* dial(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2; if (!detail) return;
  const { x, z, r, high } = DIAL; m.sheet = BLOCKWORK; m.age = WHOLE_STONE;
  y.turned(CLAY, [x, 0, z], [x, 1, z], fine ? [[-0.2, r + 0.42], [0.17, r + 0.42], [0.19, r + 0.40], [0.19, r + 0.02], [0.24, r - 0.08], [high - 0.12, r - 0.14], [high - 0.08, r + 0.02], [high, r + 0.02], [high + 0.01, r - 0.02], [high + 0.01, 0.02]] : [[-0.2, r + 0.4], [0.18, r + 0.4], [0.19, r - 0.1], [high, r], [high, 0.02]], fine ? 26 : 12); yield;
  const c: Spot = [x, high + 0.94, z], cs = cos(LOOKOUT.turn), sn = sin(LOOKOUT.turn);
  /** The plane in which a moon goes round (see moons in light.ts): how far that leans, and how it is turned. */
  const plane = (lean: number, turn: number): Spot => { const wx = -cos(lean) * sin(turn), wz = cos(lean) * cos(turn); return [cs * wx + sn * wz, sin(lean), cs * wz - sn * wx]; };
  m.sheet = 0; let from = m.points; const lowest: Spot[] = [];
  for (const [lean, turn, off, big, wide] of [[deg(62), deg(188), deg(10), 0.98, 0.105], [deg(48), deg(146), 0, 0.76, 0.075]] as const) {
    const n = plane(lean, turn), e = unit(cross(n, UP)), f = cross(e, n), q = big * cos(off), o: Spot = [c[0] - n[0] * sin(off) * big, c[1] - n[1] * sin(off) * big, c[2] - n[2] * sin(off) * big]; m.age = 0.42;
    y.hoop(HARD, o, e, f, q, 0.022, wide, fine ? 44 : 14); const down = f[1] < 0 ? 1 : -1;
    for (const w of [-0.75, 0.75]) lowest.push([o[0] + (e[0] * sin(w) + f[0] * down * cos(w)) * q, o[1] + (e[1] * sin(w) + f[1] * down * cos(w)) * q, o[2] + (e[2] * sin(w) + f[2] * down * cos(w)) * q]);
    if (fine) { y.metal(from, BRASS); from = m.points; m.age = 0.7; for (let k = 0; k < 24; k++) { const w = k / 24 * TAU, t = 0.006, l = k % 6 ? 0.25 : 0.45, s = (a: number, b: number): Spot => { const d: Spot = [e[0] * cos(a) + f[0] * sin(a), e[1] * cos(a) + f[1] * sin(a), e[2] * cos(a) + f[2] * sin(a)]; return [o[0] + d[0] * (q - 0.0125) + n[0] * b, o[1] + d[1] * (q - 0.0125) + n[1] * b, o[2] + d[2] * (q - 0.0125) + n[2] * b]; }; y.quad(HARD, s(w - t, -wide * l), s(w + t, -wide * l), s(w + t, wide * l), s(w - t, wide * l), [-(e[0] * cos(w) + f[0] * sin(w)), -(e[1] * cos(w) + f[1] * sin(w)), -(e[2] * cos(w) + f[2] * sin(w))], 0, 0); } y.metal(from, STEEL); from = m.points; m.age = 0.42; }
    yield;
  }
  y.round(HARD, [[x, high, z], [x, c[1], z]], () => 0.013, fine ? 6 : 3); y.ball(HARD, c, 0.05, fine ? 9 : 5, 0.8);
  for (const p of lowest) y.round(HARD, [[x + (p[0] - x) * 0.7, high, z + (p[2] - z) * 0.7], [x + (p[0] - x) * 1.02, high + (p[1] - high) * 0.5, z + (p[2] - z) * 1.02], p], () => 0.016, fine ? 6 : 3);
  y.metal(from, BRASS); yield;
  if (!fine) return;
  // Lines cut into the stone below, laid out with bronze.
  from = m.points; m.age = 0.55; for (let k = 0; k < 24; k++) { const w = k / 24 * TAU, r0 = k % 6 ? 0.92 : 0.5, t = k % 6 ? 0.006 : 0.011, p = (q: number, s: number): Spot => [x + cos(w) * q - sin(w) * s, high + 0.014, z + sin(w) * q + cos(w) * s]; y.quad(HARD, p(r0, -t), p(r0, t), p(1.06, t), p(1.06, -t), UP, 0, 0); } y.metal(from, BRASS); yield;
}

/** Where the house stood: its floor, the lowest stones of its walls, and the hearth, whose chimney did not go along. */
export function* plot(y: WorkSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2; if (!detail) return;
  const { x0, x1, z0, z1 } = PLOT, nx = fine ? 6 : 2, nz = fine ? 6 : 2; m.sheet = BLOCKWORK; m.age = WHOLE_STONE;
  // (Up to where the house begins now.)
  for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) { const d = (n: number): number => rand2(i, j * 5 + n, 858), a = x0 + (x1 - x0) * i / nx + 0.01, b = x0 + (x1 - x0) * (i + 1) / nx - 0.01, c = z0 + (z1 - z0) * j / nz + 0.01, e = min(z0 + (z1 - z0) * (j + 1) / nz, 8.55 - ((a + b) / 2 - 12.2) * 0.105) - 0.01, h = 0.12 + 0.014 * (d(1) - 0.5); if (e - c < 0.1) continue; const at = (h_: number): Spot[] => [[a, h_, c], [b, h_, c], [b, h_, e], [a, h_, e]]; block(y, at(h - (j === nz - 1 || !i || i === nx - 1 ? 1.5 : 0.3)), at(h), 0.62 + 0.38 * d(3), i + j * 7); }
  yield;
  for (const side of [0, 1, 2] as const) {
    const long = side ? z1 - z0 : x1 - x0, many = fine ? Math.round(long / 0.36) : 6, at = (u: number, off: number, h: number): Spot => side === 0 ? [x0 + u, h, z0 + off] : side === 1 ? [x1 - off, h, z0 + u] : [x0 + off, h, z0 + u];
    for (let k = 0; k < many; k++) { const u0 = long * k / many, u1 = long * (k + 1) / many, h = stumpAt(side, (u0 + u1) / 2); if (!h || side && u0 < 0.45) continue; m.age = 0.85; const s = 0.7 + 0.3 * rand2(k, side, 859), c = (h_: number, lean = 0): Spot[] => [at(u0, 0.02, h_ + lean), at(u1, 0.02, h_ - lean), at(u1, 0.48, h_ - lean), at(u0, 0.48, h_ + lean)]; block(y, c(-1.4), c(h, 0.05 * (rand2(k, side + 4, 859) - 0.5)), s, u0 + side * 9); if (k % 6 === 5) yield; }
    yield;
  }
  const { x, z, a, b, high } = HEARTH, ring = (p: number, q: number, h: number, off = 0): Spot[] => [[x - p, h, z - q + off], [x + p, h, z - q + off], [x + p, h, z + q + off], [x - p, h, z + q + off]];
  // The hearth: open towards where the room was, black inside; over it the stack, a little askew.
  m.age = 0.8; block(y, ring(a, 0.16, -0.2, -b + 0.16), ring(a, 0.16, 1.15, -b + 0.16), 0.9, 1); block(y, ring(a, 0.16, -0.2, b - 0.16), ring(a, 0.16, 1.15, b - 0.16), 0.9, 4); block(y, [[x + a - 0.2, -0.2, z - b], [x + a, -0.2, z - b], [x + a, -0.2, z + b], [x + a - 0.2, -0.2, z + b]], [[x + a - 0.2, 1.15, z - b], [x + a, 1.15, z - b], [x + a, 1.15, z + b], [x + a - 0.2, 1.15, z + b]], 0.16, 7);
  m.age = WHOLE_STONE; block(y, ring(a + 0.08, b + 0.08, 1.15), ring(a + 0.08, b + 0.08, 1.36), 0.95, 2); block(y, ring(a - 0.05, b - 0.35, 0.10), ring(a - 0.05, b - 0.35, 0.24), 0.3, 3); yield;
  m.age = 0.75; const top = high, w0 = 0.62, w1 = 0.44, n = fine ? 5 : 1, lean = (h: number): number => 0.10 * (h / high) ** 2; let below = ring(w0, w0 * 1.15, 1.36); for (let k = 1; k <= n; k++) { const h = 1.36 + (top - 1.36) * k / n, w = w0 + (w1 - w0) * min(1, k / n * 1.8), now = ring(w, w * 1.15, h).map(([p, q, s]): Spot => [p - lean(q), q, s + lean(q)]); block(y, below, now, 0.95, 5, k === n); below = now; } m.age = WHOLE_STONE; block(y, ring(w1 + 0.09, w1 * 1.15 + 0.09, top).map(([p, q, s]): Spot => [p - 0.1, q, s + 0.1]), ring(w1 + 0.09, w1 * 1.15 + 0.09, top + 0.13).map(([p, q, s]): Spot => [p - 0.1, q, s + 0.1]), 1, 6); yield;
  // Where it slid, two of its beams stayed behind.
  if (fine) { m.sheet = 0; m.age = 0.75; y.board([x0 + 1.2, 0.17, z1 - 2.4], [x0 + 2.1, 0.13, z1 + 1.1], UP, 0.22, 0.18, 0.3); y.board([x1 - 2.6, 0.17, z1 - 1.5], [x1 - 1.2, 0.05, z1 + 0.9], UP, 0.2, 0.16, 0.7); } yield;
}

export function* blocks(y: WorkSlip): Generator<void> {
  const { detail } = y; if (!detail) return;
  for (const [n, [x, z, big]] of BLOCKS.entries()) { if (detail < 2 && big < 0.7) continue; lump(y, x, z, big, n); yield; }
  if (detail < 2) return;
  // Smaller ones, where they broke off: under the crack, along the foot of the wall, down the slope behind the house.
  for (let k = 0; k < 30; k++) { const d = (n: number): number => rand2(k, n, 860), a = k < 14 ? deg(186) + (d(1) - 0.5) * 0.9 : d(1) * TAU, r = k < 14 ? 7.1 + 2.6 * d(2) ** 2 : 7.0 + 0.5 * d(2), [x, , z] = k < 22 ? round(a, r) : [9.5 + 6 * d(1), 0, 17.2 + 3.5 * d(2)]; if (k >= 14 && k < 22 && z < 1) continue; lump(y, x, z, 0.12 + 0.24 * d(3) ** 2 + (k >= 22 ? 0.2 : 0), 20 + k); if (k % 3 === 2) yield; }
  yield;
}

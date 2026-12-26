// What carpenters make for a village on stilts: floors of boards on beams, posts with crossed braces, railings, steps
// and ladders. Everything here has a direction of its own, so it is built in a frame that is turned and out of plumb.
import { floorAt, inX, inZ, outX, outZ, UNDER, type Pad, type Post, type Village } from "../../world/stilts";
import { BOARD, clamp, CRUST, type Kit, mix, RAW_BOARD, TAU, WOOD } from "./kit";
import type { P3 } from "./pieces";

/** The space of something that is turned (as boxes are, see kit.ts), and leans by lx and lz for a metre up. */
export class Frame {
  readonly c: number; readonly s: number;
  constructor(readonly x: number, readonly y: number, readonly z: number, readonly turn: number, readonly lx = 0, readonly lz = 0) { this.c = Math.cos(turn); this.s = Math.sin(turn); }
  at(a: number, u: number, b: number): [number, number, number] { return [this.x + this.c * a + this.s * b + this.lx * u, this.y + u, this.z - this.s * a + this.c * b + this.lz * u]; }
  way(a: number, u: number, b: number): [number, number, number] { return [this.c * a + this.s * b, u, -this.s * a + this.c * b]; }
}

/** Boards between four places, against the clock as seen from their front: from a to b one goes across them, from a to d along them.
 * `from`: where on the boards a lies (along, across). */
export function boards(k: Kit, a: P3, b: P3, c: P3, d: P3, from: readonly [number, number] = [0, 0], nu = 1, nv = 1, open = 0.9): void {
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), first = k.points;
  const ux = b[0] - a[0] + c[0] - d[0], uy = b[1] - a[1] + c[1] - d[1], uz = b[2] - a[2] + c[2] - d[2], vx = d[0] - a[0] + c[0] - b[0], vy = d[1] - a[1] + c[1] - b[1], vz = d[2] - a[2] + c[2] - b[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, at = (n: 0 | 1 | 2): number => mix(mix(a[n], b[n], u), mix(d[n], c[n], u), v);
    k.point(at(0), at(1), at(2), nx, ny, nz, from[0] + v * long, from[1] + u * wide, 0, 0, open);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = first + j * (nu + 1) + i; k.quad(o, o + 1, o + nu + 2, o + nu + 1); }
}

/** Boards are so wide, and three of them are laid as one piece (m). */
const PLANK = 0.283, PIECE = PLANK * 3;
export interface FloorLook { dye?: number; /** How dark it is over it. */ open?: number; beams?: boolean }
/** A floor: boards of uneven length, side by side, and the beams they lie on. */
export function floor(k: Kit, p: Pad, o: FloorLook = {}): void {
  const f = new Frame(p.x, p.y, p.z, p.turn), hl = p.cross ? p.hx : p.hz, hw = p.cross ? p.hz : p.hx, n = Math.max(1, Math.round(hw * 2 / PIECE)), wide = hw * 2 / n, dye = o.dye ?? RAW_BOARD, open = o.open ?? 1;
  /** Along the boards, across them, up. */
  const at = (l: number, w: number, u: number): P3 => { const a = p.cross ? l : w, b = p.cross ? w : l; return f.at(a, u + p.sx * a + p.sz * b, b); };
  const flip = p.cross ? 1 : -1; // (so that every side looks outwards)
  const quad = (a: P3, b: P3, c: P3, d: P3, from: readonly [number, number], nv: number, light: number): void => { if (flip < 0) boards(k, a, b, c, d, from, 1, nv, light); else boards(k, b, a, d, c, [from[0], from[1]], 1, nv, light); };
  for (let i = 0; i < n; i++) {
    const w0 = -hw + i * wide + 0.008, w1 = w0 + wide - 0.016, up = (k.shake() - 0.5) * 0.035; let l0 = -hl - 0.05 - 0.24 * k.shake(), l1 = hl + 0.05 + 0.24 * k.shake();
    if (k.shake() < p.gone) { if (k.shake() < 0.3) continue; if (k.shake() < 0.5) l0 = mix(l0, l1, 0.15 + 0.7 * k.shake()); else l1 = mix(l0, l1, 0.15 + 0.7 * k.shake()); }
    k.use(BOARD, dye);
    const nv = Math.max(1, Math.round((l1 - l0) / 3.3)), t = 0.075;
    quad(at(l1, w0, up), at(l1, w1, up), at(l0, w1, up), at(l0, w0, up), [l1, w0], nv, open);
    quad(at(l0, w0, up - t), at(l0, w1, up - t), at(l1, w1, up - t), at(l1, w0, up - t), [l0, w0], 1, 0.45);
    quad(at(l1, w0, up - t), at(l1, w1, up - t), at(l1, w1, up), at(l1, w0, up), [l1, w0], 1, 0.85);
    quad(at(l0, w1, up - t), at(l0, w0, up - t), at(l0, w0, up), at(l0, w1, up), [l0, w0], 1, 0.85);
    if (i === 0) quad(at(l0, w0, up - t), at(l1, w0, up - t), at(l1, w0, up), at(l0, w0, up), [0, 0], 1, 0.85);
    if (i === n - 1) quad(at(l1, w1, up - t), at(l0, w1, up - t), at(l0, w1, up), at(l1, w1, up), [0, 0], 1, 0.85);
  }
  if (o.beams === false) return;
  const m = Math.max(1, Math.round(hl * 2 / 2.9));
  for (let i = 0; i <= m; i++) { const l = (i / m - 0.5) * 2 * (hl - 0.45), long = hw + 0.18 + 0.25 * k.shake(), a = at(l, -long, -0.2), b = at(l, long, -0.2); k.use(WOOD, 0); beam(k, a, b, 0.09, 0.125); }
  for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, at(-hl - 0.3 * k.shake(), e * (hw - 0.55), -0.44), at(hl + 0.3 * k.shake(), e * (hw - 0.55), -0.44), 0.11, 0.13); }
}
/** A squared beam from one place to another: half its width and half its height. */
export function beam(k: Kit, a: P3, b: P3, wide: number, high: number): void {
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], run = Math.hypot(dx, dz);
  k.box((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2, wide, high, Math.hypot(run, dy) / 2, Math.atan2(dx, dz), -Math.atan2(dy, run), 0, true);
}

/** The posts of all floors, the crossed braces between them, and the crust that climbs from the water. */
export function* legs(k: Kit, v: Village): Generator<void> {
  for (const p of v.pads) {
    const list = v.posts.slice(p.first, p.last);
    for (const [i, q] of list.entries()) { post(k, q, v.grown); if (i % 10 === 9) yield; }
    // (A floor that has nothing but posts still has them.)
    if (list.length < 4) continue;
    const at = (q: Post, y: number): P3 => { const t = clamp((y - q.y) / (q.top - q.y), 0, 1); return [mix(q.x, q.hx, t), y, mix(q.z, q.hz, t)]; };
    const nz = countOf(p, list), nx = list.length / nz, rim: [Post, Post][] = [];
    for (let i = 0; i + 1 < nx; i++) rim.push([list[i], list[i + 1]], [list[(nz - 1) * nx + i], list[(nz - 1) * nx + i + 1]]);
    for (let j = 0; j + 1 < nz; j++) rim.push([list[j * nx], list[(j + 1) * nx]], [list[j * nx + nx - 1], list[(j + 1) * nx + nx - 1]]);
    for (const [i, [a, b]] of rim.entries()) {
      if (i % 5 === 4) yield;
      const low = Math.max(a.y, b.y, UNDER) + (Math.max(a.y, b.y) < UNDER + 1 ? 3.6 : 1), high = Math.min(a.top, b.top) - 0.5, tiers = Math.max(1, Math.round((high - low) / 7.4)), across = Math.hypot(b.hx - a.hx, b.hz - a.hz);
      if (high - low < 2.5 || across > 9) continue;
      const strict = v.strict;
      for (let t = 0; t <= tiers; t++) {
        if (v.left && k.shake() < 0.35) continue;
        const y = mix(low, high, t / tiers) + (strict ? 0 : (k.shake() - 0.5) * 0.7), tilt = strict ? 0 : (k.shake() - 0.5) * 0.5;
        if (t > 0 || strict) { k.use(WOOD, 0); k.pole([over(at(a, y), at(b, y + tilt), -0.35), over(at(b, y + tilt), at(a, y), -0.35)], 0.085, 4); }
        if (t < tiers && (strict ? i % 2 === 0 : k.shake() < 0.62)) { const up = mix(low, high, (t + 1) / tiers); for (const e of strict || k.shake() < 0.45 ? [0, 1] : [k.shake() < 0.5 ? 0 : 1]) { k.use(WOOD, 0); k.pole(e ? [at(a, y + 0.2), at(b, up - 0.2)] : [at(b, y + 0.2), at(a, up - 0.2)], 0.062, 3); } }
      }
    }
    yield;
  }
}
/** A little past a place, on the way from another one to it. */
const over = (to: P3, from: P3, by: number): P3 => { const l = Math.hypot(to[0] - from[0], to[1] - from[1], to[2] - from[2]) || 1, q = -by / l; return [to[0] + (to[0] - from[0]) * q, to[1] + (to[1] - from[1]) * q, to[2] + (to[2] - from[2]) * q]; };
/** How many rows its posts stand in (see `pad` in stilts.ts: row after row along its own x). */
function countOf(p: Pad, list: readonly Post[]): number {
  let n = 1; const z = (q: Post): number => inZ(p, q.hx, q.hz);
  for (let i = 1; i < list.length; i++) if (z(list[i]) > z(list[i - 1]) + 0.5) n++;
  return Math.max(1, n);
}
/** One post: a trunk that nobody has straightened, and the salt round its foot. */
export function post(k: Kit, q: Post, grown: number, sides = q.r > 0.24 ? 5 : 4): void {
  k.use(WOOD, 0);
  const bend = q.r * 1.1, bx = (k.shake() - 0.5) * bend * 2, bz = (k.shake() - 0.5) * bend * 2, at = (t: number, b: number): P3 => [mix(q.x, q.hx, t) + bx * b, mix(q.y, q.top, t), mix(q.z, q.hz, t) + bz * b];
  k.pole([at(0, 0), at(0.55, 1), at(1, 0)], [q.r * 1.08, q.r * 0.95, q.r * 0.8], sides);
  if (q.y < UNDER + 1) crust(k, q.x, q.z, q.r, grown);
}
/** The collar of salt round something that stands in the water. */
export function crust(k: Kit, x: number, z: number, r: number, grown: number): void {
  const wide = 0.16 + 0.045 * grown + 0.16 * k.shake(), turn = k.shake() * 6, old = grown > 5, rows = old ? 3 : 2;
  k.use(CRUST, 0); const first = k.points;
  k.sheet(old || r > 0.3 ? 8 : 5, rows, (u, v, p) => {
    // (A low, lumpy skirt: farther up the crust is no more than a coat, and the shader puts that on.)
    const i = Math.round(v * rows), a = -u * TAU + turn, lump = 0.9 + 0.75 * k.uneven(Math.cos(a) * 2 + x * 3, Math.sin(a) * 2 + z * 3 + i, 0.9, 71);
    const [w, h] = (old ? [[2.6, 0], [1.5, 0.30], [0.75, 0.85], [0, 1.7]] : [[2.7, 0], [1.35, 0.55], [0, 1.4]])[i], out = r * 0.9 + wide * w * lump, y = UNDER + (i ? h * wide * lump + 0.05 : h);
    p.x = x + Math.cos(a) * out; p.z = z + Math.sin(a) * out; p.y = y; p.a = a * r; p.b = y; p.open = 0.95;
  }, true);
  // (It lies in the light much as the ground does: otherwise one would see its corners.)
  for (let i = first; i < k.points; i++) { const o = i * 4, F = k.faces, l = 127 / Math.hypot(F[o], F[o + 1] + 190, F[o + 2]); F[o] *= l; F[o + 1] = (F[o + 1] + 190) * l; F[o + 2] *= l; }
}

/** The railing round a floor, but not where a way arrives. */
export function railing(k: Kit, p: Pad, o: { ropes?: boolean; high?: number; /** Along these edges only: from where to where, in its own space. */ edges?: readonly (readonly [number, number, number, number])[] } = {}): void {
  const high = o.high ?? 1.02, edges: readonly (readonly [number, number, number, number])[] = o.edges ?? [[-p.hx, p.hz, p.hx, p.hz], [p.hx, p.hz, p.hx, -p.hz], [p.hx, -p.hz, -p.hx, -p.hz], [-p.hx, -p.hz, -p.hx, p.hz]];
  for (const [a0, b0, a1, b1] of edges) {
    const long = Math.hypot(a1 - a0, b1 - b0), n = Math.max(1, Math.round(long / 2.3)), inset = 0.13;
    let run: P3[] = [];
    const flush = (): void => {
      if (run.length > 1) { k.use(WOOD, 0); if (o.ropes) k.rope(run, 0.03, 0.03); else k.pole([run[0], ...run.slice(1, -1).filter((_, i) => i % 2), run[run.length - 1]], 0.048, 3); const tiny = k.tiny; k.tiny = true; k.rope(run.map(([x, y, z]) => [x, y - high * 0.46, z] as const), 0.02, 0.02); k.tiny = tiny; }
      run = [];
    };
    for (let i = 0; i <= n; i++) {
      const t = i / n, a = clamp(mix(a0, a1, t), -p.hx + inset, p.hx - inset), b = clamp(mix(b0, b1, t), -p.hz + inset, p.hz - inset), x = outX(p, a, b), z = outZ(p, a, b), y = floorAt(p, x, z);
      if (p.gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.wide / 2 + 0.55) || k.shake() < p.gone * 1.3) { flush(); continue; }
      const top = high + (k.shake() - 0.5) * 0.10, lx = (k.shake() - 0.5) * 0.09, lz = (k.shake() - 0.5) * 0.09;
      k.use(WOOD, 0); k.pole([[x, y - 0.35, z], [x + lx, y + top + 0.10, z + lz]], 0.055, 3);
      run.push([x + lx, y + top, z + lz]);
    }
    flush();
  }
}

/** Boards laid from one place to another, level or nearly so, with something to hold on to at both sides. */
export function gangway(k: Kit, a: P3, b: P3, wide: number, gone = 0): void {
  const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), p: Pad = { x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, y: (a[1] + b[1]) / 2 + 0.03, hx: wide / 2, hz: run / 2 + 0.25, turn: Math.atan2(dx, dz), sx: 0, sz: (b[1] - a[1]) / Math.max(run, 0.1), cross: true, gone, rail: true, gates: [], first: 0, last: 0 };
  floor(k, p, { beams: false });
  for (const e of [-1, 1]) { const side = (t: number, u: number): P3 => { const l = mix(-p.hz, p.hz, t), x = outX(p, e * (p.hx - 0.1), l), z = outZ(p, e * (p.hx - 0.1), l); return [x, floorAt(p, x, z) + u, z]; }; k.use(WOOD, 0); beam(k, side(0, -0.18), side(1, -0.18), 0.06, 0.1); if (run > 1.6) handrail(k, side(0.04, 0), side(0.96, 0)); }
}
/** Two or more uprights and a rail over them, beside a way. */
function handrail(k: Kit, a: P3, b: P3): void {
  const n = Math.max(1, Math.round(Math.hypot(b[0] - a[0], b[2] - a[2]) / 2.4)), up = (t: number, u: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t) + u, mix(a[2], b[2], t)];
  for (let i = 0; i <= n; i++) { k.use(WOOD, 0); k.pole([up(i / n, -0.25), up(i / n, 1.05)], 0.05, 3); }
  k.use(WOOD, 0); k.pole([up(0, 1.0), up(0.5, 1.0 - 0.03), up(1, 1.0)], 0.045, 3);
}
/** Steps between two floors: treads on two beams, open below. */
export function steps(k: Kit, a: P3, b: P3, wide: number, gone = 0): void {
  if (a[1] > b[1]) [a, b] = [b, a];
  const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 0.01, ux = dx / run, uz = dz / run, n = Math.max(2, Math.round(dy / (k.fine > 0 ? 0.24 : 0.36))), sx = -uz * wide / 2, sz = ux * wide / 2, deep = Math.max(0.24, run / n + 0.05);
  for (let i = 0; i < n; i++) {
    if (k.shake() < gone) continue;
    const t = (i + 0.5) / n, x = a[0] + dx * t, z = a[2] + dz * t, y = a[1] + dy * (i + 1) / n - 0.02, w = 1 + 0.10 * (k.shake() - 0.5), d = deep / 2, p = (e: number, f: number, u: number): P3 => [x + sx * e * w + ux * f * d, y + u, z + sz * e * w + uz * f * d];
    k.use(BOARD, RAW_BOARD);
    boards(k, p(1, -1, 0), p(1, 1, 0), p(-1, 1, 0), p(-1, -1, 0), [0, i * 0.3], 1, 1, 0.95); boards(k, p(-1, -1, 0), p(-1, -1, -0.07), p(1, -1, -0.07), p(1, -1, 0), [0, i * 0.3], 1, 1, 0.8);
  }
  for (const e of [-1, 1]) { const q = (P: P3, u: number): P3 => [P[0] + sx * e * 1.04, P[1] + u, P[2] + sz * e * 1.04]; k.use(WOOD, 0); beam(k, q(a, -0.12), q(b, -0.12), 0.05, 0.14); if (dy > 1.2) handrail(k, q(a, 0.1), q(b, 0.1)); }
}
/** A ladder that leans from a lower floor to a higher one. */
export function rungs(k: Kit, a: P3, b: P3, wide = 0.55, gone = 0): void {
  if (a[1] > b[1]) [a, b] = [b, a];
  const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), ux = run > 0.05 ? -dz / run : 1, uz = run > 0.05 ? dx / run : 0, long = Math.hypot(run, b[1] - a[1]), n = Math.floor(long / 0.46), at = (t: number, e: number): P3 => [mix(a[0], b[0], t) + ux * e * wide / 2, mix(a[1], b[1], t), mix(a[2], b[2], t) + uz * e * wide / 2];
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([at(-0.01, e), at(1 + 0.8 / long, e * 0.94)], 0.052, 4); }
  const tiny = k.tiny; k.tiny = true;
  for (let i = 1; i < n; i++) { if (k.shake() < gone) continue; const t = i / n, [x, y, z] = at(t, -1.1), [p, , r] = at(t, 1.1); k.use(WOOD, 0); k.pole([[x, y, z], [p, y + 0.04 * (k.shake() - 0.5), r]], 0.028, 3); }
  k.tiny = tiny;
}
/** What is left of a way that has fallen: its ropes and a few boards hang down from both ends. */
export function fallen(k: Kit, a: P3, b: P3, wide: number): void {
  const long = Math.hypot(b[0] - a[0], b[2] - a[2]) || 1;
  for (const [p, q] of [[a, b], [b, a]] as const) {
    const ux = (q[0] - p[0]) / long, uz = (q[2] - p[2]) / long, l = Math.min(4 + 5 * k.shake(), p[1] - UNDER - 1);
    for (const e of [-1, 1]) {
      const path = Array.from({ length: 6 }, (_, i) => { const t = i / 5; return [p[0] + ux * (0.3 + 0.5 * Math.sin(t * 1.6)) - uz * e * wide / 2, p[1] - 0.1 - l * t, p[2] + uz * (0.3 + 0.5 * Math.sin(t * 1.6)) + ux * e * wide / 2] as const; });
      k.use(WOOD, 0); k.rope(path, 0.045, 0.3);
      if (e > 0) for (let i = 1; i < 5; i++) if (k.shake() < 0.7) { const [x, y, z] = path[i]; k.use(WOOD, 0); k.box(x + uz * wide * 0.4 * k.shake(), y, z - ux * wide * 0.4 * k.shake(), wide * 0.5, 0.04, 0.17, Math.atan2(ux, uz), 1.2, (k.shake() - 0.5) * 1.2, true); }
    }
    for (const e of [-1, 1]) { k.use(WOOD, 0); const x = p[0] - uz * e * wide * 0.55, z = p[2] + ux * e * wide * 0.55; k.pole([[x, p[1] - 0.4, z], [x + (k.shake() - 0.5) * 0.5, p[1] + 1.3, z + (k.shake() - 0.5) * 0.5]], [0.10, 0.07], 5); }
  }
}
/** The last touch, for every point there is: how much of the light under the open sky is left below the floors (dim right under one, less
 * so farther down); and nothing may reach below the salt, or it would show in the mirror. */
export function* dim(k: Kit, v: Village): Generator<void> {
  const { places: P, faces: F } = k, table = v.far;
  for (let n = 0; n < k.points; n++) {
    if ((n & 255) === 255) yield;
    if (P[n * 3 + 1] < UNDER) P[n * 3 + 1] = UNDER;
    const x = P[n * 3], y = P[n * 3 + 1], z = P[n * 3 + 2];
    let left = 1;
    for (const p of v.pads) {
      const down = p.y - 0.05 - y; if (down < 0 || down > 22) continue;
      const a = Math.abs(inX(p, x, z)) - p.hx, b = Math.abs(inZ(p, x, z)) - p.hz, out = Math.max(a, b); if (out > 3) continue;
      left = Math.min(left, 1 - (1 - clamp((out + 1.5) / 4.5, 0, 1)) * 0.78 / (1 + down * 0.085));
    }
    if (y < -0.02) { const out = Math.hypot(x, z - table) - 32; if (out < 4) left = Math.min(left, 1 - (1 - clamp((out + 9) / 13, 0, 1)) * 0.85 / (1 + (-y) * 0.035)); }
    if (left < 1) { const o = n * 4 + 3, small = F[o] < 0; F[o] = small ? -1 - (-F[o] - 1) * left : F[o] * left; }
  }
}

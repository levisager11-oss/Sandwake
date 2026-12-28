// Puts the stair in the sand together (see world/stair.ts): its stones one by one, each worn round in its own way, and the slab with the
// six places. What one sees when one looks down into it is drawn elsewhere (stair-down.ts); here there is only the dark.
import { FRAME, HOLLOW, onSlab, PLACES, railAt, SLAB, worn, type StairPlace, type Stone } from "../../world/stair";
import { heading, out } from "../../world/couriers";
import { noise, rand2 } from "../../world/noise";
import { CLAY } from "./cave-stone.glsl";
import { LAVA, seaUniforms } from "./drowned.glsl";
import { BLOCKWORK, SAND, WHOLE, WITHIN, type Mould, type Parts, type Point } from "./mould";
import { workUniforms } from "./old-work.glsl";
import type { Caster } from "./past";
import type { Vector3 } from "three";

const { abs, cos, max, min, sin, sign } = Math;
type Spot = readonly [number, number, number];
/** The stone of the ring: as pale as that of the shaft below (inside/sea/stair.ts), greyer than the sand. In rows so high (m). */
export const PALE = [[0.225, 0.204, 0.176], [0.470, 0.434, 0.376]] as const, COURSE = 0.36;
/** From so far it is seen (m). */
export const SEEN = 2400;
/** Upright ovals close to which hardly any sky is seen (see `Caster`): the frame, and what stands or lies in the ring. */
export const closeTo = (q: StairPlace): Caster["close"] => [{ x: (FRAME.left + FRAME.right) / 2, z: (FRAME.front + FRAME.rear) / 2, turn: 0, a: (FRAME.right - FRAME.left) / 2, b: (FRAME.front - FRAME.rear) / 2 }, ...q.stair.stones.filter((s) => s.of === "standing" || s.of === "ring" || s.of === "lying").map((s) => ({ x: s.x, z: s.z, turn: s.turn, a: s.a, b: s.of === "lying" ? s.h : s.b }))].map(({ x, z, turn, a, b }) => { const w = out(q, x, z); return { x: w.x - q.x, z: w.z - q.z, way: heading(q, turn), long: b, wide: a }; });
let toned = false;
/** Every picture, after the others have set theirs: whether the stones of all places are of this kind now. */
export function tone(yes: boolean): void {
  const wet = (seaUniforms.uSea.value as { w: number }).w > 0; if (yes === toned) return; toned = yes; if (!yes && wet) return;
  const [a, b] = yes ? PALE : LAVA; (seaUniforms.uStoneA.value as Vector3).fromArray(a); (seaUniforms.uStoneB.value as Vector3).fromArray(b); (workUniforms.uRow.value as number[]).splice(0, 2, yes ? COURSE : 0.40, yes ? 0.08 : 0);
}

const p: Point = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 };
const put = (m: Mould, at: Spot, n: Spot, u: number, v: number, shade = 1, what = CLAY): number => { p.x = at[0]; p.y = at[1]; p.z = at[2]; p.nx = n[0]; p.ny = n[1]; p.nz = n[2]; p.u = u; p.v = v; p.shade = shade; return m.put(p, what); };
/** Which faces a stone has: right, left, above, below, back, front; and along which of its axes each lies. */
const FACES = [[0, 1], [0, -1], [1, 1], [1, -1], [2, 1], [2, -1]] as const;

/** One stone, its edges worn round, more at one corner than at another. `base`: height of the middle of the ring over the mesh's zero. */
function stone(m: Mould, s: Stone, base: number, fine: boolean): void {
  const chip = Math.floor(s.dice * 4096), d = (k: number): number => rand2(k, chip, 784), upright = s.of === "standing", tall = upright || s.of === "lying", shade = s.of === "frame" || s.of === "rail" ? 0.92 : 1;
  // (Plainly it is a little smaller, or its edges would lie before those that are worn, and throw their shadow on them.)
  const less = fine ? 0 : (s.of === "standing" ? 0.6 : 0.9) * s.round, half = [s.a - less, s.h - less - (upright && !fine ? 0.07 : 0), s.b - less] as const, ct = cos(s.turn), st = sin(s.turn), cl = cos(s.lean), sl = sin(s.lean), cp = cos(s.tip), sp = sin(s.tip);
  /** Tipped to its back, then to its right, then turned. */
  const way = (x: number, y: number, z: number): [number, number, number] => { const y1 = cp * y - sp * z, z1 = sp * y + cp * z, x2 = cl * x + sl * y1, y2 = cl * y1 - sl * x; return [ct * x2 - st * z1, y2, st * x2 + ct * z1]; };
  /** What stood in the wind for so long has grown thin where the sand flies, a knee's height over the ground, and at its top a piece has broken off aslant. */
  const thin = (y: number): number => { const up = y + s.h - 1; if (!fine) return 0.88; return 1 - 0.17 * Math.exp(-(((up - 0.42) / 0.40) ** 2)) - 0.10 * max(0, up / (2 * s.h - 1)); }, cut = (x: number, z: number): number => (d(21) - 0.5) * 0.9 * x + (d(22) - 0.5) * 0.7 * z;
  const amp = fine ? 0.004 + (s.of === "frame" || s.of === "rail" ? 0.012 : tall ? 0.036 : 0.028) * min(1, 2.5 * min(s.a, s.b)) : 0, rows0 = tall ? (upright ? [1 - s.h - 0.12, 1 - s.h + 0.34, 1 - s.h + 0.80, 0.35 * s.h] : [-0.6 * s.h, -0.1 * s.h, 0.35 * s.h, 0.7 * s.h]).filter((y) => y > 0.12 - s.h && y < s.h - 0.2) : [];
  for (const [axis, e] of FACES) {
    // (What stands in the sand has no underside.)
    if (axis === 1 && e < 0 && (s.of !== "lying" || !fine) || !fine && s.of === "rubble") continue;
    const i = axis === 0 ? 2 : 0, j = axis === 1 ? 2 : 1, inner = j === 1 && fine ? rows0 : [], lines = fine ? 4 + inner.length : 2, cols = fine ? 4 : 2, rows: number[][] = [];
    for (let b = 0; b < lines; b++) {
      const row: number[] = [], within = fine && b > 1 && b < lines - 2;
      for (let a = 0; a < cols; a++) {
        const q = [0, 0, 0]; q[axis] = e; q[i] = a < cols / 2 ? -1 : 1; q[j] = b < (fine ? 2 : 1) ? -1 : 1;
        // Its own rounding for each corner; between two of them it goes over from one to the other.
        const at = (y: number): number => { const k = (q[0] > 0 ? 1 : 0) + (y > 0 ? 2 : 0) + (q[2] > 0 ? 4 : 0); return min(0.62 * min(...half), s.round * (0.7 + 2.6 * d(k) ** 3)); }, share = within ? (inner[b - 2] / s.h + 1) / 2 : 0, r = !fine ? 0 : within ? at(-1) * (1 - share) + at(1) * share : at(q[1]);
        const flat = [0, 0, 0], v = [0, 0, 0]; flat[axis] = e;
        if (fine && (a === 0 || a === 3)) flat[i] = q[i]; if (fine && (b === 0 || b === lines - 1)) flat[j] = q[j];
        // It is a little larger here and smaller there; but one edge of it as a whole, or its rounding would fold.
        const edge = [q[0] * half[0], within ? inner[b - 2] : q[1] * half[1], q[2] * half[2]], c = way(edge[0], edge[1], edge[2]), more = amp * worn(s.x + c[0], s.y + c[1], s.z + c[2], s.dice);
        const l = Math.hypot(...flat); for (let k = 0; k < 3; k++) { flat[k] /= l; v[k] = q[k] * (half[k] + more - r) + flat[k] * r; } if (within) v[1] = inner[b - 2];
        if (tall) { const k = upright ? thin(v[1]) : 1; v[0] *= k; v[2] *= k; if (q[1] > 0 && !within) v[1] += cut(v[0], v[2]); }
        const w = way(v[0], v[1], v[2]), n = way(flat[0], flat[1], flat[2]);
        row.push(put(m, [s.x + w[0], s.y + w[1] + base, s.z + w[2]], n, v[i] + s.dice * 41 + axis * 3, v[j] + s.dice * 17, shade * (axis === 1 || !fine ? 1 : 0.94)));
      }
      rows.push(row);
    }
    for (let g = 0; g + 1 < rows.length; g++) for (let h = 0; h + 1 < cols; h++) { m.face(rows[g][h], rows[g][h + 1], rows[g + 1][h]); m.face(rows[g + 1][h], rows[g][h + 1], rows[g + 1][h + 1]); }
  }
}

/** The masonry under the rails: both outer sides, and what one sees of the bays where the slab does not lie. */
function* cheeks(m: Mould, base: number, fine: boolean, open: boolean): Generator<void> {
  const { left, right, bay, hole, foot, back } = FRAME, low = -0.6, N = fine ? 5 : 1; m.age = 0.62;
  for (const [x, e] of [[left + 0.03, -1], [right - 0.03, 1], ...(open ? [] : [[bay[0], 1], [bay[1], -1]])]) {
    let last: number[] | null = null;
    for (let k = 0; k <= N; k++) { const z = foot + (back - foot) * k / N, y = railAt(z) - 0.2, row = [low, max(low, y)].map((h, q) => put(m, [x, h + base, z], [e, 0, 0], z + 7 + x, h + 3, q || !fine ? 0.95 : 0.8)); if (last) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); } last = row; }
  }
  yield;
  // In the empty bay lies sand, blown in over the wall and hollowed out by the next wind.
  if (fine && !open) {
    const rows: number[][] = [], M = 7, K = 5; m.sheet = 0; m.age = 0.5;
    for (let j = 0; j <= M; j++) { const row: number[] = []; for (let i = 0; i <= K; i++) { const u = i / K, t = j / M, z = foot + 0.02 + (back - foot - 0.02) * t, x = bay[0] - 0.03 + (bay[1] - bay[0] + 0.06) * u, sag = 4 * u * (1 - u), y = railAt(z) - 0.20 - 0.34 * sag * (0.35 + t) - 0.10 * t + 0.05 * noise(x * 1.7, z * 1.4, 785); const k = put(m, [x, y + base, z], [0.5 * (u - 0.5) * -1, 1, 0.5], x, z, 0.70 + 0.3 * sag, SAND); m.on[k * 4 + 3] = 3; row.push(k); } rows.push(row); if (j) for (let i = 0; i < K; i++) { m.face(rows[j - 1][i], rows[j - 1][i + 1], row[i]); m.face(row[i], rows[j - 1][i + 1], row[i + 1]); } }
    m.sheet = BLOCKWORK;
  } else if (!open) { const k = [[bay[0], foot], [bay[1], foot], [bay[0], back], [bay[1], back]].map(([x, z]) => put(m, [x, railAt(z) - 0.85 + base, z], [0, 1, 0.5], x, z, 0.9, SAND)); m.face(k[0], k[1], k[2]); m.face(k[2], k[1], k[3]); }
  // The way in, from far away: only dark. (From near by one looks into it, see stair-down.ts; this lies a little lower.)
  // (It looks down and is seen from above: no light falls on it.)
  if (open) { m.age = 1; const k = [[hole[0] - 0.05, foot], [hole[1] + 0.05, foot], [hole[0] - 0.05, back], [hole[1] + 0.05, back]].map(([x, z]) => put(m, [x, railAt(z) - 0.17 + base, z], [0, -1, -0.5], x, z, 0)); for (const o of k) { m.how[o * 4] |= 16 * WITHIN; m.on[o * 4 + 3] = 0.3; } m.tri(k[0], k[1], k[2]); m.tri(k[2], k[1], k[3]); }
  yield;
}

/** The slab in one piece: its face is a net with six holes in it, each the mouth of a place with a worn rim. */
function* slab(m: Mould, base: number, fine: boolean, open: boolean): Generator<void> {
  const { long, up, over } = SLAB, half = SLAB.half - (fine ? 0 : 0.035), thick = SLAB.thick - (fine ? 0 : 0.08), at = (u: number, t: number, n: number): Spot => { const [x, y, z] = onSlab(open, u, t, n); return [x, y + base, z]; }, N: Spot = [0, over, up], AWAY: Spot = [0, up, -over], TO: Spot = [0, -up, over]; m.age = 1;
  // (Plainly it is thinner by as much as the places are deep: its shadow would fill them.)
  if (!fine) {
    const c = [[-1, 0], [1, 0], [-1, 1], [1, 1]].map(([u, t]) => put(m, at(u * half, t * long, thick), N, u * half, t * long)); m.face(c[0], c[1], c[2]); m.face(c[2], c[1], c[3]);
    for (const [a, b, n] of [[[-half, 0], [half, 0], TO], [[-half, 0], [-half, long], [-1, 0, 0]], [[half, 0], [half, long], [1, 0, 0]], [[-half, long], [half, long], AWAY]] as const) { const k = [put(m, at(a[0], a[1], 0), n, 0, 0), put(m, at(b[0], b[1], 0), n, long, 0), put(m, at(a[0], a[1], thick), n, 0, thick), put(m, at(b[0], b[1], thick), n, long, thick)]; m.face(k[0], k[1], k[2]); m.face(k[2], k[1], k[3]); }
    yield; return;
  }
  // Where the lines of the net run: along every rim and every mouth, and evenly between.
  const between = (from: number, to: number, cuts: readonly number[], step: number): number[] => { const all = [from, ...cuts, to].sort((a, b) => a - b), out: number[] = []; for (let k = 0; k + 1 < all.length; k++) { const n = max(1, Math.round((all[k + 1] - all[k]) / step)); for (let q = 0; q < n; q++) out.push(all[k] + (all[k + 1] - all[k]) * q / n); } out.push(to); return out; };
  const { half: w, deep, rim, high } = HOLLOW, us = [...new Set(PLACES.map((q) => q.u))], ts = [...new Set(PLACES.map((q) => q.t))], cuts = (list: number[]): number[] => list.flatMap((c) => [c - w - rim, c - w - rim * 0.45, c - w, c + w, c + w + rim * 0.45, c + w + rim]), U = between(-half, half, cuts(us), 0.24), T = between(0, long, cuts(ts), 0.24);
  // The outline has been worn back here and there, most at one lower corner; its edge is as round as a hand is thick.
  const lost = (u: number, t: number): number => 0.055 * max(0, noise(u * 1.9 + 4, t * 1.7, 786)) + 0.075 * max(0, 1 - Math.hypot((u - half) / 0.50, t / 0.40)) + 0.06 * max(0, 1 - Math.hypot((u + half) / 0.30, (t - long) / 0.26));
  const face = (u: number, t: number): { p: Spot } => {
    let up_ = 0; const du = min(...us.map((c) => abs(u - c))) - w, dt = min(...ts.map((c) => abs(t - c))) - w, d = max(du, dt);
    // (Hands have been over the rims for longer than anybody remembers: they are highest in the middle of their width.)
    if (d > -1e-6 && d < rim) up_ = high * (d < rim * 0.2 ? 0.55 : d < rim * 0.7 ? 1 : 0) * (0.75 + 0.5 * noise(u * 9, t * 9, 787));
    const edge = min(half - abs(u), t, long - t), low = -0.018 * worn(u * 0.8, t * 0.8, 3, 0.3) * min(1, edge / 0.1) * (d < rim + 0.02 ? 0.2 : 1) - 0.030 * max(0, 1 - edge / 0.045) - lost(u, t) * 0.55 * max(0, 1 - edge / 0.3), k = lost(u, t) * max(0, 1 - edge / 0.12), iu = -sign(u) * k * (abs(u) > half - 0.12 ? 1 : 0), it = t < 0.12 ? k : t > long - 0.12 ? -k : 0;
    return { p: at(u + iu, t + it, thick + up_ + low) };
  };
  const net: Spot[][] = []; for (const t of T) { net.push(U.map((u) => face(u, t).p)); if (net.length % 6 === 0) yield; }
  const id: number[][] = T.map(() => []), hole = (u: number, t: number): boolean => PLACES.some((q) => abs(u - q.u) < w - 1e-6 && abs(t - q.t) < w - 1e-6);
  for (let j = 0; j < T.length; j++) {
    for (let i = 0; i < U.length; i++) {
      const a = net[j][max(0, i - 1)], b = net[j][min(U.length - 1, i + 1)], c = net[max(0, j - 1)][i], e = net[min(T.length - 1, j + 1)][i], x = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], y = [e[0] - c[0], e[1] - c[1], e[2] - c[2]], n: [number, number, number] = [x[1] * y[2] - x[2] * y[1], x[2] * y[0] - x[0] * y[2], x[0] * y[1] - x[1] * y[0]];
      // (At its rim it bends over to the side.)
      const l = Math.hypot(...n) || 1, side = U[i] <= -half + 1e-6 ? -0.8 : U[i] >= half - 1e-6 ? 0.8 : 0, foot = T[j] < 1e-6 ? 0.8 : T[j] > long - 1e-6 ? -0.8 : 0, inside = hole(U[i] * 0.999999, T[j]);
      id[j].push(put(m, net[j][i], [n[0] / l + side, n[1] / l - up * foot, n[2] / l + over * foot], U[i] + 3, T[j] + 5, inside ? 0.5 : 1));
    }
    if (j) for (let i = 0; i + 1 < U.length; i++) if (!hole((U[i] + U[i + 1]) / 2, (T[j - 1] + T[j]) / 2)) { m.face(id[j - 1][i], id[j - 1][i + 1], id[j][i]); m.face(id[j][i], id[j - 1][i + 1], id[j][i + 1]); }
    if (j % 4 === 3) yield;
  }
  // Its four sides, down to where it lies.
  const sides = (list: readonly (readonly [number, number])[], n: Spot): void => { let last: number[] | null = null; for (const [i, j] of list) { const q = net[j][i], foot = at(U[i], T[j], 0), top = at(U[i], T[j], thick), a = put(m, q, n, U[i] + T[j], 0.4, 1), b = put(m, [foot[0] + 0.7 * (q[0] - top[0]), foot[1], foot[2] + 0.7 * (q[2] - top[2])], n, U[i] + T[j], 0.4 + thick, 0.7); if (last) { m.face(last[0], last[1], a); m.face(a, last[1], b); } last = [a, b]; } };
  const I = U.length - 1, J = T.length - 1, across = U.map((_, i) => i), along = T.map((_, j) => j); sides(across.map((i) => [i, 0]), TO); sides(across.map((i) => [i, J]), AWAY); sides(along.map((j) => [0, j]), [-1, 0, 0]); sides(along.map((j) => [I, j]), [1, 0, 0]);
  yield;
  // The six places: a floor, on which some sand has stayed, and four little walls.
  for (const { u, t } of PLACES) {
    const c = [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const, floor = c.map(([a, b]) => put(m, at(u + a * w, t + b * w, thick - deep), N, u + a * w, t + b * w, b < 0 ? 0.42 : 0.62)); m.face(floor[0], floor[1], floor[2]); m.face(floor[0], floor[2], floor[3]);
    c.forEach(([a, b], k) => { const [e, f] = c[(k + 1) % 4], nu = -(a + e) / 2, nt = -(b + f) / 2, n: Spot = [nu, nt * up, -nt * over], q = [put(m, at(u + a * w, t + b * w, thick - deep), n, 0, 0, 0.4), put(m, at(u + e * w, t + f * w, thick - deep), n, 0.3, 0, 0.4), put(m, at(u + a * w, t + b * w, thick + 0.006), n, 0, 0.05, 0.8), put(m, at(u + e * w, t + f * w, thick + 0.006), n, 0.3, 0.05, 0.8)]; m.face(q[0], q[1], q[2]); m.face(q[2], q[1], q[3]); });
  }
  yield;
}

/** In small steps. `zero`: height in the world of the mesh's own zero. */
export function* raiseStair(m: Mould, of: StairPlace, zero: number): Generator<void, Parts> {
  const { stones, open, level } = of.stair, base = level - zero; let plain = 0;
  for (const fine of [false, true]) {
    m.sheet = BLOCKWORK; m.age = 1; let n = 0;
    for (const s of stones) { stone(m, s, base, fine); if (++n % 4 === 0) yield; }
    yield* cheeks(m, base, fine, open); m.sheet = BLOCKWORK; yield* slab(m, base, fine, open);
    if (!fine) { plain = m.corners; m.body = m.points; m.first = { points: m.points, corners: m.corners }; yield; }
  }
  m.sheet = 0;
  // (No birds circle here: nothing tells from afar that there is anything.)
  return { near: [plain, m.corners], far: [0, plain], birds: [plain, plain], cast: [0, plain] };
}

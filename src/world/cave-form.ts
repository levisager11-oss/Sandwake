// The stone of the three caves, as plain sums: how far a point is from the surface, less than 0 inside the rock. The
// picture is cut from these sums and the walker is kept out by them, so what looks like rock is rock.
//
// All in the cave's own space: y up from the sand, z inwards from the first mouth, x to the left of whoever walks in.
import { hash2, rand2 } from "./noise";

const { abs, cos, floor, hypot, max, min, sin, sqrt } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

const P = new Uint8Array(1024);
{
  const p = Array.from({ length: 256 }, (_, i) => i).sort((a, b) => hash2(a, 7, 901) - hash2(b, 7, 901));
  for (let i = 0; i < 1024; i++) P[i] = p[i & 255];
}
const push = (h: number, x: number, y: number, z: number): number => { h &= 15; const u = h < 8 ? x : y, v = h < 4 ? y : h === 12 || h === 14 ? x : z; return ((h & 1) ? -u : u) + ((h & 2) ? -v : v); };
/** Smooth noise in space, about -1 to 1. */
export function noise3(x: number, y: number, z: number): number {
  const i = floor(x), j = floor(y), k = floor(z), u = x - i, v = y - j, w = z - k, X = i & 255, Y = j & 255, Z = k & 255;
  const a = P[X] + Y, b = P[X + 1] + Y, aa = P[a] + Z, ab = P[a + 1] + Z, ba = P[b] + Z, bb = P[b + 1] + Z;
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10), sw = w * w * w * (w * (w * 6 - 15) + 10);
  const e = push(P[aa], u, v, w), f = push(P[ab], u, v - 1, w), g = push(P[aa + 1], u, v, w - 1), h = push(P[ab + 1], u, v - 1, w - 1);
  const p = e + (push(P[ba], u - 1, v, w) - e) * su, q = f + (push(P[bb], u - 1, v - 1, w) - f) * su, r = g + (push(P[ba + 1], u - 1, v, w - 1) - g) * su, s = h + (push(P[bb + 1], u - 1, v - 1, w - 1) - h) * su;
  const n = p + (q - p) * sv;
  return n + (r + (s - r) * sv - n) * sw;
}

/** The least of two, joined by a fillet about k wide. */
export const join = (a: number, b: number, k: number): number => { const h = max(k - abs(a - b), 0) / k; return min(a, b) - h * h * k * 0.25; };
/** The stone without the hollow, its rim rounded by k. */
export const carve = (rock: number, hollow: number, k: number): number => -join(-rock, hollow, k);

/** Hard and soft beds, one above the other: a hard one stands out (1), a soft one is worn back (-1). */
const BEDS = 24, beds = Float32Array.from({ length: 40 * BEDS }, (_, i) => {
  const y = i / BEDS;
  return clamp(2.3 * (noise3(3.3, y * 0.62, 8.1) + 0.55 * noise3(9.7, y * 1.55, 2.2) + 0.22 * noise3(1.7, y * 3.9, 5.2)), -1, 1);
});
export function bed(y: number): number { const t = clamp((y + 8) * BEDS, 0, beds.length - 2), i = floor(t); return beds[i] + (beds[i + 1] - beds[i]) * (t - i); }

export interface Mouth { x: number; z: number; /** Out into the open. */ nx: number; nz: number; wide: number }
/** Where the light comes in from above: the middle of the narrowest place, the way out to the sky, half its width and height there. */
export interface Hole { x: number; y: number; z: number; dx: number; dy: number; dz: number; wide: number; high: number }
/** The wall somebody has painted: its middle, the way it faces, how wide and high it is. */
export interface Wall { x: number; y: number; z: number; nx: number; nz: number; wide: number; high: number }
export interface Form {
  name: "dome" | "slabs" | "hollow" | "falls";
  /** Metres to the surface, less than 0 in the stone. */
  rock(x: number, y: number, z: number): number;
  /** The same for the hollow alone, less than 0 in it. */
  hollow(x: number, y: number, z: number): number;
  /** In which of the beds a place lies, counted in metres up through them. */
  beds(x: number, y: number, z: number): number;
  /** From the first mouth inwards (and out again): x, z, half its width, its height. */
  way: readonly (readonly [number, number, number, number])[];
  /** x, z, how far they reach. */
  rooms: readonly (readonly [number, number, number])[];
  mouths: readonly Mouth[]; holes: readonly Hole[]; wall: Wall;
  /** How far it reaches from its middle, and how high it stands (m). */
  r: number; top: number;
  /** Where the old pile of stones stands on it. */
  cairn: readonly [number, number];
}

/** A block of stone with worn edges: middle, half its size, and how it lies. */
export interface Block { x: number; y: number; z: number; a: number; b: number; c: number; r: number; m: Float64Array; far: number; dice: number }
/** `turn` to the right, `lean` its right side down, `tip` its far end up. */
export function block(x: number, y: number, z: number, a: number, b: number, c: number, turn: number, lean = 0, tip = 0, r = 0.35): Block {
  const ct = cos(turn), st = sin(turn), cl = cos(lean), sl = sin(lean), cp = cos(tip), sp = sin(tip);
  // Rows: its own three ways in the space of the cave.
  const X = [ct * cl, -sl, st * cl], Y = [ct * sl, cl, st * sl], Z = [-st, 0, ct];
  const m = Float64Array.of(...X, Y[0] * cp + Z[0] * sp, Y[1] * cp + Z[1] * sp, Y[2] * cp + Z[2] * sp, Z[0] * cp - Y[0] * sp, Z[1] * cp - Y[1] * sp, Z[2] * cp - Y[2] * sp);
  return { x, y, z, a: a - r, b: b - r, c: c - r, r, m, far: hypot(a, b, c), dice: rand2(Math.round(x * 8), Math.round(z * 8), 903) };
}
/** `own`: gets the point in the block's own space. */
function blockAt(o: Block, x: number, y: number, z: number, own?: Float64Array): number {
  const dx = x - o.x, dy = y - o.y, dz = z - o.z, m = o.m, u = m[0] * dx + m[1] * dy + m[2] * dz, v = m[3] * dx + m[4] * dy + m[5] * dz, w = m[6] * dx + m[7] * dy + m[8] * dz;
  if (own) { own[0] = u; own[1] = v; own[2] = w; }
  const p = abs(u) - o.a, q = abs(v) - o.b, s = abs(w) - o.c;
  return hypot(max(p, 0), max(q, 0), max(s, 0)) + min(max(p, q, s), 0) - o.r;
}
/** What has come down from the roof: broken along flat faces, then worn. */
export function rubble(blocks: readonly Block[], x: number, above: number, z: number, d: number): number {
  for (const o of blocks) {
    // (It goes far down into the sand: nobody can tell here how high that lies.)
    const y = above > o.y ? above : o.y + (above - o.y) * 0.35;
    const far = hypot(x - o.x, y - o.y, z - o.z) - o.far;
    if (far > d) continue;
    d = min(d, far > 0.8 ? far : blockAt(o, x, y, z) + 0.10 * noise3(x * 1.7 + o.dice * 9, y * 1.7, z * 1.7) + 0.05 * noise3(x * 4.1, y * 4.1 + o.dice * 7, z * 4.1));
  }
  return d;
}

export type Way = Form["way"];
/** A passage: upright walls, a vaulted roof. */
export function along(way: Way, x: number, y: number, z: number, k: number): number {
  let d = 1e3;
  for (let i = 0; i + 1 < way.length; i++) {
    const [ax, az, aw, ah] = way[i], [bx, bz, bw, bh] = way[i + 1], ex = bx - ax, ez = bz - az, t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez), 0, 1), w = aw + (bw - aw) * t, h = ah + (bh - ah) * t;
    d = join(d, vault(hypot(x - ax - ex * t, z - az - ez * t), y, w, h), k);
  }
  return d;
}
/** `off`: from the middle, sideways. */
export function vault(off: number, y: number, wide: number, high: number): number {
  const a = off / wide, b = max(y, 0) / high, q = sqrt(sqrt(a * a * a * a + b * b * b * b));
  return max((q - 1) * (q > 1e-6 ? (a * a * a * a * wide + b * b * b * b * high) / (q * q * q * q) : wide), -1.4 - y);
}
/** A hole that opens outwards like a funnel: more to the sides than up and down, as a crack does. */
function funnel(o: Hole, x: number, y: number, z: number, aside: number, up: number, deep = 3): number {
  const px = x - o.x, py = y - o.y, pz = z - o.z, a = px * o.dx + py * o.dy + pz * o.dz, flat = hypot(o.dx, o.dz), ux = -o.dz / flat, uz = o.dx / flat;
  const u = px * ux + pz * uz, v = px * -uz * o.dy + py * flat + pz * ux * o.dy, out = max(a, 0), wu = o.wide + out * aside + max(-a, 0) * 0.35, wv = o.high + out * up + max(-a, 0) * 0.35;
  const q = hypot(u / wu, v / wv);
  return max((q - 1) * min(wu, wv), -deep - a);
}

export function cutForm(layout: number, seed: number, sunX: number, sunZ: number): Form {
  return [dome, slabs, hollow][layout](Math.floor(seed * 4096), sunX, sunZ);
}

// --- A dome with a round chamber, a small one beside it, and a hole in its shoulder. ------------
function dome(id: number, sunX: number, sunZ: number): Form {
  const o = rand2(id, 1, 904) * 60, big = 0.94 + 0.12 * rand2(id, 2, 904);
  const way: Way = [[6.2, -17, 2.7, 3.7], [5.6, -11.5, 1.95, 3.3], [6.3, -7.2, 1.35, 2.9], [6.0, -2.6, 1.45, 3.0], [2.4, 0.2, 1.7, 3.3]];
  const K = [-2.4, 0.4, 5.3, 6.2] as const, S = [8.3, 1.2, 2.6, 2.95] as const, side: Way = [[6.0, -2.8, 1.4, 2.9], [7.6, 0.2, 1.4, 2.85]];
  const flat = hypot(sunX, sunZ), sx = sunX / flat, sz = sunZ / flat, hole: Hole = { x: K[0] + sx * 3.7, y: 5.1, z: K[1] + sz * 3.7, dx: sx * 0.80, dy: 0.60, dz: sz * 0.80, wide: 0.85, high: 0.52 };
  const wx = -0.62, wz = 0.785, wall: Wall = { x: K[0] + wx * 4.75, y: 1.62, z: K[1] + wz * 4.75, nx: -wx, nz: -wz, wide: 6.0, high: 2.0 };
  const fallen = [
    block(-4.7, 0.25, -2.4, 0.95, 0.62, 0.72, 0.5, 0.2, 0.1), block(-3.2, 0.1, -3.4, 0.5, 0.42, 0.62, 1.9, -0.1, 0.25), block(0.9, 0.12, 4.3, 0.78, 0.55, 0.5, 2.5, 0.16, -0.1), block(1.9, 0.05, 3.5, 0.36, 0.34, 0.42, 0.9, 0.3, 0),
    block(9.6, 0.35, -13.2, 1.5, 1.0, 1.1, 0.4, 0.2, 0.12), block(2.0, 0.2, -14.0, 0.9, 0.7, 1.2, 1.1, -0.15, 0.2), block(12.0, 0.1, -11.0, 0.7, 0.6, 0.8, 2.0, 0.3, 0.1), block(-15.2, 0.4, -5.0, 1.6, 1.2, 1.2, 0.8, 0.1, -0.2), block(13.8, 0.3, 7.5, 1.3, 1.1, 1.6, 0.3, -0.25, 0.1),
  ];
  const beds_ = (x: number, y: number, z: number): number => y + 0.035 * x - 0.02 * z + 0.7 * noise3(x / 13 + o, 2.2, z / 13);
  const shell = (x: number, y: number, z: number): number => {
    const h = beds_(x, y, z), up = max(y, 0), lump = noise3(x / 8.5, y / 12 + o, z / 8.5), low = noise3(x / 3.3 + o, y / 4.2, z / 3.3);
    const e = hypot(x / 14.6, z / 13.2);
    let d = ((e ** 2.8 + (up / 12.9) ** 2.8) ** 0.35714 * big - big) * 13.2;
    // A shoulder that has weathered apart from it, and another behind.
    const e2 = hypot((x + 10.2) / 7.4, (z - 7.0) / 6.8), e3 = hypot((x - 11.0) / 6.0, (z - 5.0) / 8.0);
    const left = ((e2 ** 2.6 + (up / 6.9) ** 2.6) ** 0.3846 - 1) * 6.8, right = ((e3 ** 2.8 + (up / 8.6) ** 2.8) ** 0.35714 - 1) * 6.6, wall_ = smooth(0.94, 0.5, up / (left < d ? 6.9 : right < d ? 8.6 : 12.7));
    d = join(d, left, 0.7); d = join(d, right, 0.6);
    const split = noise3(x / 4.6, y / 19, z / 4.6 + o);
    // Rain that fell a long time ago has cut furrows into its flanks; beds of soft stone are worn back, here more and there less.
    d += 1.0 * lump + 0.30 * low + (0.42 - 1.5 * abs(split)) * 1.05 * wall_ * smooth(0.0, 3.0, y) + (0.35 - 1.3 * abs(noise3(x / 1.9 + o, y / 9, z / 1.9))) * 0.30 * wall_;
    d -= bed(h) * (0.10 + 0.34 * wall_ * smooth(-0.45, 0.5, noise3(x / 9 + o, y / 5, z / 9)));
    // Sand has worn its foot back.
    d += 0.5 * smooth(2.4, 0.6, y);
    return d;
  };
  const hollow_ = (x: number, y: number, z: number): number => {
    let d = join(along(way, x, y, z, 0.8), along(side, x, y, z, 0.8), 0.6);
    d = join(d, vault(hypot(x - K[0], z - K[1]), y, K[2], K[3]), 1.0);
    d = join(d, vault(hypot((x - S[0]) * 0.9, z - S[1]), y, S[2], S[3]), 0.7);
    if (d < 4) {
      const n = noise3(x / 1.55, y / 1.25, z / 1.55 + o), painted = smooth(1.2, 0.3, abs((x - wall.x) * wall.nx + (z - wall.z) * wall.nz)) * smooth(4.4, 3.0, abs((x - wall.x) * wall.nz - (z - wall.z) * wall.nx)) * smooth(3.9, 2.9, y);
      d += (0.16 - 0.62 * abs(n)) * (1 - 0.86 * painted) + 0.28 * noise3(x / 4.2 + o, y / 4.2, z / 4.2) + 0.15 * bed(y + 0.035 * x - 0.02 * z) * (1 - 0.7 * painted);
    }
    return d;
  };
  const light = (x: number, y: number, z: number): number => funnel(hole, x, y, z, 0.62, 0.30) + 0.22 * noise3(x * 0.9, y * 0.9 + o, z * 0.9);
  const inside = (x: number, y: number, z: number): number => { const d = hollow_(x, y, z); return y > 2.5 ? min(d, light(x, y, z)) : d; };
  return {
    name: "dome", way, rooms: [[K[0], K[1], K[2]], [S[0], S[1], S[2]]], holes: [hole], wall, r: 19, top: 13.6, cairn: [-0.5, -6.5],
    mouths: [{ x: 5.7, z: -11.8, nx: 0.10, nz: -0.995, wide: 4.6 }],
    hollow: inside, beds: beds_,
    rock(x, y, z) {
      let d = shell(x, y, z);
      if (d < 3) d = carve(d, join(hollow_(x, y, z), y > 2.5 ? light(x, y, z) : 9, 0.4), 0.55);
      return rubble(fallen, x, y, z, d);
    },
  };
}

// --- Great slabs that lean on each other: a tall narrow cleft between them, blades of light, a chamber under the last. ---
function slabs(id: number): Form {
  const o = rand2(id, 1, 905) * 60;
  const way: Way = [[0.2, -17, 1.6, 9], [-0.1, -11, 1.05, 7.6], [0.35, -6.0, 0.92, 6.9], [-0.35, -1.6, 0.98, 6.6], [1.2, 2.6, 1.25, 5.0]];
  const K = [2.9, 6.6, 4.4, 4.9] as const;
  // Upright along the left side, leaning over from the right, one across the back, and one that has slid on top.
  const great = [
    block(3.7, 5.0, -4.6, 2.6, 9.0, 8.2, 0.03, -0.18, 0.03, 0.8), block(-3.9, 4.0, -9.7, 2.3, 7.4, 2.7, 0.06, 0.11, 0.10, 0.7), block(-3.9, 4.6, -3.3, 2.5, 9.0, 3.0, -0.07, 0.15, -0.03, 0.8), block(-4.3, 3.0, 3.9, 2.5, 7.2, 3.3, 0.10, 0.18, 0.05, 0.8),
    block(6.6, 3.6, -13.0, 1.35, 9.4, 3.3, 0.16, -0.56, 0.04, 0.6), block(2.6, 7.0, 7.2, 6.6, 1.5, 6.2, 0.14, -0.20, -0.07, 0.7), block(3.2, 2.6, 13.4, 6.8, 7.2, 2.3, -0.10, 0.04, -0.24, 0.8), block(9.2, 2.0, 6.0, 2.4, 7.4, 5.4, 0.12, -0.31, 0.04, 0.8),
    block(-8.4, 1.6, 7.6, 1.2, 7.0, 3.1, -0.28, 0.66, 0.02, 0.5), block(-3.9, 1.8, 9.6, 2.3, 5.6, 3.1, 0.12, 0.20, -0.05, 0.7),
    // What fills the gaps behind them, never seen; and what is wedged in the cleft, high up.
    block(3.2, 1.4, 7.7, 6.5, 3.6, 5.3, 0, 0, 0, 1.2),
    block(-0.1, 9.0, -9.2, 2.0, 1.3, 2.3, 0.2, -0.12, 0.10, 0.6), block(0.1, 8.2, -4.2, 2.1, 1.2, 2.2, -0.15, 0.10, -0.08, 0.6), block(-0.2, 8.0, 0.4, 2.2, 1.2, 2.0, 0.1, -0.06, 0.12, 0.6),
  ];
  const fallen = [
    block(-10.2, 0.6, -8.4, 1.7, 1.4, 2.6, 0.5, -0.5, 0.1), block(11.2, 0.5, -10.6, 1.9, 1.2, 1.5, 0.9, 0.35, 0.2), block(-3.0, 0.15, -14.6, 0.9, 0.62, 1.2, 0.7, 0.2, 0.1), block(3.6, 0.1, -15.4, 0.7, 0.55, 0.5, 0.2, -0.3, 0), block(-9.6, 0.4, 3.6, 1.0, 1.0, 1.5, 1.2, 0.2, 0.3),
    block(5.3, 0.2, 8.9, 0.95, 0.6, 0.7, 0.6, 0.2, 0.15), block(6.0, 0.1, 7.6, 0.5, 0.42, 0.55, 1.6, -0.2, 0), block(-0.2, 0.05, 9.4, 0.55, 0.42, 0.45, 2.2, 0.15, 0.1),
  ];
  // Between the slabs on the left the afternoon sun comes in.
  const holes: Hole[] = [
    { x: -1.6, y: 4.3, z: -5.95, dx: -0.80, dy: 0.50, dz: -0.33, wide: 0.17, high: 2.2 }, { x: -1.7, y: 4.4, z: 0.75, dx: -0.84, dy: 0.45, dz: 0.30, wide: 0.19, high: 2.0 }, { x: 0.2, y: 4.5, z: 8.6, dx: -0.70, dy: 0.42, dz: 0.58, wide: 0.42, high: 0.9 },
  ];
  const wall: Wall = { x: 7.35, y: 1.6, z: 6.7, nx: -1, nz: 0, wide: 4.9, high: 1.66 };
  const own = new Float64Array(3);
  let bedded = 0;
  const shell = (x: number, y: number, z: number): number => {
    let d = 1e3, second = 1e3, lies = 0, dice = 0;
    for (const b of great) { const e = blockAt(b, x, y, z, own); if (e < d) { second = d; d = e; lies = own[1]; dice = b.dice; } else if (e < second) second = e; }
    const k = max(0.5 - (second - d), 0) / 0.5; d -= k * k * 0.12;
    if (d > 5) return d;
    // Each has kept the beds it was laid down with, and has turned with them.
    const h = lies * 0.8 + dice * 7 + 0.3 * noise3(x / 6, y / 6, z / 6 + o); bedded = h;
    return d + 0.75 * noise3(x / 5.2 + dice * 9, y / 6.5, z / 5.2 + o) + 0.24 * noise3(x / 1.9, y / 2.4 + o, z / 1.9) - bed(h) * (0.07 + 0.20 * smooth(-0.4, 0.5, noise3(x / 5, y / 4 + dice * 5, z / 5))) + 0.45 * smooth(2.4, 0.5, y) + (0.35 - 1.3 * abs(noise3(x / 2.6 + o, y / 13, z / 2.6))) * 0.45 * smooth(0, 3, y);
  };
  const cleft = (x: number, y: number, z: number): number => {
    let d = along(way, x + 0.03 * (y - 1.5), y, z, 0.6);
    // It narrows upwards to a crack.
    d += 0.62 * smooth(1.9, 8.5, y);
    d = join(d, vault(hypot((x - K[0]) * 0.92, z - K[1]), y, K[2], K[3] + 0.16 * (x - K[0])), 0.9);
    if (d < 3) {
      const painted = smooth(1.1, 0.3, abs((x - wall.x) * wall.nx + (z - wall.z) * wall.nz)) * smooth(3.4, 2.4, abs((x - wall.x) * wall.nz - (z - wall.z) * wall.nx)) * smooth(3.3, 2.6, y);
      d += (0.10 - 0.42 * abs(noise3(x / 1.7, y / 1.1, z / 1.7 + o))) * (1 - 0.85 * painted) + 0.22 * noise3(x / 3.7 + o, y / 5, z / 3.7) + 0.13 * bed(y * 1.1 + 0.2 * x) * (1 - 0.7 * painted);
    }
    return d;
  };
  const slit = (x: number, y: number, z: number): number => {
    let d = 9;
    for (const q of holes) {
      const px = x - q.x, py = y - q.y, pz = z - q.z, flat = hypot(q.dx, q.dz), a = (px * q.dx + pz * q.dz) / flat, u = (pz * q.dx - px * q.dz) / flat, v = py - a * q.dy / flat;
      d = min(d, max(abs(u + 0.10 * noise3(y * 0.8, a * 0.5, o)) - q.wide - max(a, 0) * 0.16, abs(v) - q.high - max(a, 0) * 0.35, -2.6 - a));
    }
    return d;
  };
  const inside = (x: number, y: number, z: number): number => { const d = cleft(x, y, z); return y > 1.9 ? min(d, slit(x, y, z)) : d; };
  return {
    name: "slabs", way, rooms: [[K[0], K[1], K[2]]], holes, wall, r: 18.5, top: 14.2, cairn: [3.5, -11.3],
    mouths: [{ x: 0, z: -13.0, nx: 0, nz: -1, wide: 3.0 }],
    hollow: inside, beds(x, y, z) { shell(x, y, z); return bedded; },
    rock(x, y, z) {
      let d = shell(x, y, z);
      if (d < 3) d = carve(d, inside(x, y, z), 0.4);
      return rubble(fallen, x, y, z, d);
    },
  };
}

// --- A long low back of stone, hollow from end to end, with one pillar that still carries the roof. ---
function hollow(id: number, sunX: number, sunZ: number): Form {
  const o = rand2(id, 1, 906) * 60;
  const way: Way = [[3.6, -23, 4.6, 2.9], [2.9, -17.0, 3.5, 2.95], [0.4, -12.2, 2.3, 2.95], [-1.4, -7.8, 2.6, 3.05], [0.0, 0.0, 3.4, 3.3], [2.2, 6.6, 2.0, 2.95], [1.1, 11.0, 1.35, 2.85], [-1.7, 14.6, 1.4, 2.9], [-2.6, 19.0, 1.8, 3.0], [-2.4, 24, 2.4, 3.2]];
  const K = [0.0, -0.6, 5.2, 3.75] as const, pillar = [0.9, 0.6] as const;
  const flat = hypot(sunX, sunZ), sx = sunX / flat, sz = sunZ / flat, hole: Hole = { x: K[0] + sx * 3.9, y: 3.4, z: K[1] + sz * 3.9, dx: sx * 0.80, dy: 0.60, dz: sz * 0.80, wide: 1.25, high: 0.36 };
  const wall: Wall = { x: 4.55, y: 1.42, z: -2.2, nx: -0.975, nz: 0.22, wide: 5.4, high: 1.7 };
  const fallen = [
    block(-2.9, 0.12, 2.5, 0.8, 0.5, 1.0, 0.5, 0.2, 0.06), block(-3.5, 0.05, 1.0, 0.45, 0.36, 0.5, 1.2, -0.2, 0.1), block(3.0, 0.02, 3.6, 0.55, 0.40, 0.4, 0.2, 0.1, 0.2), block(-0.9, 0.0, -17.6, 0.7, 0.5, 0.9, 0.9, 0.2, 0),
    block(8.6, 0.3, -16.0, 1.4, 0.9, 1.1, 0.4, -0.2, 0.1), block(-7.8, 0.3, 17.8, 1.7, 1.1, 1.2, 0.7, 0.25, 0.1), block(10.9, 0.2, 4.0, 1.2, 0.8, 1.7, 0.1, 0.3, 0.1), block(-11.0, 0.2, -6.5, 1.0, 0.8, 1.4, 0.5, -0.2, 0.2), block(1.6, 0.1, 21.6, 0.7, 0.55, 0.8, 1.3, 0.2, 0.1),
  ];
  const beds_ = (x: number, y: number, z: number): number => (y - 0.05 * z + 0.6 * noise3(x / 12 + o, 4.2, z / 12)) * 1.1;
  const shell = (x: number, y: number, z: number): number => {
    const up = max(y, 0), bow = x - 1.6 * sin(z * 0.11), h = beds_(x, y, z), e = (abs(bow / 9.7) ** 2.6 + abs(z / 19.4) ** 2.6) ** 0.3846, high = 8.6 - 0.06 * z + 0.8 * sin(z * 0.21 + 1) + 0.7 * noise3(x / 6, 1.1, z / 6 + o);
    let d = ((e ** 3 + (up / high) ** 3) ** 0.3333 - 1) * 8.8;
    const e2 = hypot((x + 5.5) / 6.4, (z - 12) / 6.8), side = ((e2 ** 2.3 + (up / 5.4) ** 2.3) ** 0.4348 - 1) * 5.8, wall_ = smooth(0.92, 0.45, side < d ? up / 5.4 : up / high); d = join(d, side, 0.9);
    const plain = d;
    d += 0.9 * noise3(x / 7, y / 9 + o, z / 9) + 0.3 * noise3(x / 2.8 + o, y / 3.6, z / 2.8) + 0.5 * smooth(2.4, 0.6, y) - bed(h) * (0.08 + 0.24 * wall_ * smooth(-0.4, 0.5, noise3(x / 8, y / 5 + o, z / 8))) * smooth(-19, -13, z); // (thin beds would end in fins over the wide mouth)
    d += (0.4 - 1.5 * abs(noise3(x / 4, y / 16 + o, z / 4))) * 0.8 * wall_ * smooth(0, 2.5, y) + (0.35 - 1.3 * abs(noise3(x / 1.8, y / 8 + o, z / 1.8))) * 0.25 * wall_;
    return carve(d, 0.55 - plain, 0.6); // (no noses: the wind takes first what stands out)
  };
  const cave = (x: number, y: number, z: number): number => {
    let d = along(way, x, y, z, 1.0);
    d = join(d, vault(hypot(x - K[0], (z - K[1]) * 0.80), y, K[2], K[3]), 1.2);
    // The pillar: broad at foot and head, worn thin where the sand has blown past it.
    const thin = 0.72 + 0.30 * ((y - 1.5) / 1.5) ** 2 + 0.10 * bed(y * 1.4);
    d = max(d, thin - hypot((x - pillar[0]) * 0.9, z - pillar[1]) - 0.16 * noise3(x * 0.9, y * 0.7 + o, z * 0.9));
    if (d < 3) {
      const painted = smooth(1.1, 0.3, abs((x - wall.x) * wall.nx + (z - wall.z) * wall.nz)) * smooth(3.7, 2.6, abs((x - wall.x) * wall.nz - (z - wall.z) * wall.nx)) * smooth(3.1, 2.4, y);
      d += (0.12 - 0.5 * abs(noise3(x / 1.8, y / 0.95, z / 1.8 + o))) * (1 - 0.85 * painted) + 0.22 * noise3(x / 4 + o, y / 4, z / 4) + 0.17 * bed(y * 1.3 - 0.05 * z) * (1 - 0.7 * painted);
    }
    return d;
  };
  const light = (x: number, y: number, z: number): number => funnel(hole, x, y, z, 0.7, 0.16, 2) + 0.2 * noise3(x * 1.1, y * 1.1 + o, z * 1.1);
  const inside = (x: number, y: number, z: number): number => { const d = cave(x, y, z); return y > 2.2 ? min(d, light(x, y, z)) : d; };
  return {
    name: "hollow", way, rooms: [[K[0], K[1], K[2]]], holes: [hole], wall, r: 22, top: 9.8, cairn: [2.5, -5.7],
    mouths: [{ x: 2.9, z: -17.6, nx: 0.2, nz: -0.98, wide: 7.4 }, { x: -2.6, z: 18.4, nx: -0.05, nz: 1, wide: 3.8 }],
    hollow: inside, beds: beds_,
    rock(x, y, z) {
      let d = shell(x, y, z);
      if (d < 3) {
        const off = inside(x, y, z), brow = smooth(-9, -13, z);
        // The roof over the wide mouth would run out into a thorn: whatever is thin there has broken off.
        d = brow > 0 ? carve(carve(d, off, 0.45), (off - d - 1.7 * brow) * 0.7, 0.5) : carve(d, off, 0.45);
      }
      return rubble(fallen, x, y, z, d);
    },
  };
}

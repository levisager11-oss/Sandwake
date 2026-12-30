// Puts a skeleton together as one mesh, from the same numbers that stop whoever flies into it: every rod as a hose of rings, every body from a skin that has been cut once. What lies under the sand is left out.
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import { SIZE, type Block, type Rod } from "../../world/bones-form";
import { SHAPES, type ShapeName } from "../../world/bones-shape";
import { noise, rand2 } from "../../world/noise";
import { late, rest } from "../../world/steps";
import { cut, type Skin } from "./cut";

/** How finely: 0 for whoever stands before it, 3 from afar. */
export type Level = 0 | 1 | 2 | 3;
/** What it is made of: as the last of the four small numbers of a point (see `look.glsl.ts`). */
export const BONE = 0, IRON = 1, ROPE = 2, BODY = 3;
/** Side of the cubes a skin can be cut with, in the bone's own metres, how much it is fattened there (or what is thin would fall apart), and how far it hides its own sky; and how large those cubes should be in the world at each level (m). A small whale does with fewer of them. */
const JOINTS = { cubes: [0.22, 0.31, 0.45, 0.66, 0.95], fat: [0, 0.01, 0.03, 0.07, 0.12] } as const, HEADS = { cubes: [0.50, 0.75, 1.1, 1.7, 2.8], fat: [0, 0.02, 0.07, 0.25, 0.60] } as const, SMALL = { cubes: [0.08, 0.10, 0.13, 0.24, 0.4], fat: [0, 0, 0, 0.02, 0.05] } as const;
const REACH: Record<ShapeName, number> = { skull: 5, chest: 1.1, loin: 1.1, tail: 0.9, ear: 0.35 }, WANTED = [0.50, 1.05, 1.95, 3.2] as const;
const ladder = (shape: ShapeName): typeof JOINTS | typeof HEADS | typeof SMALL => shape === "skull" ? HEADS : shape === "ear" ? SMALL : JOINTS;
/** Which of those cubes a bone of a size gets at a level. */
export const stepOf = (b: Block, level: Level): number => { const { cubes } = ladder(b.shape), want = WANTED[level] / b.size[0] * (b.shape === "ear" ? 0.10 : 1) * 1.12; if (level > 1 && ladder(b.shape) === JOINTS && (level > 2 || b.size[0] < 1.7)) return PLAIN; let k = 0; while (k < 4 && cubes[k + 1] <= want) k++; return k; };
/** From afar a joint is a drum with six sides, two wings and a thorn. */
const PLAIN = 5;
function plain(shape: ShapeName): Skin {
  const s = SHAPES[shape], at: number[] = [], normal: number[] = [], faces: number[] = [], half = 0.82, wing = shape === "loin" ? 3.0 : shape === "chest" ? 1.8 : 1.4, high = shape === "tail" ? 2.6 : 4.6;
  const put = (x: number, y: number, z: number): number => { const e = 0.3, nx = s.at(x + e, y, z) - s.at(x - e, y, z), ny = s.at(x, y + e, z) - s.at(x, y - e, z), nz = s.at(x, y, z + e) - s.at(x, y, z - e), l = Math.hypot(nx, ny, nz) || 1; at.push(x, y, z); normal.push(nx / l, ny / l, nz / l); return at.length / 3 - 1; };
  for (const z of [-half, half]) for (let i = 0; i < 6; i++) put(Math.cos(i * Math.PI / 3), Math.sin(i * Math.PI / 3), z);
  for (let i = 0; i < 6; i++) { const j = (i + 1) % 6; faces.push(i, j, 6 + i, 6 + i, j, 6 + j); if (i > 0 && i < 5) faces.push(0, i + 1, i, 6, 6 + i, 7 + i); }
  // A spindle from one edge to another, flat: its two edges, and the two broad sides between them.
  const flat = (a: readonly [number, number, number], b: typeof a, c: typeof a, d: typeof a, t: typeof a): void => { const m = [0, 1, 2].map((k) => (a[k] + b[k] + c[k] + d[k]) / 4), p = [put(...a), put(...b), put(...c), put(...d)], o = put(m[0] + t[0], m[1] + t[1], m[2] + t[2]), u = put(m[0] - t[0], m[1] - t[1], m[2] - t[2]); for (let k = 0; k < 4; k++) { faces.push(p[k], p[(k + 1) % 4], o, p[(k + 1) % 4], p[k], u); } };
  for (const w of [1, -1]) flat([w * 0.7, 0.1, -0.42 * w], [w * wing, -0.15, -0.6 * w], [w * wing, -0.15, 0.6 * w], [w * 0.7, 0.1, 0.42 * w], [0, -0.2, 0]);
  if (shape !== "tail") flat([0, 0.9, -0.5], [0, 0.9, 0.6], [0, high, 1.3], [0, high, 0.1], [-0.2, 0, 0]);
  return { points: at.length / 3, at: Float32Array.from(at), normal: Float32Array.from(normal), open: new Float32Array(at.length / 3).fill(0.9), faces: Uint32Array.from(faces) };
}
/** Rings round and along a rib, a jaw, a harpoon, a rope at each level. */
const ROUND = { rib: [10, 6, 4, 3], jaw: [14, 8, 5, 4], chip: [6, 4, 3, 3], iron: [6, 4, 3, 3], rope: [5, 3, 3, 3] } as const, RINGS = { rib: [20, 11, 7, 4], jaw: [26, 15, 9, 6], chip: [4, 3, 2, 2], iron: [4, 2, 1, 1], rope: [1, 0.7, 0.4, 0.2] } as const;

const { abs, cos, hypot, max, min, PI, sin } = Math;
const smooth = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** A skin with all that never changes about it: metres along the grain and across it on every side of it (a point on an edge between two sides is there twice), how thin it is there, how porous. */
interface Coat { points: number; at: Float32Array; normal: Float32Array; how: Float32Array; skin: Float32Array; faces: Uint32Array }
const coats = new Map<string, Coat>();
/** In small steps; the second time it costs nothing. */
export function* coatOf(shape: ShapeName, fine: number): Generator<undefined, Coat> {
  const key = shape + fine, known = coats.get(key); if (known) return known;
  const s = SHAPES[shape], big = shape === "skull", amp = big ? 0.13 : 0.022, often = big ? 0.42 : 2.1;
  const c = fine === PLAIN ? plain(shape) : yield* cut(s, ladder(shape).cubes[fine], ladder(shape).fat[fine], REACH[shape], fine > 2 ? undefined : (x, y, z) => amp * (noise(x * often + z * 0.13 + 9, y * often, 931) + 0.6 * noise(z * often * 0.7, x * often * 1.9 + y, 932)));
  // On which side one looks at it: the grain runs along the back, but out along the wings and up along the thorn.
  const { faces, at, normal } = c, map = new Map<number, number>(), from: number[] = [], sides: number[] = [], out = new Uint32Array(faces.length);
  for (let i = 0; i < faces.length; i += 3) {
    if (i % 900 === 0 && late()) yield* rest();
    let nx = 0, ny = 0, nz = 0, x = 0, y = 0, z = 0; for (let k = 0; k < 3; k++) { const p = faces[i + k] * 3; nx += normal[p]; ny += normal[p + 1]; nz += normal[p + 2]; x += at[p] / 3; y += at[p + 1] / 3; z += at[p + 2] / 3; }
    const wing = big ? abs(x) > 7.4 && z > 5 : shape !== "ear" && abs(x) > 1.15 && y < 1.1, thorn = !big && shape !== "ear" && y > 2.0, ax = abs(nx), ay = abs(ny), az = abs(nz);
    // (0 to 2: seen from the side, from above, from an end. And 4 more for each other way of the grain.)
    const side = (ax >= ay && ax >= az ? 0 : ay >= az ? 1 : 2) + (wing ? 4 : thorn ? 8 : 0);
    for (let k = 0; k < 3; k++) { const p = faces[i + k], q = p * 16 + side; let to = map.get(q); if (to === undefined) { to = from.length; map.set(q, to); from.push(p); sides.push(side); } out[i + k] = to; }
  }
  yield* rest();
  const n = from.length, coat: Coat = { points: n, at: new Float32Array(n * 3), normal: new Float32Array(n * 3), how: new Float32Array(n * 3), skin: new Float32Array(n * 2), faces: out };
  for (let k = 0; k < n; k++) {
    if (k % 60 === 0 && late()) yield* rest();
    const p = from[k] * 3, x = at[p], y = at[p + 1], z = at[p + 2], nx = normal[p], ny = normal[p + 1], nz = normal[p + 2], side = sides[k], grain = side >> 2, plane = side & 3, deep = big ? 1.1 : 0.42;
    coat.at.set([x, y, z], k * 3); coat.normal.set([nx, ny, nz], k * 3);
    // How thick it is behind the surface: through a thin edge a low sun shines.
    const thick = -s.at(x - nx * deep, y - ny * deep, z - nz * deep), end = !big && abs(nz) > 0.8 && hypot(x, y) < 1.0;
    coat.how.set([c.open[from[k]], end ? 0.55 : big ? 0 : 0.10 * smooth(0.9, 1.0, abs(x)), smooth(deep * 0.55, -deep * 0.35, thick)], k * 3);
    const along = grain === 1 ? x : grain === 2 ? y : z;
    coat.skin.set(grain === 0 ? [plane === 2 ? y : along, plane === 0 ? y : x] : grain === 1 ? [along, plane === 1 ? z : plane === 2 ? y : z + y] : [along, plane === 0 ? z : plane === 2 ? x : z], k * 2);
  }
  coats.set(key, coat);
  return coat;
}
/** Gives back the memory of all of them. */
export const undress = (): void => coats.clear();

/** Points are collected here and then handed on in smaller numbers. */
const MOST = 60000, CORNERS = 330000;
let A = new Float32Array(0), N = new Float32Array(0), S = new Float32Array(0), H = new Float32Array(0), F = new Uint32Array(0), points = 0, corners = 0;
let lost = 0;
const point = (x: number, y: number, z: number, nx: number, ny: number, nz: number, u: number, v: number, open: number, porous: number, thin: number, tone: number, kind: number): number => {
  if (points >= MOST) { lost++; return MOST - 1; }
  const k = points++, a = k * 3, b = k * 2, c = k * 5; A[a] = x; A[a + 1] = y; A[a + 2] = z; N[a] = nx; N[a + 1] = ny; N[a + 2] = nz; S[b] = u; S[b + 1] = v; H[c] = open; H[c + 1] = porous; H[c + 2] = thin; H[c + 3] = tone; H[c + 4] = kind;
  return k;
};
const face = (a: number, b: number, c: number): void => { if (corners + 3 > CORNERS) { lost++; return; } F[corners++] = a; F[corners++] = b; F[corners++] = c; };

/** Height of the sand round the middle of the place. */
type Sand = (x: number, z: number) => number;
/** What lies deeper than this is never seen (m). */
const DEEP = 0.45;

/** A body: its coat, stretched, turned and put where it lies. */
function* layBlock(b: Block, coat: Coat, sand: Sand, level: Level): Generator<undefined, void> {
  const { o, x_, y_, z_, size } = b, n = coat.points, to = new Int32Array(n).fill(-1), over = new Float32Array(n), P = new Float32Array(n * 3), mean = b.shape === "skull" ? size[0] : (size[0] + size[2]) / 2, kind = BODY;
  for (let k = 0; k < n; k++) {
    if (k % 200 === 0 && late()) yield* rest();
    const x = coat.at[k * 3] * size[0], y = coat.at[k * 3 + 1] * size[1], z = coat.at[k * 3 + 2] * size[2], wx = o[0] + x_[0] * x + y_[0] * y + z_[0] * z, wy = o[1] + x_[1] * x + y_[1] * y + z_[1] * z, wz = o[2] + x_[2] * x + y_[2] * y + z_[2] * z;
    P[k * 3] = wx; P[k * 3 + 1] = wy; P[k * 3 + 2] = wz; over[k] = wy - sand(wx, wz);
  }
  const deep = -DEEP * (level > 1 ? 2.5 : 1), { faces } = coat;
  for (let i = 0; i < faces.length; i += 3) {
    const a = faces[i], c = faces[i + 1], d = faces[i + 2]; if (over[a] < deep && over[c] < deep && over[d] < deep) continue;
    if (i % 600 === 0 && late()) yield* rest();
    for (const k of [a, c, d]) if (to[k] < 0) {
      const nx = coat.normal[k * 3] / size[0], ny = coat.normal[k * 3 + 1] / size[1], nz = coat.normal[k * 3 + 2] / size[2], l = 1 / hypot(nx, ny, nz), X = (x_[0] * nx + y_[0] * ny + z_[0] * nz) * l, Y = (x_[1] * nx + y_[1] * ny + z_[1] * nz) * l, Z = (x_[2] * nx + y_[2] * ny + z_[2] * nz) * l;
      to[k] = point(P[k * 3], P[k * 3 + 1], P[k * 3 + 2], X, Y, Z, coat.skin[k * 2] * mean + b.dice * 60, coat.skin[k * 2 + 1] * mean + b.dice * 37, coat.how[k * 3] * grounded(over[k], Y), coat.how[k * 3 + 1], coat.how[k * 3 + 2] * (b.shape === "skull" ? 0.8 : 0.55), b.dice, kind);
    }
    face(to[a], to[c], to[d]);
  }
}
/** How much sky the sand leaves to what stands close over it. */
const grounded = (over: number, ny: number): number => 1 - 0.42 * (1 - smooth(-0.2, 1.6, over)) * (1 - 0.5 * max(0, ny));

const P0 = [0, 0, 0], C = new Float64Array(SIZE), D = new Float64Array(3);
/** A rod at a share of its length: all its numbers in `C` (a smooth line through its points), its direction in `D`. */
function along(r: Rod, t: number): void {
  const q = min(r.n - 1.0001, max(0, t * (r.n - 1))), i = Math.floor(q), f = q - i, { at } = r, o = i * SIZE, p = o + SIZE, a = max(0, i - 1) * SIZE, d = min(r.n - 1, i + 2) * SIZE;
  for (let k = 0; k < SIZE; k++) C[k] = at[o + k] + (at[p + k] - at[o + k]) * f;
  for (let k = 0; k < 3; k++) { const p0 = i ? at[a + k] : 2 * at[o + k] - at[p + k], p1 = at[o + k], p2 = at[p + k], p3 = i + 2 < r.n ? at[d + k] : 2 * at[p + k] - at[o + k]; C[k] = 0.5 * (2 * p1 + (p2 - p0) * f + (2 * p0 - 5 * p1 + 4 * p2 - p3) * f * f + (3 * p1 - p0 - 3 * p2 + p3) * f * f * f); D[k] = 0.5 * (p2 - p0 + 2 * (2 * p0 - 5 * p1 + 4 * p2 - p3) * f + 3 * (3 * p1 - p0 - 3 * p2 + p3) * f * f); }
  const l = hypot(D[0], D[1], D[2]) || 1; D[0] /= l; D[1] /= l; D[2] /= l;
}
/** A rod: ring after ring; round at its ends, or splintered where it has broken, and there one sees into it. */
function layRod(r: Rod, sand: Sand, level: Level): void {
  const thinly = r.part === "iron" || r.part === "rope", sides = ROUND[r.part][level], kind = r.part === "iron" ? IRON : r.part === "rope" ? ROPE : BONE;
  let long = 0; for (let k = 1; k < r.n; k++) long += hypot(r.at[k * SIZE] - r.at[k * SIZE - SIZE], r.at[k * SIZE + 1] - r.at[k * SIZE - SIZE + 1], r.at[k * SIZE + 2] - r.at[k * SIZE - SIZE + 2]);
  const rings = r.part === "rope" ? max(2, Math.round((r.n - 1) * RINGS.rope[level])) : max(2, Math.round(RINGS[r.part][level] * (r.part === "rib" ? min(1, 0.25 + r.n / 30) : 1))), tone = r.dice, u0 = r.dice * 71, rough = level > 1 || thinly ? 0 : 0.05;
  // Rows: how far along, how much of its thickness is left, how far out past the end, how porous.
  const rows: [number, number, number, number][] = [], end = (last: boolean): [number, number, number, number][] => thinly ? [[last ? 1 : 0, 0.02, 0, 0]] : (r.broken & (last ? 2 : 1)) ? [[last ? 1 : 0, 0.98, 1, 0.7], [last ? 1 : 0, 0.62, -0.3, 1], [last ? 1 : 0, 0.02, -0.75, 1]] : level > 1 ? [[last ? 1 : 0, 0.02, 0.45, 0.2]] : [[last ? 1 : 0, 0.80, 0.42, 0.25], [last ? 1 : 0, 0.42, 0.72, 0.35], [last ? 1 : 0, 0.02, 0.80, 0.4]];
  rows.push(...end(false).reverse()); for (let k = 0; k <= rings; k++) rows.push([k / rings, 1, 0, (r.broken & 1 && k < 1) || (r.broken & 2 && k === rings) ? 0.45 : 0]); rows.push(...end(true));
  let before = -1, dry = false;
  rows.forEach(([t, left, out, porous], j) => {
    along(r, t); const last = t > 0.5 ? 1 : -1, [ux, uy, uz] = [C[3], C[4], C[5]];
    // The way in which it is thick: across both.
    let vx = D[1] * uz - D[2] * uy, vy = D[2] * ux - D[0] * uz, vz = D[0] * uy - D[1] * ux; const l = 1 / (hypot(vx, vy, vz) || 1); vx *= l; vy *= l; vz *= l;
    const first = points, a = C[6], b = C[7], c = C[8], torn = out === 1 || out < 0 || (t === 1 && r.broken & 2) || (t === 0 && r.broken & 1); let high = -1e9;
    for (let i = 0; i <= sides; i++) {
      const w = i / sides * 2 * PI + 0.3, cs = cos(w), sn = sin(w), thick = b + (sn > 0 ? c * sn * sn : 0), lump = rough ? 1 + rough * noise(cs * 1.4 + t * long * 0.35 + r.dice * 90, sn * 1.4 + t * long * 0.12, 933) : 1;
      // Where it broke every side of it ends elsewhere.
      const jag = torn ? (out >= 0 ? out * (0.25 + 1.5 * (rand2(i % sides, Math.floor(r.dice * 9999), 934) - 0.25)) * a * 1.3 : out * a) : out * b, e = jag * last, ra = a * left * lump, rb = thick * left * lump;
      const x = C[0] + ux * cs * ra + vx * sn * rb + D[0] * e, y = C[1] + uy * cs * ra + vy * sn * rb + D[1] * e, z = C[2] + uz * cs * ra + vz * sn * rb + D[2] * e;
      let nx = cs / a, ny = sn / thick; const m = 1 / hypot(nx, ny), tip = left < 0.97 ? (out < 0 ? 0.6 : 1 - left) * last : 0; nx *= m; ny *= m; const s = Math.sqrt(max(0, 1 - tip * tip));
      const over = y - sand(x, z), X = (ux * nx + vx * ny) * s + D[0] * tip, Y = (uy * nx + vy * ny) * s + D[1] * tip, Z = (uz * nx + vz * ny) * s + D[2] * tip; high = max(high, over);
      point(x, y, z, X, Y, Z, u0 + t * long + e, i / sides * (a + b) * 3.1, (thinly ? 0.9 : 0.94) * grounded(over, Y) * (out < 0 ? 0.55 : 1), porous, thinly ? 0 : smooth(1.1, 0.35, b) * (0.35 + 0.65 * abs(cs) ** 3), tone, kind);
    }
    if (j && !(dry && high < -DEEP)) for (let i = 0; i < sides; i++) { const p = before + i, q = first + i; face(p, p + 1, q); face(q, p + 1, q + 1); }
    before = first; dry = high < -DEEP;
  });
}
/** Flakes and pieces that have fallen off, all round one of them. */
function layChips(rods: readonly Rod[], sand: Sand, many: number): void {
  const ribs = rods.filter((r) => r.part === "rib" || r.part === "jaw"); if (!ribs.length) return;
  for (let n = 0; n < many; n++) {
    const r = ribs[Math.floor(rand2(n, 1, 935) * ribs.length)], d = (k: number): number => rand2(n, k, 936), a = d(1) * 6.28, far = 0.8 + 5 * d(2) ** 2;
    along(r, r.part === "jaw" ? d(3) : 0.35 + 0.65 * d(3)); let k = 0; if (r.part === "rib") { let low = 1e9; for (let q = 0; q < r.n; q++) { const v = abs(r.at[q * SIZE + 1] - sand(r.at[q * SIZE], r.at[q * SIZE + 2])); if (v < low) { low = v; k = q; } } }
    const x = (r.part === "rib" ? r.at[k * SIZE] : C[0]) + cos(a) * far, z = (r.part === "rib" ? r.at[k * SIZE + 2] : C[2]) + sin(a) * far, y = sand(x, z), long = 0.14 + 0.95 * d(4) ** 4, wide = long * (0.22 + 0.3 * d(5)), thick = wide * (0.25 + 0.3 * d(6)), turn = d(7) * 6.28, c = cos(turn), s = sin(turn), tilt = (d(8) - 0.5) * 0.7, first = points;
    for (const [p, q, h] of [[-1, -0.3, 0], [-0.55, 1, 0.1], [0.7, 0.8, 0], [1, -0.1, 0.2], [0.1, -1, 0], [-0.3, 0.1, 1], [0.45, 0, 0.85]] as const) { const u = p * long * (0.8 + 0.4 * d(9)), v = q * wide, w = h * thick + u * tilt - thick * 0.25, l = 1 / hypot(p * 0.35, q * 0.9, 0.5 + h); point(x + u * c - v * s, y + w, z + u * s + v * c, (p * 0.35 * c - q * 0.9 * s) * l, (0.5 + h) * l, (p * 0.35 * s + q * 0.9 * c) * l, n * 0.37 + u, v + d(10) * 9, 0.75 + 0.25 * h, d(11) < 0.4 ? 0.5 : 0.1, 0.2, d(12), BONE); }
    for (const [p, q, t] of [[0, 1, 5], [1, 2, 5], [2, 6, 5], [2, 3, 6], [3, 4, 6], [4, 0, 5], [4, 5, 6]] as const) face(first + p, first + q, first + t);
  }
}

export interface Lump { geometry: BufferGeometry; ball: Sphere; /** How many metres one step of its numbers is. */ step: number; triangles: number; points: number }
/** All of some bones at one level, as numbers for the graphics card. In small steps. `ball`: where they are and how large, the same at each level. */
export function* build(rods: readonly Rod[], blocks: readonly Block[], ball: Sphere, sand: Sand, level: Level, chips: number): Generator<undefined, Lump> {
  // (What each needs is cut before anything is laid down: nobody else may use the same room meanwhile.)
  const own = new Map<Block, Coat>(); for (const b of blocks) if (!(b.shape === "ear" && level > 1)) own.set(b, yield* coatOf(b.shape, stepOf(b, level)));
  if (!A.length) { A = new Float32Array(MOST * 3); N = new Float32Array(MOST * 3); S = new Float32Array(MOST * 2); H = new Float32Array(MOST * 5); F = new Uint32Array(CORNERS); }
  points = corners = 0; yield* rest();
  for (const b of blocks) { const coat = own.get(b); if (coat) yield* layBlock(b, coat, sand, level); }
  for (const r of rods) { if (r.part === "rope" && level > 1 || r.part === "iron" && level > 2) continue; if (late()) yield* rest(); layRod(r, sand, level); }
  if (level < 1 && chips) { yield* rest(); layChips(rods, sand, chips); }
  yield* rest();
  const n = points, step = ball.radius * 1.02 / 32767, at = new Int16Array(n * 4), normal = new Int8Array(n * 4), skin = new Int16Array(n * 2), how = new Uint8Array(n * 4), { x, y, z } = ball.center, byte = (v: number): number => Math.round(255 * min(1, max(0, v)));
  for (let k = 0; k < n; k++) {
    if (k % 1500 === 1499 && late()) yield* rest();
    const a = k * 3, b = k * 4, c = k * 5; at[b] = (A[a] - x) / step; at[b + 1] = (A[a + 1] - y) / step; at[b + 2] = (A[a + 2] - z) / step; at[b + 3] = 0; normal[b] = N[a] * 127; normal[b + 1] = N[a + 1] * 127; normal[b + 2] = N[a + 2] * 127; normal[b + 3] = 127 * min(1, max(0, H[c + 2]));
    skin[k * 2] = S[k * 2] * 128; skin[k * 2 + 1] = S[k * 2 + 1] * 128; how[b] = byte(H[c]); how[b + 1] = byte(H[c + 1]); how[b + 2] = byte(H[c + 3]); how[b + 3] = H[c + 4] * 64;
  }
  yield* rest();
  const g = new BufferGeometry(), index = n > 65535 ? F.slice(0, corners) : Uint16Array.from(F.subarray(0, corners));
  g.setAttribute("aAt", new BufferAttribute(at, 4)); g.setAttribute("aNormal", new BufferAttribute(normal, 4, true)); g.setAttribute("aSkin", new BufferAttribute(skin, 2)); g.setAttribute("aHow", new BufferAttribute(how, 4, true)); g.setIndex(new BufferAttribute(index, 1));
  return { geometry: g, ball, step, triangles: corners / 3, points: n };
}
export const missed = (): number => lost;
export const ballOf = (list: readonly { x: number; y: number; z: number; r: number }[]): Sphere => {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9; for (const b of list) { x0 = min(x0, b.x - b.r); x1 = max(x1, b.x + b.r); y0 = min(y0, b.y - b.r); y1 = max(y1, b.y + b.r); z0 = min(z0, b.z - b.r); z1 = max(z1, b.z + b.r); }
  const c = new Vector3((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); let r = 0; for (const b of list) r = max(r, hypot(b.x - c.x, b.y - c.y, b.z - c.z) + b.r); return new Sphere(c, r);
};
void P0;

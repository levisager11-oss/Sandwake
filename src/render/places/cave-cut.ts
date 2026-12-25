// Cuts the skin of a cave out of the sums it is made of (world/cave-form.ts): one point in every small cube through which
// the surface runs, moved onto it, and a face for every edge of a cube that goes through it. Cubes are small where one can walk
// and larger on the outside; where two sizes meet the faces close all the same, so there is never a gap.
import { BLOCK, BX, BY, blockOf, LOW, MID } from "../../world/cave-light";
import type { Cave } from "../../world/caves";
import { between } from "../../world/cave-ground";
import { late, rest } from "../../world/steps";

/** The smallest cubes (m), and how many of them go into one of the coarse ones in which the stone was looked for. */
const PER = 4, UNIT = BLOCK / PER, N = BX * PER, H = BY * PER;
/** Room for the points and the corners of one skin. */
const POINTS = 32000, CORNERS = 150000;

export interface Cut {
  /** x, y, z of every point, and the way it faces there. */
  at: Float32Array; normal: Float32Array; points: number;
  /** Corners of the faces, three each: those of the outside and the mouths, and those deep inside. */
  outer: Uint16Array; inner: Uint16Array;
}

/** In small steps. `coarse`: only for those far away. `near`: how close to the hollow, and up to which height, the cubes are the smallest (m). */
export function* cut(cave: Cave, coarse = false, near: readonly [number, number] = [1.25, 2.9]): Generator<void, Cut> {
  const { form } = cave, { light, on, depth } = cave.ground(), size = new Uint8Array(BX * BX * BY).fill(coarse ? 4 : 2);
  // What has been worked out: 0 is not yet. (Nets, not lists that grow: those would now and then have to be sorted in anew, all of them at once.)
  const values = new Float32Array((N + 1) * (N + 1) * (H + 1)), cells = new Uint16Array(values.length);
  const X = (i: number): number => i * UNIT - MID, Y = (j: number): number => j * UNIT + LOW;
  const key = (i: number, j: number, k: number): number => (k * (N + 1) + i) * (H + 1) + j;
  const value = (i: number, j: number, k: number): number => { const o = key(i, j, k); return values[o] || (values[o] = form.rock(X(i), Y(j), X(k)) || 1e-6); };
  const places = new Float32Array(POINTS * 3), ways = new Float32Array(POINTS * 3), deep = new Uint8Array(POINTS);
  let points = 0;

  // Which cubes there are, and how small.
  const busy: number[] = [];
  for (let k = 0; k < BX; k++) {
    for (let i = 0; i < BX; i++) for (let j = 0; j < BY; j++) {
      const o = blockOf(i, j, k), x = (i + 0.5) * BLOCK - MID, y = LOW + (j + 0.5) * BLOCK, z = (k + 0.5) * BLOCK - MID;
      if (late()) yield* rest();
      if (Math.abs(light.near[o]) > 2.6 || y + BLOCK < between(on, x, z) - 0.3) continue;
      busy.push(i, j, k);
      if (!coarse && y < near[1] && form.hollow(x, y, z) < near[0]) size[o] = 1;
    }
  }
  const sizeAt = (i: number, j: number, k: number): number => size[blockOf(i >> 2, j >> 2, k >> 2)];
  const slope = [0, 0, 0];
  const lean = (x: number, y: number, z: number, e: number): number => { const v = form.rock(x, y, z); slope[0] = (form.rock(x + e, y, z) - v) / e; slope[1] = (form.rock(x, y + e, z) - v) / e; slope[2] = (form.rock(x, y, z + e) - v) / e; return v; };
  /** The point of a cube (its lowest corner and its size), made when it is first asked for. */
  function point(i: number, j: number, k: number, s: number): number {
    const o = key(i, j, k);
    if (cells[o]) return cells[o] - 1;
    let x = 0, y = 0, z = 0, n = 0;
    const cross = (a: number, b: number, c: number, d: number, e: number, f: number): void => { const p = value(a, b, c), q = value(d, e, f); if (p < 0 === q < 0) return; const t = p / (p - q); x += a + (d - a) * t; y += b + (e - b) * t; z += c + (f - c) * t; n++; };
    for (const u of [0, s]) for (const v of [0, s]) { cross(i, j + u, k + v, i + s, j + u, k + v); cross(i + u, j, k + v, i + u, j + s, k + v); cross(i + u, j + v, k, i + u, j + v, k + s); }
    if (n) { x /= n; y /= n; z /= n; } else { x = i + s / 2; y = j + s / 2; z = k + s / 2; }
    x = X(x); y = Y(y); z = X(z);
    const cx = X(i + s / 2), cy = Y(j + s / 2), cz = X(k + s / 2), half = s * UNIT * 0.55, clamp = (v: number, m: number): number => Math.min(m + half, Math.max(m - half, v));
    for (let run = 0; run < 2; run++) {
      const v = lean(x, y, z, run ? 0.11 : 0.05), l = slope[0] ** 2 + slope[1] ** 2 + slope[2] ** 2 + 1e-4, t = Math.max(-0.3, Math.min(0.3, v / l));
      x = clamp(x - slope[0] * t, cx); y = clamp(y - slope[1] * t, cy); z = clamp(z - slope[2] * t, cz);
    }
    const l = Math.hypot(slope[0], slope[1], slope[2]) || 1, id = points++, at = id * 3;
    places[at] = x; places[at + 1] = y; places[at + 2] = z; ways[at] = slope[0] / l; ways[at + 1] = slope[1] / l; ways[at + 2] = slope[2] / l;
    // 2: under the sand, 1: deep inside.
    deep[id] = y < between(on, x, z) - 0.32 ? 2 : between(depth, x, z) > 3.2 && form.hollow(x, y, z) < 0.55 ? 1 : 0;
    cells[o] = id + 1;
    return id;
  }

  const outer = new Uint16Array(CORNERS), inner = new Uint16Array(CORNERS), four = [0, 0, 0, 0], sizes = [0, 0, 0, 0], corner = new Int32Array(12);
  let outside = 0, deepest = 0;
  /** The four cubes round an edge, in turn: where they lie beside it. */
  const ROUND = [[-1, -1], [0, -1], [0, 0], [-1, 0]] as const;
  function edge(i: number, j: number, k: number, axis: number, s: number, ci: number, cj: number, ck: number): void {
    const p = value(i, j, k), q = axis === 0 ? value(i + s, j, k) : axis === 1 ? value(i, j + s, k) : value(i, j, k + s);
    if (p < 0 === q < 0) return;
    let mine = -1;
    for (let n = 0; n < 4; n++) {
      const [a, b] = ROUND[n], x = axis === 0 ? i : axis === 1 ? i + b : i + a, y = axis === 0 ? j + a : axis === 1 ? j : j + b, z = axis === 0 ? k + b : axis === 1 ? k + a : k;
      if (x < 0 || y < 0 || z < 0 || x >= N || y >= H || z >= N) return;
      const e = sizeAt(x, y, z);
      if (e < s) return; // (a smaller cube has this edge as well, in pieces)
      sizes[n] = e; corner[n * 3] = x - x % e; corner[n * 3 + 1] = y - y % e; corner[n * 3 + 2] = z - z % e;
      if (mine < 0 && e === s) mine = n;
    }
    // Of those that have it one alone makes the face.
    if (corner[mine * 3] !== ci || corner[mine * 3 + 1] !== cj || corner[mine * 3 + 2] !== ck) return;
    let under = 0, within = 0;
    for (let n = 0; n < 4; n++) { four[n] = point(corner[n * 3], corner[n * 3 + 1], corner[n * 3 + 2], sizes[n]); const d = deep[four[n]]; if (d === 2) under++; else within += d; }
    if (under === 4) return;
    const deepIn = within >= 4 - under, [a, b, c, d] = four;
    // Cut along the shorter way across.
    const far = (m: number, w: number): number => (places[m * 3] - places[w * 3]) ** 2 + (places[m * 3 + 1] - places[w * 3 + 1]) ** 2 + (places[m * 3 + 2] - places[w * 3 + 2]) ** 2, turned = p < 0;
    const face = (u: number, v: number, w: number): void => {
      if (u === v || v === w || u === w) return;
      const to = deepIn ? inner : outer, o = deepIn ? deepest : outside;
      to[o] = u; to[o + 1] = turned ? v : w; to[o + 2] = turned ? w : v;
      if (deepIn) deepest += 3; else outside += 3;
    };
    if (far(a, c) <= far(b, d)) { face(a, b, c); face(a, c, d); } else { face(a, b, d); face(b, c, d); }
  }

  for (let n = 0; n < busy.length; n += 3) {
    const bi = busy[n], bj = busy[n + 1], bk = busy[n + 2], s = size[blockOf(bi, bj, bk)];
    for (let c = 0; c < PER; c += s) for (let a = 0; a < PER; a += s) for (let b = 0; b < PER; b += s) {
      if (late()) yield* rest();
      const i = bi * PER + a, j = bj * PER + b, k = bk * PER + c, sign = value(i, j, k) < 0;
      let same = true;
      for (let q = 1; q < 8 && same; q++) same = value(i + (q & 1) * s, j + (q >> 1 & 1) * s, k + (q >> 2) * s) < 0 === sign;
      if (same) continue;
      for (const u of [0, s]) for (const v of [0, s]) { edge(i, j + u, k + v, 0, s, i, j, k); edge(i + v, j, k + u, 1, s, i, j, k); edge(i + u, j + v, k, 2, s, i, j, k); }
    }
  }
  return { at: places, normal: ways, points, outer: outer.subarray(0, outside), inner: inner.subarray(0, deepest) };
}

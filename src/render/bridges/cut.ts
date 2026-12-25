// Cuts the skin of a bridge or a pillar out of the sums it is made of (world/bridge-form.ts): one point in every small cube through which
// the surface runs, moved onto it, and a face for every edge of a cube that goes through it. Only where one can see it: deep in the wall of the gorge
// it is left open, and where its fillet has run out into the wall as well. The surface is followed from cube to cube: so few of them are looked at, and it has no holes.
import type { Form } from "../../world/bridge-form";
import { late, rest } from "../../world/steps";

/** Side of the small cubes, and how many of them side by side are looked at together first (m). */
const CUBE = 2.7, PER = 4;
/** Deeper in the wall than this there is no skin (m), and where what stands there is farther away than this it is only wall. */
const DEEP = 24, RIM = 15.4;

export interface Skin { at: Float32Array; points: number; faces: Int32Array; corners: number }

let values = new Float32Array(0), cells = new Int32Array(0);
/** Gives the memory back that all of them were worked out in, when there are no more for the time being. */
export function forget(): void { if (values.length) { values = new Float32Array(0); cells = new Int32Array(0); } }
/** In small steps. */
export function* cut(f: Form): Generator<undefined, Skin> {
  const S = CUBE * PER, A = Math.ceil((f.u1 - f.u0) / S) * PER, B = Math.ceil((f.y1 - f.y0) / S) * PER, C = Math.ceil((f.v1 - f.v0) / S) * PER, W = A + 1, H = B + 1, size = W * H * (C + 1);
  if (values.length < size) { values = new Float32Array(size); cells = new Int32Array(size); } else { values.fill(0, 0, size); cells.fill(0, 0, size); }
  yield* rest();
  const value = (a: number, b: number, c: number): number => { const o = (c * H + b) * W + a; return values[o] || (values[o] = f.rock(f.u0 + a * CUBE, f.y0 + b * CUBE, f.v0 + c * CUBE) || 1e-6); };
  let at = new Float32Array(9000), faces = new Int32Array(24000), points = 0, corners = 0;
  const busy: number[] = [], corner = new Float64Array(8), g = [0, 0, 0];
  let line = new Int32Array(30000), ends = 0;
  const add = (i: number, j: number, k: number): void => {
    if (i < 0 || j < 0 || k < 0 || i >= A || j >= B || k >= C) return;
    const o = (k * H + j) * W + i; if (cells[o]) return; cells[o] = -1;
    if (ends === line.length) { const more = new Int32Array(ends * 2); more.set(line); line = more; }
    line[ends++] = o;
  };
  // Large cubes near the surface, and in each a few of the small ones, to begin with.
  for (let c = 0; c < C; c += PER) for (let b = 0; b < B; b += PER) for (let a = 0; a < A; a += PER) {
    if (late()) yield* rest();
    if (Math.abs(f.rock(f.u0 + (a + PER / 2) * CUBE, f.y0 + (b + PER / 2) * CUBE, f.v0 + (c + PER / 2) * CUBE)) < S * 0.87 + 2 && f.told.wall > -DEEP) for (let n = 0; n < 8; n++) add(a + (n & 1) * 2 + 1, b + (n >> 1 & 1) * 2 + 1, c + (n >> 2) * 2 + 1);
  }
  for (let at0 = 0; at0 < ends; at0++) {
    if (at0 % 8 === 0 && late()) yield* rest();
    const o = line[at0], i = o % W, j = Math.floor(o / W) % H, k = Math.floor(o / W / H);
    let under = 0; for (let n = 0; n < 8; n++) if ((corner[n] = value(i + (n & 1), j + (n >> 1 & 1), k + (n >> 2))) < 0) under++;
    if (under === 0 || under === 8) continue;
    let x = 0, h = 0, z = 0, n = 0;
    for (let e = 0; e < 8; e++) for (const bit of [1, 2, 4]) { if (e & bit) continue; const p = corner[e], q = corner[e | bit]; if (p < 0 === q < 0) continue; const t = p / (p - q); x += (e & 1) + (bit === 1 ? t : 0); h += (e >> 1 & 1) + (bit === 2 ? t : 0); z += (e >> 2) + (bit === 4 ? t : 0); n++; }
    x /= n; h /= n; z /= n;
    const pu = f.u0 + (i + x) * CUBE, py = f.y0 + (j + h) * CUBE, pv = f.v0 + (k + z) * CUBE, off = f.rock(pu, py, pv); if (f.told.wall < -DEEP || f.told.bare > RIM) continue;
    // Onto the surface, along the slope of the sums in this cube.
    for (let m = 0; m < 3; m++) { const bit = 1 << m; let s = 0; for (let e = 0; e < 8; e++) if (!(e & bit)) s += corner[e | bit] - corner[e]; g[m] = s / 4 / CUBE; }
    const l = g[0] ** 2 + g[1] ** 2 + g[2] ** 2 + 0.05, t = Math.max(-1, Math.min(1, off / l / CUBE)), keep = (p: number): number => Math.max(-0.1, Math.min(1.1, p));
    if (points * 3 + 3 > at.length) { const more = new Float32Array(at.length * 2); more.set(at); at = more; }
    at[points * 3] = f.u0 + (i + keep(x - g[0] * t)) * CUBE; at[points * 3 + 1] = f.y0 + (j + keep(h - g[1] * t)) * CUBE; at[points * 3 + 2] = f.v0 + (k + keep(z - g[2] * t)) * CUBE;
    cells[o] = ++points; busy.push(i, j, k);
    // On through each side in which it can be seen.
    for (let m = 0; m < 3; m++) for (const way of [0, 1]) { const bit = 1 << m, p = bit === 1 ? 2 : 1, q = bit === 4 ? 2 : 4, e = way ? bit : 0, s = corner[e] < 0; if (corner[e | p] < 0 !== s || corner[e | q] < 0 !== s || corner[e | p | q] < 0 !== s) add(i + (m === 0 ? way * 2 - 1 : 0), j + (m === 1 ? way * 2 - 1 : 0), k + (m === 2 ? way * 2 - 1 : 0)); }
  }
  const far = (p: number, q: number): number => (at[p * 3] - at[q * 3]) ** 2 + (at[p * 3 + 1] - at[q * 3 + 1]) ** 2 + (at[p * 3 + 2] - at[q * 3 + 2]) ** 2, X = [1, W, W * H];
  for (let n = 0; n < busy.length; n += 3) {
    if (n % 300 === 0 && late()) yield* rest();
    const i = busy[n], j = busy[n + 1], k = busy[n + 2], o = (k * H + j) * W + i, p = value(i, j, k), w = [i, j, k];
    for (let m = 0; m < 3; m++) {
      // The edge from this cube's lowest corner, and the four cubes round it.
      const m1 = (m + 1) % 3, m2 = (m + 2) % 3; if (!w[m1] || !w[m2]) continue;
      const q = values[o + X[m]]; if (p < 0 === q < 0) continue;
      const a = cells[o] - 1, b = cells[o - X[m1]] - 1, c = cells[o - X[m1] - X[m2]] - 1, d = cells[o - X[m2]] - 1; if (b < 0 || c < 0 || d < 0) continue;
      if (corners + 6 > faces.length) { const more = new Int32Array(faces.length * 2); more.set(faces); faces = more; }
      const put = (r: number, s: number, t: number): void => { faces[corners] = r; faces[corners + 1] = p < 0 ? s : t; faces[corners + 2] = p < 0 ? t : s; corners += 3; };
      if (far(a, c) <= far(b, d)) { put(a, b, c); put(a, c, d); } else { put(a, b, d); put(b, c, d); }
    }
  }
  return { at, points, faces, corners };
}

// Cuts the skin of a bone out of the sum it is made of (world/bones-shape.ts): one point in every small cube through which the surface runs, moved onto it, and a face for every
// edge of a cube that goes through it. Each form is cut once in each of its levels, and then laid down as often as it is needed.
import { late, rest } from "../../world/steps";
import type { Shape } from "../../world/bones-shape";

export interface Skin {
  points: number;
  /** Places and ways out, in the bone's own space; and how much of the sky is left there, 0 to 1, as far as the bone itself hides it. */
  at: Float32Array; normal: Float32Array; open: Float32Array;
  faces: Uint32Array;
}
/** Cubes side by side that are looked at together first. */
const PER = 4;

/** In small steps. `cube`: the side of the small cubes; `fat`: the skin lies so far out (what is thinner than a cube would fall apart); `rough`: how uneven it is there; `reach`: how far something hides the sky. */
export function* cut(s: Shape, cube: number, fat: number, reach: number, rough: (x: number, y: number, z: number) => number = () => 0): Generator<undefined, Skin> {
  const A = Math.ceil(2 * s.x / cube / PER) * PER + PER, B = Math.ceil((s.y[1] - s.y[0]) / cube / PER) * PER + PER, C = Math.ceil((s.z[1] - s.z[0]) / cube / PER) * PER + PER, W = A + 1, H = B + 1;
  const x0 = -A * cube / 2, y0 = (s.y[0] + s.y[1] - B * cube) / 2, z0 = (s.z[0] + s.z[1] - C * cube) / 2, f = (x: number, y: number, z: number): number => s.at(x, y, z) - fat + rough(x, y, z), values = new Float32Array(W * H * (C + 1)).fill(1), cells = new Int32Array(W * H * (C + 1)).fill(-1);
  yield* rest();
  // Large cubes first: far from the surface nothing is looked at.
  const wide = PER * cube, near: number[] = [], done = new Uint8Array(values.length);
  for (let c = 0; c < C; c += PER) for (let b = 0; b < B; b += PER) for (let a = 0; a < A; a += PER) {
    if (late()) yield* rest();
    const d = f(x0 + (a + PER / 2) * cube, y0 + (b + PER / 2) * cube, z0 + (c + PER / 2) * cube);
    if (Math.abs(d) < wide * 1.25) { near.push(a, b, c); continue; }
    if (d < 0) for (let k = c; k <= c + PER; k++) for (let j = b; j <= b + PER; j++) for (let i = a; i <= a + PER; i++) { const o = (k * H + j) * W + i; if (!done[o]) values[o] = -1; }
  }
  for (let n = 0; n < near.length; n += 3) for (let k = near[n + 2]; k <= near[n + 2] + PER; k++) {
    if (late()) yield* rest();
    for (let j = near[n + 1]; j <= near[n + 1] + PER; j++) for (let i = near[n]; i <= near[n] + PER; i++) { const o = (k * H + j) * W + i; if (!done[o]) { done[o] = 1; values[o] = f(x0 + i * cube, y0 + j * cube, z0 + k * cube) || 1e-6; } }
  }
  // (Kept in numbers of a fixed size from the beginning: turning a long list into them afterwards would be one long step.)
  let at = new Float32Array(9000), normal = new Float32Array(9000), open = new Float32Array(3000), faces = new Uint32Array(36000), points = 0, corners = 0; const more = <T extends Float32Array | Uint32Array>(a: T): T => { const b = new (a.constructor as new (n: number) => T)(a.length * 2); b.set(a); return b; };
  const corner = [0, 0, 0, 0, 0, 0, 0, 0], X = [1, W, W * H];
  for (let n = 0; n < near.length; n += 3) for (let k = near[n + 2]; k < near[n + 2] + PER; k++) for (let j = near[n + 1]; j < near[n + 1] + PER; j++) for (let i = near[n]; i < near[n] + PER; i++) {
    const o = (k * H + j) * W + i; let under = 0;
    for (let q = 0; q < 8; q++) if ((corner[q] = values[o + (q & 1) + (q >> 1 & 1) * W + (q >> 2) * W * H]) < 0) under++;
    if (under === 0 || under === 8) continue;
    if (late()) yield* rest();
    let x = 0, y = 0, z = 0, many = 0;
    for (let e = 0; e < 8; e++) for (const bit of [1, 2, 4]) { if (e & bit) continue; const p = corner[e], q = corner[e | bit]; if (p < 0 === q < 0) continue; const t = p / (p - q); x += (e & 1) + (bit === 1 ? t : 0); y += (e >> 1 & 1) + (bit === 2 ? t : 0); z += (e >> 2) + (bit === 4 ? t : 0); many++; }
    let px = x0 + (i + x / many) * cube, py = y0 + (j + y / many) * cube, pz = z0 + (k + z / many) * cube, nx = 0, ny = 0, nz = 0;
    const e = cube * 0.30, lx = x0 + i * cube, ly = y0 + j * cube, lz = z0 + k * cube, keep = (v: number, low: number): number => Math.min(low + cube * 1.1, Math.max(low - cube * 0.1, v));
    for (let run = 0; run < 2; run++) {
      nx = f(px + e, py, pz) - f(px - e, py, pz); ny = f(px, py + e, pz) - f(px, py - e, pz); nz = f(px, py, pz + e) - f(px, py, pz - e); const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
      if (run) break;
      const d = Math.max(-cube, Math.min(cube, f(px, py, pz) / Math.max(0.5, l / (2 * e)))); px = keep(px - nx * d, lx); py = keep(py - ny * d, ly); pz = keep(pz - nz * d, lz);
    }
    // How much of it is hidden by the bone itself: looked at along the way out, nearer and farther.
    let shut = 0; for (const h of [0.12, 0.3, 0.62, 1]) shut += Math.max(0, 1 - s.at(px + nx * h * reach, py + ny * h * reach, pz + nz * h * reach) / (h * reach)) * 0.25;
    if (points * 3 + 3 > at.length) { at = more(at); normal = more(normal); open = more(open); }
    const q = points * 3; at[q] = px; at[q + 1] = py; at[q + 2] = pz; normal[q] = nx; normal[q + 1] = ny; normal[q + 2] = nz; open[points] = Math.max(0, 1 - shut * 1.15); cells[o] = points++;
  }
  const far = (p: number, q: number): number => (at[p * 3] - at[q * 3]) ** 2 + (at[p * 3 + 1] - at[q * 3 + 1]) ** 2 + (at[p * 3 + 2] - at[q * 3 + 2]) ** 2;
  for (let n = 0; n < near.length; n += 3) for (let k = near[n + 2]; k < near[n + 2] + PER; k++) for (let j = near[n + 1]; j < near[n + 1] + PER; j++) for (let i = near[n]; i < near[n] + PER; i++) {
    const o = (k * H + j) * W + i; if (cells[o] < 0) continue; if (late()) yield* rest();
    const p = values[o], w = [i, j, k];
    for (let m = 0; m < 3; m++) {
      const m1 = (m + 1) % 3, m2 = (m + 2) % 3; if (!w[m1] || !w[m2]) continue;
      if (p < 0 === values[o + X[m]] < 0) continue;
      const a = cells[o], b = cells[o - X[m1]], c = cells[o - X[m1] - X[m2]], d = cells[o - X[m2]]; if (b < 0 || c < 0 || d < 0) continue;
      if (corners + 6 > faces.length) faces = more(faces);
      const put = (r: number, q: number, t: number): void => { faces[corners] = r; faces[corners + 1] = p < 0 ? q : t; faces[corners + 2] = p < 0 ? t : q; corners += 3; };
      if (far(a, c) <= far(b, d)) { put(a, b, c); put(a, c, d); } else { put(a, b, d); put(b, c, d); }
    }
  }
  yield* rest();
  return { points, at: at.slice(0, points * 3), normal: normal.slice(0, points * 3), open: open.slice(0, points), faces: faces.slice(0, corners) };
}

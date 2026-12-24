// Works out where the graphics card draws the surface of a rock: the same sums as in the vertex shader of
// src/render/rocks/stone.ts, from the same buffers.
import type { InstancedBufferGeometry, Mesh, ShaderMaterial } from "three";
import { LEVELS } from "../src/render/rocks/forms";
import { GLIDE } from "../src/render/rocks/stone";

type P = [number, number, number];
export type Stone = Mesh<InstancedBufferGeometry, ShaderMaterial>;
const half = (h: number): number => { const e = h >> 10 & 31, f = h & 1023; return (h & 32768 ? -1 : 1) * (e ? 2 ** (e - 15) * (1 + f / 1024) : 2 ** -14 * f / 1024); };
const clamp = (v: number): number => Math.min(1, Math.max(0, v));

/** The patches a mesh draws now: slot, size, column and row of each. */
export const patchesOf = (m: Stone): Uint16Array => (m.geometry.getAttribute("aPatch").array as Uint16Array).slice(0, (m.visible ? m.geometry.instanceCount : 0) * 4);

/** All triangles of a patch, seen from an eye. */
export function drawn(mesh: Stone, patch: ArrayLike<number>, eye: P): P[][] {
  const [slot, level, a, b] = [patch[0], patch[1], patch[2], patch[3]], u = mesh.material.uniforms, T = u.uStands.value.image.data as Float32Array, o = slot * 24, forms = u.uForms.value.image, D = forms.data as Uint16Array, W = forms.width as number, H = forms.height as number, layer = T[o + 10] * W * H, sized = T[o + 11] * u.uNear.value * 2 ** level;
  const texel = (x: number, y: number, c: number): number => half(D[(layer + Math.min(H - 1, y) * W + x % W) * 2 + c]);
  const at = (x: number, y: number): P => {
    const i = Math.floor(x), j = Math.floor(y), f = x - i, g = y - j, read = (c: number): number => (texel(i, j, c) * (1 - f) + texel(i + 1, j, c) * f) * (1 - g) + (texel(i, j + 1, c) * (1 - f) + texel(i + 1, j + 1, c) * f) * g;
    const r = read(0), h = read(1), t = x / W * 6.283185307, c = Math.cos(t) * r, s = Math.sin(t) * r;
    return [T[o] + T[o + 4] * c + T[o + 5] * s + T[o + 8] * h * h, T[o + 2] + h * T[o + 3] - (1 - T[o + 13]) * T[o + 3] * 1.05, T[o + 1] + T[o + 6] * c + T[o + 7] * s + T[o + 9] * h * h];
  };
  const place = mesh.geometry.getAttribute("position"), points: P[] = [];
  for (let i = 0; i < place.count; i++) {
    let x = a + place.getX(i) * 2 ** level, y = b + place.getY(i) * 2 ** level, p = at(x, y), k = 1;
    for (let n = 1; n < 3 && k === 1 && (n === 1 || level < LEVELS - 1); n++) {
      const wide = 2 ** level * n;
      k = clamp((Math.hypot(p[0] - eye[0], p[1] - eye[1], p[2] - eye[2]) / (sized * n) - GLIDE[0]) / (GLIDE[1] - GLIDE[0]));
      if (k > 0) { x -= Math.floor(x / wide + 0.5) % 2 * wide * k; y -= Math.floor(y / wide + 0.5) % 2 * wide * k; p = at(x, y); }
    }
    points.push(p);
  }
  const index = mesh.geometry.index!, out: P[][] = [];
  for (let i = 0; i < index.count; i += 3) out.push([points[index.getX(i)], points[index.getX(i + 1)], points[index.getX(i + 2)]]);
  return out;
}

const minus = (a: P, b: P): P => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], dot = (a: P, b: P): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
function toTriangle(p: P, a: P, b: P, c: P): number {
  const ab = minus(b, a), ac = minus(c, a), ap = minus(p, a), d1 = dot(ab, ap), d2 = dot(ac, ap);
  let v = 0, w = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const bp = minus(p, b), cp = minus(p, c), d3 = dot(ab, bp), d4 = dot(ac, bp), d5 = dot(ab, cp), d6 = dot(ac, cp), vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3 || 1);
    else if (d6 >= 0 && d5 <= d6) w = 1;
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6 || 1);
    else if (va <= 0 && d4 >= d3 && d5 >= d6) { w = (d4 - d3) / (d4 - d3 + d5 - d6 || 1); v = 1 - w; }
    else { const q = 1 / (va + vb + vc || 1); v = vb * q; w = vc * q; }
  }
  return Math.hypot(ap[0] - ab[0] * v - ac[0] * w, ap[1] - ab[1] * v - ac[1] * w, ap[2] - ab[2] * v - ac[2] * w);
}
/** How far one surface lies from another one at most, in radians as seen from the eye. */
export function apart(one: readonly P[][], other: readonly P[][], eye: P): number {
  let most = 0;
  for (const [a, b, c] of one) {
    if (Math.min(Math.hypot(...minus(a, b)), Math.hypot(...minus(b, c)), Math.hypot(...minus(c, a))) < 1e-3) continue; // folded to a line
    const p: P = [a[0] * 0.4 + b[0] * 0.33 + c[0] * 0.27, a[1] * 0.4 + b[1] * 0.33 + c[1] * 0.27, a[2] * 0.4 + b[2] * 0.33 + c[2] * 0.27], far = Math.hypot(...minus(p, eye));
    let least = Infinity;
    for (const t of other) { least = Math.min(least, toTriangle(p, t[0], t[1], t[2])); if (least / far <= most) break; }
    most = Math.max(most, least / far);
  }
  return most;
}

// Smooth noise that is the same on every device and at any distance from the start.

/** A whole number for a grid point, evenly spread over 32 bits. */
export function hash2(i: number, j: number, seed: number): number {
  let h = Math.imul(i | 0, 0x27d4eb2d) ^ Math.imul(j | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1);
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** 0 to 1 for a grid point. */
export const rand2 = (i: number, j: number, seed: number): number => hash2(i, j, seed) / 4294967296;

// Sixteen directions, so that no line of the grid shows.
const GX = new Float64Array(16), GZ = new Float64Array(16);
for (let i = 0; i < 16; i++) { const a = (i + 0.37) * Math.PI / 8; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); }

/** Gradient noise, about -1 to 1, smooth in its second derivative. */
export function noise(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z);
  const u = x - i, v = z - j;
  const a = hash2(i, j, seed) & 15, b = hash2(i + 1, j, seed) & 15;
  const c = hash2(i, j + 1, seed) & 15, d = hash2(i + 1, j + 1, seed) & 15;
  const na = GX[a] * u + GZ[a] * v, nb = GX[b] * (u - 1) + GZ[b] * v;
  const nc = GX[c] * u + GZ[c] * (v - 1), nd = GX[d] * (u - 1) + GZ[d] * (v - 1);
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const top = na + (nb - na) * su;
  return (top + (nc + (nd - nc) * su - top) * sv) * 1.45;
}

/** The slope of the last `sloped` noise. */
export let du = 0, dv = 0;
/** The same noise as `noise`, and how it changes along both axes, left in `du` and `dv`. */
export function sloped(x: number, z: number, seed: number): number {
  const i = Math.floor(x), j = Math.floor(z);
  const u = x - i, v = z - j;
  const a = hash2(i, j, seed) & 15, b = hash2(i + 1, j, seed) & 15;
  const c = hash2(i, j + 1, seed) & 15, d = hash2(i + 1, j + 1, seed) & 15;
  const na = GX[a] * u + GZ[a] * v, nb = GX[b] * (u - 1) + GZ[b] * v;
  const nc = GX[c] * u + GZ[c] * (v - 1), nd = GX[d] * (u - 1) + GZ[d] * (v - 1);
  const su = u * u * u * (u * (u * 6 - 15) + 10), sv = v * v * v * (v * (v * 6 - 15) + 10);
  const tu = 30 * u * u * (u * (u - 2) + 1), tv = 30 * v * v * (v * (v - 2) + 1);
  const top = na + (nb - na) * su, low = nc + (nd - nc) * su;
  const gx0 = GX[a] + (GX[b] - GX[a]) * su + (nb - na) * tu, gx1 = GX[c] + (GX[d] - GX[c]) * su + (nd - nc) * tu;
  const gz0 = GZ[a] + (GZ[b] - GZ[a]) * su, gz1 = GZ[c] + (GZ[d] - GZ[c]) * su;
  du = (gx0 + (gx1 - gx0) * sv) * 1.45;
  dv = (gz0 + (gz1 - gz0) * sv + (low - top) * tv) * 1.45;
  return (top + (low - top) * sv) * 1.45;
}

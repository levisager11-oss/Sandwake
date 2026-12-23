// The dune sea: one height for every place, worked out from nothing but the coordinates.
//
// Real dunes are lopsided. The wind pushes sand up a long gentle slope to a sharp crest, and
// behind it the sand slides down at the steepest angle it can hold, about 32 degrees. Every dune
// here has that shape, whatever its height, so the light always falls on them as it does on real ones.
//
// The picture draws the same dunes with a copy of this file in shader language
// (src/render/dunes.glsl.ts). Change one, change the other: dev/landscape.html?check compares them.
import { hash2, noise } from "./noise";

const DEG = Math.PI / 180;
/** Where the steady wind blows to (unit length). */
export const WIND = { x: Math.cos(28 * DEG), z: Math.sin(28 * DEG) };
/** How hard the steady wind blows (m/s). */
export const WIND_SPEED = 6;
/** The steepest slope sand holds, as rise over run. */
const REPOSE = 0.61;

const smooth = (a: number, b: number, x: number): number => {
  const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a);
  return t * t * (3 - 2 * t);
};

/** The larger of two heights with a soft join `k` metres wide, sharper where one of them runs out. */
function join(a: number, b: number, k: number): number {
  const d = Math.abs(a - b);
  const m = a > b ? a : b;
  k = Math.min(k, a + b - m);
  if (d >= k) return m;
  const q = k - d;
  return m + q * q / (4 * k);
}

const GX = new Float64Array(16), GZ = new Float64Array(16);
for (let i = 0; i < 16; i++) { const a = (i + 0.37) * Math.PI / 8; GX[i] = Math.cos(a); GZ[i] = Math.sin(a); }

/** The slope of the last `sloped` noise. */
let du = 0, dv = 0;
/** The same noise as `noise`, and how it changes along both axes, left in `du` and `dv`. */
function sloped(x: number, z: number, seed: number): number {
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

/**
 * One dune cut along the wind. `t` runs from 0 at its upwind foot over the crest to 1 at the foot
 * of the slip face, `lee` is the part of it the slip face takes, `h` the height of the crest.
 */
function dune(t: number, lee: number, h: number): number {
  const crest = 1 - lee;
  if (t < crest) {
    // Upwind: lies flat at first, steepest halfway, rounds off a little to the crest.
    const u = t / crest;
    return h * u * u * (2.32 - 1.32 * u);
  }
  // The slip face: straight, with a soft foot.
  const u = (t - crest) / lee;
  return h * (u < 0.86 ? 1 - u * 1.075 : (1 - u) * (1 - u) * 3.8418);
}

/** Share of a dune its slip face takes. Low dunes are too small for one: their lee side is just round. */
const soft = (share: number, least: number): number => Math.sqrt(share * share + least * least);

const L1 = 300, L2 = 540, L3 = 58;
const R2 = { x: Math.cos(71 * DEG), z: Math.sin(71 * DEG) };
const R3 = { x: Math.cos(41 * DEG), z: Math.sin(41 * DEG) };
/** Side of the squares in which rows of dunes end or split, and of those with a great dune. */
const SPLIT = 1500, GREAT = 2900;

/** Height of the sand (m), about 0 to 170. */
export function height(x: number, z: number): number {
  // The land under the dunes: hills of sand kilometres wide.
  const land = 30 + 22 * noise(x / 3900, z / 3900, 11) + 10 * noise(x / 1450, z / 1450, 12);

  const s = x * WIND.x + z * WIND.z, c = z * WIND.x - x * WIND.z;

  // The main rows. `p` counts dunes downwind, (pc, ps) is how fast it does across and along the wind.
  let p = s / L1, ps = 1 / L1, pc = 0;
  // They wind about as a whole ...
  let n = sloped(c / 760, s / 1250, 21);
  p += 0.95 * n; pc += 0.95 / 760 * du; ps += 0.95 / 1250 * dv;
  // ... here and there a row ends or splits in two (the count goes up by one around one point and
  // down by one around another) ...
  let whole = 1;
  {
    const i = Math.floor(c / SPLIT), j = Math.floor(s / SPLIT);
    const h = hash2(i, j, 51);
    const half = 110 + (h & 255) * 0.6;
    const c0 = (i + 0.5 + ((h >>> 8 & 255) / 255 - 0.5) * 0.12) * SPLIT, s0 = (j + 0.5 + ((h >>> 16 & 255) / 255 - 0.5) * 0.12) * SPLIT;
    const x1 = c - c0 + half, x2 = c - c0 - half, y = s - s0;
    const r = Math.hypot(c - c0, y);
    if (r < SPLIT * 0.43) {
      const w = 1 - smooth(half * 1.05, SPLIT * 0.43, r);
      const turn = (h >>> 24 & 1 ? 1 : -1) / (2 * Math.PI);
      const a = (Math.atan2(y, -x1) - Math.atan2(y, -x2)) * turn;
      p += a * w;
      const q1 = 1 / (x1 * x1 + y * y + 30), q2 = 1 / (x2 * x2 + y * y + 30);
      const t = (r - half * 1.05) / (SPLIT * 0.43 - half * 1.05);
      const dw = t > 0 && t < 1 ? -6 * t * (1 - t) / (SPLIT * 0.43 - half * 1.05) / r : 0;
      pc += (y * q1 - y * q2) * turn * w + a * dw * (c - c0);
      ps += (-x1 * q1 + x2 * q2) * turn * w + a * dw * y;
      whole = smooth(10, 150, Math.sqrt(Math.min(x1 * x1, x2 * x2) + y * y));
    }
  }
  const far = 1 / Math.sqrt(pc * pc + ps * ps + 0.4 / (L1 * L1));
  // ... and each one is a chain of arcs whose horns point downwind.
  n = sloped(c / 250, s / 700, 22);
  // (In places the horns are long, elsewhere the crest runs on almost straight.)
  const horns = 0.6 + 0.4 * noise(c / 1300, s / 1500, 25);
  p += horns * Math.sqrt(n * n + 0.05);
  // How fast the count goes up straight across the crest. Taken a little too fast at the horns, so
  // that the slip faces run out gently there instead of folding over.
  const ac = horns / 250 * du, as = horns / 700 * dv, turn = 2 * n / Math.sqrt(n * n + 0.12);
  const run = Math.sqrt(pc * pc + ps * ps + ac * ac + as * as + (pc * ac + ps * as) * turn);
  // Tall where the rows lie far apart, low where they crowd, gone where the sand runs out.
  const plenty = noise(x / 1100, z / 1100, 23), wave = noise(c / 230, s / 260, 24);
  const steep = 0.135 * smooth(-0.55, 0.2, plenty + 0.35 * wave) * (0.74 + 0.3 * wave) * whole;
  const h1 = steep * far;
  const lee1 = Math.min(0.6, soft(h1 * run / REPOSE, 0.013)), t1 = p - Math.floor(p);
  let h = dune(t1, lee1, h1);
  // Where small dunes find a gentle slope to ride on: never on a slip face.
  let calm = smooth(0.02, 0.2, t1) * (1 - smooth(1 - lee1 - 0.34, 1 - lee1 - 0.08, t1));

  // Here and there longer, higher dunes from the season when the wind blows from elsewhere. They
  // run across the rows, so the crests meet, overlap and make a net.
  const cross = smooth(0.02, 0.62, noise(x / 1700, z / 1700, 31));
  if (cross > 0.004) {
    const s2 = x * R2.x + z * R2.z, c2 = z * R2.x - x * R2.z;
    n = sloped(c2 / 620, s2 / 1500, 32);
    const p2 = s2 / L2 + 0.7 * n, q1 = 0.7 / 620 * du, q2 = 1 / L2 + 0.7 / 1500 * dv;
    const run2 = Math.sqrt(q1 * q1 + q2 * q2);
    const h2 = cross * (0.115 + 0.035 * noise(c2 / 340, s2 / 420, 33)) / Math.sqrt(run2 * run2 + 0.4 / (L2 * L2));
    const lee2 = soft(h2 * run2 / REPOSE, 0.008), t2 = p2 - Math.floor(p2), d2 = dune(t2, lee2, h2);
    calm *= 1 - smooth(0, 1.5, d2) * smooth(-4, 0, d2 - h) * smooth(1 - lee2 - 0.12, 1 - lee2 - 0.02, t2);
    h = join(h, d2, 6);
  }

  // Great dunes: winds from all sides pile them up to a peak from which sharp arms wind down.
  // They stand far apart, so that you know where you are.
  const i = Math.floor(x / GREAT), j = Math.floor(z / GREAT);
  const r1 = hash2(i, j, 61);
  if ((r1 & 7) < 5) {
    const r2 = hash2(i, j, 62);
    const top = 78 + (r1 >>> 3 & 255) * 0.17, reach = top * (4.4 + (r1 >>> 11 & 255) * 0.004);
    const free = GREAT / 2 - reach - 60;
    const dx = x - (i + 0.5) * GREAT - ((r2 & 1023) / 511.5 - 1) * free, dz = z - (j + 0.5) * GREAT - ((r2 >>> 10 & 1023) / 511.5 - 1) * free;
    const r = Math.sqrt(dx * dx + dz * dz);
    if (r < reach + 60) {
      const star = great(dx, dz, r, top, reach, r1 >>> 19 & 63, r2 >>> 20);
      calm *= 1 - smooth(0, 1.5, star) * smooth(-5, 0, star - h);
      h = join(h, star, 7);
    }
  }

  // Small dunes, a few metres high.
  const s3 = x * R3.x + z * R3.z, c3 = z * R3.x - x * R3.z;
  const small = 0.066 * calm * smooth(-0.1, 0.6, noise(c3 / 150, s3 / 110, 41));
  if (small > 0.001) {
    n = sloped(c3 / 95, s3 / 230, 42);
    const p3 = s3 / L3 + 0.8 * n, q1 = 0.8 / 95 * du, q2 = 1 / L3 + 0.8 / 230 * dv;
    const run3 = Math.sqrt(q1 * q1 + q2 * q2);
    const h3 = small / Math.sqrt(run3 * run3 + 1 / (4 * L3 * L3));
    h += dune(p3 - Math.floor(p3), soft(h3 * run3 / REPOSE, 0.05), h3);
  }
  return land + h + 1.6 * wave;
}

const CX = new Float64Array(64), CZ = new Float64Array(64);
for (let i = 0; i < 64; i++) { CX[i] = Math.cos(i * Math.PI / 32); CZ[i] = Math.sin(i * Math.PI / 32); }

/** A star-shaped dune round the zero point: `top` metres high, its arms `reach` metres long. */
function great(x: number, z: number, r: number, top: number, reach: number, turned: number, dice: number): number {
  // The arms curl: the further out, the more they are turned.
  const twist = ((dice & 15) / 7.5 - 1) * 0.9 / reach;
  const curl = twist * r + 0.34 * sloped(x / 260 + (dice & 255), z / 260, 63);
  const gx = twist * x / (r + 1) + 0.34 / 260 * du, gz = twist * z / (r + 1) + 0.34 / 260 * dv;
  const cc = 1 - curl * curl * (0.5 - curl * curl / 24), cs = curl * (1 - curl * curl * (1 / 6 - curl * curl / 120));
  const ux = x * cc - z * cs, uz = x * cs + z * cc, vx = gx * cc - gz * cs, vz = gx * cs + gz * cc;
  const arms = 3 + (dice >>> 8 & 1), gap = 64 / arms;
  let h = 0;
  for (let a = 0; a < arms; a++) {
    const d = turned + Math.floor(a * gap + ((dice >>> (a * 2) & 3) - 1.5) * 2.6 + 64) & 63;
    const along = ux * CX[d] + uz * CZ[d], across = uz * CX[d] - ux * CZ[d];
    const far = along / (reach * (a === 0 ? 1 : 0.72 + (dice >>> (a + 2) & 3) * 0.09));
    if (far >= 1) continue;
    const f = far > 0 ? 1 - far : 1;
    const crest = top * f * (0.45 + 0.55 * f) + (far > 0 ? 0 : along * 0.42);
    if (crest <= 0) continue;
    // The curling squeezes the sides together: measured square to the crest they stay as steep as sand allows.
    const e = along * vx - CZ[d], f2 = along * vz + CX[d], squeeze = Math.sqrt(e * e + f2 * f2);
    const u = Math.abs(across) * (across > 0 ? 0.57 : 0.42) / (squeeze * crest);
    const side = u < 0.8 ? crest * (1 - u) : u < 1.2 ? crest * (1.2 - u) * (1.2 - u) * 1.25 : 0;
    h = join(h, side, 3);
  }
  return h;
}

/** Slope of the sand at a place: rise along x and along z, written into `out`. */
export function slopeAt(x: number, z: number, out: { x: number; z: number }, e = 0.5): { x: number; z: number } {
  out.x = (height(x + e, z) - height(x - e, z)) / (2 * e);
  out.z = (height(x, z + e) - height(x, z - e)) / (2 * e);
  return out;
}

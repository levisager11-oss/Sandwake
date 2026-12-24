// The dune sea: one height for every place, worked out from nothing but the coordinates.
//
// Real dunes are lopsided. The wind pushes sand up a long gentle slope to a sharp crest, and
// behind it the sand slides down at the steepest angle it can hold, about 32 degrees. Every dune
// here has that shape, whatever its height, so the light always falls on them as it does on real ones.
// The great rows stand 60 to 130 m above their valleys, the giants 250 to 350 m.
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

const L1 = 1040, L2 = 360, L3 = 58, L4 = 172;
const R2 = { x: Math.cos(66 * DEG), z: Math.sin(66 * DEG) };
const R3 = { x: Math.cos(41 * DEG), z: Math.sin(41 * DEG) };
const R4 = { x: Math.cos(12 * DEG), z: Math.sin(12 * DEG) };
/** Side of the squares in which rows of dunes end or split, and of those with a giant dune. */
const SPLIT = 5200, GREAT = 6600;

// What the last call of `height` found out about the place besides its height, see `groundAt`.
let floorHere = 0, panHere = 0;

/** Height of the sand (m), about 0 to 420. */
export function height(x: number, z: number): number {
  const s = x * WIND.x + z * WIND.z, c = z * WIND.x - x * WIND.z;
  // The land under the dunes: kilometres wide, and long low swells across the wind, so that no
  // valley is a flat floor.
  const land = 38 + 26 * noise(x / 6100, z / 6100, 11) + 7 * noise(x / 1900, z / 1900, 12) + 8 * noise(c / 1500, s / 390, 13);

  // The great rows. `p` counts dunes downwind, (pc, ps) is how fast it does across and along the wind.
  let p = s / L1, ps = 1 / L1, pc = 0;
  // They wind about as a whole ...
  let n = sloped(c / 2700, s / 4400, 21);
  p += 0.95 * n; pc += 0.95 / 2700 * du; ps += 0.95 / 4400 * dv;
  // ... and each crest wavers a little on its way ...
  n = sloped(c / 310, s / 900, 26);
  p += 0.035 * n; pc += 0.035 / 310 * du; ps += 0.035 / 900 * dv;
  // ... here and there a row ends or splits in two (the count goes up by one around one point and
  // down by one around another) ...
  let whole = 1;
  {
    const i = Math.floor(c / SPLIT), j = Math.floor(s / SPLIT);
    const h = hash2(i, j, 51);
    const half = 380 + (h & 255) * 2.1;
    const c0 = (i + 0.5 + ((h >>> 8 & 255) / 255 - 0.5) * 0.12) * SPLIT, s0 = (j + 0.5 + ((h >>> 16 & 255) / 255 - 0.5) * 0.12) * SPLIT;
    const x1 = c - c0 + half, x2 = c - c0 - half, y = s - s0;
    const r = Math.hypot(c - c0, y);
    if (r < SPLIT * 0.43) {
      const w0 = half * 1.05, wide = SPLIT * 0.43 - w0, w = 1 - smooth(w0, SPLIT * 0.43, r);
      const turn = (h >>> 24 & 1 ? 1 : -1) / (2 * Math.PI);
      const a = (Math.atan2(y, -x1) - Math.atan2(y, -x2)) * turn;
      p += a * w;
      const q1 = 1 / (x1 * x1 + y * y + 360), q2 = 1 / (x2 * x2 + y * y + 360);
      const t = (r - w0) / wide;
      const dw = t > 0 && t < 1 ? -6 * t * (1 - t) / wide / r : 0;
      pc += (y * q1 - y * q2) * turn * w + a * dw * (c - c0);
      ps += (-x1 * q1 + x2 * q2) * turn * w + a * dw * y;
      whole = smooth(35, 520, Math.sqrt(Math.min(x1 * x1, x2 * x2) + y * y));
    }
  }
  const far = 1 / Math.sqrt(pc * pc + ps * ps + 0.4 / (L1 * L1));
  // ... and each one is a chain of arcs whose horns point downwind.
  n = sloped(c / 860, s / 2400, 22);
  // (In places the horns are long, elsewhere the crest runs on almost straight.)
  const horns = 0.52 + 0.4 * noise(c / 4300, s / 5000, 25);
  p += horns * Math.sqrt(n * n + 0.05);
  // How fast the count goes up straight across the crest. Taken a little too fast at the horns, so
  // that the slip faces run out gently there instead of folding over.
  const ac = horns / 860 * du, as = horns / 2400 * dv, turn = 2 * n / Math.sqrt(n * n + 0.12);
  const run = Math.sqrt(pc * pc + ps * ps + ac * ac + as * as + (pc * ac + ps * as) * turn);
  // Tall where the rows lie far apart, low where they crowd, gone where the sand runs out.
  const plenty = noise(x / 3800, z / 3800, 23), wave = noise(c / 760, s / 880, 24);
  const steep = 0.144 * smooth(-0.72, 0.05, plenty + 0.3 * wave) * (0.8 + 0.28 * wave) * whole;
  const h1 = steep * far;
  const lee1 = Math.min(0.6, soft(h1 * run / REPOSE, 0.02)), t1 = p - Math.floor(p);
  let h = dune(t1, lee1, h1);
  // The valleys and the last rise to the crest lie clean. Lesser dunes ride on the slope between,
  // and wherever the great rows run out.
  const big = smooth(12, 45, h1);
  let calm = 1 - big * (1 - smooth(0.08, 0.24, t1) * (1 - smooth(1 - lee1 - 0.15, 1 - lee1 - 0.03, t1)));
  // Where the crescents may ride: nearly up to the crest, but never on a slip face or at its foot.
  let ride = 1 - smooth(6, 24, h1) * (1 - smooth(0.07, 0.22, t1) * (1 - 0.6 * smooth(1 - lee1 - 0.2, 1 - lee1 - 0.07, t1)) * (1 - smooth(1 - lee1 - 0.05, 1 - lee1 - 0.006, t1)));

  // Lesser dunes from the season when the wind blows from elsewhere: they run across the rows.
  const cross = calm * smooth(-0.02, 0.26, noise(x / 1500, z / 1500, 31) + 0.2 * (1 - big)) - 0.004;
  if (cross > 0) {
    const s2 = x * R2.x + z * R2.z, c2 = z * R2.x - x * R2.z;
    n = sloped(c2 / 540, s2 / 1200, 32);
    const p2 = s2 / L2 + 0.8 * n, q1 = 0.8 / 540 * du, q2 = 1 / L2 + 0.8 / 1200 * dv;
    const run2 = Math.sqrt(q1 * q1 + q2 * q2);
    const h2 = cross * (0.094 + 0.03 * noise(c2 / 340, s2 / 420, 33)) / Math.sqrt(run2 * run2 + 0.4 / (L2 * L2));
    // (Their slip faces lie on a slope of their own, so they fall a little less steeply.)
    const lee2 = soft(h2 * run2 / 0.55, 0.03), t2 = p2 - Math.floor(p2);
    h += dune(t2, lee2, h2);
    const slope = 1 - smooth(1, 6, h2) * (1 - smooth(0.02, 0.2, t2) * (1 - smooth(1 - lee2 - 0.3, 1 - lee2 - 0.06, t2)));
    calm *= slope; ride *= slope;
  }

  // Giants: winds from all sides pile them up to a peak from which sharp arms wind down. They
  // stand kilometres apart, so that you know where you are.
  const i = Math.floor(x / GREAT), j = Math.floor(z / GREAT);
  const r1 = hash2(i, j, 61);
  if ((r1 & 7) < 7) {
    const r2 = hash2(i, j, 62);
    const top = 250 + (r1 >>> 3 & 255) * 0.41, reach = top * (4.5 + (r1 >>> 11 & 255) * 0.004);
    const free = GREAT / 2 - reach - 250;
    const dx = x - (i + 0.5) * GREAT - ((r2 & 1023) / 511.5 - 1) * free, dz = z - (j + 0.5) * GREAT - ((r2 >>> 10 & 1023) / 511.5 - 1) * free;
    const r = Math.sqrt(dx * dx + dz * dz);
    if (r < reach + 250) {
      const star = great(dx, dz, r, top, reach, r1 >>> 19 & 63, r2 >>> 20) * (1 - smooth(reach, reach + 240, r));
      const under = 1 - smooth(0, 4, star) * smooth(-12, 0, star - h);
      calm *= under; ride *= under;
      h = join(h, star, 14);
    }
  }

  // Crescents some metres high that climb the long slopes in broken chains, so that no slope is ever
  // bare. Where `n` runs through zero their horns end, each lobe between is one crescent.
  ride = ride * (0.24 + 0.76 * smooth(-0.4, 0.25, noise(x / 1230, z / 1230, 71))) - 0.02;
  if (ride > 0) {
    const s4 = x * R4.x + z * R4.z, c4 = z * R4.x - x * R4.z;
    n = sloped(c4 / 540, s4 / 760, 72);
    let p4 = s4 / L4 + 0.9 * n;
    const q1 = 0.9 / 540 * du, q2 = 1 / L4 + 0.9 / 760 * dv;
    n = sloped(c4 / 128, s4 / 240, 73);
    const bow = Math.sqrt(n * n + 0.012);
    p4 += 0.62 * bow;
    const a1 = 0.62 / 128 * du, a2 = 0.62 / 240 * dv, bend = 2 * n / Math.sqrt(n * n + 0.05);
    const run4 = Math.sqrt(q1 * q1 + q2 * q2 + a1 * a1 + a2 * a2 + (q1 * a1 + q2 * a2) * bend);
    const h4 = ride * (0.012 + 0.070 * smooth(0.04, 0.5, bow)) / Math.sqrt(q1 * q1 + q2 * q2 + 0.3 / (L4 * L4));
    const lee4 = Math.min(0.5, soft(h4 * run4 / 0.6, 0.07)), t4 = p4 - Math.floor(p4);
    h += dune(t4, lee4, h4);
    calm *= 1 - smooth(0.5, 3, h4) * (1 - smooth(0.02, 0.2, t4) * (1 - smooth(1 - lee4 - 0.25, 1 - lee4 - 0.05, t4)));
  }

  // The bare floor between the dunes, where the wind has carried off the sand down to what lies under
  // it: clay in some valleys, stones in others.
  floorHere = 1 - smooth(2, 9, h);
  panHere = floorHere > 0 ? smooth(-0.02, 0.16, noise(x / 2100, z / 2100, 75)) : 0;

  // Small dunes, a few metres high.
  const s3 = x * R3.x + z * R3.z, c3 = z * R3.x - x * R3.z;
  const small = calm * (0.016 + 0.066 * smooth(-0.2, 0.5, noise(c3 / 170, s3 / 120, 41))) * (1 - 0.6 * floorHere) - 0.009;
  if (small > 0) {
    n = sloped(c3 / 95, s3 / 230, 42);
    const p3 = s3 / L3 + 0.8 * n, q1 = 0.8 / 95 * du, q2 = 1 / L3 + 0.8 / 230 * dv;
    const run3 = Math.sqrt(q1 * q1 + q2 * q2);
    const h3 = small / Math.sqrt(run3 * run3 + 1 / (4 * L3 * L3));
    h += dune(p3 - Math.floor(p3), soft(h3 * run3 / REPOSE, 0.08), h3);
  }
  return land + h;
}

/** What the ground is at a place: how much of it is bare floor between the dunes (0 to 1), and how
 * much of that is dried clay (the rest is stones). Also its height. */
export interface Lie { y: number; floor: number; pan: number }
export function groundAt(x: number, z: number, out: Lie): Lie {
  out.y = height(x, z); out.floor = floorHere; out.pan = panHere;
  return out;
}

const CX = new Float64Array(64), CZ = new Float64Array(64);
for (let i = 0; i < 64; i++) { CX[i] = Math.cos(i * Math.PI / 32); CZ[i] = Math.sin(i * Math.PI / 32); }

/** A star-shaped dune round the zero point: `top` metres high, its arms `reach` metres long. */
function great(x: number, z: number, r: number, top: number, reach: number, turned: number, dice: number): number {
  // The arms curl: the further out, the more they are turned.
  const twist = ((dice & 15) / 7.5 - 1) * 0.8 / reach;
  const curl = twist * r + 0.4 * sloped(x / 820 + (dice & 255), z / 820, 63);
  const gx = twist * x / (r + 1) + 0.4 / 820 * du, gz = twist * z / (r + 1) + 0.4 / 820 * dv;
  const cc = 1 - curl * curl * (0.5 - curl * curl / 24), cs = curl * (1 - curl * curl * (1 / 6 - curl * curl / 120));
  const ux = x * cc - z * cs, uz = x * cs + z * cc, vx = gx * cc - gz * cs, vz = gx * cs + gz * cc;
  const arms = 3 + (dice >>> 8 & 1), gap = 64 / arms;
  let h = 0;
  for (let a = 0; a < arms; a++) {
    const d = turned + Math.floor(a * gap + ((dice >>> (a * 2) & 3) - 1.5) * 2.6 + 64) & 63;
    const along = ux * CX[d] + uz * CZ[d], beside = uz * CX[d] - ux * CZ[d];
    // The way out along the arm. It begins softly, so that no edge shows where the arm leaves the peak.
    const root = Math.sqrt(along * along + 14400), away = along > 0 ? root - 120 : 0, ease = along > 0 ? along / root : 0;
    const long = reach * (a === 0 ? 1 : 0.72 + (dice >>> (a + 2) & 3) * 0.09), f = 1 - away / long;
    if (f <= 0) continue;
    // Each arm winds from side to side on its way down, more so further out.
    const snake = away / (away + 260), phase = away / 118 + a * 2.1 + (dice & 63);
    let across = beside + 30 * snake * Math.sin(phase);
    // Steep towards the peak, long and low at the end, with lesser tops on the way.
    const tops = 1 + 0.07 * snake * Math.sin(phase * 0.61 + 1.7), crest = top * f * (0.3 + 0.7 * f) * tops;
    let drop: number;
    if (along > 0) {
      // How the crest falls off and how fast one gets away from it, as slopes in the plane. The sides
      // are laid so that they and the crest's own fall together are just as steep as sand can lie.
      // (Far down the side only the side itself counts.)
      const wind = ease * 30 * (260 * Math.sin(phase) / ((away + 260) * (away + 260)) + snake * Math.cos(phase) / 118);
      const ax = along * vx - CZ[d] + wind * CX[d], az = along * vz + CX[d] + wind * CZ[d];
      const fall = ease * top / long * (0.3 + 1.4 * f) * tops, holds = across > 0 ? 0.62 : 0.46;
      const near = 1 / (1 + across * across * 5e-5), q = ax * ax + az * az, both = (CX[d] * ax + CZ[d] * az) * (across > 0 ? -fall : fall) * near;
      // (Where an arm curls too tightly to be measured, it stays a little too flat.)
      drop = Math.min(1.1, Math.max(0.25, (both + Math.sqrt(Math.max(0, both * both + q * (holds * holds - fall * fall * near)))) / q));
    } else {
      // Behind the peak lies a cone, a little steeper, so that the other arms hide it.
      const back = -along / (r + 0.01), holds = beside > 0 ? 0.62 : 0.46;
      drop = holds + (0.7 - holds) * back;
      across = r;
    }
    const u = Math.abs(across) * drop / crest;
    // Straight down from the edge, then flaring out into the plain.
    const side = u < 0.6 ? crest * (1 - u) : u < 1.4 ? crest * (1.4 - u) * (1.4 - u) * 0.625 : 0;
    h = join(h, side, 5);
  }
  return h;
}

/** Slope of the sand at a place: rise along x and along z, written into `out`. */
export function slopeAt(x: number, z: number, out: { x: number; z: number }, e = 0.5): { x: number; z: number } {
  out.x = (height(x + e, z) - height(x - e, z)) / (2 * e);
  out.z = (height(x, z + e) - height(x, z - e)) / (2 * e);
  return out;
}

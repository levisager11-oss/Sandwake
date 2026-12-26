// From a pose, which is a short row of numbers, to where every joint is. A pose says where the hips are and how they, the
// breast and the head are turned, and where wrists and ankles are; elbows and knees follow from that. All of it is given in
// the pilot's own space: x to its right, y up, z behind it, round the place on the sand it belongs to.
import { ALONG, ARM, BELLY, CHEST, clamp, COLLAR, CUFF, EACH, ELBOW, FINGERS, FLARE, FOOT, FORE, FOREARM, HAND, HEAD, HIP, JOINTS, KNEE, LEG, NECK, PELVIS, REST, SHANK, SHIN, SHOULDER, THIGH, THUMB, TIPS, TOES, UPPER } from "./form";

/** The numbers of a pose. Turns are to the right, up, and right side down. */
export const HIPS = 0, HIPS_TURN = 3, BREAST = 6, FACE = 9;
/** For each arm (the right one first): where its wrist is; which way the elbow points; how far the hand is twisted (palm to the front) and bent, how far the fingers are closed, and how far the shoulder is drawn up. */
export const ARMS = 12, WRIST = 0, POINTS = 3, TWIST = 6, BEND = 7, GRIP = 8, SHRUG = 9;
/** For each leg: where its ankle is; how the foot is turned; which way the knee points; how far the toes are bent up against it. */
export const LEGS = 32, ANKLE_AT = 0, FOOT_TURN = 3, KNEE_POINTS = 6, TOE = 9;
export const LIMB = 10, NUMBERS = 52;
export type Pose = Float64Array;
export const newPose = (): Pose => new Float64Array(NUMBERS);

/** Turned to the right, up, and right side down, into nine numbers: where x, y and z point. */
export function turned(o: Float64Array, i: number, yaw: number, up: number, roll: number): void {
  const cy = Math.cos(yaw), sy = Math.sin(yaw), cp = Math.cos(up), sp = Math.sin(up), cr = Math.cos(roll), sr = Math.sin(roll);
  // Upwards and forwards first, then rolled about the way it looks.
  const ux = -sy * sp, uy = cp, uz = cy * sp; // (up)
  o[i] = cy * cr - ux * sr; o[i + 1] = -uy * sr; o[i + 2] = sy * cr - uz * sr;
  o[i + 3] = cy * sr + ux * cr; o[i + 4] = uy * cr; o[i + 5] = sy * sr + uz * cr;
  o[i + 6] = -sy * cp; o[i + 7] = -sp; o[i + 8] = cy * cp;
}
/** Between two of them: `k` 0 the first, 1 the second. */
function between(o: Float64Array, i: number, a: number, b: number, k: number): void {
  const h = 1 - k;
  let x = o[a] * h + o[b] * k, y = o[a + 1] * h + o[b + 1] * k, z = o[a + 2] * h + o[b + 2] * k, u = o[a + 3] * h + o[b + 3] * k, v = o[a + 4] * h + o[b + 4] * k, w = o[a + 5] * h + o[b + 5] * k;
  let l = 1 / (Math.sqrt(x * x + y * y + z * z) || 1); x *= l; y *= l; z *= l;
  const d = x * u + y * v + z * w; u -= d * x; v -= d * y; w -= d * z; l = 1 / (Math.sqrt(u * u + v * v + w * w) || 1); u *= l; v *= l; w *= l;
  o[i] = x; o[i + 1] = y; o[i + 2] = z; o[i + 3] = u; o[i + 4] = v; o[i + 5] = w; o[i + 6] = y * w - z * v; o[i + 7] = z * u - x * w; o[i + 8] = x * v - y * u;
}
/** Turns what stands at `i` about an axis in its own space. */
function spin(o: Float64Array, i: number, from: number, x: number, y: number, z: number, angle: number): void {
  const c = Math.cos(angle), s = Math.sin(angle), v = 1 - c;
  const a = c + x * x * v, b = x * y * v + z * s, d = x * z * v - y * s, e = x * y * v - z * s, f = c + y * y * v, g = y * z * v + x * s, h = x * z * v + y * s, j = y * z * v - x * s, k = c + z * z * v;
  const p = o[from], q = o[from + 1], r = o[from + 2], t = o[from + 3], u = o[from + 4], w = o[from + 5], l = o[from + 6], m = o[from + 7], n = o[from + 8];
  o[i] = p * a + t * b + l * d; o[i + 1] = q * a + u * b + m * d; o[i + 2] = r * a + w * b + n * d;
  o[i + 3] = p * e + t * f + l * g; o[i + 4] = q * e + u * f + m * g; o[i + 5] = r * e + w * f + n * g;
  o[i + 6] = p * h + t * j + l * k; o[i + 7] = q * h + u * j + m * k; o[i + 8] = r * h + w * j + n * k;
}

/**
 * The joints: twelve numbers each, how it is turned against its place in the body as it was cut, and what has to be added
 * then. `spots`: where each joint is.
 */
export interface Bones { m: Float64Array; spots: Float64Array }
export const newBones = (): Bones => ({ m: new Float64Array(JOINTS * 12), spots: new Float64Array(JOINTS * 3) });

/** Puts a joint, already turned, at a place. */
function pin(b: Bones, j: number, x: number, y: number, z: number): void {
  const { m, spots } = b, i = j * 12, r = j * 3, p = REST[r], q = REST[r + 1], s = REST[r + 2];
  spots[r] = x; spots[r + 1] = y; spots[r + 2] = z;
  m[i + 9] = x - m[i] * p - m[i + 3] * q - m[i + 6] * s; m[i + 10] = y - m[i + 1] * p - m[i + 4] * q - m[i + 7] * s; m[i + 11] = z - m[i + 2] * p - m[i + 5] * q - m[i + 8] * s;
}
/** Puts a joint where the one before it carries it. */
function carry(b: Bones, j: number, by: number): void {
  const { m } = b, i = by * 12, r = j * 3, p = REST[r], q = REST[r + 1], s = REST[r + 2];
  pin(b, j, m[i] * p + m[i + 3] * q + m[i + 6] * s + m[i + 9], m[i + 1] * p + m[i + 4] * q + m[i + 7] * s + m[i + 10], m[i + 2] * p + m[i + 5] * q + m[i + 8] * s + m[i + 11]);
}

/** Hips, back, breast, neck, head. */
export function bendBack(b: Bones, p: Pose): void {
  const { m } = b;
  turned(m, PELVIS * 12, p[HIPS_TURN], p[HIPS_TURN + 1], p[HIPS_TURN + 2]); pin(b, PELVIS, p[HIPS], p[HIPS + 1], p[HIPS + 2]);
  turned(m, CHEST * 12, p[BREAST], p[BREAST + 1], p[BREAST + 2]);
  between(m, BELLY * 12, PELVIS * 12, CHEST * 12, 0.45); carry(b, BELLY, PELVIS); carry(b, CHEST, BELLY);
  turned(m, HEAD * 12, p[FACE], p[FACE + 1], p[FACE + 2]);
  between(m, NECK * 12, CHEST * 12, HEAD * 12, 0.45); carry(b, NECK, CHEST); carry(b, HEAD, NECK);
}
const zero = [0, 0, 0];
/** Where a shoulder is (1 the left one), once the back is bent; `up`: how far it is drawn up (radians). */
export function shoulder(b: Bones, left: number, up: number, ahead: number, out = zero): number[] {
  const { m } = b, j = COLLAR + left * EACH, i = j * 12, side = left ? -1 : 1, u = (UPPER + left * EACH) * 3;
  // (Up: about the axis that looks ahead. Ahead: about the upright one.)
  spin(m, i, CHEST * 12, 0, 0, 1, up * side); if (ahead) spin(m, i, i, 0, 1, 0, ahead * side);
  carry(b, j, CHEST);
  const x = REST[u], y = REST[u + 1], z = REST[u + 2];
  out[0] = m[i] * x + m[i + 3] * y + m[i + 6] * z + m[i + 9]; out[1] = m[i + 1] * x + m[i + 4] * y + m[i + 7] * z + m[i + 10]; out[2] = m[i + 2] * x + m[i + 5] * y + m[i + 8] * z + m[i + 11];
  return out;
}

const knee = new Float64Array(9);
/**
 * Two bones from `s` to `w`, `a` and `c` long, whose joint points to (ex, ey, ez): the direction of both (0..2 and 3..5) and
 * the axis about which it bends (6..8).
 */
function fold(sx: number, sy: number, sz: number, wx: number, wy: number, wz: number, a: number, c: number, ex: number, ey: number, ez: number): void {
  let x = wx - sx, y = wy - sy, z = wz - sz; const far = Math.sqrt(x * x + y * y + z * z) || 1e-6, d = clamp(far, Math.abs(a - c) + 0.02, (a + c) * 0.9985); x /= far; y /= far; z /= far;
  const t = ex * x + ey * y + ez * z; ex -= t * x; ey -= t * y; ez -= t * z;
  let l = Math.sqrt(ex * ex + ey * ey + ez * ez); if (l < 1e-4) { ex = -z * 0 + y; ey = -x; ez = 0; l = Math.hypot(ex, ey) || 1; } ex /= l; ey /= l; ez /= l;
  const along = (a * a + d * d - c * c) / (2 * d), off = Math.sqrt(Math.max(0, a * a - along * along));
  const kx = x * along + ex * off, ky = y * along + ey * off, kz = z * along + ez * off;
  knee[0] = kx / a; knee[1] = ky / a; knee[2] = kz / a; knee[3] = (x * d - kx) / c; knee[4] = (y * d - ky) / c; knee[5] = (z * d - kz) / c;
  knee[6] = z * ey - y * ez; knee[7] = x * ez - z * ex; knee[8] = y * ex - x * ey; // (along x away from where it points)
}
/** Turns a bone that lay along `u`, bending about `h`, so that it lies along the first or second direction of the last `fold`. */
function lay(m: Float64Array, i: number, ux: number, uy: number, uz: number, hx: number, hy: number, hz: number, at: number): void {
  const a = knee[at], b = knee[at + 1], c = knee[at + 2], p = knee[6], q = knee[7], r = knee[8];
  const kx = uy * hz - uz * hy, ky = uz * hx - ux * hz, kz = ux * hy - uy * hx, x = b * r - c * q, y = c * p - a * r, z = a * q - b * p;
  m[i] = a * ux + p * hx + x * kx; m[i + 1] = b * ux + q * hx + y * kx; m[i + 2] = c * ux + r * hx + z * kx;
  m[i + 3] = a * uy + p * hy + x * ky; m[i + 4] = b * uy + q * hy + y * ky; m[i + 5] = c * uy + r * hy + z * ky;
  m[i + 6] = a * uz + p * hz + x * kz; m[i + 7] = b * uz + q * hz + y * kz; m[i + 8] = c * uz + r * hz + z * kz;
}

const S = [0, 0, 0];
/** Everything else, once the back is bent. */
export function bendLimbs(b: Bones, p: Pose): void {
  const { m, spots } = b;
  for (let left = 0; left < 2; left++) {
    const e = left * EACH, side = left ? -1 : 1, o = ARMS + left * LIMB, q = (n: number): number => (n + e) * 12;
    // The shoulder goes along with an arm that reaches up, or far ahead.
    shoulder(b, left, 0, 0, S);
    const rx = p[o] - S[0], ry = p[o + 1] - S[1], rz = p[o + 2] - S[2], l = Math.sqrt(rx * rx + ry * ry + rz * rz) || 1, c = CHEST * 12, up = (rx * m[c + 3] + ry * m[c + 4] + rz * m[c + 5]) / l, fore = -(rx * m[c + 6] + ry * m[c + 7] + rz * m[c + 8]) / l;
    shoulder(b, left, p[o + SHRUG] + 0.42 * Math.max(0, up + 0.35) ** 1.5, 0.25 * Math.max(0, fore) * Math.min(1, l / 0.5), S);
    fold(S[0], S[1], S[2], p[o], p[o + 1], p[o + 2], ARM, FOREARM, p[o + POINTS], p[o + POINTS + 1], p[o + POINTS + 2]);
    const x = ALONG[0] * side, y = ALONG[1];
    lay(m, q(UPPER), x, y, 0, -y, x, 0, 0); lay(m, q(FORE), x, y, 0, -y, x, 0, 3);
    pin(b, UPPER + e, S[0], S[1], S[2]);
    between(m, q(SHOULDER), q(COLLAR), q(UPPER), 0.5); pin(b, SHOULDER + e, S[0], S[1], S[2]);
    carry(b, FORE + e, UPPER + e); const i = (FORE + e) * 3;
    between(m, q(ELBOW), q(UPPER), q(FORE), 0.5); pin(b, ELBOW + e, spots[i], spots[i + 1], spots[i + 2]);
    spin(m, q(CUFF), q(FORE), x, y, 0, p[o + TWIST] * 0.5 * side); carry(b, CUFF + e, FORE + e);
    spin(m, q(HAND), q(FORE), x, y, 0, p[o + TWIST] * side); spin(m, q(HAND), q(HAND), 0, 0, 1, -p[o + BEND] * side); carry(b, HAND + e, FORE + e);
    const g = p[o + GRIP];
    spin(m, q(FINGERS), q(HAND), 0, 0, 1, -(0.18 + 1.35 * g) * side); carry(b, FINGERS + e, HAND + e);
    spin(m, q(TIPS), q(FINGERS), 0, 0, 1, -(0.25 + 1.55 * g) * side); carry(b, TIPS + e, FINGERS + e);
    // (The thumb closes over the fingers: about the arm, and inwards.)
    spin(m, q(THUMB), q(HAND), x, y, 0, -0.75 * g * side); spin(m, q(THUMB), q(THUMB), 0, 0, 1, -0.55 * g * side); carry(b, THUMB + e, HAND + e);

    const f = LEGS + left * LIMB;
    carry(b, THIGH + e, PELVIS); const h = (THIGH + e) * 3;
    fold(spots[h], spots[h + 1], spots[h + 2], p[f], p[f + 1], p[f + 2], LEG, SHANK, p[f + KNEE_POINTS], p[f + KNEE_POINTS + 1], p[f + KNEE_POINTS + 2]);
    lay(m, q(THIGH), 0, -1, 0, -1, 0, 0, 0); lay(m, q(SHIN), 0, -1, 0, -1, 0, 0, 3); pin(b, THIGH + e, spots[h], spots[h + 1], spots[h + 2]);
    between(m, q(HIP), PELVIS * 12, q(THIGH), 0.5); pin(b, HIP + e, spots[h], spots[h + 1], spots[h + 2]);
    carry(b, SHIN + e, THIGH + e); const k = (SHIN + e) * 3;
    between(m, q(KNEE), q(THIGH), q(SHIN), 0.5); pin(b, KNEE + e, spots[k], spots[k + 1], spots[k + 2]);
    turned(m, q(FOOT), p[f + FOOT_TURN], p[f + FOOT_TURN + 1], p[f + FOOT_TURN + 2]); carry(b, FOOT + e, SHIN + e);
    spin(m, q(TOES), q(FOOT), 1, 0, 0, p[f + TOE]); carry(b, TOES + e, FOOT + e);
  }
}
/** The flare in the right fist: it stands out of it on the side of the thumb, tilted a little away. `much`: 0 none, 1 there. */
export function hold(b: Bones, much: number): void {
  const { m } = b, h = HAND * 12, i = FLARE * 12, [ax, ay] = ALONG, r = HAND * 3;
  // In the hand as it was cut: up the tube is towards the thumb and a little along the fingers.
  const lean = 0.62, ux = ax * Math.sin(lean), uy = ay * Math.sin(lean), uz = -Math.cos(lean), px = ay, py = -ax;
  const put = (o: number, x: number, y: number, z: number): void => { m[i + o] = (m[h] * x + m[h + 3] * y + m[h + 6] * z) * much; m[i + o + 1] = (m[h + 1] * x + m[h + 4] * y + m[h + 7] * z) * much; m[i + o + 2] = (m[h + 2] * x + m[h + 5] * y + m[h + 8] * z) * much; };
  put(3, ux, uy, uz); put(0, px, py, 0); put(6, py * uz, -px * uz, px * uy - py * ux);
  const x = REST[r] + ax * (0.092) + px * 0.026, y = REST[r + 1] + ay * 0.092 + py * 0.026, z = REST[r + 2];
  m[i + 9] = m[h] * x + m[h + 3] * y + m[h + 6] * z + m[h + 9]; m[i + 10] = m[h + 1] * x + m[h + 4] * y + m[h + 7] * z + m[h + 10]; m[i + 11] = m[h + 2] * x + m[h + 5] * y + m[h + 8] * z + m[h + 11];
  b.spots[FLARE * 3] = m[i + 9] + m[i + 3] * 0.24; b.spots[FLARE * 3 + 1] = m[i + 10] + m[i + 4] * 0.24; b.spots[FLARE * 3 + 2] = m[i + 11] + m[i + 5] * 0.24;
}

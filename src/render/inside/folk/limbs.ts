// What the people inside have beside a pilot's joints: a first finger that points by itself, wide sleeves that hang down from an arm that is lifted, and what they hold.
import { ALONG, CHEST, EACH, FORE, HAND, JOINTS as PILOTS, NECK, PELVIS, REST, SHOULDER } from "../../pilot/form";
import { newBones, spin, type Bones } from "../../pilot/bones";
import { AS, INDEX, INDEX_TIP, JOINTS, LAP, SLEEVE, TOOL } from "./form";
import { FALLS_BY, HANGS, SAGS } from "./robes";

export type Tool = "" | "jar" | "ladle" | "poker" | "needle" | "rake" | "hammer";
/** What hangs from each forearm swings like a small weight on a string. */
export interface More { weights: Float64Array; was: Float64Array; there: boolean }
export const newMore = (): More => ({ weights: new Float64Array(6), was: new Float64Array(6), there: false });
/** The pilot's joints, with room for the others behind them. */
export function moreBones(): Bones { const b = newBones(), m = new Float64Array(JOINTS * 12), spots = new Float64Array(JOINTS * 3); m.set(b.m); spots.set(b.spots); return { m, spots }; }

/** Carries joint `j`, already turned, where the one before it is; it stands at the place of joint `like` of the pilot. */
function carry(b: Bones, j: number, by: number, like: number): void {
  const { m, spots } = b, i = by * 12, o = j * 12, p = REST[like * 3], q = REST[like * 3 + 1], r = REST[like * 3 + 2], x = m[i] * p + m[i + 3] * q + m[i + 6] * r + m[i + 9], y = m[i + 1] * p + m[i + 4] * q + m[i + 7] * r + m[i + 10], z = m[i + 2] * p + m[i + 5] * q + m[i + 8] * r + m[i + 11];
  spots[j * 3] = x; spots[j * 3 + 1] = y; spots[j * 3 + 2] = z; m[o + 9] = x - m[o] * p - m[o + 3] * q - m[o + 6] * r; m[o + 10] = y - m[o + 1] * p - m[o + 4] * q - m[o + 7] * r; m[o + 11] = z - m[o + 2] * p - m[o + 5] * q - m[o + 8] * r;
}
/** `grip` and `points`: how far each hand is closed, and how far its first finger is held out all the same (right, left). */
export function bendMore(b: Bones, grip: readonly number[], points: readonly number[], w: { x: number; y: number; z: number; cos: number; sin: number }, more: More, dt: number, sleeve: number): void {
  const { m, spots } = b;
  for (let k = 0; k < 2; k++) {
    const side = k ? -1 : 1, e = k * EACH, g = grip[k] * (1 - points[k]) - 0.16 * points[k], hand = (HAND + e) * 12, one = INDEX + k, two = INDEX_TIP + k;
    spin(m, one * 12, hand, 0, 0, 1, -(0.16 + 1.35 * g) * side); carry(b, one, HAND + e, AS[one - PILOTS]); spin(m, two * 12, one * 12, 0, 0, 1, -(0.22 + 1.55 * g) * side); carry(b, two, one, AS[two - PILOTS]);
    // The sleeve: along the forearm, and what was its lower side to where the weight hangs.
    const f = (FORE + e) * 12, h = (HAND + e) * 3, o = (SLEEVE + k) * 12, ax = ALONG[0] * side, ay = ALONG[1], dx = m[f] * ax + m[f + 3] * ay, dy = m[f + 1] * ax + m[f + 4] * ay, dz = m[f + 2] * ax + m[f + 5] * ay;
    // (The weight, in the room.)
    const n = k * 3, L = 0.17, hx = w.x + w.cos * spots[h] - w.sin * spots[h + 2], hy = w.y + spots[h + 1], hz = w.z + w.sin * spots[h] + w.cos * spots[h + 2], { weights: q, was } = more, step = Math.min(dt, 0.034), jumped = !more.there || Math.abs(q[n] - hx) + Math.abs(q[n + 1] - hy) + Math.abs(q[n + 2] - hz) > 1;
    if (jumped) { q[n] = was[n] = hx; q[n + 1] = was[n + 1] = hy - L; q[n + 2] = was[n + 2] = hz; } else if (step > 0) { const keep = Math.exp(-5 * step), vx = (q[n] - was[n]) * keep, vy = (q[n + 1] - was[n + 1]) * keep, vz = (q[n + 2] - was[n + 2]) * keep; was[n] = q[n]; was[n + 1] = q[n + 1]; was[n + 2] = q[n + 2]; q[n] += vx; q[n + 1] += vy - 9.8 * step * step; q[n + 2] += vz; }
    let wx = q[n] - hx, wy = q[n + 1] - hy, wz = q[n + 2] - hz; const l = L / (Math.sqrt(wx * wx + wy * wy + wz * wz) || 1); wx *= l; wy *= l; wz *= l; q[n] = hx + wx; q[n + 1] = hy + wy; q[n + 2] = hz + wz;
    let gx = (w.cos * wx + w.sin * wz) / L, gy = wy / L, gz = (-w.sin * wx + w.cos * wz) / L; const t = gx * dx + gy * dy + gz * dz; gx -= t * dx; gy -= t * dy; gz -= t * dz; const s = Math.sqrt(gx * gx + gy * gy + gz * gz), much = Math.min(1, s * 1.5);
    // (Of an arm that hangs, the lower side of the sleeve is the one behind.)
    let ux = m[f + 6] * (1 - much) + gx / (s || 1) * much, uy = m[f + 7] * (1 - much) + gy / (s || 1) * much, uz = m[f + 8] * (1 - much) + gz / (s || 1) * much; const lu = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= lu; uy *= lu; uz *= lu;
    const vx = dy * uz - dz * uy, vy = dz * ux - dx * uz, vz = dx * uy - dy * ux, falls = s * sleeve, tx = dx + ux * FALLS_BY * falls, ty = dy + uy * FALLS_BY * falls, tz = dz + uz * FALLS_BY * falls;
    // As it was cut: along the arm (ax, ay, 0), its lower side (0, 0, 1), across both (ay, -ax, 0) times the side.
    const cx = ay, cy = -ax; m[o] = tx * ax + vx * cx; m[o + 1] = ty * ax + vy * cx; m[o + 2] = tz * ax + vz * cx; m[o + 3] = tx * ay + vx * cy; m[o + 4] = ty * ay + vy * cy; m[o + 5] = tz * ay + vz * cy; m[o + 6] = ux; m[o + 7] = uy; m[o + 8] = uz;
    // It holds on at a place a little below the elbow, and lies on the arm there with its upper side.
    const r = (SHOULDER + e) * 3, px = REST[r] + ax * HANGS, py = REST[r + 1] + ay * HANGS, pz = REST[r + 2], X = m[f] * px + m[f + 3] * py + m[f + 6] * pz + m[f + 9] + ux * SAGS * falls, Y = m[f + 1] * px + m[f + 4] * py + m[f + 7] * pz + m[f + 10] + uy * SAGS * falls, Z = m[f + 2] * px + m[f + 5] * py + m[f + 8] * pz + m[f + 11] + uz * SAGS * falls;
    m[o + 9] = X - m[o] * px - m[o + 3] * py - m[o + 6] * pz; m[o + 10] = Y - m[o + 1] * px - m[o + 4] * py - m[o + 7] * pz; m[o + 11] = Z - m[o + 2] * px - m[o + 5] * py - m[o + 8] * pz; spots[(SLEEVE + k) * 3] = X; spots[(SLEEVE + k) * 3 + 1] = Y; spots[(SLEEVE + k) * 3 + 2] = Z;
  }
  more.there = true;
}
/** Where a fist closes round something: in the palm of the right hand. */
export function fist(b: Bones, out: Float64Array | number[]): void { const { m } = b, h = HAND * 12, r = HAND * 3, [ax, ay] = ALONG, x = REST[r] + ax * 0.090 + ay * 0.022, y = REST[r + 1] + ay * 0.090 - ax * 0.022, z = REST[r + 2]; for (let k = 0; k < 3; k++) out[k] = m[h + k] * x + m[h + 3 + k] * y + m[h + 6 + k] * z + m[h + 9 + k]; }

const hold = [0, 0, 0];
/** Puts what is held into the hand, its upper end along `up` (in the figure's own space); a jar onto the right shoulder. `much`: 0 nothing, 1 there. */
export function grip(b: Bones, tool: Tool, up: readonly number[], much: number): void {
  const { m, spots } = b, o = TOOL * 12; let [ux, uy, uz] = up, X = 0, Y = 0, Z = 0;
  if (tool === "jar") { const c = CHEST * 12, s = (SHOULDER) * 3; ux = 0.16; uy = 1; uz = 0.02; X = spots[s] + m[c + 3] * 0.105 + m[c] * 0.006; Y = spots[s + 1] + m[c + 4] * 0.105 + m[c + 1] * 0.006; Z = spots[s + 2] + m[c + 5] * 0.105 + m[c + 2] * 0.006; }
  else { fist(b, hold); X = hold[0]; Y = hold[1]; Z = hold[2]; }
  const l = 1 / (Math.sqrt(ux * ux + uy * uy + uz * uz) || 1); ux *= l; uy *= l; uz *= l;
  let zx = -uz * ux, zy = -uz * uy, zz = 1 - uz * uz; if (zz < 0.05) { zx = -uy * ux; zy = 1 - uy * uy; zz = -uy * uz; } const q = 1 / (Math.sqrt(zx * zx + zy * zy + zz * zz) || 1); zx *= q; zy *= q; zz *= q; const s = much;
  m[o] = (uy * zz - uz * zy) * s; m[o + 1] = (uz * zx - ux * zz) * s; m[o + 2] = (ux * zy - uy * zx) * s; m[o + 3] = ux * s; m[o + 4] = uy * s; m[o + 5] = uz * s; m[o + 6] = zx * s; m[o + 7] = zy * s; m[o + 8] = zz * s; m[o + 9] = X; m[o + 10] = Y; m[o + 11] = Z; spots[TOOL * 3] = X; spots[TOOL * 3 + 1] = Y; spots[TOOL * 3 + 2] = Z;
}
/** What lies on the lap goes with the hips. */
export function lap(b: Bones, much: number): void { const { m, spots } = b, o = LAP * 12, h = PELVIS * 3; m.fill(0, o, o + 9); m[o] = m[o + 4] = m[o + 8] = much; m[o + 9] = spots[h]; m[o + 10] = spots[h + 1]; m[o + 11] = spots[h + 2]; spots[LAP * 3] = m[o + 9]; spots[LAP * 3 + 1] = m[o + 10]; spots[LAP * 3 + 2] = m[o + 11]; }
export { NECK };

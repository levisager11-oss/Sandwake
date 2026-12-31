// The whale's body where it is just now: bent along a line of points from its nose to its tail, with its mouth, its fins and its eye as they are at this moment. Whatever touches it, stands on it or looks at it goes by this
// one line, the graphics card as well (src/render/whale/whale.glsl.ts has the same words once more). No picture in here.
import { CORNER, HINGE, LONG, rimAt, SKULL, skinAt, thickAt, wideAt } from "./whale-form";

/** So many points its line has, and so far one lies from the next (m). */
export const KNOTS = 13, APART = LONG / (KNOTS - 1);
/** How far its lower jaw goes down and its upper one goes up when its mouth is wide open (radians); and how far its throat blows up then (m). */
export const DROPS = 1.02, LIFTS = 0.24, BILLOWS = 3.1;
export interface Fin { /** Back against its flank (1.45) or straight out (0), up or down, and turned about itself (radians). */ sweep: number; raise: number; twist: number }
export interface Body {
  /** Some of it is above the sand: one can see it, and run into it. And it lies there level: one can stand on it. */
  there: boolean; lies: boolean;
  /** Its points from the nose to the tail, which way is up for each (unit length), and how fast each moves (m/s). */
  readonly at: Float64Array; readonly over: Float64Array; readonly moves: Float64Array;
  /** How wide its mouth is open, how much its throat is blown up, how far its eye is open: 0 to 1 each; and where it looks: ahead and up, -1 to 1. */
  gape: number; pouch: number; eye: number; looks: { x: number; y: number };
  readonly fins: readonly [right: Fin, left: Fin];
  /** Its fluke: how far it is bent up (radians), and how far its tips lag behind. */
  fluke: number; lags: number;
  /** How much sand runs off it, 0 to 1. */
  sheds: number;
  /** Its skull is one piece: where that ends, which way its nose points, which way is up. */
  readonly skull: { x: number; y: number; z: number; wx: number; wy: number; wz: number; ux: number; uy: number; uz: number };
}
const fin = (): Fin => ({ sweep: 1.35, raise: -0.25, twist: 0 });
export const newBody = (): Body => ({ there: false, lies: false, at: new Float64Array(KNOTS * 3), over: new Float64Array(KNOTS * 3).map((_, k) => k % 3 === 1 ? 1 : 0), moves: new Float64Array(KNOTS * 3), gape: 0, pouch: 0, eye: 0, looks: { x: 0, y: 0 }, fins: [fin(), fin()], fluke: 0, lags: 0, sheds: 0, skull: { x: 0, y: 0, z: 0, wx: 0, wy: 0, wz: -1, ux: 0, uy: 1, uz: 0 } });
/** The one there is, for whoever stands on it or flies into it. */
export const whale: Body = newBody();

const { abs, hypot, max, min, tan } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A place on its line: where it is, which way its nose lies from there, which way is up, which way is right. */
export interface Frame { x: number; y: number; z: number; wx: number; wy: number; wz: number; ux: number; uy: number; uz: number; ax: number; ay: number; az: number }
export const newFrame = (): Frame => ({ x: 0, y: 0, z: 0, wx: 0, wy: 0, wz: -1, ux: 0, uy: 1, uz: 0, ax: 1, ay: 0, az: 0 });
const knot = (v: Float64Array, k: number, c: number): number => k < 0 ? 2 * v[c] - v[3 + c] : k >= KNOTS ? 2 * v[(KNOTS - 1) * 3 + c] - v[(KNOTS - 2) * 3 + c] : v[k * 3 + c];
/** A smooth line through all its points, and which way it runs there (towards the nose, not yet of unit length). */
const P = [0, 0, 0], W = [0, 0, 0], U = [0, 0, 0];
function along(b: Body, s: number): void {
  const x = clamp(s / APART, 0, KNOTS - 1), k = min(KNOTS - 2, Math.floor(x)), t = x - k;
  for (let c = 0; c < 3; c++) {
    const p = knot(b.at, k - 1, c), q = knot(b.at, k, c), r = knot(b.at, k + 1, c), v = knot(b.at, k + 2, c), m = r - p, n = 2 * p - 5 * q + 4 * r - v, o = 3 * q - p - 3 * r + v;
    P[c] = 0.5 * (2 * q + m * t + n * t * t + o * t * t * t); W[c] = -(m + 2 * n * t + 3 * o * t * t); U[c] = b.over[k * 3 + c] * (1 - t) + b.over[k * 3 + 3 + c] * t;
  }
}
function square(o: Frame): Frame {
  let l = hypot(o.wx, o.wy, o.wz) || 1; o.wx /= l; o.wy /= l; o.wz /= l;
  // (Right is ahead times up; and up is what is left of that.)
  o.ax = o.wy * o.uz - o.wz * o.uy; o.ay = o.wz * o.ux - o.wx * o.uz; o.az = o.wx * o.uy - o.wy * o.ux; l = hypot(o.ax, o.ay, o.az) || 1; o.ax /= l; o.ay /= l; o.az /= l;
  o.ux = o.ay * o.wz - o.az * o.wy; o.uy = o.az * o.wx - o.ax * o.wz; o.uz = o.ax * o.wy - o.ay * o.wx; return o;
}
/** After its points have been set: how its skull lies. */
export function settle(b: Body): void {
  const k = b.skull; along(b, SKULL); k.x = P[0]; k.y = P[1]; k.z = P[2]; let wx = b.at[0] - P[0], wy = b.at[1] - P[1], wz = b.at[2] - P[2]; const l = hypot(wx, wy, wz) || 1; k.wx = wx / l; k.wy = wy / l; k.wz = wz / l;
  const u = hypot(U[0], U[1], U[2]) || 1; k.ux = U[0] / u; k.uy = U[1] / u; k.uz = U[2] / u;
}
/** Behind its skull the neck still goes along with it, to here (m from its nose). */
const NECK = [SKULL - 4, SKULL + 9] as const;
export function frameAt(b: Body, s: number, o: Frame): Frame {
  const { skull: k } = b, w = 1 - smooth(NECK[0], NECK[1], s), far = SKULL - s;
  if (w < 1) { along(b, s); const l = hypot(W[0], W[1], W[2]) || 1; W[0] /= l; W[1] /= l; W[2] /= l; } else P[0] = P[1] = P[2] = W[0] = W[1] = W[2] = U[0] = U[1] = U[2] = 0;
  const v = 1 - w; o.x = P[0] * v + (k.x + k.wx * far) * w; o.y = P[1] * v + (k.y + k.wy * far) * w; o.z = P[2] * v + (k.z + k.wz * far) * w;
  o.wx = W[0] * v + k.wx * w; o.wy = W[1] * v + k.wy * w; o.wz = W[2] * v + k.wz * w; o.ux = U[0] * v + k.ux * w; o.uy = U[1] * v + k.uy * w; o.uz = U[2] * v + k.uz * w; return square(o);
}
const F = newFrame();
/** Where a place on it is in the world: `s` from its nose, `r` to its right, `h` up from its line. */
export function placeOn(b: Body, s: number, r: number, h: number, o: { x: number; y: number; z: number }): void { const f = frameAt(b, s, F); o.x = f.x + f.ax * r + f.ux * h; o.y = f.y + f.ay * r + f.uy * h; o.z = f.z + f.az * r + f.uz * h; }

/** Where somebody stands on its back: how far from its nose, how far to its right, how high its skin is there; `s` NaN: not over it. For a body that lies more or less level. */
export interface Stand { s: number; r: number; y: number }
export function standOn(b: Body, x: number, z: number, o: Stand): Stand {
  // First the nearest of its points, then step by step to the place whose skin lies right below.
  let least = Infinity, s = 0; for (let k = 0; k < KNOTS; k++) { const d = hypot(b.at[k * 3] - x, b.at[k * 3 + 2] - z); if (d < least) { least = d; s = k * APART; } }
  o.s = NaN; o.y = -Infinity; if (least > 26) return o; let r = 0;
  for (let n = 0; n < 9; n++) {
    const f = frameAt(b, clamp(s, -1.5, LONG - 3), F); if (f.uy < 0.5) return o;
    const top = skinAt(s, r), h = top > -Infinity ? top : 0, ex = x - f.x - f.ax * r - f.ux * h, ez = z - f.z - f.az * r - f.uz * h, on = hypot(f.wx, f.wz) || 1, ds = -(ex * f.wx + ez * f.wz) / on, dr = (ex * f.ax + ez * f.az) / (hypot(f.ax, f.az) || 1);
    s += clamp(ds, -9, 9); r += clamp(dr, -9, 9); if (abs(ds) + abs(dr) < 1e-7) break;
  }
  const h = skinAt(s, r); if (h === -Infinity) return o; const f = frameAt(b, s, F); o.s = s; o.r = r; o.y = f.y + f.ay * r + f.uy * h; return o;
}
/** Whoever walks on the sand beside it does not get into it: `room` before its flank they stand still. Whoever is on its back walks on. */
export function keepsOut(w: { x: number; y: number; z: number }, b: Body, room = 0.45): void {
  if (!b.there || !b.lies) return; let least = Infinity, s = 0, off = 0; const { at } = b;
  for (let k = 0; k + 1 < KNOTS; k++) { const i = k * 3, ex = at[i + 3] - at[i], ez = at[i + 5] - at[i + 2], ee = ex * ex + ez * ez || 1, dx = w.x - at[i], dz = w.z - at[i + 2], u = (dx * ex + dz * ez) / ee, t = clamp(u, 0, 1), d = hypot(dx - ex * t, dz - ez * t); if (d >= least) continue; least = d; s = (k + (k ? t : min(u, 1))) * APART; off = d; }
  if (s < -room || off > 12) return; const wide = wideAt(clamp(s, 0, LONG)); if (wide < 0.3 || off >= wide + room) return; const f = frameAt(b, clamp(s, 0, LONG), F), right = f.ax * (w.x - f.x) + f.az * (w.z - f.z) < 0 ? -1 : 1, edge = 0.8 * wide * right, top = skinAt(clamp(s, 0, LONG), edge); if (!(f.y + f.ay * edge + f.uy * top > w.y + 0.7)) return;
  const by = wide + room - off; w.x += f.ax * right * by; w.z += f.az * right * by;
}
/** How fast its skin rises there (m/s). */
export function risesAt(b: Body, s: number): number { const x = clamp(s / APART, 0, KNOTS - 1), k = min(KNOTS - 2, Math.floor(x)), t = x - k; return b.moves[k * 3 + 1] * (1 - t) + b.moves[k * 3 + 4] * t; }

const stood: Stand = { s: 0, r: 0, y: 0 };
/** So much lower than its back feet may be and still come to stand on it (m): nothing falls as far in one step. */
const BELOW = 1.4;
/** How high its back lies under somebody whose feet are at `y`; -Infinity: it is not under them. For everything that asks how high the ground is. */
export function backUnder(x: number, z: number, y: number, b: Body = whale): number { if (!b.lies || !b.there || abs(x - b.at[18]) > 75 || abs(z - b.at[20]) > 75) return -Infinity; const { y: top } = standOn(b, x, z, stood); return y > top - BELOW ? top : -Infinity; }
/** How fast the ground rises there because of it (m/s), if somebody stands on it whose feet are at `y`: it goes up and down, and it goes on under them. NaN: it is not under them. */
export function backLifts(x: number, z: number, y: number, b: Body = whale): number {
  if (backUnder(x, z, y, b) === -Infinity) return NaN; const { s } = stood, up = risesAt(b, s), k = min(KNOTS - 2, Math.floor(clamp(s / APART, 0, KNOTS - 1))) * 3, vx = b.moves[k], vz = b.moves[k + 2]; if (abs(vx) + abs(vz) < 0.05) return up;
  const e = 0.4, high = (px: number, pz: number): number => { const { y: top } = standOn(b, px, pz, stood); return top > -Infinity ? top : y; }; return clamp(up - vx * (high(x + e, z) - high(x - e, z)) / (2 * e) - vz * (high(x, z + e) - high(x, z - e)) / (2 * e), -9, 9);
}

const one: Stand = { s: 0, r: 0, y: 0 }, two: Stand = { s: 0, r: 0, y: 0 };
/** Whoever stands on it goes up and down with its skin: from how it was to how it is now. */
export function rides(w: { x: number; y: number; z: number }, was: Body, is: Body): void { const a = standOn(was, w.x, w.z, one).y, c = standOn(is, w.x, w.z, two).y; if (a > -Infinity && c > -Infinity && abs(w.y - a) < 0.6) w.y += c - a; }

/** How far a place is from its skin (m), less than 0 inside of it; which way leads out, and how fast it moves there. Its fins do not count: they give way. */
export interface Touching { d: number; nx: number; ny: number; nz: number; vx: number; vy: number; vz: number; s: number }
export function nearSkin(b: Body, x: number, y: number, z: number, o: Touching): Touching {
  o.d = Infinity;
  for (let k = 0; k + 1 < KNOTS; k++) {
    const i = k * 3, ax = b.at[i], ay = b.at[i + 1], az = b.at[i + 2], ex = b.at[i + 3] - ax, ey = b.at[i + 4] - ay, ez = b.at[i + 5] - az, t = clamp(((x - ax) * ex + (y - ay) * ey + (z - az) * ez) / (ex * ex + ey * ey + ez * ez || 1), 0, 1);
    const dx = x - ax - ex * t, dy = y - ay - ey * t, dz = z - az - ez * t, far = hypot(dx, dy, dz) || 1e-6, s = (k + t) * APART, d = far - thickAt(s) * (b.gape > 0.2 && s < HINGE ? 0 : 1);
    if (d < o.d) { o.d = d; o.nx = dx / far; o.ny = dy / far; o.nz = dz / far; o.vx = b.moves[i] * (1 - t) + b.moves[i + 3] * t; o.vy = b.moves[i + 1] * (1 - t) + b.moves[i + 4] * t; o.vz = b.moves[i + 2] * (1 - t) + b.moves[i + 5] * t; o.s = s; }
  }
  return o;
}
/** Whether a place lies between its jaws; `room`: so far from the lips it has to be at least (m). */
export function inMouth(b: Body, x: number, y: number, z: number, room = 0): boolean {
  if (b.gape < 0.35) return false; const { skull: k } = b, f = square(Object.assign(F, { x: k.x, y: k.y, z: k.z, wx: k.wx, wy: k.wy, wz: k.wz, ux: k.ux, uy: k.uy, uz: k.uz })), dx = x - f.x, dy = y - f.y, dz = z - f.z;
  const s = SKULL - (dx * f.wx + dy * f.wy + dz * f.wz), r = dx * f.ax + dy * f.ay + dz * f.az, h = dx * f.ux + dy * f.uy + dz * f.uz, on = HINGE - s; if (on < 1 || on > HINGE + 2) return false;
  // (Open, the lower jaw reaches less far ahead, and its throat hangs below it.)
  return abs(r) < wideAt(clamp(s, 1, 26)) + BILLOWS * 0.5 * b.pouch - room && h < CORNER + on * tan(LIFTS * b.gape) + max(0, rimAt(clamp(s, 0, 27)) - CORNER) && h > CORNER - on * tan(min(1.35, DROPS * b.gape + 0.12)) - 4;
}

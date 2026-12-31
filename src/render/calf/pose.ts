// How the kid holds itself: lying in its basket, asleep or with its head up or pressed into a corner; hanging from two hands; across somebody's shoulders. A pose is a row of numbers that melt into those of
// the next one; where the knees are follows from where the feet are. Nothing in here needs a graphics card.
import { frame, type Frame } from "../craft/frame";
import { AT, BREAST, clamp, EACH, EAR, HEAD, JOINTS, LEG, LID, NECK, RUMP, spot, TAIL } from "./form";

export type P3 = readonly [number, number, number];
const { sin, cos, sqrt, hypot } = Math;

/** Turned about its own x (y towards z), y (z towards x) and z (x towards y), in this order. */
export function turn(o: Frame, a: Frame, pitch: number, yaw: number, roll: number): Frame {
  if (o !== a) o.set(a); const two = (i: number, j: number, angle: number): void => { if (!angle) return; const c = cos(angle), s = sin(angle); for (let k = 0; k < 3; k++) { const p = o[i + k], q = o[j + k]; o[i + k] = p * c + q * s; o[j + k] = q * c - p * s; } };
  two(6, 0, yaw); two(3, 6, pitch); two(0, 3, roll); return o;
}
/** Where a place of it is, `s` times as large. */
export const spotOn = (f: Frame, x: number, y: number, z: number, s: number, out: number[]): number[] => { for (let k = 0; k < 3; k++) out[k] = f[9 + k] + s * (f[k] * x + f[3 + k] * y + f[6 + k] * z); return out; };
/** From one to the other. */
export function melt(o: Frame, a: Frame, b: Frame, k: number): Frame {
  for (let i = 0; i < 12; i++) o[i] = a[i] + (b[i] - a[i]) * k;
  let l = 1 / (hypot(o[6], o[7], o[8]) || 1); for (let i = 6; i < 9; i++) o[i] *= l; const d = o[3] * o[6] + o[4] * o[7] + o[5] * o[8]; for (let i = 0; i < 3; i++) o[3 + i] -= d * o[6 + i]; l = 1 / (hypot(o[3], o[4], o[5]) || 1); for (let i = 3; i < 6; i++) o[i] *= l;
  o[0] = o[4] * o[8] - o[5] * o[7]; o[1] = o[5] * o[6] - o[3] * o[8]; o[2] = o[3] * o[7] - o[4] * o[6]; return o;
}
/** Turned so that its own direction `a` points along `p`, and `b` as nearly along `q` as may be. (`a` and `b` stand upright on each other, in the plane of its y and z.) */
export function along(o: Frame, a: P3, b: P3, p: P3, q: P3): Frame {
  let l = hypot(...p) || 1; const u = [p[0] / l, p[1] / l, p[2] / l], d = u[0] * q[0] + u[1] * q[1] + u[2] * q[2], v = [q[0] - d * u[0], q[1] - d * u[1], q[2] - d * u[2]]; l = hypot(v[0], v[1], v[2]) || 1; for (let k = 0; k < 3; k++) v[k] /= l;
  // (y and z of it, from those two.)
  for (let k = 0; k < 3; k++) { o[3 + k] = a[1] * u[k] + b[1] * v[k]; o[6 + k] = a[2] * u[k] + b[2] * v[k]; } o[0] = o[4] * o[8] - o[5] * o[7]; o[1] = o[5] * o[6] - o[3] * o[8]; o[2] = o[3] * o[7] - o[4] * o[6]; return o;
}

/** The numbers of a pose. The back: bent towards the belly, to its left, and turned in itself, half of it before and half of it behind its middle. The neck against the breast, the head against the neck: down, to its left, and laid to one side. The ears, the left one first: laid back, and hanging. The tail: up, and aside. */
export const BACK = 0, THROAT = 3, FACE = 6, EARS = 9, BRUSH = 13, FEET = 15;
/** Of each leg: where the fetlock is, seen from where the leg is hung in; and how far the hoof is bent back. */
export const FOOT = 4, NUMBERS = FEET + 4 * FOOT;
export type Pose = Float64Array;
/** Its middle: that is where it is held, and round that its back bends. */
export const MIDDLE: P3 = [0, 0.50, -0.045];
const legs = (fore: readonly number[], hind: readonly number[]): number[] => [...fore, -fore[0], ...fore.slice(1), ...hind, -hind[0], ...hind.slice(1)];
const pose = (back: P3, neck: P3, head: P3, ears: readonly [number, number], tail: readonly [number, number], fore: readonly number[], hind: readonly number[]): Pose => Float64Array.of(...back, ...neck, ...head, ...ears, ...ears, ...tail, ...legs(fore, hind));
const FOLDED = [[0.012, -0.042, 0.036, 1.0], [0.034, -0.045, -0.025, 0.5]] as const;
export const POSES = {
  /** Chin on the rim, ears hanging. */
  asleep: pose([0.10, 0.16, 0], [0.50, 0.10, 0], [-0.66, 0.06, 0.14], [0.35, 1.05], [-0.1, 0.2], ...FOLDED),
  /** Its head over the rim, looking about. */
  awake: pose([0.10, 0.12, 0], [0.22, 0, 0], [-0.05, 0, 0], [0, 0.06], [0.25, 0], ...FOLDED),
  /** In the corner, as small as it can be. */
  hides: pose([0.14, -0.46, 0.06], [0.95, -0.95, 0.1], [-0.45, -0.60, -0.1], [1.35, 0.35], [-0.35, 0], ...FOLDED),
  kicks: pose([-0.18, 0, 0], [0.05, 0.25, 0], [-0.25, 0, 0], [1.1, 0.2], [0.9, 0], FOLDED[0], [0.10, 0.10, -0.40, 0.2]),
  /** In two hands, its legs hanging. */
  hangs: pose([0.24, 0, 0], [0.12, 0, 0], [0.02, 0, 0], [0.15, 0.35], [0, 0], [0.004, -0.320, 0.075, 0.5], [0.004, -0.335, 0.115, 0.4]),
  /** Across somebody's shoulders: its back is bent round their neck. */
  across: pose([1.30, 0, 0], [0.12, 0, 0], [0, 0, 0], [0.12, 0.30], [-0.2, 0], [-0.03, -0.30, 0.16, 0.7], [-0.03, -0.32, 0.14, 0.5]),
} satisfies Record<string, Pose>;
export const mixed = (o: Pose, a: Pose, b: Pose, k: number): Pose => { for (let i = 0; i < NUMBERS; i++) o[i] = a[i] + (b[i] - a[i]) * k; return o; };

/** Where the joints are and how they are turned; what the graphics card reads is written by `tell`. */
export interface Bones { readonly at: Frame[]; size: number }
export const newBones = (): Bones => ({ at: Array.from({ length: JOINTS }, frame), size: 1 });
/** What pulls at it besides its pose: its feet are held somewhere (the forelegs, the hind legs), its neck and its head are turned some way; and how much of that, 0 to 1. All where its middle is given. */
export interface Held { readonly feet: readonly [readonly number[], readonly number[]]; /** Which way the knees point then. */ readonly knees: readonly number[]; tight: number; readonly neck: Frame; readonly head: Frame; much: number }

const REST: number[][] = Array.from({ length: JOINTS }, () => [0, 0, 0]); REST[RUMP] = [...AT.rump]; REST[BREAST] = [...AT.breast]; REST[NECK] = [...AT.neck]; REST[HEAD] = [...AT.head]; REST[LID] = REST[HEAD]; REST[EAR] = [...AT.ear]; REST[EAR + 1] = [-AT.ear[0], AT.ear[1], AT.ear[2]]; REST[TAIL] = [...AT.tail];
for (let l = 0; l < 4; l++) for (let k = 0; k < 3; k++) REST[LEG + l * EACH + k] = [...spot(l, k as 0)];
const p = [0, 0, 0], q = [0, 0, 0], own = frame();
/** Puts a joint, already turned, where the one before it carries it. */
const carry = (b: Bones, j: number, by: number): void => { const r = REST[j], a = REST[by]; spotOn(b.at[by], r[0] - a[0], r[1] - a[1], r[2] - a[2], b.size, p); b.at[j].set(p, 9); };

/** `f`: its middle. */
export function bend(b: Bones, f: Frame, size: number, v: Pose, held: Held | null): void {
  const { at } = b; b.size = size; const half = v[BACK] / 2, side = v[BACK + 1] / 2, roll = v[BACK + 2] / 2;
  turn(at[RUMP], f, -half, -side, -roll); spotOn(at[RUMP], AT.rump[0] - MIDDLE[0], AT.rump[1] - MIDDLE[1], AT.rump[2] - MIDDLE[2], size, p); at[RUMP].set(p, 9);
  turn(at[BREAST], f, half, side, roll); spotOn(at[BREAST], AT.breast[0] - MIDDLE[0], AT.breast[1] - MIDDLE[1], AT.breast[2] - MIDDLE[2], size, p); at[BREAST].set(p, 9);
  turn(at[NECK], at[BREAST], v[THROAT], v[THROAT + 1], v[THROAT + 2]); if (held && held.much > 0) melt(at[NECK], at[NECK], held.neck, held.much); carry(b, NECK, BREAST);
  turn(at[HEAD], at[NECK], v[FACE], v[FACE + 1], v[FACE + 2]); if (held && held.much > 0) melt(at[HEAD], at[HEAD], held.head, held.much); carry(b, HEAD, NECK);
  for (const [k, e] of [[0, 1], [1, -1]] as const) { turn(at[EAR + k], at[HEAD], -v[EARS + 2 * k], 0, -e * v[EARS + 2 * k + 1]); carry(b, EAR + k, HEAD); }
  turn(at[TAIL], at[RUMP], v[BRUSH], 0, v[BRUSH + 1]); carry(b, TAIL, RUMP);
  for (let l = 0; l < 4; l++) {
    const o = FEET + l * FOOT, pole = [0, 1, 2].map((k) => at[l < 2 ? BREAST : RUMP][6 + k] * (l < 2 ? 1 : -1)), by = l < 2 ? BREAST : RUMP, j = LEG + l * EACH; at[j].set(at[by]); carry(b, j, by); const from = [at[j][9], at[j][10], at[j][11]]; spotOn(at[j], v[o], v[o + 1], v[o + 2], size, q);
    if (held && held.tight > 0) { const to = held.feet[l < 2 ? 0 : 1], aside = (l % 2 ? -0.013 : 0.013) * size; for (let k = 0; k < 3; k++) q[k] += (to[k] + aside * at[by][k] - q[k]) * held.tight; for (let k = 0; k < 3; k++) pole[k] += (held.knees[k] - pole[k]) * held.tight; }
    leg(b, l, at[by], pole, from, q, v[o + 3]);
  }
}
/** Two bones from where it is hung in to the fetlock; the knee before the line between them, the hock behind it. */
function leg(b: Bones, l: number, body: Frame, pole: readonly number[], from: number[], to: number[], back: number): void {
  const [r0, r1, r2] = [0, 1, 2].map((k) => spot(l, k as 0)), a = b.size * hypot(r1[1] - r0[1], r1[2] - r0[2]), c = b.size * hypot(r2[1] - r1[1], r2[2] - r1[2]), way = l < 2 ? 1 : -1, j = LEG + l * EACH, { at } = b;
  let x = to[0] - from[0], y = to[1] - from[1], z = to[2] - from[2]; const far = hypot(x, y, z) || 1e-6, d = clamp(far, Math.abs(a - c) + 0.004, (a + c) * 0.998); x /= far; y /= far; z /= far;
  let [ex, ey, ez] = pole; const t = ex * x + ey * y + ez * z; ex -= t * x; ey -= t * y; ez -= t * z; let m = hypot(ex, ey, ez); if (m < 1e-3) { ex = body[3]; ey = body[4]; ez = body[5]; const u = ex * x + ey * y + ez * z; ex -= u * x; ey -= u * y; ez -= u * z; m = hypot(ex, ey, ez) || 1; } ex /= m; ey /= m; ez /= m;
  const on = (a * a + d * d - c * c) / (2 * d), off = sqrt(Math.max(0, a * a - on * on)), knee = [from[0] + x * on + ex * off, from[1] + y * on + ey * off, from[2] + z * on + ez * off], end = [from[0] + x * d, from[1] + y * d, from[2] + z * d];
  const lay = (k: number, s: readonly number[], e: readonly number[], u: P3, v: P3): void => { const h = hypot(v[1] - u[1], v[2] - u[2]), down: P3 = [0, (v[1] - u[1]) / h, (v[2] - u[2]) / h], ahead: P3 = [0, -down[2], down[1]], f = way * (l < 2 ? 1 : 1); along(at[j + k], down, [0, -ahead[1] * f, -ahead[2] * f], [e[0] - s[0], e[1] - s[1], e[2] - s[2]], [ex, ey, ez]); at[j + k].set([s[0], s[1], s[2]], 9); };
  lay(0, from, knee, r0, r1); lay(1, knee, end, r1, r2); turn(own, at[j + 1], back, 0, 0); own.set([end[0], end[1], end[2]], 9); at[j + 2].set(own);
}
/** Writes a joint as the graphics card wants it: its points were sewn while the kid stood. */
export function tell(m: Float32Array, j: number, f: Frame, size: number, rest: readonly number[] = REST[j]): void {
  const o = j * 16; for (let k = 0; k < 3; k++) { m[o + k] = f[k] * size; m[o + 4 + k] = f[3 + k] * size; m[o + 8 + k] = f[6 + k] * size; m[o + 12 + k] = f[9 + k] - size * (f[k] * rest[0] + f[3 + k] * rest[1] + f[6 + k] * rest[2]); } m[o + 3] = m[o + 7] = m[o + 11] = 0; m[o + 15] = 1;
}
export const hide = (m: Float32Array, j: number): void => { m.fill(0, j * 16, j * 16 + 15); m[j * 16 + 15] = 1; };

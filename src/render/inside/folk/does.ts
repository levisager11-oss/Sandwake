// What the people inside do, as attitudes of a body: standing about, sitting, asleep, at a pot, over a board. Nobody does anything twice in quite the same way:
// every habit runs at a pace of its own and pauses now and then, and whoever has nothing to do shifts, looks round, takes up another rest for their hands.
// From one attitude to another they go by way of others: nobody sits down without bending forward, or lies down without a hand on the floor.
// Everything in the figure's own space (x to the right, y up, z behind), in metres of a body as tall as the pilot's.
import { stroke, type Somebody } from "../../../inside/folk";
import { noise, rand2 } from "../../../world/noise";
import { ALONG, ANKLE, bell, clamp, EACH, ease, FINGER, FOOT, FORE, HAND, HEAD, mix, PALM, REST, THIGH } from "../../pilot/form";
import { ARMS, BEND, bendBack, bendLimbs, BREAST, FACE, FOOT_TURN, GRIP, HIPS, HIPS_TURN, KNEE_POINTS, LEGS, LIMB, newPose, NUMBERS, POINTS, shoulder, SHRUG, TOE, TWIST, type Bones, type Pose } from "../../pilot/bones";
import { go, hang, near, newGait, settle, type Gait, type Ground } from "../../pilot/gait";
import type { Habit } from "./wear";
import { fist, type Tool } from "./limbs";

const PI = Math.PI, TAU = 2 * PI;
/** The attitudes: upright; on a seat; on one knee; cross-legged; lying. */
export const STANDS = 0, SEAT = 1, KNEE = 2, FLOOR = 3, LIES = 4;
export function kindOf(s: Somebody): number {
  if (s.pace > 0.05) return STANDS; const sits = s.seat > 0.15, low = !!s.at && s.at[1] - s.y < 0.52;
  switch (s.does) { case "sleeps": return LIES; case "sits": return SEAT; case "squats": return FLOOR; case "sews": case "plays": return sits ? SEAT : FLOOR; case "tends": return sits ? SEAT : low || !s.at ? KNEE : STANDS; case "weaves": case "winds": return sits ? SEAT : STANDS; case "stirs": case "kneads": return sits ? SEAT : low ? KNEE : STANDS; default: return STANDS; }
}

/** All that is kept of somebody from one picture to the next. */
export interface Doing {
  habit: Habit; gait: Gait; bones: Bones; /** The attitude that is wanted, and the one that was shown last. */ want: Pose; shown: Pose; there: boolean; t: number; /** The time of the house, the same for everybody: what is heard too goes by it. */ clock: number; kind: number; does: string;
  x: number; y: number; z: number; yaw: number; steps: number;
  /** Where the head and the breast look, against the body, and how fast they turn. */ face: Float64Array;
  /** Where the hands work, in the figure's own space, and how much there is such a place. */ at: Float64Array; atFast: Float64Array; given: number; last: Float64Array; moved: number;
  talk: number; /** How far each hand is closed, how far its first finger points. */ grip: number[]; points: number[]; tool: Tool; much: number; lap: number; up: number[];
  /** The way from one attitude to the next: how many stops, when, and how far one is. */ stops: number; times: Float64Array; keys: Pose[]; on: number; lifts: number;
  sat: number; first: number;
}
export function newDoing(habit: Habit, bones: Bones): Doing {
  return { habit, gait: newGait(habit.dice), bones, want: newPose(), shown: newPose(), there: false, t: habit.dice * 371, clock: 0, kind: 0, does: "", x: 0, y: 0, z: 0, yaw: 0, steps: 0, face: new Float64Array(8), at: new Float64Array(3), atFast: new Float64Array(3), given: 0, last: new Float64Array(3), moved: 9,
    talk: 0, grip: [0, 0], points: [0, 0], tool: "", much: 0, lap: 0, up: [0, 1, 0], stops: 0, times: new Float64Array(7), keys: Array.from({ length: 7 }, newPose), on: 0, lifts: 0, sat: 0, first: 0 };
}

type Three = readonly [number, number, number];
/** Where the wrist is, which way the elbow points; twist, bend, grip, shrug. */
type Arm = readonly [number, number, number, number, number, number, number, number, number, number];
interface Key { hips: Three; turn: Three; breast: Three; face: Three; arms: readonly [Arm, Arm]; legs: readonly [Arm, Arm] }
const put = (o: Pose, k: Key): void => { o.set(k.hips, HIPS); o.set(k.turn, HIPS_TURN); o.set(k.breast, BREAST); o.set(k.face, FACE); for (const i of [0, 1]) { o.set(k.arms[i], ARMS + i * LIMB); o.set(k.legs[i], LEGS + i * LIMB); } };
const REACHES: readonly [Arm, Arm] = [[0.20, 0.40, -0.25, 0.8, -0.5, 0.5, 0.3, 0.1, 0.25, 0.02], [-0.20, 0.40, -0.25, -0.8, -0.5, 0.5, 0.3, 0.1, 0.25, 0.02]];

const seated = (high: number, d: number): Key => {
  // On a low seat the knees come up; everybody has their own way of putting their feet.
  const low = 1 - ease(0.16, 0.40, high), ahead = mix(0.40, 0.47, low), y = -high + ANKLE, wide = 0.115 + 0.055 * d, back = d > 0.55 ? 0.13 : 0.035, k = 1 - ease(0.2, 0.44, high);
  return { hips: [0, 0.128, 0.03], turn: [0, 0.10 + 0.1 * k, 0], breast: [0, -0.04, 0], face: [0, 0, 0], arms: REACHES, legs: [[wide, y, -ahead + back, 0.16, back > 0.1 ? -0.10 : 0, 0, 0.18, 1, -0.6, back > 0.1 ? 0.1 : 0], [-wide - 0.01, y, -ahead - 0.02, -0.20, 0, 0, -0.20, 1, -0.6, 0]] };
};
const CROSSED: Key = { hips: [0, 0.135, 0.09], turn: [0, 0.02, 0], breast: [0, -0.10, 0], face: [0, 0, 0], arms: REACHES, legs: [[-0.075, 0.085, -0.265, -1.15, -0.10, 0.75, 1, 0.38, -0.45, 0], [0.085, 0.080, -0.175, 1.15, -0.10, -0.75, -1, 0.34, -0.55, 0]] };
/** On the right knee, sitting back on the heel, the left foot flat before. */
const KNEELS: Key = { hips: [0.02, 0.385, 0.075], turn: [0.05, -0.10, 0.02], breast: [0.02, -0.26, 0], face: [0, -0.1, 0], arms: REACHES, legs: [[0.115, 0.135, 0.215, 0.05, -0.95, 0, 0.10, -0.55, -1, 0.9], [-0.150, ANKLE, -0.290, -0.10, 0, 0, -0.16, 1, -0.5, 0]] };
/** Between standing and the floor: low over the feet, a hand reaching down. */
const CROUCHES: Key = { hips: [0.02, 0.42, 0.10], turn: [0.06, -0.42, 0.04], breast: [0.05, -0.78, 0.06], face: [0, -0.45, 0], arms: [[0.30, 0.10, -0.12, 0.8, 0.3, 0.6, 0.5, -0.7, 0.1, 0.10], [-0.16, 0.42, -0.30, -0.9, 0, 0.4, 0.4, 0.2, 0.3, 0.02]], legs: [[0.13, 0.125, 0.02, 0.35, -0.25, 0, 0.45, 0.35, -1, 0.25], [-0.13, ANKLE, -0.12, -0.3, 0, 0, -0.4, 0.4, -1, 0]] };
/** On one side with a hand on the floor: on the way down to lie, or up again. */
const PROPS: Key = { hips: [0.02, 0.150, 0.08], turn: [0.55, 0.05, 0.42], breast: [0.45, -0.18, 0.50], face: [0.2, -0.25, 0.25], arms: [[0.40, 0.075, 0.36, 0.7, 0.1, 0.8, 0.6, -1.0, 0.03, 0.18], [0.08, 0.30, -0.16, -0.5, 0.4, 0.5, 0.2, 0.2, 0.25, 0.02]], legs: [[0.06, 0.075, -0.44, 0.9, -0.3, 0.7, 1, 0.1, -0.3, 0], [0.00, 0.120, -0.36, 0.5, -0.2, 0.4, 0.7, 0.9, -0.4, 0]] };
/** Asleep on the right side, the head on the arm. */
const ASIDE: Key = { hips: [0, 0.185, 0.10], turn: [PI / 2, 0, PI / 2 - 0.05], breast: [PI / 2 - 0.10, -0.12, PI / 2 - 0.10], face: [PI / 2 + 0.05, -0.28, PI / 2 - 0.14], arms: [[0.13, 0.055, 0.745, 1, -0.15, -0.15, -0.3, 0.1, 0.12, 0.10], [0.285, 0.075, 0.400, 0.35, 0.9, -0.5, 1.0, 0.15, 0.25, 0.02]], legs: [[0.13, 0.075, -0.565, 1.3, -0.75, 1.35, 1, 0.02, 0.1, 0], [0.19, 0.165, -0.440, 1.2, -0.65, 1.30, 1, 0.14, 0.25, 0]] };
/** Asleep on the back, one knee up, a hand on the belly. */
const ABACK: Key = { hips: [0, 0.148, 0.16], turn: [0.04, 1.50, 0.02], breast: [0.02, 1.46, 0.03], face: [0.30, 1.20, 0.10], arms: [[0.05, 0.335, 0.36, 1, -0.15, 0.25, 0.15, 0.25, 0.32, 0.02], [-0.36, 0.095, 0.36, -0.7, -0.1, 0.8, -0.9, 0.1, 0.38, 0.04]], legs: [[0.13, ANKLE, -0.33, 0.18, 0, 0, 0.22, 1, -0.1, 0], [-0.13, 0.085, -0.660, -0.45, 1.20, 0, -0.35, 1, 0, 0]] };

const S = [0, 0, 0], F = [0, 0, 0];
/** Puts a wrist somewhere, the elbow pointing down and out as arms do. (Which way the palm turns: see `aim`.) */
function arm(v: Pose, k: number, x: number, y: number, z: number, grip: number, bend = 0.1, out = 0.62, down = 0.62, back = 0.42): void { const o = ARMS + k * LIMB, s = k ? -1 : 1; v[o] = x; v[o + 1] = y; v[o + 2] = z; v[o + POINTS] = out * s; v[o + POINTS + 1] = -down; v[o + POINTS + 2] = back; v[o + GRIP] = grip; v[o + BEND] = bend; v[o + SHRUG] = 0.02; }
/** Turns the hand so that its thumb points along (x, y, z), as far as a wrist goes. (After this the arms have to be bent again.) */
function aim(v: Pose, b: Bones, k: number, x: number, y: number, z: number, share = 1): void {
  const m = b.m, f = (FORE + k * EACH) * 12, side = k ? -1 : 1, ax = ALONG[0] * side, ay = ALONG[1], dx = m[f] * ax + m[f + 3] * ay, dy = m[f + 1] * ax + m[f + 4] * ay, dz = m[f + 2] * ax + m[f + 5] * ay, tx = -m[f + 6], ty = -m[f + 7], tz = -m[f + 8];
  const c = x * tx + y * ty + z * tz, q = x * (dy * tz - dz * ty) + y * (dz * tx - dx * tz) + z * (dx * ty - dy * tx), a = Math.abs(c) + Math.abs(q) < 1e-6 ? 0 : clamp(Math.atan2(q, c), -1.9, 1.9) * side, o = ARMS + k * LIMB + TWIST; v[o] += (a - v[o]) * share;
}
/** Another arm in place of this one, by a share. */
const rests = new Float64Array(LIMB), kept = new Float64Array(LIMB);
function blend(v: Pose, k: number, much: number): void { const o = ARMS + k * LIMB; for (let i = 0; i < LIMB; i++) v[o + i] = mix(v[o + i], rests[i], much); }

/** Something that changes now and then, at its own pace: which of `n` it is now, which it was before, and how far it has got from one to the other. */
const turn3 = { now: 0, was: 0, k: 1 };
function habitual(d: Doing, salt: number, every: number, n: number, takes: number): typeof turn3 { const q = d.t / every + d.habit.dice * 7 + salt * 0.37, i = Math.floor(q); turn3.now = Math.floor(rand2(i, salt, 700 + Math.floor(d.habit.dice * 997)) * n); turn3.was = Math.floor(rand2(i - 1, salt, 700 + Math.floor(d.habit.dice * 997)) * n); turn3.k = ease(0, takes / every, q - i); return turn3; }

/** Hands of somebody who only stands: 0 they hang, 1 one in the other before the belly, 2 in each other's sleeves, 3 one at the sash, 4 behind the back. */
function standing(v: Pose, b: Bones, way: number, much: number, sway: number): void {
  if (way === 0 || much <= 0) return; const y = v[HIPS + 1] - 0.953, x = v[HIPS], z = v[HIPS + 2];
  const lay = (k: number, X: number, Y: number, Z: number, grip: number, bend: number, out: number, down: number, back: number, tx: number, ty: number, tz: number): void => { const o = ARMS + k * LIMB; for (let i = 0; i < LIMB; i++) rests[i] = v[o + i]; arm(v, k, X + x, Y + y + sway, Z + z, grip, bend, out, down, back); bendBack(b, v); bendLimbs(b, v); aim(v, b, k, tx, ty, tz); for (let i = 0; i < LIMB; i++) { const w = v[o + i]; v[o + i] = rests[i]; rests[i] = w; } blend(v, k, much); };
  if (way === 1) { lay(0, 0.052, 1.000, -0.262, 0.42, 0.25, 0.8, 0.5, 0.5, -0.2, 0.9, -0.4); lay(1, -0.040, 0.982, -0.238, 0.45, 0.20, 0.8, 0.5, 0.5, 0.2, 0.9, -0.4); }
  else if (way === 2) { lay(0, -0.012, 1.100, -0.285, 0.56, 0.42, 0.85, 0.75, 0.15, 0.1, 1, -0.1); lay(1, 0.020, 1.068, -0.240, 0.50, 0.30, 0.85, 0.75, 0.15, -0.1, 1, -0.1); }
  else if (way === 3) lay(0, 0.150, 1.062, -0.205, 0.55, 0.35, 0.9, 0.2, 0.75, -0.3, 0.6, -0.7);
  else { lay(0, 0.035, 0.985, 0.225, 0.40, 0.1, 0.9, 0.2, 0.3, 0.2, 0.9, 0.2); lay(1, -0.055, 0.960, 0.235, 0.40, 0.1, 0.9, 0.2, 0.3, -0.2, 0.9, 0.2); }
}
/** Hands of somebody who sits, on a seat or on the floor: 0 on both thighs, 1 one in the other, 2 one forearm along a thigh, 3 in each other's sleeves. */
function resting(v: Pose, b: Bones, way: number, much: number, floor: boolean): void {
  if (much <= 0) return; const h = v[HIPS + 1], z = v[HIPS + 2], kn = floor ? 0.085 : 0;
  const lay = (k: number, X: number, Y: number, Z: number, grip: number, bend: number, out: number, down: number, back: number, tx: number, ty: number, tz: number): void => { const o = ARMS + k * LIMB; for (let i = 0; i < LIMB; i++) rests[i] = v[o + i]; arm(v, k, X, Y + h, Z + z, grip, bend, out, down, back); bendBack(b, v); bendLimbs(b, v); aim(v, b, k, tx, ty, tz); for (let i = 0; i < LIMB; i++) { const w = v[o + i]; v[o + i] = rests[i]; rests[i] = w; } blend(v, k, much); };
  if (way === 0) { lay(0, 0.165 + kn * 1.3, 0.165 + kn * 0.2, -0.245, 0.20, 0.30, 0.95, 0.15, 0.55, -0.9, 0.2, -0.3); lay(1, -0.170 - kn * 1.3, 0.160 + kn * 0.2, -0.265, 0.24, 0.30, 0.95, 0.15, 0.55, 0.9, 0.2, -0.3); }
  else if (way === 1) { lay(0, 0.048, 0.155, -0.250, 0.42, 0.25, 0.9, 0.35, 0.45, -0.3, 0.9, -0.3); lay(1, -0.050, 0.140, -0.228, 0.40, 0.25, 0.9, 0.35, 0.45, 0.3, 0.9, -0.3); }
  else if (way === 2) { lay(0, 0.130 + kn, 0.190, -0.330, 0.34, 0.45, 0.95, 0.15, 0.5, -0.4, 0.8, -0.3); lay(1, -0.170 - kn * 1.3, 0.160, -0.235, 0.22, 0.30, 0.95, 0.15, 0.55, 0.9, 0.2, -0.3); }
  else { lay(0, -0.012, 0.202, -0.262, 0.56, 0.42, 0.9, 0.6, 0.25, 0.1, 1, -0.1); lay(1, 0.020, 0.170, -0.218, 0.50, 0.30, 0.9, 0.6, 0.25, -0.1, 1, -0.1); }
}
const pauses = (d: Doing, salt: number, pace: number, least: number): number => ease(least, least + 0.25, noise(d.t * pace, 3.3 + salt + d.habit.dice * 40, 711));

const mine = new Float64Array(3);
/** From the room into the figure's own space. (`k`: how tall it is.) */
function into(d: Doing, x: number, y: number, z: number, out: Float64Array): void { const c = Math.cos(d.yaw), s = Math.sin(d.yaw), dx = x - d.x, dz = z - d.z; out[0] = dx * c + dz * s; out[1] = y - d.y; out[2] = -dx * s + dz * c; }

type Reach = (i: number, X: number, Y: number, Z: number, grip: number, bend: number, tx: number, ty: number, tz: number, much?: number, out?: number, down?: number, back?: number) => void;
const hands_ = { x: 0, y: 0, z: 0, bends: 0, side: 0 };
/** At a loom: a bobbin goes from one hand to the other behind the threads, is drawn tight, and then the comb beats the shoot down, twice; and a hand's breadth farther on it begins anew. */
function weaves(d: Doing, reach: Reach, hasAt: boolean, dt: number): typeof hands_ {
  d.first += dt * 0.42 * d.habit.lively * (0.35 + 0.65 * pauses(d, 16, 0.07, -0.40)); const beat = d.first, n = Math.floor(beat), q = beat - n, way = n % 2 ? -1 : 1, along = 0.16 * Math.sin(n * 0.7 + d.habit.dice * 9), cx = (hasAt ? d.at[0] : 0) + along * 0.7, cy = hasAt ? d.at[1] : 1.05, cz = (hasAt ? d.at[2] : -0.62) + 0.07;
  const goes = ease(0.02, 0.30, q), draws = ease(0.34, 0.54, q) * (1 - ease(0.60, 0.74, q)), beats = ease(0.60, 0.70, q) * (1 - ease(0.94, 1.0, q)), hit = beats * (0.5 - 0.5 * Math.cos(clamp((q - 0.68) / 0.26, 0, 1) * 2 * TAU));
  // (The hand that gives, and the one that takes.)
  const gives = way * mix(0.17, 0.035, goes * (1 - ease(0.34, 0.5, q))), takes = -way * mix(0.045, 0.24, draws), i = way > 0 ? 0 : 1; const lift = 0.05 * draws - 0.075 * hit;
  reach(i, cx + mix(gives, way * 0.07, beats), cy + mix(0.01, 0.10 + lift, beats), cz + 0.05 - 0.035 * goes, mix(0.62, 0.78, beats), 0.2, -way * 0.4, 0.8, -0.35, 1, 0.75, 0.6, 0.4); reach(1 - i, cx + mix(takes, -way * 0.10, beats), cy + 0.03 * draws + mix(0, 0.02, beats), cz + 0.05 + 0.05 * draws, 0.55, 0.3, way * 0.4, 0.8, -0.35, 1, 0.75, 0.6, 0.4);
  hands_.x = cx; hands_.y = cy + 0.03; hands_.z = cz; hands_.bends = 0.10 + 0.05 * hit; hands_.side = 0.04 * way * draws; return hands_;
}
/** Winds a ball: one hand holds it before the breast and turns it a little now and then, the other goes round it with the thread. */
function winds(d: Doing, reach: Reach, hips: number, back: number, dt: number): typeof hands_ {
  const on = 0.15 + 0.85 * pauses(d, 17, 0.08, -0.42); d.first += dt * 8.2 * d.habit.lively * on; const a = d.first, tips = 0.5 * Math.sin(a * 0.11), y = hips + 0.255 + 0.012 * Math.sin(a * 0.13), z = back - 0.335;
  reach(1, -0.055, y, z, 0.50, 0.30, 0.55 + tips * 0.4, 0.75, -0.2, 1, 0.8, 0.5, 0.4); reach(0, 0.035 + 0.075 * Math.cos(a), y + 0.035 + 0.070 * Math.sin(a), z - 0.035 + 0.035 * Math.sin(a + 0.8), 0.60, 0.25, -0.6, 0.65, -0.3, 1, 0.8, 0.5, 0.4);
  hands_.x = 0; hands_.y = y; hands_.z = z; hands_.bends = 0.08; hands_.side = 0; return hands_;
}

/** Moves somebody on by `dt`: works out how they are now and bends their joints. Places come in metres of the room, `k` is how tall they are (1: as the pilot). */
export function act(d: Doing, s: Somebody, k: number, ground: Ground, dt: number): void {
  const { habit, gait, want: v, bones: b, face } = d, kind = kindOf(s), x = s.x / k, y = s.y / k, z = s.z / k, walks = kind === STANDS && s.pace > 0.05; d.t += dt; const t = d.t, fresh = !d.there || Math.hypot(x - d.x, z - d.z) > 2.6 + 6 * dt;
  const was = { x: d.x, y: d.y, z: d.z, yaw: d.yaw };
  // --- Where the body is, and the legs ---
  let still = 0;
  if (kind === STANDS) {
    if (fresh) gait.fresh = true; else if (d.kind !== STANDS) land(d, kind, x, z, s.yaw, ground);
    const step = clamp(0.36 + 0.36 * s.pace / k, 0.40, 0.80) * habit.stride; if (walks) d.steps += s.pace / k * dt / step; else if (d.steps % 1 > 0.02) d.steps += (Math.ceil(d.steps) - d.steps) * (1 - Math.exp(-6 * dt));
    go(gait, { x, y, z, yaw: s.yaw, pitch: 0, pace: s.pace / k, gait: d.steps, slide: 0, wind: CALM, breath: 0.12 * habit.lively, step }, v, b, ground, dt, false); d.x = x; d.y = y; d.z = z; d.yaw = gait.yaw; still = 1 - gait.going;
    // (Arms that hang go round with the shoulders.)
    { const c = Math.cos(face[4]), n = Math.sin(face[4]); v[BREAST] += face[4]; for (const o of [ARMS, ARMS + LIMB]) { const a = v[o] - v[HIPS], q = v[o + 2] - v[HIPS + 2], e = v[o + POINTS], f = v[o + POINTS + 2]; v[o] = v[HIPS] + a * c - q * n; v[o + 2] = v[HIPS + 2] + a * n + q * c; v[o + POINTS] = e * c - f * n; v[o + POINTS + 2] = e * n + f * c; } }
    // People in long robes swing their arms little, and the old ones stoop.
    for (const i of [0, 1]) { const o = ARMS + i * LIMB; for (let q = 0; q < LIMB; q++) rests[q] = v[o + q]; hang(v, b, i, 0.05, 0.16, 0.34, 0.4); for (let q = 0; q < LIMB; q++) { const w = v[o + q]; v[o + q] = rests[q]; rests[q] = w; } rests[GRIP] = 0.24; rests[TWIST] = 0.2; rests[BEND] = 0.1; rests[SHRUG] = v[o + SHRUG]; blend(v, i, mix(0.35, 0.60, 1 - habit.lively * 0.5)); }
    v[HIPS_TURN + 1] -= habit.stoop * 0.4; v[BREAST + 1] -= habit.stoop * 1.5; v[HIPS + 2] += habit.stoop * 0.25;
  } else {
    d.x = x; d.y = y; d.z = z; d.yaw = s.yaw; const breath = Math.sin(t * 1.55 * habit.lively), sway = noise(t * 0.11, 4.4 + habit.dice * 21, 712), shift = clamp(2.4 * noise(t * 0.05, 8.1 + habit.dice * 33, 713), -1, 1);
    if (kind === LIES) { const { aback } = habit; put(v, aback ? ABACK : ASIDE); const slow = Math.sin(t * 1.15); if (aback) { v[BREAST + 1] += 0.016 * slow; v[ARMS + 1] += 0.010 * slow; } else { v[BREAST + 2] += 0.014 * slow; v[ARMS + LIMB + 1] += 0.004 * slow; v[BREAST + 1] += 0.012 * slow; } v[FACE + 1] += 0.05 * sway; v[LEGS + LIMB] += 0.02 * shift; }
    else {
      put(v, kind === SEAT ? seated(s.seat / k, habit.dice) : kind === FLOOR ? CROSSED : KNEELS); const lean = habitual(d, 1, 34, 3, 2.2), of = (n: number): number => kind === SEAT ? [-0.05, 0.10, -0.24][n] : [-0.02, 0.05, -0.12][n];
      v[BREAST] += face[4]; const how = (kind === KNEE ? 0 : mix(of(lean.was), of(lean.now), lean.k)) - habit.stoop * 1.2; v[BREAST + 1] += how + 0.011 * breath; v[HIPS_TURN + 1] += how * 0.35; v[BREAST + 2] += 0.030 * shift + 0.012 * sway; v[HIPS] += 0.014 * shift; v[HIPS_TURN + 2] += 0.02 * shift; v[BREAST] += 0.05 * sway;
      if (kind !== KNEE) { const w = habitual(d, 2, 23, 4, 1.6), first = (w.was + habit.rests) % 4, second = (w.now + habit.rests) % 4, q = w.k; resting(v, b, first, 1, kind === FLOOR); resting(v, b, second, q, kind === FLOOR); }
      else { arm(v, 0, 0.17, 0.43, -0.20, 0.25); arm(v, 1, -0.150, 0.560, -0.285, 0.30, 0.4, 0.9, 0.1, 0.5); bendBack(b, v); bendLimbs(b, v); aim(v, b, 0, -0.7, 0.4, -0.3); aim(v, b, 1, 0.9, 0.2, -0.3); }
    }
  }
  if (fresh) d.there = false;
  // --- Where the hands work: they follow a place that moves, a little late ---
  const given = s.at && kind !== LIES ? 1 : 0; if (s.at) { into(d, s.at[0] / k, s.at[1] / k, s.at[2] / k, mine); if (d.given < 0.02 || !d.there) { d.at.set(mine); d.atFast.set(mine); d.last.set(mine); } if (Math.hypot(mine[0] - d.last[0], mine[1] - d.last[1], mine[2] - d.last[2]) > 0.03) { d.moved = 0; d.last.set(mine); } const q = 1 - Math.exp(-(s.does === "turns" ? 40 : 7) * dt); for (let i = 0; i < 3; i++) d.at[i] += (mine[i] - d.at[i]) * q; }
  d.moved += dt; d.given += clamp(given - d.given, -dt / 0.5, dt / 0.5); const hasAt = d.given > 0.01, G = ease(0, 1, d.given);
  for (const i of [0, 1]) d.points[i] += (0 - d.points[i]) * (1 - Math.exp(-6 * dt));
  let tool: Tool = "", focus = hasAt ? 1 : 0, fx = d.at[0], fy = d.at[1], fz = d.at[2], tilt = 0; const does = s.does, [ax, ay, az] = d.at;
  const reach = (i: number, X: number, Y: number, Z: number, grip: number, bend: number, tx: number, ty: number, tz: number, much = 1, out = 0.62, down = 0.62, back = 0.42): void => { const o = ARMS + i * LIMB; if (much < 1) for (let q = 0; q < LIMB; q++) rests[q] = v[o + q]; arm(v, i, X, Y, Z, grip, bend, out, down, back); bendBack(b, v); bendLimbs(b, v); aim(v, b, i, tx, ty, tz); if (much < 1) { for (let q = 0; q < LIMB; q++) { const w = v[o + q]; v[o + q] = rests[q]; rests[q] = w; } blend(v, i, much); } };
  if (kind === STANDS && (does === "stands" || does === "sits" || does === "squats" || does === "sleeps" || does === "sews" || does === "plays" || !hasAt && does !== "carries" && does !== "beckons")) {
    const w = habitual(d, 3, 27, 5, 1.5), wide = habit.wide ? 4 : 5, first = (w.was + habit.rests) % wide, second = (w.now + habit.rests) % wide, q = w.k, sway = 0.003 * Math.sin(t * 1.6), quiet = still * still; standing(v, b, first, quiet * (1 - q), sway); standing(v, b, second, quiet * q, sway);
  }
  // Something on a pot's, a table's or a fire's height is worked on bent forward; what is farther away needs a longer back.
  const bends = (much: number, side = 0): void => { v[BREAST + 1] -= much; v[HIPS_TURN + 1] -= much * 0.35; v[HIPS + 2] += much * 0.16; v[BREAST] += side; if (kind === STANDS) settle(v); };
  if (does === "stirs" && hasAt && !walks) {
    tool = "ladle"; const slow = 1.9 * habit.lively, on = 0.25 + 0.75 * pauses(d, 1, 0.09, -0.35); d.first += dt * slow * on; const a = d.first, r = 0.060 + 0.018 * noise(t * 0.2, 9, 714), px = ax + Math.cos(a) * r, pz = az + Math.sin(a) * r * 0.8, py = ay - 0.03 + 0.012 * noise(t * 0.9, 2, 715);
    bends(kind === STANDS ? 0.10 + 0.25 * clamp((-az - 0.42) / 0.3, 0, 1) + 0.25 * clamp(1.0 - ay, 0, 0.6) : 0.10, 0.03 * Math.sin(a));
    // The ladle leans towards whoever holds it: its upper end is as far from the pot as it is long.
    let ux = 0.14 + 0.10 * Math.cos(a), uy = 0.90, uz = 0.42 + 0.10 * Math.sin(a); const l = Math.hypot(ux, uy, uz); ux /= l; uy /= l; uz /= l; d.up[0] = ux; d.up[1] = uy; d.up[2] = uz; const hx = px + ux * 0.44, hy = py + uy * 0.44, hz = pz + uz * 0.44;
    reach(0, hx + 0.045, hy + 0.030, hz + 0.075, 0.86, 0.15, ux, uy, uz, G); if (kind === STANDS) { const w = pauses(d, 7, 0.06, -0.1); reach(1, mix(ax - 0.20, -0.165, w), mix(ay + 0.075, 1.045, w), mix(az + 0.12, -0.150, w), 0.45, 0.35, 0.5, 0.5, -0.6, G, 0.9, 0.3, 0.6); }
    if (pauses(d, 12, 0.05, 0.28) > 0) focus = 0.35;
  } else if (does === "kneads" && hasAt && !walks) {
    // Push, fold, a quarter turn: with the weight of the back, never quite in the same time.
    d.first += dt * 0.88 * habit.lively * (0.35 + 0.65 * pauses(d, 2, 0.08, -0.45)); const n = Math.floor(d.first), q = d.first - n, push = ease(0.05, 0.42, q) * (1 - ease(0.48, 0.92, q)), folds = n % 4 === 3 ? bell((q - 0.5) / 0.5) : 0, far = clamp((-az - 0.40) / 0.3, 0, 1);
    bends((kind === STANDS ? 0.20 + 0.22 * far + 0.25 * clamp(0.95 - ay, 0, 0.5) : 0.12) + 0.12 * push * (1 - folds), 0.05 * folds); const near_ = 0.065 - 0.115 * push;
    reach(0, ax + 0.068 + 0.05 * folds, ay + 0.078 + 0.02 * (1 - push) + 0.12 * folds, az + 0.095 + near_ - 0.05 * folds, 0.30 + 0.2 * (1 - push), -0.55 * push - 0.10, -0.95, 0.1, -0.15, G, 0.8, 0.35, 0.45); reach(1, ax - 0.068 - 0.03 * folds, ay + 0.078 + 0.02 * (1 - push) - 0.01 * folds, az + 0.095 + near_ * (1 - folds), 0.30 + 0.2 * (1 - push), -0.55 * push - 0.10, 0.95, 0.1, -0.15, G, 0.8, 0.35, 0.45);
  } else if (does === "sews" && !walks) {
    // A stitch: in, round, and the thread drawn out to the side. Now and then the cloth is smoothed.
    tool = "needle"; const beat = t * 0.40 * habit.lively + 0.22 * Math.sin(t * 0.31), n = Math.floor(beat), q = beat - n, draw = ease(0.34, 0.62, q) * (1 - ease(0.72, 0.98, q)), poke = bell((q - 0.16) / 0.15), long = 0.8 + 0.4 * rand2(n, 5, 717), hy = v[HIPS + 1] + 0.175, hz = v[HIPS + 2] - 0.315, small = 0.005 * Math.sin(t * 8) * bell((q - 0.22) / 0.2), wander = 0.03 * noise(t * 0.07, 6, 718);
    bends(0.16 + 0.02 * draw); reach(0, 0.105 + wander + 0.17 * draw * long, hy + 0.10 * draw * long + small, hz - 0.025 * poke + 0.05 * draw, 0.66, 0.30, -0.35, 0.75, -0.55, 1, 0.8, 0.5, 0.4); reach(1, -0.105 + wander, hy - 0.005 + 0.004 * Math.sin(t * 1.1), hz + 0.015, 0.55, 0.40, 0.45, 0.80, -0.3, 1, 0.8, 0.5, 0.4); d.up[0] = -0.75; d.up[1] = 0.45 - 0.7 * draw; d.up[2] = -0.35;
    focus = pauses(d, 13, 0.07, 0.34) > 0 ? 0.3 : 1; fx = wander; fy = hy + 0.05; fz = hz - 0.03;
  } else if ((does === "weaves" || does === "winds") && !walks) {
    const w = does === "weaves" ? weaves(d, reach, hasAt, dt) : winds(d, reach, v[HIPS + 1], v[HIPS + 2], dt); bends(w.bends, w.side); focus = pauses(d, 15, 0.06, 0.36) > 0 ? 0.35 : 1; fx = w.x; fy = w.y; fz = w.z;
  } else if (does === "tends" && !walks) {
    tool = "poker"; const tx = hasAt ? ax : 0.1, ty = hasAt ? ay : 0.1, tz = hasAt ? az : -1.1, act_ = pauses(d, 3, 0.11, -0.08); d.first += dt * (0.3 + 2.4 * act_); const stir = act_ * (0.075 * Math.sin(d.first * 1.7) + 0.03 * Math.sin(d.first * 3.9)), prod = act_ * 0.07 * Math.max(0, Math.sin(d.first * 0.9)), seatY = v[HIPS + 1];
    // The iron points into the fire, held as far from it as it is long.
    let hx = 0.20 + 0.35 * tx, hy = seatY + 0.18 + 0.16 * clamp(ty - 0.2, -0.2, 1), hz = v[HIPS + 2] - 0.42; let ux = hx - tx - stir, uy = hy - ty, uz = hz - tz; const l = Math.hypot(ux, uy, uz) || 1, more = clamp(l - 0.64 - prod, -0.14, 0.16); ux /= l; uy /= l; uz /= l; hx -= ux * more; hy -= uy * more; hz -= uz * more; bends(0.10 + 0.5 * Math.max(0, more), -0.08); d.up[0] = ux; d.up[1] = uy; d.up[2] = uz;
    reach(0, hx + 0.02, hy + 0.045, hz + 0.075, 0.90, 0.05, ux, uy, uz, 1, 0.75, 0.55, 0.5); fx = tx; fy = ty + 0.1; fz = tz; focus = pauses(d, 14, 0.06, 0.3) > 0 ? 0.4 : 1;
  } else if (does === "carries") {
    tool = "jar"; const h = v[HIPS + 1] - 0.953, zz = v[HIPS + 2], bob = 0.006 * noise(t * 0.6, 3, 719); reach(0, 0.272 + v[HIPS], 1.675 + h + bob, -0.085 + zz, 0.26, 0.12, 0.25, 0.6, -0.75, 1, 0.95, 0.45, 0.15); v[ARMS + SHRUG] = 0.16; v[BREAST + 2] -= 0.045; v[HIPS] += 0.012; tilt = -0.10;
    const free = pauses(d, 9, 0.04, 0.1) * (1 - gait.going * 0.6); if (free > 0) reach(1, 0.075 + v[HIPS], 1.500 + h, -0.225 + zz, 0.30, 0.3, 0.2, 0.9, -0.3, free * 0.0); focus = 0;
  } else if (does === "bears") {
    // Both arms under something wide and heavy: the back leans against its weight.
    const h = v[HIPS + 1] - 0.953, zz = v[HIPS + 2]; v[BREAST + 1] += 0.09; reach(0, 0.235 + v[HIPS], 0.985 + h, -0.330 + zz, 0.55, 0.30, -0.15, 0.35, -0.9, 1, 0.75, 0.55, 0.45); reach(1, -0.235 + v[HIPS], 0.985 + h, -0.330 + zz, 0.55, 0.30, 0.15, 0.35, -0.9, 1, 0.75, 0.55, 0.45); v[ARMS + SHRUG] = v[ARMS + LIMB + SHRUG] = 0.03; focus = 0;
  } else if (does === "studies" && !walks) {
    // Now and then a hand goes to it, follows a line for a while, and comes back.
    const T = 11 / habit.lively, q = d.t / T + habit.dice * 3, n = Math.floor(q), p = q - n, on = hasAt ? ease(0.10, 0.24, p) * (1 - ease(0.62, 0.76, p)) * (rand2(n, 3, 720) < 0.8 ? 1 : 0) : 0, slow = noise(t * 0.35, 3.1, 721), lx = ax + 0.10 * noise(t * 0.22, 1.7, 722), ly = ay + 0.09 * slow, lz = az; bends(0.05 + 0.05 * on - 0.04 * noise(t * 0.08, 6, 723));
    if (on > 0) { lean(v, b, 0, lx, ly, lz, on * 0.6); touch(d, v, b, 0, lx, ly, lz + 0.012, on, 0.16, 0.22, 0.55); }
    const w = habitual(d, 4, 31, 3, 1.5), sw = 0.002 * Math.sin(t * 1.6), ways = habit.wide ? [1, 0, 1] : [4, 0, 1]; for (let i = 0; i < LIMB; i++) kept[i] = v[ARMS + i]; standing(v, b, ways[w.was], still * (1 - w.k), sw); standing(v, b, ways[w.now], still * w.k, sw); if (on > 0) { rests.set(kept); blend(v, 0, on); }
    fx = lx + 0.12 * noise(t * 0.17, 8, 724); fy = ly + 0.16 * noise(t * 0.13, 9, 725) + 0.05; fz = lz; tilt = 0.10 * noise(t * 0.10, 11, 726);
  } else if (does === "beckons") {
    // Come with me: an arm held out, palm up, and three times the forearm and the fingers draw in. Then the arm sinks, waits, and begins again. (The body turns a little the other way: this is where we go.)
    const T = 3.9, q = (d.first += dt / T), p = q - Math.floor(q), on = ease(0, 0.12, p) * (1 - ease(0.76, 0.94, p)), beat = on * (0.5 - 0.5 * Math.cos(clamp((p - 0.13) / 0.60, 0, 1) * 3 * TAU)) ** 0.8, h = v[HIPS + 1] - 0.953, look = clamp(face[0], -0.8, 0.8), c = Math.cos(look * 0.8), sn = Math.sin(look * 0.8), X = 0.30 - 0.05 * beat, Z = -0.47 + 0.20 * beat;
    reach(0, X * c - Z * sn, 1.175 + 0.135 * beat + h, X * sn + Z * c, 0.10 + 0.62 * beat, 0.05 + 0.75 * beat, 0.95, 0.22, 0.10, 0.18 + 0.82 * on, 0.55, 0.85, 0.15); v[ARMS + SHRUG] += 0.05 * on; v[BREAST] += 0.12 * look - 0.10 * on; v[BREAST + 1] -= 0.02 + 0.05 * beat; if (walks) v[ARMS + LIMB + GRIP] = 0.25; focus = 0; tilt = -0.05 * on - 0.05 * beat;
  } else if (does === "points" && hasAt) {
    const wag = 0.015 * noise(t * 0.8, 5, 727); v[BREAST] += 0.22 * clamp(Math.atan2(ax, -az), -1, 1); touch(d, v, b, 0, ax, ay + wag, az, G, 0.0, 0.95, 1, 0.5285); focus = 0.5;
  } else if (does === "plays" && !walks) {
    // A hand goes to the hollow, takes, and lets go at the next; else it rests, and now and then a chin is propped.
    /* (The way of the hand is told by the game, over the rim and from hollow to hollow: whatever were added here would leave the stones hanging under it.) */ const pinch = 0.35 + 0.35 * ease(0.1, 0.35, d.moved); bends(0.10 + 0.16 * G); if (hasAt) { lean(v, b, 0, ax, ay, az, G); touch(d, v, b, 0, ax, ay + 0.004, az, G, 0.55, pinch, 0.25); }
    const muses = pauses(d, 6, 0.07, 0.02) * (1 - G * 0.6); if (muses > 0) { const h = v[HIPS + 1]; reach(1, -0.060 + 0.6 * Math.sin(v[BREAST]), h + 0.445, v[HIPS + 2] - 0.300 + 0.15 * v[BREAST + 1], 0.55, 0.40, 0.55, 0.75, 0.1, muses, 0.5, 0.95, 0.0); } focus = hasAt ? 1 : 0.6; if (!hasAt) { fx = 0; fy = 0.35; fz = -0.55; focus = 0.75; }
  } else if (does === "rakes" && hasAt && !walks) {
    rakes(d, v, bends, reach, G); focus = 1; if (pauses(d, 15, 0.05, 0.30) > 0) focus = 0.35; tool = "rake";
  } else if (does === "hammers" && hasAt && !walks) {
    hammers(d, v, bends, reach, G); focus = 1; tool = "hammer";
  } else if (does === "turns" && hasAt && !walks) {
    // Both hands on the handle: arms and back go round with it.
    const up = ay - 1.05, off = -az - 0.52; bends(0.18 + 0.38 * clamp(off, -0.3, 0.6) - 0.30 * clamp(up, -0.6, 0.6), 0.25 * clamp(ax, -0.5, 0.5)); v[HIPS + 2] -= 0.12 * clamp(off, -0.4, 0.6); v[HIPS + 1] += 0.05 * Math.min(0, up); settle(v);
    reach(0, ax + 0.045, ay + 0.030, az + 0.082, 0.92, 0.10, -1, 0.05, 0, G, 0.65, 0.65, 0.4); reach(1, ax - 0.105, ay + 0.030, az + 0.082, 0.92, 0.10, 1, 0.05, 0, G, 0.65, 0.65, 0.4); focus = 0.6;
  }
  d.up = d.up; d.lap += ((does === "sews" && !walks ? 1 : 0) - d.lap) * (1 - Math.exp(-5 * dt)); if (tool !== d.tool) { d.much -= dt / 0.22; if (d.much <= 0 || !d.there) { d.much = 0; d.tool = tool; } } else d.much = tool ? Math.min(1, d.much + dt / 0.35) : 0;

  // --- Whoever speaks moves a little: the head with the words, a hand that lies idle goes along with some of them ---
  d.talk += (clamp(s.speaks, 0, 1) - d.talk) * (1 - Math.exp(-7 * dt)); const talk = d.talk;
  if (talk > 0.02 && kind !== LIES && (does === "stands" || does === "sits" || does === "squats" || does === "plays" && !hasAt || does === "carries")) {
    const says = talk * ease(-0.10, 0.25, noise(t * 0.45, 7.7 + habit.dice * 9, 730)) * (1 - gait.going * 0.5 * (kind === STANDS ? 1 : 0)), i = does === "carries" || habit.dice > 0.5 ? 1 : 0, side = i ? -1 : 1, base = kind === STANDS ? v[HIPS + 1] + 0.17 : v[HIPS + 1] + 0.27, beat = noise(t * 1.9, 2.2, 731), other = noise(t * 1.4, 5.2, 732);
    if (says > 0.01) reach(i, side * (0.225 + 0.09 * other), base + 0.03 + 0.11 * beat, v[HIPS + 2] - 0.335 - 0.07 * other, 0.14 + 0.22 * Math.max(0, beat), 0.10 + 0.35 * beat, side * (0.65 + 0.4 * other), 0.60, -0.35, says, 0.6, 0.75, 0.35);
  }
  // --- Where they look ---
  if (kind !== LIES) {
    bendBack(b, v); const h = HEAD * 3, m = b.m, ex = b.spots[h], ey = b.spots[h + 1] + 0.11, ez = b.spots[h + 2] - 0.08; void m; let yaw = 0, up = 0, sure = 0;
    if (s.looks) { into(d, s.looks[0] / k, s.looks[1] / k, s.looks[2] / k, mine); const dx = mine[0] - ex, dy = mine[1] - ey, dz = mine[2] - ez; yaw = Math.atan2(dx, -dz); up = Math.atan2(dy, Math.hypot(dx, dz)); sure = 1; if (Math.abs(yaw) > 2.5 && yaw * face[0] < 0) yaw += Math.sign(face[0]) * TAU; yaw = clamp(yaw, -1.75, 1.75); }
    else {
      // Now and then a glance to somewhere, for a while; else at what the hands do.
      const w = habitual(d, 8, 5.5, 97, 0.7), of = (n: number): number => n % 5 < 2 ? ((n * 0.618) % 1 - 0.5) * 1.5 : 0, ofUp = (n: number): number => n % 5 < 2 ? ((n * 0.377) % 1 - 0.6) * 0.45 : -0.06; const gy = mix(of(w.was), of(w.now), w.k), gu = mix(ofUp(w.was), ofUp(w.now), w.k), dx = fx - ex, dy = fy - ey, dz = fz - ez, a = Math.atan2(dx, -dz), u = Math.atan2(dy, Math.hypot(dx, dz)) * 0.86; yaw = mix(gy * (walks ? 0.45 : 1), a, focus); up = mix(gu, u, focus) + (kind === STANDS || focus ? 0 : -0.05);
    }
    yaw += 0.05 * noise(t * 0.45, 4 + habit.dice * 9, 733); up += 0.03 * noise(t * 0.5, 6 + habit.dice * 9, 734);
    if (!d.there) { face[0] = yaw; face[1] = up; face[2] = face[3] = 0; face[4] = yaw * 0.3; face[5] = 0; }
    // The head first, the shoulders after it: both like something with weight.
    const steps = Math.max(1, Math.ceil(dt / 0.02)), e = dt / steps, w = sure ? 7.5 : 5.5, bodyTo = clamp(Math.abs(yaw) > 0.35 ? yaw - Math.sign(yaw) * 0.35 : 0, -1.2, 1.2) * (kind === STANDS && still < 0.5 ? 0.25 : 0.42);
    for (let i = 0; i < steps; i++) { face[2] += (w * w * (yaw - face[0]) - 2 * w * face[2]) * e; face[3] += (w * w * (up - face[1]) - 2 * w * face[3]) * e; face[0] += clamp(face[2], -3.2, 3.2) * e; face[1] += clamp(face[3], -2.4, 2.4) * e; face[5] += (12 * (bodyTo - face[4]) - 7 * face[5]) * e; face[4] += face[5] * e; }
    const most = 1.12, rel = clamp(face[0] - v[BREAST], -most, most); v[FACE] = v[BREAST] + rel; v[FACE + 1] = clamp(face[1], -1.0, 0.75) - 0.03 * Math.abs(rel); v[FACE + 2] = 0.35 * v[BREAST + 2] + tilt - 0.06 * rel;
    if (talk > 0.01) { const q = noise(t * 2.1, 1.1, 735), r = noise(t * 1.5, 3.7, 736); v[FACE + 1] += talk * (0.055 * q + 0.02 * Math.sin(t * 7.1) * Math.max(0, r)); v[FACE] += talk * 0.06 * r; v[FACE + 2] += talk * 0.05 * noise(t * 1.1, 9.1, 737); v[BREAST + 1] += talk * 0.012 * q; }
    // A nod: down, and up again.
    const n = clamp(s.nods, 0, 1); if (n > 0) { const q = Math.sin(PI * n) ** 1.3 * 0.30 + 0.07 * Math.sin(PI * clamp(n / 0.4, 0, 1)); v[FACE + 1] -= q; v[BREAST + 1] -= q * 0.16; }
  }
  // --- From one thing to the next ---
  const changed = d.there && (kind !== d.kind || does !== d.does);
  if (changed) { moved(d.shown, was, d); plan(d, d.there ? d.kind : kind, kind, s, k); }
  if (!d.there) d.stops = 0;
  d.kind = kind; d.does = does; d.there = true;
  if (d.stops) { d.on += dt; if (d.on >= d.times[d.stops - 1]) d.stops = 0; else { d.keys[d.stops - 1].set(v); through(d, v); } }
  d.shown.set(v); bendBack(b, v); bendLimbs(b, v); d.grip[0] = v[ARMS + GRIP]; d.grip[1] = v[ARMS + LIMB + GRIP]; void F; void fist; void S;
}
type Bends = (much: number, side?: number) => void;
/** A long iron is drawn through something that glows: out over it, down, slowly back with the weight of the whole back, and a rest now and then to look at it. */
function rakes(d: Doing, v: Pose, bends: Bends, reach: Reach, G: number): void {
  d.first += (d.t - d.sat) * 0.30 * d.habit.lively * (0.12 + 0.88 * pauses(d, 16, 0.07, -0.30)) * (d.sat ? 1 : 0); d.sat = d.t; const q = d.first % 1, pull = q < 0.36 ? 1 - ease(0, 0.36, q) : ease(0.42, 0.96, q), lift = bell((q - 0.18) / 0.20) * 0.10, [ax, ay, az] = d.at, side = 0.10 * Math.sin(Math.floor(d.first) * 2.4);
  const tx = ax + side, ty = ay + lift, tz = az + 0.42 * pull, y = v[HIPS + 1]; bends(0.16 + 0.14 * (1 - pull), 0.10 - 0.12 * pull);
  // (The right hand is the one in front; the tip lies nearly two metres from it.)
  let hx = 0.13, hy = y + 0.10 + 0.05 * pull, hz = v[HIPS + 2] - 0.52 + 0.24 * pull; let ux = hx - tx, uy = hy - ty, uz = hz - tz; const l = Math.hypot(ux, uy, uz) || 1, more = clamp(l - 1.88, -0.20, 0.22); ux /= l; uy /= l; uz /= l; hx -= ux * more; hy -= uy * more; hz -= uz * more; d.up[0] = ux; d.up[1] = uy; d.up[2] = uz;
  reach(0, hx + 0.03, hy + 0.045, hz + 0.075, 0.90, 0.10, ux, uy, uz, G, 0.8, 0.6, 0.3); reach(1, hx + ux * 0.38 - 0.06, hy + uy * 0.38 + 0.03, hz + uz * 0.38 + 0.05, 0.90, 0.10, -ux, -uy, -uz, G, 0.9, 0.35, 0.5);
}
/** Three or four blows, one like the other, a light one on the bare anvil, and a look at what has come of it. */
function hammers(d: Doing, v: Pose, bends: Bends, reach: Reach, G: number): void {
  const { q, much } = stroke(d.clock), rests = much === 0, up = rests ? 0.30 : much, h = up * (q < 0.62 ? ease(0.10, 0.60, q) : 1 - ((q - 0.62) / 0.14) ** 2) * (q > 0.76 ? 0 : 1) + (q >= 0.76 && !rests ? 0.07 * bell((q - 0.84) / 0.08) : 0) + (rests ? 0.12 : 0), [ax, ay, az] = d.at, lift = Math.max(0, h), y = ay + 0.022;
  bends(0.20 + 0.10 * (1 - lift) + 0.16 * clamp(0.95 - ay, 0, 0.4), -0.16 * lift); const a = mix(-0.10, 1.95, lift), ux = 0.10 * lift, uy = Math.sin(a), uz = -Math.cos(a), hx = ax + 0.02 + 0.14 * lift, hy = y + 0.045 + 0.56 * lift, hz = az + 0.265 + 0.10 * lift; d.up[0] = ux; d.up[1] = uy; d.up[2] = uz;
  reach(0, hx + 0.03, hy + 0.035 * (1 - lift), hz + 0.085, 0.90, 0.10, ux, uy, uz, G, 0.8, 0.5, 0.5); reach(1, ax - 0.13, ay + 0.085 + 0.05 * (rests ? 1 : 0), az + 0.36, 0.88, 0.15, 0.25, 0.25, -0.95, G, 0.9, 0.5, 0.4);
}
const CALM = { x: 0, z: 0 };
/** Whoever cannot reach a place with their hand bends towards it: the back first, then the hips. */
function lean(v: Pose, b: Bones, i: number, x: number, y: number, z: number, much: number): void {
  for (let n = 0; n < 2; n++) { bendBack(b, v); shoulder(b, i, 0.05, 0.1, S); const short = clamp(Math.hypot(x - S[0], y - S[1], z - S[2]) - 0.57, 0, 0.45) * much; if (short < 0.005) return; v[BREAST + 1] -= short * 1.5; v[HIPS_TURN + 1] -= short * 0.9; v[BREAST] += short * 0.5 * (i ? 1 : -1) * -1; }
}
const tip = [0, 0, 0];
/** Where the first finger of a hand ends that is closed by `g` (as limbs.ts bends it), once the arm is bent. */
function tipOf(b: Bones, i: number, g: number): void {
  const m = b.m, h = (HAND + i * EACH) * 12, r = (HAND + i * EACH) * 3, side = i ? -1 : 1, ax = ALONG[0] * side, ay = ALONG[1], qx = ALONG[1] * side, qy = -ALONG[0], one = 0.16 + 1.35 * g, two = one + 0.22 + 1.55 * g, on = PALM + FINGER * Math.cos(one) + 0.040 * Math.cos(two), in_ = FINGER * Math.sin(one) + 0.040 * Math.sin(two), x = REST[r] + ax * on + qx * in_, y = REST[r + 1] + ay * on + qy * in_, z = REST[r + 2] - 0.0315;
  for (let k = 0; k < 3; k++) tip[k] = m[h + k] * x + m[h + 3 + k] * y + m[h + 6 + k] * z + m[h + 9 + k];
}
/** A fingertip goes to a place: the wrist stays a hand's length short of it, on the line from the shoulder. `flat`: how far the hand comes from above; `grip`, `points`: how it is closed, and its first finger held out; `most`: how far the arm is stretched. */
function touch(d: Doing, v: Pose, b: Bones, i: number, x: number, y: number, z: number, much: number, flat: number, grip: number, points: number, most = 0.525): void {
  bendBack(b, v); shoulder(b, i, 0.05, 0.1, S); let dx = x - S[0], dy = y - S[1], dz = z - S[2]; const far = Math.hypot(dx, dy, dz) || 1, hand = 0.165; dx /= far; dy /= far; dz /= far; let hx = dx, hy = dy - flat, hz = dz; const l = Math.hypot(hx, hy, hz) || 1; hx /= l; hy /= l; hz /= l;
  let wx = x - hx * hand, wy = y - hy * hand, wz = z - hz * hand; const o = ARMS + i * LIMB, side = i ? -1 : 1, g = grip * (1 - points) - 0.16 * points; for (let k = 0; k < LIMB; k++) rests[k] = v[o + k];
  // (A bent finger is shorter than a straight one, and a wrist bends: so it is asked where the tip has come to, and the wrist makes up for it.)
  for (let n = 0; n < 3; n++) {
    const ox = wx - S[0], oy = wy - S[1], oz = wz - S[2], q = Math.hypot(ox, oy, oz) || 1; if (q > most) { wx = S[0] + ox / q * most; wy = S[1] + oy / q * most; wz = S[2] + oz / q * most; }
    arm(v, i, wx, wy, wz, grip, 0.05 + 0.7 * flat, 0.75, 0.7, 0.2); bendBack(b, v); bendLimbs(b, v); aim(v, b, i, -side * mix(0.45, 0.9, clamp(flat * 2, 0, 1)), 0.9 - flat, -0.2); if (n === 2 || most > 0.6) break; bendLimbs(b, v); tipOf(b, i, g); wx += x - tip[0]; wy += y - tip[1]; wz += z - tip[2];
  }
  for (let k = 0; k < LIMB; k++) { const w = v[o + k]; v[o + k] = rests[k]; rests[k] = w; } blend(v, i, much); d.points[i] = Math.max(d.points[i], points * much);
}
/** Somebody gets up: their feet are where they were. */
function land(d: Doing, _kind: number, x: number, z: number, yaw: number, ground: Ground): void {
  const g = d.gait; g.yaw = yaw; g.goX = Math.sin(yaw); g.goZ = -Math.cos(yaw); g.lastX = x; g.lastZ = z; g.going = 0; g.run = 0; g.pace = 0; if (d.kind !== SEAT && d.kind !== KNEE) { g.fresh = true; return; } g.fresh = false;
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw); for (let k = 0; k < 2; k++) { const o = LEGS + k * LIMB, a = d.shown[o], b = d.shown[o + 2], f = g.feet[k], w = d.yaw + d.shown[o + FOOT_TURN]; f.x = d.x + a * c - b * s + Math.sin(w) * 0.077; f.z = d.z + a * s + b * c - Math.cos(w) * 0.077; f.y = ground(f.x, f.z) - 0.012; f.yaw = w; f.tilt = 0; f.up = false; f.step = 2; }
}

/** Numbers of a pose that are places, directions, turns to the right: what has to be moved when somebody's own space is another one. */
const PLACES = [HIPS, ARMS, ARMS + LIMB, LEGS, LEGS + LIMB], WAYS = [ARMS + POINTS, ARMS + LIMB + POINTS, LEGS + KNEE_POINTS, LEGS + LIMB + KNEE_POINTS], TURNED = [HIPS_TURN, BREAST, FACE, LEGS + FOOT_TURN, LEGS + LIMB + FOOT_TURN];
function moved(w: Pose, from: { x: number; y: number; z: number; yaw: number }, d: Doing): void {
  const c = Math.cos(d.yaw), s = Math.sin(d.yaw), turn = near(from.yaw - d.yaw), k = Math.cos(turn), l = Math.sin(turn), mx = (from.x - d.x) * c + (from.z - d.z) * s, mz = -(from.x - d.x) * s + (from.z - d.z) * c, my = from.y - d.y;
  for (const i of PLACES) { const a = w[i], b = w[i + 2]; w[i] = a * k - b * l + mx; w[i + 1] += my; w[i + 2] = a * l + b * k + mz; } for (const i of WAYS) { const a = w[i], b = w[i + 2]; w[i] = a * k - b * l; w[i + 2] = a * l + b * k; } for (const i of TURNED) w[i] += turn;
}
/** Which stops lie between two attitudes. */
const WAY: Record<number, Record<number, string>> = {
  [STANDS]: { [STANDS]: "", [SEAT]: "bs", [KNEE]: "h", [FLOOR]: "c", [LIES]: "cp" }, [SEAT]: { [STANDS]: "lu", [SEAT]: "", [KNEE]: "lh", [FLOOR]: "lc", [LIES]: "p" },
  [KNEE]: { [STANDS]: "h", [SEAT]: "h", [KNEE]: "", [FLOOR]: "c", [LIES]: "p" }, [FLOOR]: { [STANDS]: "ch", [SEAT]: "cs", [KNEE]: "c", [FLOOR]: "", [LIES]: "p" }, [LIES]: { [STANDS]: "pch", [SEAT]: "p", [KNEE]: "p", [FLOOR]: "p", [LIES]: "" },
};
/** Lays out the way from how somebody is to how they will be. */
function plan(d: Doing, from: number, to: number, s: Somebody, k: number): void {
  const { keys, times, shown, want: v } = d, way = WAY[from][to], slow = 1.12 / d.habit.lively, high = s.seat / k; keys[0].set(shown); for (const i of TURNED) keys[0][i] = v[i] + near(keys[0][i] - v[i]); times[0] = 0; let n = 1; d.on = 0; d.lifts = way ? 1 : 0;
  const far = Math.hypot(shown[HIPS] - v[HIPS], shown[HIPS + 2] - v[HIPS + 2]), next = (after: number, f: (o: Pose) => void): void => { const o = keys[n]; f(o); for (const i of TURNED) o[i] = keys[n - 1][i] + near(o[i] - keys[n - 1][i]); times[n] = times[n - 1] + after * slow; n++; };
  const legs = (o: Pose, of: Pose): void => { for (let i = LEGS; i < NUMBERS; i++) o[i] = of[i]; }, arms = (o: Pose, a: Pose, b: Pose, q: number): void => { for (let i = ARMS; i < LEGS; i++) o[i] = mix(a[i], b[i], q); };
  // Down over the feet, the breast forward: before one sits down, and before one gets up.
  const over = (o: Pose, feet: Pose, up: number, lean: number, a: Pose, b: Pose, q: number): void => { o.set(v); arms(o, a, b, q); legs(o, feet); const mx = (feet[LEGS] + feet[LEGS + LIMB]) / 2, mz = (feet[LEGS + 2] + feet[LEGS + LIMB + 2]) / 2, my = Math.min(feet[LEGS + 1], feet[LEGS + LIMB + 1]) - ANKLE; o[HIPS] = mx * 0.6; o[HIPS + 1] = my + up; o[HIPS + 2] = mz + 0.05 + 0.42 * (0.93 - up); o[HIPS_TURN] = v[HIPS_TURN]; o[HIPS_TURN + 1] = -lean * 0.55; o[HIPS_TURN + 2] = 0; o[BREAST] = v[BREAST] * 0.4; o[BREAST + 1] = -lean; o[BREAST + 2] = 0; o[FACE] = v[FACE] * 0.5; o[FACE + 1] = -0.10 - 0.35 * lean; o[FACE + 2] = 0; const dy = up - 0.93, dz = o[HIPS + 2]; for (const w of [ARMS, ARMS + LIMB]) { const side = w === ARMS ? 1 : -1; o[w] = side * mix(0.20, 0.26, lean); o[w + 1] = my + 0.90 + dy * 1.05 - 0.10 * lean; o[w + 2] = dz - 0.12 - 0.42 * lean; } };
  for (const c of way) {
    if (c === "b") { if (far > 0.10) next(0.30 + 0.55 * far, (o) => over(o, v, 0.925, 0.06, shown, v, 0.3)); }
    else if (c === "s") next(0.42 + 0.3 * high, (o) => over(o, v, mix(0.60, 0.70, ease(0.2, 0.5, high)), 0.62, shown, v, 0.7));
    else if (c === "l") next(0.42, (o) => { o.set(shown); o[HIPS + 2] -= 0.05; o[HIPS + 1] += 0.015; o[HIPS_TURN + 1] = -0.28; o[BREAST + 1] = -0.62; o[FACE + 1] = -0.25; });
    else if (c === "u") next(0.42, (o) => over(o, shown, 0.74, 0.46, shown, v, 0.5));
    else if (c === "h") next(0.45, (o) => over(o, from === STANDS ? v : to === STANDS && from !== FLOOR && from !== LIES ? shown : v, 0.70, 0.45, shown, v, 0.5));
    else if (c === "c") next(from === LIES ? 0.75 : 0.62, (o) => { put(o, CROUCHES); const m = from === STANDS || from === SEAT ? v : v; o[HIPS] += (m[HIPS] - 0) * 0.3; if (to === STANDS) { o[HIPS + 1] += 0.02; } else o[HIPS + 2] += v[HIPS + 2] * 0.5; });
    else if (c === "p") next(from === LIES ? 0.95 : 0.80, (o) => put(o, PROPS));
  }
  const last = !way ? (from === to && d.kind === to && !d.stops ? 0.60 : 0.5) + 0.4 * Math.min(1, far) : to === LIES ? 1.15 : to === STANDS ? 0.60 : to === FLOOR ? 0.75 : 0.62; keys[n].set(v); times[n] = times[n - 1] + last * slow; d.stops = n + 1;
}
/** From stop to stop without halting; it begins and ends at rest. What the last one is may change on the way: it is what is wanted now. */
const T0 = new Float64Array(8);
function through(d: Doing, o: Pose): void {
  const { keys, times, stops: n, on } = d; let i = 0; while (i < n - 2 && on > times[i + 1]) i++; for (let j = 0; j < n; j++) T0[j] = times[j];
  const a = keys[i], b = keys[i + 1], p = keys[Math.max(0, i - 1)], q = keys[Math.min(n - 1, i + 2)], h = times[i + 1] - times[i], u = clamp((on - times[i]) / h, 0, 1), u2 = u * u, u3 = u2 * u, before = i ? times[i + 1] - times[i - 1] : 1e9, after = i < n - 2 ? times[i + 2] - times[i] : 1e9, h0 = 2 * u3 - 3 * u2 + 1, h1 = u3 - 2 * u2 + u, h2 = 3 * u2 - 2 * u3, h3 = u3 - u2;
  if (n === 2) { const w = u * u2 * (10 - 15 * u + 6 * u2); for (let k = 0; k < NUMBERS; k++) o[k] = a[k] + (b[k] - a[k]) * w; } else for (let k = 0; k < NUMBERS; k++) o[k] = a[k] * h0 + (b[k] - p[k]) / before * h * h1 + b[k] * h2 + (q[k] - a[k]) / after * h * h3;
  // Feet do not slide over the floor: one after the other they are lifted and put down.
  for (let k = 0; k < 2; k++) { const l = LEGS + k * LIMB, dx = b[l] - a[l], dz = b[l + 2] - a[l + 2], far = Math.hypot(dx, dz); if (far < 0.04) continue; const e = ease(k ? 0.40 : 0.0, k ? 1.0 : 0.60, u); o[l] = a[l] + dx * e; o[l + 2] = a[l + 2] + dz * e; o[l + 1] = mix(a[l + 1], b[l + 1], e) + Math.min(0.09, 0.05 + 0.08 * far) * Math.sin(PI * e); }
  // (Nobody's hips get farther from the feet than legs are long.)
  if (d.kind !== LIES && o[HIPS + 1] - Math.min(o[LEGS + 1], o[LEGS + LIMB + 1]) > 0.7) settle(o);
}
export { REST, THIGH, FOOT, TOE };

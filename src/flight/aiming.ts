// The hand that flies where one points: it takes only the stick. Beating and folding stay with the pilot.
import type { Aimed, Controls, Vec3 } from "../core/types";
import type { Flight } from "./flight";
import { turnTo } from "./guide";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How far every one of them is held into the wind (radians). */
const drifts = new WeakMap<Flight, { t: number; by: number }>();

/** So far to the side of where one flies its nose is held just now (radians). In the picture it would lie crooked by as much: see `lies` of the camera. (One that hangs in the air flies nowhere.) */
export const drift = (f: Flight): number => (drifts.get(f)?.by ?? 0) * smooth(8, 18, Math.hypot(f.vx, f.vz));

/** `eye`: from where one points, for what lies close by lies elsewhere for the camera than for the aircraft; and how high the ground is. (Only one that can stand still in the air wants to know that.) */
export function steer(f: Flight, aim: Aimed, c: Controls, eye?: Vec3, ground?: (x: number, z: number) => number): void {
  const v = Math.max(12, Math.hypot(f.vx, f.vy, f.vz)), path = Math.asin(clamp(f.vy / v, -1, 1)), flat = Math.hypot(f.vx, f.vz);
  // In a wind from the side one does not fly where the nose points: it has to be held into the wind as much as one drifts. (In a bend the way always lags behind the nose; that is no drift.
  // So it is found out slowly, and only while one flies nearly straight on.)
  let d = drifts.get(f); if (!d) drifts.set(f, d = { t: f.t, by: 0 }); const dt = clamp(f.t - d.t, 0, 0.1); d.t = f.t; if (f.onSand) d.by = 0; else if (flat > 8) d.by += (clamp(turnTo(Math.atan2(f.vx, -f.vz), f.heading), -0.5, 0.5) - d.by) * (1 - Math.exp(-0.9 * dt)) * (1 - smooth(0.03, 0.16, Math.abs(f.headingRate)));
  const off = turnTo(f.heading, aim.yaw) + d.by;
  c.x = clamp(off * 3.2 - f.headingRate * 1.1, -1, 1); // (tried out on all five: quicker than the raiders' hand, and it still does not swing)
  // Fast, the nose wants up by itself, slow it wants down, and beating lifts it: a pilot knows that (see guide.ts).
  const { calmNose, calmFrom, calmTo, maxUp, maxDown } = f.spec, trim = (calmNose - clamp((calmFrom - v) * 0.012, 0, 0.3) + clamp((v - calmTo) * 0.0135, 0, 0.45)) * (1 - 0.6 * f.power) + 0.24 * f.power;
  // It holds nobody so steeply that the wings let go: the slower, the flatter. (Close to the ground it is left to the pilot, that is how one sets down.)
  const { stall } = f.spec, held = f.above < 30 ? aim.pitch : Math.min(aim.pitch, -0.12 + 1.4 * smooth(stall * 1.12, stall * 2.1, v));
  const nose = held - trim + (held - path) * 0.9; c.y = clamp(nose / (nose > 0 ? maxUp : maxDown), -1, 1);
  // Whoever points well above where they are going holds the nose up; that is how one says that one wants to set down. The stick says nothing about it: it is this hand's.
  c.pulls = smooth(0.12, 0.42, aim.pitch - Math.max(path, -0.22));
  if (f.spec.hangs) hangs(f, aim, c, eye ?? f, ground ?? (() => f.y - f.spec.stand - f.above));
}

/** What lies on the ground no farther off than this (m) is close by: one that stands still goes over to it, and so fast at the most (m/s). */
const NEAR = 38, WALKS = 3.2;
/** Up to here one points far ahead (radians below and above the horizon): at the land out there, or just over it. */
const AHEAD = [-0.2, 0.36] as const;
/** So long one has to point far ahead with wings that rest until it flies off (s); so far a hand trembles that means the same place all the time (radians), and so long it takes until it means it (s). */
const MEANS = 0.3, TREMBLES = 0.045, RESTS = 0.3;
/** What that hand remembers of each of them that stands still: from how steep on pointing up means rising, for how long one has meant to fly off, where the ring stood and since when; and how far it is from there to the place one points at (m; far away: none is close by). */
interface Holds { t: number; rises: number; off: number; yaw: number; pitch: number; since: number; asked: number; dx: number; dz: number }
const holds = new WeakMap<Flight, Holds>();

/** One that can stand still in the air. Beating, it rears up when one points well up into the sky, and then hangs there. From then on pointing only turns it: whatever one looks at, it stays where it is. It goes over to a place on the ground close by, slowly, and stands over
 * it (or comes down on it, when the wings rest); it rises when one points steeply up once more; and it flies off when one points far ahead and lets the wings rest. */
function hangs(f: Flight, aim: Aimed, c: Controls, eye: Vec3, ground: (x: number, z: number) => number): void {
  if (c.beat > 0.15) c.pulls = smooth(0.4, 0.62, aim.pitch);
  c.spins = 0; let q = holds.get(f); if (!q) holds.set(f, q = { t: f.t, rises: 9, off: 0, yaw: aim.yaw, pitch: aim.pitch, since: 0, asked: 9, dx: 1e9, dz: 0 });
  // (Whoever points up while it stands on the ground wants to go up.)
  const dt = clamp(f.t - q.t, 0, 0.1), long = Math.abs(f.t - q.t) > 0.5; q.t = f.t; if (long) { q.off = q.since = 0; q.asked = 9; q.dx = 1e9; } if (f.onSand) q.rises = 0.5; else if (f.hang < 0.02 && f.above > 5) q.rises = 9; if (f.hang < 0.4) { q.off = q.since = 0; q.asked = 9; q.dx = 1e9; return; }
  c.x = 0; c.spins = clamp(turnTo(f.heading, aim.yaw) * 1.9, -1, 1); c.y = 0;
  // Off it goes, and on until it flies: unless one points up and beats once more.
  const beats = c.beat > 0.15, ahead = aim.pitch > AHEAD[0] && aim.pitch < AHEAD[1]; q.off = !beats && ahead ? q.off + dt : 0;
  if (f.leaps ? !(beats && aim.pitch > 0.53) : q.off > MEANS && f.above > f.spec.hangs!.off) { c.y = -1; return; }
  // (With the pull that has brought it to a stop one does not mean that as well: first one has to have pointed lower.)
  if (aim.pitch < 0.45) q.rises = 0.8;
  if (beats && aim.pitch > q.rises) { c.y = clamp((aim.pitch - q.rises) / 0.25, 0.1, 1); return; }
  // The place under the ring: looked for as long as the hand moves, and kept once it rests. (The camera comes along over there, and the ring with it: one would never arrive.) After it has struck something it goes nowhere until one points elsewhere.
  q.dx -= f.vx * dt; q.dz -= f.vz * dt; q.since += dt; q.asked += dt;
  if (Math.hypot(turnTo(q.yaw, aim.yaw) * Math.cos(aim.pitch), aim.pitch - q.pitch) > TREMBLES) { q.yaw = aim.yaw; q.pitch = aim.pitch; q.since = 0; }
  if (q.since < RESTS && q.asked > 0.05) { q.asked = 0; under(q, f, aim, eye, ground); }
  if (f.sore > 0 && f.t - f.sore < 0.2) q.dx = 1e9;
  const far = Math.hypot(q.dx, q.dz); if (far > NEAR || far < 0.3) return;
  const s = Math.sin(f.heading), k = Math.cos(f.heading), on = q.dx * s - q.dz * k, by = q.dx * k + q.dz * s; if (on < -2) return; // (behind it: from the camera one sees that, too)
  const { ahead: fast, aside } = f.spec.hangs!, much = Math.min(WALKS, 0.7 * far) * smooth(NEAR, NEAR - 8, far) / far;
  c.y = -0.6 * clamp(on * much / (fast * (beats ? 1 : 0.6)), 0, 0.45); c.x = 0.55 * clamp(by * much / aside, -0.6, 0.6);
}
/** How far it is to the place on the ground under the ring, if there is one near enough. */
function under(q: Holds, f: Flight, aim: Aimed, eye: Vec3, ground: (x: number, z: number) => number): void {
  q.dx = 1e9; q.dz = 0; if (aim.pitch > -0.12) return;
  const down = Math.sin(aim.pitch), flat = Math.cos(aim.pitch), x = Math.sin(aim.yaw) * flat, z = -Math.cos(aim.yaw) * flat, over = (d: number): number => eye.y + down * d - ground(eye.x + x * d, eye.z + z * d), most = (NEAR + 40) / flat;
  let a = 0, b = 0; for (let d = 2; d < most && !b; d += 2.5) if (over(d) < 0) b = d; else a = d; if (!b) return;
  for (let i = 0; i < 5; i++) { const m = (a + b) / 2; if (over(m) < 0) b = m; else a = m; }
  q.dx = eye.x + x * b - f.x; q.dz = eye.z + z * b - f.z;
}

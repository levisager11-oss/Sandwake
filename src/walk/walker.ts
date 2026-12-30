// Somebody walking on sand, without any picture: where one stands, how the slope slows one down or lets one slide, and every
// step one leaves behind. Metres, seconds, radians; `yaw` counts like the heading of an aircraft.
import type { World } from "../core/types";

/** Height of the eyes above the sand (m). */
export const EYES = 1.68;
/** How fast one walks and runs on level sand (m/s). */
export const WALK = 2.1, RUN = 4.9;
/** Sand steeper than this (rise over run) gives way: one slides. */
const SLIPS = 0.56;
/** On wood and on hard salt nobody slides, however steep: stairs are steeper than any sand holds. */
export interface Underfoot { ground: World["ground"]; /** 0 on sand, 1 on what does not give way. */ firm?(x: number, z: number): number }
/** Firm ground that lies more than this higher or lower half a metre away (m) is no slope but an edge: beside a gallery one walks as elsewhere. (Measured as a slope it would stop whoever comes near.) */
const EDGE = 0.75;
/** Steps to a metre when walking slowly, and what running adds to their length (m). */
const STRIDE = 0.74, LONGER = 0.17;

export interface Step { x: number; z: number; yaw: number; left: boolean; /** How deep it goes in, 0 to 1. */ deep: number }
export interface Walker {
  t: number;
  x: number; y: number; z: number;
  vx: number; vz: number;
  /** Where one looks: to the right, and up. */
  yaw: number; pitch: number;
  /** Speed over the sand (m/s), and how much of it is sliding, 0 to 1. */
  pace: number; slide: number;
  /** Where in a step one is: a whole number each time a foot comes down. */
  gait: number;
  /** How hard one breathes, 0 to 1. */
  breath: number;
  /** Steps since the list was last emptied. */
  steps: Step[];
}
/** What the pilot's legs and eyes are asked for: aside and ahead (-1 to 1), and how far to turn in this step (radians). */
export interface Legs { x: number; y: number; run: boolean; turn: number; tilt: number; /** What is left of one's pace with something in one's arms. */ burden?: number }

/** Keeps one out of what is solid: moves `at` if it stands inside. */
export type Solid = (at: { x: number; z: number }, y: number) => void;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function newWalker(x: number, z: number, yaw: number, world: Pick<World, "ground">): Walker {
  return { t: 0, x, y: world.ground(x, z), z, vx: 0, vz: 0, yaw, pitch: 0, pace: 0, slide: 0, gait: 0, breath: 0, steps: [] };
}

export function walk(w: Walker, legs: Legs, world: Underfoot, solids: readonly Solid[], dt: number): void {
  w.t += dt;
  w.yaw += legs.turn; w.pitch = clamp(w.pitch + legs.tilt, -1.25, 1.2);
  const firm = world.firm?.(w.x, w.z) ?? 0, e = 0.5, here = world.ground(w.x, w.z), high = (x: number, z: number): number => { const y = world.ground(w.x + x, w.z + z); return firm > 0.5 && Math.abs(y - here) > EDGE ? here : y; };
  const gx = (high(e, 0) - high(-e, 0)) / (2 * e), gz = (high(0, e) - high(0, -e)) / (2 * e);
  const steep = Math.min(1.2, Math.hypot(gx, gz)), s = Math.sin(w.yaw), c = Math.cos(w.yaw);
  let ax = legs.x, ay = legs.y;
  const push = Math.hypot(ax, ay);
  if (push > 1) { ax /= push; ay /= push; }
  // Backwards and sideways one does not run.
  const most = (legs.run && ay > 0.3 ? RUN : WALK) * (legs.burden ?? 1), want = Math.min(1, push);
  let wx = (c * ax + s * ay) * most, wz = (s * ax - c * ay) * most;
  if (want > 0.01) {
    // Up a slope the sand takes back half of every step; down it one is carried a little.
    const rise = (gx * wx + gz * wz) / Math.max(0.01, Math.hypot(wx, wz)), sand = rise > 0 ? Math.max(0.24, 1 - 1.5 * rise) : Math.min(1.2, 1 - 0.45 * rise), help = sand + (1 / (1 + (rise > 0 ? 1.0 : 0.5) * rise * rise) - sand) * firm; // (stairs: up them a little slower, down them hardly)
    wx *= help; wz *= help;
  }
  const gives = clamp((steep - SLIPS) / 0.14, 0, 1) * (1 - firm);
  w.slide += (gives - w.slide) * (1 - Math.exp(-4 * dt));
  if (w.slide > 0.01 && steep > 0.01) { const down = 2.7 * w.slide; wx = wx * (1 - 0.35 * w.slide) - gx / steep * down; wz = wz * (1 - 0.35 * w.slide) - gz / steep * down; }
  const grip = 1 - Math.exp(-(want > 0.01 || w.slide > 0.1 ? 7 : 11) * dt);
  w.vx += (wx - w.vx) * grip; w.vz += (wz - w.vz) * grip;
  const fromX = w.x, fromZ = w.z, had = Math.max(0.6, Math.hypot(w.vx, w.vz));
  w.x += w.vx * dt; w.z += w.vz * dt;
  for (const solid of solids) solid(w, w.y);
  // What a wall has taken from the way is gone from the speed as well.
  if (dt > 0) { w.vx = clamp((w.x - fromX) / dt, -9, 9); w.vz = clamp((w.z - fromZ) / dt, -9, 9); /* (But it gives none: whoever is moved out of something would be thrown a metre.) */ const has = Math.hypot(w.vx, w.vz); if (has > had) { w.vx *= had / has; w.vz *= had / has; } }
  // (Eyes do not jump with every ripple.)
  const y = world.ground(w.x, w.z);
  w.y += (y - w.y) * (Math.abs(y - w.y) > 1.5 ? 1 : 1 - Math.exp(-22 * dt));
  w.pace = Math.hypot(w.vx, w.vz);
  const work = clamp((w.pace - WALK) / (RUN - WALK), 0, 1) * 0.8 + clamp((gx * w.vx + gz * w.vz) * 0.35, 0, 0.8);
  w.breath += (Math.min(1, work) - w.breath) * (1 - Math.exp(-(work > w.breath ? 0.12 : 0.07) * dt));

  // A foot comes down after every step's length; sliding, one leaves a furrow of quick short ones.
  if (w.pace > 0.25) {
    const before = Math.floor(w.gait), long = STRIDE + LONGER * w.pace * 0.55;
    w.gait += w.pace * dt / long;
    if (Math.floor(w.gait) !== before) {
      const left = Math.floor(w.gait) % 2 === 0, vx = w.vx / w.pace, vz = w.vz / w.pace, side = (left ? -1 : 1) * (w.pace > 3 ? 0.08 : 0.12);
      w.steps.push({ x: w.x - vz * side + vx * 0.16, z: w.z + vx * side + vz * 0.16, yaw: Math.atan2(vx, -vz) + (left ? -0.12 : 0.12), left, deep: clamp(0.4 + 0.1 * w.pace + 0.4 * w.slide, 0, 1) });
    }
  } else if (w.gait % 1 > 0.02) w.gait += (Math.ceil(w.gait) - w.gait) * (1 - Math.exp(-6 * dt));
}

/** An upright oval one cannot walk into: round (x, z), `long` ahead and behind along `heading`, `wide` to the sides. */
export function oval(at: { x: number; z: number }, x: number, z: number, heading: number, long: number, wide: number, room = 0.35): void {
  const s = Math.sin(heading), c = Math.cos(heading), dx = at.x - x, dz = at.z - z, a = dx * s - dz * c, b = dx * c + dz * s, A = long + room, B = wide + room, q = (a / A) ** 2 + (b / B) ** 2;
  if (q >= 1) return;
  // Out along the way that leads out most directly.
  let na = a / (A * A), nb = b / (B * B);
  const n = Math.hypot(na, nb);
  if (n < 1e-9) { na = 0; nb = 1; } else { na /= n; nb /= n; }
  const qa = (na / A) ** 2 + (nb / B) ** 2, qb = 2 * (a * na / (A * A) + b * nb / (B * B)), t = (-qb + Math.sqrt(Math.max(0, qb * qb - 4 * qa * (q - 1)))) / (2 * qa), oa = a + na * t, ob = b + nb * t;
  at.x = x + oa * s + ob * c; at.z = z - oa * c + ob * s;
}

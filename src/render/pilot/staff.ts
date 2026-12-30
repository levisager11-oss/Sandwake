// The stick in the left hand of somebody who goes on foot: set down with every second step, leant on in standing, carried level in running, laid across the knees by a fire, and between
// the knees on a seat. First it says where the hand has to be, and once the arm is bent the stick is laid through the fist.
import { ARMS, BEND, GRIP, LIMB, POINTS, SHRUG, TWIST, type Bones, type Pose } from "./bones";
import type { Deed } from "./deeds";
import { ALONG, clamp, EACH, ease, FLARE, HAND, mix, REST } from "./form";
import { DOWN } from "./wanderer";

export interface Staff { /** Which way it points, up from the fist, in the space of whoever holds it; and that is where it has got to. */ x: number; y: number; z: number; /** 1: it does not lie in the fist but where `at` is. */ free: number; at: [number, number, number]; there: boolean }
export const newStaff = (): Staff => ({ x: 0, y: 1, z: 0, free: 0, at: [0, 0, 0], there: false });
interface Doing { deed: Deed; done: number; pace: number; gait: number; seat: number; aloft: boolean; climbs: boolean; /** How high the ground is at a place of its own space, over where it stands (m). */ low(x: number, z: number): number }

const want = [0, 1, 0], o = ARMS + LIMB;
/** Towards where it is to point, and the left hand with it. */
export function holdStaff(s: Staff, w: Doing, v: Pose, dt: number): void {
  let free = 0; v[o + GRIP] = 0.96;
  if (w.deed === "sit" && w.aloft) {
    // Behind a pilot: upright beside the left knee, its foot on the rest, clear of the hands that hold on.
    want[0] = -0.10; want[1] = 1; want[2] = 0.30; free = 1; s.at[0] = -0.255; s.at[1] = DOWN * 0.62 - w.seat + 0.03; s.at[2] = -0.20;
  } else if (w.deed === "board" || w.climbs) {
    // It goes up in the hand that holds on, slanting, clear of the head, and at last down beside the seat.
    const u = w.climbs ? 0 : clamp(w.done, 0, 1); want[0] = -0.55; want[1] = 1; want[2] = -0.35 + 0.65 * u; free = 0;
  } else if (w.deed === "sit") {
    // By the fire: its foot in the sand before them, its head beside the left shoulder.
    const tx = 0.12, tz = -0.52, ty = w.low(tx, tz); want[0] = v[o] + 0.02 - tx; want[1] = v[o + 1] + 0.02 - ty; want[2] = v[o + 2] - 0.04 - tz;
  } else {
    // On foot: it is down for two thirds of every second step, while one goes by it, and swings forward in between.
    const goes = ease(0.25, 0.9, w.pace), runs = ease(2.7, 3.7, w.pace), k = (w.gait / 2 + 0.12) % 1, down = 0.62, t = k < down ? k / down : (k - down) / (1 - down), step = 0.42 + 0.10 * w.pace;
    const ahead = k < down ? mix(0.62, 0.62 - 2 * step * down, t) : mix(0.62 - 2 * step * down, 0.62, t * t * (3 - 2 * t)), lift = k < down ? 0 : 0.10 * Math.sin(Math.PI * t), tx = -0.37, tz = -mix(0.30, ahead, goes), ty = w.low(tx, tz) + lift * goes;
    // The hand stays nearly level before the shoulder and gives to and fro with it.
    const hx = mix(-0.345, -0.33, goes), hz = -mix(0.27, 0.24 + 0.32 * ahead, goes), dx = hx - tx, dz = hz - tz, hy = ty + Math.sqrt(Math.max(0.3, DOWN * DOWN - dx * dx - dz * dz)) - 0.03;
    want[0] = dx; want[1] = hy - ty; want[2] = dz;
    // Running, it is held by its middle, level, beside the hip, and goes to and fro with the arm; its foot trails a little outside.
    if (runs > 0) { want[0] = mix(want[0], 0.10, runs); want[1] = mix(want[1], 0.20, runs); want[2] = mix(want[2], -1, runs); v[o] = mix(v[o], -0.345, runs); v[o + 1] = mix(v[o + 1], 0.60 * v[o + 1] + 0.40 * 0.98, runs); v[o + 2] = mix(v[o + 2], 0.65 * v[o + 2] - 0.02, runs); }
    const arm = 1 - runs; if (arm > 0) { const put = (i: number, n: number): void => { v[o + i] += (n - v[o + i]) * arm; }; put(0, hx - 0.012); put(1, hy + 0.012); put(2, hz + 0.090); put(POINTS, -0.75); put(POINTS + 1, -0.75); put(POINTS + 2, 0.55); put(TWIST, 0.05); put(BEND, 0.05); put(SHRUG, 0.02); }
  }
  const l = Math.hypot(want[0], want[1], want[2]) || 1, near = s.there ? 1 - Math.exp(-(w.deed === "none" || w.deed === "wave" ? 22 : 9) * dt) : 1; s.there = true;
  s.x += (want[0] / l - s.x) * near; s.y += (want[1] / l - s.y) * near; s.z += (want[2] / l - s.z) * near; s.free += (free - s.free) * (s.there ? 1 - Math.exp(-5 * dt) : 1);
  const m = Math.hypot(s.x, s.y, s.z) || 1; s.x /= m; s.y /= m; s.z /= m;
}
/** Through the fist, once the arm is where it is. */
export function layStaff(b: Bones, s: Staff): void {
  const { m } = b, h = (HAND + EACH) * 12, i = FLARE * 12, r = (HAND + EACH) * 3, px = REST[r] - ALONG[0] * 0.088 - ALONG[1] * -0.020, py = REST[r + 1] + ALONG[1] * 0.088 + ALONG[0] * -0.020, pz = REST[r + 2] - 0.004;
  // (Across it any way will do: it is as thick on all sides.)
  let ax = s.y, ay = -s.x, az = 0; const l = Math.hypot(ax, ay) || 1; ax /= l; ay /= l;
  m[i] = ax; m[i + 1] = ay; m[i + 2] = az; m[i + 3] = s.x; m[i + 4] = s.y; m[i + 5] = s.z; m[i + 6] = ay * s.z - az * s.y; m[i + 7] = az * s.x - ax * s.z; m[i + 8] = ax * s.y - ay * s.x;
  for (let k = 0; k < 3; k++) { const fist = m[h + k] * px + m[h + 3 + k] * py + m[h + 6 + k] * pz + m[h + 9 + k]; b.spots[FLARE * 3 + k] = m[i + 9 + k] = fist + (s.at[k] - fist) * s.free; }
}

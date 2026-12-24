// The helping hand near a landing place: the aircraft steadies itself, slows down and settles, as
// long as the pilot means to land. It never takes the stick away.
import type { Controls } from "../core/types";
import type { Flight } from "./flight";

export interface Place { x: number; z: number; top: number; r: number }
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How much it helps at the moment (0 to 1): near, not far above, and not on the way past. */
export function helping(f: Flight, p: Place, hands: Controls): number {
  if (f.onSand || f.crashed) return 0;
  const dx = p.x - f.x, dz = p.z - f.z, far = Math.hypot(dx, dz), up = f.y - f.spec.stand - p.top;
  const towards = far < p.r ? 1 : smooth(0.35, 0.8, (dx * f.vx + dz * f.vz) / (far * Math.max(6, Math.hypot(f.vx, f.vz))));
  return smooth(p.r + 210, p.r + 40, far) * smooth(75, 30, up) * smooth(-30, -16, up) * towards * (1 - 0.85 * hands.fold) * (1 - smooth(0.6, 1, hands.beat) * smooth(0.35, 0.8, hands.y));
}

/** Changes the hands and the speed a little. Call before each step; gives back how much it helped. */
export function help(f: Flight, p: Place, hands: Controls, dt: number): number {
  const k = helping(f, p, hands);
  if (k <= 0) return 0;
  const dx = p.x - f.x, dz = p.z - f.z, far = Math.hypot(dx, dz), up = f.y - f.spec.stand - p.top;
  const s = Math.sin(f.heading), c = Math.cos(f.heading);
  // Towards the middle, unless that lies behind.
  const side = (dx * c + dz * s) / Math.max(12, far), front = dx * s - dz * c;
  if (front > 0) hands.x = clamp(hands.x * (1 - 0.45 * k) + side * 1.1 * k * smooth(4, 30, far), -1, 1);
  else hands.x *= 1 - 0.5 * k;

  // Slower the nearer it is, so that the wings can set it down.
  // Too low, it waits before the rim until it is over it.
  const under = smooth(2.5, -2, up) * smooth(p.r * 0.8, p.r * 1.1, far);
  const want = (9 + 0.17 * Math.max(0, far - p.r * 0.5)) * (1 - 0.75 * under * smooth(p.r + 90, p.r + 15, far)), v = Math.hypot(f.vx, f.vz);
  if (v > want) { const q = Math.exp(-(0.95 + 1.4 * under) * k * clamp((v - want) / 10, 0, 1) * dt); f.vx *= q; f.vz *= q; }
  // Down a soft slope that ends on the place, never harder than it can bear.
  const over = Math.max(0, far - p.r * 0.7), path = 1.2 + over * 0.13, sink = clamp((path + 3 * under - up) * 0.55, -4.2, 3.2 + 7 * under);
  f.vy += clamp(sink - f.vy, -9, 16) * (1 - Math.exp(-2.4 * k * dt));
  hands.y = clamp(hands.y * (1 - 0.5 * k) + 0.18 * k, -1, 1);
  // The slower and lower, the more it lands like a bird.
  f.settling = k * smooth(25, 14, v) * smooth(17, 7, up) * (f.seized ? 0.4 : 1);
  return k;
}

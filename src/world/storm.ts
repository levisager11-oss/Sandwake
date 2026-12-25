// The storm: one endless wall of sand that comes across the desert at an even pace. A line on the
// ground, a direction, and what the air does in front of it and inside. No picture in here.
import type { Vec3 } from "../core/types";
import { noise } from "./noise";

/** How fast it comes (m/s). An unhurried flight is a little faster, a climb or a detour is not. */
export const PACE = 34;
export interface Storm {
  /** A point its front goes through, and where it is heading. */
  x: number; z: number; heading: number;
}

/** Where the front would be if it were straight: metres that a place lies before it. */
export function lead(s: Storm, x: number, z: number): number {
  return (x - s.x) * Math.sin(s.heading) - (z - s.z) * Math.cos(s.heading);
}

/** How far a place is before the wall (m), negative inside it. The front bulges and boils, slowly. */
export function before(s: Storm, x: number, y: number, z: number, t: number): number {
  const across = (x - s.x) * Math.cos(s.heading) + (z - s.z) * Math.sin(s.heading);
  const bulge = noise(across / 950, t / 70, 81) * 170 + noise(across / 270, t / 24, 82) * 48;
  // Its nose runs ahead near the ground, its top hangs back.
  return lead(s, x, z) - bulge + 90 * (Math.max(0, y) / 420) ** 1.5;
}

/** `haste`: its pace on this leg, 1 is the usual one. */
export function move(s: Storm, dt: number, haste = 1): void {
  const way = PACE * haste * dt;
  s.x += Math.sin(s.heading) * way; s.z -= Math.cos(s.heading) * way;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How much one is inside: 0 before the wall, 1 from a hundred metres in. */
export const depth = (ahead: number): number => smooth(15, -100, ahead);
/** How strongly its edge carries: 1 right before the wall, gone 400 m ahead of it. */
export const edge = (ahead: number): number => smooth(420, 40, ahead) * (1 - depth(ahead));

/** Adds the storm's air to `out` (m/s). */
export function stormWind(s: Storm, ahead: number, x: number, y: number, z: number, t: number, out: Vec3, carries = 1): void {
  if (ahead > 420) return;
  const e = edge(ahead), q = depth(ahead), sh = Math.sin(s.heading), ch = Math.cos(s.heading);
  // Before the wall the air is pushed along and up: one can ride it like the bow wave of a ship.
  const push = 13 * e * carries + 15 * q;
  out.x += sh * push; out.z -= ch * push; out.y += 3.6 * e * carries;
  if (q > 0) {
    const w = 1 / 85, p = t * 0.75;
    out.x += q * 21 * noise(x * w + p, z * w, 83);
    out.z += q * 21 * noise(z * w - p, x * w, 84);
    out.y += q * 17 * noise(x * w - p, z * w + y * w, 85);
  }
}

/** How the storm throws an aircraft about: what it does to the stick (-1 to 1 each way). */
export function buffet(q: number, t: number, out: { x: number; y: number }): void {
  out.x = q * 0.85 * noise(t * 1.15, 3, 86); out.y = q * 0.6 * noise(t * 0.95, 9, 87);
}

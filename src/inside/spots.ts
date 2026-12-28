// The places in a house where one can do something: sit down, turn the wheel, step up to the window, play. Every kind of haven has its own (dunes/spots.ts and so on). No picture in it.
import type { P3 } from "./form";

/** A seat: where one has to stand to sit down there, where the eyes are then, and where they look at first. */
export interface Seat { x: number; y: number; z: number; near: number; eye: P3; yaw: number; pitch: number; /** The one at the board: one plays there. */ plays?: boolean }
export interface Spots {
  readonly seats: readonly Seat[];
  /** The nearest seat within reach of somebody who stands there and does not look the other way, or null. */
  seat(x: number, y: number, z: number, yaw: number): Seat | null;
  /** One stands at what works in this haven (a wheel with handles, say), and looks at it. */
  works(x: number, y: number, z: number, yaw: number): boolean;
  /** One stands at the window and looks out. */
  window(x: number, y: number, z: number, yaw: number): boolean;
  /** The way out of the window (as a yaw). */
  readonly out: number;
}
export const near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Of these seats the nearest one within reach of somebody who does not look the other way. */
export const seatNear = (seats: readonly Seat[]) => (x: number, y: number, z: number, yaw: number): Seat | null => {
  let best: Seat | null = null, least = 9; for (const s of seats) { const d = Math.hypot(s.x - x, s.z - z); if (d > s.near || d > least || Math.abs(s.y - y) > 1) continue; const dx = s.eye[0] - x, dz = s.eye[2] - z; if (d > 0.35 && Math.abs(near(Math.atan2(dx, -dz) - yaw)) > 1.25) continue; best = s; least = d; } return best;
};

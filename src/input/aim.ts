// Where the mouse points, as a direction in the world: one looks there, and the aircraft flies there (src/flight/aiming.ts). It is moved by how far the mouse moves, not by where it stands: so it holds still when the hand holds still, wherever the camera has turned to meanwhile.
import type { Aimed } from "../core/types";

/** So steeply up or down one can point (radians). */
const STEEP = 1.25;
/** A mouse that has not been caught comes to the rim of the window some day. There it goes on turning: from this share of the way out, and so fast at most (radians a second). */
const RIM = 0.9, TURNS = 1.15;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const round = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));

export interface Aim extends Aimed {
  /** The mouse has moved so far (CSS pixels); `per`: radians for each. */
  move(dx: number, dy: number, per: number): void;
  /** It stands there (-1 to 1 from the middle to the rims, y up) and is not caught. Null: it has left. */
  edge(at: { x: number; y: number } | null, dt: number): void;
  /** Ahead again. */
  reset(yaw: number, pitch: number): void;
  /** Never farther to the side of `yaw` than this: in the cabin one cannot look behind. */
  within(yaw: number, most: number): void;
}
export function createAim(): Aim {
  const over = (v: number): number => Math.sign(v) * clamp((Math.abs(v) - RIM) / (1 - RIM), 0, 1);
  const aim: Aim = {
    yaw: 0, pitch: 0,
    move(dx, dy, per) { aim.yaw = round(aim.yaw + dx * per); aim.pitch = clamp(aim.pitch - dy * per, -STEEP, STEEP); },
    edge(at, dt) { if (!at) return; aim.yaw = round(aim.yaw + over(at.x) * TURNS * dt); aim.pitch = clamp(aim.pitch + over(at.y) * TURNS * 0.7 * dt, -STEEP, STEEP); },
    reset(yaw, pitch) { aim.yaw = round(yaw); aim.pitch = clamp(pitch, -STEEP, STEEP); },
    within(yaw, most) { const off = round(aim.yaw - yaw); if (Math.abs(off) > most) aim.yaw = round(yaw + Math.sign(off) * most); },
  };
  return aim;
}

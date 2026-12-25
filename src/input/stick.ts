// Two thumbs on glass, without a page: the left one steers with a stick that appears where it
// lands, the right one beats the wings while it is down and folds them when pulled down.
import type { Controls } from "../core/types";

/** How far the steering thumb moves for full effect (px). */
export const REACH = 64;
/** How far the other thumb is pulled down until the wings are folded, and back up until they beat again. */
export const PULL = 34, PULL_BACK = 20;
/** Around the middle nothing happens, so a resting thumb flies straight. */
const DEAD = 0.07;

export interface Finger { id: number; x0: number; y0: number; x: number; y: number }
export interface Touch {
  /** The stick follows a thumb that wanders too far, instead of staying where it was first touched. */
  trails: boolean;
  readonly controls: Controls;
  /** The fingers in use, for drawing the stick. */
  readonly steer: Finger | null;
  readonly wing: Finger | null;
  down(id: number, x: number, y: number, width: number): void;
  move(id: number, x: number, y: number): void;
  up(id: number): void;
  clear(): void;
}

/** Gentle near the middle, full at the edge. */
export function curve(v: number): number {
  const a = Math.abs(v);
  if (a <= DEAD) return 0;
  const t = Math.min(1, (a - DEAD) / (1 - DEAD));
  return Math.sign(v) * (0.62 * t + 0.38 * t * t * t);
}

/** Lets the middle of the stick come along, so that turning back answers at once. */
export function follow(f: Finger): void {
  const dx = f.x - f.x0, dy = f.y - f.y0, d = Math.hypot(dx, dy), max = REACH * 1.15;
  if (d > max) { f.x0 = f.x - dx / d * max; f.y0 = f.y - dy / d * max; }
}

export function createTouch(): Touch {
  const controls: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  let steer: Finger | null = null, wing: Finger | null = null;

  const steerTo = (f: Finger): void => {
    if (touch.trails) follow(f);
    let x = (f.x - f.x0) / REACH, y = -(f.y - f.y0) / REACH;
    const r = Math.hypot(x, y);
    if (r > 1) { x /= r; y /= r; }
    controls.x = curve(x); controls.y = curve(y);
  };

  const touch: Touch = {
    controls, trails: false,
    get steer() { return steer; },
    get wing() { return wing; },
    down(id, x, y, width) {
      const f: Finger = { id, x0: x, y0: y, x, y };
      if (x < width / 2) { if (!steer) steer = f; }
      else if (!wing) { wing = f; controls.beat = 1; controls.fold = 0; }
    },
    move(id, x, y) {
      if (steer?.id === id) { steer.x = x; steer.y = y; steerTo(steer); }
      else if (wing?.id === id) {
        wing.x = x; wing.y = y;
        if (y < wing.y0) wing.y0 = y; // pulling down counts from the highest point
        const pulled = y - wing.y0;
        if (!controls.fold && pulled >= PULL) { controls.fold = 1; controls.beat = 0; }
        else if (controls.fold && pulled <= PULL_BACK) { controls.fold = 0; controls.beat = 1; }
      }
    },
    up(id) {
      if (steer?.id === id) { steer = null; controls.x = controls.y = 0; }
      if (wing?.id === id) { wing = null; controls.beat = controls.fold = 0; }
    },
    clear() { steer = wing = null; controls.x = controls.y = controls.beat = controls.fold = 0; },
  };
  return touch;
}

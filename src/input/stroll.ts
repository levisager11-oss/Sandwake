// Two thumbs for somebody on foot, without a page: the left one walks with the stick that appears where it lands, the right one
// looks round, and holds on to things by lying still.
import { curve, follow, REACH, type Finger } from "./stick";

/** Radians to a pixel, to the side and up. A thumb's way across its half of a phone is about a right angle. */
const TURN = 0.0054, TILT = 0.0042;
/** Pushed out this far one runs. */
const RUNS = 0.93;
/** Lying still this long, a thumb holds on (s); moving less than this counts as still (px). */
const STILL = 0.16, QUIVER = 3;

export interface Stroll {
  x: number; y: number; run: boolean;
  /** How far to turn, since it was last asked. */
  turn: number; tilt: number;
  /** The thumb lies still and holds on. */
  readonly holds: boolean;
  readonly steer: Finger | null; readonly hand: Finger | null;
  down(id: number, x: number, y: number, width: number): void;
  move(id: number, x: number, y: number): void;
  up(id: number): void;
  tick(dt: number): void;
  clear(): void;
  /** As in stick.ts. */
  trails: boolean;
}

export function createStroll(): Stroll {
  let steer: Finger | null = null, hand: Finger | null = null, still = 0, moved = 0;
  const s: Stroll = {
    x: 0, y: 0, run: false, turn: 0, tilt: 0, trails: false,
    get holds() { return hand !== null && still >= STILL; },
    get steer() { return steer; }, get hand() { return hand; },
    down(id, x, y, width) {
      const f: Finger = { id, x0: x, y0: y, x, y };
      if (x < width / 2) { if (!steer) steer = f; }
      else if (!hand) { hand = f; still = 0; moved = 0; }
    },
    move(id, x, y) {
      if (steer?.id === id) {
        steer.x = x; steer.y = y;
        if (s.trails) follow(steer);
        const dx = x - steer.x0, dy = y - steer.y0, d = Math.hypot(dx, dy);
        const r = Math.min(1, d / REACH), k = d > 0 ? curve(r) / d : 0;
        s.x = dx * k; s.y = -dy * k; s.run = r >= RUNS;
      } else if (hand?.id === id) {
        const dx = x - hand.x, dy = y - hand.y;
        hand.x = x; hand.y = y;
        // Holding on, one still follows the thing with one's eyes, but less.
        const k = still >= STILL ? 0.35 : 1;
        s.turn += dx * TURN * k; s.tilt -= dy * TILT * k;
        moved += Math.hypot(dx, dy);
        if (moved > (still >= STILL ? 5 * QUIVER : QUIVER)) { still = 0; moved = 0; }
      }
    },
    up(id) {
      if (steer?.id === id) { steer = null; s.x = s.y = 0; s.run = false; }
      if (hand?.id === id) { hand = null; still = 0; }
    },
    tick(dt) { if (hand) { still += dt; moved = Math.max(0, moved - 14 * dt); } },
    clear() { steer = hand = null; s.x = s.y = s.turn = s.tilt = 0; s.run = false; still = moved = 0; },
  };
  return s;
}

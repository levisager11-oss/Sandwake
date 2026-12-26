// A friend on foot as one sees them. What is said ten times a second is where they are, how they walk and look, and what their hands do; between two words they walk on.
import type { Walker } from "../walk/walker";

/** What the hands do, as `render/pilot` calls it. */
export const DEEDS = ["none", "mend", "flare", "wave", "board", "sit", "lie", "rise"] as const;
export type Deed = (typeof DEEDS)[number];
/** Place, speed over the sand, look to the right and up, where in a step, how much they slide; the deed and how far on it is. */
export type OnFoot = [x: number, y: number, z: number, vx: number, vz: number, yaw: number, pitch: number, gait: number, slide: number, deed: number, done: number];
const MOST: readonly (readonly [number, number])[] = [[-250000, 250000], [-500, 20000], [-250000, 250000], [-40, 40], [-40, 40], [-7, 7], [-2, 2], [0, 1e7], [0, 1], [0, DEEDS.length - 1], [0, 1]];

const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI)), fine = (v: number, by: number): number => Math.round(v * by) / by;
export const sayAfoot = (w: Walker, deed: Deed, done: number): OnFoot => [fine(w.x, 100), fine(w.y, 100), fine(w.z, 100), fine(w.vx, 100), fine(w.vz, 100), fine(turned(w.yaw), 1000), fine(w.pitch, 1000), fine(w.gait, 1000), fine(w.slide, 100), DEEDS.indexOf(deed), fine(Math.min(1, Math.max(0, done)), 100)];
export function takeAfoot(told: unknown): OnFoot | null {
  return Array.isArray(told) && told.length === MOST.length && told.every((v, i) => typeof v === "number" && v >= MOST[i][0] && v <= MOST[i][1]) && Number.isInteger(told[9]) ? [...told] as OnFoot : null;
}

export interface Stroller {
  /** Anything has been heard. */
  there: boolean;
  x: number; y: number; z: number; yaw: number; pitch: number; pace: number; gait: number; slide: number; deed: Deed; done: number;
  hear(w: OnFoot, ago: number, now: number): void;
  /** On to the picture shown `now` (ms). `ground`: feet stand on it (not when sitting). */
  step(now: number, ground: ((x: number, z: number) => number) | null): void;
}
/** How fast a difference melts (1/s); farther off than this one is simply somewhere else (m); and without a word for so long one stands still (s). */
const MELTS = 7, ELSEWHERE = 9, STILL = 0.5;

export function createStroller(): Stroller {
  let last: OnFoot | null = null, at = 0, heard = 0, rate = 0, dx = 0, dz = 0, dyaw = 0, dgait = 0, before: { gait: number; at: number } | null = null;
  const s: Stroller = {
    there: false, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, pace: 0, gait: 0, slide: 0, deed: "none", done: 0,
    hear(w, ago, now) {
      const then = now - ago; if (last && then <= at) return;
      // (How fast the feet go is seen from one word to the next.)
      if (before && then > before.at + 20 && w[7] >= before.gait) rate = Math.min(9, (w[7] - before.gait) * 1000 / (then - before.at)); else rate = 0;
      before = { gait: w[7], at: then };
      const x = s.x, z = s.z, { yaw, gait } = s, was = s.there; last = w; at = then; heard = now; walk(now);
      if (!was || Math.hypot(x - s.x, z - s.z) > ELSEWHERE) dx = dz = dyaw = dgait = 0; else { dx = x - s.x; dz = z - s.z; dyaw = turned(yaw - s.yaw); dgait = gait - s.gait; if (Math.abs(dgait) > 1.5) dgait = 0; }
      s.there = true;
    },
    step(now, ground) {
      if (!last) return;
      const e = Math.exp(-MELTS * Math.min(0.2, Math.max(0, now - shown) / 1000)); shown = now; dx *= e; dz *= e; dyaw *= e; dgait *= e;
      walk(now); s.x += dx; s.z += dz; s.yaw = turned(s.yaw + dyaw); s.gait += dgait; s.pitch += (last[6] - s.pitch) * (1 - e); s.slide = last[8];
      if (ground) s.y = Math.max(s.y - 1, Math.min(s.y + 1, ground(s.x, s.z)));
    },
  };
  let shown = 0;
  /** Where the last word leads by now, on the same way and at the same pace. */
  function walk(now: number): void {
    const w = last!, quiet = (now - heard) / 1000 > STILL, on = quiet ? 0 : Math.min(0.5, Math.max(0, now - at) / 1000);
    s.x = w[0] + w[3] * on; s.y = w[1]; s.z = w[2] + w[4] * on; s.yaw = w[5]; s.gait = w[7] + rate * on; s.pace = quiet ? 0 : Math.hypot(w[3], w[4]); s.deed = DEEDS[w[9]]; s.done = w[10];
  }
  return s;
}

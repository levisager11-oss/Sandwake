// What feet do to water that is a finger deep: the rings that run out from each step, the drops that fly up and fall back, and the wet
// prints of whoever comes out of it onto hard crust. And the same, larger, under the two feet of an aircraft that sets down in it.
import type { Step } from "../walk/walker";
import type { Floor } from "../world/lands";
import type { Dust } from "./dust";
import type { Stirs } from "./stirs";
import type { Tracks } from "./tracks";

/** What is left on the soles after each step on dry ground. */
const KEEPS = 0.74;
/** Slower than this (m/s) a foot throws nothing up. */
const STILL = 0.7;
export interface Wading {
  /** A foot has come down at `s` (see Step in src/walk/walker.ts), so fast (m/s). `y`: how high the ground lies there. */
  step(s: Step, pace: number, floor: Floor, y: number): void;
  /** How wet the soles are, 0 to 1. */
  readonly soles: number;
  /** An aircraft of so many times the usual size has set down in the water, and how hard (m/s); `feet`: where its two feet are. */
  lands(feet: readonly Foot[], vx: number, vz: number, hard: number, big: number): void;
  /** In every picture in which its feet are in the water. */
  runs(feet: readonly Foot[], vx: number, vz: number, big: number, dt: number): void;
}
export interface Foot { x: number; y: number; z: number }

export function createWading(stirs: Pick<Stirs, "tread">, tracks: Pick<Tracks, "wet" | "drop">, dust: Pick<Dust, "spray">): Wading {
  let soles = 0, dice = 7, owed = 0, rung = 0, turn = 0;
  const roll = (): number => (dice = Math.imul(dice, 48271) >>> 0, (dice >>> 8) / 16777216);
  /** One drop: `on` and `aside` in the direction (`sin`, `cos`), `up` (m/s). Most are fine, a few are large. */
  const drop = (x: number, y: number, z: number, sin: number, cos: number, on: number, aside: number, up: number, size: number): void => tracks.drop(x, y, z, sin * on + cos * aside, up, -cos * on + sin * aside, size * (0.35 + 0.65 * roll() ** 3), 1.4);

  return {
    get soles() { return soles; },
    step(s, pace, floor, y) {
      if (floor !== "water") {
        // (Sand takes the water at once.)
        if (floor === "salt" && soles > 0.05) { tracks.wet(s, soles); soles *= KEEPS; } else soles = 0;
        return;
      }
      soles = 1;
      const side = s.left ? 1 : -1, ahead = s.yaw + 0.12 * side, sin = Math.sin(ahead), cos = Math.cos(ahead), x = s.x + sin * 0.20, z = s.z - cos * 0.20, quick = Math.min(1, pace / 5);
      stirs.tread(x, z, 0.50 + 0.45 * quick);
      // The foot pushes the water ahead of it and out to both sides; the faster, the higher and the farther.
      const n = Math.round(7 + 30 * quick);
      for (let k = 0; k < n; k++) {
        const a = (roll() - 0.5) * 2, near = 1 - 0.6 * Math.abs(a);
        drop(x + sin * 0.10 + cos * a * 0.05, y + 0.01, z - cos * 0.10 + sin * a * 0.05, sin, cos, pace * (0.25 + 0.75 * roll()) * near, a * (0.4 + 1.1 * quick), 0.5 + (0.8 + 1.7 * quick) * roll(), 0.006 + 0.007 * quick);
      }
      // What it has thrown farthest falls in a little later, and makes rings of its own.
      const far = pace * (0.18 + 0.12 * roll()), aside = (roll() - 0.5) * 0.7;
      if (pace > 1) stirs.tread(x + sin * far + cos * aside, z - cos * far + sin * aside, 0.14 + 0.16 * quick, 0.22 + 0.12 * quick);
    },
    lands(feet, vx, vz, hard, big) {
      const v = Math.hypot(vx, vz), sin = v > 0.1 ? vx / v : 0, cos = v > 0.1 ? -vz / v : 1, much = Math.min(1, 0.3 + hard / 6);
      for (const p of feet) {
        stirs.tread(p.x, p.z, 1.1 * much, 0, 3);
        for (let k = 0; k < 44 * much; k++) {
          const a = roll() * 6.283, out = (0.8 + 2.6 * roll()) * much, sx = Math.cos(a), sz = Math.sin(a);
          drop(p.x + sx * 0.2 * big, p.y, p.z + sz * 0.2 * big, sin, cos, sx * out + 0.45 * v * roll(), sz * out, (1.2 + 3.2 * roll()) * much, (k % 4 ? 0.022 : 0.07) * big);
          if (k % 4 === 0) dust.spray(p.x + sx * 0.3 * big, p.y, p.z + sz * 0.3 * big, 0.5 * vx + 2.2 * out * sx, (0.8 + 2.4 * roll()) * much, 0.5 * vz + 2.2 * out * sz, 0.26 * big);
        }
      }
      rung = 0.12;
    },
    runs(feet, vx, vz, big, dt) {
      const v = Math.hypot(vx, vz); if (v < STILL || dt <= 0) { owed = 0; return; }
      const sin = vx / v, cos = -vz / v, quick = Math.min(1, v / 16);
      if ((rung -= dt) < 0) { rung = 0.16; const p = feet[turn++ % feet.length]; stirs.tread(p.x, p.z, 0.5 + 0.5 * quick, 0, 3); }
      // Two sheets from each foot, slanting outwards, torn into drops, and fine spray between them. What flies highest flies farthest out.
      for (owed += dt * (50 + 270 * quick); owed > 1; owed--) {
        const p = feet[Math.floor(roll() * feet.length)], side = roll() < 0.5 ? -1 : 1, back = roll() * dt, t = roll(), wide = side * v * (0.08 + 0.20 * t), up = 0.5 + v * (0.06 + 0.17 * t) * (0.6 + 0.4 * roll()), on = 0.50 + 0.30 * roll(), x = p.x - vx * back + cos * side * 0.12 * big, z = p.z - vz * back + sin * side * 0.12 * big;
        drop(x, p.y + 0.02, z, sin, cos, v * on, wide, up, (roll() < 0.7 ? 0.03 : 0.11) * big);
        if (roll() < 0.4) dust.spray(x, p.y, z, vx * on + cos * wide, up * 0.9, vz * on + sin * wide, (0.20 + 0.28 * quick) * big);
      }
    },
  };
}

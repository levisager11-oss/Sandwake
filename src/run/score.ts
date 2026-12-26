// What daring is worth: flying low, close to rock and along the storm makes every metre count more.
import type { Flight } from "../flight/flight";
import { wider } from "../flight/spec";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export const MOST = 6;
export interface Score {
  points: number;
  /** What every metre counts at the moment, 1 to MOST. */
  times: number;
  /** How daring it is right now (0 to 1), and by what. */
  low: number; rock: number; storm: number;
  /** Seconds since the last daring moment. */
  calm: number;
  /** The best it has been on this leg, and metres flown each way, for the result. */
  best: number; lowFor: number; rockFor: number; stormFor: number;
}
/** What the land one is over makes of daring, 0 to 1 each. */
export interface Feel { glass: number; glow: number; deep: number; plain: number; edge: number; wing: number }
export const newScore = (): Score => ({ points: 0, times: 1, low: 0, rock: 0, storm: 0, calm: 0, best: 1, lowFor: 0, rockFor: 0, stormFor: 0 });

/** `nearer`: metres won towards the goal in this step. `rock`: metres to the nearest rock. `ahead`: metres before the storm. `glass`: over a mirror, where nothing tells how low one is, flying low counts more. `glow`: low over glowing cracks every metre counts double.
 * `deep`: down in a gorge, the deeper the more the closeness of its walls is worth. `plain`: over the plateau beside it hardly anything is. `edge`: along the edge of the cliffs by the sea, best without a beat. `wing`: in the place behind a friend's wingtip. */
export function count(s: Score, f: Flight, rock: number, ahead: number, nearer: number, dt: number, quick = 1, { glass = 0, glow = 0, deep = 0, plain = 0, edge = 0, wing = 0 }: Partial<Feel> = {}): void {
  // Over the ground: with the storm in the back the air alone would seem slow.
  const over = Math.hypot(f.vx, f.vz), fast = smooth(24, 42, over) * (f.onSand || f.crashed ? 0 : 1), way = over * dt;
  // What is close is measured from the wingtips, not from the middle.
  const wide = wider(f.spec);
  s.low = fast * smooth(16, 5, f.above - 0.45 * wide);
  s.rock = fast * smooth(34, 9, rock - wide);
  s.storm = fast * (0.4 * smooth(330, 230, ahead) + 0.6 * smooth(170, 50, ahead)) * smooth(-60, 10, ahead);
  if (s.low > 0.3) s.lowFor += way;
  if (s.rock > 0.3) s.rockFor += way;
  if (s.storm > 0.3) s.stormFor += way;
  const dare = Math.min(1.6, s.low * (0.7 + 0.5 * glass) * (1 - 0.75 * plain) + s.rock * (1 + 0.7 * deep) + 0.25 * deep * fast + s.storm + 0.6 * glow * fast + 1.35 * edge * fast + 0.55 * wing * fast);
  // The higher it is, the harder it grows.
  if (dare > 0.15) { s.calm = 0; s.times = Math.min(MOST, s.times + dare * 0.2 * quick * (1.15 - s.times / MOST) * dt); }
  else {
    s.calm += dt;
    // A few seconds to breathe, then it slowly melts.
    if (s.calm > 5) s.times = Math.max(1, s.times - 0.11 * dt);
  }
  s.best = Math.max(s.best, s.times);
  if (nearer > 0) s.points += nearer * 0.1 * s.times * (1 + glow);
}
/** Touching rock or sand hard takes most of it away. */
export function spoil(s: Score): void { s.times = 1 + (s.times - 1) * 0.25; }

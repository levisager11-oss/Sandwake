// Where the sun may stand for a room: the light it throws back from the walls is worked out for these places (tools/bake), and mixed for those between them.
import { TAU, type P3 } from "./form";

/** So many directions round, beginning at the gate; and so high over the horizon (radians). */
export const ROUND = 8, HIGH = [0.13, 0.36, 0.63] as const;
export const SUNS: readonly P3[] = HIGH.flatMap((h) => Array.from({ length: ROUND }, (_, k): P3 => { const a = TAU * k / ROUND; return [Math.sin(a) * Math.cos(h), Math.sin(h), Math.cos(a) * Math.cos(h)]; }));

/** Which of them the sun stands between, and how much each counts. `x, y, z`: towards the sun, in the space of the room. Below the horizon: nothing. */
export function between4(x: number, y: number, z: number, which: number[], much: number[]): void {
  const a = ((Math.atan2(x, z) / TAU) % 1 + 1) % 1 * ROUND, k = Math.floor(a) % ROUND, f = a - Math.floor(a), e = Math.asin(Math.max(-1, Math.min(1, y)));
  const j = e < HIGH[1] ? 0 : 1, g = Math.max(0, Math.min(1, (e - HIGH[j]) / (HIGH[j + 1] - HIGH[j]))), up = Math.max(0, Math.min(1, e / HIGH[0]));
  which[0] = j * ROUND + k; which[1] = j * ROUND + (k + 1) % ROUND; which[2] = (j + 1) * ROUND + k; which[3] = (j + 1) * ROUND + (k + 1) % ROUND;
  much[0] = (1 - f) * (1 - g) * up; much[1] = f * (1 - g) * up; much[2] = (1 - f) * g; much[3] = f * g;
}

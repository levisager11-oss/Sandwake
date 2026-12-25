// The tide in the bays of the coast (bays.ts): a plain function of the hour, low twice a day. It leaves the villages there dry in the early morning
// and towards evening, when the light is best, and stands over them at noon and at midnight. The open sea outside of the bars stays as it is.
import { bayAt } from "./bays";

/** How far the water goes back and how high it comes (m). */
export const LOW = -1.6, HIGH = 4.5;
/** Half a day, and how high it stands at some hours of that. It goes quickly; it comes slowly as long as one can still walk in the lanes, and then faster. */
const HALF = 12, AT: readonly (readonly [number, number])[] = [[9.2, LOW], [9.9, -0.8], [10.6, 0.2], [12.0, 1.6], [12.5, 3.1], [13.1, 4.4], [13.45, HIGH], [14.0, 4.45], [14.6, 3.4], [15.2, 1.9], [15.9, -0.1], [16.5, -1.25], [17.1, LOW], [21.2, LOW]];
/** How fast it changes there: so that it nowhere goes past what it is said to be. */
const RUNS = AT.map(([h, y], k) => {
  if (!k || k === AT.length - 1) return 0;
  const a = (y - AT[k - 1][1]) / (h - AT[k - 1][0]), b = (AT[k + 1][1] - y) / (AT[k + 1][0] - h);
  return a * b <= 0 ? 0 : 2 * a * b / (a + b);
});

/** How high the water stands in the bays at an hour of the day (m). */
export function levelAt(hour: number): number {
  const from = AT[0][0], h = from + (((hour - from) % HALF) + HALF) % HALF;
  let k = 0; while (k < AT.length - 2 && h > AT[k + 1][0]) k++;
  const [h0, y0] = AT[k], [h1, y1] = AT[k + 1], w = h1 - h0, t = (h - h0) / w, u = 1 - t;
  return u * u * (1 + 2 * t) * y0 + t * t * (3 - 2 * t) * y1 + t * u * (u * RUNS[k] - t * RUNS[k + 1]) * w;
}
/** How high everything still drips from the last water: that goes down more slowly than the water itself. */
export function wetAt(hour: number): number { let most = LOW; for (let k = 0; k <= 5; k++) most = Math.max(most, levelAt(hour - 0.6 * k) - 0.42 * k * k * 0.6); return most; }
/** Whether it comes (up to 1) or goes (down to -1), and how fast: 1 is as fast as it ever does while one can still walk. */
export const turnsAt = (hour: number): number => Math.max(-1, Math.min(1, (levelAt(hour + 0.05) - levelAt(hour)) / 0.05 / 1.2));

/** How many of the gulls that sit in the villages are in the air, 0 to 1: they go up when the water turns, long before it is dangerous, and come back when it has gone. */
export function gullsAt(hour: number): number { const y = levelAt(hour), up = turnsAt(hour) > 0.02 || y > HIGH - 0.1; return Math.min(1, Math.max(0, up ? (y - LOW) / 1.1 : (y - 0.4) / 2.4)); }

/** What the clock says to all who ask where the water stands now. (Whoever steers the clock calls this, before anything else moves.) */
let now = LOW, rising = 0;
export function flow(hour: number): void { now = levelAt(hour); rising = turnsAt(hour); }
export const level = (): number => now;
export const comes = (): number => rising;
/** How high the water stands at a place that lies in a bay, whatever the ground there; -Infinity everywhere else. */
export const waterAt = (x: number, z: number): number => bayAt(x, z) ? now : -Infinity;

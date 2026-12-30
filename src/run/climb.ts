// The way up to a second seat for somebody on foot: with the hands onto the edge of the folded wing, up its slope to beside the seat, and over into it; and the same way down again. All of
// it beside and on the aircraft, never through it. In its own space: how far out from its middle, how high over the ground it stands on. No picture in here.
import type { Craft } from "../flight/spec";

/** Where one puts one's feet, from the edge of the wing to beside the seat: how far out, how high; and how long all of it takes (s). */
interface Way { path: readonly (readonly [out: number, high: number])[]; lasts: number }
/** (Measured on the models as they stand, beside the seat and a little behind it; tests/climb.test.ts holds them to it.) */
const WAYS: Partial<Record<Craft, Way>> = {
  heron: { path: [[1.40, 1.30], [1.10, 1.88], [0.66, 2.32]], lasts: 3.3 }, swift: { path: [[0.88, 1.06], [0.66, 1.46], [0.52, 1.50]], lasts: 3.0 }, lammer: { path: [[2.50, 2.32], [1.75, 3.05], [1.58, 3.90], [1.28, 4.38], [0.80, 4.72]], lasts: 4.6 },
  shrike: { path: [[1.40, 1.55], [1.15, 2.05], [0.68, 2.05]], lasts: 3.2 }, fulmar: { path: [[1.10, 1.56], [0.85, 2.06], [0.62, 2.18]], lasts: 3.2 },
};
/** `hip`: how high the seat is over the ground; `wide`: half of what the hull and the folded wings take up. */
export const wayUp = (kind: Craft, hip: number, wide: number): Way => WAYS[kind] ?? { path: [[Math.max(0.7, wide - 0.25), hip * 0.48], [0.6, hip - 0.45]], lasts: 3.3 };
/** A place on the path, `k` of all of it from its lower end. */
function onPath({ path }: Way, k: number): [number, number] {
  let all = 0; const far = path.map((p, i) => i ? all += Math.hypot(p[0] - path[i - 1][0], p[1] - path[i - 1][1]) : 0), at = k * all; let i = 1; while (i < path.length - 1 && at > far[i]) i++;
  const t = (at - far[i - 1]) / (far[i] - far[i - 1]), [a, b] = [path[i - 1], path[i]]; return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}

export interface Climbing {
  /** Where the feet belong to: out from the middle (m), over the ground (m). */
  out: number; high: number;
  /** "up" onto the edge, "along" the slope, "over" into the seat; and how far on with that, 0 to 1. */
  part: "up" | "along" | "over"; done: number;
  /** Where the hands go to, in the same space: the edge of the wing, the slope ahead, the seat. */
  to: readonly [number, number];
}
/** How the time is shared out: up onto the wing until here, along it until there. */
const UP = 0.36, ALONG = 0.62;
/** `u`: 0 on the ground beside it, 1 in the seat. `from`: how far out one stands on the ground. */
export function climbing(way: Way, hip: number, from: number, u: number): Climbing {
  const { path } = way, [eb, eh] = path[0], [sb, sh] = path[path.length - 1];
  // (With both hands on the wing one comes up over its edge, and stands on it when all but one step of a whole climb into a seat is done.)
  if (u < UP) return { out: from, high: 0, part: "up", done: 0.70 * u / UP, to: [eb - 0.10, eh + 0.28] };
  if (u < ALONG) { const t = (u - UP) / (ALONG - UP), [out, high] = onPath(way, t * t * (3 - 2 * t)); return { out, high, part: "along", done: t, to: [Math.max(0.05, out - 0.55), high + 0.62] }; }
  return { out: sb, high: sh, part: "over", done: (u - ALONG) / (1 - ALONG), to: [0, hip] };
}
/** The same for the feet of somebody who stands `high`: never so much higher or lower that a step would be a leap. */
export const foothold = (way: Way, out: number, high: number): number => Math.min(high + 0.16, Math.max(high - 0.16, slope(way, out)));
/** How high the wing is there. */
export function slope({ path }: Way, out: number): number { if (out >= path[0][0]) return path[0][1]; for (let i = 1; i < path.length; i++) if (out >= path[i][0]) { const [a, b] = [path[i - 1], path[i]]; return a[1] + (b[1] - a[1]) * (out - a[0]) / (b[0] - a[0]); } return path[path.length - 1][1]; }

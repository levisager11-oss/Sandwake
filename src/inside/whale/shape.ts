// The belly of the whale of the sand, as numbers: how wide and how high it is from its throat (+z) to its other end, where its ribs stand, how its floor lies and what sand is on it, where the hole is through which it breathes, and where aircraft lie in it. No picture; tests/belly.test.ts walks about in it.
import { clamp, mix, smooth, type P3 } from "../form";

/** Half its length; half its width and its height where it is largest; how high its widest place lies, how far down its sides go round before the floor meets them (radians from straight up), and how far below its widest place the lowest one of a full round would be. (m) */
export const BELLY = { half: 21, wide: 7.9, high: 11.4, middle: 3.3, round: 2.2, under: 4.76 } as const;
/** So many ribs on either side, and how far apart they stand (m). */
export const RIBS = 10, BAY = 4;
/** Where the ribs stand; between them the skin bulges out. */
export const ribAt = (k: number): number => (RIBS / 2 - 0.5 - k) * BAY;

/** How much of its width and height is left there: it grows narrow towards both ends. */
export const left = (z: number): number => 1 - 0.55 * Math.min(1, Math.abs(z) / BELLY.half) ** 4.5;
/** A place on its skin: `a` from straight up to the right (radians), `out` metres beyond the ribs. (Up at the spine it comes to a point, as the arches of a great church do.) */
export function skinAt(a: number, z: number, out = 0): P3 {
  const k = left(z), s = Math.sin(a), c = Math.cos(a), t = Math.abs(s), w = BELLY.wide * k + out, up = (BELLY.high - BELLY.middle) * k + out, down = BELLY.under * k + out;
  return [Math.sign(s) * t ** (c > 0 ? 1.32 : 0.8) * w, BELLY.middle * mix(0.42, 1, k) + (c > 0 ? c ** 0.94 * up : c * down), z];
}
/** Between two ribs the skin bulges out (m); a little less in some bays than in others. Beyond the last ribs it does so but slowly. */
export const bulge = (z: number): number => { const t = z / BAY + 0.5, k = Math.floor(t), f = t - k; return Math.abs(z) > ribAt(0) ? 0.30 * Math.min(1, Math.abs(z) - ribAt(0)) : (0.56 + 0.10 * Math.sin(k * 2.4)) * Math.sin(Math.PI * f) ** 1.5; };
/** Half the width of its floor. */
export const floorHalf = (z: number): number => skinAt(BELLY.round, z)[0];
const footAt = (z: number): number => skinAt(BELLY.round, z)[1];

/** Heaps of sand it has swallowed: where their middle lies, how long and how wide they are, which way they lie (radians) and how high (m). The first one lies under the hole through which it breathes. */
export const DRIFTS: readonly (readonly [x: number, z: number, long: number, wide: number, turn: number, high: number])[] = [
  [-0.5, 0.35, 1.9, 1.5, 0.5, 0.46], [-6.5, -5.2, 4.6, 1.5, 0.05, 0.42], [6.2, -8.6, 4.2, 1.6, -0.1, 0.55], [-6.2, 6.6, 3.6, 1.5, 0.0, 0.42], [5.9, 6.2, 3.0, 1.5, 0.1, 0.50],
  [5.6, -1.9, 1.7, 1.3, 0.3, 0.34], [-1.7, -18.2, 3.0, 2.2, 0.4, 0.70], [3.4, 17.6, 2.8, 2.0, -0.4, 0.55], [-4.6, 14.6, 2.4, 1.5, 0.2, 0.40], [4.9, 12.6, 2.6, 1.3, 0.1, 0.34], [-5.4, -13.2, 2.8, 1.4, -0.1, 0.44], [2.62, 0.18, 0.85, 0.80, 0.0, 0.26], [2.1, -13.0, 2.6, 1.0, 0.9, 0.10], [-2.6, 9.6, 3.0, 1.1, 0.8, 0.10],
];
/** How high the sand lies there over the skin of its floor (m); less than nothing: how far one is from the next of it. */
export function sandAt(x: number, z: number): number {
  let h = -0.05; for (const [cx, cz, long, wide, turn, high] of DRIFTS) { const dx = x - cx, dz = z - cz, s = Math.sin(turn), c = Math.cos(turn), a = (dx * c + dz * s) / wide, b = (dz * c - dx * s) / long, q = a * a + b * b; if (q < 6) h += high * Math.exp(-1.15 * q); }
  return h + 0.022 * Math.sin(x * 1.9 + 1.3 * Math.sin(z * 0.7)) * Math.sin(z * 1.3 + 0.8);
}
/** The skin of its floor: a shallow trough with long soft folds. */
export function hideAt(x: number, z: number): number {
  const u = clamp(Math.abs(x) / floorHalf(z), 0, 1.2), side = smooth(0.40, 1.0, u), fold = 0.050 * Math.sin(x * 2.3 + 0.7 * Math.sin(z * 0.43) + 0.4) * (0.35 + 0.65 * Math.sin(z * 0.31 + x * 0.4) ** 2) * smooth(1.0, 0.7, u) + 0.018 * Math.sin(z * 1.4 + 0.8 * Math.sin(x * 1.1));
  return mix(fold, footAt(z), side);
}
/** How high one stands there. */
export const floorAt = (x: number, z: number): number => hideAt(x, z) + soft(sandAt(x, z));
/** (Sand runs out thin: no edge.) */
const soft = (h: number): number => h > 0.06 ? h : h < -0.06 ? 0 : (h + 0.06) ** 2 / 0.24;

/** The hole through which it breathes: where in its skin (radians from straight up, and z), half of how long and how wide it opens (m); and where its light falls. */
export const BLOW = { a: 0.44, z: 0.15, long: 1.55, wide: 0.92 } as const;
export const BLOW_AT: P3 = skinAt(BLOW.a, BLOW.z, bulge(BLOW.z)), POOL: P3 = [DRIFTS[0][0], floorAt(DRIFTS[0][0], DRIFTS[0][1]), DRIFTS[0][1]];
/** Up along its light. */
export const SHAFT: P3 = ((): P3 => { const d = [0, 1, 2].map((q) => BLOW_AT[q] - POOL[q]), l = Math.hypot(...d); return [d[0] / l, d[1] / l, d[2] / l]; })();

/** Up to four aircraft lie in it one behind the other, all with their noses towards that light: where the middle of each lies, and which way its nose points (a heading; 0 is -z). Whoever is alone has the first. `hand`: -1, what holds it does so from the other side. */
export const BERTHS: readonly { x: number; z: number; yaw: number; hand: number }[] = [{ x: 0.35, z: -4.9, yaw: Math.PI - 0.16, hand: 1 }, { x: -0.25, z: 5.1, yaw: -0.14, hand: 1 }, { x: 0.35, z: -13.7, yaw: Math.PI + 0.04, hand: -1 }, { x: -0.1, z: 13.9, yaw: 0.06, hand: 1 }];
/** Where one comes to oneself beside it, and what one sees first: one's aircraft, that light, and the length of the nave behind. */
export const WAKES: readonly { x: number; z: number; yaw: number }[] = [{ x: -3.55, z: 4.0, yaw: 0.46 }, { x: 3.4, z: -3.7, yaw: Math.PI + 0.46 }, { x: 3.3, z: -7.4, yaw: -0.42 }, { x: -3.3, z: 7.4, yaw: Math.PI - 0.42 }];

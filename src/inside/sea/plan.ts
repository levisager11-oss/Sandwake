// The last sea: every measure of it, and as functions what several have to know (who draws it, who walks there, who rows there, who works out its light). Metres; the beach lies at 0, the desert far above. The stair comes down in a round shaft at
// the origin; from its foot a way leads towards -z, and out onto the beach.
import { clamp, mix, smooth, TAU, type P3 } from "../form";
import { noise } from "../../world/noise";

/** The shaft: half its width, how high above the beach the desert is, how high its vault, and the inner edge of the stair. */
export const SHAFT = { r: 4.5, top: 31, vault: 4.0, in_: 3.02, /** The hole in the vault. */ eye: 1.75, /** How far out the first step of all lies, and how high above the landing. */ out: 9.4, up: 2.2, gate: 1.05, tall: 2.75 } as const;
/** The stair: from which direction to which it goes (radians, from +z towards +x), and where the landings are. It begins to the right of whoever comes in. */
export const STAIR = { from: 0.42, to: 0.42 + TAU * 2.25, steps: 156 } as const;
/** How high the stair is in a direction that is counted on from turn to turn. */
export const stairAt = (a: number): number => SHAFT.top * (1 - clamp((a - STAIR.from) / (STAIR.to - STAIR.from), 0, 1));
/** The way from the foot of the shaft to the beach: it bends, so that one sees nothing before one is there. Its middle at a place, half its width, its height. */
export const WAY = { from: -SHAFT.r + 0.5, to: -24.5, half: 1.15, tall: 2.7 } as const;
export const wayAt = (z: number): number => { const t = clamp((z - WAY.from) / (WAY.to - WAY.from), 0, 1); return 2.3 * Math.sin(t * Math.PI * 1.15) * t * (1.1 - 0.55 * t) * 1.6; };

/** The lake: its middle, half its length and its width, how high the ceiling is over the middle; how high the water stands. */
export const LAKE = { x: 0, z: -138, wide: 84, long: 118, high: 45, water: -0.32 } as const;
/** The hole in the ceiling through which the light comes, far out: where, how wide. */
export const LIGHT = { x: 7, z: -132, r: 3.1 } as const;
/** Out here one has been out in the middle: so near to where the light falls (m). */
export const MIDDLE = 34;
/** How far from the middle the rock begins, in a direction (radians, from +z towards +x), at the height of the water. */
export function rimAt(a: number): number {
  const s = Math.sin(a), c = Math.cos(a), oval = 1 / Math.hypot(s / LAKE.wide, c / LAKE.long), front = smooth(0.62, 0.30, Math.abs(a));
  const wild = 1 + 0.20 * noise(s * 1.7 + 9, c * 1.7, 861) + 0.09 * noise(s * 4.1, c * 4.1 + 5, 862) + 0.03 * noise(s * 13, c * 13, 863);
  // (Where the beach is, it is as told: the way comes out there.)
  return mix(oval * wild, (LAKE.z - WAY.to) / -c * (1 + 0.010 * noise(s * 30, 3, 864)), front);
}
/** The rock over a direction, `v` from the water (0) to the highest place (1). */
export function rockAt(a: number, v: number): P3 {
  const r = rimAt(a), s = Math.sin(a), c = Math.cos(a), front = smooth(0.85, 0.25, Math.abs(a)), q = v * Math.PI / 2, out = Math.cos(q) ** mix(0.62, 0.42, front), up = Math.sin(q) ** mix(1.05, 1.35, front);
  let d = r * out, y = LAKE.water - 1.6 + (LAKE.high + 1.6) * up; const x0 = s * d, z0 = c * d;
  // Large and small folds; near the water it is hollowed out, higher up it hangs over.
  const big = noise(x0 * 0.045 + 3, z0 * 0.045 + y * 0.05, 865), mid = noise(x0 * 0.16, z0 * 0.16 + y * 0.19, 866), low = noise(x0 * 0.55, z0 * 0.55 + y * 0.6, 867), k = Math.sin(Math.PI * Math.min(1, v * 1.15 + 0.06));
  d += k * (3.6 * big + 1.5 * mid + 0.42 * low) * (1 - 0.72 * front) + (front > 0 ? front * (0.55 * mid + 0.24 * low) * Math.min(1, v * 14) : 0) - 1.9 * Math.exp(-(((y - LAKE.water - 1.9) / 1.3) ** 2)) * (1 - front) * -1; y += (1 - k * 0.5) * (2.8 * big + 1.4 * mid + 0.35 * low) * smooth(0.25, 0.7, v);
  return [LAKE.x + s * d, y, LAKE.z + c * d];
}
/** The beach: how high the ground is. It comes out of the way level, and goes down into the water on a line that bends in and out. */
export const shoreAt = (x: number): number => -43.5 - 5.2 * Math.cos(x * 0.052 + 0.35) + 1.7 * noise(x * 0.07, 2.2, 871) + 0.5 * noise(x * 0.31, 7.7, 872) + 0.0042 * x * x;
export function groundAt(x: number, z: number): number {
  const d = z - shoreAt(x), up = LAKE.water + (d > 0 ? 1.05 * (1 - Math.exp(-d / 9)) * 1.0 : 0.105 * d - 0.0032 * d * d), side = smooth(24, 40, Math.abs(x)) * smooth(-6, 8, d);
  return up + 0.09 * noise(x * 0.21, z * 0.21, 873) * smooth(-2, 3, d) + 0.028 * noise(x * 0.8, z * 0.8, 874) + 1.6 * side * (0.6 + 0.4 * noise(x * 0.12, z * 0.12, 875)) - 0.42 * smooth(-30, -24.5, z) * smooth(3.4, 1.4, Math.abs(x - wayAt(WAY.to))) * Math.max(0, up + 0.0);
}
/** How deep the water is. */
export const depthAt = (x: number, z: number): number => LAKE.water - groundAt(x, z);

/** Pillars that stand in the lake from the ground to the ceiling (or nearly): where, how thick at the water, and whether they are whole. */
export const PILLARS: readonly { x: number; z: number; r: number; whole: boolean }[] = [
  { x: -23, z: -66, r: 2.3, whole: true }, { x: 27, z: -79, r: 3.1, whole: true }, { x: -45, z: -101, r: 3.6, whole: true }, { x: 47, z: -128, r: 3.0, whole: true }, { x: -31, z: -146, r: 2.6, whole: false }, { x: 25, z: -171, r: 4.0, whole: true }, { x: -20, z: -196, r: 3.0, whole: true }, { x: 58, z: -96, r: 2.2, whole: false }, { x: -58, z: -160, r: 2.8, whole: true }];
/** Where nothing solid is between the boat and the rock: how many metres are left, less than 0 in it. */
export function roomFor(x: number, z: number): number {
  const dx = x - LAKE.x, dz = z - LAKE.z; let left = rimAt(Math.atan2(dx, dz)) - Math.hypot(dx, dz); for (const p of PILLARS) left = Math.min(left, Math.hypot(x - p.x, z - p.z) - p.r * 1.25); return left;
}

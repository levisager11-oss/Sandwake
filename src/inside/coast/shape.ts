// The shape of the great room of the houses in the sea, for all who have to know it: its bays, how its wall leans, where the stair, the half deck, the doors, the windows and the lens are (hall.ts builds it).
import { clamp, mix, type P3 } from "../form";

const D = Math.PI / 180;
/** Its bays (their middles lie at multiples of `step`, the gate in the first), how far the wall is from the middle at the foot; the gate: half its width, its height, how deep its passage; the half deck; the timber that runs round (m). */
export const HALL = { bays: 16, step: 22.5 * D, r: 8.30, gate: 1.25, tall: 3.6, deep: 3.4, deck: 4.7, under: 4.62, wale: 2.52, shelf: 4.33, sill: 6.0, top: 13.6 } as const;
/** How far the skin stands from the middle (of a bay), at which height: like a ship's, upside down. */
const PROFILE = [[8.30, 0], [8.34, 1.5], [8.22, 3.0], [7.86, 4.2], [7.18, 5.4], [6.25, 6.6], [5.15, 7.8], [4.05, 9.0], [2.85, 10.4], [1.75, 11.8], [0.85, 13.0], [0.28, 13.9]] as const;
const SLOPES = PROFILE.map((_, i) => { const a = PROFILE[Math.max(0, i - 1)], b = PROFILE[Math.min(PROFILE.length - 1, i + 1)]; return (b[0] - a[0]) / (b[1] - a[1]); });
export function shell(y: number): number { let i = 0; while (i < PROFILE.length - 2 && y > PROFILE[i + 1][1]) i++; const [d0, y0] = PROFILE[i], [d1, y1] = PROFILE[i + 1], h = y1 - y0, t = clamp((y - y0) / h, 0, 1), g = t * t, c = g * t; return (2 * c - 3 * g + 1) * d0 + (c - 2 * g + t) * h * SLOPES[i] + (-2 * c + 3 * g) * d1 + (c - g) * h * SLOPES[i + 1]; }
/** How long the way up along the skin is to a height, and back: the planks are as broad at the top as at the foot. */
const WAY = [0]; for (let i = 1; i <= 278; i++) WAY.push(WAY[i - 1] + Math.hypot(0.05, shell(i * 0.05) - shell((i - 1) * 0.05)));
export const upTo = (y: number): number => { const k = clamp(y / 0.05, 0, 278), i = Math.min(277, Math.floor(k)); return mix(WAY[i], WAY[i + 1], k - i); };
export const heightAt = (s: number): number => { let a = 0, b = 278; while (b - a > 1) { const m = (a + b) >> 1; if (WAY[m] <= s) a = m; else b = m; } return (a + clamp((s - WAY[a]) / (WAY[b] - WAY[a]), 0, 1)) * 0.05; };
export const HALF = Math.tan(HALL.step / 2), CORNER = 1 / Math.cos(HALL.step / 2);
/** Into a bay's own space and out of it: to the right as one looks at its wall, up, and away from the middle. */
export const inBay = (k: number) => { const s = Math.sin(k * HALL.step), c = Math.cos(k * HALL.step); return (x: number, y: number, q: number): P3 => [s * q - c * x, y, c * q + s * x]; };
/** The stair round the mast: it begins to the left of the gate's line, goes round once and a half to the right, and ends on the half deck. Angles, radii; where the lens stands over it one keeps farther out. */
export const HELIX = { from: -30 * D, to: 540 * D, r0: 0.25, r1: 2.25, steps: 27, mast: 0.29 } as const;
export const climb = (a: number): number => HALL.deck * clamp((a - HELIX.from) / (HELIX.to - HELIX.from), 0, 1);
/** The half deck: from rib to rib; and how near to the middle it comes where the stair comes up. */
export const HIGH = { from: 123.75 * D, to: 236.25 * D, r: 2.34 } as const;
/** The doors with curtains; the three places where a plank door may lie; the bays of the great windows; the window towards one's aircraft: its bay, sill, half its width and its height. */
export const DOORS = [4, 12] as const, SECRET = [2, 14] as const, SEA = [6, 7, 8, 9, 10] as const, LOOKOUT = { bay: 1, sill: 1.02, half: 0.46, high: 1.34 } as const;
export const PLANK_DOOR = { half: 0.48, high: 1.92 } as const, /** So wide is the crack round it (m). */ LEAF_GAP = 0.007;
/** The great windows: sill, height, half their width, where the glass stands (m from the middle). */
export const LIGHTS = { sill: 0.62, high: 3.45, half: 0.95, glass: 8.62 } as const;
/** The upper windows: how long along the slope, half their width, how far out the glass lies. */
export const UPPER = { long: 3.05, half: 0.52, out: 0.17 } as const;
/** The space of a side room begins as far out as in the dunes: so much nearer to the middle is its own middle than that of the hall. */
export const SHIFT = HALL.r + 0.03 - 12.6;
/** The lens: where its light comes from, how far it reaches down and up, how wide it is; the wheel that turns it: where it stands, and where whoever turns it. */
export const LENS = { y: 7.3, low: 5.85, high: 8.95, r: 1.18 } as const, WHEEL = { a: 215 * D, r: 2.72, stand: 3.55, y: HALL.deck + 1.02 } as const;
/** She who once went before a ship, over the gate: where her breast is, on which the light of the lens has to fall. */
export const FIGURE = { y: 5.02, z: 6.75 } as const;

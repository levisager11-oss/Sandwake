// The rock of the canyon: beds of all thicknesses, one on the other, each with its own colour and its own way of standing out or lying back. The form of the walls (kit.ts) and their colours (render/inside/canyon.glsl.ts) ask the same numbers, so that a ledge is
// where the colour changes. Heights count from the lowest floor of the village (m), in all rooms alike: whoever goes up a stair goes past the same beds.
import { clamp } from "../form";

/** The beds are not quite level: how much higher they lie at a place. */
export const heave = (x: number, z: number): number => 0.10 * Math.sin(x * 0.7 + z * 0.9) + 0.06 * Math.sin(x * 1.9 - z * 1.3);
/** Counts the beds from below: a whole number where one ends and the next begins. (Always rising, now fast, now slowly: thin beds and thick ones.) */
export const bedAt = (y: number): number => y * 1.25 + 0.45 * Math.sin(y * 1.1) + 0.3 * Math.sin(y * 2.3 + 1);
/** Two numbers for every bed, 0 to 1: which colour it has, and how hard it is. */
export const hueOf = (n: number): number => { const v = n * 0.61803 + 0.137; return v - Math.floor(v); }, hardOf = (n: number): number => { const v = n * 0.75488 + 0.31; return v - Math.floor(v); };
/** Where a bed begins (m). */
export function bedTop(n: number): number { let a = -40, b = 60; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; if (bedAt(m) < n) a = m; else b = m; } return (a + b) / 2; }
/** How far the rock stands out into the room there, 0 to 1: hard beds do, soft ones have been eaten away, and every edge is round. */
export function standsOut(y: number): number {
  const k = bedAt(y), n = Math.floor(k), f = k - n, one = (i: number): number => 0.25 + 0.75 * hardOf(i), e = 0.07; const me = one(n) - 0.10 * (1 - Math.sin(Math.PI * clamp(f, 0.02, 0.98)) ** 0.4);
  return f < e ? me + (one(n - 1) - 0.1 - me) * 0.5 * (1 - f / e) : f > 1 - e ? me + (one(n + 1) - 0.1 - me) * 0.5 * (1 - (1 - f) / e) : me;
}
/** Heights at which a wall needs points: on both sides of every joint, and between them no farther apart than `step`. */
export function rowsOf(y0: number, y1: number, step = 0.62, joint = 0.045): number[] {
  const out = [y0]; for (let n = Math.ceil(bedAt(y0)); ; n++) { const y = bedTop(n); if (y > y1 - 0.08) break; if (y > y0 + 0.08) out.push(y - joint, y + joint); } out.push(y1);
  const all = [out[0]]; for (let i = 1; i < out.length; i++) { const d = out[i] - out[i - 1], n = Math.max(1, Math.round(d / step)); if (d < 0.02) { all[all.length - 1] = out[i]; continue; } for (let k = 1; k <= n; k++) all.push(out[i - 1] + d * k / n); } return all;
}

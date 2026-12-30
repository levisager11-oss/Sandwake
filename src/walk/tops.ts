// The flat heads of the great cliffs, for somebody on foot. An aircraft can set down on them, and whoever climbs out there stands on the rock, not on the sand a hundred metres below it.
import { islandsNear, reach, type Rock } from "../world/rocks";
import type { Solid } from "./walker";

/** So much lower than a top (m) one may be and still stand on it; and so far from its rim one stays. */
const BELOW = 1.2, AWAY = 1.1;
let atX = NaN, atZ = NaN, here: ReturnType<typeof islandsNear> = [];
const heads = (x: number, z: number): typeof here => { if (!(Math.hypot(x - atX, z - atZ) < 200)) { atX = x; atZ = z; here = islandsNear(x, z, 1400); } return here; };
const room = (k: Rock, x: number, z: number): number => { const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz); return d > k.r * k.long * 1.8 ? -Infinity : reach(k, Math.atan2(dz, dx), 1) - d; };

/** How high the top is on which somebody stands there who is at the height `y`; -Infinity: on none. */
export function topUnder(x: number, z: number, y: number): number { let top = -Infinity; for (const is of heads(x, z)) for (const k of is.rocks) if (k.kind === "cliff" && k.top > top && y > k.top - BELOW && room(k, x, z) > 0) top = k.top; return top; }
/** Nobody walks off such a top. (Where another one of the same height goes on, one goes on.) */
export const rim: Solid = (at, y) => {
  let best: Rock | null = null, most = -Infinity; for (const is of heads(at.x, at.z)) for (const k of is.rocks) { if (k.kind !== "cliff" || Math.abs(y - k.top) > BELOW) continue; const r = room(k, at.x, at.z); if (r > most) { most = r; best = k; } }
  if (!best || most >= AWAY || most < -4) return; const dx = best.x - at.x, dz = best.z - at.z, d = Math.hypot(dx, dz) || 1, by = Math.min(d, AWAY - most); at.x += dx / d * by; at.z += dz / d * by;
};
/** Where one can step out of an aircraft that stands on a top: where one would have stepped out anyway, or somewhere else beside it. Null: there is no room. */
export function besideOnTop(at: { x: number; z: number }, x: number, z: number, y: number): { x: number; z: number } | null {
  const far = Math.hypot(at.x - x, at.z - z), from = Math.atan2(at.z - z, at.x - x), free = (px: number, pz: number): boolean => { const p = { x: px, z: pz }; if (topUnder(px, pz, y) === -Infinity) return false; rim(p, y); return Math.hypot(p.x - px, p.z - pz) < 0.05; };
  for (let k = 0; k < 16; k++) { const a = from + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8, px = x + Math.cos(a) * far, pz = z + Math.sin(a) * far; if (free(px, pz)) return { x: px, z: pz }; } return null;
}

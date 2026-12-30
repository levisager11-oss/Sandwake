// Under the quay of a lighthouse. Its arches are wide enough to shoot through with folded wings; but whoever comes to rest in there, in the dark behind them, never gets out again by flying. They are let out: a moment of darkness, and one is in the air before it.
import type { Flight } from "../flight/flight";
import type { Haven } from "../world/havens";
import { RING } from "../world/lighthouse";
import { nearestStone } from "../world/places";
import type { Near } from "../world/rocks";

/** Slower than this (m/s) for so long (s): then one is stuck. */
const SLOW = 9, LONG = 2.2, OUT = 78, OVER = 24;
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
export const under = (f: Pick<Flight, "x" | "y" | "z">, h: Haven): boolean => h.land === "coast" && Math.hypot(f.x - h.x, f.z - h.z) < RING + 1 && f.y < h.table.top - 3;
/** How long somebody has been stuck there. */
export const stuckFor = (was: number, f: Flight, h: Haven | null, dt: number): number => !!h && !f.crashed && under(f, h) && Math.hypot(f.vx, f.vz) < SLOW ? was + dt : 0;
export const isStuck = (since: number): boolean => since > LONG;
/** Where one is let out: over the water, or wherever there is most room, on the way away from it. */
export function letOut(h: Haven): { x: number; y: number; z: number; heading: number } {
  let best = 0, most = -Infinity; const y = h.table.top + OVER;
  for (let k = 0; k < 24; k++) { const a = k * Math.PI / 12; let room = 200; for (const d of [OUT, OUT + 50, OUT + 110, OUT + 190, OUT + 290]) room = Math.min(room, nearestStone(h.x + Math.sin(a) * d, y, h.z - Math.cos(a) * d, near, [h.table]).d); if (room > most) { most = room; best = a; } }
  return { x: h.x + Math.sin(best) * OUT, y, z: h.z - Math.cos(best) * OUT, heading: best };
}

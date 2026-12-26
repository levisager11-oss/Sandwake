// Where somebody comes to after a crash while friends are still flying: the nearest place where one can stand, and where an aircraft can come down and get away again.
import { height } from "../world/dunes";
import { crackAt, floorAt, landAt, RIFT } from "../world/lands";
import { nearestStone } from "../world/places";
import type { Near } from "../world/rocks";

/** At least so far from the wreck (m), so that nobody stands in it and it is in nobody's way who lands there; and at the most. */
export const CLEAR = 30, NEARBY = 300;
/** Best a little to the side of the way the storm goes (radians): whoever looks back at it then has the wreck beside it, not before it. */
const ASIDE = 0.75;
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, EIGHT = Array.from({ length: 8 }, (_, k) => [Math.sin(k * Math.PI / 4), -Math.cos(k * Math.PI / 4)] as const);

/** Something stands beside one, nearer than `room` (m). (By the gorges the ground itself is told as rock: that lies below.) */
const beside = (x: number, y: number, z: number, room: number): boolean => nearestStone(x, y, z, near).d < room && Math.hypot(near.nx, near.nz) > 0.6;
/** How badly a place suits, Infinity: not at all. `steep`: the most the ground may rise or fall (rise over run). */
function bad(x: number, z: number, steep: number): number {
  const y = height(x, z), { land } = landAt(x, z), floor = floorAt(x, z, y);
  if (floor === "sea" || floor === "water" && land !== "salt" || beside(x, y + 1.5, z, 14)) return Infinity;
  if (land === "black") { const c = crackAt(x, z); if (c.hot > 0.2 && c.far < RIFT + 9) return Infinity; }
  let most = 0; for (const [s, c] of EIGHT) most = Math.max(most, Math.abs(height(x + 10 * s, z + 10 * c) - y) / 10);
  if (most > steep) return Infinity;
  // One direction at least in which there is room to come down and to get away.
  let free = false;
  for (let k = 0; k < 4 && !free; k++) { const [s, c] = EIGHT[k]; free = [-60, -30, 30, 60].every((d) => { const px = x + s * d, pz = z + c * d, py = height(px, pz); return py - y < 4 + 0.16 * Math.abs(d) && y - py < 24 && !beside(px, py + 4, pz, 9); }); }
  return 120 * most + (free ? 0 : 90);
}
/** `storm`: where the storm is heading (radians): one never comes to nearer to it than where one fell. Null: there is nowhere, far out at sea. */
export function comesTo(x: number, z: number, storm: number): { x: number; z: number } | null {
  const s = Math.sin(storm), c = Math.cos(storm);
  for (const steep of [0.3, 0.44, 0.56]) {
    let best: { x: number; z: number } | null = null, least = Infinity;
    for (let r = CLEAR; r <= NEARBY && r < least; r += r < 60 ? 15 : 24) for (let k = 0, n = Math.max(12, Math.round(r / 6)); k < n; k++) {
      const a = k / n * 2 * Math.PI + r, dx = Math.sin(a) * r, dz = -Math.cos(a) * r; if (dx * s - dz * c < -1) continue;
      const q = r + 16 * Math.abs(Math.acos(Math.min(1, (dx * s - dz * c) / r)) - ASIDE) + bad(x + dx, z + dz, steep); if (q < least) { least = q; best = { x: x + dx, z: z + dz }; }
    }
    if (best) return best;
  }
  return null;
}

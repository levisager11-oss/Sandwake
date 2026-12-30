// Room for one's eyes. Walls and things keep a body out, and mostly far enough: but a rib leans inwards, a shelf hangs at the height of a face, the foot of a wall is no wall at that height. Wherever somebody's eyes would come nearer to anything than one can look (then one sees into it, and through it),
// a small round place is shut to them. Nobody has thought these places out: tools/clearance walks everywhere in every house and measures (tests/clearance.test.ts does it again). Only for the guest; those who live there know where their shelves are.
import type { House } from "./house";
import { TIGHT } from "./tight";

/** From how far off one sees in there (m): whatever is nearer is cut open. In the corners of a broad picture that is nearly twice as far. */
export const NEAR = 0.06;
/** How near (m) anything may come to somebody's eyes. */
export const CLEAR = 0.13;
const q = { x: 0, z: 0 };
/** Moves whoever stands there (`y`: the floor under them) out of all such places; true if they had to move. */
export function clears(house: House, at: { x: number; z: number }, y: number): boolean {
  let moved = false;
  for (let k = 0; k < house.parts.length; k++) {
    const list = TIGHT[house.parts[k].name]; if (!list) continue; house.into(k, at.x, at.z, q); let here = false;
    for (let i = 0; i < list.length; i += 4) { if (Math.abs(y * 100 - list[i + 3]) > 45) continue; const x = list[i] / 100, z = list[i + 1] / 100, r = list[i + 2] / 100, dx = q.x - x, dz = q.z - z; if (Math.abs(dx) >= r || Math.abs(dz) >= r) continue; const d = Math.hypot(dx, dz); if (d >= r) continue; if (d < 1e-6) q.x = x + r; else { q.x = x + dx / d * r; q.z = z + dz / d * r; } here = true; }
    if (here) { house.back(k, q.x, q.z, at); moved = true; }
  }
  return moved;
}

// After a crash: where the next aircraft begins. And what one that flies by itself takes for ground.
import { height } from "../world/dunes";
import { havensNear } from "../world/havens";
import { landAt, rimAt } from "../world/lands";
import { deepAt } from "../world/canyon";
import { nearestStone } from "../world/places";
import type { Near } from "../world/rocks";
import type { Flight } from "../flight/flight";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** How high above the ground it begins, and above the rim where that is one of a gorge (m). */
const UP = 70, OVER = 48;
/** The gorges of the canyon are closed for whoever asks here: they tell their rim. */
export function lidAt(x: number, z: number, y: number): number {
  const l = landAt(x, z);
  return l.land === "canyon" && l.share >= 0.98 ? Math.max(y, rimAt(x, z)) : y;
}
/** Back over the way it came: not inside a rock, with room to turn, and never down in a gorge. `up`: metres over the ground there. */
export function backFrom(x: number, z: number, heading: number): { x: number; z: number; up: number } {
  const s = Math.sin(heading), c = Math.cos(heading);
  for (let back = 160; ; back += 80) {
    const px = x - s * back, pz = z + c * back, ground = height(px, pz), up = Math.max(UP, lidAt(px, pz, ground) - ground + OVER);
    if (back >= 1200 || nearestStone(px, ground + up + 3, pz, near).d >= 90) return { x: px, z: pz, up };
  }
}
/** So far before a haven whoever cannot wait begins (m): about a minute. */
const SOON = 3000;
/**
 * For whoever has come down on a crazy way and wants to be on one again at once: before the nearest haven, on the side where its table is free, looking at it. Null: there is none within reach.
 * (Havens lie some ten kilometres apart: from where one has come down it would be minutes to the next one.)
 */
export function closeTo(x: number, z: number): { x: number; z: number; heading: number; up: number } | null {
  let to = null, least = Infinity; for (const h of havensNear(x, z, 30000)) { const d = Math.hypot(h.x - x, h.z - z); if (d < least) { least = d; to = h; } } if (!to) return null;
  let best = null, most = -Infinity;
  for (let k = 0; k < 9; k++) {
    // (A free side is worth more than one that lies right opposite its wall.)
    const a = to.wall + Math.PI + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 0.35, px = to.x + Math.sin(a) * SOON, pz = to.z - Math.cos(a) * SOON, ground = height(px, pz), up = Math.max(UP, lidAt(px, pz, ground) - ground + OVER);
    let room = 200; for (let d = 0; d < SOON - 400; d += 130) { const s = d / SOON, y = (ground + up) * (1 - s) + (to.table.top + 40) * s, qx = px + (to.x - px) * s, qz = pz + (to.z - pz) * s; room = Math.min(room, nearestStone(qx, y, qz, near).d, 40 + y - height(qx, qz)); }
    if (room - 12 * k > most) { most = room - 12 * k; best = { x: px, z: pz, heading: Math.atan2(to.x - px, -(to.z - pz)), up }; }
  }
  return best;
}
/** After so long (s) one that flies by itself in a gorge climbs out of it: it knows no more than what lies seven seconds ahead, and some day there is a bend that is too tight. */
const PATIENCE = 40;
/** Whether it is to keep out of the gorges: it does when it comes from above. */
export const keepsOut = (f: Flight): boolean => f.t > PATIENCE || deepAt(f.x, f.y, f.z) < 0.05;

// After a crash: where the next aircraft begins. And what one that flies by itself takes for ground.
import { height } from "../world/dunes";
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
/** After so long (s) one that flies by itself in a gorge climbs out of it: it knows no more than what lies seven seconds ahead, and some day there is a bend that is too tight. */
const PATIENCE = 40;
/** Whether it is to keep out of the gorges: it does when it comes from above. */
export const keepsOut = (f: Flight): boolean => f.t > PATIENCE || deepAt(f.x, f.y, f.z) < 0.05;

// The whale against an aircraft that flies into it: it is no rock. It throws one aside, hard, and that costs a little; nobody comes down from that alone. No picture in here.
import type { Flight } from "../flight/flight";
import { bodyOf } from "../flight/spec";
import type { Touch } from "../flight/solids";
import { backUnder, nearSkin, whale, type Touching } from "../world/whale-body";

/** Half as wide as the Heron's body (m); how hard one is thrown off at least (m/s), and what one blow costs at the most (a share of the hull). */
const BODY = 1.9, THROWN = 5, COSTS = 0.09;
const at: Touching = { d: 0, nx: 0, ny: 0, nz: 0, vx: 0, vy: 0, vz: 0, s: 0 };
/** After a step: out of its skin, and along with it. The harm is added to what rock has done. */
export function pushed(f: Flight, touch: Touch): void {
  if (!whale.there || f.crashed || f.onSand) return; const mid = 18; if (Math.abs(f.x - whale.at[mid]) > 110 || Math.abs(f.z - whale.at[mid + 2]) > 110) return;
  // (Over its back, where one may land, only the ground it is counts.)
  if (backUnder(f.x, f.z, f.y - f.spec.stand) > -Infinity) return;
  const { d } = nearSkin(whale, f.x, f.y, f.z, at), room = BODY * bodyOf(f.spec); if (d >= room || d < -30 || whale.lies && at.ny > 0.25) return;
  const into = -((f.vx - at.vx) * at.nx + (f.vy - at.vy) * at.ny + (f.vz - at.vz) * at.nz), out = Math.min(room - d, 3); f.x += at.nx * out; f.y += at.ny * out; f.z += at.nz * out; if (into <= 0) return;
  const by = into + THROWN; f.vx += at.nx * by; f.vy += at.ny * by; f.vz += at.nz * by; const side = at.nx * Math.cos(f.heading) + at.nz * Math.sin(f.heading); f.heading += Math.sign(side) * Math.min(0.25, 0.04 + into * 0.012); f.rollRate += Math.sign(side) * 1.2 / bodyOf(f.spec);
  if (f.t - f.sore < 0.8 && f.t >= f.sore) return; f.sore = f.t; touch.harm = Math.max(touch.harm, Math.min(COSTS, 0.02 + into * 0.003)); f.events.push({ type: "scrape", hard: Math.min(14, into) });
}

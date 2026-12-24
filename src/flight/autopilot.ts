// Flies by itself behind the title and until the player takes over: long bends low over the dunes,
// a few beats when it gets low, a glide when it can.
import type { Controls, World } from "../core/types";
import type { Near } from "../world/rocks";
import type { Flight } from "./flight";
import type { Nearest } from "./solids";

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** `nearest` tells of rock in the way; without it there is only sand. `toward`: a direction to keep to, in soft bends. */
export function autopilot(f: Flight, world: World, out: Controls, nearest?: Nearest, toward?: number): Controls {
  // Height over what lies ahead, not only below.
  let ground = -Infinity;
  for (const s of [0, 1, 2.2]) ground = Math.max(ground, world.ground(f.x + f.vx * s, f.z + f.vz * s));
  const above = f.y - ground;
  // The wings beat until it is high enough, then rest until it is low again.
  const beating = f.power > 0.3;
  out.beat = !f.seized && f.strain < 0.85 && (above < (beating ? 46 : 27) || f.speed < (beating ? 42 : 33)) ? 1 : 0;
  const sway = 0.34 * Math.sin(f.t * 0.13) + 0.16 * Math.sin(f.t * 0.31 + 1);
  out.x = toward === undefined ? sway : clamp(1.3 * Math.atan2(Math.sin(toward + 0.6 * sway - f.heading), Math.cos(toward + 0.6 * sway - f.heading)), -0.6, 0.6);
  out.y = clamp((34 - above) * 0.016 - f.vy * 0.035, -0.3, 0.45);
  out.fold = 0;
  if (nearest) for (const look of [1.5, 3, 5, 7.5]) {
    if (nearest(f.x + f.vx * look, f.y, f.z + f.vz * look, near).d > 45) continue;
    // Round the side on which there is more room, and early. Once it leans to one side it stays with it.
    let room = 110 * f.roll;
    for (const turn of [-1.1, -0.55, 0.55, 1.1]) {
      const a = f.heading + turn, far = Math.max(120, f.speed * look * 0.9);
      room += Math.sign(turn) * nearest(f.x + Math.sin(a) * far, f.y, f.z - Math.cos(a) * far, near).d;
    }
    out.x = (room >= 0 ? 1 : -1) * (look < 4 ? 1 : 0.75);
    break;
  }
  return out;
}

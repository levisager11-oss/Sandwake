// Flies by itself behind the title and until the player takes over: long bends low over the dunes,
// a few beats when it gets low, a glide when it can.
import type { Controls, World } from "../core/types";
import type { Flight } from "./flight";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function autopilot(f: Flight, world: World, out: Controls): Controls {
  // Height over what lies ahead, not only below.
  let ground = -Infinity;
  for (const s of [0, 1, 2.2]) ground = Math.max(ground, world.ground(f.x + f.vx * s, f.z + f.vz * s));
  const above = f.y - ground;
  // The wings beat until it is high enough, then rest until it is low again.
  const beating = f.power > 0.3;
  out.beat = !f.seized && f.strain < 0.85 && (above < (beating ? 46 : 27) || f.speed < (beating ? 42 : 33)) ? 1 : 0;
  out.x = 0.34 * Math.sin(f.t * 0.13) + 0.16 * Math.sin(f.t * 0.31 + 1);
  out.y = clamp((34 - above) * 0.016 - f.vy * 0.035, -0.3, 0.45);
  out.fold = 0;
  return out;
}

// Rock and steel against an aircraft: a glancing touch costs, a straight hit is the end.
import type { Flight } from "./flight";
import type { Near } from "../world/rocks";
import { bodyOf } from "./spec";

export type Nearest = (x: number, y: number, z: number, out: Near) => Near;
const at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Half as wide as the Heron's body, and where along the wing it is felt for rock (share of the half span). */
const BODY = 1.9, WING = 0.86;

/** Harm of the last step, 0 to 1, how far away the nearest rock is, and on which side (-1 left, 1 right). */
export interface Touch { harm: number; near: number; side: number }

/** One touch counts once: scraping along a wall for a second is not twenty blows. */
function hurt(f: Flight, harm: number): number {
  if (f.t - f.sore < 0.6 && f.t >= f.sore) return 0;
  f.sore = f.t;
  return harm;
}

export function touchRock(f: Flight, nearest: Nearest, out: Touch): Touch {
  const { sturdy } = f.spec, body = BODY * bodyOf(f.spec);
  out.harm = 0;
  out.near = nearest(f.x, f.y, f.z, at).d;
  out.side = -(at.nx * Math.cos(f.heading) + at.nz * Math.sin(f.heading));
  if (f.crashed || out.near > f.spec.span) return out;
  if (at.d < body) {
    const into = -(f.vx * at.nx + f.vy * at.ny + f.vz * at.nz), push = body - at.d;
    f.x += at.nx * push; f.y += at.ny * push; f.z += at.nz * push;
    if (into > 13 * sturdy) {
      f.crashed = true; f.vx = f.vy = f.vz = 0;
      f.events.push({ type: "crash", hard: into });
      return out;
    }
    if (into > 0) {
      // Along the wall it goes on, slower and turned away from it.
      f.vx += at.nx * (into * 1.3 + 2); f.vy += at.ny * (into * 1.3 + 2); f.vz += at.nz * (into * 1.3 + 2);
      f.vx *= 0.9; f.vy *= 0.9; f.vz *= 0.9;
      const side = at.nx * Math.cos(f.heading) + at.nz * Math.sin(f.heading);
      f.heading += Math.sign(side) * Math.min(0.35, 0.05 + into * 0.022);
      out.harm = hurt(f, 0.06 + into * 0.028);
      f.events.push({ type: "scrape", hard: into });
    }
    return out;
  }
  // The wings: the one that touches is knocked back and the aircraft swings round it.
  const reach = f.spec.span * 0.5 * WING * (1 - 0.8 * f.fold), cr = Math.cos(f.roll), rx = Math.cos(f.heading) * cr, rz = Math.sin(f.heading) * cr, ry = -Math.sin(f.roll);
  for (const side of [-1, 1]) {
    nearest(f.x + rx * reach * side, f.y + ry * reach * side, f.z + rz * reach * side, at);
    if (at.d >= 0) continue;
    const v = f.speed;
    f.x -= rx * at.d * -side; f.z -= rz * at.d * -side;
    // (A light one is thrown about by it, a heavy one hardly.)
    const thrown = 1 / bodyOf(f.spec);
    f.roll += -side * 0.35 * thrown; f.rollRate = -side * 2.2 * thrown; f.headingRate += side * 0.5 * thrown;
    f.vx = f.vx * 0.93 + at.nx * 4; f.vy = f.vy * 0.93 + at.ny * 4; f.vz = f.vz * 0.93 + at.nz * 4;
    out.harm = hurt(f, 0.05 + v * 0.0016);
    f.events.push({ type: "scrape", hard: 3 + v * 0.05 });
    break;
  }
  return out;
}

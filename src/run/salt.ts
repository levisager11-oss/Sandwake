// What the salt does to a flight. Low over the water the air under the wings carries farther, and flying there counts more.
// Whoever sets down where the crust is thin breaks in with both feet and has to dig them out. No picture in here.
import type { Flight } from "../flight/flight";
import { crustAt, landAt, SALT } from "../world/lands";

/** Seconds to dig out one foot. */
export const FREES = 3.4;
export interface Bog {
  /** Left and right: which of them still sticks. */
  feet: [boolean, boolean];
  x: number; z: number;
  /** How far it has sunk in, 0 to 1. */
  sunk: number;
  /** Seconds somebody has tried to get off all the same. */
  tugs: number;
}
export interface Salt {
  /** How much there is of a mirror right below, 0 to 1. There nobody can tell how high one is. */
  glass: number;
  bog: Bog | null;
  /** It stands on the broken place where it has been dug out: there it does not break again before it has been in the air. */
  bedded: boolean;
}
export const newSalt = (): Salt => ({ glass: 0, bog: null, bedded: false });

/** Farther up than this one does not feel the water (m). */
const FELT = 90;
/** Before the flight's own step. */
export function overSalt(s: Salt, f: Flight, ground: number, dt: number): void {
  const water = f.above < FELT && ground < SALT + 0.05 && landAt(f.x, f.z).land === "salt" ? crustAt(f.x, f.z).water : 0;
  s.glass += ((water > 0.5 ? 1 : 0) - s.glass) * (1 - Math.exp(-5 * dt));
  if (s.glass < 1e-3) s.glass = 0;
  f.cushion = 1 + 1.5 * s.glass;
}
/** After it. True if the crust has given way in this very step. */
export function crackle(s: Salt, f: Flight, ground: number, tried: boolean, dt: number): boolean {
  if (s.bog) {
    // Nothing moves it any more.
    s.bog.sunk += (1 - s.bog.sunk) * (1 - Math.exp(-6 * dt)); if (tried) s.bog.tugs += dt;
    f.vx = f.vy = f.vz = 0; f.x = s.bog.x; f.z = s.bog.z; f.y = ground + f.spec.stand; f.onSand = true;
    return false;
  }
  if (!f.onSand) { if (f.above > 2.5) s.bedded = false; return false; }
  if (s.bedded || f.crashed || ground > SALT + 0.05 || landAt(f.x, f.z).land !== "salt" || crustAt(f.x, f.z).thin <= 0.5) return false;
  s.bog = { feet: [true, true], x: f.x, z: f.z, sunk: 0, tugs: 0 };
  f.vx = f.vy = f.vz = 0;
  return true;
}
/** One foot has been dug out. */
export function dig(s: Salt, k: number): void {
  if (!s.bog) return;
  s.bog.feet[k] = false;
  if (!s.bog.feet[0] && !s.bog.feet[1]) { s.bog = null; s.bedded = true; }
}

// Thrown out of the whale: where one flies on from. No picture in it.
import { createFlight, type Flight } from "../flight/flight";

/** So high over the sand it throws one (m), so fast (m/s), and how steeply (radians). */
export const HIGH = 120, FAST = 30, STEEP = 0.72;
/** Changes the flight: straight up from where one was swallowed, the way one was flying, with rested wings. `ground`: how high the sand lies there. */
export function throwOut(f: Flight, ground: number): void {
  const { x, y, z, vx, vy, vz, heading, pitch, speed } = createFlight(f.spec, { x: f.x, y: ground + f.spec.stand + HIGH, z: f.z, heading: f.heading, speed: FAST, pitch: STEEP });
  Object.assign(f, { x, y, z, vx, vy, vz, heading, pitch, speed, roll: 0, rollRate: 0, headingRate: 0, pitchRate: 0, power: 0, fold: 0, settle: 0, settling: 0, stalled: 0, dropped: 0, strain: 0, seized: false, above: HIGH, onSand: false, rest: 0, departs: false });
}
/** The fountain of sand one is thrown out in: so long new sand comes up with one (s), as high as one is at first; then it falls back into itself. */
export const SPOUTS = 1.4;
type Gush = (x: number, y: number, z: number, vx: number, vy: number, vz: number, size: number, lasts: number) => void;
/** A picture of it, `since` seconds after it has begun over (x, z): at first all of it stands there at once, narrow below and wide above; and what comes along with whoever is on top of it shoots up around them, less and less. `gush`: one cloud of it (dust.ts). Returns the seconds after this picture. */
export function spout(gush: Gush, x: number, ground: number, z: number, f: { x: number; y: number; z: number; vx: number; vy: number; vz: number }, since: number, dt: number, dice: () => number = Math.random): number {
  if (since >= SPOUTS) return since; const round = (r: number): [number, number] => { const a = dice() * 6.2832, d = r * Math.sqrt(dice()); return [Math.cos(a) * d, Math.sin(a) * d]; };
  if (since === 0) for (let i = 0; i < 90; i++) { const k = dice() ** 0.7, [a, b] = round(3 + 9 * k * k); gush(x + a, ground + HIGH * k, z + b, a * 0.6, 32 * (1 - k) + 7 * dice(), b * 0.6, 3.5 + 3.5 * k, 2 + 1.8 * dice()); }
  const many = (since === 0 ? 60 : 0) + Math.floor(150 * (1 - since / SPOUTS) * dt + dice()); for (let i = 0; i < many; i++) { const [a, b] = round(8.5), up = 4 + 10 * dice(); gush(f.x + a, f.y - 9 * dice() + 1.5, f.z + b, f.vx * 0.8 + a * 0.7, f.vy + up, f.vz * 0.8 + b * 0.7, 1.6 + 2.6 * dice(), 1 + 1.1 * dice()); }
  return since + dt;
}

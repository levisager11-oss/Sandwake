// Thrown out of the whale: where one flies on from. No picture in it.
import { createFlight, type Flight } from "../flight/flight";

/** So high over the sand it throws one (m), so fast (m/s), and how steeply (radians). */
export const HIGH = 120, FAST = 30, STEEP = 0.72;
/** Changes the flight: straight up from where one was swallowed, the way one was flying, with rested wings. `ground`: how high the sand lies there. */
export function throwOut(f: Flight, ground: number): void {
  const { x, y, z, vx, vy, vz, heading, pitch, speed } = createFlight(f.spec, { x: f.x, y: ground + f.spec.stand + HIGH, z: f.z, heading: f.heading, speed: FAST, pitch: STEEP });
  Object.assign(f, { x, y, z, vx, vy, vz, heading, pitch, speed, roll: 0, rollRate: 0, headingRate: 0, pitchRate: 0, power: 0, fold: 0, settle: 0, settling: 0, stalled: 0, dropped: 0, strain: 0, seized: false, above: HIGH, onSand: false, rest: 0, departs: false });
}

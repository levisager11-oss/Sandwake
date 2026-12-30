// A good pilot's hands: they fly any aircraft towards a direction, along a path that climbs or falls so steeply. For
// everybody the game flies itself and who knows where to go: raiders, and the old courier of the flying school.
import type { Controls } from "../core/types";
import type { Flight } from "./flight";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** From one direction to another, the short way round. */
export const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** `low`: metres above the lowest it may be. `to`: direction. `slope`: how steeply the path climbs or falls (radians). `dodge`: leans that way whatever else it wanted. */
export function guide(e: Flight, c: Controls, low: number, to: number, slope: number, speed: number, dodge = 0): void {
  const v = Math.max(12, Math.hypot(e.vx, e.vy, e.vz)), path = Math.asin(clamp(e.vy / v, -1, 1));
  c.x = dodge ? dodge : clamp(turnTo(e.heading, to) * 1.9 - e.headingRate * 0.7, -1, 1);
  const rise = clamp(low < 0 ? Math.max(slope, 0.35) : slope, low < 15 ? -0.08 : low < 60 ? -0.35 : -1.05, 1.05);
  // Fast, the nose wants up by itself, slow it wants down, and beating lifts it: a pilot knows that.
  const { calmNose, calmFrom, calmTo, maxUp, maxDown } = e.spec, trim = (calmNose - clamp((calmFrom - v) * 0.012, 0, 0.3) + clamp((v - calmTo) * 0.0135, 0, 0.45)) * (1 - 0.6 * e.power) + 0.24 * e.power, nose = rise - trim + (rise - path) * 0.9;
  c.y = clamp(nose / (nose > 0 ? maxUp : maxDown), -1, 1);
  // It stoops with folded wings when there is height for it, and beats when it is slow or has to climb.
  c.fold = rise < -0.4 && low > 90 && v < speed + 26 ? 1 : 0;
  c.beat = !c.fold && !e.seized && e.strain < 0.9 && (v < speed || rise > 0.12 && v < speed + 8) ? 1 : 0;
  // One that can stand still in the air is not meant to here, however steeply it climbs; and if it does, it sets off.
  if (e.spec.hangs) { c.pulls = 0; if (e.hang > 0.1) c.y = -1; }
}

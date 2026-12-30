// The hand that flies where one points: it takes only the stick. Beating and folding stay with the pilot.
import type { Aimed, Controls } from "../core/types";
import type { Flight } from "./flight";
import { turnTo } from "./guide";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function steer(f: Flight, aim: Aimed, c: Controls): void {
  const v = Math.max(12, Math.hypot(f.vx, f.vy, f.vz)), path = Math.asin(clamp(f.vy / v, -1, 1)), off = turnTo(f.heading, aim.yaw);
  c.x = clamp(off * 3.2 - f.headingRate * 1.1, -1, 1); // (tried out on all five: quicker than the raiders' hand, and it still does not swing)
  // Fast, the nose wants up by itself, slow it wants down, and beating lifts it: a pilot knows that (see guide.ts).
  const { calmNose, calmFrom, calmTo, maxUp, maxDown } = f.spec, trim = (calmNose - clamp((calmFrom - v) * 0.012, 0, 0.3) + clamp((v - calmTo) * 0.0135, 0, 0.45)) * (1 - 0.6 * f.power) + 0.24 * f.power;
  const nose = aim.pitch - trim + (aim.pitch - path) * 0.9; c.y = clamp(nose / (nose > 0 ? maxUp : maxDown), -1, 1);
  // Whoever points well above where they are going holds the nose up; that is how one says that one wants to set down. The stick says nothing about it: it is this hand's.
  c.pulls = smooth(0.12, 0.42, aim.pitch - Math.max(path, -0.22));
}

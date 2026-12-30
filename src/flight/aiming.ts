// The hand that flies where one points: it takes only the stick. Beating and folding stay with the pilot.
import type { Aimed, Controls } from "../core/types";
import type { Flight } from "./flight";
import { turnTo } from "./guide";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How far every one of them is held into the wind (radians). */
const drifts = new WeakMap<Flight, { t: number; by: number }>();

export function steer(f: Flight, aim: Aimed, c: Controls): void {
  const v = Math.max(12, Math.hypot(f.vx, f.vy, f.vz)), path = Math.asin(clamp(f.vy / v, -1, 1)), flat = Math.hypot(f.vx, f.vz);
  // In a wind from the side one does not fly where the nose points: it has to be held into the wind as much as one drifts. (In a bend the way always lags behind the nose; that is no drift.
  // So it is found out slowly, and only while one flies nearly straight on.)
  let d = drifts.get(f); if (!d) drifts.set(f, d = { t: f.t, by: 0 }); const dt = clamp(f.t - d.t, 0, 0.1); d.t = f.t; if (f.onSand) d.by = 0; else if (flat > 8) d.by += (clamp(turnTo(Math.atan2(f.vx, -f.vz), f.heading), -0.5, 0.5) - d.by) * (1 - Math.exp(-0.9 * dt)) * (1 - smooth(0.03, 0.16, Math.abs(f.headingRate)));
  const off = turnTo(f.heading, aim.yaw) + d.by;
  c.x = clamp(off * 3.2 - f.headingRate * 1.1, -1, 1); // (tried out on all five: quicker than the raiders' hand, and it still does not swing)
  // Fast, the nose wants up by itself, slow it wants down, and beating lifts it: a pilot knows that (see guide.ts).
  const { calmNose, calmFrom, calmTo, maxUp, maxDown } = f.spec, trim = (calmNose - clamp((calmFrom - v) * 0.012, 0, 0.3) + clamp((v - calmTo) * 0.0135, 0, 0.45)) * (1 - 0.6 * f.power) + 0.24 * f.power;
  // It holds nobody so steeply that the wings let go: the slower, the flatter. (Close to the ground it is left to the pilot, that is how one sets down.)
  const { stall } = f.spec, held = f.above < 30 ? aim.pitch : Math.min(aim.pitch, -0.12 + 1.4 * smooth(stall * 1.12, stall * 2.1, v));
  const nose = held - trim + (held - path) * 0.9; c.y = clamp(nose / (nose > 0 ? maxUp : maxDown), -1, 1);
  // Whoever points well above where they are going holds the nose up; that is how one says that one wants to set down. The stick says nothing about it: it is this hand's.
  c.pulls = smooth(0.12, 0.42, aim.pitch - Math.max(path, -0.22));
  if (f.spec.hangs) hangs(f, aim, c);
}

/** So far away is what it does not hover to any more, but fly (m). */
const NEAR = 40;
/** One that can stand still in the air. Beating, it rears up when one points well up into the sky, and then hangs there; it turns to where one points without leaning; it goes over to what lies close by on the ground and hangs above it, and flies off to what is far away. */
function hangs(f: Flight, aim: Aimed, c: Controls): void {
  const { hangs: h } = f.spec;
  if (c.beat > 0.15) c.pulls = smooth(0.4, 0.62, aim.pitch);
  c.spins = 0; if (f.hang < 0.4) return;
  // (From the ground up to the place one points at.)
  const away = aim.pitch < -0.02 ? (f.above + f.spec.stand) / Math.tan(Math.min(1.5, -aim.pitch)) : Infinity;
  c.x = 0; c.spins = clamp(turnTo(f.heading, aim.yaw) * 1.9, -1, 1);
  c.y = aim.pitch > 0.15 ? clamp((aim.pitch - 0.38) / 0.4, 0, 1) : away < NEAR ? -0.6 * clamp((away - 3) * 0.45 / h!.ahead, 0, 1) : c.beat > 0.15 ? -1 : 0;
}

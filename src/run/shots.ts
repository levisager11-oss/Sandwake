// Darts in the air: slow enough to be seen, and they follow only a little.
import type { Flight } from "../flight/flight";
import { bodyOf, sizeOf } from "../flight/spec";
import { height } from "../world/dunes";
import type { Near } from "../world/rocks";
import { fall, tell, type Hunter } from "./hunt";
import type { Dart, Raid } from "./raiders";
import type { Run } from "./run";
import { spoil } from "./score";

/** A dart that knows whether it has gone by already. */
interface Shot extends Dart { past: boolean }
/** Of a raider's dart: its speed (m/s), how hard it can bend its way (m/s²) and how long it burns (s). It bends less than
 * an aircraft can turn: whoever breaks away at the flare and holds the turn gets out of its way, whoever flies on
 * as if nothing were does not. The Shrike's are better made. */
export const THEIRS = { speed: 120, bend: 13, burns: 5 }, OURS = { speed: 140, bend: 45, burns: 6.5 };
/** What a hit takes of a whole hull. */
export const HIT = 0.2;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** From the nose of one towards where the other will be. `wild` (radians): how badly it is aimed, to the side and up. */
export function fire(raid: Raid, from: Flight, to: Flight, mine: boolean, at: Hunter | null, wild = 0, wildUp = 0): Dart {
  const { speed } = mine ? OURS : THEIRS, nose = 0.35 * from.spec.span, c = Math.cos(from.pitch), x = from.x + Math.sin(from.heading) * c * nose, y = from.y + Math.sin(from.pitch) * nose - 0.6, z = from.z - Math.cos(from.heading) * c * nose;
  const time = Math.hypot(to.x - x, to.y - y, to.z - z) / speed, dx = to.x + to.vx * time - x, dy = to.y + to.vy * time - y, dz = to.z + to.vz * time - z, flat = Math.hypot(dx, dz);
  const a = Math.atan2(dx, -dz) + wild, up = Math.atan2(dy, flat) + wildUp, q = Math.cos(up) * speed;
  const d: Shot = { x, y, z, vx: Math.sin(a) * q, vy: Math.sin(up) * speed, vz: -Math.cos(a) * q, age: 0, mine, at, spent: false, past: false };
  raid.darts.push(d);
  return d;
}

/** Bends its way towards a target, no harder than it can, and gives back how near it comes in this step (m). */
function fly(d: Dart, to: Flight, dt: number): number {
  const { speed } = d.mine ? OURS : THEIRS, rx = to.x - d.x, ry = to.y - d.y, rz = to.z - d.z, far = Math.hypot(rx, ry, rz) || 1;
  // (Great wings stir up so much air that it holds its way worse behind them: without that the Lammer could never dodge.)
  const bend = d.mine ? OURS.bend : THEIRS.bend / Math.max(1, sizeOf(to.spec)) ** 1.6;
  // In the first moment it only burns, and what it has flown past it does not come back for.
  const ahead = (rx * d.vx + ry * d.vy + rz * d.vz) / (far * speed);
  if (d.age > 0.2 && ahead > 0.3) {
    const time = far / speed, x = (rx + to.vx * time) / far, y = (ry + to.vy * time) / far, z = (rz + to.vz * time) / far, l = Math.hypot(x, y, z) || 1;
    let bx = x / l * speed - d.vx, by = y / l * speed - d.vy, bz = z / l * speed - d.vz;
    const b = Math.hypot(bx, by, bz), k = Math.min(1, bend * dt / Math.max(1e-6, b));
    d.vx += bx * k; d.vy += by * k; d.vz += bz * k;
    const v = speed / Math.hypot(d.vx, d.vy, d.vz); d.vx *= v; d.vy *= v; d.vz *= v;
  }
  // Closest within the step, seen from the target.
  const ux = (d.vx - to.vx) * dt, uy = (d.vy - to.vy) * dt, uz = (d.vz - to.vz) * dt, l2 = ux * ux + uy * uy + uz * uz || 1, t = clamp((rx * ux + ry * uy + rz * uz) / l2, 0, 1);
  d.x += d.vx * dt; d.y += d.vy * dt; d.z += d.vz * dt; d.age += dt;
  return Math.hypot(rx - ux * t, ry - uy * t, rz - uz * t);
}

/** All darts, one step on. */
export function dartsStep(raid: Raid, run: Run, f: Flight, dt: number): void {
  const { darts } = raid;
  for (let i = darts.length - 1; i >= 0; i--) {
    const d = darts[i] as Shot;
    if (d.told) continue;
    // (Seen once more as spent, then it is gone.)
    if (d.spent) { darts.splice(i, 1); continue; }
    const goal = d.mine ? d.at!.f : f, before = Math.hypot(goal.x - d.x, goal.y - d.y, goal.z - d.z), close = fly(d, goal, dt), size = sizeOf(goal.spec), after = Math.hypot(goal.x - d.x, goal.y - d.y, goal.z - d.z);
    const open = d.mine ? !d.at!.done && d.at!.mood !== "falls" && !d.at!.struck : !run.end && !f.crashed;
    if (open && close < 2.6 + 1.9 * size) {
      d.spent = d.hit = true;
      if (d.mine) { tell(raid, "strikes", d); if (d.at!.told) d.at!.struck = true; else fall(raid, d.at as Hunter); } else hit(raid, run, f, d);
    } else if (d.age > (d.mine ? OURS : THEIRS).burns) { d.spent = true; tell(raid, "ends", d, 0.15); }
    else if (d.y < height(d.x, d.z) || (i + Math.floor(d.age * 120)) % 6 === 0 && inRock(raid, d)) { d.spent = true; tell(raid, "ends", d, 0.8); }
    // Its hiss, just when it goes by.
    else if (!d.mine && open && !d.past && after > before && after < 60) { d.past = true; tell(raid, "passes", d, clamp(1.1 - close / 45, 0.1, 1)); }
  }
}
/** (Any raider's eyes know the rocks round here.) */
const inRock = (raid: Raid, d: Dart): boolean => { const h = (raid.pack ? d.at ?? raid.raiders.find((r) => !r.told) : raid.raiders[0]) as Hunter | undefined; return !!h && h.eyes.nearest(d.x, d.y, d.z, near).d < 0; };

/** It has caught the courier: a fifth of the hull, a blow to the cargo, and everything turns over for a moment. */
function hit(raid: Raid, run: Run, f: Flight, d: Dart): void {
  const tough = run.rules.tough * f.spec.sturdy, thrown = 1 / bodyOf(f.spec), side = Math.sin(Math.atan2(d.vx, -d.vz) - f.heading) >= 0 ? 1 : -1, whole = run.hull > 0.3;
  run.hull = Math.max(whole ? 0.06 : 0, run.hull - HIT / tough); run.harm += HIT; run.shot = run.hull <= 0;
  spoil(run.score);
  f.rollRate += side * 3.4 * thrown; f.headingRate += side * 0.5 * thrown; f.pitchRate += 0.8 * thrown;
  f.vx = f.vx * 0.92 + d.vx * 0.05; f.vz = f.vz * 0.92 + d.vz * 0.05; f.vy += 3.2 * thrown;
  f.strain = Math.min(1, f.strain + 0.12);
  tell(raid, "hits", d);
}

// One long ride in the Heron through everything its flight is made of: beating, folding, turning, a stall,
// sand, rock and the helping hand. Over ground of its own, so that changes to the dunes do not disturb it.
import type { Controls, World } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { help, type Place } from "../src/flight/landing";
import { touchRock, type Nearest, type Touch } from "../src/flight/solids";
import { HERON, type Spec } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import { count, newScore } from "../src/run/score";

const DT = 1 / 120;
const dunes: World = { ground: (x, z) => 20 * Math.sin(x / 190) * Math.cos(z / 230), wind: (x, _y, z, t, o) => { o.x = 2; o.y = 3 * Math.sin((x + z) / 300 + t * 0.1); o.z = 1; return o; } };
/** Round pillars in rows. */
const pillars: Nearest = (x, _y, z, out) => {
  const px = Math.round(x / 260) * 260, pz = Math.round((z + 130) / 260) * 260 - 130, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 1;
  out.d = d - 30; out.nx = dx / d; out.ny = 0; out.nz = dz / d; out.rock = null;
  return out;
};
const row = (f: Flight): number[] => [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.heading, f.pitch, f.roll, f.speed, f.load, f.strain, f.phase, f.stalled, f.settle];

export function ride(spec: Spec = HERON): number[][] {
  const out: number[][] = [], hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  const set = (x: number, y: number, beat: number, fold: number): Controls => { hands.x = x; hands.y = y; hands.beat = beat; hands.fold = fold; return hands; };
  // Everything the hands can do, high up and down to the sand.
  const a = createFlight(spec, { x: 0, y: 260, z: 0, heading: 0, speed: 40 }), pose = newPose();
  for (let i = 0; i < 80 * 120; i++) {
    const t = i / 120, c = t % 25;
    step(a, set(Math.sin(t * 0.8) * (c > 12 ? 1 : 0.4), c < 6 ? 0.45 : c > 17 && c < 21 ? 1 : 0, c < 9 ? 1 : 0, c > 14 && c < 17 ? 1 : 0), dunes, DT);
    if (i % 2) poseWings(a, hands, pose, 2 * DT);
    if (i % 400 === 399) out.push([...row(a), pose.left.flap, pose.right.fold, pose.tailSpread, pose.legs, pose.shiver]);
  }
  // Down to the sand, along it, and off again.
  const b = createFlight(spec, { x: 60, y: 40, z: 0, heading: 1, speed: 34 });
  for (let i = 0; i < 24 * 120; i++) { const t = i / 120; step(b, set(0.1, t < 14 ? -0.2 : 0.4, t > 14 ? 1 : 0, 0), dunes, DT); if (i % 240 === 239) out.push([...row(b), b.rest, b.onSand ? 1 : 0, b.crashed ? 1 : 0]); }
  // In to a table, by itself but for the helping hand; from high, from low, and from aside.
  for (const [x, y, z, heading] of [[0, 74, 420, 0], [30, 50, 380, -0.1], [-120, 95, 300, 0.5]]) {
    const f = createFlight(spec, { x, y, z, heading, speed: 38 }), place: Place = { x: 0, z: 0, top: 44, r: 34 };
    const world: World = { ground: (gx, gz) => Math.hypot(gx, gz) < 34 ? 44 : dunes.ground(gx, gz), wind: dunes.wind };
    for (let i = 0; i < 26 * 120; i++) {
      const far = Math.hypot(f.x, f.z), over = f.y - 44, off = Math.atan2(-f.x, f.z) - f.heading;
      set(Math.max(-1, Math.min(1, 1.4 * Math.atan2(Math.sin(off), Math.cos(off)))), over < far * 0.11 ? 0.25 : -0.12, over < far * 0.1 && !f.onSand ? 1 : 0, 0);
      const k = help(f, place, hands, DT);
      step(f, hands, world, DT);
      if (i % 240 === 239) out.push([...row(f), k, f.rest, f.onSand ? 1 : 0]);
    }
  }
  // Between pillars, by itself, and once against them.
  const p = createFlight(spec, { x: 0, y: 60, z: 0, heading: 0.4, speed: 40 }), touch: Touch = { harm: 0, near: 999, side: 0 }, score = newScore();
  let harm = 0;
  for (let i = 0; i < 90 * 120; i++) {
    autopilot(p, dunes, hands, pillars, 0.7);
    if (i > 50 * 120) set(0.25 * Math.sin(i / 300), 0.05, i % 700 < 300 ? 1 : 0, 0);
    step(p, hands, dunes, DT); touchRock(p, pillars, touch); harm += touch.harm;
    count(score, p, touch.near, 200 + 100 * Math.sin(i / 900), 0.3, DT);
    p.events.length = 0;
    if (p.crashed) { p.crashed = false; p.vx = 30; p.vz = 10; p.y += 30; p.x += 120; }
    if (i % 480 === 479) out.push([...row(p), harm, score.points, score.times]);
  }
  return out;
}

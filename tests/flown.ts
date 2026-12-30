// Whole flights with many different hands: what an aircraft did before something was changed about how all of them fly. Over ground of
// their own, as in heronride.ts, so that changes to the desert do not disturb them.
import type { Aimed, Controls, World } from "../src/core/types";
import { steer } from "../src/flight/aiming";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, step, type Flight } from "../src/flight/flight";
import { guide } from "../src/flight/guide";
import { alight, help, type Place } from "../src/flight/landing";
import { touchRock, type Nearest, type Touch } from "../src/flight/solids";
import type { Spec } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";

const DT = 1 / 120, TABLE: Place = { x: 0, z: 0, top: 44, r: 34 };
const dunes = (x: number, z: number): number => 20 * Math.sin(x / 190) * Math.cos(z / 230) + 1.6 * Math.sin(x / 23 + z / 31);
const world: World = { ground: (x, z) => Math.hypot(x, z) < TABLE.r ? TABLE.top : dunes(x, z), wind: (x, _y, z, t, o) => { o.x = 5 * Math.sin(t * 0.23); o.y = 3 * Math.sin((x + z) / 300 + t * 0.1); o.z = 3; return o; } };
/** Round pillars in rows. */
const pillars: Nearest = (x, _y, z, out) => {
  const px = Math.round((x + 130) / 260) * 260 - 130, pz = Math.round((z + 130) / 260) * 260 - 130, dx = x - px, dz = z - pz, d = Math.hypot(dx, dz) || 1;
  out.d = d - 26; out.nx = dx / d; out.ny = 0; out.nz = dz / d; out.rock = null; return out;
};
const dice = (seed: number) => (): number => (seed = (seed * 16807) % 2147483647) / 2147483647;

/** What moves the stick, and whatever helps with it; `n` counts the steps. */
type Hand = (f: Flight, c: Controls, n: number, roll: () => number) => void;
const set = (c: Controls, x: number, y: number, beat: number, fold = 0): void => { c.x = x; c.y = y; c.beat = beat; c.fold = fold; };
const aim: Aimed = { yaw: 0, pitch: 0 };
const homeward = (f: Flight): number => Math.atan2(TABLE.x - f.x, f.z - TABLE.z);

export const HANDS: Record<string, Hand> = {
  /** Anything at all. */
  wild(_f, c, n, roll) { if (n % 50 === 0) set(c, roll() * 2 - 1, roll() * 2 - 1, roll() > 0.5 ? 1 : 0, roll() > 0.8 ? 1 : 0); },
  /** Slow, beating nearly all the time, the nose up: where one of them hangs in the air and the others do what they always did. */
  slow(f, c, n, roll) { if (n % 180 === 0) set(c, roll() > 0.4 ? roll() * 2 - 1 : 0, 0.55 + 0.45 * roll(), 0); c.beat = f.strain < 0.8 && n % 700 < 620 ? 1 : 0; },
  /** The mouse, now here and now there, and down on the sand when it points up and the wings rest. */
  aimed(f, c, n, roll) { if (n % 300 === 0) { aim.yaw = roll() * 6 - 3; aim.pitch = f.above > 50 ? -0.5 * roll() : 0.4; } set(c, 0, 0, n % 2400 > 2100 ? 1 : 0); steer(f, aim, c); alight(f, c, world, DT); },
  /** Down on open sand, off again, and down once more. */
  hops(f, c, n) { const k = n % 2400; set(c, 0.2 * Math.sin(n / 400), k > 2200 ? 0.3 : f.above > 24 ? -0.3 : 0.7, k > 2200 ? 1 : 0); alight(f, c, world, DT); },
  /** To the table, down on it, and away from it again. */
  table(f, c, n) { const k = n % 3600, off = homeward(f) - f.heading, far = Math.hypot(f.x, f.z), over = f.y - TABLE.top; set(c, k > 3000 ? 0.1 : Math.max(-1, Math.min(1, 1.4 * Math.atan2(Math.sin(off), Math.cos(off)))), k > 3000 ? 0.4 : over < far * 0.11 ? 0.25 : -0.12, k > 3000 || over < far * 0.1 && !f.onSand ? 1 : 0); help(f, TABLE, c, DT); },
  /** The good pilot's hands, up, down and round. */
  guided(f, c, n) { guide(f, c, f.above - 8, Math.sin(n / 900) * 2.5, 0.3 * Math.sin(n / 700), 38 + 14 * Math.sin(n / 500), n % 1500 > 1420 ? 1 : 0); },
  /** By itself round the pillars. */
  itself(f, c) { autopilot(f, world, c, pillars, 0.7); },
  /** With a load and other weights on the sheet. */
  laden(f, c, n) { f.burden = 1.35; set(c, 0.6 * Math.sin(n / 330), n % 900 < 450 ? 0.5 : -0.2, n % 900 < 500 ? 1 : 0, n % 3000 > 2800 ? 1 : 0); },
};
const row = (f: Flight): number[] => [f.x, f.y, f.z, f.vx, f.vy, f.vz, f.heading, f.pitch, f.roll, f.load, f.strain, f.phase, f.settle];

/** `every`: told what it is after every step. Gives back some rows of numbers out of so many steps. */
export function flown(spec: Spec, name: string, steps = 9600, rows = 4, every?: (f: Flight, numbers: readonly number[]) => void): number[][] {
  const f = createFlight(spec, { x: 60, y: name === "hops" || name === "slow" ? 45 : name === "table" ? 90 : 160, z: 420, heading: 0.1, speed: 36 }), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, roll = dice(4177), touch: Touch = { harm: 0, near: 999, side: 0 }, pose = newPose(), out: number[][] = [];
  if (name === "laden") f.tuning = { weight: 1.2, power: 0.9, turning: 1.1, strain: 1.2, assist: 0.5 };
  let harm = 0;
  for (let n = 1; n <= steps; n++) {
    HANDS[name](f, c, n - 1, roll); step(f, c, world, DT);
    if (name === "itself") { touchRock(f, pillars, touch); harm += touch.harm; }
    f.events.length = 0; if (n % 2) poseWings(f, c, pose, 2 * DT);
    if (f.crashed) { f.crashed = false; f.y += 70; f.vx = 25; f.vy = 0; f.vz = -20; f.onSand = false; }
    if (every || n % (steps / rows) === 0) { const now = [...row(f), harm, pose.left.flap, pose.right.fold, pose.left.twist, pose.right.sweep, pose.tailSpread, pose.legs]; every?.(f, now); if (n % (steps / rows) === 0) out.push(now); }
  }
  return out;
}

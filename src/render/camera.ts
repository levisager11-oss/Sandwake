// The camera behind the aircraft. It hangs on a soft spring: thrown back by a hard beat, pressed
// down in a pull-out, late into a turn. Most of the feeling of weight comes from here.
import type { World } from "../core/types";
import type { Flight } from "../flight/flight";
import { noise } from "../world/noise";

/** The shaking, kept apart so that the camera's own path stays smooth. */
export interface Shake { shakeX: number; shakeY: number; shakeR: number }

export interface Chase extends Shake {
  x: number; y: number; z: number;
  /** Where it looks (radians, as for the aircraft) and how far it leans. */
  heading: number; pitch: number; roll: number;
  /** The pitch the picture is taken with. */
  look: number;
  /** Vertical field of view in degrees. */
  fov: number;
  /** Farther away or nearer, 1 is normal. */
  distance: number;
  /** How quickly it follows: 1 behind the Heron, less behind something huge. */
  quick: number;
  /** How much of a mirror lies right below, 0 to 1: low over it the camera comes down, so that one sees one's own reflection. */
  glass: number;
  /** 1 while something hangs far below on long ropes (run/load.ts): it steps back and up until one sees that as well, and whoever flies on its other side. */
  hangs: number;
  /** That something, if it has to be in the picture: where it is, and on how long a rope (m). */
  tows: { readonly x: number; readonly y: number; readonly z: number; readonly long: number } | null;
  /** How deep in the storm it is, 0 to 1: it is shaken there. */
  storm: number;
  /** Where the pilot's head would turn to (radians to the right and up from straight on), and how far it has turned. */
  /** Where the pilot points with the mouse; null: it follows the flight. */
  aim: { yaw: number; pitch: number } | null;
  /** So far to the side its nose is held into the wind then (radians), and by how much of that the aircraft is turned back in the picture: one looks along where one points, and what flies there straight has to lie straight. */
  drift: number; lies: number;
  glanceX: number; glanceY: number; lookX: number; lookY: number;
  /** How much of that turning takes the camera round the aircraft instead of turning it on the spot, 0 to 1: so one sees what is behind and still has one's own aircraft before one. */
  round: number;
  /** Only from the seat: how far the pilot leans out over the edge to look down, -1 to the left to 1 to the right. */
  leans: number;
  /** The head only turns to look at somebody, on the ground: slowly, that is made even for those who want it calm. */
  gentle: boolean;
  /** No leaning and no shaking, for those who get sick from it. */
  calm: boolean;
  /** Something has struck the aircraft, 0 to 1. */
  jolt(hard: number): void;
  /** Puts it behind the aircraft at once. */
  reset(f: Flight): void;
  update(f: Flight, world: World, aspect: number, dt: number): void;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const DEG = 180 / Math.PI;

/** How far back it stands for what hangs below, how high over the aircraft (m), and how much farther down it looks (radians). */
const HANGS = { far: 54, lift: 12.5, look: 0.24 }, /** and for what one carries alone, on a shorter rope: lower and nearer, so that one still sees where one flies. */ ALONE = { far: 43, lift: 6.2, look: 0.17, rope: 30 };
/** What hangs there has to be seen: its foot (so far below its middle, m) no lower in the picture than this, for there are the wings and the numbers, and the aircraft no higher than this, and never higher than that (from the middle to the edge is 1). */
const SEES = { foot: 1.6, low: 0.52, high: 0.62, top: 0.78 };

/** Lowest height of the camera above the sand (m). */
export const CLEAR = 1.4;

export function createChase(): Chase {
  // How far the aircraft has run away from the point the camera follows, and how fast.
  let lx = 0, ly = 0, lz = 0, mx = 0, my = 0, mz = 0;
  let vx = 0, vy = 0, vz = 0;
  let far = 20, t = 0, shake = 0, lift = 0, blow = 0, skims = 0, back = 0, stood = 0, tilt = 0, more = 0, swung = 0;

  const aimPitch = (f: Flight): number => {
    const v = Math.max(8, Math.hypot(f.vx, f.vy, f.vz));
    return clamp(Math.asin(clamp(f.vy / v, -1, 1)) * 0.72 + f.pitch * 0.14, -1.15, 0.75);
  };

  const c: Chase = {
    x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, look: 0, fov: 62, distance: 1, quick: 1, calm: false, storm: 0, glass: 0, hangs: 0, tows: null, aim: null, drift: 0, lies: 0, glanceX: 0, glanceY: 0, lookX: 0, lookY: 0, round: 0, leans: 0, gentle: false,
    shakeX: 0, shakeY: 0, shakeR: 0,

    jolt(hard) { blow = Math.min(1.4, blow + hard); },
    reset(f) {
      lx = ly = lz = mx = my = mz = 0; shake = 0; lift = 0; blow = 0; stood = 0; back = c.hangs; tilt = more = swung = 0; c.lookX = c.lookY = c.glanceX = c.glanceY = 0;
      vx = f.vx; vy = f.vy; vz = f.vz;
      far = 20; c.heading = f.heading; c.pitch = aimPitch(f); c.look = c.pitch; c.roll = c.lies = 0;
    },

    update(f, world, aspect, dt) {
      if (dt <= 0) return;
      t += dt;
      const speed = Math.hypot(f.vx, f.vy, f.vz);
      const ease = (rate: number): number => 1 - Math.exp(-rate * dt);

      // The spring, pushed by every change of speed.
      const w = 6.5 * c.quick, ax = clamp((f.vx - vx) / dt, -70, 70), ay = clamp((f.vy - vy) / dt, -70, 70), az = clamp((f.vz - vz) / dt, -70, 70);
      vx = f.vx; vy = f.vy; vz = f.vz;
      const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n;
      for (let i = 0; i < n; i++) {
        mx += (ax * 0.8 - w * w * lx - 1.7 * w * mx) * h; lx += mx * h;
        my += (ay * 0.8 - w * w * ly - 1.7 * w * my) * h; ly += my * h;
        mz += (az * 0.8 - w * w * lz - 1.7 * w * mz) * h; lz += mz * h;
      }

      // Late into the turn, but looking where it leads.
      const late = (5.2 - 1.6 * smooth(40, 110, speed)) * c.quick;
      // (Where somebody points with the mouse one looks along, a little less far than they point; the aircraft swings there before one's eyes.)
      c.lies += ((c.aim && !f.onSand && !f.crashed ? c.drift : 0) - c.lies) * ease(3);
      if (c.aim) { const off = Math.atan2(Math.sin(c.aim.yaw - c.heading), Math.cos(c.aim.yaw - c.heading)), way = Math.atan2(Math.sin(f.heading - c.lies - c.aim.yaw), Math.cos(f.heading - c.lies - c.aim.yaw)); c.heading += (off + way * 0.16) * ease(11); c.pitch += (c.aim.pitch * 0.86 + aimPitch(f) * 0.14 - c.pitch) * ease(11); }
      else { c.heading += Math.atan2(Math.sin(f.heading + f.headingRate * 0.26 - c.heading), Math.cos(f.heading + f.headingRate * 0.26 - c.heading)) * ease(late); c.pitch += (aimPitch(f) - c.pitch) * ease(3.4 * c.quick); }
      c.roll += ((c.calm ? 0 : 0.34 * f.roll) - c.roll) * ease(4 * c.quick);

      skims += (c.glass * smooth(34, 10, f.above) * smooth(18, 30, speed) - skims) * ease(1.6);
      back += (c.hangs - back) * ease(0.9);
      // (Whoever stands still in the air wants to see what lies below.)
      stood += (f.hang - stood) * ease(1.5);
      const hung = c.tows && c.tows.long < ALONE.rope ? ALONE : HANGS, near = (1 + 0.42 * skims) * (18.1 + 10.6 * smooth(35, 115, speed) - 1.9 * smooth(20, 5, speed)) * c.distance * (1 + 0.24 * stood), wantFar = near + (Math.max(near, hung.far * (0.65 + 0.35 * c.distance) * (1 + more)) - near) * back;
      far += (wantFar - far) * ease(1.8);
      // Close to the sand it comes down as well, so that the ground rushes by.
      lift += (5.5 + 1.1 * smooth(30, 110, speed) - 1.2 * smooth(14, 3, f.above) * smooth(20, 40, speed) - 3.4 * skims + 4.6 * stood + (hung.lift / c.distance - 5.5) * back - lift) * ease(2.2);

      // It looks a little below the way it flies, so that the aircraft sits near the middle.
      // (With something hanging below it does not climb and dive along: that always hangs straight down.)
      const steep = c.pitch * (1 - 0.7 * back), cp = Math.cos(steep), sp = Math.sin(steep), about = c.heading + c.lookX * c.round, sh = Math.sin(about), ch = Math.cos(about);
      c.x = f.x - lx - sh * cp * far - sh * -sp * lift * c.distance;
      c.y = f.y - ly - sp * far + cp * lift * c.distance;
      c.z = f.z - lz + ch * cp * far + ch * -sp * lift * c.distance;

      c.look = c.pitch * (1 - 0.35 * back) - 0.085 - 0.15 * skims - 0.16 * stood - hung.look * back;

      // One that stands still in the air always stands at the same place of the picture, below its middle and with its open tail well above the marks, wherever one points: so one sees the ground over which it hangs, and the ring beside it and not behind it.
      const alone = stood * (1 - back); if (alone > 0.001) { const by = 2 * sp * lift * c.distance * alone; c.x -= sh * by; c.z += ch * by; c.look -= 0.12 * alone; } // (with something on a rope the picture belongs to that)

      // Never into the sand, neither here nor halfway to the aircraft.
      const here = world.ground(c.x, c.z) + CLEAR;
      const half = (world.ground((c.x + f.x) / 2, (c.z + f.z) / 2) + CLEAR) * 2 - f.y;
      const least = Math.max(here, Math.min(half, f.y + 12));
      if (c.y < least) c.y = least;

      // Speed opens the view. A narrow screen needs a taller one to see as much to the sides.
      const wide = 60 + 21 * smooth(36, 118, speed) + (c.tows ? 6 * back : 0);
      const across = 2 * Math.atan(Math.tan(wide / DEG / 2) * Math.max(aspect, 1.45)) * DEG;
      const least2 = Math.min(across, 64 + 0.4 * (wide - 60));
      const tall = 2 * Math.atan(Math.tan(least2 / DEG / 2) / aspect) * DEG;
      const fov = clamp(Math.max(wide, aspect < 1.2 ? tall : 0), 40, 96);
      c.fov += (fov - c.fov) * ease(2.6);

      // What hangs from it stays in the picture, and so does the aircraft; if there is no room for both it steps back. All of it slowly: what swings there must not rock the view.
      if (back > 0.01 && c.tows) {
        const half = Math.tan(c.fov / DEG / 2), down = Math.atan(SEES.low * half), up = Math.atan(SEES.high * half), under = (x: number, y: number, z: number): number => Math.atan2(y - c.y, Math.max(6, (x - c.x) * sh - (z - c.z) * ch));
        const load = under(c.tows.x, c.tows.y - SEES.foot, c.tows.z), own = under(f.x, f.y, f.z), least = own - up, most = load + down;
        swung = clamp(0.5 * Math.atan2((c.tows.x - c.x) * ch + (c.tows.z - c.z) * sh, Math.max(6, (c.tows.x - c.x) * sh - (c.tows.z - c.z) * ch)), -0.28, 0.28) * back;
        tilt += ((least > most ? (least + most) / 2 : clamp(c.look, least, most)) - c.look - tilt) * ease(1.8); more = clamp(more + clamp((own - load) / (up + down) - 0.94, -0.3, 0.3) * 1.6 * dt, -0.12, 0.4);
      } else { tilt -= tilt * ease(1.8); swung = 0; }
      c.look += tilt * back;
      // (And before anything else one sees what one flies.)
      if (back > 0.01 && c.tows) c.look = Math.max(c.look, Math.atan2(f.y - c.y, Math.max(6, (f.x - c.x) * sh - (f.z - c.z) * ch)) - Math.atan(SEES.top * Math.tan(c.fov / DEG / 2)));

      const rough = c.calm || f.crashed ? 0 : 0.5 * smooth(70, 125, speed) + 0.5 * smooth(9, 1, f.above) * smooth(25, 70, speed) + 0.4 * f.stalled + 0.35 * smooth(3.6, 6, Math.abs(f.load)) + (f.onSand ? 0.6 * smooth(3, 25, speed) : 0) + 1.3 * c.storm;
      shake += (rough - shake) * ease(7);
      // It turns there quickly and comes back slowly.
      for (const [k, to] of [["lookX", (c.calm && !c.gentle ? 0 : c.glanceX) + swung], ["lookY", c.calm && !c.gentle ? 0 : c.glanceY]] as const) c[k] += (to - c[k]) * ease(c.gentle ? 1.4 : Math.abs(to) > Math.abs(c[k]) ? 3.2 : 1.5);
      blow *= Math.exp(-3.1 * dt);
      const a = 0.0085 * shake + (c.calm ? 0.004 : 0.042) * blow;
      c.shakeX = a * noise(t * 13, 0, 5); c.shakeY = a * noise(t * 13, 7, 6); c.shakeR = a * 1.3 * noise(t * 9, 3, 7);
    },
  };
  return c;
}

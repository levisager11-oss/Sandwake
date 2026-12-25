// The camera of the photo mode, without a picture: it flies freely round an aircraft for which time stands still, never into
// sand or rock, and glides softly to a halt. And the fingers that lead it.
import { curve, REACH, type Finger } from "./input/stick";
import type { Near } from "./world/rocks";

/** Where the camera is in the world, and how it looks: heading as in flight, up and to the right are more (radians); the height of the view (degrees). */
export interface Shot { x: number; y: number; z: number; heading: number; pitch: number; roll: number; fov: number }
/** What hands ask for in this picture. */
export interface Hands {
  /** Aside, along the view, straight up: -1 to 1. */
  x: number; y: number; up: number; slow: boolean;
  /** How far to turn since the last picture (radians through a middling lens), and how much longer the lens is to be (1: as it is). */
  turn: number; tilt: number; zoom: number;
}
export interface About {
  /** The aircraft: its middle, and how near the camera may come to it (m). */
  x: number; y: number; z: number; keep: number;
  ground(x: number, z: number): number;
  /** The nearest rock, as in world/places.ts. */
  stone(x: number, y: number, z: number, out: Near): Near;
}

/** So far from the aircraft it may go; over sand and off rock it keeps so much (m). */
export const LEASH = 150, OVER = 1.1, OFF = 1.6;
/** The widest and the longest lens (degrees of view, upwards). */
export const WIDE = 84, LONG = 8;
/** How far the horizon may lean (radians). */
export const LEAN = 0.27;
/** The view through which a thumb turns as it does on foot. */
const MIDDLING = Math.tan(31 * Math.PI / 180);
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const half = (fov: number): number => Math.tan(fov * Math.PI / 360);

/** Which share of the way from wide to long a lens is, and back. */
export const lensOf = (fov: number): number => Math.log(half(WIDE) / half(fov)) / Math.log(half(WIDE) / half(LONG));
export const fovOf = (lens: number): number => Math.atan(half(WIDE) * (half(LONG) / half(WIDE)) ** clamp(lens, 0, 1)) * 360 / Math.PI;

export interface Flyer {
  readonly at: Shot;
  /** The lens and the lean it is on its way to. */
  fov: number; roll: number;
  begin(from: Shot): void;
  step(dt: number, hands: Hands, about: About): void;
  /** Goes back towards a place: `left` is the share of the way that is left. */
  home(to: Shot, dt: number): boolean;
}

export function createFlyer(): Flyer {
  const at: Shot = { x: 0, y: 0, z: 0, heading: 0, pitch: 0, roll: 0, fov: 60 }, near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
  let vx = 0, vy = 0, vz = 0, turn = 0, tilt = 0; // how fast it goes (m/s), and how far it still has to turn
  /** Out of whatever it has got into, and no farther on that way. */
  const push = (nx: number, ny: number, nz: number, by: number): void => {
    at.x += nx * by; at.y += ny * by; at.z += nz * by;
    const into = vx * nx + vy * ny + vz * nz;
    if (into < 0) { vx -= nx * into; vy -= ny * into; vz -= nz * into; }
  };
  const flyer: Flyer = {
    at, fov: 60, roll: 0,
    begin(from) { Object.assign(at, from); flyer.fov = clamp(from.fov, LONG, WIDE); flyer.roll = clamp(from.roll, -LEAN, LEAN); vx = vy = vz = turn = tilt = 0; },
    step(dt, hands, about) {
      if (dt <= 0) return;
      const soft = 1 - Math.exp(-9 * dt), fine = clamp(half(at.fov) / MIDDLING, 0.1, 1.25);
      flyer.fov = fovOf(lensOf(flyer.fov) + Math.log(hands.zoom) / Math.log(half(WIDE) / half(LONG)));
      at.fov = fovOf(lensOf(at.fov) + (lensOf(flyer.fov) - lensOf(at.fov)) * soft);
      at.roll += (flyer.roll - at.roll) * soft;
      turn += hands.turn * fine; tilt += hands.tilt * fine;
      const now = 1 - Math.exp(-13 * dt);
      at.heading += turn * now; turn -= turn * now;
      at.pitch = clamp(at.pitch + tilt * now, -1.45, 1.45); tilt -= tilt * now;

      // Close to the aircraft it creeps, far from it it covers ground.
      const dx = at.x - about.x, dy = at.y - about.y, dz = at.z - about.z, r = Math.hypot(dx, dy, dz) || 1, pace = clamp(2.5 + 0.26 * (r - about.keep), 2.5, 28) * (hands.slow ? 0.22 : 1);
      const sh = Math.sin(at.heading), ch = Math.cos(at.heading), sp = Math.sin(at.pitch), cp = Math.cos(at.pitch), l = Math.max(1, Math.hypot(hands.x, hands.y, hands.up));
      const wx = (hands.x * ch + hands.y * sh * cp) / l * pace, wy = (hands.y * sp + hands.up) / l * pace, wz = (hands.x * sh - hands.y * ch * cp) / l * pace;
      const goes = hands.x || hands.y || hands.up, k = 1 - Math.exp(-(goes ? 4.5 : 2.6) * dt);
      vx += (wx - vx) * k; vy += (wy - vy) * k; vz += (wz - vz) * k;
      // At the end of its leash it only gets on sideways.
      const out = (vx * dx + vy * dy + vz * dz) / r, held = clamp((r - LEASH + 25) / 25, 0, 1);
      if (out > 0 && held > 0) { vx -= dx / r * out * held; vy -= dy / r * out * held; vz -= dz / r * out * held; }

      const far = Math.hypot(vx, vy, vz) * dt, steps = Math.max(1, Math.ceil(far / 0.5));
      for (let n = 0; n < steps; n++) {
        at.x += vx * dt / steps; at.y += vy * dt / steps; at.z += vz * dt / steps;
        about.stone(at.x, at.y, at.z, near);
        if (near.d < OFF) push(near.nx, near.ny, near.nz, OFF - near.d);
        const low = about.ground(at.x, at.z) + OVER;
        if (at.y < low) push(0, 1, 0, low - at.y);
      }
      const ax = at.x - about.x, ay = at.y - about.y, az = at.z - about.z, a = Math.hypot(ax, ay, az) || 1;
      // (It may begin nearer than that: then it is led out, not thrown.)
      if (a < about.keep) push(ax / a, ay / a, az / a, Math.min(about.keep - a, 5 * dt));
      if (a > LEASH) push(-ax / a, -ay / a, -az / a, a - LEASH);
    },
    home(to, dt) {
      const k = 1 - Math.exp(-7.5 * dt), round = Math.atan2(Math.sin(to.heading - at.heading), Math.cos(to.heading - at.heading));
      at.x += (to.x - at.x) * k; at.y += (to.y - at.y) * k; at.z += (to.z - at.z) * k;
      at.heading += round * k; at.pitch += (to.pitch - at.pitch) * k; at.roll += (to.roll - at.roll) * k; at.fov += (to.fov - at.fov) * k;
      if (Math.hypot(to.x - at.x, to.y - at.y, to.z - at.z) > 0.12 || Math.abs(round) > 0.004) return false;
      Object.assign(at, to);
      return true;
    },
  };
  return flyer;
}

/** Radians to a pixel, as on foot. */
const TURN = 0.0054, TILT = 0.0042;
/** Two fingers belong together if they lie so near one another (px) and the second follows the first so quickly (ms); two in the same half always do. */
const PAIR = 230, SOON = 260;

export interface Thumbs {
  /** The left one: aside and along the view. */
  x: number; y: number;
  /** Since it was last asked: how far to turn, and how much longer the lens is to be. */
  turn: number; tilt: number; zoom: number;
  readonly steer: Finger | null; readonly pinches: boolean;
  down(id: number, x: number, y: number, width: number, now: number): void;
  move(id: number, x: number, y: number): void;
  up(id: number): void;
  clear(): void;
}
export function createThumbs(): Thumbs {
  let steer: Finger | null = null, look: Finger | null = null, pair: [Finger, Finger] | null = null, since = 0, moved = 0;
  const t: Thumbs = {
    x: 0, y: 0, turn: 0, tilt: 0, zoom: 1,
    get steer() { return steer; }, get pinches() { return pair !== null; },
    down(id, x, y, width, now) {
      if (pair || steer && look) return;
      const f: Finger = { id, x0: x, y0: y, x, y }, other = steer ?? look, left = x < width / 2;
      if (other && (left === (other === steer) || now - since < SOON && moved < 12 && Math.hypot(other.x - x, other.y - y) < PAIR)) { pair = [other, f]; steer = look = null; t.x = t.y = 0; return; }
      since = now; moved = 0;
      if (left) steer = f; else look = f;
    },
    move(id, x, y) {
      if (pair) {
        const f = pair.find((q) => q.id === id), o = pair.find((q) => q.id !== id);
        if (!f || !o) return;
        const before = Math.hypot(f.x - o.x, f.y - o.y); f.x = x; f.y = y;
        const after = Math.hypot(f.x - o.x, f.y - o.y);
        if (before > 12 && after > 12) t.zoom *= after / before;
      } else if (steer?.id === id) {
        moved += Math.hypot(x - steer.x, y - steer.y); steer.x = x; steer.y = y;
        const dx = x - steer.x0, dy = y - steer.y0, d = Math.hypot(dx, dy), max = REACH * 1.15;
        if (d > max) { steer.x0 = x - dx / d * max; steer.y0 = y - dy / d * max; }
        const k = d > 0 ? curve(Math.min(1, d / REACH)) / d : 0;
        t.x = dx * k; t.y = -dy * k;
      } else if (look?.id === id) {
        const dx = x - look.x, dy = y - look.y;
        moved += Math.hypot(dx, dy); look.x = x; look.y = y;
        t.turn += dx * TURN; t.tilt -= dy * TILT;
      }
    },
    up(id) {
      // (The one that is left of a pair does nothing until it is lifted too.)
      if (pair?.some((q) => q.id === id)) pair = null;
      if (steer?.id === id) { steer = null; t.x = t.y = 0; }
      if (look?.id === id) look = null;
    },
    clear() { steer = look = null; pair = null; t.x = t.y = t.turn = t.tilt = 0; t.zoom = 1; },
  };
  return t;
}

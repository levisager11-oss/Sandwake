// The boats of friends on the last sea. Everybody has a boat of their own, with a place of its own on the beach: what becomes of a boat is decided in the game of whoever rows it, and the others only see it go. (Two in one boat would have to agree on every stroke over a line that loses words.) No picture in it.
import { clamp, smooth, type P3 } from "../form";
import type { Rowed } from "../../net/within";
import { edgeOf, MINE, OAR } from "./boats";
import { BERTHS } from "./cave";
import { bladeAt, DRAUGHT, DRIVE, moor, newFerry, oarAt, STROKE, type Ferry } from "./ferry";
import { LAKE } from "./plan";

export const sayBoat = (f: Ferry): Rowed => [f.yaw, clamp(f.stroke, 0, 1), f.oars[0], f.oars[1]];
/** Who is there with them, as far as this asks: whose place on the beach is theirs, where they are, and what they say of their boat. */
export interface Rower { readonly colour: number; readonly x: number; readonly z: number; readonly deed: string; readonly told: { readonly boat?: Rowed } }
export interface Fleet {
  /** By the seats of the group: the boat of whoever is there too, wherever they have left it; null: they are not there. */
  readonly boats: readonly (Ferry | null)[];
  /** One step on; `tell`: a blade goes in or comes out. */
  step(here: readonly Rower[], dt: number, tell: (boat: Ferry, what: "in" | "out", side: 0 | 1, hard: number) => void): void;
}
const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

/** What is heard of a boat ten times a second becomes strokes without a jump: they go on by themselves, and only a little faster or slower until they are where they are said to be. */
export function follow(f: Ferry, at: { x: number; z: number }, boat: Rowed, dt: number, tell: (what: "in" | "out", side: 0 | 1, hard: number) => void): void {
  const [yaw, stroke, left, right] = boat, fresh = !f.on, speed = fresh || dt <= 0 ? 0 : ((at.x - f.x) * Math.sin(f.yaw) - (at.z - f.z) * Math.cos(f.yaw)) / dt; f.on = true; f.t += dt; f.aboard = Math.min(1, f.aboard + dt / 1.5); f.x = at.x; f.z = at.z; if (fresh) { f.yaw = yaw; f.stroke = stroke; }
  const was = f.yaw; f.yaw += turned(yaw - f.yaw) * (1 - Math.exp(-7 * dt)); f.spin += ((dt > 0 ? (f.yaw - was) / dt : 0) - f.spin) * (1 - Math.exp(-5 * dt)); f.speed += (speed - f.speed) * (1 - Math.exp(-6 * dt)); const e = 1 - Math.exp(-7 * dt); f.oars[0] += (left - f.oars[0]) * e; f.oars[1] += (right - f.oars[1]) * e;
  const busy = Math.max(Math.abs(f.oars[0]), Math.abs(f.oars[1])), before = f.stroke, behind = stroke - f.stroke - Math.round(stroke - f.stroke), on = Math.max(0, (busy > 0.1 ? dt / STROKE : 0) + behind * (1 - Math.exp(-3 * dt))); f.stroke = (f.stroke + on) % 1;
  for (const i of [0, 1] as const) if (Math.abs(f.oars[i]) > 0.10) { if (f.stroke < before && f.stroke < DRIVE) tell("in", i, Math.abs(f.oars[i])); if (before < DRIVE && f.stroke >= DRIVE) tell("out", i, Math.abs(f.oars[i])); }
  // (It gives with every stroke, as one's own does.)
  const pull = f.stroke < DRIVE ? Math.sin(Math.PI * f.stroke / DRIVE) : 0, l = f.oars[0] * pull, r = f.oars[1] * pull; lies(f, l, r, dt);
}
function lies(f: Ferry, l: number, r: number, dt: number): void { const swell = 0.006 + 0.010 * Math.min(1, Math.abs(f.speed)), k = 1 - Math.exp(-3 * dt); f.roll += (0.030 * (r - l) - 0.10 * f.spin * Math.min(1, Math.abs(f.speed)) + swell * Math.sin(f.t * 1.13) - f.roll) * k; f.pitch += (0.016 * Math.abs(l + r) / 2 + swell * 0.6 * Math.sin(f.t * 0.83 + 1) - f.pitch) * k; f.lift = 0.012 * Math.sin(f.t * 0.97); }

export function createFleet(): Fleet {
  const boats: (Ferry | null)[] = BERTHS.map(() => null), last: (Rowed | null)[] = BERTHS.map(() => null);
  return { boats, step(here, dt, tell) {
    for (let n = 0; n < boats.length; n++) {
      const v = here.find((p) => p.colour === n); if (!v) { boats[n] = last[n] = null; continue; } let f = boats[n]; if (!f) { f = boats[n] = newFerry(0, 0, 0); moor(f, n); f.t = n * 7; }
      // (What they do is known a moment before one sees them do it: they are shown a little late, and their boat with them.)
      const boat = last[n] = v.deed === "sit" ? v.told.boat ?? last[n] : null;
      if (boat) follow(f, v, boat, dt, (what, side, hard) => tell(f, what, side, hard));
      // (Whoever has got out has pulled it up a little: there it lies until they come back for it.)
      else { f.on = false; f.t += dt; f.aboard = Math.max(0, f.aboard - dt / 1.5); const e = Math.exp(-2 * dt); f.speed *= e; f.spin *= e; f.oars[0] *= e; f.oars[1] *= e; lies(f, 0, 0, dt); }
    }
  } };
}

/** Places in a boat, in its own space: the thwart one sits on (far to the front, as one does who pushes the oars), and what one's feet rest on. */
export const THWART: P3 = [0, edgeOf(MINE, MINE.thwarts[0]) - 0.145, MINE.long * (0.5 - MINE.thwarts[0]) - 0.10], BOARDS = 0.115, /** Its lamp, in the stem. */ LAMP: P3 = [0, edgeOf(MINE, 1) + 0.30, -MINE.long / 2 + 0.30];
/** What the lamps of the boats (where, how bright) give to somebody who sits in one, on top of what is there (the numbers of a probe); `lit`: how bright lamps are for eyes in the cave. */
export function shine(lamps: readonly { readonly x: number; readonly y: number; readonly z: number; readonly w: number }[], lit: number, x: number, y: number, z: number, out: Float32Array): void {
  for (const l of lamps) { const dx = l.x - x, dy = l.y - y, dz = l.z - z, q = dx * dx + dy * dy + dz * dz, d = Math.sqrt(q) || 1e-3, more = lit * l.w / (0.6 + q); if (more < 1e-7) continue; const k = more / (out[6] + more) * 0.85; out[6] += more; out[7] += more * 0.60; out[8] += more * 0.29; out[9] += (dx / d - out[9]) * k; out[10] += (dy / d - out[10]) * k; out[11] += (dz / d - out[11]) * k; }
}
/** From its own space into that of the cave, as it lies just now (what the picture does with a matrix). */
export function outOf(f: Ferry, [x, y, z]: P3): P3 { const sr = Math.sin(f.roll), cr = Math.cos(f.roll), sp = Math.sin(f.pitch), cp = Math.cos(f.pitch), x1 = x * cr - y * sr, y1 = x * sr + y * cr, y2 = y1 * cp - z * sp, z2 = y1 * sp + z * cp, s = Math.sin(f.yaw), c = Math.cos(f.yaw); return [f.x + x1 * c - z2 * s, LAKE.water - DRAUGHT + f.lift + y2, f.z + x1 * s + z2 * c]; }
/** Where the hand of a side holds its oar, in the space of the boat: at the end of it that lies inside. */
export function gripAt(f: Ferry, side: 0 | 1): P3 { const { swing, blade } = oarAt(f, side), e = side ? 1 : -1, edge = edgeOf(MINE, 0.52) + 0.03, tilt = Math.asin(clamp((blade - (edge - DRAUGHT)) / 1.75, -0.9, 0.9)), r = OAR.in_ - 0.07; return [e * (MINE.wide / 2 - Math.cos(tilt) * Math.cos(swing) * r), edge - Math.sin(tilt) * r, -0.10 + Math.cos(tilt) * Math.sin(swing) * r]; }

/** Two boats do not go through each other: one's own is pushed aside by those of friends, softly (theirs, by one's own, in their game). */
export function clear(f: Ferry, others: readonly (Ferry | null)[], dt: number): void {
  if (!f.on) return; const s = Math.sin(f.yaw), c = Math.cos(f.yaw);
  for (const o of others) { if (!o) continue; if (Math.hypot(o.x - f.x, o.z - f.z) > MINE.long + 1) continue; const s1 = Math.sin(o.yaw), c1 = Math.cos(o.yaw); let least = 9, px = 0, pz = 0;
    for (const a of [-1.9, -0.95, 0, 0.95, 1.9]) for (const b of [-1.9, -0.95, 0, 0.95, 1.9]) { const dx = f.x + s * a - o.x - s1 * b, dz = f.z - c * a - o.z + c1 * b, d = Math.hypot(dx, dz); if (d < least) { least = d; px = dx; pz = dz; } }
    const near = 1.55 - least; if (near <= 0) continue; const l = least || 1, k = Math.min(near, 1.1 * dt * smooth(0, 0.4, near) + 0.2 * dt); if (least < 1e-3) { f.x += k; continue; } f.x += px / l * k; f.z += pz / l * k; f.speed *= Math.exp(-1.6 * dt); }
}
export { bladeAt };

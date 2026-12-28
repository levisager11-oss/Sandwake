// How one rows on the last sea, without any picture. Whoever sits in the boat looks to its stem and pushes the oars away: forward to go ahead, to a side to turn, with the same thumb that walks. Between two strokes it glides, a long way. It never gets into
// rock, and wherever there is sand it lets one out.
import { clamp, mix, smooth } from "../form";
import { MINE } from "./boats";
import { BERTHS, floorAt, seaCaveSolid } from "./cave";
import { LAKE, LIGHT, MIDDLE, roomFor } from "./plan";

export interface Ferry {
  /** Its middle; where its stem points (0: to -z, on from there towards +x); how fast it goes ahead and turns. */ x: number; z: number; yaw: number; speed: number; spin: number;
  /** How far the stroke has got, 0 to 1 (in the water up to DRIVE), and how hard each oar is worked, -1 to 1: left, right. */ stroke: number; oars: [number, number];
  /** How it lies on the water: rolled, pitched, lifted. */ roll: number; pitch: number; lift: number;
  /** Somebody sits in it, 0 (stands beside it) to 1. */ aboard: number; on: boolean;
  /** For how long nobody has touched an oar (s). */ still: number; /** One has been out in the middle. */ been: boolean; t: number;
}
/** So much of a stroke the blades are in the water; how long one takes (s). */
export const DRIVE = 0.42, STROKE = 2.3;
/** How deep it goes, and how near to its middle rock may come (m). */
export const DRAUGHT = 0.16; const CLEAR = 2.3;
export const newFerry = (x: number, z: number, yaw: number): Ferry => ({ x, z, yaw, speed: 0, spin: 0, stroke: 0, oars: [0, 0], roll: 0, pitch: 0, lift: 0, aboard: 0, on: false, still: 0, been: false, t: 0 });
const deep = (x: number, z: number): number => LAKE.water - floorAt(x, z);
/** How much water is under its shallowest part: under its stem, its middle, its stern. */
export function under(f: Pick<Ferry, "x" | "z" | "yaw">): number { let least = 9; for (const k of [-0.40, 0, 0.40]) least = Math.min(least, deep(f.x + Math.sin(f.yaw) * MINE.long * k, f.z - Math.cos(f.yaw) * MINE.long * k)); return least; }
/** Where whoever gets out here stands on sand; null: there is none within reach. */
export function landing(f: Pick<Ferry, "x" | "z">): { x: number; z: number } | null {
  if (deep(f.x, f.z) > 1.0) return null; let best: { x: number; z: number } | null = null, far = 5.2;
  for (let i = 0; i < 24; i++) { const a = i / 24 * Math.PI * 2; for (let r = 1.25; r < far; r += 0.25) { const x = f.x + Math.sin(a) * r, z = f.z + Math.cos(a) * r; if (deep(x, z) > 0.10 || deep(x, z) < -0.45) continue; const p = { x, z }; seaCaveSolid(p, 0); if (Math.hypot(p.x - x, p.z - z) > 0.02) continue; far = r; best = p; break; } } return best;
}
/** Whether somebody who stands there can push it off. */
export const reaches = (f: Ferry, x: number, z: number): boolean => { if (f.on) return false; const dx = x - f.x, dz = z - f.z, s = Math.sin(f.yaw), c = Math.cos(f.yaw), along = clamp(dx * s - dz * c, -MINE.long * 0.45, MINE.long * 0.45), ox = f.x + s * along, oz = f.z - c * along; return Math.hypot(x - ox, z - oz) < 2.1; };
/** It lies again where everybody finds it: whoever has gone away while it was out on the water, or left it on the far end of the beach, comes back to it there. */
export function moor(f: Ferry, seat = 0): void { const at = BERTHS[seat] ?? BERTHS[0]; Object.assign(f, newFerry(at.x, at.z, at.turn)); }
export function pushOff(f: Ferry): void { f.on = true; f.still = 0; f.speed = Math.max(f.speed, 1.15); f.stroke = 0.9; }

/** One step: `x`, `y`: where the thumb is. Tells which blade has just gone into the water and which has come out of it. */
export function row(f: Ferry, push: { x: number; y: number }, dt: number, tell: (what: "in" | "out", side: 0 | 1, hard: number) => void): void {
  f.t += dt; f.aboard = clamp(f.aboard + (f.on ? dt : -dt) / 1.5, 0, 1); const works = f.on && f.aboard > 0.8, y = works ? clamp(push.y, -1, 1) : 0, x = works ? clamp(push.x, -1, 1) : 0, much = Math.hypot(x, y);
  // (A little to one side is only a bend; all the way to one side the boat turns on the spot, one oar this way and the other one that way.)
  const want: [number, number] = [clamp(y + x * mix(0.95, 0.55, Math.abs(y)), -1, 1), clamp(y - x * mix(0.95, 0.55, Math.abs(y)), -1, 1)]; f.still = much > 0.12 ? 0 : f.still + dt;
  const inWater = f.stroke < DRIVE, before = f.stroke; for (const i of [0, 1] as const) { const to = much > 0.12 ? want[i] : inWater ? f.oars[i] * 0.5 : 0; f.oars[i] += (to - f.oars[i]) * (1 - Math.exp(-(inWater ? 3 : 7) * dt)); }
  const busy = Math.max(Math.abs(f.oars[0]), Math.abs(f.oars[1])); if (much > 0.12 || inWater && busy > 0.05) { f.stroke += dt / STROKE * mix(0.85, 1.15, Math.min(1, much)); if (f.stroke >= 1) f.stroke -= 1; } else if (f.stroke > DRIVE && f.stroke < 0.93) f.stroke = Math.min(0.93, f.stroke + dt / STROKE);
  for (const i of [0, 1] as const) if (Math.abs(f.oars[i]) > 0.10) { if (f.stroke < before && f.stroke < DRIVE) tell("in", i, Math.abs(f.oars[i])); if (before < DRIVE && f.stroke >= DRIVE) tell("out", i, Math.abs(f.oars[i])); }
  const pull = f.stroke < DRIVE ? Math.sin(Math.PI * f.stroke / DRIVE) : 0, l = f.oars[0] * pull, r = f.oars[1] * pull;
  f.speed += (l + r) / 2 * 2.55 * dt; f.speed -= f.speed * (0.23 + 0.10 * Math.abs(f.speed)) * dt; f.spin += (l - r) * 0.86 * dt; f.spin -= f.spin * (0.85 + 0.25 * Math.abs(f.speed)) * dt;
  const x0 = f.x, z0 = f.z, w0 = f.yaw; f.yaw += f.spin * dt; f.x += Math.sin(f.yaw) * f.speed * dt; f.z -= Math.cos(f.yaw) * f.speed * dt;
  // Aground: it stops, softly, and does not get any farther up. (Backwards or sideways it always comes free.)
  if (f.on || Math.abs(f.speed) > 0.01) { const now = under(f), was = under({ x: x0, z: z0, yaw: w0 }); if (now < DRAUGHT && now < was - 1e-7) { f.x = x0; f.z = z0; f.speed *= Math.exp(-9 * dt); if (under(f) < was - 1e-7) { f.yaw = w0; f.spin *= Math.exp(-9 * dt); } } }
  // (And whoever works the oars there pushes it off the ground with them, towards where it is deeper.)
  if (much > 0.12 && under(f) < DRAUGHT + 0.06) { const e = 0.6, gx = deep(f.x + e, f.z) - deep(f.x - e, f.z), gz = deep(f.x, f.z + e) - deep(f.x, f.z - e), g = Math.hypot(gx, gz) || 1; f.x += gx / g * 0.42 * dt; f.z += gz / g * 0.42 * dt; }
  // Rock pushes it away, the more the nearer it comes.
  const left = roomFor(f.x, f.z); if (left < CLEAR) { const e = 0.3, gx = roomFor(f.x + e, f.z) - roomFor(f.x - e, f.z), gz = roomFor(f.x, f.z + e) - roomFor(f.x, f.z - e), g = Math.hypot(gx, gz) || 1, k = (CLEAR - left) * (1 - Math.exp(-6 * dt)); f.x += gx / g * k; f.z += gz / g * k; const into = -(Math.sin(f.yaw) * gx - Math.cos(f.yaw) * gz) / g * Math.sign(f.speed); if (into > 0) f.speed *= 1 - Math.min(1, into * 3 * dt); }
  // It gives with every stroke, and never lies quite still.
  const swell = 0.006 + 0.010 * Math.min(1, Math.abs(f.speed)); f.roll += (0.030 * (r - l) - 0.10 * f.spin * Math.min(1, Math.abs(f.speed)) + swell * Math.sin(f.t * 1.13) - f.roll) * (1 - Math.exp(-3 * dt)); f.pitch += (0.016 * Math.abs(l + r) / 2 + swell * 0.6 * Math.sin(f.t * 0.83 + 1) - f.pitch) * (1 - Math.exp(-3 * dt)); f.lift = 0.012 * Math.sin(f.t * 0.97) * smooth(0.15, 0.6, under(f));
  if (Math.hypot(f.x - LIGHT.x, f.z - LIGHT.z) < MIDDLE) f.been = true;
}
/** How an oar lies: how far it is swung ahead (radians, + to the stem), and how high its blade is over the water (m, against the edge of the boat). */
export function oarAt(f: Ferry, side: 0 | 1): { swing: number; blade: number; turned: number } {
  const a = f.oars[side], q = f.stroke, drive = q < DRIVE, t = drive ? q / DRIVE : (q - DRIVE) / (1 - DRIVE), s = t * t * (3 - 2 * t), way = Math.sign(a) || 1, much = smooth(0.04, 0.35, Math.abs(a)), swing = way * (drive ? mix(0.62, -0.62, s) : mix(-0.62, 0.62, s)) * Math.min(1, Math.abs(a) * 1.15);
  const dip = drive ? smooth(0, 0.16, t) * smooth(1, 0.84, t) : 0; return { swing: swing * much + 0.10 * (1 - much), blade: mix(0.34, mix(0.30, -0.16, dip), much), turned: mix(1.35, drive ? 0 : 1.35 * smooth(0, 0.2, t) * smooth(1, 0.82, t), much) };
}
/** Where a blade is in the room (its middle). */
export function bladeAt(f: Ferry, side: 0 | 1): [number, number] { const { swing } = oarAt(f, side), e = side ? 1 : -1, r = 1.75, w = MINE.wide / 2, lx = e * (w + Math.cos(swing) * r), lz = -Math.sin(swing) * r - 0.10, s = Math.sin(f.yaw), c = Math.cos(f.yaw); return [f.x + lx * c - lz * s, f.z + lx * s + lz * c]; }

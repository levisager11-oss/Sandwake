// The helping hand near a landing place: the aircraft steadies itself, slows down and settles, as
// long as the pilot means to land. It never takes the stick away.
import type { Controls, World } from "../core/types";
import type { Flight } from "./flight";
import { sizeOf } from "./spec";

export interface Place { x: number; z: number; top: number; r: number }
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How much it helps at the moment (0 to 1): near, not far above, and not on the way past. */
export function helping(f: Flight, p: Place, hands: Controls): number {
  if (f.onSand || f.crashed) return 0;
  const dx = p.x - f.x, dz = p.z - f.z, far = Math.hypot(dx, dz), up = f.y - f.spec.stand - p.top;
  // Under it, between its posts or in its arches, there is only the way out.
  if (up < -2.5 && far < p.r * 1.02) return 0;
  // Whoever hangs over it in the air and goes on beating wants to hang there.
  if (f.hang > 0.4 && hands.beat > 0.15) return 0;
  const v = Math.hypot(f.vx, f.vz), long = f.spec.approach;
  // Close by and hardly moving it means to land, wherever it drifts.
  const towards = far < p.r ? 1 : Math.max(smooth(0.35, 0.8, (dx * f.vx + dz * f.vz) / (far * Math.max(6, v))), smooth(15, 9, v) * smooth(p.r + 70 * long, p.r + 25 * long, far));
  return smooth(p.r + 210 * long, p.r + 40 * long, far) * smooth(75 * long, 30 * long, up) * smooth(-30, -16, up) * towards * (1 - 0.85 * hands.fold) * (1 - smooth(0.6, 1, hands.beat) * smooth(0.35, 0.8, hands.pulls ?? hands.y));
}

/** On the place itself the feet hold it back before the rim, unless the wings are beating. */
function grip(f: Flight, p: Place, hands: Controls): void {
  const dx = f.x - p.x, dz = f.z - p.z, far = Math.hypot(dx, dz), v = Math.hypot(f.vx, f.vz);
  if (far > p.r || Math.abs(f.y - f.spec.stand - p.top) > 1 || hands.beat > 0.3 || dx * f.vx + dz * f.vz <= 0) return;
  const most = Math.sqrt(2 * 8 * Math.max(0, p.r - 4 - far));
  if (v > most) { f.vx *= most / v; f.vz *= most / v; }
}

/** Whoever has set off from a place wants to get away from it. One is slow there, close by and right over it, just as in landing: helped down by it, nobody who only beats the wings ever got off a table again. So it lets go
 * until they are well away, or until they rest their wings for a moment and come back towards it. (A hop on landing is no setting off: there the wings do not beat.) */
const AWAY = 90, RESTS = 1.1;
function leaves(f: Flight, p: Place, hands: Controls, dt: number): boolean {
  const dx = p.x - f.x, dz = p.z - f.z, far = Math.hypot(dx, dz);
  if (f.onSand) { f.departs = hands.beat > 0.3 && far < p.r * 1.2; f.idle = 0; return f.departs; }
  if (!f.departs) return false;
  f.idle = hands.beat > 0.3 ? 0 : f.idle + dt;
  if (far > p.r + AWAY * f.spec.approach || f.idle > RESTS && dx * f.vx + dz * f.vz > 0.35 * far * Math.hypot(f.vx, f.vz)) f.departs = false;
  return f.departs;
}

/** Whoever comes in fast, or from high up, needs that hand sooner: at sixty metres a second it began when it was too late, braked as no body can bear, and one flew over the place all the same, turned round and tried once more. So it reaches out farther for whoever clearly wants to set
 * down there: the wings rest, the way leads to the place and down, and it is faster than one usually comes. Once it is sure of that it stays so, however slow it is by then, until the wings beat, or the nose is pulled up while it is still fast, or the stick leans away from there, or it is past. (Low and level over a place one
 * may as well want to skim it: there it begins no sooner than ever.) `came`: how fast it has come in, 0 as one usually does. */
interface Rush { t: number; x: number; z: number; sure: number; came: number; /** For how long the wings have rested (s): between two beats they do so as well. */ rests: number }
const rushes = new WeakMap<Flight, Rush>(), calm: Readonly<Rush> = { t: 0, x: 0, z: 0, sure: 0, came: 0, rests: 0 };
/** From so far before the rim it looks at that (m). So hard it brakes at the most, for a body can bear that, and so hard it means to (m/s²); so fast one may still be so far before the rim, for the rest is as ever (m/s, m). */
const SEES = 460, HARDEST = 14, BRAKES = 9, THERE = 20, BEFORE = 45;
function rushing(f: Flight, p: Place, hands: Controls, far: number, up: number, dt: number): Readonly<Rush> {
  const room = far - p.r; if (room > SEES || f.onSand) return calm;
  let q = rushes.get(f); if (!q) rushes.set(f, q = { ...calm, t: f.t, x: p.x, z: p.z });
  // (Of two places near each other it is the one that it has been sure of first.)
  const other = q.x !== p.x || q.z !== p.z; if (other && q.sure > 0 && Math.abs(f.t - q.t) < 0.3) return calm; if (other || Math.abs(f.t - q.t) > 0.3) { q.x = p.x; q.z = p.z; q.sure = q.came = q.rests = 0; } q.rests = hands.beat > 0.1 ? 0 : q.rests + dt;
  const v = Math.hypot(f.vx, f.vz), on = ((p.x - f.x) * f.vx + (p.z - f.z) * f.vz) / (Math.max(1, far) * Math.max(6, v)), pull = hands.pulls ?? hands.y, slope = f.vy / Math.max(12, v), side = ((p.x - f.x) * Math.cos(f.heading) + (p.z - f.z) * Math.sin(f.heading)) / Math.max(12, far), miss = far * Math.sqrt(Math.max(0, 1 - on * on)) - p.r;
  const goes = hands.beat > 0.3 || room > 40 && hands.x * side < -0.12 || pull > 0.45 && v > 30 || f.vy > 9 || room > 40 && (on < 0.2 || miss > 60 + 0.25 * room) || up < -4;
  const comes = goes ? 0 : smooth(0.45, 0.9, q.rests) * (1 - smooth(0.6, 0.95, hands.fold)) * smooth(45, 51, v) * smooth(0.8, 0.92, on) * smooth(60 + 0.2 * room, 20 + 0.15 * room, miss) * smooth(9, 16, up) * (1 - smooth(1, 4, f.vy)) * Math.max(smooth(68, 52, up), smooth(-0.05, -0.11, slope) * smooth(80, 50, up + slope * Math.max(0, room)));
  q.t = f.t; q.came = Math.max(q.came, smooth(40, 46, v)); q.sure = goes ? Math.max(0, q.sure - 3 * dt) : Math.min(1, q.sure + 2.5 * (q.sure > 0.6 ? 1 : comes) * dt); return q;
}

/** Changes the hands and the speed a little. Call before each step; gives back how much it helped. */
export function help(f: Flight, p: Place, hands: Controls, dt: number): number {
  if (f.onSand) grip(f, p, hands);
  if (leaves(f, p, hands, dt)) return 0;
  const near = helping(f, p, hands), dx = p.x - f.x, dz = p.z - f.z, far = Math.hypot(dx, dz), up = f.y - f.spec.stand - p.top, { sure, came } = rushing(f, p, hands, far, up, dt), most = 40 + 0.28 * Math.max(0, far - p.r - 60);
  const rush = sure > 0 ? smooth(0, 1, sure) * smooth(p.r + 440, p.r + 330, far) * smooth(most + 45, most, up) * smooth(-30, -16, up) * Math.max(smooth(p.r + 80, p.r + 40, far), smooth(0.2, 0.6, (dx * f.vx + dz * f.vz) / (Math.max(1, far) * Math.max(6, Math.hypot(f.vx, f.vz))))) * (1 - 0.85 * f.fold) : 0, k = Math.max(near, rush);
  f.held = k;
  if (k <= 0) return 0;
  const s = Math.sin(f.heading), c = Math.cos(f.heading), { approach: long, braking } = f.spec, size = sizeOf(f.spec);
  // Towards the middle, unless that lies behind.
  const side = (dx * c + dz * s) / Math.max(12, far), front = dx * s - dz * c;
  if (front > 0) hands.x = clamp(hands.x * (1 - 0.45 * k) + side * 1.1 * k * smooth(4, 30, far), -1, 1);
  else hands.x *= 1 - 0.5 * k;
  // (Whoever has come in fast often still leans hard to turn back there: a wingtip must not be what touches first.)
  if (rush > 0) hands.x *= 1 - 0.85 * rush * smooth(18, 7, up);
  // Hanging beside it, slow and helpless: it turns towards the place and is drawn in, once it is above the rim.
  const lost = k * smooth(11, 5, Math.hypot(f.vx, f.vz)) * smooth(p.r * 0.75, p.r * 1.05, far) * (1 - f.fold);
  if (lost > 0) {
    if (front < 0) hands.x = clamp(hands.x + Math.sign(side || 1) * lost, -1, 1);
    const a = 5 * lost * smooth(0.2, 1.6, up) * dt / far;
    f.vx += dx * a; f.vz += dz * a;
  }

  // Slower the nearer it is, so that the wings can set it down.
  // Too low, it waits before the rim until it is over it.
  const under = smooth(2.5, -2, up) * smooth(p.r * 0.8, p.r * 1.1, far);
  // Past the middle and still in the air it waits, rather than drifting out over the far rim.
  const past = smooth(0, -0.55 * p.r, front) * smooth(0.4, 2.5, up);
  const want = (9 + 0.17 * Math.max(0, far - p.r * 0.5)) * (1 - 0.75 * under * smooth(p.r + 90, p.r + 15, far)) * (1 - 0.8 * past), v = Math.hypot(f.vx, f.vz);
  // (Never harder than a body can bear, but before the rim it would strike.)
  const firm = Math.max(near, rush * past) * clamp((v - want) / 10, 0, 1) * braking, by = (0.95 + 1.4 * under + 1.6 * past) * firm, soon = rush > 0 ? rush * clamp(2.2 * (v - Math.sqrt(THERE * THERE + 2 * BRAKES * Math.max(0, far - p.r - BEFORE))), 0, HARDEST) : 0;
  const hardest = HARDEST + 60 * (1 - came), brakes = Math.max(by * v > hardest ? Math.max(hardest / v, 1.4 * under * firm) : by, soon / Math.max(1, v)); if (brakes > 0) { const q = Math.exp(-brakes * dt); f.vx *= q; f.vz *= q; }
  // Down a soft slope that ends on the place, never harder than it can bear.
  const over = Math.max(0, far - p.r * 0.7), path = 1.2 + over * 0.13, high = up - path, sink = clamp((path + 3 * under - up) * 0.55, -4.2 - 5.5 * smooth(5, 24, high) - 5 * rush * smooth(24, 50, high), 3.2 + 7 * under);
  f.vy += clamp(sink - f.vy, -9, 16) * (1 - Math.exp(-2.4 * k * dt));
  hands.y = clamp(hands.y * (1 - 0.5 * k) + 0.18 * k, -1, 1);
  // The slower and lower, the more it lands like a bird.
  f.settling = k * smooth(25, 14, v) * smooth(17 * size, 7 * size, up) * (f.seized ? 0.4 : 1);
  return k;
}

/**
 * The same anywhere on open sand: whoever holds the nose up, slow and low and without beating, means to set down. It slows, follows
 * the slope below and settles; on its feet it holds on. A pull at the end of a dive, a hop over a crest or a beat is none of that.
 */
export function alight(f: Flight, hands: Controls, world: Pick<World, "ground">, dt: number): number {
  const size = sizeOf(f.spec), { approach: long, braking } = f.spec, v = Math.hypot(f.vx, f.vz), means = smooth(0.3, 0.55, hands.pulls ?? hands.y) * (1 - smooth(0.1, 0.4, hands.beat)) * (1 - f.fold);
  if (f.onSand) {
    f.alights = means;
    // Feet dug in, wings against the air. (On a steep face they hold it where it would slide.)
    if (means > 0 && v > 0) { const q = Math.max(0, 1 - 7.5 * braking * means * dt / v); f.vx *= q; f.vz *= q; }
    return 0;
  }
  // (What hangs in the air is let down by its own wings.)
  if (f.hang > 0.15) { f.alights = 0; return 0; }
  const fits = means * smooth(34 * size, 15 * size, f.above) * smooth(54 * long, 43 * long, v) * smooth(-14, -8, f.vy);
  // It has to be meant for a moment; once begun it is not lost by a trembling hand.
  f.alights += (Math.min(fits, f.alights > 0.5 ? 1 : fits) - f.alights) * (1 - Math.exp(-(fits > f.alights ? 2.6 : 3.5) * dt));
  const k = smooth(0.25, 0.8, f.alights);
  if (k <= 0) return 0;
  f.held = Math.max(f.held, k);
  // How the sand rises along its way, a moment ahead.
  const ahead = Math.max(3, v * 0.7), ux = v > 0.1 ? f.vx / v : Math.sin(f.heading), uz = v > 0.1 ? f.vz / v : -Math.cos(f.heading), here = world.ground(f.x, f.z);
  const rise = clamp(Math.max((world.ground(f.x + ux * ahead, f.z + uz * ahead) - here) / ahead, (world.ground(f.x + ux * ahead * 2, f.z + uz * ahead * 2) - here) / (ahead * 2)), -0.5, 0.75);
  const want = 7.5 + 0.55 * f.above / size;
  if (v > want) { const q = Math.exp(-1.15 * k * clamp((v - want) / 9, 0, 1) * braking * (1 + Math.max(0, rise)) * dt); f.vx *= q; f.vz *= q; }
  const sink = clamp(-0.55 * f.above, -5 * long, -1.3) + rise * v;
  f.vy += clamp(sink - f.vy, -9, 16) * (1 - Math.exp(-3 * k * dt));
  hands.x *= 1 - 0.55 * k; hands.y = clamp(hands.y * (1 - 0.7 * k) + 0.12 * k + 0.4 * k * Math.max(0, rise), -1, 1);
  f.settling = Math.max(f.settling, k * smooth(27 * long, 15 * long, v) * smooth(17 * size, 7 * size, f.above) * (f.seized ? 0.4 : 1));
  return k;
}

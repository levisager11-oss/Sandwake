// Somebody who waits to be fetched: sits by a fire, gets up when an aircraft circles, lights a flare, waves, runs to it once it stands and climbs up behind the pilot; at the haven they
// climb down, are met by one of their own, wave and go in. Walked with the same legs as oneself (src/walk/walker.ts), round whatever is solid. No picture in here.
import { newWalker, oval, walk, type Solid, type Underfoot, type Walker } from "../walk/walker";
import { WIND } from "../world/dunes";
import type { Camp, Ground } from "./rescue";

export type Mood =
  /** By the fire; on their feet, looking after whoever flies there; out of the way of one that comes right at them. */
  | "sits" | "stands" | "shies"
  /** On the way to the aircraft; climbing up; behind the pilot. */
  | "runs" | "boards" | "rides"
  /** At the haven: down again, over to whoever comes to meet them, before them, a wave to the pilot, and in. */
  | "leaves" | "goes" | "greets" | "waves" | "home" | "gone";
/** The aircraft one is fetched with, as it is just now: where its zero point is, the oval it takes up on the sand, and the middle of its second seat, all in the world. */
export interface Hull { x: number; z: number; heading: number; long: number; wide: number; back: number; hip: { x: number; z: number }; vx: number; vz: number; above: number; /** It stands still on its feet. */ stands: boolean; /** Somebody sits there already. */ taken?: boolean; /** How long it takes to climb up to that seat (s), see climb.ts. */ climbs?: number }
/** (Where nobody says how long.) */
export const CLIMBS = 3.3;
export interface Stranded { camp: Camp; ground: Ground; w: Walker; mood: Mood; /** For how long (s). */ been: number; /** Seconds since the flare went up; -1: not yet. */ lit: number; /** On which side of the aircraft they climb up: 1 the right one. */ side: 1 | -1; /** So long nobody has been near (s). */ alone: number; /** Somebody comes in to land beside them; and so long the storm has waited on their account (s). */ comes: boolean; waited: number }

/** From so near an aircraft is worth a flare, and from so near one waves (m); from so far they run to where it stands. */
export const SEES = 1200, WAVES = 520, RUNS = 240;
/** So near and so low (m), and on the way there or this slow (m/s): then one comes in to land beside them. (Whoever has overshot is slow, and turns round; whoever only flies past is not.) */
export const COMES = 450; const LOW = 120, SLOWLY = 38;
/** So long the storm waits for the sake of one of them at the most, in however many pieces (s): that is enough to come in twice and for all that follows. Nobody parks it by flying round a fire. */
export const PATIENCE = 75;
/** Right beside the hull: so far from where it is solid (m). */
const BESIDE = 0.12, ROOM = 0.35;
/** They climb up a little behind the seat (m): there the wing lies lower. */
export const BEHIND = 0.3;
/** From the fire they sit so far away (m), with the wind at their back. */
const FIRE = 1.45;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

export function strandedAt(camp: Camp, ground: Ground, world: Pick<Underfoot, "ground">): Stranded {
  const w = newWalker(camp.x - WIND.x * FIRE, camp.z - WIND.z * FIRE, Math.atan2(WIND.x, -WIND.z), world);
  return { camp, ground, w, mood: "sits", been: 0, lit: -1, side: 1, alone: 0, comes: false, waited: 0 };
}
export const become = (s: { mood: Mood; been: number }, mood: Mood): void => { if (s.mood !== mood) { s.mood = mood; s.been = 0; } };

/** Where one stands to climb up on one side of it: right beside the hull, level with the seat. */
export function footOf(h: Hull, side: number): { x: number; z: number } {
  const s = Math.sin(h.heading), c = Math.cos(h.heading), a = (h.hip.x - h.x) * s - (h.hip.z - h.z) * c - BEHIND, far = clamp((a + h.back) / (h.long + ROOM), -0.9, 0.9), out = (h.wide + ROOM) * Math.sqrt(1 - far * far) + BESIDE;
  return { x: h.x + s * a + c * out * side, z: h.z - c * a + s * out * side };
}
/** The aircraft itself as something nobody walks through. */
export const hullSolid = (h: Hull): Solid => (at) => oval(at, h.x - Math.sin(h.heading) * h.back, h.z + Math.cos(h.heading) * h.back, h.heading, h.long, h.wide, ROOM);

/** A step towards a place, as somebody goes who knows where they want to: they turn first, and slow down before they are there. Gives back how far it is still. */
export function goTo(w: Walker, x: number, z: number, runs: boolean, world: Underfoot, solids: readonly Solid[], dt: number): number {
  const dx = x - w.x, dz = z - w.z, far = Math.hypot(dx, dz), off = far > 0.05 ? turnTo(w.yaw, Math.atan2(dx, -dz)) : 0;
  walk(w, { x: 0, y: far > 0.06 ? clamp(Math.cos(off) * 1.3, 0.12, 1) * clamp(far / 0.7, 0.22, 1) : 0, run: runs && far > 2.6, turn: clamp(off, -5.5 * dt, 5.5 * dt), tilt: -w.pitch * Math.min(1, 4 * dt) }, world, solids, dt);
  return Math.hypot(x - w.x, z - w.z);
}
/** Stands and turns to something, up there or down here. */
export function look(w: Walker, x: number, y: number, z: number, world: Underfoot, solids: readonly Solid[], dt: number, quick = 2.6): void {
  const dx = x - w.x, dz = z - w.z, off = turnTo(w.yaw, Math.atan2(dx, -dz)), up = clamp(Math.atan2(y - w.y - 1.6, Math.max(1, Math.hypot(dx, dz))), -0.4, 0.9);
  walk(w, { x: 0, y: 0, run: false, turn: clamp(off * 3, -quick, quick) * dt, tilt: (up - w.pitch) * Math.min(1, 3 * dt) }, world, solids, dt);
}

/** One step out there. `h`: the nearest aircraft that could fetch them, `y`: how high it is; null: nobody is about. */
export function strandedStep(s: Stranded, h: Hull | null, y: number, world: Underfoot, solids: readonly Solid[], dt: number): void {
  const { w } = s, far = h ? Math.hypot(h.x - w.x, h.z - w.z) : Infinity, all = h ? [...solids, hullSolid(h)] : solids; s.been += dt; if (s.lit >= 0) s.lit += dt;
  s.comes = !!h && !h.taken && far < COMES && h.above < LOW && ((w.x - h.x) * h.vx + (w.z - h.z) * h.vz > 0 || Math.hypot(h.vx, h.vz) < SLOWLY);
  switch (s.mood) {
    case "sits": if (far < SEES) { s.lit = Math.max(0, s.lit); s.alone = 0; become(s, "stands"); } else w.t += dt; break;
    case "stands": {
      s.alone = far > 2 * SEES ? s.alone + dt : 0; if (s.alone > 25) { if (goTo(w, s.camp.x - WIND.x * FIRE, s.camp.z - WIND.z * FIRE, false, world, all, dt) < 0.2) { w.yaw = Math.atan2(WIND.x, -WIND.z); become(s, "sits"); } break; }
      if (h && h.stands && !h.taken && far < RUNS) { pick(s, h); become(s, "runs"); break; }
      if (h && comesAt(w, h)) { become(s, "shies"); break; }
      if (h) look(w, h.x, y, h.z, world, all, dt); else walk(w, { x: 0, y: 0, run: false, turn: 0, tilt: 0 }, world, all, dt); break;
    }
    case "shies": {
      // Aside, out of the way it comes, the shorter way; and there they stay until it is by.
      if (!h || !comesAt(w, h) && s.been > 0.8) { become(s, "stands"); break; }
      const v = Math.hypot(h.vx, h.vz) || 1, side = (w.x - h.x) * -h.vz + (w.z - h.z) * h.vx >= 0 ? 1 : -1; goTo(w, w.x - h.vz / v * side * 12, w.z + h.vx / v * side * 12, true, world, all, dt); break;
    }
    case "runs": {
      if (!h || !h.stands || h.taken || far > RUNS + 40) { become(s, "stands"); break; }
      const to = footOf(h, s.side); if (goTo(w, to.x, to.z, true, world, all, dt) < 0.22 && w.pace < 1.2) { become(s, "boards"); break; }
      // (Whoever has got no nearer for a while tries the other side.)
      if (s.been > 80) { s.side = s.side > 0 ? -1 : 1; s.been = 0; } break;
    }
    case "boards": if (s.been >= (h?.climbs ?? CLIMBS) || h && !h.stands) become(s, "rides"); w.t += dt; break;
    default: w.t += dt;
  }
}
/** They climb up on the side from which they come. */
function pick(s: Stranded, h: Hull): void { const side = (s.w.x - h.x) * Math.cos(h.heading) + (s.w.z - h.z) * Math.sin(h.heading); s.side = side >= 0 ? 1 : -1; }
/** It comes right at them, so low that it could touch them. */
function comesAt(w: Walker, h: Hull): boolean {
  if (h.stands || h.above > 9) return false; const v = Math.hypot(h.vx, h.vz), dx = w.x - h.x, dz = w.z - h.z, far = Math.hypot(dx, dz); if (far > 14 + v * 1.6 || v < 1 && far > 11) return false;
  return far < 9 || Math.abs(dx * h.vz - dz * h.vx) / Math.max(1, v) < 10 && dx * h.vx + dz * h.vz > 0;
}
/** Whoever fetches somebody has the storm held back: while they come in to them, while those run and climb up, and until some seconds after that. But only for so long in all. */
export const holds = (s: Stranded | null, after: number): boolean => !!s && s.waited < PATIENCE && (s.mood === "runs" || s.mood === "boards" || (s.mood === "rides" ? s.been < after : s.comes));

// --- At the haven ---------------------------------------------------------------------------------

/** One who is brought home, and one of their own who comes out to meet them. `on`: which aircraft stands there; `gate`: the middle of the gate, and the place before it. */
export interface Homecoming { /** How long they take to climb down (s). */ climbs: number; one: { w: Walker; mood: Mood; been: number }; kin: { w: Walker; mood: Mood; been: number }; side: 1 | -1; meet: { x: number; z: number }; gate: { x: number; z: number; atX: number; atZ: number } }
/** `table`: the middle of the table. */
export function comesHome(h: Hull, gate: Homecoming["gate"], world: Pick<Underfoot, "ground">): Homecoming {
  // On the side of the gate, some steps from the aircraft: whoever waits for them runs, and it is over before anybody has to wait for that. But never so near the hull that a wing hangs over them.
  const g = (gate.x - h.x) * Math.cos(h.heading) + (gate.z - h.z) * Math.sin(h.heading), side = g >= 0 ? 1 : -1, foot = footOf(h, side), l = Math.hypot(gate.x - foot.x, gate.z - foot.z) || 1, u = clamp(0.2, Math.min(0.8, 3.6 / l), 0.8);
  const one = newWalker(foot.x, foot.z, h.heading + (side > 0 ? -Math.PI / 2 : Math.PI / 2), world), kin = newWalker(gate.atX, gate.atZ, Math.atan2(gate.x - gate.atX, -(gate.z - gate.atZ)), world);
  return { climbs: h.climbs ?? CLIMBS, one: { w: one, mood: "leaves", been: 0 }, kin: { w: kin, mood: "goes", been: 0 }, side, meet: { x: foot.x + (gate.x - foot.x) * u, z: foot.z + (gate.z - foot.z) * u }, gate };
}
/** So long they hold each other, and so long they wave (s); and half as far apart as they stand then (m). */
const GREETS = 2.7, FAREWELL = 3.6, APART = 0.21, BESIDES = 0.40;
/** The last hand's breadth, without a step. */
const stay = (w: Walker, x: number, z: number, dt: number): void => { const k = Math.min(1, 4 * dt); w.x += (x - w.x) * k; w.z += (z - w.z) * k; };
/** One step of it. `h`: the aircraft that has brought them, for as long as it stands there. */
export function homeStep(c: Homecoming, h: Hull | null, eyes: { x: number; y: number; z: number }, world: Underfoot, table: readonly Solid[], dt: number): void {
  const { one, kin, meet, gate } = c, solids = h ? [...table, hullSolid(h)] : table; one.been += dt; kin.been += dt;
  const ux = gate.x - meet.x, uz = gate.z - meet.z, l = Math.hypot(ux, uz) || 1, ax = ux / l, az = uz / l;
  // (Before the gate they stand beside each other; from there on nothing is in their way any more.)
  const home = (p: { w: Walker; mood: Mood; been: number }, aside: number): void => {
    const { w } = p, in0 = Math.hypot(w.x - gate.x, w.z - gate.z) < 0.9 || Math.hypot(w.x - gate.atX, w.z - gate.atZ) < 2.4;
    if (goTo(w, in0 ? gate.atX : gate.x - az * aside, in0 ? gate.atZ : gate.z + ax * aside, false, world, in0 ? [] : solids, dt) < 0.6 && in0) become(p, "gone");
  };
  if (one.mood === "leaves") { one.w.t += dt; if (one.been >= c.climbs) become(one, "goes"); }
  else if (one.mood === "goes") { if (goTo(one.w, meet.x - ax * APART, meet.z - az * APART, true, world, solids, dt) < 0.12) { if (kin.mood === "greets") become(one, "greets"); else look(one.w, kin.w.x, kin.w.y + 1.6, kin.w.z, world, solids, 0); } }
  else if (one.mood === "greets") { stay(one.w, meet.x - ax * APART, meet.z - az * APART, dt); look(one.w, kin.w.x, kin.w.y + 1.6, kin.w.z, world, solids, dt); if (one.been > GREETS) become(one, "waves"); }
  else if (one.mood === "waves") { stay(one.w, meet.x - ax * BESIDES, meet.z - az * BESIDES, dt * 0.5); look(one.w, eyes.x, eyes.y, eyes.z, world, solids, dt, 3.2); if (one.been > FAREWELL) become(one, "home"); }
  else if (one.mood === "home") home(one, 0.5);
  if (kin.mood === "goes") { if (goTo(kin.w, meet.x + ax * APART, meet.z + az * APART, kin.been > 0.3, world, kin.been < 1.6 ? [] : solids, dt) < 0.12) become(kin, "greets"); }
  else if (kin.mood === "greets") { stay(kin.w, meet.x + ax * APART, meet.z + az * APART, dt); look(kin.w, one.w.x, one.w.y + 1.6, one.w.z, world, solids, dt); if (one.mood === "waves" && one.been > 0.5) become(kin, "waves"); }
  else if (kin.mood === "waves") { stay(kin.w, meet.x + ax * BESIDES, meet.z + az * BESIDES, dt * 0.5); look(kin.w, eyes.x, eyes.y, eyes.z, world, solids, dt); if (one.mood === "home" && one.been > 0.7) become(kin, "home"); }
  else if (kin.mood === "home") home(kin, -0.5);
}

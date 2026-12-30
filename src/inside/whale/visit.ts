// How a visit in the belly of the whale goes: three things hold one's aircraft fast and are done away with one by one; one thing may be taken along; then one climbs in, waits until the whale breathes, beats one's wings and is thrown out. Whoever is still in there when all is dark has been too long. Rules alone, no picture and no sound (tests/belly.test.ts); what
// is the same for all who are in there comes from the clock (clock.ts), and the clock from whoever knows the time (belly.ts): it is counted from the moment the whale swallowed somebody last.
import { clamp } from "../form";
import type { P3 } from "../form";
import type { Berth } from "../house";
import { BREATH, LASTS } from "./clock";
import { THINGS } from "./finds";
import { floorAt } from "./shape";

/** What holds it: a spar that has jammed itself against its shoulder, a crust of salt round one of its feet, and a rope round its tail with an anchor at the other end. */
export const HOLDS = ["spar", "salt", "rope"] as const; export type Hold = (typeof HOLDS)[number];
/** What one can take along, one of the two and no more: a strong part, or an old load. */
export type Thing = keyof typeof THINGS; export const PART: Thing = "part", LOAD: Thing = "load";
/** What somebody has in hand: one of the holds (0 to 2) of an aircraft (0 to 3: the seat of its pilot), or one of the things. */
export type Grip = { seat: number; hold: number } | { thing: Thing };
/** So long it takes to do away with one of the holds, for one alone (s); what of it goes again while nobody holds on (a share of a second); so long until something is out of the sand that has lain there. */
export const FREES = 3.6, SLIPS = 0.25, LIFTS = 1.6;
/** From one breath to the next, and to the first one (s); so many seconds sooner at most it comes up if somebody is loud, and never sooner than that after the last. */
export const GAP = 30, FIRST = 44, HASTE = 19, REST = 10;
/** So long the wings have to beat in its breath until one is thrown out (s); how long it takes to climb in. */
export const RISES = 1.3, CLIMBS = 1.6;

export interface Visit {
  /** Seconds since the whale swallowed somebody last. */ t: number;
  /** How far one has got with each of the holds, 0 to 1; all of them at 1: it is free. */ much: [number, number, number];
  /** What one has taken, and how far one has got with taking it. */ has: Thing | null; lifts: number;
  /** One sits in it; how far one has climbed in, 0 to 1. */ seated: boolean; in: number;
  /** When the whale breathed last (its own seconds; before it has: null), and how much sooner it will come up the next time (s). */ breathed: number | null; sooner: number;
  /** For how long the wings have beaten in this breath (s). */ beats: number;
  /** How it has ended. */ over: "thrown" | "late" | null;
}
export const newVisit = (): Visit => ({ t: 0, much: [0, 0, 0], has: null, lifts: 0, seated: false, in: 0, breathed: null, sooner: 0, beats: 0, over: null });
export const free = (v: Pick<Visit, "much">): boolean => v.much.every((m) => m >= 1);
export const heldBy = (v: Pick<Visit, "much">): number => v.much.filter((m) => m < 1).length;
/** When it breathes next. (Not any more once it goes down for good.) */
export const nextBreath = (v: Visit): number => v.breathed === null ? FIRST - v.sooner : v.breathed + Math.max(REST + BREATH, GAP - v.sooner);
/** So long ago this breath has begun (s); -1: it holds its breath. */
export const breathing = (v: Visit): number => v.breathed !== null && v.t >= v.breathed && v.t < v.breathed + BREATH ? v.t - v.breathed : -1;

export interface Doing {
  /** What one's own hands hold. */ grip: Grip | null; /** One's own seat. */ seat: number;
  /** So many friends hold on to each of one's own holds. */ helped: readonly [number, number, number];
  /** How hard one's own wings beat, 0 to 1; and how loud it is above, over its back. */ beat: number; loud: number;
  /** When, as a friend in there has it, it breathed last; null: they say nothing, or there is nobody. */ theirs: number | null;
  /** Whether there is something of the kind to be had at all. */ may(thing: Thing): boolean;
}
export type News = { what: "freed"; hold: number } | { what: "free" } | { what: "took"; thing: Thing } | { what: "breathes" } | { what: "over"; how: "thrown" | "late" };
/** On to the time `t`, `dt` seconds later than before. Tells what has happened. */
export function stepVisit(v: Visit, t: number, dt: number, d: Doing): News[] {
  const news: News[] = []; v.t = t; if (v.over || dt <= 0) return news;
  const mine = d.grip && "hold" in d.grip && d.grip.seat === d.seat ? d.grip.hold : -1, held = v.much.map((m, k) => (k === mine && m < 1 ? 1 : 0) + d.helped[k]);
  v.much.forEach((m, k) => { if (m >= 1) return; const next = clamp(m + (held[k] > 0 ? dt * held[k] / FREES : -SLIPS * dt), 0, 1); v.much[k] = next > 0.9999 ? 1 : next; if (v.much[k] >= 1) { news.push({ what: "freed", hold: k }); if (free(v)) news.push({ what: "free" }); } });
  const thing = d.grip && "thing" in d.grip && !v.has && d.may(d.grip.thing) ? d.grip.thing : null; v.lifts = thing ? v.lifts + dt / LIFTS : Math.max(0, v.lifts - 2 * dt); if (thing && v.lifts >= 1) { v.has = thing; v.lifts = 0; news.push({ what: "took", thing }); }
  // (Whoever sits in it and beats wakes it up as well as anybody above.)
  v.sooner = Math.min(HASTE, v.sooner + dt * Math.max(0.9 * d.loud, v.seated ? 1.6 * d.beat : 0)); v.in = clamp(v.in + (v.seated ? dt : -dt) / CLIMBS, 0, 1);
  const theirs = d.theirs !== null && d.theirs <= t && (v.breathed === null || d.theirs > v.breathed + 1) ? d.theirs : null, due = nextBreath(v); if (theirs !== null || t >= due && t < LASTS - BREATH) { v.breathed = theirs ?? Math.max(due, t - BREATH); v.sooner = 0; v.beats = 0; news.push({ what: "breathes" }); }
  const s = breathing(v); if (s >= 0 && v.seated && v.in >= 1 && free(v)) { /* (The light has to have fallen in, and the wind has to blow: before that nothing carries it.) */ if (s > 1.4 && d.beat > 0.3) v.beats += dt; } else v.beats = 0;
  if (v.beats >= RISES) { v.over = "thrown"; news.push({ what: "over", how: "thrown" }); } else if (t >= LASTS) { v.over = "late"; news.push({ what: "over", how: "late" }); }
  return news;
}

// --- Where all that is -------------------------------------------------------------------------------------------------------------------------------------
/** A place beside an aircraft: `round` radians from its nose to its right, `out` metres outside of the oval nobody walks into; and which way is out there. */
export function besideIt(b: Pick<Berth, "x" | "z" | "yaw" | "long" | "wide">, round: number, out: number): { x: number; z: number; nx: number; nz: number } {
  const c = Math.cos(round), s = Math.sin(round); let na = c / b.long, nb = s / b.wide; const l = Math.hypot(na, nb); na /= l; nb /= l; const a = c * b.long + na * out, r = s * b.wide + nb * out, S = Math.sin(b.yaw), C = Math.cos(b.yaw); return { x: b.x + a * S + r * C, z: b.z - a * C + r * S, nx: na * S + nb * C, nz: -na * C + nb * S };
}
/** Where on its round each of the holds lies (radians from the nose to the right), how far out (m), and how high over the floor one's hands take hold of it. */
export const LIES: Readonly<Record<Hold, { round: number; out: number; up: number }>> = { spar: { round: 0.95, out: 0.62, up: 1.05 }, salt: { round: -0.95, out: 0.12, up: 0.35 }, rope: { round: 2.62, out: 0.85, up: 0.40 } };
/** The same for one of the four places: in some of them all of it is the other way round. */
export const roundOf = (b: Pick<Berth, "hand">, k: number): number => LIES[HOLDS[k]].round * (b.hand ?? 1);
export const holdAt = (b: Berth, k: number): P3 => { const { out, up } = LIES[HOLDS[k]], { x, z } = besideIt(b, roundOf(b, k), out); return [x, floorAt(x, z) + up, z]; };
/** From how near one gets hold of one of them (m). */
const REACH = 1.3;
export interface Stands { x: number; y: number; z: number; yaw: number }
/** How well somebody who stands there reaches a place: how far off it is, or none: too far, or behind their back. */
function reaches(w: Stands, [x, , z]: P3, far: number): number { const dx = x - w.x, dz = z - w.z, d = Math.hypot(dx, dz); return d > far || d > 0.35 && (Math.sin(w.yaw) * dx - Math.cos(w.yaw) * dz) / d < 0.25 ? Infinity : d; }
/** What is within reach: the nearest of what still holds an aircraft (one's own or a friend's), or of what one can take. `others`: where friends' aircraft lie, and how far they have got with them. */
export function gripFrom(w: Stands, v: Visit, seat: number, own: Berth, others: readonly { seat: number; berth: Berth; much: readonly number[] }[], may: (thing: Thing) => boolean): Grip | null {
  let best: Grip | null = null, least = Infinity; const see = (far: number, g: Grip): void => { if (far < least) { least = far; best = g; } };
  if (own.long) v.much.forEach((m, k) => { if (m < 1) see(reaches(w, holdAt(own, k), REACH), { seat, hold: k }); }); for (const o of others) if (o.berth.long) o.much.forEach((m, k) => { if (m < 1) see(reaches(w, holdAt(o.berth, k), REACH) + 0.2, { seat: o.seat, hold: k }); });
  if (!v.has) for (const thing of [PART, LOAD]) if (may(thing)) see(reaches(w, THINGS[thing].at, THINGS[thing].reach), { thing }); return best;
}
/** One can climb in: it is free, and one stands beside it. */
export function mayBoard(w: Stands, v: Visit, b: Berth): boolean { if (!b.long || v.seated || !free(v)) return false; const s = Math.sin(b.yaw), c = Math.cos(b.yaw), dx = w.x - b.x, dz = w.z - b.z; return Math.hypot((dx * s - dz * c) / (b.long + 2.1), (dx * c + dz * s) / (b.wide + 2.1)) < 1; }

// --- For all who have to do with it ---------------------------------------------------------------------------------------------------------------------------
/** A friend who is in there as well: their seat in the group, how much room their aircraft takes, how far they have got with what holds it, what they hold on to, when it breathed last as they have it, and that they sit in it. */
export interface Mate { seat: number; prints: { long: number; wide: number; back: number }; much: [number, number, number]; grip: Grip | null; breathed: number | null; seated: boolean }
/** What a visit is, for the house, for what works in it (render/inside/works/whale.ts), for whoever walks (stay.ts) and for the game (belly.ts), which makes one for every time somebody is swallowed. */
export interface Whaled {
  /** One's own seat in the group; alone: 0. */ readonly seat: number; readonly visit: Visit; readonly mates: readonly Mate[];
  /** Where one stands and looks (stay.ts says so before every step); null: one's eyes are still shut. */ me: Stands | null;
  /** What is within one's reach just now. */ grip: Grip | null;
  /** The time in there after `dt` more seconds (s, since the whale swallowed somebody last); never before one's eyes are open. */ time(dt: number): number;
  may(thing: Thing): boolean; /** One's wings, and what is to be heard from above. */ beat(): number; loud(): number;
  /** Where the end of an aircraft, one of its feet and its shoulder are, for what is tied to them (render/inside/guests.ts), those on its right or (`hand` -1) on its left; false: it is not there. */ ends?(seat: number, what: "tail" | "foot" | "shoulder", out: { x: number; y: number; z: number }, hand?: number): boolean;
}
/** A visit of one alone, whose time simply goes by. */
export function lonely(more: Partial<Whaled> = {}): Whaled { const visit = newVisit(); return { seat: 0, visit, mates: [], me: null, grip: null, time: (dt) => visit.t + dt, may: () => true, beat: () => 0, loud: () => 0, ...more }; }
/** Where one's eyes go once one sits in it: behind its tail and a little to one side, so that the light falls before its nose; and what they look at. It never is in a wall: the nave is open there. */
export function behindIt(b: Berth): { eye: P3; look: P3 } {
  const s = Math.sin(b.yaw), c = Math.cos(b.yaw), z = (far: number): number => b.z + c * far, most = 18.6; let far = b.long + 3.6; while (Math.abs(z(far)) > most && far > 0.5) far -= 0.1;
  // (Right before one of the ends there is no room behind it: then one looks from above its tail.)
  const near = clamp((b.long + 3.6 - far) / 3.6, 0, 1), aside = 0.9 * (1 - near), x = b.x - s * far + c * aside; return { eye: [x, floorAt(x, z(far)) + 2.3 + 1.5 * near, z(far) + s * aside], look: [b.x + s * 2.2, 2.9, b.z - c * 2.2] };
}

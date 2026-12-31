// A flare goes up to one side of the way: somebody is stranded there, or a load has been lost, or it is a trap. Which it is, and where, follows from the journey's seed, the leg and
// the land, so that it is the same for everybody who flies this way. And the trap itself: two raiders who lie in wait and come out of the sun. No picture in here.
import type { Flight } from "../flight/flight";
import { height } from "../world/dunes";
import { rand2 } from "../world/noise";
import type { Near } from "../world/rocks";
import { become, tell, type Hunter } from "./hunt";
import type { Raid, Raider } from "./raiders";
import { along, lineOf, placesAlong, right, seeking, type By, type Line } from "./rescue";

export interface Call {
  kind: "stranded" | "load" | "trap";
  x: number; z: number; by: By;
}
interface At { x: number; z: number }

/** On so many of all legs somebody calls; of these it is a lost load so often, and, where there can be one, a trap. */
export const CALLS = 0.36, LOADS = 0.3, TRAPS = 0.4;
/** From this leg on there are traps, and only on ways that one knows to be dangerous. */
export const TRAPPED = 4;
/** So far aside it can be (m). */
export const OFF = [450, 1500] as const;

/** What somebody is worth who is brought home, more the farther out one is. (Where the way itself is about them, it says so itself.) */
export const worthOf = (leg: number): number => 300 + 60 * Math.min(12, leg);

/** What calls one aside on a leg, or null. `camp`: where somebody waits already whom one has set out to fetch: one has only one seat, so nobody else is stranded then. */
export function callOn(...told: Parameters<typeof calling>): Call | null { const work = calling(...told); for (;;) { const r = work.next(); if (r.done) return r.value; } }
/** The same in small steps. (What lies beside the way has to be known already: see `lookBeside`.) */
export function* calling(seed: number, leg: number, from: At, to: At, danger: 0 | 1 | 2, camp: At | null = null): Generator<undefined, Call | null> {
  // (The first leg of a journey is as it always was.)
  if (leg < 2 || rand2(seed, leg, 651) >= CALLS) return null;
  const luck = rand2(seed, leg, 652), way = lineOf(from, to);
  if (danger > 0 && leg >= TRAPPED && luck < TRAPS) { const t = bait(seed, leg, way, camp); if (t) return { kind: "trap", by: "wreck", ...t }; }
  const c = yield* seeking(seed, leg, from, to, danger, OFF, 1, camp); if (!c) return null;
  return { kind: camp || luck > 1 - LOADS ? "load" : "stranded", ...c };
}
/** A trap needs a wreck that lies there anyhow: a crashed courier, which nobody has come down with today. */
function bait(seed: number, leg: number, way: Line, camp: At | null): At | null {
  const all = placesAlong(way, OFF[1]).filter((p) => { const u = along(way, p), off = Math.abs(right(way, p)); return p.kind === "courier" && u > way.l * 0.28 && u < way.l * 0.78 && off > 200 && !(camp && Math.hypot(p.x - camp.x, p.z - camp.z) < 1200); });
  const p = all[Math.floor(rand2(seed, leg, 653) * all.length)]; return p ? { x: p.x, z: p.z } : null;
}
/** When it goes up: as soon as somebody has come so near that they see it to one side of what lies before them. */
export const goesUp = (c: At, way: Line, f: At): boolean => along(way, c) - along(way, f) < 1500 && Math.hypot(c.x - f.x, c.z - f.z) < 2300;

/** How a flare flies that is shot up: so high over where it was lit (m), after so many seconds; and how long it burns up there until it is out (s). It climbs as its powder burns and sinks under its little shroud. */
export const SHINES = 52;
export function flies(t: number): number { const u = Math.min(1, t / 6.5); return Math.max(0, 150 * (1 - (1 - u) ** 2) - 2.7 * Math.max(0, t - 6.5)); }

// --- The trap -------------------------------------------------------------------------------------

/** So near the wreck and so low (m), or on foot so near, and it shuts. */
const SHUTS = 240, LOW = 40, FOOT = 130;
/** From so far away they come (m), and so long they know where their prey is, whatever it does (s): they have watched it come down. */
const COMES = 1250, KNOWS = 17;
/** For so long one looks to where they come from as it shuts, and after so long the second horn answers the first (s). Both are heard as if they were no farther off than this (m): one is meant to start. */
export const STARTLES = 2.3; const ANSWERS = 0.75, HEARD = 210;
export interface Trap { x: number; z: number; /** For how long it has been shut (s); -1: it lies open. */ shut: number }

const lurking = new WeakSet<Raider>();
/** Somebody of this raid lies in wait still: one hears and sees nothing of them. */
export const lurks = (raid: Raid): boolean => raid.raiders.some((r) => lurking.has(r));
/** The raiders of a leg lie in wait at a wreck instead of circling over a rock. (Nothing moves them until it shuts: neither whoever climbs out near by, nor the end of the leg.) */
export function lay(raid: Raid, at: At): Trap {
  const y = height(at.x, at.z);
  for (const r of raid.raiders) { const h = r as Hunter; lurking.add(r); h.done = true; Object.assign(h.f, { x: at.x, y: y - 60, z: at.z, vx: 0, vy: 0, vz: 0 }); Object.assign(h.last, h.f); Object.assign(h.home, { x: at.x, y: y + 60, z: at.z }); }
  return { x: at.x, z: at.z, shut: -1 };
}
/** One step of it. `f`: the pilot, `foot`: where they stand if they have climbed out, `sun`: where the light comes from (a unit). True when it shuts in this very step. */
export function trapStep(trap: Trap, raid: Raid, f: Flight, foot: At | null, sun: { x: number; y: number; z: number }, dt: number): boolean {
  if (trap.shut < 0) {
    const far = (q: At): number => Math.hypot(q.x - trap.x, q.z - trap.z), caught = (q: Flight): boolean => !q.crashed && far(q) < SHUTS && (q.onSand || q.above < LOW);
    // (With friends whoever comes too near shuts it for all; the game that moves the raiders sees to it.)
    const prey = caught(f) || foot && far(foot) < FOOT ? f : raid.pack?.others.find(caught); if (!prey) return false;
    trap.shut = 0; raid.raiders.forEach((r, i) => { if (lurking.has(r) && !r.told) rises(raid, r as Hunter, i, trap, prey, foot !== null && prey === f, sun); lurking.delete(r); });
    return true;
  }
  if (trap.shut < ANSWERS && trap.shut + dt >= ANSWERS && raid.raiders[1] && !raid.raiders[1].done) horn(raid, "horn", raid.raiders[1].f, f); trap.shut += dt;
  // They have seen it come down, and know where it is, until they are over it; but nobody knows where somebody has gone who has climbed out.
  if (trap.shut < KNOWS && raid.stirs === null) for (const r of raid.raiders) { const h = r as Hunter; if (h.done || h.told || h.loose || h.mood !== "comes" || Math.hypot(f.x - trap.x, f.z - trap.z) > 2 * SHUTS) continue; h.sure = 1; h.ago = 0; h.x = f.x; h.y = f.y; h.z = f.z; h.vx = f.vx; h.vy = f.vy; h.vz = f.vz; }
  return false;
}
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** Out of the sun, one a little behind the other, already on their way down. */
function rises(raid: Raid, h: Hunter, i: number, at: At, f: Flight, foot: boolean, sun: { x: number; y: number; z: number }): void {
  const flat = Math.hypot(sun.x, sun.z) || 1, ux = sun.x / flat, uz = sun.z / flat, far = COMES + 130 * i, side = i ? 80 : -40, x = at.x + ux * far - uz * side, z = at.z + uz * far + ux * side, sand = height(x, z);
  let y = Math.max(sand, height(at.x, at.z)) + Math.min(420, Math.max(190, far * Math.max(0, sun.y) / flat)) + 30 * i; h.eyes.follow(x, z); for (let k = 0; k < 6 && h.eyes.nearest(x, y, z, near).d < 45; k++) y += 60;
  const to = Math.atan2(at.x - x, -(at.z - z)), v = 74, e = h.f;
  Object.assign(e, { x, y, z, vx: Math.sin(to) * v, vy: -12, vz: -Math.cos(to) * v, heading: to, pitch: -0.15, roll: 0, headingRate: 0, pitchRate: 0, rollRate: 0, onSand: false, rest: 0, crashed: false, speed: v, above: y - sand, t: f.t, strain: 0, seized: false }); Object.assign(h.last, e);
  Object.assign(h, { done: false, woken: true, hunted: true, counted: false, horn: true, x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, ago: 0, sure: 1, since: 0, all: 0, enough: false, losses: 0, walled: 0, clear: 0, look: 0.05 * i, floor: y - 100, reload: 3 + 2.5 * i, pass: "stoop", gone: 0, least: 1e9, soon: -9, fresh: true } satisfies Partial<Hunter>);
  // (Whoever is on foot already has been seen going there: they look for them round the wreck.)
  if (foot) { h.sure = 0.3; become(h, "searches"); h.been = -24; } else become(h, "comes");
  if (!i) horn(raid, "seen", e, f);
}
/** A horn, from where they are, but near enough to go through one. */
function horn(raid: Raid, type: "seen" | "horn", e: { x: number; y: number; z: number }, f: Flight): void { const k = Math.min(1, HEARD / Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z)); tell(raid, type, { x: f.x + (e.x - f.x) * k, y: f.y + (e.y - f.y) * k, z: f.z + (e.z - f.z) * k }, 1); }

// Out of the aircraft and into it again, and what one can do in between by holding on. No picture in here.
import type { Flight } from "../flight/flight";
import { newWalker, oval, type Solid, type Walker } from "../walk/walker";
import type { World } from "../core/types";
import { sore, type Wounds } from "./wounds";

/** The storm waits a little for somebody on foot: this share of its pace. */
export const WAITS = 0.25;
/** Caught by it in the open, one has this long (s). */
export const LASTS = 20;
/** Seconds to mend a place. */
export const MENDS = 4.2;
/** From this near one can reach something (m), and it must lie this close to where one looks (cosine). */
const REACH = 2.7, BEFORE = 0.86;

export type DeedKind = "cloth" | "rib" | "cable" | "take" | "stow" | "tie" | "dig";
export interface Deed { kind: DeedKind; /** Which one of its kind. */ which: number; need: number; /** False: one sees it, but lacks what it takes. */ able: boolean }
/** A thing one could turn to: where it is, and how near it is to the middle of the view. */
export interface Chance extends Deed { x: number; y: number; z: number; /** How far one can be, and how far off one may look (cosine), where that is not the same for all. */ reach?: number; wide?: number }

export interface Outline { long: number; wide: number; back: number }
export interface Afoot {
  walker: Walker;
  /** What lies in the ring, and how much of it is done. */
  deed: Deed | null; done: number;
  /** Everything solid. Things that come later (places) add theirs. */
  solids: Solid[];
  /** How long the storm has had hold of one (s). */
  caught: number;
}

/** Whether it stands still enough on open sand to climb out. Not on a haven's table: there one is a guest and stays with the aircraft. */
export function canLeave(f: Flight, table: number): boolean { return f.onSand && !f.crashed && f.rest > 0.9 && table > 60; }

/** Beside the left shoulder, looking past the nose to where one was flying. */
export function leave(f: Flight, outline: Outline, world: Pick<World, "ground">): Afoot {
  const s = Math.sin(f.heading), c = Math.cos(f.heading), aside = -(outline.wide + 1.5), ahead = outline.long * 0.25 - outline.back;
  const w = newWalker(f.x + c * aside + s * ahead, f.z + s * aside - c * ahead, f.heading + 0.62, world);
  w.pitch = 0.04;
  // (The oval lies where the hull is, which is not where the flight counts from.)
  const hull: Solid = (at) => oval(at, f.x - s * outline.back, f.z + c * outline.back, f.heading, outline.long, outline.wide);
  return { walker: w, deed: null, done: 0, solids: [hull], caught: 0 };
}

/** Of all chances the one that is near enough and closest to where one looks. */
export function choose(a: Afoot, eyes: number, chances: readonly Chance[]): Chance | null {
  const { walker: w } = a, cp = Math.cos(w.pitch), lx = Math.sin(w.yaw) * cp, ly = Math.sin(w.pitch), lz = -Math.cos(w.yaw) * cp;
  let best: Chance | null = null, most = 0;
  for (const q of chances) {
    const dx = q.x - w.x, dy = q.y - w.y - eyes, dz = q.z - w.z, d = Math.hypot(dx, dy, dz) || 1e-6, on = (dx * lx + dy * ly + dz * lz) / d;
    // (What one is busy with already is let go of less easily.)
    const busy = a.deed && a.done > 0 && a.deed.kind === q.kind && a.deed.which === q.which ? 1 : 0;
    if (d > (q.reach ?? REACH) + 0.5 * busy || on < (q.wide ?? BEFORE) - 0.12 * busy) continue;
    const good = on + 0.15 * busy - 0.02 * d;
    if (good > most) { most = good; best = q; }
  }
  return best;
}
/** One step of holding on. Gives back the deed that has just been finished. */
export function hold(a: Afoot, now: Chance | null, held: boolean, dt: number): Deed | null {
  if (!now) { a.deed = null; a.done = 0; return null; }
  if (!a.deed || a.deed.kind !== now.kind || a.deed.which !== now.which) a.done = 0;
  a.deed = now;
  if (!now.able) { a.done = 0; return null; }
  a.done = held ? a.done + dt / now.need : Math.max(0, a.done - 1.5 * dt);
  if (a.done < 1) return null;
  a.done = 0; a.deed = null;
  return now;
}
/** Places that want mending, as chances. `where` puts one of them into the world. */
export function sores(w: Wounds, kinds: readonly { kind: "cloth" | "rib" | "cable" }[], where: (k: number, out: Chance) => void, spares: number, out: Chance[]): void {
  kinds.forEach(({ kind }, k) => { if (!sore(w, k)) return; const c: Chance = { kind, which: k, need: MENDS * (0.6 + 0.4 * w.at[k]), able: spares > 0, x: 0, y: 0, z: 0 }; where(k, c); out.push(c); });
}

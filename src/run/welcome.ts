// Whoever waits at the haven for the animal one brings: they stand on the table and wave as one comes, run to where one has landed, hold out their hands, and it leaps out of its basket into their arms;
// and so they carry it home. Walked with the same legs as everybody (src/walk/walker.ts). No picture in here.
import { newWalker, type Solid, type Underfoot, type Walker } from "../walk/walker";
import { footOf, goTo, hullSolid, look, type Hull } from "./stranded";

export type Mood = "waits" | "runs" | "calls" | "takes" | "holds" | "home" | "gone";
/** The way in: the middle of the gate, and the place behind it. */
export interface Door { x: number; z: number; atX: number; atZ: number }
export interface Welcome { readonly w: Walker; mood: Mood; /** For how long (s). */ been: number; side: 1 | -1; readonly door: Door }

/** They stand so far from the gate towards the middle of the table (m): not where one comes down. */
const OUT = 7;
/** It smells their hand; it leaps; they stand there with it (s). */
export const CALLS = 1.7, LEAPS = 0.75, HOLDS = 3.6;
/** With it they step back from under the wing (m, s). */
const BACK = 2.2, STEPS = 1.3;
const become = (c: Welcome, mood: Mood): void => { c.mood = mood; c.been = 0; };

export function welcomeAt(door: Door, middle: { x: number; z: number }, world: Pick<Underfoot, "ground">): Welcome {
  const dx = middle.x - door.x, dz = middle.z - door.z, l = Math.hypot(dx, dz) || 1; return { w: newWalker(door.x + dx / l * OUT, door.z + dz / l * OUT, Math.atan2(dx, -dz), world), mood: "waits", been: 0, side: 1, door };
}
/** One step. `h`: the aircraft, as long as the animal is on it; `eyes`: where it is. */
export function welcomeStep(c: Welcome, h: Hull | null, eyes: { x: number; y: number; z: number }, world: Underfoot, table: readonly Solid[], dt: number): void {
  const { w, door } = c, solids = h ? [...table, hullSolid(h)] : table; c.been += dt;
  switch (c.mood) {
    case "waits": if (h?.stands) { c.side = (w.x - h.x) * Math.cos(h.heading) + (w.z - h.z) * Math.sin(h.heading) >= 0 ? 1 : -1; become(c, "runs"); } else look(w, eyes.x, eyes.y, eyes.z, world, solids, dt); break;
    case "runs": {
      if (!h) { become(c, "home"); break; } const to = footOf(h, c.side); if (goTo(w, to.x, to.z, true, world, solids, dt) < 0.35 && w.pace < 1.6) { become(c, "calls"); break; }
      if (c.been > 14) { c.side = c.side > 0 ? -1 : 1; c.been = 0; } break;
    }
    case "calls": case "takes": if (!h) { become(c, "home"); break; } look(w, h.hip.x, w.y + 1.4, h.hip.z, world, solids, dt, 4); if (c.mood === "calls" ? c.been > CALLS : c.been > LEAPS) become(c, c.mood === "calls" ? "takes" : "holds"); break;
    case "holds": if (h && c.been < STEPS) { const x = w.x - h.x, z = w.z - h.z, l = Math.hypot(x, z) || 1; goTo(w, w.x + x / l * BACK, w.z + z / l * BACK, false, world, solids, dt); break; } look(w, eyes.x, eyes.y + 0.6, eyes.z, world, solids, dt); if (c.been > HOLDS) become(c, "home"); break;
    case "home": { const in0 = Math.hypot(w.x - door.x, w.z - door.z) < 0.9 || Math.hypot(w.x - door.atX, w.z - door.atZ) < 2.4; if (goTo(w, in0 ? door.atX : door.x, in0 ? door.atZ : door.z, false, world, in0 ? [] : solids, dt) < 0.6 && in0) become(c, "gone"); break; }
    case "gone": break;
  }
}
/** How far it is in their arms: 0 in its basket, 1 with them. */
export const inArms = (c: Welcome | null): number => !c ? 0 : c.mood === "takes" ? Math.min(1, c.been / LEAPS) : c.mood === "holds" || c.mood === "home" || c.mood === "gone" ? 1 : 0;

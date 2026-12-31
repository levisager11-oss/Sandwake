// Whoever waits at the haven for the animal one brings: they stand on the table and wave as one comes, run to where one has landed, draw its basket down from the back of the aircraft, let it smell their hand,
// lift it out and lay it across their shoulders; they stroke it, turn to whoever has brought it and lift a hand, and carry it home. Walked with the same legs as everybody (src/walk/walker.ts). No picture in
// here: how the kid is carried stands in render/calf/carry.ts.
import { newWalker, type Solid, type Underfoot, type Walker } from "../walk/walker";
import { goTo, hullSolid, look, type Hull } from "./stranded";

export type Mood = "waits" | "runs" | "draws" | "greets" | "lifts" | "strokes" | "bids" | "home" | "gone";
/** The way in: the middle of the gate, and the place behind it. */
export interface Door { x: number; z: number; atX: number; atZ: number }
export interface Welcome {
  readonly w: Walker; mood: Mood; /** For how long (s). */ been: number; side: 1 | -1; readonly door: Door;
  /** The animal has been frightened: it takes a little longer until it trusts them, and it struggles once. */ fears: boolean;
  /** They have it. */ has: boolean; /** Where they began to run. */ from: { x: number; z: number };
}

/** They stand so far from the gate towards the middle of the table (m): not where one comes down. */
const OUT = 7;
/** The basket comes down; it smells their hand, and longer if it is afraid; it is lifted out and across their shoulders; it is stroked, and longer if it is afraid; they lift a hand (s). */
export const DRAWS = 1.6, GREETS = 1.5, LIFTS = 2.9, STROKES = 2.0, BIDS = 2.4, FEARS = 1.2;
/** Between the hull and the basket, and between the basket and their belt (m). */
const APART = 0.10, BEFORE = 0.27;
const smooth = (x: number): number => { const t = Math.min(1, Math.max(0, x)); return t * t * (3 - 2 * t); };
const become = (c: Welcome, mood: Mood): void => { c.mood = mood; c.been = 0; };

export function welcomeAt(door: Door, middle: { x: number; z: number }, world: Pick<Underfoot, "ground">): Welcome {
  const dx = middle.x - door.x, dz = middle.z - door.z, l = Math.hypot(dx, dz) || 1, x = door.x + dx / l * OUT, z = door.z + dz / l * OUT; return { w: newWalker(x, z, Math.atan2(dx, -dz), world), mood: "waits", been: 0, side: 1, door, fears: false, has: false, from: { x, z } };
}
/** Where the basket hangs once it is down, beside the hull (its `hip`: where it stood on it), and where one stands before it. `half`: half as wide as it is (m). */
export function basketBy(h: Hull, side: number, half: number): { x: number; z: number; atX: number; atZ: number } {
  const s = Math.sin(h.heading), c = Math.cos(h.heading), a = (h.hip.x - h.x) * s - (h.hip.z - h.z) * c, far = Math.min(0.9, Math.abs(a + h.back) / h.long), out = h.wide * Math.sqrt(1 - far * far) + APART + half, there = (d: number): [number, number] => [h.x + s * a + c * d * side, h.z - c * a + s * d * side], [x, z] = there(out), [atX, atZ] = there(out + Math.max(0.70, half + BEFORE));
  return { x, z, atX, atZ };
}
/** One step. `h`: the aircraft, as long as its basket is on it; `eyes`: where one is, or where one looks from. */
export function welcomeStep(c: Welcome, h: Hull | null, eyes: { x: number; y: number; z: number }, half: number, world: Underfoot, table: readonly Solid[], dt: number): void {
  const { w, door } = c, solids = h ? [...table, hullSolid(h)] : table, b = h && basketBy(h, c.side, half); c.been += dt; if (!h && c.mood !== "waits" && c.mood !== "gone") { if (c.mood !== "home") become(c, "home"); }
  /** Before the basket, looking at it. */
  const before = (): void => { const k = Math.min(1, 5 * dt); w.x += (b!.atX - w.x) * k; w.z += (b!.atZ - w.z) * k; look(w, b!.x, w.y + 1.1, b!.z, world, solids, dt, 4); };
  switch (c.mood) {
    case "waits": if (h?.stands) { c.side = (w.x - h.x) * Math.cos(h.heading) + (w.z - h.z) * Math.sin(h.heading) >= 0 ? 1 : -1; c.from = { x: w.x, z: w.z }; become(c, "runs"); } else look(w, eyes.x, eyes.y, eyes.z, world, solids, dt); break;
    case "runs": if (goTo(w, b!.atX, b!.atZ, true, world, solids, dt) < 0.25 && w.pace < 1.6) { become(c, "draws"); break; } if (c.been > 14) { c.side = c.side > 0 ? -1 : 1; c.been = 0; } break;
    case "draws": before(); if (c.been > DRAWS) become(c, "greets"); break;
    case "greets": before(); if (c.been > GREETS + (c.fears ? FEARS : 0)) { c.has = true; become(c, "lifts"); } break;
    case "lifts": before(); if (c.been > LIFTS) become(c, "strokes"); break;
    case "strokes": look(w, eyes.x, w.y + 1.5, eyes.z, world, solids, dt, 0.9); if (c.been > STROKES + (c.fears ? FEARS : 0)) become(c, "bids"); break;
    case "bids": look(w, eyes.x, eyes.y, eyes.z, world, solids, dt); if (c.been > BIDS) become(c, "home"); break;
    case "home": {
      const in0 = Math.hypot(w.x - door.x, w.z - door.z) < 0.9 || Math.hypot(w.x - door.atX, w.z - door.atZ) < 2.4, off = Math.atan2(door.x - w.x, w.z - door.z) - w.yaw;
      // (With something on one's shoulders one turns round first, and then goes.)
      if (c.has && c.been < 2 && w.pace < 0.3 && Math.cos(off) < 0.92) { look(w, door.x, w.y + 1.5, door.z, world, solids, dt, 2.2); break; }
      // (And not as fast as without: they are told of a place a step ahead, and do not hurry there. They begin with the one foot already on its way, or the other one would be left far behind them.)
      if (c.has && w.pace < 0.02) w.gait = 0.28;
      const x = in0 ? door.atX : door.x, z = in0 ? door.atZ : door.z, l = Math.hypot(x - w.x, z - w.z) || 1, k = c.has ? Math.min(1, Math.min(0.46, 0.12 + 0.3 * w.pace) / l) : 1;
      goTo(w, w.x + (x - w.x) * k, w.z + (z - w.z) * k, false, world, in0 ? [] : solids, dt); if (in0 && Math.hypot(x - w.x, z - w.z) < 0.6) become(c, "gone"); break;
    }
    case "gone": break;
  }
}
const AFTER: readonly Mood[] = ["waits", "runs", "draws", "greets", "lifts", "strokes", "bids", "home", "gone"], past = (c: Welcome, mood: Mood): boolean => AFTER.indexOf(c.mood) > AFTER.indexOf(mood);
/** How far the basket is down: 0 on the back of the aircraft, 1 before them. */
export const letDown = (c: Welcome | null): number => !c ? 0 : c.mood === "draws" ? Math.min(1, c.been / DRAWS) : past(c, "draws") && (c.has || c.mood !== "home" && c.mood !== "gone") ? 1 : 0;
/** How far the animal is out of it: 0 in its basket, 1 on their shoulders. */
export const lifted = (c: Welcome | null): number => !c ? 0 : c.mood === "lifts" ? Math.min(1, c.been / LIFTS) : c.has ? 1 : 0;

// The six ways in which an aircraft lies out there, as they are drawn. (Where each of them is solid, and what lies
// beside it to be taken, stands in world/couriers.ts under the same names.)
import { LAPS as HERON } from "../craft/heron/hull";
import { LAPS as LAMMER } from "../craft/lammer/hull";
import { LAPS as SHRIKE } from "../craft/shrike/hull";
import { LAPS as SWIFT } from "../craft/swift/hull";
import { WHOLE, type Point } from "./mould";
import { plates, tatters, type Piece, type Seam } from "./wreck";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** A ragged way round a hull where it broke: metres past z, more at some places than at others. */
const jag = (a: number, seed: number): number => 0.22 * Math.sin(a * 2 + seed * 9) + 0.13 * Math.sin(a * 5 + seed * 31) + 0.07 * Math.sin(a * 11 + seed * 57);
export const ends = (from: number, to: number, seed: number) => (z: number, a: number): number => Math.min(from > -50 ? z - from - jag(a, seed) : WHOLE, to < 50 ? to - z + jag(a, seed + 1) : WHOLE);
/** Bends the hull downwards behind (or before) a place: its back is broken there. */
const sagAt = (z0: number, by: number, over: number) => (p: Point): void => {
  const t = clamp((p.z - z0) / over, 0, 1), a = by * t * t * (3 - 2 * t);
  if (a === 0) return;
  const c = Math.cos(a), s = Math.sin(a), y = p.y, z = p.z - z0, n = p.ny;
  p.y = y * c - z * s; p.z = z0 + y * s + z * c; p.ny = n * c - p.nz * s; p.nz = n * s + p.nz * c;
};
/** Only the panels that `keep` says are there at all. */
const some = (sail: (s: Seam) => number, keep: (s: Seam) => boolean) => (s: Seam): number => keep(s) ? sail(s) : -1;

/** All pieces of an arrangement. `d`: dice of the place, 0 to 1. */
export function piecesOf(name: string, seed: number, age: number): Piece[] {
  const torn = (much: number, span?: number) => tatters(seed, much, span);
  if (name === "sail") {
    // On its left side; the right wing stands up against the sky with what is left of its sail.
    const lie = { x: 0, z: 0, up: 0.12, heading: 0, pitch: -0.09, roll: -1.30 }, hull = plates(seed, HERON, 0.2, (z, a) => a > 0.6 && z > -0.6 && z < 1.2 ? 0.25 : 0);
    return [
      { groups: ["hull", "head", "right", "left", "legs"], lie, hull, ends: ends(-99, 2.35, seed), glass: 0.4, sag: 0.18,
        hold: { right: { fold: 0.10, flap: 0.16, sweep: 0.12, hand: 0.25, billow: 0.9 }, left: { fold: 0.55, flap: -0.5, sweep: 0.2 }, legs: 0.55, head: [0.22, -0.18, 0] },
        cloth: torn(0.62), frames: { from: -2.4, to: 2.2, step: 0.42 } },
      // The tail has come off and lies behind, spread out like a hand of cards.
      { groups: ["tail", "hull"], trunk: true, lie: { x: 1.1, z: 1.3, up: 0.12, heading: 0.5, pitch: 0.10, roll: 0.5 }, ends: ends(2.45, 99, seed + 2), hold: { tail: [0.75, 0.1, 0] }, cloth: torn(0.7, 1.2), frames: { from: 2.55, to: 3.4, step: 0.42 } },
    ];
  }
  if (name === "dart") {
    // Nose down in the sand up to its shoulders; the forked tail in the air.
    const lie = { x: 0, z: 0, up: 0.55, heading: 0.2, pitch: -1.13, roll: 0.35 };
    return [
      { groups: ["hull", "right", "tail", "legs"], lie, hull: plates(seed, SWIFT, 0.18), sag: 0.15,
        hold: { right: { fold: 0.32, flap: 0.5, sweep: 0.3, hand: 0.2, billow: 0.4 }, tail: [0.55, 0.12, 0.2], legs: 0.25 }, cloth: torn(0.55, 1.4), frames: { from: -1.0, to: 1.95, step: 0.3 } },
      { groups: ["left"], lie: { x: -2.6, z: 1.9, up: -0.02, heading: 1.9, pitch: 0.12, roll: -0.15 }, hold: { left: { fold: 0.22, flap: 0.1, billow: 0.2 } }, cloth: torn(0.6, 1.4) },
    ];
  }
  if (name === "ribs") {
    // Older than anybody remembers: frames like the ribs of a whale, and one arm of a wing with its fingers spread.
    const lie = { x: 0, z: 0, up: 0.88, heading: 0, pitch: 0.0, roll: 0.14 }, laps = [...LAMMER, 3.1], broke = ends(-3.25, 3.1, seed);
    return [
      { groups: ["hull", "right"], lie, 
        // (What was lashed to its back has long fallen down.)
        ends: (z, a) => Math.abs(a) < 1.3 && Math.abs(z) > 0.85 ? -1 : broke(z, a), hull: plates(seed, laps, 0.86, (_, a) => Math.abs(a) < 1.45 ? 1 : 0), sag: 0.3,
        hold: { right: { fold: 0.16, flap: 0.88, sweep: -0.2, hand: 0.45, billow: 0.3 } }, cloth: some(torn(0.95, 4), (s) => s.part !== "feather" && s.p < 3),
        rib: (_, r) => r === 2 ? 0.55 : r === 7 ? 0.38 : r === 9 ? 0.8 : 1,
        // (Hardly one frame is still closed over the back: they stand like the ribs of a whale.)
        frames: { from: -3.3, to: 3.05, step: 0.64, wood: true, open: true, round: (k) => k % 4 === 1 ? [-Math.PI, Math.PI] : [0.25 + 1.15 * Math.abs(Math.sin(k * 2.7 + seed * 9)), 2 * Math.PI - 0.25 - 1.3 * Math.abs(Math.sin(k * 1.9 + seed * 5))] } },
    ];
  }
  if (name === "trail") {
    // It came in fast: the front half slid on, the rear one stayed behind and rolled over.
    return [
      { groups: ["hull", "head", "right", "left"], lie: { x: 0, z: -1.0, up: 0.62, heading: 0.12, pitch: -0.07, roll: 0.24 }, ends: ends(-99, 0.75, seed), hull: plates(seed, SHRIKE, 0.12), glass: 0.65, sag: 0.1,
        hold: { right: { fold: 0.12, flap: 0.55, sweep: 0.1, hand: 0.1, billow: 0.3 }, left: { fold: 0.4, flap: 0.02 }, head: [-0.1, -0.12, 0.1], snapped: -1 }, cloth: torn(0.4, 2.4), rib: (side, r) => side && r === 2 ? 0.5 : 1, frames: { from: -2.2, to: 0.7, step: 0.36 } },
      { groups: ["hull", "tail"], trunk: true, lie: { x: 2.6, z: 4.7, up: 0.16, heading: 1.15, pitch: 0.10, roll: 2.2 }, ends: ends(0.95, 99, seed + 3), hull: plates(seed + 0.4, SHRIKE, 0.2), hold: { tail: [0.35, 0.25, 0.1] }, cloth: torn(0.55, 1.5), frames: { from: 1.05, to: 2.3, step: 0.36 } },
    ];
  }
  if (name === "back") {
    // On its back like a dead bird, both feet in the air.
    const lie = { x: 0, z: 0, up: -0.12, heading: 0, pitch: 0.06, roll: Math.PI - 0.18 };
    return [
      { groups: ["hull", "head", "right", "left", "legs", "tail"], lie, ends: ends(-3.3, 99, seed), hull: plates(seed, HERON, 0.42), sag: 0.25,
        hold: { right: { fold: 0.08, flap: 0.02, sweep: 0.15, hand: 0.1, billow: -0.4 }, left: { fold: 0.3, flap: 0.12, sweep: 0.3, billow: -0.4 }, legs: 0.72, tail: [0.6, -0.1, 0] }, cloth: torn(0.8), rib: (side, r) => side ? r === 4 ? 0.45 : 1 : r === 3 ? 0.62 : 1, frames: { from: -2.9, to: 3.3, step: 0.42 } },
    ];
  }
  // "tent": it came down well, and never got up again. One wing still stands like a roof, propped up on its wrist.
  return [
    { groups: ["hull", "head", "right", "left", "tail"], lie: { x: 0, z: 0, up: 0.95, heading: 0, pitch: 0.04, roll: -0.15 }, hull: plates(seed, LAMMER, 0.10 + 0.2 * age), glass: 0.5, sag: 0.35,
      hold: { right: { fold: 0.30, flap: 0.16, sweep: 0.0, hand: -0.75, billow: 0.1 }, left: { fold: 0.4, flap: -0.45, sweep: 0.2 }, head: [0.15, -0.1, 0], tail: [0.4, 0.12, 0.1] }, cloth: torn(0.42, 4), warp: sagAt(2.2, -0.16, 1.4), frames: { from: -2.6, to: 4.6, step: 0.6, wood: true } },
  ];
}

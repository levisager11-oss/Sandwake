// The crashed couriers: how each of them lies, as plain numbers. The picture (src/render/places) puts the aircraft
// together from the same table, so what one walks round and what one can take is where one sees it.
//
// All of it in the place's own space, which is that of an aircraft on the ground: x to the right, z to the back.
import type { FirstCraft } from "../flight/spec";
import { oval } from "../walk/walker";
import { WIND } from "./dunes";
import { noise, rand2 } from "./noise";
import type { Find, FindKind, Heap, Place } from "./places";

/** Where something lies: over the sand there, where its nose points (to the right), nose up, right side down (radians). */
export interface Lie { x: number; z: number; up: number; heading: number; pitch: number; roll: number }
/** x, z, up, turn, tilt. */
type Spot = readonly [number, number, number, number, number];
export interface Layout {
  name: string; craft: FirstCraft;
  /** The youngest and the oldest it can be, 0 to 1. */
  age: readonly [number, number];
  /** Where the wind blows to, as a heading in its own space: cloth and sand lie with it. */
  wind: number;
  finds: Readonly<Record<FindKind, Spot>>;
  /** Upright ovals one cannot walk through: x, z, heading, half its length, half its width. */
  solids: readonly (readonly [number, number, number, number, number])[];
  /** Mounds: x, z, how high, half its length along `heading`, half its width, heading. */
  heaps: readonly (readonly [number, number, number, number, number, number])[];
}

export const LAYOUTS: readonly Layout[] = [
  // On its side, one wing up against the sky like a sail.
  { name: "sail", craft: "heron", age: [0.22, 0.45], wind: 1.9,
    finds: { cargo: [2.45, 0.15, 0.20, 0.45, 0.10], part: [-2.35, 0.75, 0.13, 1.05, 0], rare: [-1.75, -1.75, 0.075, 0.3, 0.05] },
    solids: [[0.4, -0.5, 0.04, 3.3, 0.85], [1.0, 1.4, 1.2, 0.9, 0.3]],
    heaps: [[-0.7, -0.6, 0.8, 5.8, 3.4, 0.05], [3.6, 1.2, 0.5, 6.5, 2.7, 1.9]] },
  // Nose down in the sand, its forked tail in the air.
  { name: "dart", craft: "swift", age: [0.35, 0.6], wind: 0.5,
    finds: { cargo: [1.55, 1.75, 0.20, 0.8, 0.14], part: [-1.55, 2.05, 0.13, 0.4, 0], rare: [-1.0, -0.95, 0.075, 1.3, 0] },
    solids: [[0, 0.1, 0.2, 0.75, 0.6]],
    heaps: [[-0.4, 0.5, 0.75, 4.6, 3.4, 0.4], [1.4, -2.9, 0.5, 6, 2.6, 0.5]] },
  // Frames like the ribs of a whale, and the arm of one great wing. One can walk in at either end.
  { name: "ribs", craft: "lammer", age: [0.88, 1], wind: 2.5,
    finds: { cargo: [-0.15, 0.85, 0.13, 0.25, 0.22], part: [-2.6, -1.6, 0.13, 2.2, 0], rare: [0.25, -2.2, 0.075, 0.4, 0] },
    solids: [[-1.12, 0, 0, 2.7, 0.14], [1.12, 0, 0, 2.7, 0.14], [2.4, 0.3, 1.45, 1.3, 0.22]],
    heaps: [[-0.5, -0.5, 0.6, 7.5, 4.4, 0.1], [2.4, 3.0, 0.6, 7, 3.4, 2.5]] },
  // It came in fast and broke in two: the rear half lies some way behind.
  { name: "trail", craft: "shrike", age: [0.05, 0.25], wind: 1.2,
    finds: { cargo: [-0.35, 2.95, 0.21, 0.2, 0.16], part: [2.5, 2.35, 0.13, 0.9, 0], rare: [1.55, -2.35, 0.075, 0.7, 0] },
    solids: [[0, -1.4, 0.12, 2.3, 0.75], [1.05, 5.4, 1.15, 0.95, 0.4]],
    heaps: [[0.1, -3.6, 0.8, 2.6, 3.6, 0.1], [2.2, -1.6, 0.45, 5.5, 2.6, 1.2], [2.0, 5.3, 0.4, 3.4, 2.0, 1.1]] },
  // On its back like a dead bird, both feet in the air.
  { name: "back", craft: "heron", age: [0.65, 0.85], wind: 0.8,
    finds: { cargo: [1.75, 1.45, 0.17, 1.2, 0.18], part: [-2.2, 1.95, 0.13, 0.2, 0], rare: [1.45, -2.1, 0.075, 1.7, 0] },
    solids: [[0, -0.4, 0, 3.3, 0.72]],
    heaps: [[-0.3, -0.4, 0.6, 5.6, 3.2, 0], [2.0, -2.8, 0.5, 7, 3, 0.8]] },
  // It came down well and never got up again: under its wing it is dry and dark.
  { name: "tent", craft: "lammer", age: [0.35, 0.6], wind: 1.6,
    finds: { cargo: [3.1, 1.55, 0.21, 0.3, 0.05], part: [4.35, 0.85, 0.13, 1.5, 0], rare: [2.45, 2.75, 0.075, 0.2, 0] },
    solids: [[0, -0.5, 0, 4.3, 0.98]],
    heaps: [[-1.3, 0, 0.95, 7, 3.4, 0], [3.4, 5.2, 0.5, 6.5, 3, 1.6]] },
];

const TAU = Math.PI * 2;
/** Directions in which a mound is measured: as many as for the ramps of a rock. */
export const ROUND = 64;
/** Sand in a mound, so high, half as long along `heading` as `long`. */
export function heap(x: number, z: number, high: number, long: number, wide: number, heading: number, seed: number): Heap {
  const at = new Float32Array(ROUND * 3);
  let swept = 0;
  for (let k = 0; k < ROUND; k++) {
    const a = k / ROUND * TAU, along = Math.cos(a) * Math.sin(heading) - Math.sin(a) * Math.cos(heading), off = Math.sqrt(Math.max(0, 1 - along * along));
    // (Less than 0 high: not a ramp before a wall but a mound, measured from its middle.)
    at[k * 3 + 1] = -high; at[k * 3 + 2] = (1 + 0.2 * noise(Math.cos(a) * 1.6 + seed * 7, Math.sin(a) * 1.6, 211)) / Math.hypot(along / long, off / wide);
    swept = Math.max(swept, at[k * 3 + 2]);
  }
  return { x, z, at, swept };
}
/** How high a mound is; dx, dz from its middle. The same sum as `heapAt` in rocks.ts and `heaped` on the graphics card. */
export function heapUp(h: Heap, dx: number, dz: number): number {
  const d = Math.hypot(dx, dz);
  if (d >= h.swept) return 0;
  const a = (Math.atan2(dz, dx) / TAU + 1) * ROUND, i = Math.floor(a), f = a - i, p = i % ROUND * 3, q = (i + 1) % ROUND * 3;
  const high = h.at[p + 1] + (h.at[q + 1] - h.at[p + 1]) * f, wide = h.at[p + 2] + (h.at[q + 2] - h.at[p + 2]) * f, s = d / wide;
  return s >= 1 ? 0 : -high * (1 - s * s) ** 2;
}

/** From a place's own space into the world. */
export function out(p: Pick<Place, "x" | "z" | "turn" | "mirror">, x: number, z: number): { x: number; z: number } {
  const c = Math.cos(p.turn), s = Math.sin(p.turn), q = p.mirror ? -x : x;
  return { x: p.x + c * q - s * z, z: p.z + s * q + c * z };
}
export const heading = (p: Pick<Place, "turn" | "mirror">, own: number): number => p.turn + (p.mirror ? -own : own);

/** How often each kind of find is there. One of the first two always is. */
const THERE = { cargo: 0.72, part: 0.8, rare: 0.17 } as const;

export function raiseCourier(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): Place {
  const own = LAYOUTS[layout], d = (n: number): number => rand2(i, j, 220 + n), mirror = d(0) < 0.5;
  // It lies to the wind as its layout has it, give or take a little.
  const blown = Math.atan2(WIND.x, -WIND.z), turn = blown - (mirror ? -own.wind : own.wind) + (d(1) - 0.5) * 0.7, seat = { x, z, turn, mirror };
  const heaps = own.heaps.map(([hx, hz, high, long, wide, way], k) => { const at = out(seat, hx, hz); return heap(at.x, at.z, high * (0.85 + 0.3 * d(5 + k)), long, wide, heading(seat, way), d(9 + k)); });
  const mound = (wx: number, wz: number): number => { let up = 0; for (const h of heaps) up = Math.max(up, heapUp(h, wx - h.x, wz - h.z)); return up; };
  const solids = own.solids.map(([sx, sz, way, long, wide]) => ({ ...out(seat, sx, sz), way: heading(seat, way), long, wide }));
  const finds: Find[] = [], is = { cargo: d(2) < THERE.cargo, part: d(3) < THERE.part, rare: d(4) < THERE.rare };
  if (!is.cargo && !is.part) is.part = true;
  for (const kind of ["cargo", "part", "rare"] as const) if (is[kind]) {
    const [fx, fz, up, way, tilt] = own.finds[kind], at = out(seat, fx, fz);
    finds.push({ ...at, y: sand(at.x, at.z) + mound(at.x, at.z) + up, kind, turn: heading(seat, way), tilt: mirror ? -tilt : tilt });
  }
  return {
    kind: "courier", i, j, x, z, turn, mirror, seed: d(12), layout, craft: own.craft, age: own.age[0] + (own.age[1] - own.age[0]) * d(13), finds, heaps, mound,
    solid(at) { if (Math.hypot(at.x - x, at.z - z) < 16) for (const s of solids) oval(at, s.x, s.z, s.way, s.long, s.wide); },
  };
}

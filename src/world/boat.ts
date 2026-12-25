// The small thing in the salt: an open boat, pointed at both ends, that somebody rowed or dragged until they could no longer.
// It lies on its side, half full of salt; beside it an oar stands upright in the crust.
import { oval } from "../walk/walker";
import { heading, out } from "./couriers";
import { ways } from "./giant";
import { lies, type Half } from "./giant-ground";
import { noise, rand2 } from "./noise";
import type { Find, FindKind, Place } from "./places";

const { abs, max, min, sqrt } = Math;
/** How long it is, half as wide, and how high its sides stand over the keel amidships (m). */
export const LONG = 7.2, WIDE = 1.12, SIDE = 0.92;
/** Nothing of it lies farther from its middle (m). */
export const REACH = 10;

export interface BoatPlace extends Place { boat: { h: Half; /** Height of the salt round about. */ level: number; /** The oar: where it stands, in the boat's own space. */ oar: { x: number; z: number; lean: number } } }
export const isBoat = (p: Place): p is BoatPlace => p.kind === "boat";

/** In its own space: s from its bow (0) to its stern, y up from the keel amidships. How high its keel and the edge of its sides are. */
export const keelAt = (s: number): number => 0.62 * abs(s / LONG * 2 - 1) ** 3.2;
export const edgeAt = (s: number): number => SIDE + 0.46 * abs(s / LONG * 2 - 1) ** 2.4;
/** Half as wide as it is there, `v` from the keel (0) to the edge (1). */
export const halfAt = (s: number, v: number): number => max(0.02, WIDE * max(0, 1 - abs(s / LONG * 2 - 1) ** 2.3) ** 0.8 * sqrt(max(0, 1 - (1 - v) ** 2.3)));
/** The salt in it: over the keel (m), along it and across. */
export const fillAt = (s: number, x: number, seed: number): number => 0.40 + 0.22 * noise(s * 0.5 + seed * 9, x * 0.8, 691) + 0.10 * x + 0.05 * noise(s * 1.7, x * 1.7 + seed * 5, 692);

export function raiseBoat(i: number, j: number, x: number, z: number, layout: number, sand: (x: number, z: number) => number): BoatPlace {
  const d = (n: number): number => rand2(i, j, 690 + n), turn = d(0) * Math.PI * 2, mirror = d(1) < 0.5, seat = { x, z, turn, mirror }, level = sand(x, z), roll = 0.24 + 0.14 * d(2);
  // (It has sunk in as deep as its keel, more on the side it leans to.)
  const h: Half = { stern: false, s0: LONG / 2, o: [0, level - 0.12 - 0.08 * d(3), 0], ...ways(0, 0.05 * (d(4) - 0.3), roll), holes: [] }, oar = { x: -2.3 - 0.4 * d(5), z: -1.4 + 0.9 * d(6), lean: 0.10 + 0.10 * d(7) };
  const finds: Find[] = [], put = (kind: FindKind, a: number, b: number, y: number, face: number, tilt: number): void => { const w = out(seat, a, b); finds.push({ ...w, y, kind, turn: heading(seat, face), tilt: mirror ? -tilt : tilt }); };
  if (d(8) < 0.75) put("cargo", 2.45, 0.7, level + 0.20, 0.35, 0.04);
  if (d(9) < 0.55 || !finds.length) { const s = 5.3, [X, Y, Z] = lies(h, s, 0.12, fillAt(s, 0.12, d(12)) + 0.12); put("part", X, Z, Y, 1.35, roll * 0.5); }
  if (d(10) < 0.15) put("rare", -1.75, 1.3, level + 0.075, 0.6, 0);
  const solids = [{ ...out(seat, 0, 0), way: heading(seat, 0), long: LONG / 2 - 0.1, wide: WIDE }, { ...out(seat, oar.x, oar.z), way: 0, long: 0.05, wide: 0.05 }];
  return {
    kind: "boat", i, j, x, z, turn, mirror, seed: d(12), layout, craft: "heron", age: 0.9, finds, heaps: [], mound: () => 0, boat: { h, level, oar },
    solid(at) { if (Math.hypot(at.x - x, at.z - z) < REACH) for (const o of solids) oval(at, o.x, o.z, o.way, o.long, o.wide, min(0.35, o.long * 6)); },
  };
}

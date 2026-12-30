// Those who came down today in the daily run, and friends who have just come down: how their aircraft lie, as plain numbers. The
// picture (src/render/places/fallen.ts) is put together from the same table. No wind has been at them yet: behind them is the furrow they have scraped.
import type { Craft } from "../flight/spec";
import type { Fallen } from "../net/fallen";
import { oval } from "../walk/walker";
import { heading, heap, heapUp, out } from "./couriers";
import { rand2 } from "./noise";
import type { Find, FindKind, Place } from "./places";

/** Somebody who has come down: whom the daily run tells of (it knows the first four aircraft only), or a friend, in any aircraft there is. */
export interface Downed extends Omit<Fallen, "craft"> {
  craft: Craft;
  /** A friend: when that was, on the clock of one's flight (s). Such a one is laid down before anything else, and its smoke stands high for a while (see `SMOKES`). */
  fell?: number;
}
/** So long one sees from afar where a friend has come down (s). */
export const SMOKES = 120;

/** x, z, over the sand, turn, tilt: as with the couriers. */
type Spot = readonly [number, number, number, number, number];
export interface Way {
  /** On its belly with one wing thrown up; or rolled onto its side, its tail torn off behind it. */
  name: "slid" | "rolled";
  finds: Readonly<Record<Exclude<FindKind, "rare">, Spot>>;
  /** Upright ovals one cannot walk through: x, z, heading, half its length, half its width. */
  solids: readonly (readonly [number, number, number, number, number])[];
  /** The furrow: how long it is, half as wide, and how far it bends to the right (m). */
  furrow: readonly [number, number, number];
  /** How far before its middle the nose has pushed the sand together (m). */
  nose: number;
}
export const WAYS: Readonly<Record<Craft, readonly [Way, Way]>> = {
  heron: [
    { name: "slid", finds: { part: [-2.0, 1.7, 0.13, 0.7, 0], cargo: [-1.75, -0.6, 0.20, 0.35, 0.05] }, solids: [[0, -0.5, 0, 3.0, 0.62]], furrow: [19, 0.62, 2.4], nose: 2.7 },
    { name: "rolled", finds: { part: [1.9, -1.0, 0.13, 1.9, 0], cargo: [1.75, 1.3, 0.20, 0.5, 0.06] }, solids: [[0, -0.7, 0, 2.7, 0.72], [-0.6, 5.0, 0.6, 0.9, 0.35]], furrow: [17, 0.75, -3.0], nose: 2.4 },
  ],
  swift: [
    { name: "slid", finds: { part: [-1.6, 1.3, 0.13, 1.2, 0], cargo: [-1.5, -0.5, 0.20, 0.2, 0.04] }, solids: [[0, -0.2, 0, 1.9, 0.40]], furrow: [23, 0.42, 3.4], nose: 1.7 },
    { name: "rolled", finds: { part: [1.5, -0.5, 0.13, 0.4, 0], cargo: [1.5, 1.2, 0.20, 1.0, 0.05] }, solids: [[0, -0.2, 0, 1.8, 0.42]], furrow: [20, 0.45, -3.6], nose: 1.6 },
  ],
  lammer: [
    { name: "slid", finds: { part: [-2.6, 1.9, 0.13, 0.9, 0], cargo: [-2.4, -1.1, 0.20, 0.3, 0.04] }, solids: [[0, -0.4, 0, 4.2, 1.05]], furrow: [16, 1.0, 1.4], nose: 4.0 },
    { name: "rolled", finds: { part: [2.4, -1.4, 0.13, 1.6, 0], cargo: [2.4, 1.6, 0.20, 0.6, 0.05] }, solids: [[0, -0.7, 0, 3.9, 1.1], [-0.8, 6.6, 0.6, 1.2, 0.5]], furrow: [15, 1.1, -2.0], nose: 3.7 },
  ],
  shrike: [
    { name: "slid", finds: { part: [-2.0, 1.5, 0.13, 0.5, 0], cargo: [-1.8, -0.7, 0.20, 0.4, 0.05] }, solids: [[0, -0.6, 0, 2.6, 0.70]], furrow: [22, 0.60, 2.8], nose: 2.5 },
    { name: "rolled", finds: { part: [1.9, -0.8, 0.13, 1.4, 0], cargo: [1.8, 1.2, 0.20, 0.8, 0.05] }, solids: [[0, -0.6, 0, 2.4, 0.78], [-0.5, 4.4, 0.7, 0.85, 0.35]], furrow: [19, 0.70, -3.2], nose: 2.3 },
  ],
  fulmar: [
    { name: "slid", finds: { part: [-2.0, 1.6, 0.13, 0.8, 0], cargo: [-1.8, -0.8, 0.20, 0.3, 0.05] }, solids: [[0, -0.4, 0, 3.3, 0.66]], furrow: [23, 0.58, 1.8], nose: 3.0 },
    { name: "rolled", finds: { part: [1.9, -0.9, 0.13, 1.5, 0], cargo: [1.8, 1.3, 0.20, 0.7, 0.05] }, solids: [[0, -0.7, 0, 3.0, 0.70], [-0.6, 5.0, 0.6, 1.0, 0.4]], furrow: [20, 0.68, -2.4], nose: 2.8 },
  ],
  kestrel: [
    { name: "slid", finds: { part: [-1.7, 1.3, 0.13, 1.1, 0], cargo: [-1.6, -0.6, 0.20, 0.3, 0.04] }, solids: [[0, -0.2, 0, 2.1, 0.50]], furrow: [21, 0.46, 3.0], nose: 2.0 },
    { name: "rolled", finds: { part: [1.6, -0.6, 0.13, 0.6, 0], cargo: [1.6, 1.2, 0.20, 0.9, 0.05] }, solids: [[0, -0.2, 0, 2.0, 0.54], [-0.5, 3.6, 0.6, 0.7, 0.3]], furrow: [18, 0.52, -3.2], nose: 1.9 },
  ],
};
/** Nothing of one lies farther from its middle, its furrow included (m). */
export const REACH = 26;

export interface FallenPlace extends Place { /** Whose it was, or nothing. */ name: string; way: Way; /** When a friend came down (see `Downed`). */ fell?: number }
export const isFallen = (p: Place): p is FallenPlace => p.kind === "fallen";

/** Where the middle of the furrow runs, so far behind the wreck, and half as wide as it is there. */
export const bend = ({ furrow: [long, , by] }: Way, z: number): number => by * (Math.max(0, z) / long) ** 2;
export const wideAt = ({ furrow: [long, wide] }: Way, z: number): number => wide * (1 - 0.45 * Math.max(0, z) / long);
/** The sand it has scraped together: a wall on both sides of the furrow, lower the farther back, and what the nose has pushed before it. In the wreck's own space: x, z, how high, half as long, half as wide. */
function scraped(way: Way, d: (n: number) => number): [number, number, number, number, number][] {
  const all: [number, number, number, number, number][] = [[(d(40) - 0.5) * 0.3, -way.nose, 0.40 + 0.12 * d(41), 1.0, way.furrow[1] * 1.7]];
  for (const side of [-1, 1]) for (let k = 0; k < 4; k++) { const z = 1.2 + k * 2.9 + 0.8 * d(42 + k * 2 + side); all.push([bend(way, z) + side * (wideAt(way, z) + 0.32), z, (0.30 - 0.05 * k) * (0.7 + 0.5 * d(52 + k * 2 + side)), 2.3, 0.62]); }
  return all;
}

/** It lies where there is room for it (see `room` in places.ts), as it came to rest. */
export function raiseFallen(site: Downed, x: number, z: number, sand: (x: number, z: number) => number): FallenPlace {
  const i = 1_000_000 + Math.round(site.x), j = 1_000_000 + Math.round(site.z), d = (n: number): number => rand2(i, j, 280 + n);
  const layout = d(0) < 0.5 ? 0 : 1, way = WAYS[site.craft][layout], mirror = d(1) < 0.5, seat = { x, z, turn: site.turn, mirror }, seed = d(2);
  const heaps = scraped(way, d).map(([hx, hz, high, long, wide], k) => { const at = out(seat, hx, hz); return heap(at.x, at.z, high, long, wide, site.turn, d(70 + k)); });
  const mound = (wx: number, wz: number): number => { let up = 0; for (const h of heaps) up = Math.max(up, heapUp(h, wx - h.x, wz - h.z)); return up; };
  const solids = way.solids.map(([sx, sz, a, long, wide]) => ({ ...out(seat, sx, sz), a: heading(seat, a), long, wide }));
  // One thing is there for whoever lands: what it carried, or what can be mended with.
  const kind = d(3) < 0.5 ? "part" : "cargo", [fx, fz, up, turn, tilt] = way.finds[kind], at = out(seat, fx, fz);
  const find: Find = { ...at, y: sand(at.x, at.z) + mound(at.x, at.z) + up, kind, turn: heading(seat, turn), tilt: mirror ? -tilt : tilt };
  return {
    kind: "fallen", i, j, x, z, turn: site.turn, mirror, seed, layout, craft: site.craft, age: 0.02 + 0.04 * d(4), finds: [find], heaps, mound, name: site.name, way, ...(site.fell === undefined ? {} : { fell: site.fell }),
    solid(at) { if (Math.hypot(at.x - x, at.z - z) < REACH) for (const o of solids) oval(at, o.x, o.z, o.a, o.long, o.wide); },
  };
}

// Iron rings by which a standing aircraft is tied down: under the beak's collar, on the boom before the tail, and low on
// both flanks near the shoulders. They only show while somebody is on foot, so they cost nothing in the air.
import type { Body } from "./body";
import type { Cells } from "./cells";
import { aim, frame, place } from "./frame";
import { BODY, HEAD } from "./joints";
import { tubeThrough } from "./parts";
import type { Solid } from "./solid";

type Point = readonly [number, number, number];
/** Where a ring sits on the hull, the way out from there, and the place at its lower end where a rope pulls. */
export interface Hitch { at: Point; out: Point; end: Point }

/** Radius of a ring (m). */
const RING = 0.062;

/** By places along the hull and round it: the nose, the tail, and the right flank, whose mirror is the left one. `off` clears its plates. */
export function hitches(body: Body, places: readonly [readonly [number, number], readonly [number, number], readonly [number, number]], off = 0.03): readonly Hitch[] {
  const one = ([z, angle]: readonly [number, number], way: number): Hitch => {
    const [x, y] = body.onHull(z, angle, off, [0, 0, 0]), [u, v] = body.onHull(z, angle, off + 0.1, [0, 0, 0]), l = Math.hypot(u - x, v - y), out: Point = [way * (u - x) / l, (v - y) / l, 0];
    return { at: [way * x, y, z], out, end: [way * x + out[0] * 0.05, y + out[1] * 0.05 - 2 * RING, z] };
  };
  return [one(places[0], 1), one(places[1], 1), one(places[2], 1), one(places[2], -1)];
}

export function buildRings(s: Solid, all: readonly Hitch[], cells: Cells): void {
  const g = frame();
  s.extra("rings", () => all.forEach(({ at: [x, y, z], out: [u, v], end }, n) => {
    s.bone = n ? BODY : HEAD; s.shade = 1; s.mirror = false; s.bend = null;
    // A plate with an eye, the ring in it.
    s.cell = cells.bronze;
    aim(g, x - u * 0.03, y - v * 0.03, z, x + u * 0.05, y + v * 0.05, z, 0, 0, 1);
    s.place(g).turned([{ x: 0, r: 0.05 }, { x: 0.036, r: 0.05 }, { x: 0.044, r: 0.04 }, { x: 0.046, r: 0.02 }, { x: 0.075, r: 0.018 }, { x: 0.09, r: 0.01 }], 9);
    s.cell = cells.steel;
    s.home();
    const round = Array.from({ length: 19 }, (_, i) => { const a = i / 18 * 2 * Math.PI; return [end[0], end[1] + RING - Math.cos(a) * RING, z + Math.sin(a) * RING]; });
    tubeThrough(s, round, () => 0.0095, 6);
    // A short end of rope is always left on it, knotted.
    s.cell = cells.canvas;
    s.place(place(g, end[0] - 0.024, end[1], z)).turned([{ x: 0, r: 0.012 }, { x: 0.01, r: 0.026 }, { x: 0.038, r: 0.026 }, { x: 0.048, r: 0.012 }], 7);
    aim(g, end[0], end[1], z, end[0] + 0.02 * u, end[1] - 0.2, z + 0.03, 1, 0, 0);
    s.place(g).turned([{ x: 0, r: 0.013 }, { x: 0.14, r: 0.012 }, { x: 0.16, r: 0.015 }, { x: 0.21, r: 0.006 }], 6);
  }));
}

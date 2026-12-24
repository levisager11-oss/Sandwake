// The Heron: a courier's ornithopter, built from nothing but numbers.
import { GILLS } from "../joints";
import { lash } from "../lashed";
import type { Kit } from "../model";
import type { Ribbon } from "../skin";
import { buildCockpit, glassGeometry } from "./cockpit";
import { JAW, NECK, buildHull, gillAt, lacing, onHull, section } from "./hull";
import { PLUME, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { FAN, LEG, SOFT, WING } from "./plan";
import { RAMS, buildWings } from "./wing";

/** Two long plumes at the nape, as a heron wears them, and a tell-tale at the end of every rib. */
const RIBBONS: readonly Ribbon[] = [
  { on: "neck", side: 0, at: [0.17, 0.6, -0.96], length: 3.7, wide: 0.065, piece: PLUME, parts: 14 },
  { on: "neck", side: 1, at: [-0.17, 0.6, -0.96], length: 3.2, wide: 0.065, piece: PLUME, parts: 13 },
  ...[0, 1].flatMap((side) => WING.ribs.map((_, r): Ribbon => ({ on: r, side, at: [0.02, 0, 0], length: 0.42 + 0.06 * ((r * 5 + side * 3) % 4), wide: 0.05, piece: TELL, parts: 4 }))),
];

export const HERON_KIT: Kit = {
  skin: {
    wing: WING, tail: FAN, sheet: SHEET, lacing,
    // The leading edge starts on the neck, so that body and wing flow into each other.
    nose: onHull(-1.02, 74 * Math.PI / 180, 0.01, [0, 0, 0]), front: [0.3, -0.16],
    panels: 6, scallop: [0.06, 0.065, 0.075, 0.12, 0.13, 0.13], belly: [0.085, 0.105, 0.115, 0.115, 0.115, 0.1],
    across: 8, along: 15, leads: 0, ribbons: RIBBONS, floor: (z) => section(Math.min(3.5, z)).top + 0.12,
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.3, 0.17], elbow: 0.21, hand: [0.1, 0.1], apart: 0.075 },
  neck: [NECK.x, NECK.y, NECK.z], jaw: [JAW.x, JAW.y, JAW.z], seat: [0, 0.02, -1.45], nape: [0, 0.34, -1.53],
  gills: Array.from({ length: GILLS }, (_, g) => {
    const { z, angle } = gillAt(g), p = onHull(z, angle, 0.02, [0, 0, 0]), q = onHull(z, angle + 0.05, 0.02, [0, 0, 0]);
    const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
    return [p[0], p[1], p[2], (q[0] - p[0]) / l, (q[1] - p[1]) / l] as const;
  }),
  gape: 0.85, blade: [0.2, 0.36], heave: 1,
  loads: [{ at: [0, -0.62, 1.95], free: 0.12 }], ropes: [],
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    buildCockpit(s, cells);
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
  },
  cargo: lash, glass: glassGeometry, paintHard: paintMetal, paintSoft: paintCloth,
  seen: 0.042, away: 10,
  reach: { x: 7.6, low: -1.6, high: 1.4, front: -4.2, rear: 6 },
};

// The Heron: a courier's ornithopter, built from nothing but numbers.
import { along } from "../body";
import { BODY, GILLS, LINKS, TAIL_WIRE } from "../joints";
import { lash } from "../lashed";
import { hitches } from "../hitch";
import type { Kit } from "../kit";
import type { Ribbon } from "../skin";
import { LID, buildCockpit, glassGeometry } from "./cockpit";
import { BODY_FORM, JAW, NECK, buildHull, gillAt, lacing, onHull, section } from "./hull";
import { PLUME, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { PILLION } from "./pillion";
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
    tears: [
      { on: { panel: 1, side: 0 }, cells: [1, 7, 4, 12], at: [4, 8], wide: 0.42, long: 0.5, corner: -1, stitch: 0.062 },
      { on: { panel: 2, side: 1 }, cells: [0, 8, 3, 10], at: [4, 6.5], wide: 0.3, long: 0.44, corner: -1, stitch: 0.055 },
    ],
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.3, 0.17], elbow: 0.21, hand: [0.1, 0.1], apart: 0.075 },
  neck: [NECK.x, NECK.y, NECK.z], jaw: [JAW.x, JAW.y, JAW.z], seat: [0, 0.02, -1.45], nape: [0, 0.34, -1.53], behind: [-0.05, 2.45],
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
  sits: { low: 0.7, nose: 0.1, roof: 0.75, droop: 0.2, tail: 0.1 },
  sores: [
    { kind: "cloth" }, { kind: "rib", side: 1, rib: 5, at: 7, up: 0.3, rear: -0.34 }, { kind: "cable", wire: TAIL_WIRE, back: true, out: [0.95, -0.2, 0.2], long: 1.35, thick: 0.017 }, { kind: "cloth" },
    // (On the waist behind the wing: there one gets at it on foot, and sees it from the second seat.)
    { kind: "cable", joint: BODY, path: along(BODY_FORM, [1.66, 1.12], [2.5, 0.95], 0.05, LINKS), out: [0.85, 0.5, 0], long: 1.25, thick: 0.017 },
  ],
  hitches: hitches(BODY_FORM, [[-2.78, Math.PI], [3.3, Math.PI], [-0.72, 2.25]], 0.02),
  pillion: PILLION, saddle: { z: 0.95, behind: 2.25, k: 1.44, top: (z) => section(z).top },
  lid: LID, deep: 0.52,
  seen: 0.042, away: 10,
  reach: { x: 7.6, low: -1.6, high: 1.4, front: -4.2, rear: 6 },
};

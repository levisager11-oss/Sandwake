// The Kestrel: a small falcon, slate and rust, that can stand still in the air.
import { along } from "../body";
import { HEAD, LINKS, TAIL_WIRE } from "../joints";
import { hitches } from "../hitch";
import type { Kit } from "../kit";
import { lash } from "../lashed";
import type { Ribbon } from "../skin";
import { FORM, JAW, LID, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { JESS, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { PILLION } from "./pillion";
import { FAN, FEATHER, LEG, PANELS, SOFT, WING, manner } from "./plan";
import { RAMS, buildWings } from "./wings";

/** Two short straps at its waist, as a falconer's bird wears them at its feet, and threads of wool on the battens. */
const RIBBONS: readonly Ribbon[] = [
  { on: "body", side: 0, at: [0.2, 0.0, 1.5], length: 0.85, wide: 0.04, piece: JESS, parts: 7, heavy: 0.3 },
  { on: "body", side: 1, at: [-0.2, 0.0, 1.5], length: 0.7, wide: 0.04, piece: JESS, parts: 6, heavy: 0.3 },
  ...[0, 1].flatMap((side) => [0, 1, 2].map((r): Ribbon => ({ on: r, side, at: [0.015, 0, 0], length: 0.3 + 0.04 * ((r + side) % 3), wide: 0.026, piece: TELL, parts: 4 }))),
];

export const KESTREL_KIT: Kit = {
  skin: {
    wing: WING, tail: FAN, sheet: SHEET, lacing,
    nose: onHull(-0.86, 74 * Math.PI / 180, 0.015, [0, 0, 0]), front: [0.17, -0.1],
    panels: PANELS, scallop: [0.022, 0.024, 0.026], belly: [0.06, 0.07, 0.065],
    across: 7, along: 12, leads: 0, feather: FEATHER, ribbons: RIBBONS, floor: (z) => section(Math.min(2.15, z)).belt - 0.25,
    tears: [{ on: { panel: 1, side: 0 }, cells: [1, 6, 3, 9], at: [3.4, 6], wide: 0.3, long: 0.38, corner: -1, stitch: 0.046 }],
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.18, 0.12], elbow: 0.145, hand: [0.07, 0.075], apart: 0.05 },
  neck: NECK, jaw: JAW, seat: [0, -0.06, -1.18], nape: [0, 0.25, -1.26],
  gills: [], gape: 0, blade: [0.16, 0.28], heave: 0.8,
  loads: [{ at: [0, -0.42, 1.08], free: 0.1 }], ropes: [],
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
  },
  cargo: (s, cells, kind) => lash(s, cells, kind, 0.62), glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  sits: { low: 0.6, nose: 0.12, roof: 0.66, droop: 0.1, tail: 0.12 },
  sores: [
    { kind: "cloth" }, { kind: "rib", side: 1, rib: 8, at: 5, up: 0.42, rear: 0.12 }, { kind: "rib", vane: 9, up: -0.5, rear: -0.3 },
    { kind: "cable", wire: TAIL_WIRE, back: true, out: [0.95, -0.2, 0.2], long: 1.0, thick: 0.014 },
    { kind: "cable", joint: HEAD, path: along(FORM, [-1.6, -1.3], [-0.72, -1.15], 0.035, LINKS), out: [-0.9, 0.4, 0], long: 0.9, thick: 0.014 },
  ],
  hitches: hitches(FORM, [[-2.05, Math.PI], [1.92, Math.PI], [-0.5, 2.25]], 0.03),
  pillion: PILLION, saddle: { z: 0.62, behind: 1.7, k: 0.92, top: (z) => section(z).top },
  lid: LID, deep: 0.45, grain: "horn",
  seen: 0.038, away: 8.6,
  reach: { x: 6.3, low: -1.5, high: 1.4, front: -2.8, rear: 4.7 },
};

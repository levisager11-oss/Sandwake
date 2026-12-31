// The Fulmar: a sea bird, light as a boat of cedar. It lives on the wind along the cliffs and hardly ever beats its wings.
import { along } from "../body";
import { HEAD, LINKS, TAIL_WIRE } from "../joints";
import { hitches } from "../hitch";
import type { Kit } from "../kit";
import { lash } from "../lashed";
import type { Ribbon } from "../skin";
import { FORM, JAW, LID, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { PENNANT, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { PILLION } from "./pillion";
import { LEG, SOFT, TAIL, WING, manner } from "./plan";
import { RAMS, buildWings } from "./wings";

/** Threads of wool along the hem, by which one sees how the air runs, and a pennant at the stern. */
const RIBBONS: readonly Ribbon[] = [
  { on: "tail", side: 0, at: [0, 0.2, 0.04], length: 2.3, wide: 0.06, piece: PENNANT, parts: 12 },
  ...[0, 1].flatMap((side) => [1, 4, 6, 9].map((r): Ribbon => ({ on: r, side, at: [0.02, 0, 0], length: 0.42 + 0.05 * ((r + side * 3) % 4), wide: 0.026, piece: TELL, parts: 4 }))),
];

export const FULMAR_KIT: Kit = {
  skin: {
    wing: WING, tail: TAIL, sheet: SHEET, lacing,
    nose: onHull(-0.7, 70 * Math.PI / 180, 0.02, [0, 0, 0]), front: [0.2, -0.13],
    panels: 12, scallop: [0.02, 0.02, 0.02, 0.02, 0.02, 0.022, 0.025, 0.03, 0.035, 0.04, 0.04, 0.03], belly: [0.05, 0.05, 0.055, 0.055, 0.055, 0.055, 0.055, 0.05, 0.05, 0.045, 0.04, 0.03],
    across: 4, along: 8, plain: [2, 2], leads: 8, ribbons: RIBBONS, floor: (z) => section(Math.min(3.3, z)).top + 0.05,
    tears: [
      { on: { panel: 3, side: 0 }, cells: [0, 4, 2, 7], at: [2, 4.6], wide: 0.42, long: 0.46, corner: -1, stitch: 0.052 },
      { on: { panel: 1, side: 1 }, cells: [0, 4, 2, 7], at: [2, 4.9], wide: 0.34, long: 0.4, corner: -1, stitch: 0.05 },
    ],
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.3, 0.17], elbow: 0.2, hand: [0.08, 0.1], apart: 0.07 },
  neck: NECK, jaw: JAW, seat: [0, 0.04, -1.4], nape: [0, 0.36, -1.48], behind: [-0.1, 2.95],
  gills: [], gape: 0, blade: [0.2, 0.32], heave: 0.7,
  loads: [{ at: [0, -0.62, 1.55], free: 0.1 }], ropes: [],
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
  },
  cargo: (s, cells, kind) => lash(s, cells, kind, 0.8), glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  sits: { low: 0.95, nose: 0.06, roof: 0.62, droop: 0.12, tail: 0.02 },
  sores: [
    { kind: "cloth" }, { kind: "cloth" }, { kind: "rib", side: 1, rib: 3, at: 5, up: 0.45, rear: 0.1 },
    { kind: "cable", wire: TAIL_WIRE, back: true, out: [0.95, -0.2, 0.2], long: 1.2, thick: 0.016 },
    { kind: "cable", joint: HEAD, path: along(FORM, [-1.95, -1.3], [-1.02, -1.15], 0.03, LINKS), out: [-0.9, 0.4, 0], long: 1.1, thick: 0.016 },
  ],
  hitches: hitches(FORM, [[-2.7, Math.PI], [3.05, Math.PI], [-0.68, 2.2]], 0.02),
  pillion: PILLION, saddle: { z: 0.8, behind: 1.95, k: 1.2, top: (z) => section(z).top },
  lid: LID, deep: 0.5, grain: "horn",
  seen: 0.055, away: 13,
  reach: { x: 12.6, low: -3, high: 2.4, front: -3.8, rear: 5.4 },
};

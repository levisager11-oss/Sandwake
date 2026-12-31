// The Swift: light, sharp and nervous, all sickle and fork.
import { along } from "../body";
import { HEAD, LINKS, TAIL_WIRE } from "../joints";
import { hitches } from "../hitch";
import type { Kit } from "../kit";
import type { Ribbon } from "../skin";
import { lash } from "../lashed";
import { FORM, LID, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { SHEET, STREAMER, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { PILLION } from "./pillion";
import { FORK, LEG, SOFT, WING, manner } from "./plan";
import { RAMS, buildWings } from "./wings";

/** A saffron thread from each wrist's rib and wingtip, nothing else: this one carries no ornament. */
const RIBBONS: readonly Ribbon[] = [0, 1].flatMap((side): Ribbon[] => [
  { on: 7, side, at: [0.01, 0, 0], length: 0.7, wide: 0.028, piece: STREAMER, parts: 6 },
  { on: 2, side, at: [0.01, 0, 0], length: 0.4, wide: 0.028, piece: TELL, parts: 4 },
  { on: 0, side, at: [0.01, 0, 0], length: 0.34, wide: 0.028, piece: TELL, parts: 4 },
]);

export const SWIFT_KIT: Kit = {
  skin: {
    wing: WING, tail: FORK, sheet: SHEET, lacing,
    nose: onHull(-0.86, 78 * Math.PI / 180, 0.01, [0, 0, 0]), front: [0.16, -0.09],
    panels: 8, scallop: [0.03, 0.03, 0.03, 0.035, 0.04, 0.05, 0.06, 0.05], belly: [0.05, 0.06, 0.06, 0.06, 0.06, 0.055, 0.05, 0.04],
    across: 5, along: 11, leads: 8, ribbons: RIBBONS, floor: (z) => section(Math.min(2, z)).top,
    tears: [{ on: { panel: 3, side: 1 }, cells: [0, 5, 2, 10], at: [2.5, 6], wide: 0.3, long: 0.36, corner: -1, stitch: 0.045 }],
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.14, 0.1], elbow: 0.12, hand: [0.06, 0.06], apart: 0.042 },
  neck: NECK, jaw: [0, -0.16, -1.9], seat: [0, -0.2, -1.03], nape: [0, 0.105, -1.11],
  gills: [], gape: 0, blade: [0.13, 0.2], heave: 0.6,
  loads: [{ at: [0, -0.3, 1.0], free: 0.1 }], ropes: [],
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
  },
  cargo: (s, cells, kind) => lash(s, cells, kind, 0.55), glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  sits: { low: 0.62, nose: 0.09, roof: 0.7, droop: 0.05, tail: 0.1 },
  sores: [
    { kind: "rib", side: 0, rib: 7, at: 5, up: 0.42, rear: 0.1 }, { kind: "cloth" }, { kind: "rib", vane: 0, up: -0.5, rear: 0.35 },
    { kind: "cable", wire: TAIL_WIRE, back: true, out: [0.9, -0.3, 0.2], long: 0.95, thick: 0.013 },
    { kind: "cable", joint: HEAD, path: along(FORM, [-1.55, -1.3], [-0.72, -1.12], 0.03, LINKS), out: [-0.9, 0.4, 0], long: 0.85, thick: 0.013 },
  ],
  hitches: hitches(FORM, [[-1.86, Math.PI], [1.86, Math.PI], [-0.5, 2.2]], 0.015),
  pillion: PILLION, saddle: { z: 0.66, behind: 1.75, k: 0.86, top: (z) => section(z).top },
  lid: LID, deep: 0.4,
  seen: 0.035, away: 8.3,
  reach: { x: 5.7, low: -1.2, high: 1, front: -2.4, rear: 4.6 },
};


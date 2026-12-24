// The Swift: light, sharp and nervous, all sickle and fork.
import type { Kit } from "../model";
import type { Ribbon } from "../skin";
import { lash } from "../lashed";
import { NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { SHEET, STREAMER, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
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
  seen: 0.035, away: 8.3,
  reach: { x: 5.7, low: -1.2, high: 1, front: -2.4, rear: 4.6 },
};


// The Lammer: huge, old and trusted. It carries what nobody else can.
import { DEG } from "../rig";
import type { Kit } from "../model";
import type { Ribbon } from "../skin";
import { LOADS, ROPES, buildCargo, buildRopes } from "./cargo";
import { JAW, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { BEARD, PENNANT, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { FEATHER, LEG, PANELS, SOFT, WEDGE, WING, manner } from "./plan";
import { RAMS, buildWings } from "./wings";

const RIBBONS: readonly Ribbon[] = [
  // The beard, under the beak.
  ...[-2, -1, 0, 1, 2].map((k): Ribbon => ({ on: "neck", side: k < 0 ? 1 : 0, at: [k * 0.06, -0.93, -4.36 + 0.03 * Math.abs(k)], length: 1.0 - 0.12 * Math.abs(k), wide: 0.1, piece: BEARD, parts: 6 })),
  // A long pennant from the beam on its back, and tell-tales on the battens.
  { on: "body", side: 0, at: [0.92, 1.0, 0.12], length: 3.2, wide: 0.16, piece: PENNANT, parts: 12 },
  ...[0, 1].flatMap((side) => [0, 1, 2, 3, 4].map((r): Ribbon => ({ on: r, side, at: [0.03, 0, 0], length: 0.6 + 0.1 * ((r * 3 + side) % 4), wide: 0.075, piece: TELL, parts: 4 }))),
];

export const LAMMER_KIT: Kit = {
  skin: {
    wing: WING, tail: WEDGE, sheet: SHEET, lacing,
    nose: onHull(-1.75, 72 * DEG, 0.02, [0, 0, 0]), front: [0.5, -0.36],
    panels: PANELS, scallop: [0.05, 0.05, 0.05, 0.06, 0.07], belly: [0.09, 0.11, 0.115, 0.115, 0.11],
    across: 8, along: 14, leads: 0, feather: FEATHER, ribbons: RIBBONS, floor: (z) => z < -2 ? -9 : section(Math.min(5.2, z)).top + 0.05,
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.5, 0.29], elbow: 0.34, hand: [0.17, 0.17], apart: 0.12 },
  neck: NECK, jaw: JAW, seat: [0, 0.15, -2.5], nape: [0, 0.47, -2.58],
  gills: [], gape: 0, blade: [0.34, 0.58], heave: 0.8, loads: LOADS, ropes: ROPES,
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
    buildRopes(s, cells);
  },
  cargo: buildCargo, glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  seen: 0.064, away: 14,
  reach: { x: 13.4, low: -3.6, high: 2, front: -5.3, rear: 9.4 },
};

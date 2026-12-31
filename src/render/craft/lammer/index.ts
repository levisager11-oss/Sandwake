// The Lammer: huge, old and trusted. It carries what nobody else can.
import { along } from "../body";
import { BODY, LINKS, ROPE } from "../joints";
import { DEG } from "../rig";
import { hitches } from "../hitch";
import type { Kit } from "../kit";
import type { Ribbon } from "../skin";
import { LOADS, ROPES, buildCargo, buildRopes } from "./cargo";
import { FORM, JAW, LID, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { BEARD, PENNANT, SHEET, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { PILLION } from "./pillion";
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
    tears: [{ on: { vane: 5 }, cells: [0, 4, 3, 8], at: [2, 5.1], wide: 0.42, long: 0.6, corner: -1, through: true, stitch: 0.07 }],
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.5, 0.29], elbow: 0.34, hand: [0.17, 0.17], apart: 0.12 },
  neck: NECK, jaw: JAW, seat: [0, 0.15, -2.5], nape: [0, 0.47, -2.58], behind: [-0.15, 4.95],
  gills: [], gape: 0, blade: [0.34, 0.58], heave: 0.8, loads: LOADS, ropes: ROPES,
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
    buildRopes(s, cells);
  },
  cargo: buildCargo, glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  sits: { low: 1.0, nose: 0.1, roof: 0.75, droop: 0.4, tail: 0.3 },
  sores: [
    { kind: "rib", side: 0, rib: 10, at: 5, up: 0.4, rear: -0.08 }, { kind: "rib", side: 1, rib: 8, at: 7, up: 0.5, rear: -0.1 }, { kind: "cloth" },
    { kind: "cable", wire: ROPE, out: [0.9, -0.3, -0.3], long: 1.5, thick: 0.028 },
    { kind: "cable", joint: BODY, path: along(FORM, [-1.0, -2.7], [0.3, -2.92], 0.09, LINKS), out: [-0.7, -0.7, 0], long: 1.6, thick: 0.024 },
  ],
  hitches: hitches(FORM, [[-4.12, Math.PI], [4.9, Math.PI], [-1.05, 2.3]], 0.05),
  pillion: PILLION, saddle: { z: 0.55, behind: 2.1, k: 1.8, top: (z) => section(z).top },
  lid: LID, deep: 0.6, grain: "horn",
  seen: 0.064, away: 14,
  reach: { x: 13.4, low: -3.6, high: 2, front: -5.3, rear: 9.4 },
};

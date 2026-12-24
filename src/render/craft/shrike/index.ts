// The Shrike: small, strong and black about the eyes. It carries two darts, and no other aircraft one can fly does.
import type { Kit } from "../model";
import type { Ribbon } from "../skin";
import { lash } from "../lashed";
import { JAW, NECK, buildHull, glass, lacing, onHull, section } from "./hull";
import { SHEET, STRAP, TELL, paintCloth } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { LEG, RUDDER, SOFT, WING, manner } from "./plan";
import { DARTS, RAMS, buildDarts, buildWings } from "./wings";

/** Two leather straps that have come loose behind the glass, and a few tell-tales. */
const RIBBONS: readonly Ribbon[] = [
  { on: "neck", side: 0, at: [0.24, 0.52, -0.92], length: 1.5, wide: 0.055, piece: STRAP, parts: 9 },
  { on: "neck", side: 1, at: [-0.24, 0.52, -0.92], length: 1.15, wide: 0.055, piece: STRAP, parts: 8 },
  ...[0, 1].flatMap((side) => [0, 2, 4].map((r): Ribbon => ({ on: r, side, at: [0.02, 0, 0], length: 0.36 + 0.05 * ((r + side * 3) % 4), wide: 0.042, piece: TELL, parts: 4 }))),
];

export const SHRIKE_KIT: Kit = {
  skin: {
    wing: WING, tail: RUDDER, sheet: SHEET, lacing,
    nose: onHull(-0.98, 72 * Math.PI / 180, 0.01, [0, 0, 0]), front: [0.28, -0.15],
    panels: 6, scallop: [0.07, 0.09, 0.12, 0.14, 0.14, 0.12], belly: [0.06, 0.075, 0.08, 0.08, 0.08, 0.07],
    across: 6, along: 12, plain: [3, 2], leads: 0, ribbons: RIBBONS, floor: (z) => section(Math.min(2.4, z)).top + 0.1,
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.26, 0.18], elbow: 0.23, hand: [0.1, 0.11], apart: 0.08 },
  neck: NECK, jaw: JAW, seat: [0, 0.03, -1.45], nape: [0, 0.35, -1.53],
  gills: [], gape: 0, blade: [0.22, 0.44], heave: 1.1,
  loads: [{ at: [0, -0.62, 1.2], free: 0.1 }], ropes: [], darts: DARTS,
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
    buildDarts(s, cells);
  },
  cargo: (s, cells, kind) => lash(s, cells, kind, 0.86), glass, paintHard: paintMetal, paintSoft: paintCloth, manner,
  seen: 0.05, away: 9.1, spare: [0.0095, 0.024, 0.2],
  reach: { x: 6.9, low: -1.5, high: 1.3, front: -3.5, rear: 5.5 },
};

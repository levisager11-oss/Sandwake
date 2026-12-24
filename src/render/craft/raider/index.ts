// The raider's aircraft. Nobody the player knows would fly it: a cage with crooked wings, a hook and a lamp.
// It is always some way off, so one form is enough, and two of them share it and their paint.
import type { Kit } from "../model";
import type { Ribbon } from "../skin";
import { LAMP, buildHull, lacing, onHull, section } from "./hull";
import { CHAIN, RUST, SHEET, SOOT, gone, paintCloth, torn } from "./paint-cloth";
import { paintMetal } from "./paint-metal";
import { LEG, RAGS, SOFT, WING, manner } from "./plan";
import { RAMS, buildWings } from "./wings";

const RIBBONS: readonly Ribbon[] = [
  // Long strips from the tail and the backbone, as banners were once.
  { on: "tail", side: 0, at: [0.1, 0.02, 0.4], length: 5.4, wide: 0.34, piece: SOOT, parts: 18, ragged: true },
  { on: "tail", side: 1, at: [-0.12, 0.02, 0.3], length: 4.0, wide: 0.3, piece: RUST, parts: 15, ragged: true },
  { on: "body", side: 0, at: [0.08, 0.85, 0.5], length: 3.1, wide: 0.26, piece: RUST, parts: 13, ragged: true },
  { on: "body", side: 1, at: [-0.22, 0.72, 1.0], length: 4.3, wide: 0.28, piece: SOOT, parts: 15, ragged: true },
  // Chains from the belly and from one wrist.
  { on: "body", side: 0, at: [0.26, -0.7, 0.9], length: 3.6, wide: 0.1, piece: CHAIN, parts: 18, heavy: 1, links: true },
  { on: "body", side: 1, at: [-0.3, -0.62, 1.4], length: 2.7, wide: 0.1, piece: CHAIN, parts: 14, heavy: 1, links: true },
  { on: 3, side: 1, at: [-0.2, 0, 0], length: 2.2, wide: 0.09, piece: CHAIN, parts: 12, heavy: 0.8, links: true },
  // Tatters at the ends of the ribs.
  { on: 0, side: 0, at: [0, 0, 0], length: 1.5, wide: 0.2, piece: SOOT, parts: 7, ragged: true }, { on: 1, side: 0, at: [0, 0, 0], length: 2.3, wide: 0.22, piece: RUST, parts: 10, ragged: true },
  { on: 2, side: 0, at: [0, 0, 0], length: 1.1, wide: 0.18, piece: SOOT, parts: 6, ragged: true }, { on: 4, side: 0, at: [0, 0, 0], length: 1.7, wide: 0.2, piece: SOOT, parts: 9, ragged: true }, { on: 5, side: 0, at: [0, 0, 0], length: 1.0, wide: 0.14, piece: RUST, parts: 6, ragged: true },
  { on: 0, side: 1, at: [0, 0, 0], length: 2.0, wide: 0.21, piece: RUST, parts: 9, ragged: true }, { on: 1, side: 1, at: [0, 0, 0], length: 1.2, wide: 0.18, piece: SOOT, parts: 6, ragged: true },
  { on: 2, side: 1, at: [0, 0, 0], length: 2.6, wide: 0.24, piece: SOOT, parts: 11, ragged: true }, { on: 4, side: 1, at: [0, 0, 0], length: 1.3, wide: 0.18, piece: RUST, parts: 7, ragged: true }, { on: 5, side: 1, at: [0, 0, 0], length: 1.4, wide: 0.15, piece: SOOT, parts: 7, ragged: true },
];

export const RAIDER_KIT: Kit = {
  common: true,
  skin: {
    wing: WING, tail: RAGS, sheet: SHEET, lacing,
    // The sail before the arm is narrow at the body, so that the bend at the shoulder stays to be seen.
    nose: onHull(-0.42, 66 * Math.PI / 180, 0.02, [0, 0, 0]), front: [0.28, -0.12],
    panels: 6, scallop: [0.1, 0.1, 0.12, 0.16, 0.16, 0.12], belly: [0.1, 0.12, 0.12, 0.12, 0.12, 0.1],
    across: 9, along: 8, plain: [3, 2], leads: 0, ribbons: RIBBONS, floor: (z) => section(Math.min(2.8, z)).top + 0.05, torn, gone,
  },
  soft: SOFT, legs: LEG, rams: RAMS,
  tendons: { arm: [0.3, 0.17], elbow: 0.22, hand: [0.1, 0.1], apart: 0.075 },
  neck: [0, 0.1, -1.2], jaw: [0, 0, -2.6], seat: [0, 0.28, -1.03], nape: [0, 0.6, -1.11],
  gills: [], gape: 0, blade: [0.2, 0.45], heave: 1.2, loads: [], ropes: [], lamp: LAMP,
  *build(s, cells, joint) {
    buildHull(s, cells, joint);
    yield;
    for (let left = 0; left < 2; left++) { buildWings(s, left, joint(left), cells); yield; }
  },
  cargo() { /* it takes, it does not bring */ },
  paintHard: paintMetal, paintSoft: paintCloth, manner,
  seen: 0.058, away: 0, spare: [0, 0.012, 0.24],
  reach: { x: 9.4, low: -2.2, high: 1.8, front: -5.3, rear: 7.5 },
};

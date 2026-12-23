// The bones of one wing: where every joint stands for a pose.
//
// All of this is the right wing, in the aircraft's space (x out along the wing, y up, z back).
// The left wing is the same thing seen in a mirror.
//
// The plan is a bat's wing with a heron's proportions. The arm runs back to the elbow, the forearm
// forward again to the wrist, and four long fingers fan out from there. Two battens hang from the
// elbow and the forearm. Folding closes the elbow, swings the hand back and shuts the fan, so the
// wing ends up long and narrow beside the body with its wrist in front.
import type { WingSide } from "../../core/types";
import { back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";

const DEG = Math.PI / 180;

export const SHOULDER = { x: 0.6, y: 0, z: 0 };
export const ARM = 1.5;
export const FOREARM = 2.05;

/** From the body outwards: elbow batten, forearm batten, then the fingers 4 to 1. 1 leads. */
export const RIBS = 6;
/** Points along each rib. */
export const NODES = 11;

interface Rib {
  length: number;
  /** Direction in the plane of the wing, stretched and folded: 0 points out, 90 degrees back. */
  open: number; shut: number;
  /** How much it curves backwards along its length, stretched out. */
  bow: number;
  /** Slope where it starts, and how far it curves down to its end: the wing's arch. */
  rise: number; arch: number;
  /** How far the full load bends it from root to tip (radians). */
  give: number;
}

export const PLAN: readonly Rib[] = [
  { length: 2.25, open: 97 * DEG, shut: 98 * DEG, bow: 0, rise: 0.15, arch: 0.44, give: 0.18 },
  { length: 2.5, open: 89 * DEG, shut: 96 * DEG, bow: 0, rise: 0.17, arch: 0.46, give: 0.22 },
  { length: 2.8, open: 68 * DEG, shut: 95 * DEG, bow: 7 * DEG, rise: 0.1, arch: 0.42, give: 0.32 },
  { length: 3.2, open: 44 * DEG, shut: 96.5 * DEG, bow: 12 * DEG, rise: 0.05, arch: 0.34, give: 0.4 },
  { length: 3.62, open: 20 * DEG, shut: 98 * DEG, bow: 17 * DEG, rise: 0.02, arch: 0.27, give: 0.46 },
  { length: 3.84, open: 0 * DEG, shut: 99.5 * DEG, bow: 24 * DEG, rise: 0, arch: 0.22, give: 0.45 },
];

/** Radius of a rib at its root (m): the leading finger carries the most. */
export const ribThick = (r: number): number => r === RIBS - 1 ? 0.078 : r > 1 ? 0.064 : 0.052;
/** What is left of it at a share `v` of its length. */
export const ribTaper = (v: number): number => 1.04 - 0.7 * Math.min(1, v) ** 0.9;

/** Where the fingers are hinged on the hand (x out, z back, in the hand's own space). */
export const KNUCKLES = [
  { x: 0.13, z: 0.2 }, { x: 0.25, z: 0.13 }, { x: 0.34, z: 0.02 }, { x: 0.38, z: -0.11 },
] as const;
/** Where along the forearm the second batten is hinged. */
export const BATTEN = 0.52;

export interface WingRig {
  /** The wing's root, before the elbow and wrist: pistons and the arm hang on these. */
  arm: Frame; fore: Frame; hand: Frame;
  /** The plane of the skin at the shoulder, the forearm and the hand (y is its upper side). */
  inner: Frame; middle: Frame; outer: Frame;
  /** RIBS x NODES frames, x along the rib. */
  ribs: Frame[][];
}

export function createRig(): WingRig {
  const ribs: Frame[][] = [];
  for (let r = 0; r < RIBS; r++) ribs.push(Array.from({ length: NODES }, () => frame()));
  return { arm: frame(), fore: frame(), hand: frame(), inner: frame(), middle: frame(), outer: frame(), ribs };
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;

/**
 * Puts every joint of the wing where the pose wants it. `soft` brings the bending of the ribs and
 * the hand with their own weight; without it both follow the pose at once.
 */
export function solve(rig: WingRig, p: WingSide, shiver: number, t: number, phase: number, soft: { ribs: ArrayLike<number>; hand: number } | null = null): void {
  const f = clamp(p.fold, 0, 1), e = 1 - f;
  const { arm, fore, hand, inner, middle, outer, ribs } = rig, tips = soft ? soft.hand : p.hand;

  // Folded, the wing lies on the flank like a roof, and what turns the open wing hardly moves it:
  // otherwise a folded wing would swing through the body.
  place(inner, SHOULDER.x, SHOULDER.y, SHOULDER.z);
  lift(inner, p.flap * (1 - 0.6 * f) - 0.2 * f * f);
  back(inner, p.sweep * (1 - 0.85 * f));
  pitch(inner, p.twist * (1 - 0.8 * f) - 0.05 * f);
  // The arm climbs, the hand hangs: the arched wing of a heron.
  lift(inner, 0.25 * e);

  copy(arm, inner);
  back(arm, mix(19 * DEG, 77 * DEG, f));

  copy(middle, inner);
  middle[9] = arm[9] + arm[0] * ARM; middle[10] = arm[10] + arm[1] * ARM; middle[11] = arm[11] + arm[2] * ARM;
  lift(middle, (-0.21 + tips * 0.28) * e);
  copy(fore, middle);
  back(fore, mix(-18 * DEG, -76 * DEG, f));

  copy(outer, middle);
  outer[9] = fore[9] + fore[0] * FOREARM; outer[10] = fore[10] + fore[1] * FOREARM; outer[11] = fore[11] + fore[2] * FOREARM;
  lift(outer, (-0.24 + tips * 0.72) * e);
  copy(hand, outer);
  back(hand, mix(4 * DEG, 88 * DEG, f));

  const load = clamp(p.billow, -1.3, 1.6) * (0.35 + 0.65 * e);
  for (let r = 0; r < RIBS; r++) {
    const rib = PLAN[r], row = ribs[r], first = row[0], flex = soft ? soft.ribs[r] : load * rib.give;
    if (r === 0) copy(first, middle);
    else if (r === 1) {
      copy(first, middle);
      const s = FOREARM * BATTEN;
      first[9] = fore[9] + fore[0] * s; first[10] = fore[10] + fore[1] * s; first[11] = fore[11] + fore[2] * s;
    } else {
      const k = KNUCKLES[r - 2];
      copy(first, hand);
      walk(first, k.x, 0, k.z);
      // Direction comes from the plane of the hand, not from the hand itself, which turns as it folds.
      for (let i = 0; i < 9; i++) first[i] = outer[i];
    }
    back(first, mix(rib.open, rib.shut, f));
    lift(first, rib.rise * (1 - 0.6 * f) + flex * 0.12);

    const n = NODES - 1, step = rib.length / n;
    const bow = rib.bow * (1 - 0.8 * f) / n;
    for (let j = 1; j <= n; j++) {
      const f1 = copy(row[j], row[j - 1]);
      const s = j / n;
      // Load bends the thin outer half most; shivering runs out along the rib as a wave.
      const bend = -rib.arch * (0.5 + s) * (1 - 0.65 * f) + flex * 2 * s
        + shiver * 0.5 * s * Math.sin(t * 57 + r * 2.1 - s * 4 + phase);
      back(f1, bow * (0.6 + 0.8 * s));
      lift(f1, bend / n);
      walk(f1, step);
    }
  }
}

// The bones of one wing: where every joint stands for a pose.
//
// All of this is the right wing, in the aircraft's space (x out along the wing, y up, z back).
// The left wing is the same thing seen in a mirror.
//
// Every aircraft has an arm that runs back to the elbow, a forearm that runs forward again to the
// wrist, and a hand. What differs is the plan: how long they are and where the ribs sit that carry
// the skin. Folding closes the elbow, swings the hand back and shuts the ribs like a fan, so that
// the wing ends up long and narrow beside the body with its wrist in front.
import type { WingSide } from "../../core/types";
import { back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";

export const DEG = Math.PI / 180;
/** Points along each rib. */
export const NODES = 11;

export interface Rib {
  /** What carries it: the arm or the forearm at `x` metres, the elbow, the hand at (x, z), or the leading rib at its point number `x`. */
  on: "arm" | "elbow" | "fore" | "hand" | "spar"; x: number; z: number;
  length: number;
  /** Direction in the plane of the wing, stretched and folded: 0 points out, 90 degrees back. On the spar it is counted from the spar. */
  open: number; shut: number;
  /** How much it curves backwards along its length, stretched out. */
  bow: number;
  /** Slope where it starts, and how far it curves down to its end: the wing's arch. */
  rise: number; arch: number;
  /** How far the full load bends it from root to tip (radians). */
  give: number;
  /** How far its front edge is raised (radians): single feathers show their upper face to the rear. */
  tilt?: number;
  /** Radius at its root (m), and how quickly it springs back (rad/s). */
  thick: number; quick: number;
}

export interface WingPlan {
  shoulder: { x: number; y: number; z: number };
  /** Lengths of arm and forearm. */
  arm: number; forearm: number;
  /** Directions of arm, forearm and hand in the plane of the wing, stretched and folded. */
  turn: { arm: readonly [number, number]; fore: readonly [number, number]; hand: readonly [number, number] };
  /** How the stretched wing is arched: slope at the shoulder, and how far it bends down at elbow and wrist. */
  arch: readonly [number, number, number];
  /** How far a bent hand lifts at elbow and wrist. */
  tips: readonly [number, number];
  /** From the body outwards. The last one leads. */
  ribs: readonly Rib[];
  /** The rib whose end is the wingtip. */
  tip: number;
}

/** What is left of a rib's thickness at a share `v` of its length. */
export const ribTaper = (v: number): number => 1.04 - 0.7 * Math.min(1, v) ** 0.9;

export interface WingRig {
  /** The wing's root, before the elbow and wrist: pistons and the arm hang on these. */
  arm: Frame; fore: Frame; hand: Frame;
  /** The plane of the skin at the shoulder, the forearm and the hand (y is its upper side). */
  inner: Frame; middle: Frame; outer: Frame;
  /** One row of NODES frames for each rib, x along the rib. */
  ribs: Frame[][];
}

export function createRig(plan: WingPlan): WingRig {
  return { arm: frame(), fore: frame(), hand: frame(), inner: frame(), middle: frame(), outer: frame(), ribs: plan.ribs.map(() => Array.from({ length: NODES }, () => frame())) };
}

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;

/**
 * Puts every joint of the wing where the pose wants it. `soft` brings the bending of the ribs and
 * the hand with their own weight; without it both follow the pose at once. `snap` (radians) is how
 * far a broken hand hangs down from the wrist, `roof` how much steeper than in a dive the folded wing lies.
 */
export function solve(plan: WingPlan, rig: WingRig, p: WingSide, shiver: number, t: number, phase: number, soft: { ribs: ArrayLike<number>; hand: number } | null = null, snap = 0, roof = 0): void {
  const f = clamp(p.fold, 0, 1), e = 1 - f;
  const { arm, fore, hand, inner, middle, outer, ribs } = rig, tips = soft ? soft.hand : p.hand, { turn, arch } = plan;

  // Folded, the wing lies on the flank like a roof, and what turns the open wing hardly moves it:
  // otherwise a folded wing would swing through the body.
  place(inner, plan.shoulder.x, plan.shoulder.y, plan.shoulder.z);
  lift(inner, p.flap * (1 - 0.6 * f) - 0.2 * f * f - roof);
  back(inner, p.sweep * (1 - 0.85 * f));
  pitch(inner, p.twist * (1 - 0.8 * f) - 0.05 * f);
  // The arm climbs, the hand hangs: the arched wing of a bird.
  lift(inner, arch[0] * e);

  copy(arm, inner);
  back(arm, mix(turn.arm[0], turn.arm[1], f));

  copy(middle, inner);
  middle[9] = arm[9] + arm[0] * plan.arm; middle[10] = arm[10] + arm[1] * plan.arm; middle[11] = arm[11] + arm[2] * plan.arm;
  lift(middle, (arch[1] + tips * plan.tips[0]) * e);
  copy(fore, middle);
  back(fore, mix(turn.fore[0], turn.fore[1], f));

  copy(outer, middle);
  outer[9] = fore[9] + fore[0] * plan.forearm; outer[10] = fore[10] + fore[1] * plan.forearm; outer[11] = fore[11] + fore[2] * plan.forearm;
  lift(outer, (arch[2] + tips * plan.tips[1]) * e - snap);
  if (snap) { back(outer, 0.3 * snap); pitch(outer, 0.25 * snap); }
  copy(hand, outer);
  back(hand, mix(turn.hand[0], turn.hand[1], f));

  const load = clamp(p.billow, -1.3, 1.6) * (0.35 + 0.65 * e);
  // The leading rib first: others may sit on it.
  for (let r = plan.ribs.length - 1; r >= 0; r--) {
    const rib = plan.ribs[r], row = ribs[r], first = row[0], flex = soft ? soft.ribs[r] : load * rib.give;
    if (rib.on === "elbow") copy(first, middle);
    else if (rib.on === "arm") {
      copy(first, inner);
      first[9] = arm[9] + arm[0] * rib.x; first[10] = arm[10] + arm[1] * rib.x; first[11] = arm[11] + arm[2] * rib.x;
    }
    else if (rib.on === "fore") {
      copy(first, middle);
      first[9] = fore[9] + fore[0] * rib.x; first[10] = fore[10] + fore[1] * rib.x; first[11] = fore[11] + fore[2] * rib.x;
    } else if (rib.on === "spar") copy(first, ribs[plan.ribs.length - 1][rib.x]);
    else {
      copy(first, hand);
      walk(first, rib.x, 0, rib.z);
      // Direction comes from the plane of the hand, not from the hand itself, which turns as it folds.
      for (let i = 0; i < 9; i++) first[i] = outer[i];
    }
    back(first, mix(rib.open, rib.shut, f));
    lift(first, rib.rise * (1 - 0.6 * f) + flex * 0.12);
    if (rib.tilt) pitch(first, rib.tilt * e);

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

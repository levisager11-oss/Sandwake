// The raider's measures. Its wings are bent like an M, seen from below as well as from before: the arm runs
// back, a long forearm far forwards and up, and from the wrist the hand sweeps back and down to a point.
// Nothing else in this sky has such an outline.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

export const WING: WingPlan = {
  shoulder: { x: 0.52, y: 0.22, z: 0.1 }, arm: 1.55, forearm: 3.15,
  turn: { arm: [30 * DEG, 78 * DEG], fore: [-37 * DEG, -74 * DEG], hand: [8 * DEG, 88 * DEG] },
  arch: [0.42, -0.1, -0.66], tips: [0.24, 0.42], tip: 5,
  ribs: [
    { on: "elbow", x: 0, z: 0, length: 1.7, open: 101 * DEG, shut: 98 * DEG, bow: 0, rise: 0.05, arch: 0.6, give: 0.16, thick: 0.055, quick: 46 },
    { on: "fore", x: 1.1, z: 0, length: 1.95, open: 97 * DEG, shut: 97 * DEG, bow: 4 * DEG, rise: 0.04, arch: 0.7, give: 0.2, thick: 0.055, quick: 42 },
    { on: "fore", x: 2.25, z: 0, length: 2.0, open: 92 * DEG, shut: 96 * DEG, bow: 6 * DEG, rise: 0.04, arch: 0.68, give: 0.22, thick: 0.055, quick: 39 },
    { on: "hand", x: 0.1, z: 0.2, length: 2.25, open: 82 * DEG, shut: 95 * DEG, bow: 8 * DEG, rise: 0.02, arch: 0.62, give: 0.26, thick: 0.06, quick: 36 },
    { on: "hand", x: 0.24, z: 0.12, length: 3.75, open: 52 * DEG, shut: 97 * DEG, bow: 12 * DEG, rise: 0, arch: 0.48, give: 0.36, thick: 0.062, quick: 31 },
    { on: "hand", x: 0.34, z: -0.06, length: 6.3, open: 31 * DEG, shut: 99 * DEG, bow: 17 * DEG, rise: 0, arch: 0.24, give: 0.42, thick: 0.092, quick: 27 },
  ],
};

export const RAGS: TailPlan = {
  root: { x: 0, y: 0.06, z: 2.75 }, vanes: 5,
  // No tail to speak of: a few crooked laths with what is left of their cloth, no two alike.
  length: (k) => [1.5, 1.05, 1.95, 0.85, 1.7][k],
  half: (k, v) => (0.05 + 0.13 * Math.min(1, v / 0.6)) * (1 - 0.35 * Math.abs(Math.sin(v * 9 + k * 2.1))) * (v > 0.9 ? 0.5 : 1),
  curve: (k, v) => [0.22, -0.1, 0.05, 0.12, -0.24][k] * v * v,
  wide: [5 * DEG, 30 * DEG], apart: 0.07, stack: 0.018, arch: [0.05, 0.12],
  wires: [{ from: [0.16, 0.12, 2.1], to: [0.18, 0.02, 0.06] }, { from: [-0.16, 0.12, 2.1], to: [-0.18, 0.02, 0.06] }],
  hub: 0.075, quill: 0.018,
};

/** Grapnels rather than feet. They are never quite drawn in. */
export const LEG: LegPlan = {
  hip: { x: 0.3, y: -0.62, z: 0.7 }, thigh: 1.25, shank: 1.78,
  down: { thigh: [24, 72], shank: [-8, 128] }, aside: [0.1, 0.24], stout: 0.82, toes: 0.8,
};

export const SOFT: Softness = { wing: WING, vanes: RAGS.vanes, hand: 34, panel: (p) => 30 + 2 * p, tail: 20, vane: 30, care: 1.3 };

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** It hauls itself through the air: hard strokes out of the shoulder, crooked wings that never open quite, and a stoop with raised elbows. */
export function manner(p: Pose, speed: number, t: number, out: Pose): Pose {
  const { left, right } = out, roll = clamp(-p.headRoll / 0.3, -1, 1), fast = smooth(48, 95, speed);
  Object.assign(out, p); out.left = left; out.right = right;
  const one = (from: WingSide, to: WingSide, inside: number, lame: number): void => {
    const open = 1 - from.fold;
    // One wing has been mended badly: it comes a little late and does not go as high.
    to.flap = from.flap * (1.1 - 0.1 * lame) - 0.1 * inside * open;
    to.sweep = from.sweep * 1.3 + 0.12 * fast * open; to.twist = from.twist * 1.2 + 0.03 * lame * Math.sin(t * 2.3);
    to.fold = clamp(from.fold + 0.05 + 0.03 * lame + 0.1 * fast * open, 0, 1) * (1 - 0.36 * smooth(0.45, 1, from.fold) * (1 - p.stand));
    to.hand = from.hand * 1.25 - 0.05 * lame; to.billow = from.billow * 1.1;
  };
  one(p.left, left, -roll, 1); one(p.right, right, roll, 0);
  out.legs = Math.max(p.legs, 0.12); out.shiver = Math.min(1, p.shiver + 0.1 + 0.15 * fast);
  return out;
}

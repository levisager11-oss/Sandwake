// The Heron's measures: a bat's wing with a heron's proportions. Four long fingers fan out from the
// wrist, two battens hang from the elbow and the forearm. Nine vanes make the tail.
import { DEG, type WingPlan } from "../rig";
import type { Softness } from "../life";
import type { LegPlan, TailPlan } from "../tail";

export const WING: WingPlan = {
  shoulder: { x: 0.6, y: 0, z: 0 }, arm: 1.5, forearm: 2.05,
  turn: { arm: [19 * DEG, 77 * DEG], fore: [-18 * DEG, -76 * DEG], hand: [4 * DEG, 88 * DEG] },
  arch: [0.25, -0.21, -0.24], tips: [0.28, 0.72], tip: 5,
  // What is thin and long lags most. No two are tuned alike, and all are well above the 16 rad/s of the
  // fastest wingbeat, or they would swing up to it.
  ribs: [
    { on: "elbow", x: 0, z: 0, length: 2.25, open: 97 * DEG, shut: 98 * DEG, bow: 0, rise: 0.15, arch: 0.44, give: 0.18, thick: 0.052, quick: 56 },
    { on: "fore", x: 2.05 * 0.52, z: 0, length: 2.5, open: 89 * DEG, shut: 96 * DEG, bow: 0, rise: 0.17, arch: 0.46, give: 0.22, thick: 0.052, quick: 50 },
    { on: "hand", x: 0.13, z: 0.2, length: 2.8, open: 68 * DEG, shut: 95 * DEG, bow: 7 * DEG, rise: 0.1, arch: 0.42, give: 0.32, thick: 0.064, quick: 43 },
    { on: "hand", x: 0.25, z: 0.13, length: 3.2, open: 44 * DEG, shut: 96.5 * DEG, bow: 12 * DEG, rise: 0.05, arch: 0.34, give: 0.4, thick: 0.064, quick: 38.5 },
    { on: "hand", x: 0.34, z: 0.02, length: 3.62, open: 20 * DEG, shut: 98 * DEG, bow: 17 * DEG, rise: 0.02, arch: 0.27, give: 0.46, thick: 0.064, quick: 35 },
    { on: "hand", x: 0.38, z: -0.11, length: 3.84, open: 0, shut: 99.5 * DEG, bow: 24 * DEG, rise: 0, arch: 0.22, give: 0.45, thick: 0.078, quick: 33 },
  ],
};

export const FAN: TailPlan = {
  root: { x: 0, y: -0.02, z: 3.46 }, vanes: 9,
  // The middle vane is the longest and lies on top. Each is a feather, blunt at the end.
  length: (k) => 2.5 - 0.028 * (k - 4) * (k - 4),
  half(_, v) {
    const body = 0.055 + 0.2 * Math.min(1, v / 0.85) ** 0.75;
    const end = v > 0.86 ? Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)) : 1;
    return body * (0.12 + 0.88 * end);
  },
  curve: () => 0,
  wide: [4.5 * DEG, 50 * DEG], apart: 0.1, stack: 0.024, arch: [0.03, 0.1],
  wires: [
    { from: [0.2, 0.05, 2.62], to: [0.24, 0.02, 0.1] }, { from: [-0.2, 0.05, 2.62], to: [-0.24, 0.02, 0.1] },
    { from: [0.03, 0.27, 2.62], to: [0.03, 0.26, 0.05] }, { from: [0, -0.4, 2.62], to: [0, -0.25, 0.05] },
  ],
  hub: 0.1, quill: 0.017,
};

export const LEG: LegPlan = {
  hip: { x: 0.3, y: -1.1, z: 0.86 }, thigh: 0.95, shank: 1.1,
  down: { thigh: [-19, 72], shank: [-19, 128] }, aside: [-0.07, 0.2], stout: 1, toes: 0.6,
};

export const SOFT: Softness = { wing: WING, vanes: FAN.vanes, hand: 40, panel: (p) => 36 + 3 * p, tail: 25, vane: 38, care: 1 };

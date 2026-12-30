// The Kestrel's measures: short arms with a little cloth between them, and from the wrist on seven long narrow feathers that lie over
// each other to a point. Hanging in the air they open, and so does the tail: a fan broader than the body is long.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type Rib, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

const batten = (on: Rib["on"], x: number, z: number, length: number, open: number, shut: number, quick: number): Rib => ({ on, x, z, length, open: open * DEG, shut: shut * DEG, bow: 0, rise: 0.1, arch: 0.32, give: 0.08, thick: 0.026, quick });
/** From the innermost to the one that leads. (Its wings beat six times a second when it hangs: whatever swings on them has to be quicker by far.) */
const quill = (x: number, z: number, length: number, open: number, shut: number, bow: number, quick: number): Rib => ({ on: "hand", x, z, length, open: open * DEG, shut: shut * DEG, bow: bow * DEG, rise: 0.03, arch: 0.13, give: 0.2, tilt: 0.12, thick: 0.03, quick });

export const WING: WingPlan = {
  shoulder: { x: 0.47, y: 0.05, z: -0.1 }, arm: 0.92, forearm: 1.3,
  turn: { arm: [14 * DEG, 76 * DEG], fore: [-21 * DEG, -74 * DEG], hand: [2 * DEG, 87 * DEG] },
  // The arm climbs, the hand lies flat.
  arch: [0.19, -0.13, -0.09], tips: [0.22, 0.6], tip: 9,
  ribs: [
    batten("elbow", 0, 0, 1.5, 97, 98, 122), batten("fore", 0.66, 0, 1.58, 92, 96, 118), batten("hand", 0.02, 0.1, 1.62, 82, 95, 114),
    quill(0.07, 0.1, 1.76, 66, 95, 5, 112), quill(0.12, 0.085, 2.04, 51, 95.6, 8, 109), quill(0.16, 0.065, 2.42, 37.5, 96.2, 11, 106), quill(0.19, 0.04, 2.84, 26, 96.8, 14, 103),
    quill(0.21, 0.01, 3.22, 17, 97.4, 17, 100), quill(0.22, -0.025, 3.5, 9.8, 98, 19, 98), { ...quill(0.22, -0.065, 3.5, 4, 98.6, 21, 98), thick: 0.042, tilt: 0 },
  ],
};
export const PANELS = 3;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const round = (v: number): number => v > 0.9 ? Math.sqrt(Math.max(0.015, 1 - ((v - 0.9) / 0.1) ** 2)) : 1;
/** A falcon's flight feather: hardly anything before its quill, a broad vane behind it that covers the next one and narrows to the end. */
export const FEATHER = {
  ahead: (r: number, v: number): number => (r === 9 ? 0.05 : 0.075 - 0.02 * v) * round(v),
  behind: (r: number, v: number): number => (0.21 + 0.19 * (1 - smooth(0.42, 0.86, v))) * (0.36 + 0.64 * smooth(0, 0.16, v)) * (1 - 0.42 * smooth(0.62, 1, v)) * round(v),
};

export const FAN: TailPlan = {
  root: { x: 0, y: 0, z: 2.12 }, vanes: 11,
  // Long, and round at the end when it is spread.
  length: (k) => 2.42 - 0.021 * (k - 5) * (k - 5),
  half(_, v) {
    const body = 0.045 + 0.175 * Math.min(1, v / 0.88) ** 0.8;
    return body * (v > 0.91 ? 0.14 + 0.86 * Math.sqrt(Math.max(0, 1 - ((v - 0.91) / 0.09) ** 2)) : 1);
  },
  curve: () => 0,
  wide: [2.6 * DEG, 63 * DEG], apart: 0.05, stack: 0.014, arch: [0.02, 0.09],
  wires: [
    { from: [0.17, 0.05, 1.42], to: [0.18, 0.02, 0.07] }, { from: [-0.17, 0.05, 1.42], to: [-0.18, 0.02, 0.07] },
    { from: [0.02, 0.2, 1.42], to: [0.02, 0.17, 0.04] },
  ],
  hub: 0.074, quill: 0.0125,
};

export const LEG: LegPlan = {
  hip: { x: 0.27, y: -0.6, z: 0.52 }, thigh: 0.74, shank: 1.12,
  down: { thigh: [-14, 72], shank: [-11, 128] }, aside: [-0.07, 0.21], stout: 0.68, toes: 0.46,
};

export const SOFT: Softness = { wing: WING, vanes: FAN.vanes, hand: 96, panel: (p) => 84 + 3 * p, tail: 34, vane: 54, care: 1.1 };

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;

/** How a kestrel holds itself: feathers drawn together and back when it is quick, in a stoop a fist with a point; and when it hangs all of them spread, the tail wide open
 * and pressed down, the head as if it were nailed to the sky. */
export function manner(p: Pose, speed: number, _: number, out: Pose): Pose {
  const fast = smooth(26, 80, speed) * (1 - p.stand), { left, right } = out, hang = p.hang ?? 0;
  Object.assign(out, p); out.left = left; out.right = right;
  const one = (from: WingSide, to: WingSide): void => {
    const open = 1 - from.fold;
    to.flap = from.flap; to.sweep = from.sweep * (1 - 0.2 * p.power) + 0.13 * fast * open; to.twist = from.twist;
    to.fold = clamp(from.fold + (0.05 + 0.13 * fast) * (1 - hang) * open, 0, 1) * (1 - 0.16 * smooth(0.5, 1, from.fold) * (1 - p.stand));
    to.hand = from.hand * 1.05 - 0.04 * fast; to.billow = from.billow;
  };
  one(p.left, left); one(p.right, right);
  out.tailSpread = clamp(p.tailSpread * (1 - 0.6 * fast) * (0.62 + 0.38 * hang) + 0.5 * hang, 0, 1);
  out.headYaw = 0.95 * p.headYaw;
  return out;
}

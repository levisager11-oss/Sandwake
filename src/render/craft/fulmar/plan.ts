// The Fulmar's measures: arms as long as a mast and hardly deeper than a man is tall. Twelve light battens a side keep the
// cloth in shape, two of them on the arm itself; from the wrist on it runs out into one long point. A short round tail.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type Rib, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

const batten = (on: Rib["on"], x: number, length: number, open: number, shut: number, quick: number, z = 0): Rib =>
  ({ on, x, z, length, open: open * DEG, shut: shut * DEG, bow: 0, rise: 0.09, arch: 0.3, give: 0.09, thick: 0.034, quick });
const quill = (x: number, length: number, open: number, quick: number): Rib =>
  ({ on: "spar", x, z: 0, length, open: open * DEG, shut: 6 * DEG, bow: 0, rise: 0.02, arch: 0.16, give: 0.1, thick: 0.027, quick });

export const WING: WingPlan = {
  shoulder: { x: 0.56, y: 0.16, z: 0 }, arm: 3.3, forearm: 4.1,
  turn: { arm: [5 * DEG, 83 * DEG], fore: [-11 * DEG, -83 * DEG], hand: [6 * DEG, 87 * DEG] },
  // The arm climbs, the long hand hangs: seen from behind a flat M.
  arch: [0.11, -0.09, -0.13], tips: [0.16, 0.5], tip: 11,
  ribs: [
    batten("arm", 1.1, 1.66, 92, 96, 44), batten("arm", 2.2, 1.52, 92, 96, 42), batten("elbow", 0, 1.44, 92, 97, 40),
    batten("fore", 1.05, 1.52, 91, 96, 38.5), batten("fore", 2.1, 1.64, 90, 96, 37), batten("fore", 3.15, 1.71, 88, 96, 36), batten("hand", 0.06, 1.64, 85, 95, 35, 0.1),
    quill(2, 1.4, 70, 34), quill(4, 1.1, 57, 33), quill(6, 0.8, 44, 32), quill(8, 0.48, 31, 31),
    { on: "hand", x: 0.2, z: -0.06, length: 4.25, open: 0, shut: 95 * DEG, bow: 33 * DEG, rise: 0, arch: 0.13, give: 0.34, thick: 0.066, quick: 27 },
  ],
};

export const TAIL: TailPlan = {
  root: { x: 0, y: 0, z: 3.3 }, vanes: 9,
  // Short and blunt, a wedge that is hardly there.
  length: (k) => 1.78 - 0.034 * (k - 4) * (k - 4),
  half(_, v) {
    const body = 0.045 + 0.135 * Math.min(1, v / 0.75) ** 0.8;
    return body * (v > 0.84 ? 0.12 + 0.88 * Math.sqrt(Math.max(0, 1 - ((v - 0.84) / 0.16) ** 2)) : 1);
  },
  curve: () => 0,
  wide: [6 * DEG, 40 * DEG], apart: 0.07, stack: 0.017, arch: [0.02, 0.07],
  wires: [
    { from: [0.2, 0.06, 2.5], to: [0.2, 0.02, 0.08] }, { from: [-0.2, 0.06, 2.5], to: [-0.2, 0.02, 0.08] },
    { from: [0.03, 0.24, 2.5], to: [0.03, 0.2, 0.04] },
  ],
  hub: 0.085, quill: 0.013,
};

export const LEG: LegPlan = {
  hip: { x: 0.33, y: -0.8, z: 0.95 }, thigh: 0.96, shank: 1.33,
  // (Not trailed like a heron's: drawn up double into the feathers of the belly.)
  down: { thigh: [-3, 72], shank: [184, 128] }, aside: [-0.06, 0.2], stout: 0.82, toes: 0.62, web: true,
};

export const SOFT: Softness = { wing: WING, vanes: TAIL.vanes, hand: 21, panel: (p) => 34 + 1.6 * p, tail: 20, vane: 40, care: 0.45 };

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Stiff and quiet: it holds its wings out as if they were locked, tilts as a whole, and lets the air do the rest. Fast, the long hands
 * draw back; a beat is shallow, and only the hands follow it late. */
export function manner(p: Pose, speed: number, t: number, out: Pose): Pose {
  const fast = smooth(48, 96, speed) * (1 - p.stand), { left, right } = out, aloft = (1 - p.stand) * (1 - p.power), low = Math.max(p.stand, p.legs);
  Object.assign(out, p); out.left = left; out.right = right;
  const one = (from: WingSide, to: WingSide, way: number): void => {
    const open = 1 - from.fold;
    // (It feels its way along the air: a breath of a tilt, slowly to and fro.)
    to.flap = from.flap * 0.92 - 0.045 * open + 0.014 * way * Math.sin(t * 0.7) * aloft * open; to.sweep = from.sweep * 0.55; to.twist = from.twist * 0.6;
    // (With its feet near the sand it beats above itself only: so long a wing would dig.)
    if (to.flap < 0) to.flap *= 1 - 0.6 * low * open;
    // On the way up from a beat they hardly bend. In a stoop the arms stay out and the hands trail: an M that falls out of the sky.
    // Only on the ground they close.
    to.fold = clamp(from.fold * (1 + 0.16 * p.stand - 0.5 * p.power * (1 - smooth(0.35, 0.8, from.fold))) + 0.13 * fast * open, 0, 1) * (1 - 0.36 * smooth(0.45, 1, from.fold) * (1 - p.stand));
    to.hand = from.hand * 0.85 - 0.08 * open; to.billow = from.billow + 0.1 * open;
  };
  one(p.left, left, -1); one(p.right, right, 1);
  out.tailSpread = clamp(p.tailSpread * (1 - 0.5 * fast) - 0.08, 0, 1);
  out.headYaw = 0.9 * p.headYaw;
  return out;
}

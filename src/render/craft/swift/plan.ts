// The Swift's measures: short arms, and from the wrist one long bow that sweeps back like a sickle. Fine
// ribs sit on it like the quills of flight feathers. The tail is a deep fork.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type Rib, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

const fine = { thick: 0.021, bow: 0, z: 0 };
const quill = (x: number, length: number, open: number, shut: number, quick: number): Rib => ({ on: "spar", x, length, open: open * DEG, shut: shut * DEG, rise: 0.02, arch: 0.2, give: 0.1, quick, ...fine });

export const WING: WingPlan = {
  shoulder: { x: 0.37, y: 0.02, z: -0.08 }, arm: 0.62, forearm: 0.95,
  turn: { arm: [10 * DEG, 74 * DEG], fore: [-20 * DEG, -72 * DEG], hand: [0, 86 * DEG] },
  // Flat, with drooping hands: a swift in a glide.
  arch: [0.13, -0.09, -0.1], tips: [0.2, 0.62], tip: 7,
  ribs: [
    { on: "elbow", x: 0, length: 1.2, open: 95 * DEG, shut: 97 * DEG, rise: 0.1, arch: 0.3, give: 0.08, quick: 118, ...fine },
    { on: "fore", x: 0.5, length: 1.24, open: 90 * DEG, shut: 96 * DEG, rise: 0.1, arch: 0.3, give: 0.09, quick: 112, ...fine },
    { on: "hand", x: 0, length: 1.24, open: 87 * DEG, shut: 96 * DEG, rise: 0.07, arch: 0.28, give: 0.1, quick: 105, ...fine, z: 0.05 },
    quill(2, 1.18, 71, 6, 99), quill(4, 1.01, 54, 5, 94), quill(6, 0.8, 36.7, 4, 90), quill(8, 0.52, 20, 3, 87),
    { on: "hand", x: 0.06, z: -0.04, length: 4.3, open: 0, shut: 95 * DEG, bow: 60 * DEG, rise: 0, arch: 0.2, give: 0.3, thick: 0.047, quick: 82 },
  ],
};

export const FORK: TailPlan = {
  root: { x: 0, y: -0.01, z: 1.98 }, vanes: 8,
  // Short in the middle and long outside: closed it is a spike, open a deep fork.
  length: (k) => 0.95 + 1.5 * Math.abs((k - 3.5) / 3.5) ** 1.7,
  half(k, v) {
    const far = Math.abs((k - 3.5) / 3.5), body = 0.04 + 0.115 * Math.min(1, v / 0.4) ** 0.8 * (1 - 0.78 * far * v);
    return body * (v > 0.9 ? 0.15 + 0.85 * Math.sqrt(Math.max(0, 1 - ((v - 0.9) / 0.1) ** 2)) : 1);
  },
  curve: (k, v) => { const q = (k - 3.5) / 3.5; return -0.3 * q * Math.abs(q) * v * v; },
  wide: [2.4 * DEG, 30 * DEG], apart: 0.055, stack: 0.016, arch: [0.02, 0.06],
  wires: [{ from: [0.12, 0.05, 1.42], to: [0.15, 0.01, 0.06] }, { from: [-0.12, 0.05, 1.42], to: [-0.15, 0.01, 0.06] }],
  hub: 0.062, quill: 0.011,
};

export const LEG: LegPlan = {
  hip: { x: 0.2, y: -0.5, z: 0.5 }, thigh: 0.8, shank: 1.15,
  down: { thigh: [-12, 72], shank: [-7, 128] }, aside: [-0.1, 0.2], stout: 0.6, toes: 0.4,
};

export const SOFT: Softness = { wing: WING, vanes: FORK.vanes, hand: 88, panel: (p) => 78 + 3 * p, tail: 38, vane: 62, care: 1.15 };

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How a swift holds itself: quick shallow beats, wings drawn back the faster it flies, and one of them dropped into the turn. */
export function manner(p: Pose, speed: number, _: number, out: Pose): Pose {
  const fast = smooth(44, 98, speed) * (1 - p.stand), roll = clamp(-p.headRoll / 0.3, -1, 1), { left, right } = out;
  Object.assign(out, p); out.left = left; out.right = right;
  const one = (from: WingSide, to: WingSide, inside: number): void => {
    const open = 1 - from.fold;
    to.flap = 0.07 + (from.flap - 0.07) * (1 - 0.3 * p.power) - 0.17 * inside * open + 0.05 * Math.max(0, -inside) * open;
    to.sweep = from.sweep * 1.2 + (0.34 * fast + 0.1 * Math.max(0, inside)) * open;
    to.twist = from.twist;
    // In a stoop the wings stay out a little, drawn back like an anchor. Only on the ground they close.
    to.fold = clamp(from.fold + (0.17 * fast + 0.1 * Math.max(0, inside)) * open, 0, 1) * (1 - 0.23 * smooth(0.5, 1, from.fold) * (1 - p.stand));
    to.hand = from.hand * 1.15 - 0.03 * fast; to.billow = from.billow;
  };
  one(p.left, left, -roll); one(p.right, right, roll);
  out.tailSpread = clamp(p.tailSpread * (1 - 0.55 * fast) + 0.3 * Math.abs(roll), 0, 1);
  out.headYaw = 0.6 * p.headYaw; out.headPitch = 0.6 * p.headPitch;
  return out;
}

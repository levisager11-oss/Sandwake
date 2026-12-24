// The Lammer's measures: thick timber arms, a deep sail between them and five battens, and beyond the
// wrist six single feathers as long as a boat, that spread, bend upwards and flutter. A wedge for a tail.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type Rib, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

const batten = (on: Rib["on"], x: number, z: number, length: number, open: number, quick: number): Rib => ({ on, x, z, length, open: open * DEG, shut: 96 * DEG, bow: 2 * DEG, rise: 0.12, arch: 0.36, give: 0.14, thick: 0.078, quick });
const finger = (x: number, z: number, length: number, open: number, shut: number, give: number, quick: number): Rib => ({ on: "hand", x, z, length, open: open * DEG, shut: shut * DEG, bow: 13 * DEG, rise: 0.02, arch: 0.02, give, tilt: 0.34, thick: 0.07, quick });

export const WING: WingPlan = {
  shoulder: { x: 0.98, y: 0.12, z: 0 }, arm: 2.45, forearm: 3.45,
  turn: { arm: [15 * DEG, 76 * DEG], fore: [-13 * DEG, -75 * DEG], hand: [3 * DEG, 87 * DEG] },
  arch: [0.13, -0.09, -0.05], tips: [0.22, 0.5], tip: 8,
  ribs: [
    batten("elbow", 0, 0, 3.7, 98, 30), batten("fore", 1.2, 0, 3.95, 93, 28), batten("fore", 2.45, 0, 4.0, 88, 26.5),
    batten("hand", 0.1, 0.4, 3.95, 76, 25), batten("hand", 0.28, 0.33, 4.2, 62, 24),
    finger(0.42, 0.24, 4.9, 50, 95, 0.62, 21), finger(0.52, 0.13, 5.45, 39.5, 96, 0.72, 19.8), finger(0.6, 0.01, 5.85, 29, 97, 0.8, 18.8),
    finger(0.66, -0.11, 6.1, 18.5, 98, 0.84, 18), finger(0.7, -0.23, 5.95, 8, 99, 0.8, 18.4), finger(0.7, -0.36, 5.3, -2, 100, 0.66, 19.4),
  ],
};
export const PANELS = 5;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const round = (v: number): number => v > 0.92 ? Math.sqrt(Math.max(0.02, 1 - ((v - 0.92) / 0.08) ** 2)) : 1;
/** A vulture's flight feather: broad where it lies over the next one, cut in halfway so that the ends stand free. */
export const FEATHER = {
  ahead: (r: number, v: number): number => (r === 10 ? 0.12 : 0.15 + 0.1 * (1 - smooth(0.4, 0.58, v))) * round(v),
  behind: (_: number, v: number): number => (0.33 + 0.36 * (1 - smooth(0.44, 0.62, v))) * (0.35 + 0.65 * smooth(0, 0.16, v)) * round(v),
};

export const WEDGE: TailPlan = {
  root: { x: 0, y: -0.06, z: 5.12 }, vanes: 11,
  length: (k) => 4.9 - 2.95 * Math.abs((k - 5) / 5) ** 0.95,
  half(_, v) {
    const body = 0.11 + 0.34 * Math.min(1, v / 0.62) ** 0.75;
    return body * (v > 0.66 ? 0.06 + 0.94 * Math.max(0, 1 - ((v - 0.66) / 0.34) ** 1.7) : 1);
  },
  curve: () => 0,
  wide: [12 * DEG, 48 * DEG], apart: 0.14, stack: 0.03, arch: [0.03, 0.1],
  wires: [
    { from: [0.36, 0.08, 3.7], to: [0.42, 0.04, 0.16] }, { from: [-0.36, 0.08, 3.7], to: [-0.42, 0.04, 0.16] },
    { from: [0.05, 0.5, 3.7], to: [0.05, 0.44, 0.08] }, { from: [0, -0.86, 3.7], to: [0, -0.44, 0.08] },
  ],
  hub: 0.17, quill: 0.028,
};

export const LEG: LegPlan = {
  hip: { x: 0.62, y: -1.58, z: 1.35 }, thigh: 1.6, shank: 2.26,
  down: { thigh: [-15, 72], shank: [-14, 128] }, aside: [-0.05, 0.2], stout: 1.65, toes: 1.0,
};

export const SOFT: Softness = { wing: WING, vanes: WEDGE.vanes, hand: 24, panel: (p) => 21 + 1.5 * p, tail: 13, vane: 24, care: 0.6 };

/** Deep and slow: it leans on the air. The fingers close when it is fast and spread when it is slow. */
export function manner(p: Pose, _speed: number, __: number, out: Pose): Pose {
  const { left, right } = out;
  Object.assign(out, p); out.left = left; out.right = right;
  const one = (from: WingSide, to: WingSide): void => {
    const open = 1 - from.fold;
    to.flap = from.flap * (1 + 0.08 * p.power) - 0.05 * open; to.sweep = from.sweep * 0.8; to.twist = from.twist * 0.7;
    // It dives with half-open wings, like a tent. Only on the ground they close.
    to.fold = from.fold * (1 - 0.27 * smooth(0.45, 1, from.fold) * (1 - p.stand)); to.hand = from.hand * 0.7; to.billow = from.billow + 0.12 * open;
  };
  one(p.left, left); one(p.right, right);
  out.headYaw = 1.15 * p.headYaw; out.tailSpread = 0.12 + 0.88 * p.tailSpread;
  return out;
}

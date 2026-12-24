// The Shrike's measures: a small aircraft with the shoulders of a large one. Short broad wings with a
// round end, whose ribs stand out beyond the hem as thorns; a long narrow tail that is never still.
import type { Pose, WingSide } from "../../../core/types";
import type { Softness } from "../life";
import { DEG, type WingPlan } from "../rig";
import type { LegPlan, TailPlan } from "../tail";

export const WING: WingPlan = {
  shoulder: { x: 0.7, y: 0.1, z: -0.05 }, arm: 1.2, forearm: 1.55,
  turn: { arm: [22 * DEG, 77 * DEG], fore: [-24 * DEG, -76 * DEG], hand: [4 * DEG, 88 * DEG] },
  arch: [0.2, -0.14, -0.16], tips: [0.26, 0.6], tip: 4,
  ribs: [
    { on: "elbow", x: 0, z: 0, length: 2.3, open: 99 * DEG, shut: 98 * DEG, bow: 0, rise: 0.16, arch: 0.42, give: 0.12, thick: 0.05, quick: 74 },
    { on: "fore", x: 0.8, z: 0, length: 2.5, open: 90 * DEG, shut: 96 * DEG, bow: 0, rise: 0.17, arch: 0.44, give: 0.15, thick: 0.05, quick: 68 },
    { on: "hand", x: 0.12, z: 0.19, length: 2.6, open: 71 * DEG, shut: 95 * DEG, bow: 6 * DEG, rise: 0.1, arch: 0.4, give: 0.22, thick: 0.058, quick: 62 },
    { on: "hand", x: 0.23, z: 0.12, length: 2.88, open: 49 * DEG, shut: 96.5 * DEG, bow: 9 * DEG, rise: 0.05, arch: 0.32, give: 0.27, thick: 0.058, quick: 58 },
    { on: "hand", x: 0.31, z: 0.02, length: 3.02, open: 28 * DEG, shut: 98 * DEG, bow: 13 * DEG, rise: 0.02, arch: 0.26, give: 0.3, thick: 0.058, quick: 55 },
    // The leading one is the shorter: that makes the end round and not pointed.
    { on: "hand", x: 0.35, z: -0.1, length: 2.9, open: 7 * DEG, shut: 99.5 * DEG, bow: 27 * DEG, rise: 0, arch: 0.2, give: 0.28, thick: 0.074, quick: 57 },
  ],
};
/** How far each rib stands out beyond the hem (m). */
export const THORN = [0.2, 0.24, 0.3, 0.34, 0.34, 0.22] as const;

export const RUDDER: TailPlan = {
  root: { x: 0, y: 0.02, z: 2.32 }, vanes: 7,
  // Long and narrow, a little shorter outside.
  length: (k) => 3.05 - 0.085 * (k - 3) * (k - 3),
  half(_, v) {
    const body = 0.05 + 0.105 * Math.min(1, v / 0.8) ** 0.7;
    return body * (v > 0.92 ? 0.15 + 0.85 * Math.sqrt(Math.max(0, 1 - ((v - 0.92) / 0.08) ** 2)) : 1);
  },
  curve: () => 0,
  wide: [1.6 * DEG, 17 * DEG], apart: 0.062, stack: 0.02, arch: [0.02, 0.1],
  wires: [
    { from: [0.2, 0.09, 1.62], to: [0.21, 0.02, 0.08] }, { from: [-0.2, 0.09, 1.62], to: [-0.21, 0.02, 0.08] },
    { from: [0.03, 0.3, 1.62], to: [0.03, 0.22, 0.04] },
  ],
  hub: 0.088, quill: 0.014,
};

export const LEG: LegPlan = {
  hip: { x: 0.34, y: -0.98, z: 0.55 }, thigh: 0.82, shank: 0.98,
  down: { thigh: [-17, 72], shank: [-17, 128] }, aside: [-0.05, 0.22], stout: 1.02, toes: 0.6,
};

export const SOFT: Softness = { wing: WING, vanes: RUDDER.vanes, hand: 62, panel: (p) => 52 + 3 * p, tail: 34, vane: 50, care: 1.5 };

const clamp = (x: number, a: number, b: number): number => x < a ? a : x > b ? b : x;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const chance = (n: number, k: number): number => { const s = Math.sin(n * 12.9898 + k * 78.233) * 43758.5453; return 2 * (s - Math.floor(s)) - 1; };

/** Strong and nervous: it beats hard and shut, flicks its tail, snatches at the air with its wingtips and looks about in jerks. */
export function manner(p: Pose, speed: number, t: number, out: Pose): Pose {
  const { left, right } = out, fast = smooth(50, 100, speed) * (1 - p.stand), roll = clamp(-p.headRoll / 0.3, -1, 1);
  Object.assign(out, p); out.left = left; out.right = right;
  // A twitch every now and then, over in a fifth of a second: first the wingtips, then the tail.
  const beat = t / 1.7, n = Math.floor(beat), at = (beat - n) * 1.7, twitch = chance(n, 3) > 0.1 ? Math.exp(-at * 13) * Math.sin(Math.min(1, at * 26) * Math.PI * 0.5) : 0, way = chance(n, 9) > 0 ? 1 : -1;
  const one = (from: WingSide, to: WingSide, inside: number, sign: number): void => {
    const open = 1 - from.fold;
    to.flap = from.flap - 0.08 * inside * open;
    to.sweep = from.sweep + (0.16 * fast + 0.07 * Math.max(0, inside)) * open;
    to.twist = from.twist * 1.15 + 0.14 * twitch * sign * open;
    // In a stoop it closes its fists: the elbows stay out.
    to.fold = clamp(from.fold + 0.1 * fast * open + 0.05 * Math.abs(twitch) * open, 0, 1) * (1 - 0.17 * smooth(0.5, 1, from.fold) * (1 - p.stand));
    to.hand = from.hand * 1.1 + 0.18 * twitch * open; to.billow = from.billow;
  };
  one(p.left, left, -roll, -way); one(p.right, right, roll, way);
  out.tailPitch = p.tailPitch + 0.16 * twitch * (0.4 + 0.6 * p.stand); out.tailRoll = p.tailRoll + 0.12 * twitch * way;
  out.tailSpread = clamp(p.tailSpread + 0.25 * Math.abs(twitch), 0, 1);
  // The head goes from one place to the next in steps, like that of any hunter.
  out.headYaw = p.headYaw * 1.2 + 0.09 * chance(Math.floor(t * 1.3), 5) * (1 - fast); out.headPitch = p.headPitch;
  return out;
}

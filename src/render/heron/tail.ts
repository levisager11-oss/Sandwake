// The tail: nine overlapping vanes on a hub that tips and rolls, moved by four wires. And the legs.
import { bar } from "./cockpit";
import { aim, back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";
import { SHANK, SPUR, TAIL, TAIL_WIRE, THIGH, TOES, VANE, VANES, sideOf } from "./joints";
import type { Cell, Solid, Stop } from "./solid";

type Cells = Record<"bronze" | "steel" | "leather" | "rod" | "canvas" | "dark" | "horn", Cell>;

const DEG = Math.PI / 180;
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export const TAIL_ROOT = { x: 0, y: -0.02, z: 3.46 };

/** The middle vane is the longest and lies on top. */
export const vaneLength = (k: number): number => 2.5 - 0.028 * (k - 4) * (k - 4);
/** Half the width of a vane at a share `v` of its length: a feather, blunt at the end. */
export function vaneHalf(v: number): number {
  const body = 0.055 + 0.2 * Math.min(1, v / 0.85) ** 0.75;
  const end = v > 0.86 ? Math.sqrt(Math.max(0, 1 - ((v - 0.86) / 0.14) ** 2)) : 1;
  return body * (0.12 + 0.88 * end);
}

export interface TailRig { hub: Frame; vanes: Frame[]; wires: Frame[] }

export function createTail(): TailRig {
  return { hub: frame(), vanes: Array.from({ length: VANES }, () => frame()), wires: Array.from({ length: 4 }, () => frame()) };
}

/** Wires: from fairleads on the boom to horns on the hub (x, y, z in aircraft and hub space). */
const WIRES = [
  { from: [0.2, 0.05, 2.62], to: [0.24, 0.02, 0.1] }, { from: [-0.2, 0.05, 2.62], to: [-0.24, 0.02, 0.1] },
  { from: [0.03, 0.27, 2.62], to: [0.03, 0.26, 0.05] }, { from: [0, -0.4, 2.62], to: [0, -0.25, 0.05] },
] as const;

/** `lag` is how far each vane still hangs behind the hub (radians). */
export function solveTail(rig: TailRig, spread: number, tip: number, roll: number, lag: ArrayLike<number>, shiver: number, t: number): void {
  const { hub } = rig;
  place(hub, TAIL_ROOT.x, TAIL_ROOT.y, TAIL_ROOT.z);
  pitch(hub, -tip);
  lift(hub, -roll);
  const s = Math.min(1, Math.max(0, spread)), wide = mix(4.5, 50, s) * DEG;
  for (let k = 0; k < VANES; k++) {
    const f = rig.vanes[k], q = (k - 4) / 4, far = Math.abs(q);
    copy(f, hub);
    // Stacked like a hand of cards, the middle one on top: closed, it hides the others.
    walk(f, q * 0.1, 0.06 - 0.024 * Math.abs(k - 4), 0.06);
    back(f, 90 * DEG - q * wide * (0.94 + 0.06 * far));
    // The fan is arched, more so when it is open, and its outer vanes shiver first.
    lift(f, -far * far * (0.03 + 0.1 * s) + tip * 0.12 + lag[k] + shiver * 0.03 * (0.4 + far) * Math.sin(t * 47 + k * 1.9));
    pitch(f, q * (0.06 + 0.16 * s));
  }
  WIRES.forEach((w, i) => {
    const [x, y, z] = w.to;
    const bx = hub[9] + hub[0] * x + hub[3] * y + hub[6] * z, by = hub[10] + hub[1] * x + hub[4] * y + hub[7] * z, bz = hub[11] + hub[2] * x + hub[5] * y + hub[8] * z;
    const f = rig.wires[i], d = aim(f, w.from[0], w.from[1], w.from[2], bx, by, bz, 0, 1, 0);
    f[0] *= d; f[1] *= d; f[2] *= d;
  });
}

export function buildTail(s: Solid, cells: Cells): void {
  const g = frame();
  s.shade = 1;
  s.bone = 0;
  s.cell = cells.leather;
  // A gaiter closes the gap between the boom and the hub.
  aim(g, 0, -0.03, TAIL_ROOT.z - 0.1, 0, -0.03, TAIL_ROOT.z + 1, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.15, q: 0.17 }, { x: 0.05, r: 0.165, q: 0.185 }, { x: 0.09, r: 0.13, q: 0.15 }, { x: 0.13, r: 0.14, q: 0.16 }, { x: 0.17, r: 0.11, q: 0.13 }], 16, false);
  s.cell = cells.steel;
  for (const w of WIRES) {
    const [x, y, z] = w.from;
    bar(s, [x * 0.8, y * 0.6, z], [x, y, z], 0.03, 0.07, [0, 0, 1]);
  }
  s.bone = TAIL;
  s.cell = cells.bronze;
  aim(g, 0, 0, -0.02, 0, 0, 1, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.07, q: 0.09 }, { x: 0.03, r: 0.1, q: 0.15 }, { x: 0.16, r: 0.1, q: 0.19 }, { x: 0.3, r: 0.085, q: 0.19 }, { x: 0.34, r: 0.05, q: 0.15 }], 16);
  s.cell = cells.steel;
  for (const w of WIRES) bar(s, [w.to[0] * 0.3, w.to[1] * 0.3, w.to[2]], w.to, 0.035, 0.05, [0, 0, 1]);
  s.cell = cells.rod;
  for (let i = 0; i < WIRES.length; i++) {
    s.bone = TAIL_WIRE + i;
    s.place(place(g, 0, 0, 0)).turned([{ x: 0, r: 0.012 }, { x: 1, r: 0.012 }], 5, false);
  }
  for (let k = 0; k < VANES; k++) {
    s.bone = VANE + k;
    const L = vaneLength(k), n = 8, quill: Stop[] = [];
    for (let i = 0; i <= n; i++) {
      const t = i / n;
      quill.push({ x: -0.04 + (L * 0.86 + 0.04) * t, r: 0.017 * (1 - 0.8 * t) + 0.003, q: 0.02 * (1 - 0.75 * t) + 0.003 });
    }
    s.cell = cells.horn;
    s.place(place(g, 0, 0, 0)).turned(quill, 7);
    s.cell = cells.bronze;
    s.place(g).turned([{ x: -0.05, r: 0.016, q: 0.03 }, { x: -0.03, r: 0.02, q: 0.045 }, { x: 0.16, r: 0.02, q: 0.042 }, { x: 0.18, r: 0.016, q: 0.03 }], 9);
  }
}

const HIP = { x: 0.3, y: -1.1, z: 0.86 };
const THIGH_LONG = 0.95, SHANK_LONG = 1.1;
/** How far under the shoulders the feet stand when the legs are out (m). */
export const FEET = -2.95;

export interface LegRig { thigh: Frame; shank: Frame; toes: Frame; spur: Frame }
export const createLeg = (): LegRig => ({ thigh: frame(), shank: frame(), toes: frame(), spur: frame() });

/**
 * Tucked, the legs trail along the belly as a heron's do. Out, they stand like a wader's, or
 * dangle: `swing` moves them, and `hang` (0 to 1) lets the toes droop while nothing carries them.
 */
export function solveLeg(rig: LegRig, out: number, swing: { thigh: number; shank: number; sway: number }, hang: number): void {
  const t = Math.min(1, Math.max(0, out)), a = t * t * (3 - 2 * t);
  const { thigh, shank, toes, spur } = rig;
  place(thigh, HIP.x, HIP.y, HIP.z);
  lift(thigh, mix(-0.07, 0.2, a) + swing.sway * a);
  back(thigh, 90 * DEG);
  copy(shank, thigh);
  lift(thigh, -mix(-19, 72, a) * DEG + swing.thigh * 0.8 * a);
  shank[9] = thigh[9] + thigh[0] * THIGH_LONG; shank[10] = thigh[10] + thigh[1] * THIGH_LONG; shank[11] = thigh[11] + thigh[2] * THIGH_LONG;
  copy(toes, shank);
  lift(shank, -mix(-19, 128, a) * DEG + (swing.thigh + swing.shank) * a);
  toes[9] = shank[9] + shank[0] * SHANK_LONG; toes[10] = shank[10] + shank[1] * SHANK_LONG; toes[11] = shank[11] + shank[2] * SHANK_LONG;
  copy(spur, toes);
  const droop = hang * a, trail = (swing.thigh + swing.shank) * a;
  lift(toes, -mix(-12, 180, a) * DEG + 0.95 * droop + trail);
  lift(spur, -mix(-26, 8, a) * DEG - 0.7 * droop + trail);
}

export function buildLeg(s: Solid, side: number, cells: Cells): void {
  const j = sideOf(side), g = frame();
  s.mirror = side === 1; s.shade = 0.9;
  s.bone = j + THIGH;
  // A drumstick in lapped metal over a leather boot.
  s.cell = cells.bronze;
  s.place(place(g, 0, 0, 0)).turned([
    { x: -0.06, r: 0.07, q: 0.09 }, { x: 0, r: 0.13, q: 0.15 }, { x: 0.14, r: 0.15, q: 0.17 }, { x: 0.32, r: 0.13, q: 0.145 }, { x: 0.48, r: 0.105, q: 0.115 }, { x: 0.49, r: 0.09, q: 0.1 },
  ], 14);
  s.cell = cells.leather;
  s.place(g).turned([{ x: 0.48, r: 0.092, q: 0.1 }, { x: 0.6, r: 0.078, q: 0.084 }, { x: 0.8, r: 0.055 }, { x: 0.86, r: 0.05 }], 12, false);
  s.bone = j + SHANK;
  s.cell = cells.steel;
  aim(g, 0, 0, -0.085, 0, 0, 0.085, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.06 }, { x: 0.01, r: 0.075 }, { x: 0.16, r: 0.075 }, { x: 0.17, r: 0.06 }], 14);
  s.place(place(g, 0, 0, 0)).turned([{ x: 0.03, r: 0.045 }, { x: 0.5, r: 0.042 }, { x: 0.51, r: 0.054 }, { x: 0.57, r: 0.054 }, { x: 0.58, r: 0.034 }], 10);
  s.cell = cells.rod;
  s.place(g).turned([{ x: 0.55, r: 0.027 }, { x: SHANK_LONG - 0.04, r: 0.027 }], 9, false);
  s.cell = cells.bronze;
  s.place(g).turned([{ x: SHANK_LONG - 0.1, r: 0.035 }, { x: SHANK_LONG - 0.06, r: 0.055 }, { x: SHANK_LONG + 0.05, r: 0.055 }, { x: SHANK_LONG + 0.07, r: 0.035 }], 10);
  const toe = (yaw: number, L: number): void => {
    place(g, 0, 0, 0); back(g, yaw);
    s.cell = cells.bronze;
    s.place(g).turned([
      { x: 0.02, r: 0.036 }, { x: L * 0.3, r: 0.034, y: -0.03 }, { x: L * 0.33, r: 0.044, y: -0.03 }, { x: L * 0.4, r: 0.044, y: -0.026 }, { x: L * 0.43, r: 0.03, y: -0.024 },
      { x: L * 0.72, r: 0.026, y: 0.0 }, { x: L * 0.75, r: 0.034, y: 0.004 }, { x: L * 0.8, r: 0.032, y: 0.01 },
    ], 9);
    s.cell = cells.horn;
    s.place(g).turned([{ x: L * 0.78, r: 0.026, y: 0.008 }, { x: L * 0.93, r: 0.016, y: 0.03 }, { x: L * 1.05, r: 0.003, y: 0.062 }], 7);
  };
  s.bone = j + TOES;
  toe(-0.42, 0.5); toe(0, 0.6); toe(0.42, 0.5);
  s.bone = j + SPUR;
  toe(0, 0.32);
  s.mirror = false; s.shade = 1;
}

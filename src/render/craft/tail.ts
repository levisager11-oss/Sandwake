// The tail: overlapping vanes on a hub that tips and rolls, moved by four wires. And the legs.
import { bar } from "./parts";
import { aim, back, copy, frame, lift, pitch, place, walk, type Frame } from "./frame";
import { SHANK, SPUR, TAIL, TAIL_WIRE, THIGH, TOES, VANE } from "./joints";
import { DEG } from "./rig";
import type { Cells } from "./cells";
import { FULL, type Solid, type Stop } from "./solid";

const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

export interface TailPlan {
  /** Where the hub turns. */
  root: { x: number; y: number; z: number };
  vanes: number;
  length(k: number): number;
  /** Half the width of a vane at a share `v` of its length. */
  half(k: number, v: number): number;
  /** How far its quill has curved outwards there (m). */
  curve(k: number, v: number): number;
  /** Half the angle of the fan, closed and spread wide (radians). */
  wide: readonly [number, number];
  /** Sideways and downwards from one vane to the next: they are stacked like a hand of cards. */
  apart: number; stack: number;
  /** How the fan is arched, closed and what opening adds. */
  arch: readonly [number, number];
  /** Wires: from fairleads on the boom to horns on the hub (aircraft and hub space). */
  wires: readonly { from: readonly [number, number, number]; to: readonly [number, number, number] }[];
  /** Radius of the hub, and thickness of a quill at its root. */
  hub: number; quill: number;
}

export interface TailRig { hub: Frame; vanes: Frame[]; wires: Frame[] }

export function createTail(plan: TailPlan): TailRig {
  return { hub: frame(), vanes: Array.from({ length: plan.vanes }, () => frame()), wires: plan.wires.map(() => frame()) };
}

/** `lag` is how far each vane still hangs behind the hub (radians). */
export function solveTail(plan: TailPlan, rig: TailRig, spread: number, tip: number, roll: number, lag: ArrayLike<number>, shiver: number, t: number): void {
  const { hub } = rig, { root } = plan, middle = (plan.vanes - 1) / 2;
  place(hub, root.x, root.y, root.z);
  pitch(hub, -tip);
  lift(hub, -roll);
  const s = Math.min(1, Math.max(0, spread)), wide = mix(plan.wide[0], plan.wide[1], s);
  for (let k = 0; k < plan.vanes; k++) {
    const f = rig.vanes[k], q = (k - middle) / middle, far = Math.abs(q);
    copy(f, hub);
    // The middle one lies on top: closed, it hides the others.
    walk(f, q * plan.apart, 0.06 - plan.stack * Math.abs(k - middle), 0.06);
    back(f, 90 * DEG - q * wide * (0.94 + 0.06 * far));
    // The fan is arched, more so when it is open, and its outer vanes shiver first.
    lift(f, -far * far * (plan.arch[0] + plan.arch[1] * s) + tip * 0.12 + lag[k] + shiver * 0.03 * (0.4 + far) * Math.sin(t * 47 + k * 1.9));
    pitch(f, q * (0.06 + 0.16 * s));
  }
  for (let i = 0; i < plan.wires.length; i++) {
    const w = plan.wires[i], x = w.to[0], y = w.to[1], z = w.to[2];
    const bx = hub[9] + hub[0] * x + hub[3] * y + hub[6] * z, by = hub[10] + hub[1] * x + hub[4] * y + hub[7] * z, bz = hub[11] + hub[2] * x + hub[5] * y + hub[8] * z;
    const f = rig.wires[i], d = aim(f, w.from[0], w.from[1], w.from[2], bx, by, bz, 0, 1, 0);
    f[0] *= d; f[1] *= d; f[2] *= d;
  }
}

export function buildTail(s: Solid, plan: TailPlan, cells: Cells): void {
  const g = frame(), { root } = plan, R = plan.hub / 0.1;
  s.shade = 1;
  s.bone = 0;
  s.cell = cells.leather;
  // A gaiter closes the gap between the boom and the hub.
  aim(g, root.x, root.y - 0.01, root.z - 0.1 * R, root.x, root.y - 0.01, root.z + 1, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.15 * R, q: 0.17 * R }, { x: 0.05 * R, r: 0.165 * R, q: 0.185 * R }, { x: 0.09 * R, r: 0.13 * R, q: 0.15 * R }, { x: 0.13 * R, r: 0.14 * R, q: 0.16 * R }, { x: 0.17 * R, r: 0.11 * R, q: 0.13 * R }], 14, false);
  s.cell = cells.steel;
  for (const w of plan.wires) {
    const [x, y, z] = w.from;
    bar(s, [x * 0.8, y * 0.6, z], [x, y, z], 0.03 * R, 0.07 * R, [0, 0, 1]);
  }
  s.bone = TAIL;
  s.cell = cells.bronze;
  aim(g, 0, 0, -0.02, 0, 0, 1, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.07 * R, q: 0.09 * R }, { x: 0.03 * R, r: 0.1 * R, q: 0.15 * R }, { x: 0.16 * R, r: 0.1 * R, q: 0.19 * R }, { x: 0.3 * R, r: 0.085 * R, q: 0.19 * R }, { x: 0.34 * R, r: 0.05 * R, q: 0.15 * R }], 14);
  s.cell = cells.steel;
  for (const w of plan.wires) bar(s, [w.to[0] * 0.3, w.to[1] * 0.3, w.to[2]], w.to, 0.035 * R, 0.05 * R, [0, 0, 1]);
  s.cell = cells.rod;
  for (let i = 0; i < plan.wires.length; i++) {
    s.bone = TAIL_WIRE + i;
    s.place(place(g, 0, 0, 0)).turned([{ x: 0, r: 0.012 }, { x: 1, r: 0.012 }], s.detail === FULL ? 6 : 4, false);
  }
  for (let k = 0; k < plan.vanes; k++) {
    s.bone = VANE + k;
    const L = plan.length(k), n = 7, quill: Stop[] = [], thick = plan.quill;
    for (let i = 0; i <= n; i++) {
      const t = i / n, v = 0.88 * t;
      quill.push({ x: -0.04 + (L * 0.88 + 0.04) * t, r: thick * (1 - 0.8 * t) + 0.003, q: thick * 1.18 * (1 - 0.75 * t) + 0.003, z: plan.curve(k, v) });
    }
    s.cell = cells.horn;
    s.place(place(g, 0, 0, 0)).turned(quill, 5);
    s.cell = cells.bronze;
    const b = thick / 0.017;
    s.place(g).turned([{ x: -0.05 * b, r: 0.016 * b, q: 0.03 * b }, { x: -0.03 * b, r: 0.02 * b, q: 0.045 * b }, { x: 0.16 * b, r: 0.02 * b, q: 0.042 * b }, { x: 0.18 * b, r: 0.016 * b, q: 0.03 * b }], 7);
  }
}

export interface LegPlan {
  hip: { x: number; y: number; z: number };
  thigh: number; shank: number;
  /** Slope of thigh, shank and toes, tucked and out (degrees, down is positive), and how far the leg stands to the side. */
  down: { thigh: readonly [number, number]; shank: readonly [number, number] };
  aside: readonly [number, number];
  /** Thickness against the Heron's, and length of the toes. */
  stout: number; toes: number;
  /** Skin between the toes. They close like a fan when the legs are tucked away. */
  web?: boolean;
}

/** How far under the shoulders the feet stand when the legs are out (m, negative). */
export function feetOf(p: LegPlan): number {
  const c = Math.cos(p.aside[1]);
  return p.hip.y - (Math.sin(p.down.thigh[1] * DEG) * p.thigh + Math.sin(p.down.shank[1] * DEG) * p.shank) * c - 0.066 * p.stout;
}

export interface LegRig { thigh: Frame; shank: Frame; toes: Frame; spur: Frame }
export const createLeg = (): LegRig => ({ thigh: frame(), shank: frame(), toes: frame(), spur: frame() });

/**
 * Tucked, the legs trail along the belly as a heron's do. Out, they stand like a wader's, or
 * dangle: `swing` moves them, and `hang` (0 to 1) lets the toes droop while nothing carries them.
 */
export function solveLeg(plan: LegPlan, rig: LegRig, out: number, swing: { thigh: number; shank: number; sway: number }, hang: number): void {
  const t = Math.min(1, Math.max(0, out)), a = t * t * (3 - 2 * t);
  const { thigh, shank, toes, spur } = rig, { down, aside } = plan;
  place(thigh, plan.hip.x, plan.hip.y, plan.hip.z);
  lift(thigh, mix(aside[0], aside[1], a) + swing.sway * a);
  back(thigh, 90 * DEG);
  copy(shank, thigh);
  lift(thigh, -mix(down.thigh[0], down.thigh[1], a) * DEG + swing.thigh * 0.8 * a);
  shank[9] = thigh[9] + thigh[0] * plan.thigh; shank[10] = thigh[10] + thigh[1] * plan.thigh; shank[11] = thigh[11] + thigh[2] * plan.thigh;
  copy(toes, shank);
  lift(shank, -mix(down.shank[0], down.shank[1], a) * DEG + (swing.thigh + swing.shank) * a);
  toes[9] = shank[9] + shank[0] * plan.shank; toes[10] = shank[10] + shank[1] * plan.shank; toes[11] = shank[11] + shank[2] * plan.shank;
  copy(spur, toes);
  const droop = hang * a, trail = (swing.thigh + swing.shank) * a;
  lift(toes, -mix(-12, 180, a) * DEG + 0.95 * droop + trail);
  lift(spur, -mix(-26, 8, a) * DEG - 0.7 * droop + trail);
  if (plan.web && a < 1) for (let i = 6; i < 9; i++) toes[i] *= mix(0.28, 1, a);
}

/** `j` is the first joint of this side. */
export function buildLeg(s: Solid, plan: LegPlan, j: number, left: boolean, cells: Cells): void {
  const g = frame(), k = plan.stout, T = plan.thigh, S = plan.shank;
  s.mirror = left; s.shade = 0.9; s.thin = 0.55;
  s.bone = j + THIGH;
  // A drumstick in lapped metal over a leather boot.
  s.cell = cells.bronze;
  s.place(place(g, 0, 0, 0)).turned([
    { x: -0.06 * k, r: 0.07 * k, q: 0.09 * k }, { x: 0, r: 0.13 * k, q: 0.15 * k }, { x: T * 0.15, r: 0.15 * k, q: 0.17 * k }, { x: T * 0.34, r: 0.13 * k, q: 0.145 * k }, { x: T * 0.5, r: 0.105 * k, q: 0.115 * k }, { x: T * 0.51, r: 0.09 * k, q: 0.1 * k },
  ], 12);
  s.cell = cells.leather;
  s.place(g).turned([{ x: T * 0.5, r: 0.092 * k, q: 0.1 * k }, { x: T * 0.63, r: 0.078 * k, q: 0.084 * k }, { x: T * 0.84, r: 0.055 * k }, { x: T - 0.09 * k, r: 0.05 * k }], 10, false);
  s.bone = j + SHANK;
  s.cell = cells.steel;
  aim(g, 0, 0, -0.085 * k, 0, 0, 0.085 * k, 0, 1, 0);
  s.place(g).turned([{ x: 0, r: 0.06 * k }, { x: 0.01, r: 0.075 * k }, { x: 0.16 * k, r: 0.075 * k }, { x: 0.17 * k, r: 0.06 * k }], 12);
  s.place(place(g, 0, 0, 0)).turned([{ x: 0.03, r: 0.045 * k }, { x: S * 0.455, r: 0.042 * k }, { x: S * 0.464, r: 0.054 * k }, { x: S * 0.52, r: 0.054 * k }, { x: S * 0.53, r: 0.034 * k }], 9);
  s.cell = cells.rod;
  s.place(g).turned([{ x: S * 0.5, r: 0.027 * k }, { x: S - 0.04 * k, r: 0.027 * k }], 7, false);
  s.cell = cells.bronze;
  s.place(g).turned([{ x: S - 0.1 * k, r: 0.035 * k }, { x: S - 0.06 * k, r: 0.055 * k }, { x: S + 0.05 * k, r: 0.055 * k }, { x: S + 0.07 * k, r: 0.035 * k }], 9);
  const toe = (yaw: number, L: number): void => {
    place(g, 0, 0, 0); back(g, yaw);
    s.cell = cells.bronze;
    s.place(g).turned([
      { x: 0.02, r: 0.036 * k }, { x: L * 0.3, r: 0.034 * k, y: -0.03 * k }, { x: L * 0.33, r: 0.044 * k, y: -0.03 * k }, { x: L * 0.4, r: 0.044 * k, y: -0.026 * k }, { x: L * 0.43, r: 0.03 * k, y: -0.024 * k },
      { x: L * 0.72, r: 0.026 * k, y: 0.0 }, { x: L * 0.75, r: 0.034 * k, y: 0.004 * k }, { x: L * 0.8, r: 0.032 * k, y: 0.01 * k },
    ], 7);
    s.cell = cells.horn;
    s.place(g).turned([{ x: L * 0.78, r: 0.026 * k, y: 0.008 * k }, { x: L * 0.93, r: 0.016 * k, y: 0.03 * k }, { x: L * 1.05, r: 0.003 * k, y: 0.062 * k }], 6);
  };
  const L = plan.toes;
  s.bone = j + TOES;
  toe(-0.42, L * 0.84); toe(0, L); toe(0.42, L * 0.84);
  if (plan.web) {
    // Drawn in between two toes, like the hem of a sail.
    const side = L * 0.84 * 0.9, sn = Math.sin(0.42), cs = Math.cos(0.42), rim: [number, number][] = [];
    for (const way of [-1, 1]) {
      const edge = Array.from({ length: 6 }, (_, i): [number, number] => { const t = i / 5, slack = 1 - 0.2 * 4 * t * (1 - t); return [(cs * side * (1 - t) + 0.93 * L * t) * slack, way * sn * side * (1 - t) * slack]; });
      rim.push(...(way < 0 ? edge : edge.reverse().slice(1)));
    }
    s.cell = cells.leather;
    s.place(place(g, 0, 0, 0)).plate([[0.06 * L, 0], ...rim], 0.012 * k, 0.004 * k, -0.014 * k);
  }
  s.bone = j + SPUR;
  toe(0, L * 0.53);
  s.mirror = false; s.shade = 1; s.thin = 1;
}

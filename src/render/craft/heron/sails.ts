// Three sails for the Heron, balanced and noble: the great storm, the night with its two moons, and feathers.
import { band, broad, brush, creases, crackle, curve, disc, lay, look, recut, shape, wax, type Sail, type Vat } from "../dyes";
import { amid, type P } from "../sew";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { FAN } from "./plan";

const { cos, sin, PI, exp, hypot } = Math;

/** One arm of a storm seen from above, from its eye outwards. */
const arm = (c: P, r0: number, from: number, turns: number, tight = 0.3): P[] => curve(64, (t) => { const a = t * turns * 2 * PI, r = r0 * exp(tight * a); return [c[0] + r * cos(from + a), c[1] + r * sin(from + a)]; });

const EYE: P = [3.75, 0.86];
const storm: Sail = {
  cloth: "#e4dac6", lengths: ["#ece4d0", "#d6c7a8", "#dccdb4"],
  dyes: [
    { leaves: [0.36, 0.26, 0.20], takes: 0.6, creeps: 0.2, bare: 0.3 },
    { leaves: [0.86, 0.73, 0.59], takes: 0.1, creeps: 1, bare: 0 },
    { leaves: [0.27, 0.23, 0.22], takes: 0.6, creeps: 0.1, bare: 0.2 },
  ],
  look: look(0.22, 1, 1), hide: "#4a2a1e", sleeves: ["#8d7353", "#745a3f"], patches: ["#d9cbaa", "#b39a72", "#e4dac2", "#9a7c5c"], ribbon: ["#5a3626", "#b39673"],
  *wing(v, plan) {
    const { ink: g } = v;
    for (let k = 0; k < 2; k++) {
      const wide = (t: number): number => 0.12 + 1.75 * t ** 2, pts = arm(EYE, 0.26, 0.5 + k * PI, 1.5);
      // Dust runs along behind each arm, and a thin one between them.
      lay(g, 1, 0.8); band(g, arm(EYE, 0.31, 0.5 + k * PI, 1.5), (t) => 1.05 * wide(t)); yield;
      yield* broad(v, pts, wide, 0, 1, 0.12, 28);
      brush(v, arm(EYE, 0.4, 0.5 + k * PI, 1.35), (t) => 0.03 + 0.2 * t, 2, 0.8, 0.5, 5); yield;
    }
    wax(g, "all", 0.04); disc(g, EYE, 0.17); lay(g, 2, 0.9); disc(g, EYE, 0.05);
    creases(v, [[[2.62, -1], [2.7, 2.9]], [[5.2, -1], [5.1, 2.9]], [[0.3, 1.32], [7.8, 1.2]]]);
    recut(v, plan.ribs[1], plan.ribs[2], 0.5, 1, 0, 1, 0.05, -0.09); recut(v, plan.ribs[3], plan.ribs[4], 0, 0.5, 0.3, 1, -0.06, 0.07);
    yield;
  },
  vane(v) {
    // Spread out, the vanes carry the arms on, one round the other.
    const { ink: g, roll } = v, off = 0.03 * (roll() - 0.5);
    lay(g, 1, 0.7); g.fillRect(1.36 + off, -0.3, 0.16, 0.6); g.fillRect(2.3 + off, -0.3, 0.3, 0.6);
    for (const [at, wide] of [[1.12, 0.44], [2.02, 0.5]]) brush(v, curve(8, (t): P => [at + off, -0.3 + 0.6 * t]), () => wide, 0, 0.97, 0.05, 12);
    lay(g, 2, 0.8); g.fillRect(0.76 + off, -0.3, 0.05, 0.6); g.fillRect(1.6 + off, -0.3, 0.05, 0.6);
  },
};

const MOON: P = [3.15, 0.92], RED: P = [5.45, 0.5];
const moons: Sail = {
  cloth: "#ddd5c4", lengths: ["#e6dfce", "#cfc4ae", "#d5ccbb"],
  dyes: [
    { leaves: [0.20, 0.27, 0.38], takes: 0.72, creeps: 0.45, bare: 0.08 },
    { leaves: [0.58, 0.30, 0.23], takes: 0.3, creeps: 0.2, bare: 0.1 },
    { leaves: [0.82, 0.66, 0.50], takes: 0.1, creeps: 0.8, bare: 0 },
  ],
  look: look(0.32, 1, 1), hide: "#33302f", sleeves: ["#6e685e", "#5a5149"], patches: ["#8a8a86", "#c9bfa8", "#6d7076", "#a79a83"], ribbon: ["#3c4049", "#a7a294"],
  *wing(v, plan, side) {
    const { ink: g, roll } = v, { ribs } = plan;
    // Night, laid on with a broad brush along the wing, thinner towards the body where it is already dawn.
    for (let k = 0; k < 9; k++) { const x = 0.5 + 0.35 * k; lay(g, 0, 0.12 + 0.085 * k); shape(g, [...curve(12, (t): P => [x + 0.14 * sin(t * 6 + k * 2), -1.1 + 4 * t]), [8, 2.9], [8, -1.1]]); if (k % 3 === 2) yield; }
    yield;
    for (let k = 0; k < 9; k++) { const z = -1 + k * 0.46; brush(v, curve(20, (t): P => [7.95 - 7.2 * t, z + 0.12 * sin(t * 4 + k) - 0.3 * t]), () => 0.6, 0, 0.86 + 0.14 * roll(), 0.6, 9); yield; }
    // The dunes under it: bare sand along the free edge.
    for (let p = 0; p < 6; p++) {
      const rise = (u: number): number => 0.86 - 0.13 * sin(PI * ((u + p * 0.63) % 1)) ** 1.4, top = curve(12, (u) => amid(ribs[p], ribs[p + 1], u, rise(u))), low = [amid(ribs[p], ribs[p + 1], 1, 1.02), amid(ribs[p], ribs[p + 1], 0, 1.02)];
      wax(g, 0, 0.1); shape(g, [...top, ...low]); lay(g, 2, 0.55); shape(g, [...top, ...low]);
    }
    yield;
    wax(g, "all", 0.05); disc(g, MOON, 0.9); disc(g, RED, 0.3);
    lay(g, 1, 0.92); disc(g, RED, 0.27);
    // Its seas, and the side that lies in the dark.
    for (const [x, z, r, d] of [[-0.3, -0.25, 0.3, 0.2], [0.12, -0.42, 0.2, 0.16], [0.3, 0.15, 0.34, 0.2], [-0.18, 0.38, 0.17, 0.14], [0.02, 0.05, 0.12, 0.24]]) { lay(g, 0, d); disc(g, [MOON[0] + x, MOON[1] + z], r, 0.85); }
    crackle(v, 0, 0.5, MOON, 0.86, 26);
    yield;
    for (let k = 0; k < 210; k++) { const x = 1.2 + 6.6 * roll() ** 0.7, z = -0.9 + 3.2 * roll(); if (hypot(x - MOON[0], z - MOON[1]) < 1.05) continue; wax(g, 0, 0.12); disc(g, [x, z], 0.012 + 0.03 * roll() ** 5); }
    creases(v, [[[2.0, -1], [2.05, 2.9]], [[4.5, -1], [4.42, 2.9]], [[0.3, 1.6], [7.8, 1.5]]], 0.6);
    recut(v, ribs[4], ribs[5], 0.5, 1, 0, 1, 0.05, side ? 0.1 : -0.08);
    yield;
  },
  vane(v, k) {
    const { ink: g, roll } = v;
    brush(v, curve(10, (t): P => [2.6 - 2.3 * t, 0]), () => 0.62, 0, 0.92, 0.3, 14);
    wax(g, 0, 0.08); const x = 2.2 - 0.05 * Math.abs(k - 4); shape(g, [[x, -0.3], [x - 0.06, 0], [x + 0.05, 0.3], [2.7, 0.3], [2.7, -0.3]]);
    lay(g, 2, 0.5); g.fillRect(x, -0.3, 0.7, 0.6);
    for (let i = 0; i < 9; i++) { wax(g, 0, 0.12); disc(g, [0.7 + 1.4 * roll(), 0.4 * (roll() - 0.5)], 0.01 + 0.02 * roll() ** 3); }
  },
};

/** One feather between two lines, its quill in the middle: barbs that slant outwards, an eye before its end. */
function plume(v: Vat, at: (u: number, t: number) => P, wide: number, eye: number): void {
  const { ink: g, roll } = v;
  lay(g, 2, 0.6); shape(g, [...curve(14, (t) => at(0.5 - 0.46 * sin(PI * Math.min(1, 0.18 + 0.72 * t)) ** 0.6, t)), ...curve(14, (t) => at(0.5 + 0.46 * sin(PI * Math.min(1, 0.18 + 0.72 * t)) ** 0.6, t)).reverse()]);
  g.lineCap = "round";
  for (const way of [-1, 1]) for (let k = 0; k < 24; k++) {
    // Here and there two of them have parted.
    if (roll() < 0.06) continue;
    const t = 0.04 + 0.9 * k / 24, out = 0.44 * sin(PI * Math.min(1, 0.2 + 0.72 * t)) ** 0.55 * (0.88 + 0.12 * roll());
    lay(g, 0, 0.62 + 0.38 * roll()); g.lineWidth = wide * (0.062 + 0.02 * roll());
    g.beginPath(); const a = at(0.5, t), m = at(0.5 + way * out * 0.55, t + 0.045), b = at(0.5 + way * out, t + 0.13); g.moveTo(a[0], a[1]); g.quadraticCurveTo(m[0], m[1], b[0], b[1]); g.stroke();
  }
  const c = at(0.5, eye), r = 0.27 * wide;
  wax(g, "all", 0.05); disc(g, c, r * 1.25, 1.25); lay(g, 0, 0.9); disc(g, c, r * 1.02, 1.25); wax(g, "all", 0.1); disc(g, c, r * 0.8, 1.25); lay(g, 1, 0.95); disc(g, [c[0], c[1] + r * 0.12], r * 0.6, 1.25);
  wax(g, 0, 0.06); g.lineWidth = 0.035 * wide; g.beginPath(); for (let k = 0; k <= 8; k++) { const q = at(0.5, 0.02 + k / 8 * (eye - 0.1)); if (k) g.lineTo(q[0], q[1]); else g.moveTo(q[0], q[1]); } g.stroke();
}
const feather: Sail = {
  cloth: "#e6ddca", lengths: ["#eee6d4", "#dacdb2", "#e0d3bc"],
  dyes: [
    { leaves: [0.56, 0.31, 0.26], takes: 0.42, creeps: 0.15, bare: 0.12 },
    { leaves: [0.22, 0.20, 0.21], takes: 0.65, creeps: 0.1, bare: 0.1 },
    { leaves: [0.90, 0.74, 0.64], takes: 0.08, creeps: 0.9, bare: 0 },
  ],
  look: look(0.42, 1, 1), hide: "#3f2a24", sleeves: ["#a38b6b", "#7d6249"], patches: ["#ddd0b4", "#c2ac86", "#b98a70", "#e9e0cc"], ribbon: ["#6b3228", "#c49c84"],
  *wing(v, { ribs }) {
    for (let p = 0; p < 6; p++) {
      for (const [u0, u1] of p ? [[0, 1]] : [[0, 0.5], [0.5, 1]]) plume(v, (u, t) => amid(ribs[p], ribs[p + 1], u0 + (u1 - u0) * u, 0.05 + 0.93 * t), p ? 0.8 + 0.1 * p : 0.72, 0.8);
      yield;
    }
    creases(v, [[[0.3, 1.0], [7.8, 0.9]], [[3.3, -1], [3.3, 2.9]]], 0.6);
    yield;
  },
  vane(v, k) { plume(v, (u, t) => [0.3 + 2.2 * t, (u - 0.5) * 2.1 * FAN.half(k, 0.6)], 0.46, 0.84); },
};

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"heron">, Sail> = { "heron-storm": storm, "heron-moons": moons, "heron-feather": feather, ...forEverybody({ fan: FAN, at: [0.52, 0.60], wide: 0.088, thread: 0.9, thin: 1 }) };

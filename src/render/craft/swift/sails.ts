// Three sails for the Swift, light and quick: a flock on the evening air, a moth's eyes, and a courier's stripes.
import { band, brush, creases, curve, disc, lay, look, recut, shape, wax, type Sail, type Vat } from "../dyes";
import type { Pen } from "../paint";
import { amid, type P } from "../sew";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { FORK } from "./plan";

const { cos, sin, PI, max, min } = Math;

/** A swift as one sees it against the sky: two sickles, a head, a fork. `tilt` narrows one of its wings. */
const BIRD: readonly P[] = [[0, -0.3], [0.1, -0.2], [0.3, -0.2], [0.62, -0.02], [1, 0.42], [0.6, 0.16], [0.3, 0.06], [0.11, 0.1], [0.1, 0.36], [0.2, 0.66], [0.02, 0.46]];
function bird(g: Pen, [x, z]: P, size: number, turn: number, tilt: number): void {
  const c = cos(turn) * size, s = sin(turn) * size, at = (a: number, b: number): P => [x + a * c - b * s, z + a * s + b * c];
  shape(g, [...BIRD.map(([a, b]) => at(a * (1 - max(0, tilt)), b)), ...BIRD.map(([a, b]) => at(-a * (1 + min(0, tilt)), b)).reverse()]);
}

/** The way the flock takes: from the body over the wrist out to the tip. */
const way = (t: number): P => [0.35 + 4.75 * t, 0.6 - 0.32 * sin(PI * min(1, t * 1.1)) + 0.7 * t ** 8];
const flock: Sail = {
  cloth: "#dccfc4", lengths: ["#e8ddd0", "#d2c1b6", "#e0d2c4"],
  dyes: [
    { leaves: [0.22, 0.28, 0.38], takes: 0.68, creeps: 1, bare: 0 },
    { leaves: [0.15, 0.14, 0.16], takes: 0.8, creeps: 0.05, bare: 0.1 },
    { leaves: [0.93, 0.79, 0.70], takes: 0.05, creeps: 1, bare: 0 },
  ],
  look: look(0.3, 0.45, 1.02), hide: "#3a2c2a", sleeves: ["#8d7a6c", "#8d7a6c"], patches: ["#c9b4a4", "#a08a86"], ribbon: ["#7a5a5c", "#c9b0a2"],
  *wing(v, plan) {
    const { ink: g, roll } = v, { ribs } = plan;
    // Dusk comes in from the tip.
    for (let k = 0; k < 6; k++) { lay(g, 0, 0.16 + 0.15 * k); shape(g, [...curve(12, (t): P => [2.0 + 0.44 * k + 0.35 * sin(t * 5 + k), -0.9 + 2.8 * t]), [6, 1.9], [6, -0.9]]); }
    for (let k = 0; k < 4; k++) { lay(g, 2, 0.2 + 0.13 * k); band(g, curve(30, (t) => { const [x, z] = way(t); return [x, z + 0.2]; }), (t) => (1.5 - 0.3 * k) * (1 - 0.5 * t)); }
    yield;
    // Large ones over the body, ever smaller and closer together towards the tip; each keeps its distance. Dark against the
    // light, and light where it has become dark: there the last sun is on their wings.
    const there: [number, number, number][] = [];
    for (let k = 0; k < 700 && there.length < 90; k++) {
      const t = roll(), [x, z] = way(t), [x1, z1] = way(t + 0.02), size = (0.4 * (1 - t) ** 1.1 + 0.085) * (0.8 + 0.35 * roll()), off = 0.12 + (roll() + roll() - 1) * 0.75 * (1 - 0.5 * t);
      if (there.some(([a, b, r]) => Math.hypot(a - x, b - z - off) < 0.86 * (r + size))) continue;
      there.push([x, z + off, size]);
      if (x > 2.75 + 0.3 * roll()) wax(g, "all", 0.12); else lay(g, 1, 0.85 + 0.15 * roll());
      bird(g, [x, z + off], size, Math.atan2(z1 - z, x1 - x) + PI / 2 + (roll() - 0.5) * 0.6, (roll() - 0.5) * 0.8);
    }
    yield;
    recut(v, ribs[1], ribs[2], 0, 1, 0, 1, 0.04, -0.05);
    creases(v, [[[1.62, -0.9], [1.66, 1.8]], [[3.3, -0.9], [3.24, 1.8]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g, roll } = v, L = FORK.length(k), far = Math.abs(k - 3.5) / 3.5;
    for (let i = 0; i < 5; i++) { lay(g, 0, 0.2 + 0.19 * i); g.fillRect(L * (0.35 + 0.11 * i), -0.2, 3, 0.4); }
    for (let i = 0; i < 4 + 5 * far; i++) { const t = (i + 0.6) / (5 + 5 * far); if (t > 0.5) wax(g, "all", 0.12); else lay(g, 1, 0.85); bird(g, [0.25 + (L - 0.35) * t, 0.07 * (roll() - 0.5)], 0.1 - 0.04 * t, PI / 2 + 0.5 * (roll() - 0.5), 0.5 * (roll() - 0.5)); }
  },
};

/** An eye that has never seen anything: rings, a pupil, and a glint where there is no light. */
function eye(v: Vat, [x, z]: P, r: number): void {
  const { ink: g } = v;
  wax(g, "all", 0.03); disc(g, [x, z], r * 1.16);
  lay(g, 1, 0.92); disc(g, [x, z], r); wax(g, "all", 0.05); disc(g, [x, z], r * 0.83);
  lay(g, 2, 0.95); disc(g, [x, z], r * 0.72); lay(g, 0, 0.5); disc(g, [x, z], r * 0.72);
  wax(g, 0, 0.1); disc(g, [x, z], r * 0.6);
  lay(g, 1, 1); disc(g, [x + r * 0.04, z + r * 0.04], r * 0.42);
  wax(g, "all", 0.06); shape(g, [...curve(8, (t): P => [x + r * 0.32 * cos(3.4 + 1.6 * t), z + r * 0.32 * sin(3.4 + 1.6 * t)]), ...curve(8, (t): P => [x + r * 0.2 * cos(5 - 1.6 * t), z + r * 0.24 * sin(5 - 1.6 * t)])]);
}
const moth: Sail = {
  cloth: "#dccdac", lengths: ["#e4d8bc", "#cfbd98", "#d8c8a4"],
  dyes: [
    { leaves: [0.56, 0.42, 0.30], takes: 0.22, creeps: 0.7, bare: 0.05 },
    { leaves: [0.20, 0.17, 0.16], takes: 0.7, creeps: 0.15, bare: 0.12 },
    { leaves: [0.44, 0.55, 0.62], takes: 0.12, creeps: 0.2, bare: 0.1 },
  ],
  look: look(0.2, 0.45, 1.02), hide: "#41301f", sleeves: ["#9a8258", "#9a8258"], patches: ["#c9b78e", "#8f7a55"], ribbon: ["#6b5334", "#cdbb94"],
  *wing(v, plan) {
    const { ink: g, roll } = v, { ribs } = plan, n = ribs.length - 1;
    // Fur over the arm, scales in scalloped rows towards the hem.
    for (let k = 0; k < 70; k++) { const x = 0.2 + 5 * roll(), from = x < 1.9 ? -0.62 + 0.14 * x : -0.35 + 0.115 * (x - 1.9) ** 2; lay(g, 0, 0.45 + 0.5 * roll()); g.lineWidth = 0.05 + 0.05 * roll(); g.lineCap = "round"; g.beginPath(); g.moveTo(x, from); g.lineTo(x + 0.1 * roll(), from + (0.3 + 0.4 * roll()) * (1 - 0.1 * x)); g.stroke(); }
    yield;
    for (const [v0, v1, dye, deep] of [[0.62, 0.72, 0, 0.75], [0.79, 0.83, 1, 0.8], [0.9, 1.02, 0, 0.95]] as const) for (let p = 0; p < n; p++) {
      const bow = (u: number): number => -0.07 * sin(PI * u);
      lay(g, dye, deep); shape(g, [...curve(8, (u) => amid(ribs[p], ribs[p + 1], u, v0 + bow(u))), ...curve(8, (u) => amid(ribs[p], ribs[p + 1], 1 - u, v1 + bow(u)))]);
    }
    yield;
    eye(v, [2.36, 0.36], 0.43); eye(v, [0.82, 0.62], 0.2);
    lay(g, 1, 0.7); for (let k = 0; k < 60; k++) disc(g, [0.3 + 4.8 * roll(), -0.3 + 1.8 * roll()], 0.008 + 0.014 * roll());
    recut(v, ribs[2], ribs[3], 0.5, 1, 0, 1, 0, -0.05);
    creases(v, [[[1.62, -0.9], [1.66, 1.8]], [[3.6, -0.9], [3.54, 1.8]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, L = FORK.length(k);
    lay(g, 0, 0.8); g.fillRect(0.1, -0.2, 0.3 * L, 0.4); g.fillRect(0.56 * L, -0.2, 0.09 * L, 0.4); g.fillRect(0.9 * L, -0.2, L, 0.4);
    lay(g, 1, 0.8); g.fillRect(0.49 * L, -0.2, 0.035 * L, 0.4);
    if (k === 0 || k === 7) eye(v, [0.77 * L, 0], 0.085); else { lay(g, 1, 0.85); disc(g, [0.77 * L, 0], 0.045); }
  },
};

const courier: Sail = {
  cloth: "#e8e1d3", lengths: ["#f0eadd", "#dcd2c0", "#e4dccb"],
  dyes: [
    { leaves: [0.17, 0.19, 0.24], takes: 0.72, creeps: 0.2, bare: 0.2 },
    { leaves: [0.78, 0.55, 0.32], takes: 0.2, creeps: 0.1, bare: 0.1 },
    { leaves: [0.82, 0.80, 0.78], takes: 0.1, creeps: 1, bare: 0 },
  ],
  look: look(0.2, 0.45, 1.02), hide: "#2f2926", sleeves: ["#a8987c", "#a8987c"], patches: ["#d8cbb2", "#b08f5c"], ribbon: ["#b08a48", "#e0d6c2"],
  *wing(v, plan) {
    const { ink: g } = v, { ribs } = plan;
    // Each narrower than the last, all of them slanting back as if the wind had laid them so.
    for (const [x, wide] of [[2.2, 0.62], [3.12, 0.4], [3.78, 0.25], [4.24, 0.14]]) {
      const line = curve(16, (t): P => [x + 0.75 * t + 0.25 * t * t, -0.75 + 2.6 * t]);
      lay(g, 2, 0.6); band(g, line, () => wide * 1.35); brush(v, line, () => wide, 0, 0.97, 0.06, 12);
      // A thread of saffron runs ahead of each.
      lay(g, 1, 0.95); band(g, line.map(([a, b]): P => [a - wide * 0.5 - 0.1, b]), () => 0.075);
      yield;
    }
    lay(g, 0, 0.9); band(g, curve(16, (t): P => [0.98 - 0.12 * t, -0.8 + 2.4 * t]), () => 0.14); lay(g, 1, 0.95); band(g, curve(16, (t): P => [0.76 - 0.12 * t, -0.8 + 2.4 * t]), () => 0.09);
    recut(v, ribs[4], ribs[5], 0, 1, 0, 1, 0.05, 0);
    creases(v, [[[1.62, -0.9], [1.66, 1.8]], [[3.3, -0.9], [3.24, 1.8]], [[0.2, 0.55], [5.4, 0.6]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, L = FORK.length(k), outer = k === 0 || k === 7;
    lay(g, 0, 0.95); g.fillRect(0.42 * L, -0.2, (outer ? 0.36 : 0.3) * L, 0.4);
    lay(g, 0, 0.9); g.fillRect(0.92 * L, -0.2, L, 0.4); lay(g, 1, 0.95); g.fillRect(0.355 * L, -0.2, 0.04 * L, 0.4); g.fillRect(0.86 * L, -0.2, 0.025 * L, 0.4);
  },
};

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"swift">, Sail> = { "swift-flock": flock, "swift-moth": moth, "swift-courier": courier, ...forEverybody({ fan: FORK, at: [0.50, 0.55], wide: 0.052, thread: 0.4, thin: 1.02 }) };

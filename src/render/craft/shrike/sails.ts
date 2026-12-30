// Three sails for the Shrike, dark and sharp: thorns, an ember in soot, and the bars of a hawk.
import { creases, curve, disc, lay, look, recut, shape, wax, type Sail } from "../dyes";
import type { Pen } from "../paint";
import { amid, type P } from "../sew";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { RUDDER } from "./plan";

const { sin, PI } = Math;
type At = (u: number, v: number) => P;

/** A thorn: broad at `from`, its point at `to`, bent to one side on the way. */
function thorn(g: Pen, at: At, u: number, wide: number, from: number, to: number, bend: number): void {
  const side = (s: number): P[] => curve(10, (t) => at(u + bend * t * t + s * wide / 2 * (1 - t) ** 1.25, from + (to - from) * t));
  shape(g, [...side(-1), ...side(1).reverse()]);
}
const thorns: Sail = {
  cloth: "#d9d2c3", lengths: ["#e4ddcf", "#c9bfab", "#d2c8b5"],
  dyes: [
    { leaves: [0.17, 0.16, 0.17], takes: 0.75, creeps: 0.12, bare: 0.15 },
    { leaves: [0.56, 0.30, 0.23], takes: 0.35, creeps: 0.35, bare: 0.12 },
    { leaves: [0.80, 0.72, 0.64], takes: 0.12, creeps: 1, bare: 0 },
  ],
  look: look(0.22, 0.8, 0.86), hide: "#241e1c", sleeves: ["#5a5048", "#4a413b"], patches: ["#bdb09a", "#8f4b39", "#d8cfbd"], ribbon: ["#6b2f24", "#a4786a"],
  *wing(v, plan) {
    const { ink: g, roll } = v, { ribs } = plan;
    for (let p = 0; p < 6; p++) {
      const at: At = (u, w) => amid(ribs[p], ribs[p + 1], u, w), many = p === 0 ? 3 : 2;
      lay(g, 2, 0.6); shape(g, [...curve(6, (t) => at(t, 0.62)), ...curve(6, (t) => at(1 - t, 1.02))]);
      // From the hem black ones, and between them red ones that grow the other way.
      for (let k = 0; k < many; k++) { lay(g, 0, 0.97); thorn(g, at, (k + 0.5) / many, 0.94 / many, 1.04, 0.2 + 0.12 * roll(), 0.05); }
      for (let k = 0; k <= many; k++) { lay(g, 1, 0.92); thorn(g, at, Math.min(0.94, Math.max(0.06, k / many)), 0.62 / many, 0, 0.52 + 0.08 * roll(), 0); }
      yield;
    }
    lay(g, 1, 0.85); shape(g, [[0.2, -1.05], [3.7, -0.5], [3.4, 0.05], [2.5, 0.2], [1.8, 0.45], [0.7, 0.12], [0.2, 0]]);
    recut(v, ribs[2], ribs[3], 0.5, 1, 0, 1, 0, 0.1); creases(v, [[[2.4, -1], [2.45, 2.9]], [[4.4, -1], [4.3, 2.9]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, L = RUDDER.length(k), at: At = (u, w) => [w * L, (u - 0.5) * 0.34];
    lay(g, 1, 0.9); g.fillRect(0, -0.2, 0.3 * L, 0.4); wax(g, 1, 0); for (const u of [0, 1]) thorn(g, at, u, 0.9, 0.31, 0.12, 0);
    lay(g, 0, 0.97); thorn(g, at, 0.5, 1.3, 1.02, 0.62, 0); thorn(g, at, 0.5, 1.0, 0.64, 0.36, 0);
  },
};

/** The burning cut: from the wrist across the hand to the hem. */
const CUT = curve(24, (t): P => [3.3 + 1.75 * t + 0.35 * sin(t * PI), -0.35 + 2.95 * t]);
const ember: Sail = {
  cloth: "#cfc6b6", lengths: ["#dad2c4", "#bdb3a1", "#c8beac"],
  dyes: [
    { leaves: [0.15, 0.14, 0.15], takes: 0.88, creeps: 0.35, bare: 0 },
    { leaves: [0.72, 0.31, 0.19], takes: 0.12, creeps: 0.35, bare: 0.08 },
    { leaves: [0.42, 0.24, 0.19], takes: 0.45, creeps: 0.8, bare: 0 },
  ],
  look: look(0.34, 0.8, 0.86), hide: "#1f1a19", sleeves: ["#3d3633", "#332d2b"], patches: ["#4a403b", "#7a4030", "#57504a"], ribbon: ["#8a3a22", "#4a2f28"],
  *wing(v, plan) {
    const { ink: g, roll } = v, { ribs } = plan;
    for (let p = 0; p < 6; p++) for (let k = 0; k < 4; k++) { lay(g, 0, 0.8 + 0.2 * roll()); shape(g, [...curve(4, (t) => amid(ribs[p], ribs[p + 1], k / 4, -0.1 + 1.14 * t)), ...curve(4, (t) => amid(ribs[p], ribs[p + 1], (k + 1.03) / 4, 1.04 - 1.14 * t))]); }
    lay(g, 0, 0.9); shape(g, [[0.2, -1.05], [6.9, -1.05], [6.4, 0.6], [3.4, 0.05], [1.8, 0.5], [0.2, 0.1]]);
    yield;
    // Burnt through along the threads: jagged on both sides, brightest in its middle.
    const jag = (wide: number, wild: number): P[] => { const l: P[] = [], r: P[] = []; for (const [i, [x, z]] of CUT.entries()) { const w = wide * sin(PI * (0.12 + 0.82 * i / 24)) ** 0.8; l.push([x - w - wild * roll(), z + 0.1 * roll()]); r.push([x + w * 0.85 + wild * roll() * 1.6, z - 0.2 * roll()]); } return [...l, ...r.reverse()]; };
    const torn = jag(0.4, 0.3);
    wax(g, 0, 0.32); shape(g, jag(0.55, 0.34)); lay(g, 2, 0.95); shape(g, torn);
    wax(g, 0, 0.02); shape(g, torn); yield;
    wax(g, 2, 0.1); const hot = jag(0.27, 0.2); shape(g, hot); lay(g, 1, 0.98); shape(g, torn); wax(g, 1, 0.55); shape(g, jag(0.1, 0.1));
    // Sparks that have flown on.
    for (let k = 0; k < 46; k++) { const t = roll(), far = roll() ** 2, [x, z] = CUT[Math.floor(t * 24)], c: P = [x + 0.5 + 1.7 * far, z + 0.5 * (roll() - 0.3)], r = 0.05 * (1 - far) * roll() + 0.012; wax(g, 0, 0.08); disc(g, c, r, 0.8); lay(g, 1, 0.95); disc(g, c, r, 0.8); }
    recut(v, ribs[4], ribs[5], 0, 0.5, 0, 1, 0.03, 0.1); creases(v, [[[2.4, -1], [2.45, 2.9]], [[0.2, 1.1], [6.9, 1.0]]], 0.75);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, L = RUDDER.length(k), out = Math.abs(k - 3), x = (0.6 + 0.055 * out) * L;
    lay(g, 0, 0.95); g.fillRect(0, -0.2, 4, 0.4);
    const teeth = (from: number, to: number): P[] => [...curve(9, (t): P => [from + 0.05 * (Math.round(t * 9) % 2), -0.2 + 0.4 * t]), ...curve(9, (t): P => [to + 0.09 * (Math.round(t * 9 + k) % 2), 0.2 - 0.4 * t])];
    wax(g, 0, 0.03); shape(g, teeth(x, x + 0.24 * L)); lay(g, 2, 0.8); shape(g, teeth(x, x + 0.24 * L)); wax(g, 2, 0.1); shape(g, teeth(x + 0.05 * L, x + 0.18 * L)); lay(g, 1, 0.97); shape(g, teeth(x, x + 0.24 * L));
  },
};

/** A bar like a sickle, thin and wide, its points to the front. */
function sickle(g: Pen, at: At, u: number, w: number, wide: number, deep: number): void {
  shape(g, [...curve(12, (t) => at(Math.min(1.02, Math.max(-0.02, u + wide * (t - 0.5))), w + deep * (2.1 * sin(PI * t) - 0.9))), ...curve(12, (t) => at(Math.min(1.02, Math.max(-0.02, u + wide * (0.5 - t))), w + deep * (0.7 * sin(PI * t) - 1.1)))]);
}
const hawk: Sail = {
  cloth: "#d8ccb6", lengths: ["#e2d8c6", "#c8b797", "#d2c3a8"],
  dyes: [
    { leaves: [0.72, 0.55, 0.42], takes: 0.25, creeps: 0.8, bare: 0 },
    { leaves: [0.19, 0.16, 0.16], takes: 0.72, creeps: 0.1, bare: 0.18 },
    { leaves: [0.52, 0.35, 0.27], takes: 0.35, creeps: 0.8, bare: 0 },
  ],
  look: look(0.48, 0.8, 0.86), hide: "#2c221d", sleeves: ["#6b5440", "#5a4636"], patches: ["#b08a66", "#8a5f44", "#cdbb9c"], ribbon: ["#5a3a28", "#b8936c"],
  *wing(v, plan) {
    const { ink: g, roll } = v, { ribs } = plan;
    for (let p = 0; p < 6; p++) {
      const at: At = (u, w) => amid(ribs[p], ribs[p + 1], u, w), many = p === 0 ? 3 : p < 3 ? 2 : 1.5;
      lay(g, 0, 0.72 + 0.2 * roll()); shape(g, [...curve(6, (t) => at(-0.02, t * 0.9)), ...curve(6, (t) => at(1.02, 0.9 - 0.9 * t))]);
      lay(g, 2, 0.6); shape(g, [...curve(6, (t) => at(t, 0)), ...curve(6, (t) => at(1 - t, 0.3))]);
      // Four rows, broader from each to the next, set like tiles.
      for (let r = 0; r < 4; r++) for (let k = 0; k < many + r % 2; k++) { lay(g, 1, 0.88 + 0.12 * roll()); sickle(g, at, (k + (r % 2 ? 0 : 0.5)) / many + 0.03 * (roll() - 0.5), 0.31 + 0.165 * r + 0.012 * roll(), 1.02 / many, 0.034 + 0.006 * r); }
      lay(g, 1, 0.95); shape(g, [...curve(8, (t) => at(t, 0.925 - 0.03 * sin(PI * t))), ...curve(8, (t) => at(1 - t, 1.04))]);
      yield;
    }
    lay(g, 2, 0.8); shape(g, [[0.2, -1.05], [3.8, -0.5], [3.4, 0.05], [2.5, 0.2], [1.8, 0.45], [0.7, 0.12], [0.2, 0]]);
    recut(v, ribs[1], ribs[2], 0.5, 1, 0, 1, 0, 0.09); creases(v, [[[2.4, -1], [2.45, 2.9]], [[4.4, -1], [4.3, 2.9]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, L = RUDDER.length(k), at: At = (u, w) => [w * L, (u - 0.5) * 0.36];
    lay(g, 0, 0.85); g.fillRect(0, -0.2, 0.93 * L, 0.4); lay(g, 1, 0.97); g.fillRect(0.77 * L, -0.2, 0.14 * L, 0.4);
    for (let r = 0; r < 5; r++) { lay(g, 1, 0.9); sickle(g, at, 0.5, 0.2 + 0.125 * r, 1.05, 0.016); }
  },
};

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"shrike">, Sail> = { "shrike-thorn": thorns, "shrike-ember": ember, "shrike-hawk": hawk, ...forEverybody({ fan: RUDDER, at: [0.50, 0.56], wide: 0.065, thread: 0.8, thin: 0.95 }) };

// Three sails for the Lammer, huge and old like a ship: dust that came in like a tide, tanned canvas with the stamps of
// havens, and dunes.
import { brush, creases, curve, lay, look, recut, shape, wax, type Sail, type Vat } from "../dyes";
import { trace } from "../paint";
import { amid, type P } from "../sew";
import { forEverybody } from "../shared";
import type { SailOf } from "../sails";
import { PANELS, WEDGE } from "./plan";

const { cos, sin, PI } = Math;
/** Vanes of the tail come first on the sheet, then the single feathers of the wing, whose length is told in shares. */
const TAIL = WEDGE.vanes;

/** Where the dust stood the n-th time: rings round a place behind the wingtip, as a lake leaves them when it dries. */
const shore = (n: number, side: number): P[] => curve(44, (t) => { const a = 2.2 + 2.5 * t, r = 1.55 * n + 0.9 + 0.2 * sin(a * 7 + n * 2.3 + side) + 0.1 * sin(a * 17 + n * 5.1); return [8.9 + r * cos(a), 2.5 + 0.9 * r * sin(a)]; });
const tide: Sail = {
  cloth: "#e0d7c3", lengths: ["#e8e0ce", "#d2c6a9", "#dad0b8"],
  dyes: [
    { leaves: [0.44, 0.29, 0.20], takes: 0.62, creeps: 0.5, bare: 0 },
    { leaves: [0.27, 0.20, 0.17], takes: 0.6, creeps: 0.15, bare: 0.2 },
    { leaves: [0.88, 0.72, 0.54], takes: 0.08, creeps: 1, bare: 0 },
  ],
  look: look(0.4, 1.3, 0.9), hide: "#4a3022", sleeves: ["#80694a", "#80694a"], patches: ["#d8ccb0", "#c2ae88", "#9c7a5a", "#e2d9c6", "#b39c78"], ribbon: ["#6e4a34", "#c9b48e"],
  *wing(v, plan, side) {
    const { ink: g } = v, { ribs } = plan;
    for (let n = 5; n >= 0; n--) {
      const edge = shore(n, side), deep = [1, 0.95, 0.8, 0.62, 0.48, 0.38][n], inner = (by: number): P[] => edge.map(([x, z]): P => { const l = Math.hypot(x - 8.9, z - 2.5) || 1, k = Math.max(0, 1 - by / l); return [8.9 + (x - 8.9) * k, 2.5 + (z - 2.5) * k]; });
      // Each time it washed out what lay there, and set again: thick at the edge, thinner towards the middle.
      wax(g, "all", n ? 0.45 : 1); shape(g, edge); lay(g, 2, 0.35 + 0.1 * (5 - n)); shape(g, edge);
      for (let k = 0; k < 6; k++) { lay(g, 0, deep * (0.12 + 0.176 * k)); shape(g, [...edge, ...inner(1.25 - 0.2 * k).reverse()]); }
      yield;
      brush(v, inner(0.03), () => 0.11, 1, 0.95, 0, 4);
      lay(g, 1, 0.4); g.lineWidth = 0.03; for (const by of [0.22, 0.36]) { trace(g, inner(by)); g.stroke(); }
      yield;
    }
    recut(v, ribs[1], ribs[2], 0, 0.5, 0, 1, side ? 0.22 : -0.2, 0); recut(v, ribs[3], ribs[4], 0.34, 0.67, 0, 1, 0.16, 0.1);
    creases(v, [[[3.6, -1.8], [3.7, 4.4]], [[6.1, -1.8], [6, 4.4]], [[0.4, 2.2], [9, 2.0]]], 0.55);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, tail = k < TAIL, L = tail ? WEDGE.length(k) : 1;
    // Broad bands, sharp towards the end.
    for (const [n, [from, to]] of (tail ? [[0.2, 0.5], [0.55, 0.86]] : [[0, 0.3], [0.32, 0.62], [0.64, 0.94]]).entries()) {
      const end = (to + 0.012 * sin(k * 2.7 + n)) * L;
      lay(g, 2, 0.5); g.fillRect(from * L, -1, end - from * L, 2);
      for (let i = 0; i < 6; i++) { lay(g, 0, (tail ? 0.95 : 0.85) * (0.12 + 0.176 * i)); const x = (from + (to - from) * i / 6.5) * L; g.fillRect(x, -1, end - x, 2); }
      lay(g, 1, 0.9); g.fillRect(end - 0.02 * L, -1, 0.02 * L, 2);
    }
    lay(g, 0, 0.9); g.fillRect((tail ? 0.94 : 0.985) * L, -1, L, 2);
  },
};

/** Both halves of a shape that is the same on the left as on the right; `half` gives its edge from top to bottom. */
const twin = (n: number, half: (t: number) => P): P[] => [...curve(n, half), ...curve(n, half).reverse().map(([a, b]): P => [-a, b])];
/** A lozenge. */
const facet = (r: number): P[] => [[0, -r], [r * 0.8, 0], [0, r], [-r * 0.8, 0]];
/** A length of cloth in the wind. */
const fold = (y: number): P[] => [...curve(14, (t): P => [1.16 * t - 0.58, y + 0.1 * sin(t * 2 * PI)]), ...curve(14, (t): P => [0.58 - 1.16 * t, y + 0.2 + 0.1 * sin((1 - t) * 2 * PI)])];
/**
 * What havens stamp on what they have loaded, in a circle of radius 1: a drop of water, a seed, a stone of ore, cloth, a flask.
 * First what the wax covers, then what is cut out of it again. (Whole shapes, not lines: from afar lines turn into letters.)
 */
const STAMPS: readonly (readonly [readonly (readonly P[])[], readonly (readonly P[])[]])[] = [
  [[twin(14, (t) => [0.44 * sin(PI * t ** 1.5) ** 0.8, -0.68 + 1.26 * t])], [twin(8, (t) => [0.17 * sin(PI * t ** 1.3), 0.02 + 0.34 * t])]],
  [[twin(14, (t) => [0.4 * sin(PI * t), -0.66 + 1.32 * t])], [[[-0.035, -0.46], [0.035, -0.46], [0.05, 0.66], [-0.05, 0.66]], ...[-0.12, 0.16].flatMap((y) => [1, -1].map((w): P[] => [[0, y + 0.13], [w * 0.4, y - 0.2], [w * 0.4, y - 0.11], [0, y + 0.23]]))]],
  [[facet(0.7)], []], [[fold(-0.42), fold(0.14)], []],
  [[twin(16, (t) => [t < 0.3 ? 0.13 : 0.13 + 0.36 * sin(PI * Math.min(1, (t - 0.3) / 0.7 * 0.8)) ** 0.8, -0.66 + 1.24 * t])], [[[-0.6, 0.06], [0.6, 0.06], [0.6, 0.15], [-0.6, 0.15]]]],
];
function stamp({ ink: g }: Vat, which: number, c: P, r: number, turn: number, left: number): void {
  const cs = cos(turn) * r, sn = sin(turn) * r, at = ([a, b]: P): P => [c[0] + a * cs - b * sn, c[1] + a * sn + b * cs], [covered, cut] = STAMPS[which];
  wax(g, "all", left); g.lineCap = "butt"; g.lineWidth = 0.17 * r;
  // With a brush of wax and by hand: the circle does not quite close.
  trace(g, curve(40, (t) => { const a = turn + 0.4 + t * 2 * PI * 0.985, q = 0.95 + 0.025 * sin(a * 2 + which); return at([q * cos(a), q * sin(a)]); })); g.stroke();
  for (const s of covered) shape(g, s.map(at));
  if (which === 2) { lay(g, 0, 0.85); shape(g, facet(0.42).map(at)); wax(g, "all", left); shape(g, facet(0.2).map(at)); return; }
  lay(g, 0, 0.85); for (const s of cut) shape(g, s.map(at));
}
const havens: Sail = {
  cloth: "#dccfb6", lengths: ["#e6dcc6", "#cbb994", "#d3c3a4"],
  dyes: [
    { leaves: [0.50, 0.27, 0.21], takes: 0.58, creeps: 0.35, bare: 0.04 },
    { leaves: [0.34, 0.24, 0.21], takes: 0.45, creeps: 0.9, bare: 0 },
    { leaves: [0.86, 0.66, 0.50], takes: 0.1, creeps: 1, bare: 0 },
  ],
  look: look(0.38, 1.3, 0.9), hide: "#35231c", sleeves: ["#6f5a44", "#6f5a44"], patches: ["#a9694f", "#8a4d3a", "#cfbd9c", "#96604a", "#b98b6c"], ribbon: ["#7c3c2c", "#c9a98a"],
  *wing(v, plan, side) {
    const { ink: g, roll } = v, { ribs } = plan;
    // Tanned in strips, each from another vat; the sun has been longest at the inner ones.
    for (let p = 0; p < PANELS; p++) {
      for (let k = 0; k < 3; k++) { lay(g, 0, 0.62 + 0.07 * p + 0.16 * roll()); shape(g, [...curve(6, (t) => amid(ribs[p], ribs[p + 1], k / 3, -0.02 + 1.04 * t)), ...curve(6, (t) => amid(ribs[p], ribs[p + 1], (k + 1.04) / 3, 1.02 - 1.04 * t))]); }
      lay(g, 1, 0.3); shape(g, [...curve(6, (t) => amid(ribs[p], ribs[p + 1], t, 0.8 + 0.06 * roll())), ...curve(6, (t) => amid(ribs[p], ribs[p + 1], 1 - t, 1.02))]);
    }
    lay(g, 0, 0.72); shape(g, [[0.4, -1.8], [7.4, -0.7], [7, 0.4], [5.7, 0.2], [3.3, 0.7], [1, 0.2], [0.4, 0.2]]);
    yield;
    stamp(v, side ? 1 : 0, [1.98, 2.3], 1.12, 0.05, 0.06); stamp(v, side ? 3 : 2, [4.36, 2.35], 1.02, -0.06, 0.05); stamp(v, side ? 0 : 4, [6.5, 2.2], 0.92, -0.22, 0.06);
    yield;
    // Those of smaller places in a row over the arm.
    for (let k = 0; k < 6; k++) stamp(v, (k * 2 + side) % 5, [1.5 + 0.98 * k, -0.62 + 0.14 * k], 0.24, (roll() - 0.5) * 0.4, 0.2);
    recut(v, ribs[2], ribs[3], 0.5, 1, 0, 1, 0, 0.12);
    creases(v, [[[3.0, -1.8], [3.1, 4.4]], [[5.4, -1.8], [5.3, 4.4]], [[7.2, -1.8], [7.1, 4.4]], [[0.4, 1.5], [9, 1.3]], [[0.4, 3.2], [9, 3.1]]], 0.45);
    yield;
  },
  vane(v, k) {
    const { ink: g, roll } = v, tail = k < TAIL, L = tail ? WEDGE.length(k) : 1;
    lay(g, 0, 0.72 + 0.2 * roll()); g.fillRect(0, -1, 6, 2); lay(g, 1, 0.35); g.fillRect(L * 0.75, -1, 6, 2);
    wax(g, "all", 0.1); g.fillRect(L * (tail ? 0.52 : 0.5), -1, L * 0.055, 2); g.fillRect(L * (tail ? 0.61 : 0.6), -1, L * 0.02, 2);
  },
};

/** A crest that winds from the front of the wing to its hem: `x` where it starts. */
const crest = (x: number, n: number): P[] => curve(30, (t): P => [x + 0.6 * sin(t * 4.2 + n * 0.5) - 0.3 * t, -1.9 + 6.4 * t]);
const dunes: Sail = {
  cloth: "#e0d6c2", lengths: ["#eae2d0", "#d3c6aa", "#dacdb4"],
  dyes: [
    { leaves: [0.27, 0.32, 0.40], takes: 0.7, creeps: 0.3, bare: 0.06 },
    { leaves: [0.90, 0.75, 0.58], takes: 0.06, creeps: 1, bare: 0 },
    { leaves: [0.34, 0.29, 0.27], takes: 0.4, creeps: 0.1, bare: 0.3 },
  ],
  look: look(0.32, 1.3, 0.9), hide: "#38322e", sleeves: ["#77705f", "#77705f"], patches: ["#cfc4ac", "#a8a698", "#e0d8c6", "#8f948f", "#bdb096"], ribbon: ["#4d5560", "#c4bba6"],
  *wing(v, plan, side) {
    const { ink: g, roll } = v, { ribs } = plan;
    for (let n = 0; n < 5; n++) {
      const x = 1.2 + 1.72 * n, line = crest(x, n + side * 0.4), wide = 1.15 - 0.05 * n;
      // The lee side: deep blue shade right under the crest, thinner the farther down.
      wax(g, "all", 0.05); shape(g, [...line, ...line.map(([a, b]): P => [a + wide * 1.05, b]).reverse()]);
      for (let k = 0; k < 7; k++) { const to = wide * (1 - k / 7.5); lay(g, 0, 0.1 + 0.145 * k); shape(g, [...line, ...line.map(([a, b], i): P => [a + to * (0.72 + 0.28 * sin(i * 0.5 + n)), b]).reverse()]); }
      lay(g, 1, 0.75); shape(g, [...line, ...line.map(([a, b]): P => [a - 0.42, b]).reverse()]);
      brush(v, line, () => 0.06, 2, 0.8, 0, 3);
      // Ripples on the side the wind comes from.
      lay(g, 2, 0.3); g.lineWidth = 0.022; g.lineCap = "round";
      for (let k = 3; k < 27; k += 1) { const [a, b] = line[k]; g.beginPath(); g.moveTo(a - 0.08 - 0.1 * roll(), b); g.quadraticCurveTo(a - 0.25, b + 0.07, a - 0.34 - 0.2 * roll(), b + 0.02); g.stroke(); }
      yield;
    }
    recut(v, ribs[0], ribs[1], 0.5, 0.75, 0, 1, 0, 0.3); recut(v, ribs[3], ribs[4], 0, 0.34, 0, 1, 0.1, -0.16);
    creases(v, [[[2.4, -1.8], [2.5, 4.4]], [[5.0, -1.8], [4.9, 4.4]], [[0.4, 1.8], [9, 1.6]]], 0.6);
    yield;
  },
  vane(v, k) {
    const { ink: g } = v, tail = k < TAIL, L = tail ? WEDGE.length(k) : 1, slant = tail ? 0.12 * (k - 5) / 5 * L : 0.05;
    for (const [from, long] of tail ? [[0.3, 0.3], [0.7, 0.32]] : [[0.12, 0.34], [0.6, 0.42]]) {
      const x = from * L + slant * from; lay(g, 1, 0.7); g.fillRect(x - 0.07 * L, -1, 0.07 * L, 2);
      for (let i = 0; i < 6; i++) { lay(g, 0, 0.2 + 0.14 * i); g.fillRect(x, -1, long * L * (1 - i / 6.5), 2); }
      lay(g, 2, 0.8); g.fillRect(x - 0.006 * L, -1, 0.012 * L, 2);
    }
  },
};

export const SAILS: Record<string, Sail | undefined> & Record<SailOf<"lammer">, Sail> = { "lammer-tide": tide, "lammer-havens": havens, "lammer-dunes": dunes, ...forEverybody({ fan: WEDGE, at: [0.50, 0.58], wide: 0.115, thread: 1.2, thin: 0.95, feathers: { panels: PANELS, from: WEDGE.vanes, at: 0.40 } }) };

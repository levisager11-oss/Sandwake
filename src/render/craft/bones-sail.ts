// White silence: the sail of whoever has found the graveyard of whales. It has lain in the sun until nothing was left in it but white. Great
// ribs stand in it, bowed outwards from the body on both sides; they are only sewn, a cord as thick as an arm under a second cloth, and what
// one sees of them by day is the shade they throw. With the sun behind it they turn dark, as bones do that one looks at against the light.
import type { Chart, Motif } from "./chart";
import { band, curve, lay, shape, wax } from "./dyes";
import { trace, type Sheets } from "./paint";
import { stitch, type P } from "./sew";

const { sin, PI, min, max, round } = Math;

interface Bone { line: readonly P[]; wide(q: number): number; /** How far it is to the next one (m). */ next: number }
/** From the body outwards, ever smaller and closer together. Each stands in the front edge and ends in the sand, one sooner, one later. */
function bonesOf(c: Chart): Bone[] {
  const span = c.to - c.from, many = max(7, min(12, round(3 * span / c.deep))), out: Bone[] = [], foot = (k: number): number => 0.045 + 0.90 * (k / many) ** 0.93;
  for (let k = 0; k < many; k++) {
    const t = foot(k), next = (foot(k + 1) - t) * span, x = c.from + t * span, high = c.back(x) - c.front(x), ends = 0.80 + 0.13 * sin(k * 2.4 + 1), bow = 0.17 * high + 0.10 * next, fat = 0.105 * next ** 0.5 * high ** 0.5;
    out.push({ next, line: curve(28, (q) => { const [a, b] = c.at(t, 0.015 + (ends - 0.015) * q); return [a + bow * sin(PI * q ** 0.8) - 0.10 * high * q, b]; }), wide: (q) => fat * (0.62 + 0.38 * (1 - q)) * min(1, 5 * (1 - q)) ** 0.7 * (1 + 0.35 * max(0, 1 - q * 9)) });
  }
  return out;
}
/** The same over the tail: three pairs that bend round its middle. */
const pairs = (long: number, wide: number): Bone[] => [0, 1, 2].flatMap((k) => [1, -1].map((s): Bone => ({
  next: wide * 0.26, line: curve(20, (q) => [s * wide * (0.10 + 0.27 * k + 0.13 * sin(PI * q ** 0.8) + (0.10 + 0.07 * k) * q), long * (0.10 + 0.05 * k + (0.80 - 0.13 * k) * q)]), wide: (q) => 0.042 * long * (0.6 + 0.4 * (1 - q)) * min(1, 5 * (1 - q)) ** 0.7,
})));

/** The shade a bone throws on what lies beside it: deep where it stands, gone before the next one. */
function shade(g: Parameters<typeof lay>[0], { line, wide, next }: Bone, way: number): void {
  const n = line.length - 1;
  for (let k = 0; k < 7; k++) {
    const far = next * (0.80 - 0.105 * k), to = round(n * (0.97 - 0.03 * k));
    lay(g, 0, 0.13 + 0.125 * k); shape(g, [...line.slice(0, to + 1), ...line.slice(0, to + 1).map(([x, z], i): P => [x + way * (wide(i / n) * 0.4 + far * (1 - (i / to) ** 2.2)), z + 0.12 * far * (i / to)]).reverse()]);
  }
  lay(g, 1, 0.75); shape(g, [...line, ...line.map(([x, z], i): P => [x + way * wide(i / n) * 0.95, z]).reverse()]);
  // The bone itself is as white as the cloth was.
  wax(g, "all", 0); band(g, line, wide);
}

/** A cord under a second cloth, sewn down along both sides; by age it has cracked along its length. */
function corded(s: Sheets, { line, wide }: Bone, roll: () => number): void {
  const { colour, form } = s;
  form.globalCompositeOperation = "multiply"; form.fillStyle = "rgb(255,255,120)"; fill(form, line, wide, 1);
  form.globalCompositeOperation = "lighten"; for (let k = 0; k < 7; k++) { form.fillStyle = `rgb(${round(128 + 108 * sin(PI / 2 * (k + 1) / 7))},0,0)`; fill(form, line, wide, 1 - k / 7.5); }
  form.globalCompositeOperation = "source-over";
  for (const way of [-1, 1]) stitch(s, line.map(([x, z], i): P => [x + way * (wide(i / (line.length - 1)) / 2 + 0.018), z]), "rgba(122,108,98,0.55)", 0.035, 0.02);
  colour.lineCap = "round";
  for (let k = 0; k < 9; k++) {
    const at = 0.7 * (roll() - 0.5), from = Math.floor(roll() * 0.7 * line.length), to = min(line.length - 1, from + 4 + Math.floor(roll() * 9)); if (to - from < 3) continue;
    colour.lineWidth = 0.007 + 0.006 * roll(); colour.strokeStyle = `rgba(112,94,80,${0.25 + 0.3 * roll()})`; trace(colour, line.slice(from, to + 1).map(([x, z], i): P => [x + wide((from + i) / (line.length - 1)) * (at + 0.05 * sin(i * 1.7 + k)), z])); colour.stroke();
  }
}
const fill = (g: Sheets["form"], line: readonly P[], wide: (q: number) => number, share: number): void => { const n = line.length - 1; trace(g, [...line.map(([x, z], i): P => [x - wide(i / n) * share / 2, z]), ...line.map(([x, z], i): P => [x + wide(i / n) * share / 2, z]).reverse()], true); g.fill(); };

/** Ripples of sand between the bones, only sewn. */
function ripples({ form }: Sheets, { line, wide, next }: Bone, step: number, roll: () => number): void {
  const n = line.length - 1; form.lineCap = "round";
  for (let i = 1.5 + roll(); i < n; i += step) {
    const k = Math.floor(i), f = i - k, x = line[k][0] + (line[k + 1][0] - line[k][0]) * f + wide(i / n), z = line[k][1] + (line[k + 1][1] - line[k][1]) * f, long = max(0, next * 0.92 - wide(i / n) * 1.5), a = 0.02 + 0.03 * roll();
    for (const [w, tone] of [[0.035, "rgba(150,200,235,0.45)"], [0.012, "rgba(96,200,225,0.5)"]] as const) { form.lineWidth = w; form.strokeStyle = tone; trace(form, curve(8, (q) => [x + long * q, z + a * sin(q * 5 + i) + 0.05 * q])); form.stroke(); }
  }
}

export const BONES: Motif = {
  cloth: "#f4f0e7", lengths: ["#f8f5ee", "#ebe6da", "#f1ece1"],
  dyes: [
    { leaves: [0.66, 0.64, 0.72], takes: 0.22, creeps: 0.9, bare: 0 },
    { leaves: [0.70, 0.66, 0.70], takes: 0.18, creeps: 0.5, bare: 0 },
  ],
  bleach: 0.12, hide: "#8d8478", sleeves: ["#cfc7b8", "#bdb4a4"], patches: ["#ebe5d8"], ribbon: ["#e9e3d6", "#b9b0b4"],
  *wing({ ink: g }, c) { for (const b of bonesOf(c)) { shade(g, b, 1); yield; } },
  *tail({ ink: g }, long, wide) { for (const [k, b] of pairs(long, wide).entries()) { shade(g, b, k % 2 ? -1 : 1); if (k % 2) yield; } },
  *sewn(s, c, _, roll) { for (const b of bonesOf(c)) { ripples(s, b, 1.6, roll); corded(s, b, roll); yield; } },
  *sewnTail(s, long, wide, roll) { for (const b of pairs(long, wide)) { corded(s, b, roll); yield; } },
};

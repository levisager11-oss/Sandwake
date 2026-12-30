// White silence: the sail of whoever has found the graveyard of whales. It has lain in the sun until nothing was left in it but white. The hull
// is the spine: from it great ribs run out to both sides and bend back to the free edge, one behind the other. They are only sewn, a cord as
// thick as an arm under a second cloth, and what one sees of them by day is the shade they throw. With the sun behind it they turn dark, as
// bones do that one looks at against the light.
import type { Chart, Motif } from "./chart";
import { band, curve, lay, shape, wax } from "./dyes";
import { trace, type Pen, type Sheets } from "./paint";
import { stitch, type P } from "./sew";

const { sin, PI, min, max, round } = Math;

/** `next`: how far it is to the one behind it (m). */
interface Bone { line: readonly P[]; wide(q: number): number; next: number }
const RIBS = 5;
/** The first runs out to the tip, each of the others ends sooner; one is broken off. */
const ribsOf = (c: Chart, side: number): Bone[] => Array.from({ length: RIBS }, (_, k) => {
  const v0 = 0.075 + 0.182 * k, ends = [0.985, 0.83, 0.65, 0.47, 0.29][k], whole = k === (side ? 2 : 1) ? 0.80 : 1, fat = c.deep * (0.092 - 0.008 * k);
  return {
    next: c.deep * 0.182, line: curve(44, (q0) => { const q = q0 * whole, t = -0.02 + (ends + 0.02) * (1 - (1 - q) ** 1.16); return c.at(t, v0 - 0.035 * sin(PI * min(1, q * 1.5)) + (0.985 - v0) * q ** (2.9 - 0.25 * k)); }),
    wide: (q) => fat * (0.40 + 0.60 * (1 - q * whole)) * (whole < 1 ? 1 : min(1, 6 * (1 - q)) ** 0.7) * (1 + 0.45 * max(0, 1 - q * 12)),
  };
});
/** Over the tail smaller ones, in pairs. */
const pairs = (long: number, wide: number): Bone[] => [0, 1, 2, 3].flatMap((k) => [1, -1].map((s): Bone => ({
  next: long * 0.17, line: curve(22, (q) => [s * wide * (1.0 - 0.10 * k) * (1 - (1 - q) ** 1.5), long * (0.16 + 0.185 * k + (0.16 + 0.05 * k) * q ** 2.2)]), wide: (q) => long * 0.036 * (0.35 + 0.65 * (1 - q)),
})));

/** The shade a rib throws on what lies behind it: deep where it stands, gone before the next one. */
function shade(g: Pen, { line, wide, next }: Bone): void {
  const n = line.length - 1, fades = (i: number): number => min(1, 3.2 * (1 - i / n)) ** 0.8;
  for (let k = 0; k < 7; k++) { const far = next * (0.62 - 0.088 * k); lay(g, 0, 0.24 + 0.115 * k); shape(g, [...line, ...line.map(([x, z], i): P => [x - 0.10 * far * fades(i), z + wide(i / n) * 0.4 + far * fades(i)]).reverse()]); }
  // The bone itself is as white as the cloth was.
  wax(g, "all", 0); band(g, line, wide);
}

/** A cord under a second cloth, sewn down along both sides; with the years it has cracked along its length. */
function corded(s: Sheets, { line, wide }: Bone, roll: () => number): void {
  const { colour, form } = s, n = line.length - 1, beside = (at: number): P[] => line.map(([x, z], i): P => [x, z + wide(i / n) * at]);
  form.globalCompositeOperation = "multiply"; form.fillStyle = "rgb(255,255,46)"; trace(form, [...beside(-0.46), ...beside(0.46).reverse()], true); form.fill();
  form.globalCompositeOperation = "lighten"; for (let k = 0; k < 7; k++) { const at = 0.5 - 0.066 * k; form.fillStyle = `rgb(${round(128 + 112 * sin(PI / 2 * (k + 1) / 7))},0,0)`; trace(form, [...beside(-at), ...beside(at).reverse()], true); form.fill(); }
  form.globalCompositeOperation = "source-over"; colour.lineJoin = colour.lineCap = "round";
  // Round, so darker on its lower side; and a thin dark line where it meets the cloth.
  for (let k = 0; k < 5; k++) { colour.fillStyle = "rgba(92,84,92,0.075)"; trace(colour, [...beside(0.02 + 0.09 * k), ...beside(0.5).reverse()], true); colour.fill(); }
  for (const [w, a] of [[0.05, 0.16], [0.022, 0.34]] as const) for (const at of [-0.5, 0.5]) { colour.lineWidth = w; colour.strokeStyle = `rgba(66,58,62,${a})`; trace(colour, beside(at)); colour.stroke(); }
  for (const way of [-1, 1]) stitch(s, line.map(([x, z], i): P => [x, z + way * (wide(i / n) / 2 + 0.045)]), "rgba(104,92,88,0.65)", 0.045, 0.03);
  for (let k = 0; k < 12; k++) {
    const at = 0.7 * (roll() - 0.5), from = Math.floor(roll() * 0.75 * n), to = min(n, from + 3 + Math.floor(roll() * 8)); if (to - from < 3) continue;
    colour.lineWidth = 0.006 + 0.007 * roll(); colour.strokeStyle = `rgba(112,94,80,${0.3 + 0.35 * roll()})`; trace(colour, line.slice(from, to + 1).map(([x, z], i): P => [x, z + wide((from + i) / n) * (at + 0.05 * sin(i * 1.7 + k))])); colour.stroke();
  }
}

export const BONES: Motif = {
  cloth: "#faf7ef", lengths: ["#fdfbf6", "#f4f0e6", "#f8f4ea"],
  dyes: [{ leaves: [0.56, 0.555, 0.575], takes: 0.12, creeps: 0.45, bare: 0 }],
  bleach: 0.30, hide: "#8d8478", sleeves: ["#cfc7b8", "#bdb4a4"], patches: ["#ebe5d8"], ribbon: ["#e9e3d6", "#b9b0b4"],
  *wing({ ink: g }, c, side) {
    // The sand between them lies in half a light; towards the tip there is nothing any more.
    for (let k = 0; k < 6; k++) { lay(g, 0, 0.04 + 0.036 * k); shape(g, [c.at(-0.1, -0.4), ...curve(12, (q) => c.at(1.02 - 0.09 * k - 0.26 * q ** 2, 1.3 * q - 0.1)), c.at(-0.1, 1.4)]); } yield;
    for (const b of ribsOf(c, side)) { shade(g, b); yield; }
  },
  *tail({ ink: g }, long, wide) { lay(g, 0, 0.14); g.fillRect(-20, -20, 60, 60); for (const [k, b] of pairs(long, wide).entries()) { shade(g, b); if (k % 2) yield; } },
  *sewn(s, c, side, roll) { for (const b of ribsOf(c, side)) { corded(s, b, roll); yield; } },
  *sewnTail(s, long, wide, roll) { for (const b of pairs(long, wide)) { corded(s, b, roll); yield; } },
};

// Fast asleep: the sail of whoever has carried a frightened animal so gently that it slept the whole way. The cloth it lay on, in grass from the
// garden it was brought to. It lay so still that every stalk has left its mark in the cloth, green, and round the place where it was
// they have bent as they do round a hare's form; there it is as pale as ever, and warm.
import type { Chart, Motif } from "./chart";
import { band, curve, lay, shape, wax } from "./dyes";
import { trace, type Pen, type Sheets } from "./paint";
import type { P } from "./sew";

const { sin, cos, PI, min, max, atan2, hypot } = Math;

interface Nest { x: number; z: number; /** Half its width, and how much longer than wide it is: it lay on its side, and stretched out where the wing is long and narrow. */ r: number; long: number }
const nestOf = (c: Chart, side: number): Nest => {
  const r = 0.27 * c.deep, span = c.to - c.from, long = min(2, max(1.2, 0.46 * span / c.deep)), [x, z] = c.at(min(0.39, c.whole - 0.85 * r * long / span) - 0.03 * side, 0.54);
  return { x, z, r, long };
};

interface Stalk { line: P[]; wide: number; deep: number; seeds: boolean }
/** One stalk that lies round the nest, and the farther from it the more along the wing. */
function stalk(n: Nest, unit: number, far: number, a0: number, roll: () => number): Stalk {
  const out = far, x0 = n.x + n.r * out * n.long * cos(a0), z0 = n.z + n.r * out * sin(a0), line: P[] = [[x0, z0]], step = unit * (0.045 + 0.05 * roll()), drift = 0.22 * (roll() - 0.25), sway = 0.10 * (roll() - 0.5); let x = x0, z = z0;
  for (let i = 0; i < 11; i++) {
    const dx = (x - n.x) / n.long, dz = z - n.z, d = hypot(dx, dz) / n.r, round = atan2(dz, dx) + PI / 2 - drift, along = dx > 0 ? 0.10 : PI + 0.10, k = min(1, max(0, (d - 1.5) / 2.2));
    // (Mixed as directions, not as angles: there is no jump then.)
    const a = atan2(sin(round) * (1 - k) + sin(along) * k * 1.4, cos(round) * (1 - k) + cos(along) * k * 1.4) + sway * i * 0.35; x += step * cos(a); z += step * sin(a); line.push([x, z]);
  }
  return { line, wide: unit * (0.0055 + 0.0065 * roll()), deep: 0.45 + 0.55 * roll(), seeds: roll() < 0.3 };
}
/** From the edge of the nest outwards, ever fewer. */
function* stalks(n: Nest, unit: number, many: number, from: number, reach: number, roll: () => number): Generator<Stalk> { for (let k = 0; k < many; k++) yield stalk(n, unit, from + reach * (k / many) ** 1.7 + 0.12 * roll(), roll() * 2 * PI, roll); }

/** Small leaves or an ear at the end of it. */
function ear(line: readonly P[], unit: number, put: (p: P, a: number, r: number) => void): void {
  const n = line.length - 1; for (let i = n - 4; i <= n; i++) { const [x, z] = line[i], b = line[Math.min(n, i + 1)], a0 = line[i - 1], a = atan2(b[1] - a0[1], b[0] - a0[0]); for (const way of [-1, 1]) put([x + way * unit * 0.009 * -sin(a), z + way * unit * 0.009 * cos(a)], a + way * 0.5, unit * 0.013 * (1 - 0.12 * (i - n + 4))); }
}
function grain(g: Pen, [x, z]: P, a: number, r: number): void { g.beginPath(); g.ellipse(x, z, r, r * 0.38, a, 0, 2 * PI); g.fill(); }

function* bed(g: Pen, n: Nest, unit: number, many: number, from: number, reach: number, roll: () => number, shows: Chart["shows"]): Generator<void> {
  let k = 0;
  for (const s of stalks(n, unit, many, from, reach, roll)) { if (++k % 30 === 0) yield; if (!shows(s.line[5], unit * 0.5)) continue; lay(g, 0, s.deep * 0.52); band(g, s.line, (q) => s.wide * 1.25 * (1 - 0.8 * q)); if (s.seeds) ear(s.line, unit, (p, a, r) => grain(g, p, a, r * 1.2)); }
}
/** The same again, as finely as grass is: a mark with a pale vein, and here and there one that lies on top. */
function* print({ colour, form }: Sheets, n: Nest, unit: number, many: number, from: number, reach: number, roll: () => number, shows: Chart["shows"]): Generator<void> {
  let k = 0; colour.lineCap = form.lineCap = "round";
  for (const s of stalks(n, unit, many, from, reach, roll)) {
    if (++k % 10 === 0) yield; const tone = roll(), dark = 0.22 + 0.4 * roll(); if (!shows(s.line[5], unit * 0.5)) continue;
    colour.globalCompositeOperation = "multiply"; colour.fillStyle = colour.strokeStyle = tone < 0.75 ? `rgba(86,104,56,${dark})` : `rgba(150,112,58,${dark})`; const side = (way: number): P[] => s.line.map(([x, z], i): P => { const w = s.wide * 0.55 * (1 - i / 11.5) * way; return [x + w * 0.5, z + w]; });
    trace(colour, [...side(-1), ...side(1).reverse()], true); colour.fill(); if (s.seeds) ear(s.line, unit, (p, a, r) => grain(colour, p, a, r)); colour.globalCompositeOperation = "source-over";
    if (k % 2) { form.lineWidth = s.wide * 0.9; form.strokeStyle = "rgba(100,205,210,0.4)"; trace(form, s.line); form.stroke(); }
  }
}

/** The place where it was: pale, never quite round, soft at its edge, and a little warmer where it lay deepest. */
function hollow(g: Pen, { x, z, r, long }: Nest): void {
  const ring = (k: number, dx = 0, dz = 0): P[] => curve(40, (q): P => { const a = q * 2 * PI, w = r * k * (1 + 0.05 * sin(2 * a + 1) + 0.03 * sin(3 * a + x) + 0.012 * sin(7 * a)); return [x + dx * r + long * w * cos(a), z + dz * r + w * sin(a)]; });
  for (let k = 0; k < 9; k++) { wax(g, "all", 0.80 - 0.03 * k); shape(g, ring(1.22 - 0.05 * k)); } wax(g, "all", 0); shape(g, ring(0.74));
  for (let k = 0; k < 8; k++) { lay(g, 2, 0.05 + 0.030 * k); shape(g, ring(0.86 - 0.075 * k, -0.10 - 0.015 * k, 0.09 + 0.012 * k)); }
}
/** Hairs it has left there. */
function* fur({ colour }: Sheets, { x, z, r, long }: Nest, roll: () => number): Generator<void> {
  colour.lineCap = "round";
  for (let k = 0; k < 260; k++) { if (k % 50 === 49) yield; const a = roll() * 2 * PI, d = r * 0.80 * roll() ** 0.6, px = x + long * d * cos(a), pz = z + d * sin(a), l = r * (0.05 + 0.08 * roll()), t = a + PI / 2 + 0.5 * (roll() - 0.5); colour.lineWidth = 0.004 + 0.005 * roll(); colour.strokeStyle = `rgba(${roll() < 0.6 ? "168,124,84" : "250,244,230"},${0.25 + 0.4 * roll()})`; trace(colour, [[px, pz], [px + l * cos(t), pz + l * sin(t)], [px + l * 1.8 * cos(t + 0.3), pz + l * 1.8 * sin(t + 0.3)]]); colour.stroke(); }
}

export const ASLEEP: Motif = {
  cloth: "#f1e9d3", lengths: ["#f6f0de", "#e9dfc5", "#efe6cf"],
  dyes: [
    { leaves: [0.53, 0.56, 0.43], takes: 0.50, creeps: 0.35, bare: 0.05 },
    { leaves: [0.71, 0.78, 0.65], takes: 0.36, creeps: 0.7, bare: 0 },
    { leaves: [0.90, 0.74, 0.55], takes: 0.05, creeps: 0.8, bare: 0 },
  ],
  bleach: 0.22, hide: "#5a4a34", sleeves: ["#9a8b66", "#7f7252"], patches: ["#dcd8b4"], ribbon: ["#8a9a68", "#e8dcb8"],
  *wing({ ink: g, roll }, c, side) {
    const n = nestOf(c, side); for (let k = 0; k < 6; k++) { lay(g, 1, 0.38 + 0.10 * k); shape(g, [...curve(24, (q): P => { const a = q * 2 * PI, r = n.r * (1 + 0.5 * k); return [n.x + n.long * r * cos(a), n.z + r * sin(a)]; }), [-30, n.z], [-30, 40], [40, 40], [40, -40], [-30, -40], [-30, n.z]]); } yield;
    yield* bed(g, n, c.deep, 340, 1.02, 7.5, roll, c.shows); hollow(g, n); yield; yield* bed(g, n, c.deep, 46, 0.80, 0.30, roll, c.shows);
  },
  *tail({ ink: g, roll }, long, wide) {
    lay(g, 1, 0.55); g.fillRect(-20, -20, 60, 60); const all = reeds(long, wide, 80, roll);
    for (const [k, s] of all.entries()) { lay(g, 0, s.deep * 0.62); band(g, s.line, (q) => s.wide * 1.25 * (1 - 0.8 * q)); if (s.seeds) ear(s.line, long, (p, a, r) => grain(g, p, a, r * 1.2)); if (k % 30 === 29) yield; }
  },
  *sewn(s, c, side, roll) { const n = nestOf(c, side); yield* print(s, n, c.deep, 90, 0.86, 0.3, roll, c.shows); yield* print(s, n, c.deep, 400, 1.1, 7.5, roll, c.shows); if (c.shows([n.x, n.z], 0)) yield* fur(s, n, roll); },
  *sewnTail({ colour }, long, wide, roll) {
    colour.globalCompositeOperation = "multiply";
    for (const [k, s] of reeds(long, wide, 130, roll).entries()) { colour.strokeStyle = colour.fillStyle = `rgba(86,104,56,${0.2 + 0.4 * roll()})`; colour.lineWidth = s.wide * 0.8; trace(colour, s.line); colour.stroke(); if (s.seeds) ear(s.line, long, (p, a, r) => grain(colour, p, a, r)); if (k % 30 === 29) yield; }
    colour.globalCompositeOperation = "source-over";
  },
};
/** Over the tail they lie side by side, from its root backwards; fewer where it is narrow. */
const reeds = (long: number, wide: number, many: number, roll: () => number): Stalk[] => Array.from({ length: Math.round(many * min(1, 0.25 + wide / long)) }, () => {
  const a = 1.25 * (roll() - 0.5), from = 0.05 + 0.55 * roll(), l = 0.25 + 0.4 * roll(), bend = 0.3 * (roll() - 0.5);
  return { line: curve(11, (q): P => { const r = long * (from + l * q), t = a + bend * q * q; return [r * sin(t) * min(1.4, wide / long / 0.62), r * cos(t)]; }), wide: long * (0.004 + 0.005 * roll()), deep: 0.45 + 0.55 * roll(), seeds: roll() < 0.35 };
});

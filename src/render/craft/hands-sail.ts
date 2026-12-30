// Many hands: the sail of whoever has brought five people home. Each of them has given a piece of what they wore out there, thin stuff, washed
// often, undyed or brick, straw, blue, sage; cut straight, laid beside each other as it came, and sewn together by all five. Every hand sews
// in its own way. Against the sun one sees each seam, and each cloth in its own colour, like panes of a window.
import type { Chart, Motif } from "./chart";
import { curve, lay, shape } from "./dyes";
import { dice, trace, type Pen, type Sheets } from "./paint";
import type { P } from "./sew";

const { sin, cos, abs, min, max } = Math;

/** One of the five: how deep the three dyes lie in what they gave (brick, straw, blue), and the thread they had. */
const FIVE = [
  { dyes: [0, 0.10, 0], thread: "rgba(96,108,122,0.75)" }, { dyes: [0.95, 0.25, 0.05], thread: "rgba(246,234,212,0.8)" }, { dyes: [0.10, 1, 0], thread: "rgba(140,70,52,0.7)" },
  { dyes: [0, 0, 1], thread: "rgba(246,240,226,0.85)" }, { dyes: [0, 0.62, 0.52], thread: "rgba(244,232,200,0.75)" },
] as const;

/** A piece of cloth: from here to there (m, before it is laid askew), whose it is, how deep its colour is, and how thick it is (what it leaves of the light). */
interface Piece { x0: number; x1: number; z0: number; z1: number; whose: number; deep: number; thick: number }
/** Cut from one large piece, always across its longer side, until they are as small as one can wear them. The same ones every time. */
function cutUp(x0: number, x1: number, z0: number, z1: number, unit: number, seed: number): Piece[] {
  const roll = dice(seed), out: Piece[] = [];
  const cut = (a0: number, a1: number, b0: number, b1: number, last: number): void => {
    const w = a1 - a0, h = b1 - b0, most = max(w, h), whose = (last + 1 + Math.floor(roll() * 4)) % 5;
    if (most < unit * 0.72 || most < unit * 1.55 && roll() < 0.42) { out.push({ x0: a0, x1: a1, z0: b0, z1: b1, whose, deep: 0.42 + 0.58 * roll() ** 1.3, thick: 0.72 + 0.28 * roll() }); return; }
    const q = 0.32 + 0.36 * roll(); if (w * (0.8 + 0.4 * roll()) > h) { cut(a0, a0 + w * q, b0, b1, whose); cut(a0 + w * q, a1, b0, b1, (whose + 2) % 5); } else { cut(a0, a1, b0, b0 + h * q, whose); cut(a0, a1, b0 + h * q, b1, (whose + 2) % 5); }
  };
  cut(x0, x1, z0, z1, 0); return out;
}
/** Nothing here was cut with a ruler: the whole of it leans a little, and its seams are not quite straight. */
type Lies = (x: number, z: number) => P;
const askew = (lean: number, size: number): Lies => { const c = cos(lean), s = sin(lean); return (x, z) => [c * x - s * z + 0.012 * size * sin(z / size * 5.1 + 1), s * x + c * z + 0.015 * size * sin(x / size * 4.3)]; };
const sheet = (c: Chart, side: number): [Piece[], Lies] => [cutUp(c.from - 0.35 * c.deep, c.to + 0.4 * c.deep, -0.75 * c.deep, 1.15 * c.deep, 0.42 * c.deep, side ? 4177 : 2203), askew(side ? 0.05 : 0.075, c.deep)];
const tailSheet = (long: number, wide: number): [Piece[], Lies] => [cutUp(-1.25 * wide, 1.25 * wide, -0.05 * long, 1.15 * long, 0.34 * long, 97), askew(-0.05, long)];
const edge = (lies: Lies, a: P, b: P, n = 6): P[] => curve(n, (q) => lies(a[0] + (b[0] - a[0]) * q, a[1] + (b[1] - a[1]) * q));
const round = (lies: Lies, { x0, x1, z0, z1 }: Piece): P[] => [...edge(lies, [x0, z0], [x1, z0]), ...edge(lies, [x1, z0], [x1, z1]), ...edge(lies, [x1, z1], [x0, z1]), ...edge(lies, [x0, z1], [x0, z0])];
const seen = (c: Chart | null, lies: Lies, { x0, x1, z0, z1 }: Piece): boolean => !c || c.shows(lies((x0 + x1) / 2, (z0 + z1) / 2), Math.hypot(x1 - x0, z1 - z0) / 2);

function* dye(g: Pen, pieces: readonly Piece[], lies: Lies, c: Chart | null): Generator<void> {
  for (const [k, p] of pieces.entries()) {
    if (k % 6 === 5) yield; if (!seen(c, lies, p)) continue;
    const line = round(lies, p); FIVE[p.whose].dyes.forEach((d, n) => { if (d) { lay(g, n as 0, min(1, d * (p.whose ? p.deep : 1))); shape(g, line); } });
  }
}

/** The way each of them sews, over a piece of `w` by `h` metres: rows of small stitches, as lines from (0, 0) to (w, h). */
const WAYS: readonly ((w: number, h: number, step: number) => P[][])[] = [
  // Along it; upright; slanting; crosses; and waves.
  (w, h, d) => rows(h, d).map((z) => [[0.03, z], [w - 0.03, z]]), (w, h, d) => rows(w, d * 1.3).map((x) => [[x, 0.03], [x, h - 0.03]]),
  (w, h, d) => rows(w + h, d * 1.5).map((a): P[] => [[max(0, a - h), min(h, a)], [min(w, a), max(0, a - w)]]),
  (w, h, d) => rows(h, d * 1.6).flatMap((z) => rows(w, d * 1.6).flatMap((x): P[][] => [[[x - 0.022, z], [x + 0.022, z]], [[x, z - 0.022], [x, z + 0.022]]])),
  (w, h, d) => rows(h, d * 1.2).map((z) => curve(14, (q) => [w * q, z + 0.035 * sin(q * w * 9)])),
];
const rows = (long: number, step: number): number[] => { const n = max(1, Math.round(long / step)); return Array.from({ length: n }, (_, i) => (i + 0.5) * long / n); };

function* sew({ colour, form }: Sheets, pieces: readonly Piece[], lies: Lies, c: Chart | null, wide: number, roll: () => number): Generator<void> {
  for (const [k, p] of pieces.entries()) {
    const { x0, x1, z0, z1, whose, thick } = p, step = 0.10 + 0.05 * roll(); if (!seen(c, lies, p)) continue;
    const line = round(lies, p); form.globalCompositeOperation = "multiply"; form.fillStyle = `rgb(255,255,${Math.round(255 * thick)})`; trace(form, line, true); form.fill(); form.globalCompositeOperation = "source-over";
    colour.lineCap = form.lineCap = "butt";
    if (whose === 3) { colour.setLineDash([]); form.setLineDash([]); } else { colour.setLineDash([0.034, 0.026]); form.setLineDash([0.034, 0.026]); }
    const all = WAYS[whose](x1 - x0, z1 - z0, step).map((l) => l.map(([x, z]) => lies(x0 + x, z0 + z)));
    form.lineWidth = 0.022; form.strokeStyle = "rgba(92,205,200,0.55)"; for (const l of all) { trace(form, l); form.stroke(); } colour.lineWidth = 0.0125; colour.strokeStyle = FIVE[whose].thread; for (const l of all) { trace(colour, l); colour.stroke(); }
    colour.setLineDash([]); form.setLineDash([]); if (k % 3 === 2) yield;
  }
  // The seams last: two edges turned in and laid over each other, four times as thick as the cloth, sewn down on both sides.
  for (const [k, p] of pieces.entries()) {
    if (k % 5 === 4) yield; if (!seen(c, lies, p)) continue;
    const { x0, x1, z0, z1, whose } = p; colour.lineCap = form.lineCap = "butt";
    for (const [a, b, dx, dz] of [[[x0, z0], [x1, z0], 0, 1], [[x0, z0], [x0, z1], 1, 0]] as const) {
      const l = edge(lies, a, b), beside = (by: number): P[] => edge(lies, [a[0] + dx * by, a[1] + dz * by], [b[0] + dx * by, b[1] + dz * by]);
      form.lineWidth = wide; form.strokeStyle = "rgb(172,212,70)"; trace(form, l); form.stroke();
      colour.lineWidth = wide; colour.strokeStyle = "rgba(96,78,62,0.30)"; trace(colour, l); colour.stroke(); colour.lineWidth = 0.012; colour.strokeStyle = "rgba(48,36,30,0.55)"; trace(colour, beside(wide * 0.55)); colour.stroke(); colour.strokeStyle = "rgba(252,244,226,0.45)"; trace(colour, beside(-wide * 0.5)); colour.stroke();
      colour.setLineDash([0.03, 0.022]); colour.lineWidth = 0.010; colour.strokeStyle = FIVE[whose].thread; for (const way of [-0.26, 0.26]) { trace(colour, beside(wide * way)); colour.stroke(); } colour.setLineDash([]);
    }
  }
}

export const HANDS: Motif = {
  cloth: "#f0e8d8", lengths: ["#f5eee0", "#e9dfcb", "#efe6d4"],
  dyes: [
    { leaves: [0.78, 0.42, 0.34], takes: 0.16, creeps: 0.05, bare: 0 },
    { leaves: [0.90, 0.72, 0.42], takes: 0.06, creeps: 0.05, bare: 0 },
    { leaves: [0.40, 0.53, 0.66], takes: 0.26, creeps: 0.05, bare: 0 },
  ],
  bleach: 0.12, hide: "#5b4334", sleeves: ["#a08a6b", "#85705a"], patches: ["#e9dfcb"], ribbon: ["#b9614c", "#7d93a4"],
  *wing({ ink: g }, c, side) { const [pieces, lies] = sheet(c, side); yield* dye(g, pieces, lies, c); },
  *tail({ ink: g }, long, wide) { const [pieces, lies] = tailSheet(long, wide); yield* dye(g, pieces, lies, null); },
  *sewn(s, c, side, roll) { const [pieces, lies] = sheet(c, side); yield* sew(s, pieces, lies, c, 0.018 * c.deep, roll); },
  *sewnTail(s, long, wide, roll) { const [pieces, lies] = tailSheet(long, wide); yield* sew(s, pieces, lies, null, 0.018 * long, roll); },
};
void abs;

// Three nights ahead of the storm: the sail of whoever has flown a crazy way three times on one journey. One ridge stands behind the other, each
// darker than the last, and before each of them the dust still shines: so it looks if one turns round. In front the morning. And on one side
// three rents run through it, one for each time, sewn up with whatever cord there was.
import type { Chart, Motif } from "./chart";
import { curve, lay, shape, wax } from "./dyes";
import { trace, type Pen } from "./paint";
import { on, type P } from "./sew";

const { sin, PI, min, floor } = Math;

/** The outline of a dune: it rises slowly and falls off steeply. */
const dune = (u: number): number => { const f = u - floor(u); return f < 0.68 ? 0.5 - 0.5 * Math.cos(PI * f / 0.68) : (1 - (f - 0.68) / 0.32) ** 0.85; };
/** The three ridges, the farthest first: how far back they lie and how high they stand (shares of the wing's depth), how many dunes there are up to the tip, and how dark it is there. */
const RIDGES = [{ v: 0.335, high: 0.065, many: 3.6, dark: 0.40 }, { v: 0.565, high: 0.115, many: 2.3, dark: 0.70 }, { v: 0.835, high: 0.165, many: 1.6, dark: 1 }] as const;
const height = (k: number, t: number, side: number): number => { const { v, high, many } = RIDGES[k]; return v - high * (0.75 * dune(t * many + 0.21 + 0.37 * k + 0.43 * side) + 0.25 * dune(t * many * 2.7 + 0.5 * k)) + 0.006 * sin(t * 61 + k); };

/** What lies behind a line, as thick as `far` says and ever darker towards it. */
function dusk(g: Pen, dye: 0 | 1 | 2, line: readonly P[], far: number, from: number, to: number, coats: number): void {
  for (let k = 0; k < coats; k++) { const d = far * (1 - k / coats); lay(g, dye, from + (to - from) * k / (coats - 1)); shape(g, [...line, ...line.map(([x, z]): P => [x, z + d]).reverse()]); }
}
function* ridges(g: Pen, lines: readonly (readonly P[])[], deep: number, below: number): Generator<void> {
  for (const [k, line] of lines.entries()) {
    const { dark } = RIDGES[k];
    // Before it the dust glows, most where it touches the ridge.
    dusk(g, 1, line, -0.20 * deep, 0.20, 0.62 + 0.16 * k, 5); dusk(g, 2, line, -0.075 * deep, 0.10, 0.30 + 0.16 * k, 4); yield;
    // Behind it the land lies in the dark, and fades into the dust of the next.
    const land = [...line, ...line.map(([x, z]): P => [x, z + below]).reverse()]; wax(g, 0, 0.12); shape(g, land); wax(g, 1, 0.45); shape(g, land); wax(g, 2, 0.2); shape(g, land);
    lay(g, 0, dark * 0.30); shape(g, land); dusk(g, 0, line, 0.27 * deep, dark * 0.36, dark, 8); yield;
  }
}

/** A rent from here to there, drawn together again: a dark line, and stitches across it that pull the cloth. */
const rents = (c: Chart): P[][] => [0, 1, 2].map((k) => curve(24, (q) => { const [x, z] = c.at(0.235 + 0.075 * k + (0.115 + 0.012 * k) * q + 0.012 * sin(PI * q), 0.23 + 0.06 * k + (0.60 - 0.05 * k) * q); return [x, z]; }));

export const NIGHTS: Motif = {
  cloth: "#efe3c8", lengths: ["#f5ebd4", "#e8d9b8", "#eee0c2"],
  dyes: [
    { leaves: [0.23, 0.19, 0.28], takes: 0.55, creeps: 0.12, bare: 0 },
    { leaves: [0.96, 0.78, 0.50], takes: 0.04, creeps: 0.5, bare: 0 },
    { leaves: [0.88, 0.62, 0.54], takes: 0.08, creeps: 0.5, bare: 0 },
  ],
  bleach: 0.10, hide: "#33262f", sleeves: ["#8a6a4c", "#5a4648"], patches: ["#c99a5c"], ribbon: ["#e0a94e", "#4a3646"],
  *wing({ ink: g }, c, side) {
    lay(g, 1, 0.12); g.fillRect(-20, -20, 60, 60); yield;
    yield* ridges(g, RIDGES.map((_, k) => curve(90, (q) => { const t = -0.05 + 1.1 * q; return c.at(t, height(k, t, side)); })), c.deep, c.deep * 1.6);
  },
  *tail({ ink: g }, long, wide) {
    lay(g, 1, 0.2); g.fillRect(-20, -20, 60, 60);
    yield* ridges(g, RIDGES.map((_, k) => curve(50, (q) => { const x = (2 * q - 1) * wide * 1.2, s = Math.abs(x / wide); return [x, long * (0.10 + 0.95 * height(k, 0.25 + 0.5 * s, x > 0 ? 0 : 1)) - 0.13 * long * s ** 2]; })), long * 0.9, long * 1.5);
  },
  *sewn({ colour, form }, c, side, roll) {
    if (!side) return;
    for (const line of rents(c)) {
      const n = line.length - 1; colour.lineCap = form.lineCap = "round";
      form.lineWidth = 0.09; form.strokeStyle = "rgba(96,205,150,0.55)"; trace(form, line); form.stroke(); form.lineWidth = 0.03; form.strokeStyle = "rgb(70,210,60)"; trace(form, line); form.stroke();
      for (const [w, a] of [[0.10, 0.12], [0.055, 0.22], [0.022, 0.7]] as const) { colour.lineWidth = w; colour.strokeStyle = `rgba(28,18,22,${a})`; trace(colour, line); colour.stroke(); }
      const long = line.reduce((sum, p, i) => i ? sum + Math.hypot(p[0] - line[i - 1][0], p[1] - line[i - 1][1]) : 0, 0), many = Math.round(long / 0.085);
      for (let k = 1; k < many; k++) {
        const v = k / many, a = on(line, v), b = on(line, min(1, v + 0.5 / n)), l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, w = (0.055 + 0.03 * roll()) * min(1, 6 * v, 6 * (1 - v)) + 0.015, s = 0.028 * (roll() - 0.2), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
        const across: P[] = [[a[0] - dz * w - dx * s, a[1] + dx * w - dz * s], [a[0] + dz * w + dx * s, a[1] - dx * w + dz * s]];
        form.lineWidth = 0.026; form.strokeStyle = "rgb(222,190,60)"; trace(form, across); form.stroke(); colour.lineWidth = 0.030; colour.strokeStyle = "rgba(30,20,20,0.45)"; trace(colour, across.map(([x, z]): P => [x + 0.006, z + 0.010])); colour.stroke(); colour.lineWidth = 0.021; colour.strokeStyle = roll() < 0.2 ? "#cdb488" : "#efe0bd"; trace(colour, across); colour.stroke();
      }
      yield;
    }
  },
};

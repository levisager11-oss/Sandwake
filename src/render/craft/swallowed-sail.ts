// Out of the whale: the sail of whoever has been swallowed and thrown out again. Next to the body it is as dark in it as it was in there, red
// from the sun behind the living skin, with its veins and the slow waves of its heart; then a ragged edge, sand that flies, and the sky.
import type { Chart, Motif } from "./chart";
import { band, curve, disc, lay, shape, wax } from "./dyes";
import { dice, trace, type Pen } from "./paint";
import type { P } from "./sew";

const { sin, cos, PI } = Math;

/** Where the dark ends, as a share of the way to the tip: never straight, nearer in the middle of the wing than at its edges. */
const mouth = (v: number, side: number): number => 0.50 + 0.10 * (2 * v - 1) ** 2 - 0.05 * v + 0.022 * sin(v * 9 + side * 2.2) + 0.014 * sin(v * 23 + side) + 0.008 * sin(v * 47);
const lip = (c: Chart, side: number, share: number, n = 40): P[] => curve(n, (q) => { const v = 1.3 * q - 0.15; return c.at(mouth(v, side) * share, v); });

interface Vein { line: P[]; wide: number }
/** Veins that come from the body, fork, and grow thinner until they are gone. Always the same ones. */
function veinsOf(c: Chart, side: number): Vein[] {
  const roll = dice(137 + side * 31), out: Vein[] = [], span = c.to - c.from, step = 0.045 * c.deep;
  const grow = (x: number, z: number, turn: number, wide: number, depth: number): void => {
    const line: P[] = [[x, z]]; let bend = 0;
    for (let i = 0; i < 60; i++) {
      bend = 0.7 * bend + 0.34 * (roll() - 0.5); turn += bend; const v = (z - c.front(x)) / (c.back(x) - c.front(x)), t = (x - c.from) / span;
      turn += v < 0.08 ? 0.14 : v > 0.93 ? -0.14 : -0.05 * sin(turn); x += step * cos(turn); z += step * sin(turn); line.push([x, z]); wide *= 0.965;
      if (wide < 0.0022 * c.deep || t > mouth(v, side) * 0.985) break;
      if (depth < 4 && i > 2 && roll() < 0.17 - 0.02 * depth) { const way = roll() < 0.5 ? -1 : 1; grow(x, z, turn + way * (0.45 + 0.4 * roll()), wide * (0.55 + 0.25 * roll()), depth + 1); turn -= way * 0.16; }
    }
    if (line.length > 3) out.push({ line, wide });
  };
  for (const [v, w] of [[0.12, 0.018], [0.34, 0.032], [0.58, 0.024], [0.82, 0.020]] as const) { const [x, z] = c.at(-0.03, v); grow(x, z, 0.12 * (roll() - 0.5), w * c.deep, 0); }
  return out;
}
/** Sand that flies out of it: thin trails that spread and end in grains. `off` is the way there (m), from the lip outwards. */
function* spray(g: Pen, from: (q: number) => P, to: P, long: number, many: number, fine: number, roll: () => number, shows: Chart["shows"] = () => true): Generator<void> {
  for (let k = 0; k < many; k++) {
    const [x, z] = from(roll()), l = long * (0.12 + 0.88 * roll() ** 2.2), a = Math.atan2(to[1] - z, to[0] - x) + 0.5 * (roll() - 0.5), w = fine * (0.35 + 1.1 * roll() ** 2), fall = 0.10 * l * (roll() - 0.3), left = 0.12 + 0.5 * roll(), n = 2 + Math.floor(5 * roll()), grains = Array.from({ length: n }, () => [roll(), roll() - 0.5, roll()] as const);
    if (!shows([x + cos(a) * l / 2, z + sin(a) * l / 2], l * 0.7)) continue;
    const at = (q: number): P => [x + cos(a) * l * q, z + sin(a) * l * q + fall * q * q];
    wax(g, "all", left); band(g, curve(8, at), (q) => w * (1 - q) ** 0.8);
    for (const [q, y, r] of grains) { const [px, pz] = at(0.55 + 0.7 * q); disc(g, [px, pz + y * l * 0.16], w * (0.25 + 0.4 * r)); }
    if (k % 24 === 23) yield;
  }
}

export const SWALLOWED: Motif = {
  cloth: "#ebdcc4", lengths: ["#f1e4cf", "#e2d0b4", "#e8d8bf"],
  dyes: [
    { leaves: [0.355, 0.185, 0.160], takes: 0.12, creeps: 0.35, bare: 0 },
    { leaves: [0.34, 0.20, 0.22], takes: 0.62, creeps: 0.30, bare: 0 },
    { leaves: [0.58, 0.69, 0.77], takes: 0.10, creeps: 0.35, bare: 0 },
  ],
  bleach: 0.20, hide: "#3a1c18", sleeves: ["#7d5a48", "#5b352c"], patches: ["#8f4a3a"], ribbon: ["#6b231c", "#a9c4cc"],
  *wing({ ink: g, roll }, c, side) {
    // The sky, deeper the farther out.
    for (let k = 0; k < 6; k++) { lay(g, 2, 0.22 + 0.15 * k); shape(g, [...lip(c, side, 1 + 0.15 * k), c.at(1.3, 1.4), c.at(1.3, -0.4)]); } yield;
    // The dark, deeper the farther in.
    for (let k = 0; k < 8; k++) { lay(g, 0, 0.40 + 0.086 * k); shape(g, [...lip(c, side, 1 - 0.085 * k), c.at(-0.2, 1.4), c.at(-0.2, -0.4)]); } yield;
    // Three beats of a heart, that run outwards through it.
    for (const [k, share] of [0.30, 0.56, 0.79].entries()) for (let w = 0; w < 5; w++) { lay(g, 1, (0.10 + 0.085 * w) * (1 - 0.2 * k)); band(g, lip(c, side, share - 0.012 * w, 30), () => (0.26 - 0.048 * w) * c.deep * (1 - 0.22 * k)); }
    for (let k = 0; k < 4; k++) { lay(g, 1, 0.16 + 0.14 * k); shape(g, [...lip(c, side, 0.20 - 0.045 * k, 20), c.at(-0.2, 1.4), c.at(-0.2, -0.4)]); } yield;
    const veins = veinsOf(c, side); for (const [k, { line, wide }] of veins.entries()) { lay(g, 1, 0.9); band(g, line, (q) => wide * (2.6 - 1.6 * q)); if (k % 24 === 23) yield; } yield;
    // The edge: thick and dark within, and beyond it nothing for a hand's breadth but light.
    const rim = lip(c, side, 1, 60), uneven = (q: number): number => 1 + 0.5 * sin(q * 31 + side) * sin(q * 13); lay(g, 1, 0.72); band(g, lip(c, side, 0.982, 60), (q) => 0.030 * c.deep * uneven(q)); wax(g, "all", 0.02); band(g, rim.map(([x, z]): P => [x + 0.03 * c.deep, z]), (q) => 0.052 * c.deep * uneven(q + 0.3)); yield;
    yield* spray(g, (q) => { const v = 0.04 + 0.92 * q, [x, z] = c.at(mouth(v, side), v); return [x + 0.03 * c.deep, z]; }, c.at(1.15, 0.45), 0.40 * (c.to - c.from), 210, 0.015 * c.deep, roll, c.shows);
  },
  *tail({ ink: g, roll }, long, wide) {
    const edge = (share: number): P[] => curve(30, (q) => { const x = (2 * q - 1) * wide * 1.3; return [x, long * share * (0.52 + 0.03 * sin(x / wide * 9 + 1) + 0.02 * sin(x / wide * 23)) - 0.16 * long * (x / wide) ** 2 * share]; });
    const back: P[] = [[wide * 1.5, long * 1.3], [-wide * 1.5, long * 1.3]], front: P[] = [[wide * 1.5, -long], [-wide * 1.5, -long]];
    for (let k = 0; k < 5; k++) { lay(g, 2, 0.24 + 0.17 * k); shape(g, [...edge(1 + 0.14 * k), ...back]); } for (let k = 0; k < 6; k++) { lay(g, 0, 0.42 + 0.11 * k); shape(g, [...edge(1 - 0.11 * k), ...front]); } for (let k = 0; k < 4; k++) { lay(g, 1, 0.14 + 0.13 * k); shape(g, [...edge(0.62 - 0.12 * k), ...front]); } yield;
    lay(g, 1, 0.8); for (let k = 0; k < 11; k++) { const a = (k - 5) * 0.155, l = long * (0.34 + 0.14 * roll()), w = long * 0.011; band(g, curve(12, (q) => [sin(a) * l * q + 0.03 * long * sin(q * 5 + k) * q, cos(a) * l * q + 0.03]), (q) => w * (1.2 - q)); }
    lay(g, 1, 0.7); band(g, edge(0.97), (q) => 0.022 * long * (1 + 0.5 * sin(q * 40))); wax(g, "all", 0.02); band(g, edge(1.04), (q) => 0.035 * long * (1 + 0.4 * sin(q * 29 + 1))); yield;
    for (let k = 0; k < 44; k++) { const x = wide * (2 * roll() - 1), z = long * 0.53 - 0.16 * long * (x / wide) ** 2, l = long * (0.08 + 0.34 * roll() ** 2), w = long * (0.004 + 0.008 * roll()), a = x / long * 0.9; wax(g, "all", 0.15 + 0.4 * roll()); band(g, curve(6, (q) => [x + a * l * q, z + l * q]), (q) => w * (1 - q)); disc(g, [x + a * l * 1.2, z + l * 1.2], w * 0.5); }
  },
  *sewn({ colour, form }, c, side, roll) {
    // The veins stand out a little, and there are finer ones than any brush could have waxed.
    colour.globalCompositeOperation = "multiply";
    const veins = veinsOf(c, side);
    for (const [k, { line, wide }] of veins.entries()) {
      if (k % 12 === 11) yield; const mid = line[line.length >> 1]; if (!c.shows(mid, 0.03 * c.deep * line.length)) continue;
      form.lineWidth = wide * 2.2; form.strokeStyle = "rgba(176,190,190,0.5)"; trace(form, line); form.stroke(); form.lineWidth = wide; form.strokeStyle = "rgba(206,170,170,0.6)"; trace(form, line); form.stroke();
      colour.lineWidth = wide * 1.1; colour.strokeStyle = "rgba(120,44,44,0.55)"; trace(colour, line); colour.stroke();
    }
    for (let k = 0; k < 340; k++) {
      const { line } = veins[Math.floor(roll() * veins.length)], [x0, z0] = line[Math.floor(roll() * line.length)]; let x = x0, z = z0, a = (roll() - 0.5) * 3.6; const pts: P[] = [[x, z]], l = 0.012 * c.deep; for (let i = 0; i < 9; i++) { a += (roll() - 0.5) * 1.1; x += l * cos(a); z += l * sin(a); if ((x - c.from) / (c.to - c.from) > 0.97 * mouth((z - c.front(x)) / (c.back(x) - c.front(x)), side)) break; pts.push([x, z]); }
      const w = 0.004 + 0.006 * roll(), dark = 0.3 + 0.4 * roll(); if (k % 60 === 59) yield; if (pts.length < 3 || !c.shows([x0, z0], 0.1 * c.deep)) continue;
      colour.lineWidth = w; colour.strokeStyle = `rgba(110,34,34,${dark})`; trace(colour, pts); colour.stroke();
    }
    colour.globalCompositeOperation = "source-over";
    // Grains that nobody will ever get out of the threads.
    for (let k = 0; k < 260; k++) { const v = roll(), t = mouth(v, side) + 0.42 * roll() ** 1.8, [x, z] = c.at(t, v), r = 0.005 + 0.010 * roll(); if (!c.shows([x, z], 0.1)) continue; colour.fillStyle = `rgba(${roll() < 0.7 ? "246,226,190" : "150,104,66"},${0.4 + 0.5 * roll()})`; colour.beginPath(); colour.ellipse(x, z, r, r, 0, 0, 2 * PI); colour.fill(); }
  },
};

// The sail of the last sea, for all five aircraft: deep blue, and across it one line of light, thin and a little uneven, as it lies on
// still water. The cloth itself is as pale as that light. All of it goes into the bath, only the line has been waxed over: so the light
// is what the blue has left free, and the sun comes through it as it does through no other sail.
import { band, curve, lay, look, shape, wax, type Sail } from "./dyes";
import { amid, type P } from "./sew";
import type { Plan } from "./skin";

const { floor, max, min, PI, sin } = Math;
/** What differs from one aircraft to the next. */
export interface Waterline {
  /** How far back it lies, as a share of the wing's depth, at the body and at the tip; and how wide it is in its middle (m). */
  at: readonly [number, number]; wide: number;
  /** How strongly one sees the threads, and how much light the cloth lets through (as `look`). */
  thread: number; thin: number;
  /** Where the wing ends in single feathers: so many panels of cloth it has before them; from this piece of the sheet on they are its feathers and not the tail's; and where the line crosses them, as a share of their length. */
  feathers?: { panels: number; from: number; at: number };
}

export function seaSail({ at: [v0, v1], wide, thread, thin, feathers }: Waterline): Sail {
  /** Where the line runs, from the body (0) to the tip (1), or so far behind it (m). It hardly rises and falls. */
  const way = ({ ribs }: Plan, t: number, side: number, off = 0): P => {
    const n = feathers?.panels ?? ribs.length - 1, q = min(n - 1e-4, max(0, t * n)), p = floor(q), [x, z] = amid(ribs[p], ribs[p + 1], q - p, v0 + (v1 - v0) * t + 0.006 * sin(t * 9 + side * 2.1) + 0.004 * sin(t * 23 + side)); return [x, z + off];
  };
  return {
    cloth: "#a9ecd9", lengths: ["#b4f0de", "#9ee3d2", "#aeeadd"],
    dyes: [
      { leaves: [0.080, 0.150, 0.375], takes: 0.80, creeps: 0.25, bare: 0 },
      { leaves: [0.55, 0.62, 0.74], takes: 0.25, creeps: 1, bare: 0 },
    ],
    look: look(0.10, thread, thin), hide: "#17171d", sleeves: ["#141d36", "#111930"], patches: ["#13254a"], plain: true, ribbon: ["#142a52", "#1f3f6b"],
    *wing(v, plan, side) {
      const { ink: g, roll } = v;
      lay(g, 0, 1); g.fillRect(-20, -20, 60, 60); yield;
      // Deeper towards the tip, where the water is.
      for (let k = 0; k < 5; k++) { lay(g, 1, 0.15 + 0.13 * k); band(g, curve(12, (t) => way(plan, 0.45 + 0.11 * k + 0.5 * t, side)), () => 9); if (k % 2) yield; }
      yield;
      // Round the line the blue is a little thinner, as if it shone on the water beside it.
      for (const [w, share] of [[7, 0.955], [4, 0.90]] as const) { wax(g, 0, share); band(g, curve(80, (t) => way(plan, 0.03 + 0.94 * t, side)), (t) => wide * w * sin(PI * min(1, 0.12 + 0.95 * t)) ** 0.5); }
      yield;
      // The line: broad in one place and nearly gone in the next, but never straight across.
      const dice = Array.from({ length: 40 }, () => roll()), uneven = (t: number): number => { const q = t * 38, i = floor(q), f = q - i, s = f * f * (3 - 2 * f); return dice[i] + (dice[i + 1] - dice[i]) * s; };
      wax(g, "all", 0); band(g, curve(150, (t) => way(plan, 0.02 + (feathers ? 0.98 : 0.965) * t, side)), (t) => wide * (0.55 + 0.80 * uneven(t)) * min(1, 0.35 + 6 * t) * (feathers ? 1 : min(1, 0.25 + 5 * (1 - t))));
      yield;
      // Close behind it some short pieces have come loose, as on water that is not quite still.
      for (let k = 0; k < 9; k++) { const t = 0.06 + 0.86 * (k + roll()) / 9, l = 0.012 + 0.030 * roll(), off = wide * (1.5 + 1.6 * roll()); wax(g, "all", 0.25 + 0.35 * roll()); band(g, curve(6, (q) => way(plan, t + l * q, side, off)), (q) => wide * 0.42 * sin(PI * (0.08 + 0.84 * q))); }
      yield;
    },
    // The tail is only blue: there is one line, and it runs from tip to tip. (Over feathers, which are told in shares of their length, it goes on from one to the next, ever thinner.)
    vane({ ink: g, roll }, k) {
      lay(g, 0, 1); g.fillRect(-20, -20, 60, 60); lay(g, 1, 0.35); g.fillRect(-20, -20, 60, 60); if (!feathers || k < feathers.from) return;
      const n = k - feathers.from, w = 0.024 * 0.86 ** n * (0.8 + 0.4 * roll()), x = feathers.at + 0.012 * (roll() - 0.5); wax(g, "all", 0); shape(g, [[x - w / 2, -2], [x + w * 0.4, -2], [x + w / 2, 2], [x - w * 0.4, 2]]);
    },
  };
}

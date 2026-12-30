// Where a place on the wing lies, whichever aircraft it belongs to. A sail that shall fit all six is drawn once, over a wing of which one
// knows only where its front and its free edge run. Feathers are laid out as they lie when the wing is spread, and the vanes of the tail as
// they do in flight: so what is drawn runs on from the cloth over one feather to the next, and from one vane to the next.
import { look, type Dye, type Sail, type Vat } from "./dyes";
import { dice, type Pen, type Sheets } from "./paint";
import type { P } from "./sew";
import type { Plan } from "./skin";
import type { TailPlan } from "./tail";

export interface Chart {
  /** How far out it begins at the body, and where its tip is (m). */
  from: number; to: number;
  /** Its greatest depth (m): most things are as large as this lets them be. */
  deep: number;
  /** How far the cloth reaches as one piece, as a share of the way to the tip; beyond that there are only feathers. */
  whole: number;
  /** How far back its front edge and its free edge lie, so far out (m). */
  front(x: number): number; back(x: number): number;
  /** A place so far out (0 the body, 1 the tip) and so far back (0 the front edge, 1 the free one). */
  at(t: number, v: number): P;
  /** Whether anything round this place is painted just now, so far to each side (m): a single feather shows little of the wing, and what it does not show need not be drawn. */
  shows(p: P, far: number): boolean;
}

/** Heights of a line that runs from left to right, `n` of them between `from` and `to`. */
function heights(pts: readonly P[], from: number, to: number, n: number): Float32Array {
  const out = new Float32Array(n + 1), line = [...pts].sort((a, b) => a[0] - b[0]);
  for (let i = 0, k = 0; i <= n; i++) {
    const x = from + (to - from) * i / n;
    while (k < line.length - 2 && line[k + 1][0] < x) k++;
    const [a, b] = [line[k], line[k + 1]], q = Math.min(1, Math.max(0, (x - a[0]) / (b[0] - a[0] || 1)));
    out[i] = a[1] + (b[1] - a[1]) * q;
  }
  return out;
}

export function chartOf({ ribs, edge, quills }: Plan, only?: readonly P[]): Chart {
  // In front it runs along the leading edge, and from where that ends along the rib (or the feather) that leads. (Another feather may reach farther than that.)
  const out = edge[edge.length - 1][0], lead = (quills.length ? quills[quills.length - 1] : ribs[ribs.length - 1]).filter(([x]) => x > out), ends = [...ribs, ...quills].map((r) => r[r.length - 1]), tip = ends.reduce((a, b) => b[0] > a[0] ? b : a);
  const from = ribs[0][ribs[0].length - 1][0], to = tip[0], n = 64, clamp = (i: number): number => i < 0 ? 0 : i > n - 1e-3 ? n - 1e-3 : i;
  // (Behind from the end of one rib to the next, as if nothing were cut out between them, and round: what follows it shall not limp.)
  const fore = heights([...edge, ...lead, tip], from, to, n), rear = heights(ends, from, to, n), even = (line: Float32Array, times: number): void => { for (; times > 0; times--) for (let i = 1, was = line[0]; i < n; i++) { const now = line[i]; line[i] = 0.25 * was + 0.5 * now + 0.25 * line[i + 1]; was = now; } };
  even(fore, 6); even(rear, 40);
  const read = (line: Float32Array) => (x: number): number => { const q = clamp((x - from) / (to - from) * n), i = Math.floor(q); return line[i] + (line[i + 1] - line[i]) * (q - i); };
  const front = read(fore), back = read(rear);
  let deep = 0; for (let i = 0; i <= n; i++) deep = Math.max(deep, rear[i] - fore[i]);
  return { from, to, deep, whole: quills.length ? (ribs[ribs.length - 1][0][0] - from) / (to - from) : 1, front, back, at(t, v) { const x = from + (to - from) * t, z = front(x); return [x, z + (back(x) - z) * v]; }, shows: ([x, z], far) => !only || besides(only, x, z) < far + BROAD * deep };
}
/** How broad a feather is at most, as a share of the wing's depth, to one side of its rib; and how far a place lies beside it (m). */
const BROAD = 0.2, besides = (line: readonly P[], x: number, z: number): number => { let near = Infinity; for (const [a, b] of line) near = Math.min(near, Math.hypot(a - x, b - z)); return near; };

type Matrix = readonly [number, number, number, number, number, number];
/** What turns metres of the spread wing into those of one of its feathers: x in shares of its length, y across it (m). */
function onQuill(quill: readonly P[]): Matrix {
  const [x, z] = quill[0], end = quill[quill.length - 1], long = Math.hypot(end[0] - x, end[1] - z), a = (end[0] - x) / long, b = (end[1] - z) / long;
  return [a / long, -b, b / long, a, -(x * a + z * b) / long, x * b - z * a];
}
/** The same for a vane of the tail: from metres to the right of its root and behind it. */
function onVane(fan: TailPlan, k: number): Matrix {
  const middle = (fan.vanes - 1) / 2, q = (k - middle) / middle, turn = q * (fan.wide[0] + (fan.wide[1] - fan.wide[0]) * SPREAD), s = Math.sin(turn), c = Math.cos(turn), x = q * fan.apart;
  return [s, -c, c, s, -x * s, x * c];
}
/** How far the tail is spread in quiet flight. */
const SPREAD = 0.62;

/** What differs from one aircraft to the next. */
export interface Cut { fan: TailPlan; /** How strongly one sees the threads, and how much light the cloth lets through (as `look`). */ thread: number; thin: number }

/** A sail for everybody, as it is drawn: over a wing with its feathers, and over a spread tail. */
export interface Motif extends Pick<Sail, "cloth" | "lengths" | "hide" | "sleeves" | "patches" | "ribbon"> {
  dyes: readonly Dye[]; bleach: number;
  /** The wing in its own metres. It is asked for once more for every feather: so it has to throw the same dice each time (those in `v` do). */
  wing(v: Vat, c: Chart, side: number): Generator<void>;
  /** The tail: metres to the right of its root and behind it, `long` its longest vane, `wide` how far out its outer ones reach. */
  tail(v: Vat, long: number, wide: number): Generator<void>;
  /** What is drawn and sewn on the dyed cloth, as finely as the sheet allows: on the wing, and on the tail. */
  sewn?(s: Sheets, c: Chart, side: number, roll: () => number): Generator<void>;
  sewnTail?(s: Sheets, long: number, wide: number, roll: () => number): Generator<void>;
}

export function cutFor({ fan, thread, thin }: Cut, m: Motif): Sail {
  const long = Math.max(...Array.from({ length: fan.vanes }, (_, k) => fan.length(k))), wide = fan.length(0) * Math.sin(fan.wide[0] + (fan.wide[1] - fan.wide[0]) * SPREAD) + fan.apart;
  const turned = (g: Pen, plan: Plan, k: number): void => g.transform(...(k < fan.vanes ? onVane(fan, k) : onQuill(plan.quills[k - fan.vanes])));
  const { sewn, sewnTail } = m;
  return {
    ...m, look: look(m.bleach, thread, thin), plain: true,
    wing: ({ ink }, plan, side) => m.wing({ ink, roll: dice(401 + side) }, chartOf(plan), side),
    vane({ ink }, k, plan) { turned(ink, plan, k); return k < fan.vanes ? m.tail({ ink, roll: dice(77) }, long, wide) : m.wing({ ink, roll: dice(401) }, chartOf(plan, plan.quills[k - fan.vanes]), 0); },
    *sewn(s, plan, side, k) {
      if (k < 0) { if (sewn) yield* sewn(s, chartOf(plan), side, dice(911 + side)); return; }
      for (const g of [s.colour, s.form]) turned(g, plan, k);
      if (k < fan.vanes) { if (sewnTail) yield* sewnTail(s, long, wide, dice(53)); } else if (sewn) yield* sewn(s, chartOf(plan, plan.quills[k - fan.vanes]), 0, dice(911));
    },
  };
}

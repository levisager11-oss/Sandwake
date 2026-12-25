// The masts of the ship: two still stand with their long slanting yards, the third has broken off and hangs over the bow in
// what ropes are left. Shrouds, stays, rags of sail, and a nest of twigs where somebody once kept a look-out.
import { along, deckAt, FALLEN, FORE, half, MAIN, mastAt, MIZZEN, poopAt, railAt, smooth, stemAt, sternAt, topAt, YARDS, type Mast } from "../../world/ship-form";
import { noise, rand2 } from "../../world/noise";
import { INDOORS, OLD, type ShipSlip, type Spot } from "./ship-slip";
import { CLOTH, HARD, WHOLE, WOOD } from "./mould";
import { IRON } from "./goods";
import { metal } from "./ship-decks";

const { abs, cos, max, min, PI, sin } = Math;
/** From kilometres away a mast is thinner than a point of the picture: so far away it is built stouter. */
const stout = (y: ShipSlip): number => y.detail === 0 ? 0.34 : y.detail === 1 ? 0.06 : 0;

/** `through`: the height at which it comes out into the open. */
function mast(y: ShipSlip, q: Mast, foot: number, through: number, broken: boolean): void {
  const { m, detail } = y, fine = detail === 2, n = fine ? 8 : 4, more = stout(y);
  // (Below the deck it stands in the dark, and the salt has climbed up it there.)
  m.sheet = INDOORS; m.age = 0.45; if (detail) y.round(WOOD, [foot, foot + 2, through - 0.05].map((h) => mastAt(q, h)), () => q.r * 1.02, fine ? 11 : 6, undefined, q.s, (k) => foot < 0 ? [1, 0.45, 0.08][k] : 0.1);
  foot = through - 0.1; m.sheet = OLD; m.age = 0.52;
  y.round(WOOD, Array.from({ length: n + 1 }, (_, k) => mastAt(q, foot + (q.top - foot) * k / n)), (k) => q.r * (broken ? 1 - 0.1 * k / n : 1 - 0.58 * (k / n) ** 1.3) + more, fine ? 11 : detail ? 6 : 4, broken ? (k) => k === n ? -0.25 : WHOLE : undefined, q.s, (k) => 0.34 * smooth(0.2, 0, k / n));
  if (!fine) return;
  // Iron bands hold it together, for it is made of several trees.
  const from = m.points; m.sheet = 0; m.age = 0.8;
  for (let h = through + 0.9, k = 0; h < q.top - 1; h += 2.3 + 0.3 * k, k++) { const at = mastAt(q, h), r = q.r * (broken ? 0.95 : 1 - 0.58 * max(0, (h - foot) / (q.top - foot)) ** 1.3) + 0.018; y.round(HARD, [[at[0], h - 0.06, at[2]], [at[0], h + 0.06, at[2]]], () => r, 11); }
  metal(y, from, IRON);
  // Wedges and a collar where it goes through the deck.
  m.sheet = OLD; m.age = 0.7; for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI, r = q.r + 0.07, c = mastAt(q, through); y.board([cos(a) * r, c[1] - 0.05, c[2] + sin(a) * r], [cos(a) * r, c[1] + 0.13 + 0.05 * rand2(k, 1, 640), c[2] + sin(a) * r], [cos(a), 0, sin(a)], 0.24, 0.12, rand2(k, 2, 640), 0.7); }
}

/** A yard: two trees lashed together where they overlap. */
function yard(y: ShipSlip, a: Spot, b: Spot, r: number, end = WHOLE): void {
  const { m, detail } = y, fine = detail === 2, more = stout(y) * 0.6; m.sheet = OLD; m.age = 0.62;
  if (!detail) { y.round(WOOD, [a, along(a, b, 0.5), b], (k) => r * (k === 1 ? 1 : 0.5) + more, 4); return; }
  y.round(WOOD, [0, 0.2, 0.42, 0.58].map((t) => along(a, b, t)), (k) => r * [0.45, 0.8, 1, 0.75][k] + more, fine ? 8 : 5, (k) => k === 0 ? end : WHOLE);
  y.round(WOOD, [0.40, 0.58, 0.8, 1].map((t): Spot => { const p = along(a, b, t); return [p[0], p[1] + r * 1.3 * (t < 0.7 ? 1 : 0.5), p[2]]; }), (k) => r * [0.75, 0.9, 0.65, 0.35][k] + more, fine ? 8 : 5, undefined, 3);
  if (!fine) return;
  m.age = 0.4; for (const t of [0.42, 0.46, 0.52, 0.56]) { const p = along(a, b, t), q = along(a, b, t + 0.004); y.round(WOOD, [[p[0], p[1] + r * 0.65, p[2]], [q[0], q[1] + r * 0.65, q[2]]], () => r * 1.75, 9); }
}

/** Where the cloth of the painted sheet is plain linen: from, to, and how far down. */
export const LINEN = [0.250, 0.342, 0.135, 0.300] as const;
/** What is left of a sail along a yard, from one share of it to another: `long` tells how much hangs down at each (m), less than 0 for none. The wind has it. */
function sail(y: ShipSlip, a: Spot, b: Spot, from: number, to: number, long: (t: number) => number, dice: number, lee = 1): void {
  const { m, detail } = y, fine = detail === 2, whole = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) * (to - from), nu = max(2, Math.round(whole / (fine ? 0.85 : detail ? 2.4 : 5))), nv = fine ? 8 : detail ? 4 : 2, ids: number[] = [], g = y.down;
  let most = 0.5; for (let k = 0; k <= 40; k++) most = max(most, long(from + (to - from) * k / 40));
  m.sheet = 0; m.age = 0.22 + 0.2 * dice;
  const spot = (t: number, l: number): Spot => {
    // It hangs down, blown out to the lee side, more the lower; and it falls in folds from where it is lashed on.
    const p = along(a, b, t), w = (t - from) * whole / (to - from), out = lee * (0.15 * l + 0.020 * l * l) * (0.8 + 0.5 * noise(w * 0.35, dice * 40, 645)), fold = 0.16 * sin(w * 4.1 + dice * 20) * (0.3 + l * 0.12) + 0.45 * noise(w * 0.5, l * 0.3 + dice * 9, 646) * min(1, l * 0.3);
    return [p[0] + g[0] * l + out + fold, p[1] + g[1] * l * (1 - 0.015 * l) + 0.10, p[2] + g[2] * l + 0.35 * noise(w * 0.4 + 7, l * 0.5, 647) * min(1.5, l * 0.3)];
  };
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const t = from + (to - from) * i / nu, w = whole * i / nu, l = most * (j / nv) ** 1.15, e = 0.02, p = spot(t, l), q = spot(t + e, l), o = spot(t - e, l), r = spot(t, l + 0.4), f: Spot = [r[0] - p[0], r[1] - p[1], r[2] - p[2]], d: Spot = [q[0] - o[0], q[1] - o[1], q[2] - o[2]];
    // Torn off lower down, split along its seams from below, and with holes in it.
    const split = 1.5 * abs(sin(w * 1.45 + dice * 30)) ** 0.5 - 1.5, hole = 0.55 + 1.5 * noise(w * 0.42 + dice * 11, l * 0.55, 648) + (l < 0.6 ? 1 : 0), tri = abs((w * 0.42) % 2 - 1);
    ids.push(y.put(CLOTH, ...p, [d[1] * f[2] - d[2] * f[1], d[2] * f[0] - d[0] * f[2], d[0] * f[1] - d[1] * f[0]], LINEN[0] + (LINEN[1] - LINEN[0]) * tri, LINEN[2] + (LINEN[3] - LINEN[2]) * abs((l * 0.22 + dice) % 2 - 1), min(WHOLE, (long(t) - l + split * min(1, l * 0.5)) * 0.8, hole), 1, 0, min(0.95, 0.06 + 0.13 * l)));
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i, all = [o, o + 1, o + nu + 1, o + nu + 2].map((k) => ids[k]); if (all.every((k) => m.on[k * 4 + 2] < -0.25)) continue; m.face(all[0], all[1], all[2]); m.face(all[1], all[3], all[2]); }
}

/** Everything that is wood or cloth up there. */
export function* spars(y: ShipSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  mast(y, MAIN, -2, deckAt(MAIN.s), false); mast(y, MIZZEN, deckAt(MIZZEN.s) - 0.1, poopAt(MIZZEN.s), false); mast(y, FORE, -2, deckAt(FORE.s), true); yield;
  for (const q of YARDS) yard(y, q.low, q.high, q.r);
  yield;
  // What came down: the mast, its splinters where it broke, its yard across it, and the sail that lies on the salt under it.
  const [a, b] = FALLEN, more = stout(y); m.sheet = OLD; m.age = 0.58;
  y.round(WOOD, [0, 0.03, 0.35, 0.7, 1].map((t) => along(a, b, t)), (k) => 0.36 * [0.85, 1, 0.92, 0.75, 0.5][k] + more, fine ? 10 : 5, (k) => k === 0 ? -0.3 : WHOLE, 0, (k) => k > 3 ? 0.5 : 0.1);
  if (fine) for (let k = 0; k < 9; k++) { const w = k / 9 * 2 * PI, r = 0.22 + 0.1 * rand2(k, 1, 641); for (const [p, s] of [[a, 1], [mastAt(FORE, FORE.top), -1]] as const) { const t: Spot = s > 0 ? along(a, b, -0.05 - 0.05 * rand2(k, 2, 641)) : [0, FORE.top + 0.3 + 0.9 * rand2(k, 3, 641) ** 2, FORE.s - 0.2], c: Spot = [p[0] + cos(w) * r, p[1] - (s < 0 ? 0.6 : 0.1), p[2] + sin(w) * r]; y.beam(WOOD, [c, [t[0] + cos(w) * r * 1.1, t[1], t[2] + sin(w) * r * 1.1]], () => [cos(w), 0, sin(w)], (q) => q ? 0.02 : 0.13, (q) => q ? 0.015 : 0.07); } }
  yield;
  const hung = along(a, b, 0.62); yard(y, [hung[0] - 1.6, hung[1] + 3.4, hung[2] + 6.2], [hung[0] + 0.4, -1.55, hung[2] - 6.8], 0.15);
  yield;
  const seed = y.ship.form.seed, hill = (t: number, at: number, wide: number): number => Math.exp(-(((t - at) / wide) ** 2)), torn = (n: number) => (t: number): number => 2.1 * noise(t * 13 + seed * 9, n, 649) + 1.1 * noise(t * 31, n + seed * 5, 650);
  { const { low, high } = YARDS[0], t = torn(1); sail(y, low, high, 0.06, 0.97, (q) => 0.5 + 10.5 * hill(q, 0.70 + 0.08 * (seed - 0.5), 0.10) + 5.0 * hill(q, 0.24, 0.07) + t(q), 0.31); yield; }
  { const { low, high } = YARDS[1], t = torn(2); sail(y, low, high, 0.08, 0.95, (q) => 0.2 + 6.0 * hill(q, 0.36, 0.13) + 2.5 * hill(q, 0.8, 0.08) + t(q), 0.74); yield; }
  { const t = torn(3); sail(y, [hung[0] + 0.4, -1.55, hung[2] - 6.8], [hung[0] - 1.6, hung[1] + 3.4, hung[2] + 6.2], 0.45, 0.97, (q) => 1.4 + 2.2 * hill(q, 0.72, 0.12) + 0.6 * t(q), 0.21, 0.5); yield; }
  if (!detail) return;
  // The rest of that sail lies there, half grown in.
  { const nu = fine ? 14 : 5, nv = fine ? 9 : 4, ids: number[] = []; m.sheet = 0; m.age = 0.45;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, x = hung[0] - 0.6 + 4.6 * v + 0.6 * sin(u * 5), s = hung[2] - 6.6 + 7.4 * u + 0.8 * sin(v * 4), h = -1.62 + 0.16 * max(0, sin(u * 9 + v * 4)) * sin(v * PI) + 0.10 * max(0, sin(v * 13 - u * 6)) + x * 0.074; ids.push(y.put(CLOTH, x, h, s, [0.3 * cos(u * 9 + v * 4), 1, 0.3 * cos(v * 13 - u * 6)], LINEN[0] + (LINEN[1] - LINEN[0]) * abs((u * 3) % 2 - 1), LINEN[2] + 0.16 * abs((v * 2) % 2 - 1), min(u, 1 - u, v, 1 - v) * 3.4 - 0.25 + 0.3 * sin(u * 23) * sin(v * 17), 1)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = j * (nu + 1) + i; m.face(ids[o], ids[o + 1], ids[o + nu + 1]); m.face(ids[o + 1], ids[o + nu + 2], ids[o + nu + 1]); } }
  yield;
  // The look-out's basket on the great mast. Something large has built in it since.
  const c = mastAt(MAIN, 30.5), K = fine ? 12 : 7; m.sheet = OLD; m.age = 0.7;
  const ring = (r: number, h: number): Spot[] => Array.from({ length: K + 1 }, (_, k) => [c[0] + cos(k / K * 2 * PI) * r, c[1] + h, c[2] + sin(k / K * 2 * PI) * r]), way = (k: number): Spot => [cos(k / K * 2 * PI), 0, sin(k / K * 2 * PI)];
  y.beam(WOOD, ring(0.55, 0), () => [0, 1, 0], 0.7, 0.08); y.beam(WOOD, ring(0.95, 0.95), way, 0.06, 0.09);
  for (let k = 0; k < K; k++) if (rand2(k, 4, 641) > 0.15) y.beam(WOOD, [ring(0.88, 0)[k], ring(0.95, 0.95)[k]], () => way(k), 0.12, 0.03);
  m.age = 0.45; for (let k = 0; k < (fine ? 30 : 10); k++) { const d = (n: number): number => rand2(k, n, 642), w = d(1) * 2 * PI, r = 0.75 + 0.5 * d(2), h = 0.75 + 0.5 * d(3), t = w + 1.2 + 1.2 * d(4), l = 0.5 + 0.6 * d(5); y.beam(WOOD, [[c[0] + cos(w) * r, c[1] + h, c[2] + sin(w) * r], [c[0] + cos(w) * r + cos(t) * l, c[1] + h + 0.3 * (d(6) - 0.4), c[2] + sin(w) * r + sin(t) * l]], () => [0, 1, 0], fine ? 0.03 : 0.08, fine ? 0.03 : 0.08, [true, true, false]); }
  yield;
}

/** The ropes. (They throw no shadow one could see: so they come last, see ship.ts.) */
export function* rigging(y: ShipSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, thick = fine ? 0.021 : detail ? 0.03 : 0.09, dice = (a: number, b: number): number => rand2(a, b, 643 + Math.floor(y.ship.form.seed * 53)), g = y.down;
  m.sheet = OLD;
  for (const [n, q, from, reach, many] of [[0, MAIN, 29.6, 5.6, 6], [1, MIZZEN, 21.6, 4.2, 5]] as const) for (const side of [1, -1]) {
    const top = mastAt(q, from), feet: Spot[] = [], gone: boolean[] = [];
    m.age = 0.35;
    for (let k = 0; k < many; k++) {
      const s = q.s - 0.6 + reach * k / (many - 1), foot: Spot = [side * (half(s, topAt(s)) + 0.10), topAt(s) - 0.25, s]; feet.push(foot);
      gone.push(dice(k + n * 9, side + 4) < (side > 0 ? 0.30 : 0.12) && k > 0);
      if (!detail && k % 2) continue;
      // One that has parted hangs straight down, and is carried out by the wind.
      if (gone[k]) { if (detail) { const l = n ? 5 + 6 * dice(k, 12) : 9 + 9 * dice(k, 12); y.rope([top[0] + side * 0.2, top[1] - 0.1 * k, top[2]], [top[0] + g[0] * l + 0.8, top[1] + g[1] * l, top[2] + g[2] * l + 0.4], 0, thick, 0.25, 4); } }
      else y.rope([top[0] + side * 0.2, top[1] - 0.1 * k, top[2]], foot, 0.12, thick * 1.25, 0.05, fine ? 3 : detail ? 2 : 1);
      if (fine && !gone[k]) { m.age = 0.6; const p = along(foot, top, 0.035), r = along(foot, top, 0.055); y.round(WOOD, [p, along(p, r, 0.5), r], (i) => i === 1 ? 0.075 : 0.045, 5); m.age = 0.35; }
    }
    yield;
    // Rungs between them, as far up as anybody would climb; many have rotted out.
    if (detail) for (let r = 0; r < (fine ? 25 : 8); r++) {
      const t = 0.075 + r * (fine ? 0.029 : 0.085); let run: Spot[] = [];
      const lay = (): void => { for (let k = 0; k + 1 < run.length; k++) y.rope(run[k], run[k + 1], 0.02, thick * 0.6, 0, 1); run = []; };
      for (let k = 0; k < many; k++) { if (gone[k]) { lay(); continue; } if (run.length && dice(r * 7 + k, side + 20 + n) < 0.28) lay(); run.push(along(feet[k], [top[0] + side * 0.2, top[1] - 0.1 * k, top[2]], t)); }
      lay(); if (r % 10 === 9) yield;
    }
  }
  // Stays from mast to mast, to the stem and the stern; what held the third mast now holds what is left of it.
  const [a, b] = FALLEN, main = mastAt(MAIN, 35.4), aft = mastAt(MIZZEN, 25.8);
  m.age = 0.35;
  for (const [p, q, sag, wide] of [
    [main, [0, 8.2, stemAt(8.2) + 0.2], 0.9, 1.4], [main, aft, 0.8, 1.2], [aft, [0, topAt(63) + 0.2, sternAt(9) - 0.1], 0.3, 1.2],
    [mastAt(MAIN, 30), along(a, b, 0.06), 0.25, 1.5], [mastAt(MAIN, 30), along(a, b, 0.55), 0.5, 1.2], [mastAt(MAIN, 34), along(a, b, 0.98), 0.9, 1.0], [along(a, b, 0.9), [4.3, railAt(8), 8], 0.6, 1],
    [YARDS[0].high, [-half(58, 8) + 0.2, topAt(58), 58], 1.6, 0.8], [YARDS[0].low, [half(9, 5), topAt(9), 9], 0.9, 0.8], [YARDS[0].low, [-half(11, 5), topAt(11), 11], 0.6, 0.8], [mastAt(MAIN, 36.6), along(YARDS[0].low, YARDS[0].high, 0.52), 0, 1.6], [mastAt(MIZZEN, 26.6), along(YARDS[1].low, YARDS[1].high, 0.5), 0, 1.4], [YARDS[1].high, [0.8, topAt(63), sternAt(9)], 1.1, 0.8],
  ] as [Spot, Spot, number, number][]) y.rope(p, q, sag, thick * wide, 0.12, detail === 2 ? (sag > 0.1 ? 8 : 2) : detail ? 3 : 2);
  yield;
  if (!detail) return;
  // Ends that hang from the yards and swing.
  for (let k = 0; k < (fine ? 13 : 5); k++) { const q = YARDS[k % 3 === 2 ? 1 : 0], p = along(q.low, q.high, 0.08 + 0.88 * dice(k, 30)), l = min(2.5 + 8 * dice(k, 31) ** 1.6, p[1] - (p[2] > 43 ? 10.5 : 7.5)); y.rope(p, [p[0] + g[0] * l + 0.07 * l, p[1] + g[1] * l, p[2] + g[2] * l + 0.3], 0, thick * 0.9, 0.35, 4); }
  yield;
  if (!fine) return;
  // Coils on the bitts and one along the deck, stiff with salt.
  m.age = 0.6; for (const x of [-0.5, 0.1, 0.6]) { const h = deckAt(29.2) + 0.72; for (let k = 0; k < 3; k++) y.beam(WOOD, Array.from({ length: 11 }, (_, i): Spot => { const w = i / 10 * 2 * PI; return [x + 0.03 * k + 0.03 * sin(w * 2), h + 0.02 - 0.42 + 0.46 * cos(w), 29.2 - 0.12 + 0.16 * sin(w)]; }), (i) => [0, cos(i / 10 * 2 * PI), sin(i / 10 * 2 * PI)], 0.032, 0.032, [false, true, true]); }
  y.beam(WOOD, Array.from({ length: 26 }, (_, i): Spot => { const s = 30.2 + i * 0.42, x = -1.6 - 0.9 * sin(i * 0.36) - 0.02 * i; return [x, deckAt(s, x) + 0.02, s]; }), () => [0, 1, 0], 0.045, 0.04, [false, true, true]);
  yield;
}

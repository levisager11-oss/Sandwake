// The decks of the ship and what stands on them: planks with the sky between them where they have rotted, the beams below,
// hatch and stairs, the walls across, rails, the wheel, and the lamp at the stern.
import { BULK, deckAt, DOOR, DOORWAY, FRONT, GAP, half, HATCH, INNER, OUTER, PART, PLANK, POOP, poopAt, ribAt, stairAt, sternAt, WELL, type Stairs } from "../../world/ship-form";
import { LANTERN, POSTS, WHEEL } from "../../world/ship-things";
import { rand2 } from "../../world/noise";
import { grain, INDOORS, OLD, type ShipSlip, type Spot } from "./ship-slip";
import { CLAY } from "./cave-stone.glsl";
import { HARD, WHOLE, WOOD } from "./mould";
import { BRONZE } from "./giant-rooms";
import { IRON } from "./goods";

const { abs, cos, max, min, PI, sin } = Math;
const UP: Spot = [0, 1, 0], AFT: Spot = [0, 0, 1];

/** Planks as long as the ship. `high`: those of the deck over the cabin. */
export function* deck(y: ShipSlip, high: boolean): Generator<void> {
  const { m, detail, ship: { form } } = y, fine = detail === 2, at = high ? poopAt : deckAt, from = high ? POOP : 1.5, to = high ? sternAt(8) - 0.15 : detail ? 61.6 : FRONT, wide = fine ? PLANK : detail ? PLANK * 3 : PLANK * 7, many = Math.ceil(6.4 / wide), stride = fine ? 3.3 : 6;
  for (let q = -many; q <= many; q++) {
    const x = q * wide, dice = (c: number): number => rand2(q + 60, c + (high ? 9 : 0), 630 + Math.floor(form.seed * 77)), rim = (s: number): boolean => abs(x) - wide * 0.4 < half(s, at(s)) - 0.1;
    // Where there is something of it, in pieces.
    const runs: [number, number][] = []; let begin = NaN;
    for (let s = from; s <= to + 0.001; s += 0.2) { const is = rim(s) && (high || !form.open(s, x)); if (is && begin !== begin) begin = s; if ((!is || s + 0.2 > to) && begin === begin) { if (s - begin > 0.25) runs.push([begin, s]); begin = NaN; } }
    for (const [a, b] of runs) {
      const torn = (s: number): number => !fine || high ? WHOLE : min(WHOLE, abs(s - a) < 0.01 && a > 8 && form.rotten(q, a - 0.3) > -0.05 ? -0.05 : 9, abs(s - b) < 0.01 && form.rotten(q, b + 0.1) > -0.05 ? -0.05 : 9);
      for (const under of fine && (high || a < FRONT) ? [false, true] : [false]) {
        const end = under && !high ? min(b, FRONT - 0.5) : b, n = max(1, Math.round((end - a) / stride)); let last: number[] = [];
        if (end - a < 0.2) continue;
        m.age = under ? 0.25 + 0.3 * dice(1) : 0.62 + 0.36 * dice(1);
        const u = dice(2) * 9, v = grain(dice(3)), sink = 0.012 * dice(4) + (under ? 0.07 : 0);
        for (let k = 0; k <= n; k++) {
          const s = a + (end - a) * k / n, dark = under || (!high && s > FRONT - 0.01), row: number[] = [];
          // (At the wall before the cabin it goes on in the dark.)
          const lay = (indoors: boolean): number[] => { m.sheet = indoors ? INDOORS : OLD; return [-1, 1].map((e) => { const z = max(-half(s, at(s)) + 0.06, min(half(s, at(s)) - 0.06, x + e * (wide / 2 - (fine && dice(6) < (dark || high ? 0.28 : 0.5) ? 0.007 : 0)))); return y.put(WOOD, z, at(s, z) - sink, s, under ? [0, -1, 0] : UP, s + u, v + 0.104 * (e + 1), torn(s), 1, under ? 0.06 : dark ? 0.14 : 0.10 + 0.22 * dice(5) ** 2); }); };
          row.push(...lay(dark && !(k && !high && !under && a + (end - a) * (k - 1) / n < FRONT)));
          if (last.length) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); }
          last = dark && !under && k && a + (end - a) * (k - 1) / n < FRONT ? lay(true) : row;
        }
      }
    }
    if (q % 3 === 0) yield;
  }
  if (high || !fine) return;
  // Under the cabin it is dark.
  let last: number[] = []; m.sheet = INDOORS;
  for (let s = FRONT; s < 62.5; s += 3) { const row = [-1, 1].map((e) => { const k = y.put(WOOD, e * (half(s, deckAt(s)) + 0.02), deckAt(s, 4) - 0.10, s, UP, 0, 0); m.how[k * 4 + 1] = 0; return k; }); if (last.length) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); } last = row; }
}

/** The beams that carry them, the posts under those, and the frames of the openings. */
export function* beams(y: ShipSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  if (!detail) return;
  const cross = (at: (s: number, x: number) => number, s: number, x0: number, x1: number, wide: number, deep: number): void => { const n = fine ? 3 : 1; if (x1 - x0 > 0.2) y.beam(WOOD, Array.from({ length: n + 1 }, (_, k): Spot => { const x = x0 + (x1 - x0) * k / n; return [x, at(s, x) - 0.08 - deep / 2, s]; }), () => UP, wide, deep, [true, true, false], undefined, s * 1.3); };
  m.sheet = INDOORS;
  for (let k = 1; k < 40; k++) {
    const s = ribAt(k), w = half(s, deckAt(s)) - 0.1;
    if (s > 4 && s < FRONT && (fine || k % 2)) {
      m.age = 0.2 + 0.4 * rand2(k, 1, 631);
      const cuts: [number, number][] = [[-w, w]]; for (const o of [HATCH, WELL]) if (s > o.s0 && s < o.s1) { const [a, b] = cuts.pop()!; for (const c of [[a, o.x0 + 0.02], [o.x1 - 0.02, b]] as [number, number][]) cuts.push(c); }
      for (const [a, b] of cuts) cross(deckAt, s, a, b, 0.26, 0.27);
    }
    if (fine && s > POOP && s < 61.5) { m.age = 0.3 + 0.3 * rand2(k, 2, 631); const p = half(s, poopAt(s)) - 0.1; cross(poopAt, s, -p, p, 0.18, 0.20); }
    if (k % 6 === 5) yield;
  }
  if (!fine) return;
  m.age = 0.4;
  for (const x of [-2.35, 2.35]) y.beam(WOOD, [5.5, 12, 18, 24, 30, 36, 43.5].map((s): Spot => [min(half(s, 3) - 0.3, abs(x)) * Math.sign(x), deckAt(s, x) - 0.46, s]), () => UP, 0.22, 0.22, [true, true, false]);
  for (const [s, x] of POSTS) { y.round(WOOD, [[x, -2.2, s], [x, 0.4, s], [x, deckAt(s, x) - 0.4, s]], (k) => 0.15 - 0.015 * k, 8, undefined, s, (k) => k ? 0.12 : 1); y.board([x - 0.42, deckAt(s, x) - 0.45, s], [x + 0.42, deckAt(s, x) - 0.45, s], UP, 0.24, 0.14, rand2(Math.round(s), 3, 631)); }
  yield;
  // Round both openings a frame stands up; over a part of the hatch the grating still lies.
  for (const [o, high] of [[HATCH, 0.42], [WELL, 0.16]] as const) {
    const top = (s: number, x: number): number => deckAt(s, x) + high / 2 - 0.12, c = (s: number, x: number): Spot => [x, top(s, x), s];
    for (const out of [false, true]) {
      // (Its outside lies in the open, its inside looks into the hold.)
      m.sheet = out ? OLD : INDOORS; m.age = 0.66;
      const d = out ? 0.05 : -0.03, h = high + 0.24;
      for (const [p, q, n] of [[c(o.s0 - d, o.x0 - d), c(o.s0 - d, o.x1 + d), [0, 0, -1]], [c(o.s1 + d, o.x0 - d), c(o.s1 + d, o.x1 + d), [0, 0, 1]], [c(o.s0 - d, o.x0 - d), c(o.s1 + d, o.x0 - d), [-1, 0, 0]], [c(o.s0 - d, o.x1 + d), c(o.s1 + d, o.x1 + d), [1, 0, 0]]] as [Spot, Spot, Spot][]) {
        if (o === WELL && n[2] === 1) continue;
        const f: Spot = out ? n : [-n[0], -n[1], -n[2]], l = Math.hypot(q[0] - p[0], q[2] - p[2]);
        y.quad(WOOD, [p[0], p[1] - h / 2, p[2]], [q[0], q[1] - h / 2, q[2]], [q[0], q[1] + h / 2, q[2]], [p[0], p[1] + h / 2, p[2]], f, l, 0.2, l, grain(l / 9));
        if (out) y.board([p[0], p[1] + h / 2, p[2]], [q[0], q[1] + h / 2, q[2]], UP, 0.13, 0.05, l / 7, 0.4);
      }
    }
  }
  yield;
  m.sheet = OLD; m.age = 0.75;
  const lid = (s: number, x: number): number => deckAt(s, x) + 0.26;
  for (let k = 0; k < 7; k++) { const s = HATCH.s0 + 0.2 + k * 0.27; y.beam(WOOD, [[HATCH.x0, lid(s, 1.9), s], [HATCH.x1 - (k > 4 ? 1.4 * rand2(k, 1, 632) : 0), lid(s, 1.9), s]], () => UP, 0.075, 0.07); }
  for (let k = 0; k < 13; k++) { const x = HATCH.x0 + 0.18 + k * 0.29, long = 1.3 + 1.0 * rand2(k, 2, 632); if (rand2(k, 3, 632) < 0.12) continue; y.beam(WOOD, [[x, lid(20, 1.9) + 0.03, HATCH.s0], [x, lid(20, 1.9) + 0.03, HATCH.s0 + long]], () => UP, 0.075, 0.05, undefined, (q) => q ? -0.02 : WHOLE); }
  yield;
}

/** Stairs: two strings, and treads that are hollow from feet; here and there one is gone. */
export function* stairs(y: ShipSlip): Generator<void> {
  const { m, detail } = y;
  if (!detail) return;
  const flight = (q: Stairs, from: number, gone: number, sheet: (s: number) => number): void => {
    const n = detail === 2 ? Math.round((q.y1 - q.y0) / 0.235) : 5, slope = (q.y1 - q.y0) / (q.s1 - q.s0), a = from;
    for (const x of [q.x0 - 0.02, q.x1 + 0.02]) for (const [s0, s1] of [[a, (a + q.s1) / 2], [(a + q.s1) / 2, q.s1 + 0.05]]) { m.sheet = sheet((s0 + s1) / 2); m.age = 0.55; y.board([x, stairAt(q, s0) - 0.17, s0], [x, stairAt(q, s1) - 0.17, s1], [0, cos(slope * 0.7), -sin(slope * 0.7)], 0.08, 0.34, x * 0.13 + 0.5, 0.35); }
    for (let k = 0; k < n; k++) {
      const s = q.s0 + (k + 0.5) / n * (q.s1 - q.s0); if (s < a || rand2(k, 3, 633 + gone) < gone * 0.02) continue;
      m.sheet = sheet(s); m.age = 0.6 + 0.3 * rand2(k, 1, 633); const h = stairAt(q, s) - 0.02, tip = 0.03 * (rand2(k, 2, 633) - 0.5); y.board([q.x0, h + tip, s], [q.x1, h - tip, s], UP, 0.30, 0.05, rand2(k, 4, 633), 0.3, false);
    }
  };
  flight(INNER, INNER.s0 + 0.7, 2, (s) => stairAt(INNER, s) < deckAt(s) - 0.1 ? INDOORS : OLD); yield;
  flight(OUTER, OUTER.s0, 1, () => OLD); yield;
  if (detail < 2) return;
  // Its twin on the left has come down: a string still leans there, and two of its treads lie before it.
  m.sheet = OLD; m.age = 0.8;
  y.board([-4.9, deckAt(41, 4.9) + 0.12, 40.6], [-4.55, poopAt(44) - 0.25, 43.6], [0, 0.7, -0.7], 0.08, 0.30, 0.31, 0.35);
  y.board([-5.0, deckAt(41, 5) + 0.05, 41.6], [-3.9, deckAt(42, 4) + 0.05, 42.1], UP, 0.28, 0.05, 0.6, 0.4); y.board([-4.5, deckAt(42, 5) + 0.07, 42.9], [-3.6, deckAt(42, 4) + 0.20, 42.6], UP, 0.28, 0.05, 0.7, 0.4);
  yield;
  // Handrails.
  for (const x of [OUTER.x0 - 0.04, OUTER.x1 + 0.04]) { y.beam(WOOD, [[x, stairAt(OUTER, OUTER.s0) + 0.95, OUTER.s0], [x, stairAt(OUTER, OUTER.s1) + 0.95, OUTER.s1]], () => UP, 0.07, 0.06); for (const t of [0.02, 0.35, 0.68, 0.98]) { const s = OUTER.s0 + (OUTER.s1 - OUTER.s0) * t; y.beam(WOOD, [[x, stairAt(OUTER, s) - 0.1, s], [x, stairAt(OUTER, s) + 0.93, s]], () => AFT, 0.06, 0.06, [true, true, true]); } }
  yield;
}

/** A wall across, of standing planks, with a way through it. `front`, `back`: which sheets its two sides have. */
function* wall(y: ShipSlip, s: number, foot: (x: number) => number, head: (x: number) => number, way: { x: number; half: number; high: number }, front: number, back: number, wide: (h: number) => number, seed: number, white = 0.25): Generator<void> {
  const { m, detail } = y, w = detail === 2 ? 0.34 : 1.3, most = wide(foot(0) + 1.4), xs = [...Array(Math.ceil(2 * most / w) + 1).keys()].map((k) => -most + k * w).filter((x) => x < most - 0.1 && [way.x - way.half, way.x + way.half].every((c) => abs(c - x) > 0.12)).concat(way.x - way.half, way.x + way.half, most).sort((a, b) => a - b);
  for (let k = 0; k + 1 < xs.length; k++) {
    const a = xs[k] + 0.004, b = xs[k + 1] - 0.004, mid = (a + b) / 2, through = abs(mid - way.x) < way.half, lo = through ? foot(mid) + way.high : foot(mid), dice = rand2(k, 1, seed), v = grain(dice), short = rand2(k, 2, seed) < 0.12 && !through ? 0.25 + 0.5 * rand2(k, 3, seed) : 0;
    m.age = (white < 0.1 ? 0.10 : 0.40) + 0.45 * dice * (white < 0.1 ? 0.5 : 1);
    for (const [e, sheet] of [[-1, front], [1, back]] as const) {
      if (detail < 2 && e > 0) continue;
      m.sheet = sheet;
      const h0 = lo + short, h1 = max(head(a), head(b)), n = detail === 2 ? 2 : 1; let last: number[] = [];
      for (let q = 0; q <= n; q++) { const h = h0 + (h1 - h0) * q / n, row = [a, b].map((x, i) => y.put(WOOD, max(-wide(h), min(wide(h), x)), h, s + e * 0.045, [0, 0, e], h + dice * 9, v + 0.208 * i, short && !q ? -0.03 : WHOLE, 1, white)); if (q) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); } last = row; }
    }
    if (k % 8 === 7) yield;
  }
  if (detail < 2) return;
  m.age = 0.55;
  for (const e of [-1, 1]) { m.sheet = e < 0 ? front : back; const z = s + e * 0.07; for (const x of [way.x - way.half - 0.05, way.x + way.half + 0.05]) y.board([x, foot(x), z], [x, foot(x) + way.high + 0.1, z], AFT, 0.13, 0.08, x * 0.1 + 0.4, white); y.board([way.x - way.half - 0.13, foot(way.x) + way.high + 0.05, z], [way.x + way.half + 0.13, foot(way.x) + way.high + 0.05, z], AFT, 0.14, 0.09, 0.6, white); }
  yield;
}
export function* walls(y: ShipSlip): Generator<void> {
  const { m, detail } = y, mid = (s: number) => (x: number): number => deckAt(s, x), over = (s: number) => (x: number): number => poopAt(s, x) - 0.07;
  if (detail) yield* wall(y, FRONT, mid(FRONT), over(FRONT), DOOR, OLD, INDOORS, (h) => half(FRONT, h) - 0.02, 634, 0.3);
  if (detail < 2) return;
  yield* wall(y, PART, mid(PART), over(PART), DOORWAY, INDOORS, INDOORS, (h) => half(PART, h) - 0.02, 635, 0.05);
  yield* wall(y, BULK, () => -2.5, (x) => deckAt(BULK, x) - 0.1, { x: GAP.x, half: GAP.half, high: GAP.high + 1.0 }, INDOORS, INDOORS, (h) => half(BULK, h) - 0.02, 636, 0.55);
  // The end of the hold: there nobody ever got through.
  m.sheet = INDOORS; for (let k = 0; k < 9; k++) { const h0 = -2.2 + k * 0.62, h1 = min(h0 + 0.61, deckAt(43.5) - 0.1), w = half(43.6, h0) - 0.05; m.age = 0.3 + 0.4 * rand2(k, 1, 637); y.quad(WOOD, [-w, h0, 43.6], [w, h0, 43.6], [w, h1, 43.6], [-w, h1, 43.6], [0, 0, -1], 2 * w, 0.208, k * 3.7, grain(rand2(k, 2, 637))); }
  yield;
  // The door of the cabin stands open, and hangs a little.
  const dx = DOOR.x - DOOR.half + 0.03, foot = deckAt(FRONT, DOOR.x) + 0.05; m.sheet = OLD; m.age = 0.7;
  const swing = (u: number, h: number): Spot => [dx - 0.30 * u - 0.02, foot + h - 0.045 * u, FRONT - 0.10 - 0.93 * u];
  for (let k = 0; k < 4; k++) { const u = (k + 0.5) * 0.34; y.board(swing(u, 0), swing(u, 2.05 - (k === 3 ? 0.25 : 0)), [0.95, 0, -0.30], 0.335, 0.05, rand2(k, 1, 638), 0.35); }
  for (const h of [0.35, 1.65]) y.board(add(swing(0.02, h), [0.05, 0, 0]), add(swing(1.3, h), [0.05, 0, 0]), [0.95, 0, -0.30], 0.14, 0.05, h * 0.3, 0.3);
  yield;
}
const add = (a: Spot, b: Spot): Spot => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];

/** What stands on the high deck: the rail before it, the wheel, the lamp on its post. And the bitts by the great mast. */
export function* fittings(y: ShipSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  if (!detail) return;
  m.sheet = OLD; m.age = 0.75;
  const s0 = POOP + 0.05, w = half(s0, poopAt(s0)) - 0.2, rail = (x0: number, x1: number): void => {
    y.beam(WOOD, [[x0, poopAt(s0, x0) + 0.98, s0], [(x0 + x1) / 2, poopAt(s0, (x0 + x1) / 2) + 0.98, s0], [x1, poopAt(s0, x1) + 0.98, s0]], () => UP, 0.16, 0.08); y.beam(WOOD, [[x0, poopAt(s0, x0) + 0.05, s0 - 0.02], [x1, poopAt(s0, x1) + 0.05, s0 - 0.02]], () => UP, 0.16, 0.16);
    const n = max(1, Math.round((x1 - x0) / (fine ? 0.34 : 1.2))); for (let k = 0; k <= n; k++) { const x = x0 + 0.06 + (x1 - x0 - 0.12) * k / n; if (rand2(k, Math.round(x0 * 3) + 40, 639) < 0.22 && k && k < n) continue; const f = poopAt(s0, x) + 0.1; y.beam(WOOD, fine ? [0, 0.20, 0.86].map((h): Spot => [x, f + h, s0]) : [[x, f, s0], [x, f + 0.86, s0]], () => AFT, fine ? (q) => [0.05, 0.11, 0.05][q] : 0.07, fine ? (q) => [0.05, 0.11, 0.05][q] : 0.07); }
  };
  rail(-w, OUTER.x0 - 0.06); rail(OUTER.x1 + 0.06, w);
  yield;
  // The wheel, taller than a man's chest; two of its spokes are broken off, and salt has grown on it.
  const { hub, r } = WHEEL, foot = poopAt(WHEEL.s), c: Spot = [WHEEL.x, foot + hub, WHEEL.s], on = (a: number, q: number, d = 0): Spot => [c[0] + cos(a) * q, c[1] + sin(a) * q, c[2] + d], N = fine ? 24 : 10;
  m.age = 0.55;
  y.beam(WOOD, Array.from({ length: N + 1 }, (_, k) => on(k / N * 2 * PI + 0.2, r * 0.74)), (k) => [cos(k / N * 2 * PI + 0.2), sin(k / N * 2 * PI + 0.2), 0], 0.075, 0.09);
  for (let k = 0; k < 8; k++) { const a = k / 8 * 2 * PI + 0.2, long = k === 3 ? 0.70 : k === 6 ? 0.45 : 1; if (fine) y.round(WOOD, [on(a, 0.08), on(a, r * 0.72 * min(1, long)), ...(long === 1 ? [on(a, r * 0.86), on(a, r)] : [])], (q) => [0.032, 0.026, 0.034, 0.022][q], 6, long < 1 ? (q) => q ? -0.02 : WHOLE : undefined); else y.beam(WOOD, [on(a, 0.05), on(a, r * long)], () => AFT, 0.05, 0.05); }
  y.round(WOOD, [on(0, 0, -0.16), on(0, 0, -0.13), on(0, 0, 0.13), on(0, 0, 0.55)], (q) => [0.06, 0.13, 0.13, 0.09][q], fine ? 12 : 6);
  for (const z of [0.22, 0.60]) { y.board([-0.02, foot - 0.02, WHEEL.s + z], [-0.02, foot + hub + 0.18, WHEEL.s + z], AFT, 0.30, 0.10, z, 0.4); }
  if (fine) { m.age = 0.2; const from = m.points; y.beam(HARD, Array.from({ length: 13 }, (_, k) => on(k / 12 * 2 * PI, 0.115, -0.135)), (k) => [cos(k / 12 * 2 * PI), sin(k / 12 * 2 * PI), 0], 0.02, 0.05); metal(y, from, BRONZE); }
  yield;
  // The lamp at her stern: a cage of iron as large as a child, on a bent post; its glass is gone.
  const p = poopAt(LANTERN.s), top = p + 1.12, from = m.points; m.age = 0.65; m.sheet = 0;
  y.round(HARD, [[0, p, LANTERN.s], [0, p + 0.6, LANTERN.s - 0.02], [0, p + 0.95, LANTERN.s + 0.22], [0, top, LANTERN.s + 0.62]], (k) => 0.07 - 0.008 * k, fine ? 8 : 5);
  const at = (a: number, q: number, h: number): Spot => [cos(a) * q, top + h, LANTERN.s + 0.62 + sin(a) * q], K = 6;
  for (const [h, q] of fine ? [[0, 0.17], [0.08, 0.24], [0.72, 0.31], [0.80, 0.25]] : [[0.05, 0.24], [0.76, 0.30]]) y.beam(HARD, Array.from({ length: K + 1 }, (_, k) => at(k / K * 2 * PI, q, h)), (k) => [cos(k / K * 2 * PI), 0, sin(k / K * 2 * PI)], 0.05, 0.04);
  for (let k = 0; k < K; k++) { const a = k / K * 2 * PI; y.beam(HARD, [at(a, 0.24, 0.08), at(a, 0.31, 0.72)], () => [cos(a), 0, sin(a)], 0.03, 0.03); if (fine) y.beam(HARD, [at(a, 0.28, 0.80), at(a, 0.16, 1.02), at(a, 0.03, 1.12)], () => [cos(a) * 0.6, 0.8, sin(a) * 0.6], (q) => 0.27 * (1 - 0.45 * q), 0.015, [true, false, true]); }
  if (fine) {
    // A small bird has built in it: twigs woven round, and three eggs.
    m.age = 0.35; for (let k = 0; k < 24; k++) { const d = (n: number): number => rand2(k, n, 644), w = d(1) * 2 * PI, q = 0.10 + 0.10 * d(2), h = 0.10 + 0.11 * d(3) * (q / 0.2), t = w + PI / 2 + 0.7 * (d(4) - 0.5), l = 0.10 + 0.08 * d(5), [x, z, r] = at(w, q, h); m.sheet = 0; y.beam(WOOD, [[x - cos(t) * l, z + 0.02 * (d(6) - 0.5), r - sin(t) * l], [x + 0.03 * cos(w), z + 0.01, r + 0.03 * sin(w)], [x + cos(t) * l, z + 0.02 * (d(7) - 0.5), r + sin(t) * l]], () => UP, 0.011, 0.011, [false, true, true]); }
    for (let k = 0; k < 3; k++) { const [x, h, z] = at(k / 3 * 2 * PI + 0.4, 0.032, 0.155), rings: number[][] = []; for (let i = 0; i <= 5; i++) { const v = i / 5 * PI; rings.push(Array.from({ length: 8 }, (_, j) => { const u = j / 7 * 2 * PI, q = sin(v) * 0.024; return y.put(CLAY, x + cos(u) * q, h - cos(v) * 0.019, z + sin(u) * q * 1.25, [cos(u) * sin(v), -cos(v), sin(u) * sin(v)], 0.05, 0.2); })); if (i) for (let j = 0; j < 7; j++) { m.face(rings[i - 1][j], rings[i - 1][j + 1], rings[i][j]); m.face(rings[i][j], rings[i - 1][j + 1], rings[i][j + 1]); } } }
    m.age = 0.65;
  }
  if (fine) y.round(HARD, [at(0, 0, 1.08), at(0, 0, 1.18), at(0, 0, 1.30)], (k) => [0.05, 0.07, 0.01][k], 6);
  metal(y, from, IRON);
  yield;
  // Two posts and a bar before the great mast, for the ropes.
  m.sheet = OLD; m.age = 0.7;
  for (const x of [-0.85, 0.85]) y.board([x, deckAt(29.2, x) - 0.1, 29.2], [x, deckAt(29.2, x) + 1.02, 29.2], AFT, 0.20, 0.20, x * 0.2 + 0.5, 0.4);
  y.round(WOOD, [[-1.2, deckAt(29.2) + 0.72, 29.2], [1.2, deckAt(29.2) + 0.72, 29.2]], () => 0.09, fine ? 8 : 4, undefined, 0, () => 0.4);
  yield;
}
/** Lets everything drawn with HARD from a point on be of one metal: the middle of its square on the painted sheet. */
export function metal(y: ShipSlip, from: number, of: readonly [number, number]): void { const { m } = y; for (let k = from; k < m.points; k++) if ((m.how[k * 4] & 15) === HARD) { m.on[k * 4] = of[0] + 0.05 * sin(m.on[k * 4] * 9); m.on[k * 4 + 1] = of[1] + 0.05 * cos(m.on[k * 4 + 1] * 9); } }

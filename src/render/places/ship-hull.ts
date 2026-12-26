// The hull of the ship: its planks, each row lying a finger over the next, from outside and from within; the ribs that show
// where they have gone, stem and stern with the rudder, rails, and what is left of the figure under the bow.
import { BAY, BREACH, BULK, deckAt, facing, FRONT, half, inBreach, LOW, PANE, PANES, poopAt, ribAt, RIBS, rowAt, ROWS, smooth, stemAt, sternAt, topAt } from "../../world/ship-form";
import { noise, rand2 } from "../../world/noise";
import { INDOORS, OLD, grain, type ShipSlip, type Spot } from "./ship-slip";
import { PAINTED, PANE as GLASS, WHOLE, WOOD } from "./mould";

const { abs, cos, max, min, PI, sin } = Math;
/** So far the lower edge of a plank stands out over the one below it (m). */
const LAP = 0.05;
/** Where a row of planks begins at the stem, and where it ends at the stern. */
const ends = (j: number): [number, number] => { let a = 2, b = 62; for (let k = 0; k < 5; k++) { a = stemAt(rowAt(max(0, a), j)) + 0.05; b = sternAt(rowAt(b, j)); } return [j > LOW ? max(a, 42.4) : a, b]; };

/** The planks. `inner`: what one sees of them from indoors and from the deck. */
export function* planks(y: ShipSlip, inner: boolean): Generator<void> {
  const { m, ship: { form }, detail } = y, fine = detail === 2, step = fine ? 1 : detail ? 2 : 4, rows = detail === 2 ? 1 : 2, dice = (k: number, j: number, c: number): number => rand2(k, j, 620 + c + Math.floor(form.seed * 97));
  for (const side of [1, -1]) for (let j = 0; j < ROWS; j += rows) {
    const j1 = min(ROWS, j + rows), [a, b] = ends(j), first = Math.floor((a - ribAt(0)) / BAY), last = Math.ceil((b - ribAt(0)) / BAY);
    // (From below one sees the edge of each plank; of those down by the salt one does not.)
    const lap = fine && !inner && rowAt(32, j) > -0.4;
    let row: number[] = [], before = false, was = -99;
    for (let k = first; k <= last; k += step) {
      const s = max(a, min(b, ribAt(k)));
      // (Which planks there are is told for the bay that follows, and for the one before.)
      const here = !form.gone(k, j, side), id = Math.floor((k + 40 + Math.floor(6 * dice(j, side + 1, 1))) / 6), y0 = rowAt(s, j), y1 = rowAt(s, j1), low = y.above(side * half(s, y0), y0, s) < -0.7 && y.above(side * half(s, y1), y1, s) < -0.3;
      if (low || (!here && !before)) { row = []; before = here && !low; was = id; continue; }
      // How far it is to where the plank has broken off: somewhere in the bay where it ends, each at another place.
      const stub = (q: number): number => 0.05 + 0.95 * dice(q, j * 2 + side, 3) ** 1.3, was_ = (q: number): boolean => form.gone(q, j, side), torn = !fine ? WHOLE : here !== before ? -stub(k) : min(was_(k + step) ? BAY - stub(k + 1) : WHOLE, was_(k - 2) && k > first ? BAY - stub(k - 1) : WHOLE), sprung = here !== before && k > first && dice(k, j * 2 + side, 4) < 0.3 ? 0.10 + 0.22 * dice(k, j, 5) : 0;
      const points = (tone: number): number[] => {
        m.age = 0.50 + 0.42 * dice(tone, j * 2 + side, 6);
        const v = grain(dice(tone, j * 2 + side, 7)), u = s + dice(tone, j, 8) * 7, f = facing(s, (y0 + y1) / 2), out: number[] = [];
        if (inner) {
          // Below the deck and in the cabin it is dark; over the deck one sees it from the deck.
          const deck = deckAt(s), aft = s > FRONT - 0.3, below = aft ? y1 < deck + 0.02 : (y0 + y1) / 2 < deck - 0.1, room = below || (aft && y0 < poopAt(s) - 0.1), lo = below ? y0 : max(y0, deck - 0.06), hi = below ? min(y1, deck - 0.1) : room ? min(y1, poopAt(s) - 0.04) : y1;
          m.sheet = room ? INDOORS : OLD;
          for (const [q, h] of [[0, lo], [1, hi]]) out.push(y.put(WOOD, side * (half(min(s, sternAt(h) - 0.1), h) - 0.03 + sprung), h, min(s, sternAt(h) - 0.1), [-f[1] * side, -f[2], -f[0]], u, v + 0.208 * q, torn, room ? 1 : 0.55 + 0.45 * smooth(deck, deck + 0.8, h), s > FRONT ? 0.10 : room ? 0.10 + (side < 0 ? 0.70 : 0.35) * smooth(1.6, -1.0, h) + 0.6 * smooth(13, 9, s) : 0.22));
          return out;
        }
        m.sheet = OLD + (j >= LOW - 3 && j < LOW - 1 || j >= ROWS - 2 ? PAINTED : 0);
        const tilt = LAP / max(0.2, y1 - y0), n: Spot = [f[1] * side, f[2] + tilt, f[0]], end = k === first || k === last ? 0.3 : 1,  light = (h: number): number => y.open(side * half(s, h), h, s, n), at = (h: number): number => k === first ? stemAt(h) - 0.02 : k === last ? sternAt(h) + 0.02 : s, wide = (h: number): number => k === first || k === last ? max(0.17, half(at(h) + (k === first ? 0.03 : -0.03), h)) : half(s, h);
        const x0 = wide(y0) + LAP * end + sprung, x1 = wide(y1) + 0.008 + sprung;
        out.push(y.put(WOOD, side * x0, y0, at(y0), n, u, v, torn, light(y0), y.salt(s, y0, side)), y.put(WOOD, side * x1, y1 + 0.01, at(y1), n, u, v + 0.208, torn, light(y1), y.salt(s, y1, side)));
        if (lap) for (const x of [x0, x0 - LAP]) out.push(y.put(WOOD, side * x, y0, at(y0), [0.2 * side, -1, 0], u, v + (x === x0 ? 0 : 0.03), torn, 0.35 * light(y0), 0.6 * y.salt(s, y0, side)));
        return out;
      };
      // Where one plank ends and the next one begins each has its own colour.
      const now = before && row.length ? points(was) : [];
      if (now.length) for (let q = 0; q + 1 < now.length; q += 2) { m.face(row[q], row[q + 1], now[q]); m.face(now[q], row[q + 1], now[q + 1]); }
      row = here && k < last ? id === was && now.length ? now : points(id) : [];
      before = here; was = id;
    }
    if (j % 2) yield;
  }
}

/** The ribs: grown timber as thick as a man, dark in the hold, and bleached where they stand up over the deck. */
export function* ribs(y: ShipSlip): Generator<void> {
  const { m, ship: { form }, detail } = y;
  if (!detail) return;
  for (let k = 1; k < RIBS; k += 1) for (const side of [1, -1]) {
    const s = ribAt(k), { from, to } = form.rib(k, side), deck = deckAt(s), bare = [k - 1, k].some((q) => [5, 7, 10, 13].some((j) => form.gone(q, j, side)));
    if (s > 60 || (detail === 1 && !bare)) continue;
    m.age = 0.35 + 0.35 * rand2(k, side + 1, 621);
    for (const [lo, hi] of s > FRONT ? [[deck, poopAt(s) - 0.1]] : [[max(from, -2.4), deck - 0.15], [deck, to]]) {
      // (Before the wall at the bow the salt has closed over them.)
      if (hi - lo < 0.3 || (s < BULK && lo < 0)) continue;
      const out = lo >= deck, N = max(1, Math.round((hi - lo) / (detail === 2 ? 1.35 : 2.6))), path = Array.from({ length: N + 1 }, (_, q): Spot => { const h = lo + (hi - lo) * q / N; return [side * (half(s, h) - (out && s < FRONT ? 0.12 : 0.255)), h, s]; }), thick = out && s < FRONT ? 0.17 : 0.30, broken = from > -5 && !out;
      // (Those on both sides of the breach stand in the daylight.)
      const gate = side > 0 && (k === BREACH.k || k === BREACH.k + BREACH.many) && !out, first = m.points;
      m.sheet = out && s < FRONT || gate ? OLD : INDOORS;
      y.beam(WOOD, path, (q) => { const f = facing(s, path[q][1]); return [f[1] * side, f[2], f[0]]; }, thick * 0.85, thick, [true, true, bare && detail === 2], (q) => broken && q === 0 || (out && s < FRONT && to < deck + 0.9 && q === N) ? -0.05 : WHOLE, k * 1.7);
      if (gate) for (let q = first; q < m.points; q++) m.how[q * 4 + 1] = 255 * 0.42;
    }
    if (k % 2) yield;
  }
}

/** Stem and sternpost, the rudder, the long rubbing strakes, and the rails. */
export function* timbers(y: ShipSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2;
  m.sheet = OLD; m.age = 0.55;
  const stem = Array.from({ length: fine ? 11 : 5 }, (_, k, n = fine ? 10 : 4): Spot => { const h = -2.6 + 9.3 * k / n; return [0, h, stemAt(h) - 0.12 - 0.75 * smooth(4.2, 6.7, h)]; }), worn = m.points;
  y.beam(WOOD, stem, () => [0, 0.25, -1], (k) => 0.44 - 0.16 * k / stem.length, (k) => 0.72 + 0.2 * sin(k * 0.7));
  for (let k = worn; k < m.points; k++) m.how[k * 4 + 2] = 255 * 0.8 * smooth(4.5, 0.5, m.at[k * 3 + 1]);
  yield;
  const post = m.points;
  y.beam(WOOD, [-2.4, 0, 1.9].map((h): Spot => [0, h, sternAt(h) + 0.12]), () => [0, 0, 1], 0.42, 0.55);
  if (detail) {
    // The rudder hangs where it was last put over, its foot grown into the salt.
    const turn = 0.32; m.age = 0.7;
    for (let q = 0; q < (fine ? 4 : 1); q++) { const w = fine ? 0.52 : 2.1, d = 0.34 + (q + 0.5) * w, at = (h: number): Spot => [sin(turn) * d, h, sternAt(h) + 0.25 + cos(turn) * d], top = 3.4 - 0.55 * q - 0.3 * (q % 2); y.board(at(-2.5), at(fine ? top : 2.8), [cos(turn), 0, -sin(turn)], w - 0.02, 0.17, rand2(q, 1, 622), 0.3); }
    for (const h of [-0.4, 1.5]) y.board([-0.05, h, sternAt(h) - 0.1], [sin(turn) * 2.2, h, sternAt(h) + 0.25 + cos(turn) * 2.2], [cos(turn), 0, -sin(turn)], 0.15, 0.24, 0.3);
    for (let k = post; k < m.points; k++) m.how[k * 4 + 2] = 255 * 0.85 * smooth(3.6, 0.6, m.at[k * 3 + 1]);
  }
  yield;
  // Two strakes that stand out along all of her; the rail over them.
  for (const side of [1, -1]) {
    for (const [j, thick] of [[LOW - 3.4, 0.20], [LOW - 8.5, 0.17]] as const) {
      const [a, b] = ends(j), N = fine ? 24 : detail ? 10 : 6, path: Spot[] = [], from = m.points;
      for (let k = 0; k <= N; k++) { const s = a + (b - a) * (k / N) ** 1.0, h = rowAt(s, j); path.push([side * (half(s, h) + 0.05), h, s]); }
      m.sheet = OLD; m.age = 0.5;
      // (Not across the hole.)
      const run = (q: Spot[]): void => { if (q.length > 1) y.beam(WOOD, q, (k) => { const f = facing(q[k][2], q[k][1]); return [f[1] * side, f[2], f[0]]; }, thick, thick, [false, true, true]); };
      const cut = path.findIndex((p) => inBreach(p[2], p[1], side)); if (cut < 0) run(path); else { let end = cut; while (inBreach(path[end][2], path[end][1], side)) end++; run(path.slice(0, cut)); run(path.slice(end)); }
      for (let k = from; k < m.points; k++) { const [, h, z] = m.own(k); m.how[k * 4 + 2] = 255 * y.salt(z + 32, h - 1.7, side); }
      yield;
    }
    // Where deck and side meet a heavy timber runs along, one half of it below and one above.
    if (detail) for (const [h0, h1, sheet, to] of [[-0.46, -0.08, INDOORS, FRONT - 0.7], [-0.08, 0.13, OLD, FRONT], [-0.08, 0.13, INDOORS, 61.4]] as const) { const from = to > 60 ? FRONT : 4.6, N = to > 60 ? 6 : fine ? 14 : 6; m.sheet = sheet; m.age = 0.5; y.beam(WOOD, Array.from({ length: N + 1 }, (_, k): Spot => { const s = from + (to - from) * k / N, h = deckAt(s); return [side * (half(s, h) - 0.17), h + (h0 + h1) / 2 - 0.10, s]; }), () => [0, 1, 0], 0.30, h1 - h0, [sheet === INDOORS && h0 < -0.2, true, h0 > -0.2]); }
    m.age = 0.72;
    const N = fine ? 40 : detail ? 16 : 7; let path: Spot[] = [];
    const flush = (): void => { if (path.length > 1) { const p = path; y.beam(WOOD, p, () => [0, 1, 0], 0.30, 0.10, [fine, true, true], fine ? (k) => (k === 0 && p[0][2] > 3 || k === p.length - 1 && p[k][2] < 60 ? -0.08 : WHOLE) : undefined); } path = []; };
    for (let k = 0; k <= N; k++) { const s = 0.4 + (sternAt(8) - 0.6) * k / N, h = topAt(s); if (side < 0 && abs(s - 27) < 2.0 || (rand2(k, side + 2, 623) < 0.10 && s < 40 && s > 6)) { flush(); continue; } path.push([side * (half(s, h) - 0.08), h + 0.04, s]); }
    flush();
    yield;
  }
}

/** The stern: planks across, five windows in a row, a carved board over them that the sand has half rubbed out, and two horns that carried lamps. */
export function* stern(y: ShipSlip, inner: boolean): Generator<void> {
  const { m, detail, ship: { form } } = y, fine = detail === 2, across = deckAt(61), top = (x: number): number => poopAt(63) + 1.0 + 0.45 * cos(min(1, abs(x) / 4) * PI / 2), rows = fine ? 0.40 : 1.1, from = inner ? across : 1.0, sill = across + PANE.low, head = across + PANE.high;
  /** (It bulges a little.) */
  const at = (x: number, h: number, off = 0): Spot => [x, h, sternAt(h) + 0.35 * (1 - (x / 4.5) ** 2) - 0.25 + off], wide = (h: number): number => half(sternAt(h) - 0.05, h) + 0.02;
  const band = [sill, head]; let levels = [from]; for (let h = from; h < poopAt(63) + 1; ) { h += rows; for (const b of band) if (levels[levels.length - 1] < b - 0.02 && h > b - 0.14) h = b; levels.push(h); }
  if (inner) levels = levels.filter((h) => h < poopAt(62) - 0.2).concat(poopAt(62) - 0.1);
  for (let j = 0; j + 1 < levels.length; j++) {
    const h0 = levels[j], h1 = levels[j + 1], windows = h0 > sill - 0.05 && h1 < head + 0.05, cuts: [number, number][] = [];
    if (windows) { let x = -wide(h0); for (const p of PANES) { cuts.push([x, p - PANE.half]); x = p + PANE.half; } cuts.push([x, wide(h0)]); } else cuts.push([-wide(h0), wide(h0)]);
    m.age = 0.5 + 0.4 * rand2(j, 1, 624); m.sheet = inner ? INDOORS : OLD + (h0 > head - 0.1 && h0 < head + 1.2 ? PAINTED : 0);
    const v = grain(rand2(j, 2, 624)), dice = rand2(j, 3, 624) * 9;
    for (const [a, b] of cuts) {
      if (b - a < 0.05) continue;
      const N = windows ? 1 : fine ? 6 : 3, e = inner ? -1 : 1; let last: number[] = [];
      for (let k = 0; k <= N; k++) {
        const x = a + (b - a) * k / N, up = min(h1, top(x)), n: Spot = [0.12 * x * 0.35 * e, -0.22 * e, e], row = [h0, max(h0, up)].map((h, q) => y.put(WOOD, ...at(max(-wide(h), min(wide(h), x)), h, inner ? -0.08 : LAP * (1 - q) * 0.8), n, x + dice, v + 0.208 * q, WHOLE, inner ? 1 : y.open(x, h, sternAt(h), n), inner ? 0.2 : 0.25 + 0.75 * smooth(2.6, 0.8, h)));
        if (k) { m.face(last[0], last[1], row[0]); m.face(row[0], last[1], row[1]); }
        last = row;
      }
    }
    if (j % 4 === 3) yield;
  }
  yield;
  const e = inner ? -1 : 1, off = inner ? -0.10 : 0.06;
  m.sheet = inner ? INDOORS : OLD; m.age = 0.62;
  for (const [n, p] of PANES.entries()) {
    // Frames, bars, and what is left of the glass.
    const x0 = p - PANE.half, x1 = p + PANE.half;
    if (detail) { for (const x of [x0, x1]) y.board(at(x, sill, off), at(x, head, off), [0, 0, e], 0.11, 0.09, rand2(n, 1, 625)); for (const h of [sill, head]) y.board(at(x0 - 0.05, h, off), at(x1 + 0.05, h, off), [0, 0, e], 0.12, 0.12, rand2(n, 2, 625)); }
    if (!fine) continue;
    if (inner) { for (const t of [1 / 3, 2 / 3]) y.board(at(x0 + (x1 - x0) * t, sill, 0), at(x0 + (x1 - x0) * t, head, 0), [0, 0, 1], 0.035, 0.05, 0.2); for (const t of [1 / 3, 2 / 3]) if (rand2(n, 7 + t * 3, 625) < 0.8) y.board(at(x0, sill + (head - sill) * t, 0), at(x1, sill + (head - sill) * t, 0), [0, 0, 1], 0.035, 0.05, 0.4); }
    for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
      const gone = rand2(n * 9 + i * 3 + j, 3 + Math.floor(form.seed * 50), 626) < (n === 2 ? 0.8 : 0.45);
      if (gone) continue;
      const w = (x1 - x0) / 6 - 0.012, h = (head - sill) / 6 - 0.012, c = at(x0 + (x1 - x0) * (i + 0.5) / 3, sill + (head - sill) * (j + 0.5) / 3, 0.02 * e), ids: number[] = [];
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const k = y.put(GLASS, ...c, [0.04 * p * e, -0.2 * e, e], 0, 0, 9, 1, 0); m.on.set([a * w, b * h, n * 3 + i, 9], k * 4); ids.push(k); }
      m.face(ids[0], ids[1], ids[2]); m.face(ids[0], ids[2], ids[3]);
    }
    yield;
  }
  if (inner) return;
  m.age = 0.6;
  for (const h of [sill - 0.16, head + 0.18, poopAt(63) - 0.05]) { const w = wide(h) + 0.1, path = Array.from({ length: fine ? 7 : 3 }, (_, k, q = fine ? 6 : 2): Spot => at(-w + 2 * w * k / q, h, 0.12)); y.beam(WOOD, path, () => [0, 0, 1], 0.20, 0.16, [false, true, true]); }
  for (const side of [1, -1]) {
    const w = half(sternAt(7), 7.5), path = Array.from({ length: fine ? 8 : 4 }, (_, k, n = fine ? 7 : 3): Spot => { const t = k / n; return [side * (w - 0.15 + 0.35 * sin(t * PI)), 4.3 + 7.2 * t, sternAt(4.3 + 5 * t) + 0.05 + 1.15 * t * t - (t > 0.9 ? 0.25 : 0)]; });
    y.beam(WOOD, path, () => [0, 0.2, 1], (k) => 0.34 * (1 - 0.55 * k / path.length), (k) => 0.42 * (1 - 0.6 * k / path.length));
  }
  yield;
}

/** What once looked ahead under the bow: long worn to a shape one can only guess, something with folded wings, or arms. */
export function* figure(y: ShipSlip): Generator<void> {
  const { m, detail } = y, N = detail === 2 ? 20 : 8, R = detail === 2 ? 14 : 7;
  m.sheet = OLD; m.age = 0.95;
  // Hips, waist, shoulders, throat, head: how far along, how wide, how deep.
  const form = [[0, 0.14, 0.33], [0.10, 0.27, 0.40], [0.20, 0.37, 0.40], [0.30, 0.37, 0.35], [0.42, 0.29, 0.29], [0.56, 0.40, 0.37], [0.66, 0.43, 0.36], [0.74, 0.27, 0.25], [0.79, 0.17, 0.20], [0.86, 0.24, 0.29], [0.93, 0.23, 0.28], [1, 0.05, 0.08]] as const;
  const at = (t: number, c: 1 | 2): number => { let k = 0; while (k < form.length - 2 && form[k + 1][0] < t) k++; const q = (t - form[k][0]) / (form[k + 1][0] - form[k][0]), e = q * q * (3 - 2 * q); return form[k][c] + (form[k + 1][c] - form[k][c]) * e; };
  const foot: Spot = [0, 4.1, stemAt(4.1) - 0.22], ids: number[][] = [];
  for (let k = 0; k <= N; k++) {
    // It leans out over what was water, and holds its head up.
    const t = k / N, h = foot[1] + 4.4 * t, s = foot[2] - 1.85 * sin(t * 1.85) + 0.30 * smooth(0.72, 1, t), row: number[] = [], wide = at(t, 1) * 1.15, deep = at(t, 2) * 1.15;
    for (let j = 0; j <= R; j++) {
      const a = j / R * 2 * PI, c = cos(a), d = sin(a), fold = 0.10 * smooth(0.12, 0.3, t) * smooth(0.72, 0.5, t) * max(0, cos((abs(c) - 0.75) * 7)) * max(0, d + 0.4), wear = 0.05 * noise(t * 5, a * 1.3, 627) * sin(PI * t);
      const r = 1 + fold * 2.2 + wear * 2; row.push(y.put(WOOD, c * wide * r, h + 0.10 * d, s + d * deep * r, [c / wide, 0.25 * cos(t * 9), d / deep], t * 3.9, j / R * 1.8, WHOLE, 0.7 + 0.3 * smooth(-1, 0.4, -d), 0.20 + 0.12 * d));
    }
    if (k) for (let j = 0; j < R; j++) { m.face(ids[k - 1][j], ids[k - 1][j + 1], row[j]); m.face(row[j], ids[k - 1][j + 1], row[j + 1]); }
    ids.push(row);
  }
  yield;
}

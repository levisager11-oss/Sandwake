// The end of the nave: a bulkhead with a storm bird that somebody once painted on it, a hatch, and the small dark cabin behind it.
import { CABIN, DECK, HATCH, ROOM, section, skinAt, WALL } from "../../world/giant-form";
import { rand2 } from "../../world/noise";
import type { Berth, Spot } from "./giant-berth";
import { IRON } from "./goods";
import { BRONZE, line } from "./giant-rooms";
import { HARD, PLATE, WITHIN, WOOD } from "./mould";

const UP: Spot = [0, 1, 0], { cos, sin, PI, max, min } = Math;
/** Height of the hull over the deck's plane at x, at the bulkhead. */
function crown(x: number): number { let lo = 0, hi = PI / 2; for (let k = 0; k < 14; k++) { const a = (lo + hi) / 2; if (skinAt(WALL, a, 0.1)[0] < Math.abs(x)) lo = a; else hi = a; } return skinAt(WALL, (lo + hi) / 2, 0.1)[1]; }

export function* bulkhead(y: Berth): Generator<void> {
  const { m, detail } = y, wide = detail === 2 ? 0.62 : 1.24, top = DECK + HATCH.high, many = Math.round(12.4 / wide);
  for (const e of detail === 2 ? [1, -1] : [1]) {
    // Standing plates; the hatch is cut out between two of them.
    const { wide: half, mid } = section(WALL), edge = half - 0.12, cuts = [HATCH.x - HATCH.half, HATCH.x + HATCH.half], xs = [...Array(many + 1).keys()].map((k) => (k - many / 2) * wide).filter((x) => Math.abs(x) < edge - 0.2 && cuts.every((c) => Math.abs(c - x) > 0.2)).concat(cuts, -edge, edge).sort((a, b) => a - b);
    for (let k = 0; k + 1 < xs.length; k++) {
      const a = xs[k], b = xs[k + 1], tops = [crown(a), crown(b)], from = a >= cuts[0] - 0.01 && b <= cuts[1] + 0.01 ? top : DECK;
      m.sheet = WITHIN + 3; m.age = 0.25 + 0.35 * rand2(k, 1, 541);
      if (Math.max(...tops) <= from + 0.1) continue;
      const rows = detail === 2 ? 6 : 2; let last: number[] = [];
      for (let q = 0; q <= rows; q++) {
        // (Low down it follows the round of the hull.)
        const row = [a, b].map((x, n) => { const low = max(from, 2 * mid - tops[n]), h = low + max(0, tops[n] - low) * q / rows; return y.put(PLATE, x, h, WALL + e * 0.08, [0, 0, e], x * 2 + 0.4, h / 2.2); });
        if (q) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); }
        last = row;
      }
      if (k % 7 === 6) yield;
    }
    yield;
  }
  if (detail < 2) return;
  // The frame of the hatch, round at its corners, with bolts; its door stands open against the wall.
  const rim = (r: number, s: number): Spot[] => { const path: Spot[] = [], w = HATCH.half + r, h = HATCH.high + r, q = 0.32; path.push([HATCH.x - w, DECK, s]); for (let k = 0; k <= 4; k++) { const a = PI - k / 4 * PI / 2; path.push([HATCH.x - w + q + cos(a) * q, DECK + h - q + sin(a) * q, s]); } for (let k = 0; k <= 4; k++) { const a = PI / 2 - k / 4 * PI / 2; path.push([HATCH.x + w - q + cos(a) * q, DECK + h - q + sin(a) * q, s]); } path.push([HATCH.x + w, DECK, s]); return path; };
  m.sheet = WITHIN; m.age = 0.13;
  const path = rim(0.05, WALL), mid: Spot = [HATCH.x, DECK + 1.1, WALL];
  uv(y, BRONZE, () => y.beam(HARD, path, (k) => { const p = path[k], x = p[0] - mid[0], h = max(0, p[1] - DECK - 1.9) * 1.4, l = Math.hypot(x, h) || 1; return [x / l, h / l, 0]; }, 0.36, 0.13));
  for (let k = 1; k < path.length - 1; k++) for (const t of k < 2 || k > path.length - 3 ? [0.2, 0.5, 0.8] : [0.5]) { const a = path[k], b = path[k + 1] ?? a; knob(y, [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, WALL + 0.19], 0.028); }
  yield;
  const dx = HATCH.x + HATCH.half + 0.12, door = (u: number, h: number, t: number): Spot => [dx + 0.10 + t, DECK + 0.06 + h, WALL + 0.2 + u];
  m.age = 0.4; m.sheet = WITHIN + 1;
  for (const [t, n] of [[0, -1], [0.07, 1]] as const) for (let k = 0; k < 3; k++) y.quad(PLATE, door(k * 0.56, 0, t), door((k + 1) * 0.56, 0, t), door((k + 1) * 0.56, HATCH.high - 0.08, t), door(k * 0.56, HATCH.high - 0.08, t), [n, 0, 0], 0.56, 1, k * 0.56 + 0.4, 0.05);
  m.sheet = WITHIN; m.age = 0.13;
  uv(y, BRONZE, () => {
    for (const x of [door(1.68, 0, 0.035)]) y.beam(HARD, [x, [x[0], x[1] + HATCH.high - 0.08, x[2]]], () => [0, 0, 1], 0.10, 0.03);
    // The wheel that shut it.
    const hub = door(0.84, 1.15, 0.16), ring: Spot[] = Array.from({ length: 17 }, (_, k) => [hub[0], hub[1] + 0.21 * sin(k / 16 * 2 * PI), hub[2] + 0.21 * cos(k / 16 * 2 * PI)]);
    y.beam(HARD, ring, (k) => [0, sin(k / 16 * 2 * PI), cos(k / 16 * 2 * PI)], 0.035, 0.035);
    for (let k = 0; k < 3; k++) { const a = k / 3 * PI + 0.3; y.beam(HARD, [[hub[0], hub[1] + 0.2 * sin(a), hub[2] + 0.2 * cos(a)], [hub[0], hub[1] - 0.2 * sin(a), hub[2] - 0.2 * cos(a)]], () => [1, 0, 0], 0.03, 0.02); }
    y.beam(HARD, [[hub[0] - 0.12, hub[1], hub[2]], [hub[0] + 0.03, hub[1], hub[2]]], () => UP, 0.06, 0.06);
  });
  yield;
  yield* cabin(y);
}
/** Lets everything drawn with HARD in `f` be of one metal: the middle of its square on the painted sheet. */
function uv(y: Berth, at: readonly [number, number], f: () => void): void { const from = y.m.points; f(); for (let k = from; k < y.m.points; k++) { y.m.on[k * 4] = at[0] + 0.02 * sin(y.m.on[k * 4] * 9); y.m.on[k * 4 + 1] = at[1] + 0.02 * cos(y.m.on[k * 4 + 1] * 9); } }
function black(y: Berth, a: Spot, b: Spot, c: Spot, d: Spot, n: Spot): void { const { m } = y, from = m.points; y.quad(WOOD, a, b, c, d, n, 1, 1); for (let k = from; k < m.points; k++) m.how[k * 4 + 1] = 0; }
/** The head of a bolt. */
function knob(y: Berth, [x, h, s]: Spot, r: number): void { const { m } = y, mid = y.put(HARD, x, h, s + r * 0.6, [0, 0, 1], ...BRONZE, 9, 1, 0.6), ids = Array.from({ length: 6 }, (_, k) => { const a = k / 6 * 2 * PI; return y.put(HARD, x + cos(a) * r, h + sin(a) * r, s, [cos(a) * 0.8, sin(a) * 0.8, 0.6], ...BRONZE, 9, 1, 0.6); }); for (let k = 0; k < 6; k++) m.face(mid, ids[k], ids[(k + 1) % 6]); }

/** Boards round about, a shelf, a chart table, three dials that stand still. */
function* cabin(y: Berth): Generator<void> {
  const { m } = y, x0 = ROOM.x - ROOM.half, x1 = ROOM.x + ROOM.half, high = 2.75, s0 = CABIN, s1 = WALL - 0.08;
  m.sheet = WITHIN;
  const panel = (at: (u: number, h: number) => Spot, long: number, n: Spot, k0: number): void => { const many = Math.round(long / 0.42); for (let k = 0; k < many; k++) { m.age = 0.55 + 0.4 * rand2(k, k0, 542); const a = k / many * long + 0.006, b = (k + 1) / many * long - 0.006; for (let q = 0; q < 3; q++) y.quad(WOOD, at(a, q / 3 * high), at(b, q / 3 * high), at(b, (q + 1) / 3 * high), at(a, (q + 1) / 3 * high), n, 0.01, high / 3, q / 3 * high + k * 1.7, 0); } };
  // (The grain stands upright: along and across are changed round.)
  // Behind them it is dark, whatever is torn out there.
  for (const [a, b, n] of [[[x0 - 0.05, s0 - 0.05], [x0 - 0.05, s1], [1, 0, 0]], [[x1 + 0.05, s0 - 0.05], [x1 + 0.05, s1], [-1, 0, 0]], [[x0 - 0.05, s0 - 0.05], [x1 + 0.05, s0 - 0.05], [0, 0, 1]]] as const) black(y, [a[0], DECK - 0.1, a[1]], [b[0], DECK - 0.1, b[1]], [b[0], DECK + high + 0.05, b[1]], [a[0], DECK + high + 0.05, a[1]], n);
  black(y, [x0 - 0.05, DECK + high + 0.05, s0 - 0.05], [x1 + 0.05, DECK + high + 0.05, s0 - 0.05], [x1 + 0.05, DECK + high + 0.05, s1], [x0 - 0.05, DECK + high + 0.05, s1], [0, -1, 0]);
  const from = m.points;
  panel((u, h) => [x0, DECK + h, s0 + u], s1 - s0, [1, 0, 0], 1); panel((u, h) => [x1, DECK + h, s0 + u], s1 - s0, [-1, 0, 0], 2); panel((u, h) => [x0 + u, DECK + h, s0], x1 - x0, [0, 0, 1], 3);
  for (let k = from; k < m.points; k += 4) { const u = m.on[k * 4], white = (k - from) / 4 % 3 ? 225 : 0; for (let q = 0; q < 4; q++) { m.how[(k + q) * 4 + 2] = white; m.on[(k + q) * 4] = u + (q > 1 ? high / 3 : 0); m.on[(k + q) * 4 + 1] = (q === 1 || q === 2 ? 0.4 : 0) + k * 0.13; } }
  yield;
  const over = m.points;
  for (let k = 0; k < 15; k++) { const a = x0 + (x1 - x0) * k / 15, b = a + (x1 - x0) / 15 - 0.012; m.age = 0.55 + 0.3 * rand2(k, 5, 542); for (let q = 0; q < 3; q++) y.quad(WOOD, [a, DECK + high, s0 + (s1 - s0) * q / 3], [b, DECK + high, s0 + (s1 - s0) * q / 3], [b, DECK + high, s0 + (s1 - s0) * (q + 1) / 3], [a, DECK + high, s0 + (s1 - s0) * (q + 1) / 3], [0, -1, 0], 0.4, (s1 - s0) / 3, k * 0.7, q * 0.9); }
  for (let k = over; k < m.points; k++) m.how[k * 4 + 2] = 225;
  for (let k = 0; k < 4; k++) { const s = s0 + 0.5 + k * (s1 - s0 - 1) / 3; y.stick(WOOD, [x0, DECK + high - 0.09, s], [x1, DECK + high - 0.09, s], UP, 0.14, 0.18); }
  yield;
  // Shelves on the left with a bar that kept things from falling, all but empty.
  for (const h of [0.95, 1.5, 2.05]) { y.stick(WOOD, [x0 + 0.17, DECK + h, s0 + 0.3], [x0 + 0.17, DECK + h, s0 + 4.6], UP, 0.34, 0.03); uv(y, BRONZE, () => y.beam(HARD, [[x0 + 0.33, DECK + h + 0.11, s0 + 0.3], [x0 + 0.33, DECK + h + 0.11, s0 + 4.6]], () => UP, 0.016, 0.016)); }
  for (const s of [s0 + 0.3, s0 + 2.45, s0 + 4.6]) y.stick(WOOD, [x0 + 0.17, DECK, s], [x0 + 0.17, DECK + 2.25, s], [1, 0, 0], 0.04, 0.34);
  // The table under the dials.
  y.stick(WOOD, [x1 - 0.42, DECK + 0.92, s0 + 1.2], [x1 - 0.42, DECK + 0.92, s0 + 3.6], UP, 0.8, 0.05);
  for (const s of [s0 + 1.35, s0 + 3.45]) y.stick(WOOD, [x1 - 0.72, DECK, s], [x1 - 0.72, DECK + 0.9, s], [1, 0, 0], 0.07, 0.07);
  yield;
  for (let k = 0; k < 3; k++) dial(y, [ROOM.x + (k - 1) * 0.62, DECK + 1.75 + (k === 1 ? 0.10 : 0), s0 + 0.02], k === 1 ? 0.27 : 0.19, 0.7 + k * 1.9);
  m.age = 0.13;
  uv(y, BRONZE, () => { for (let k = 0; k < 3; k++) { const x = ROOM.x + (k - 1) * 0.62; y.beam(HARD, [[x, DECK + (k === 1 ? 1.60 : 1.58), s0 + 0.06], [x, DECK + 0.4, s0 + 0.06], [x + 0.1, DECK, s0 + 0.06]], () => [0, 0, 1], 0.03, 0.03); } });
  // A lamp that has long burnt out hangs from the middle beam.
  const lx = ROOM.x + 0.8, ls = s0 + 0.5 + (s1 - s0 - 1) / 3;
  line(y, [[lx, DECK + high - 0.15, ls], [lx + 0.01, DECK + high - 0.42, ls]], 0.015);
  uv(y, BRONZE, () => { for (const [h, r] of [[-0.42, 0.10], [-0.66, 0.11]]) { const ring: Spot[] = Array.from({ length: 11 }, (_, k) => [lx + cos(k / 10 * 2 * PI) * r, DECK + high + h, ls + sin(k / 10 * 2 * PI) * r]); y.beam(HARD, ring, (k) => [cos(k / 10 * 2 * PI), 0, sin(k / 10 * 2 * PI)], 0.03, 0.03); } for (let k = 0; k < 4; k++) { const a = k / 4 * 2 * PI; y.beam(HARD, [[lx + cos(a) * 0.10, DECK + high - 0.42, ls + sin(a) * 0.10], [lx + cos(a) * 0.11, DECK + high - 0.66, ls + sin(a) * 0.11]], () => [cos(a), 0, sin(a)], 0.012, 0.012); } });
}
function dial(y: Berth, [x, h, s]: Spot, r: number, points: number): void {
  const { m } = y, N = 20, on = (a: number, q: number, d: number): Spot => [x + cos(a) * q, h + sin(a) * q, s + d];
  m.age = 0.12;
  uv(y, BRONZE, () => { for (const [r0, d0, r1, d1, f] of [[r + 0.035, 0, r + 0.03, 0.07, 0], [r + 0.03, 0.07, r - 0.01, 0.075, 1]]) { const ids: number[] = []; for (let k = 0; k <= N; k++) { const a = k / N * 2 * PI, n: Spot = f ? [0, 0, 1] : [cos(a), sin(a), 0.1]; ids.push(y.put(HARD, ...on(a, r0, d0), n, 0, 0, 9, 1, 0.5), y.put(HARD, ...on(a, r1, d1), n, 0, 0, 9, 1, 0.5)); } for (let k = 0; k < N; k++) { m.face(ids[k * 2], ids[k * 2 + 1], ids[k * 2 + 2]); m.face(ids[k * 2 + 2], ids[k * 2 + 1], ids[k * 2 + 3]); } } });
  // (A face of enamel: the last square of the painted sheet; behind glass that has gone blind it is hardly seen.)
  const ids = Array.from({ length: N }, (_, k) => { const a = k / N * 2 * PI; return y.put(HARD, ...on(a, r, 0.045), [0, 0, 1], 0.875 + 0.09 * cos(a), 0.875 + 0.09 * sin(a)); }); for (let k = 1; k < N - 1; k++) m.face(ids[0], ids[k], ids[k + 1]);
  uv(y, IRON, () => { const a: Spot = on(points + PI, r * 0.25, 0.055), b: Spot = on(points, r * 0.82, 0.055); y.beam(HARD, [a, b], () => [0, 0, 1], 0.014, 0.006); for (let k = 0; k < 12; k++) { const t = k / 12 * 2 * PI; y.beam(HARD, [on(t, r * 0.84, 0.05), on(t, r * 0.95, 0.05)], () => [0, 0, 1], 0.012, 0.003, [false, false, true]); } });
}

/** The storm bird: seen from the front with its wings raised, each feather one stroke of a broad brush. */
export function* bird(y: Berth): Generator<void> {
  const { m } = y, cx = 1.55, cy = DECK + 2.35, z = WALL + 0.10; let layer = 0;
  // A stroke from one place to another, as wide as `wide` says along it.
  const stroke = (paint: number, a: readonly [number, number], b: readonly [number, number], bow: number, wide: (t: number) => number, N = 6): void => {
    const dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy), nx = -dy / l, ny = dx / l, s = z + layer * 0.0035, ids: number[] = [];
    m.sheet = WITHIN + paint;
    for (let k = 0; k <= N; k++) { const t = k / N, o = bow * 4 * t * (1 - t), w = wide(t) / 2, mx = a[0] + dx * t + nx * o, my = a[1] + dy * t + ny * o; for (const e of [-1, 1]) ids.push(y.put(PLATE, cx + mx + nx * w * e, cy + my + ny * w * e, s, [0, 0, 1], (cx + mx + nx * w * e) * 2 + 0.9, (cy + my) / 2.2, 0.16)); }
    for (let k = 0; k < N; k++) { m.face(ids[k * 2], ids[k * 2 + 1], ids[k * 2 + 2]); m.face(ids[k * 2 + 2], ids[k * 2 + 1], ids[k * 2 + 3]); }
  };
  const blade = (w: number) => (t: number): number => w * (0.35 + 0.65 * sin(PI * min(1, t * 0.72 + 0.22))) * (t > 0.93 ? 0.5 : 1);
  m.age = 0.12;
  // Behind it the sun in the dust.
  for (let k = 0; k < 26; k++) { const a = k / 26 * 2 * PI + 0.05; stroke(1, [cos(a) * 1.18, 0.35 + sin(a) * 1.18], [cos(a) * (1.42 + 0.10 * (k % 2)), 0.35 + sin(a) * (1.42 + 0.10 * (k % 2))], 0, () => 0.15, 1); }
  yield; layer = 2;
  for (const e of [-1, 1]) {
    // The arm of the wing, and from it the long feathers, fanned out from straight up to level.
    const arm = (t: number): [number, number] => [e * (0.22 + 1.55 * t), 0.42 + 1.05 * t - 0.35 * t * t];
    for (let k = 0; k < 10; k++) { const t = 1 - k * 0.052, a = PI / 2 - 0.10 - k * 0.135, from = arm(t), long = 1.55 - 0.045 * k; stroke(k % 2 ? 2 : 0, from, [from[0] + e * cos(a) * long, from[1] + sin(a) * long - 0.25], -e * 0.10, blade(0.235)); layer = k % 2 ? 2 : 3; }
    yield; layer = 4;
    for (let k = 0; k < 8; k++) { const t = 0.60 - k * 0.075, from = arm(t), a = -0.30 - k * 0.16, long = 1.15 - 0.05 * k; stroke(k % 2 ? 1 : 2, from, [from[0] + e * cos(a) * long, from[1] + sin(a) * long], e * 0.08, blade(0.21)); }
    layer = 6;
    for (let k = 0; k < 9; k++) { const from = arm(0.98 - k * 0.11); stroke(k % 2 ? 0 : 1, [from[0], from[1] + 0.09], [from[0] - e * 0.02, from[1] - 0.30], 0, (t) => 0.20 * (1 - 0.5 * t), 3); }
    stroke(0, [e * 0.1, 0.40], [e * 1.72, 1.16], e * 0.09, (t) => 0.17 * (1 - 0.6 * t), 8);
    yield;
  }
  // Tail, body, and the head turned to one side.
  layer = 5; for (let k = -3; k <= 3; k++) stroke(k % 2 ? 1 : 2, [k * 0.05, -0.35], [k * 0.23, -1.32 + 0.05 * Math.abs(k)], 0, blade(0.23));
  layer = 8; stroke(2, [0, 0.95], [0, -0.62], 0, (t) => 0.62 * sin(PI * (0.12 + 0.80 * t)) + 0.05, 10);
  layer = 9; for (let r = 0; r < 5; r++) for (let k = 0; k <= r % 2 + 1; k++) { const x = (k - (r % 2 + 1) / 2) * 0.19, h = 0.42 - r * 0.20; stroke(r % 2 ? 0 : 1, [x, h + 0.06], [x, h - 0.10], 0, (t) => 0.11 * (1 - 0.7 * t), 2); }
  yield;
  layer = 9; for (let k = 0; k < 5; k++) stroke(k % 2 ? 1 : 0, [0.05 + k * 0.03, 1.46 - k * 0.09], [0.52 + k * 0.05, 1.80 - k * 0.20], 0.07, (t) => 0.13 * (1 - 0.8 * t), 4);
  layer = 10; stroke(2, [0.02, 0.72], [-0.04, 1.36], 0.04, (t) => 0.36 - 0.02 * t, 6);
  stroke(2, [0.20, 1.34], [-0.40, 1.42], -0.05, (t) => 0.44 * sin(PI * (0.22 + 0.55 * t)), 8);
  layer = 11; stroke(1, [-0.30, 1.45], [-0.86, 1.08], -0.13, (t) => 0.25 * (1 - t * 0.9), 8);
  layer = 12; stroke(0, [-0.26, 1.47], [-0.06, 1.50], 0.01, (t) => 0.13 * sin(PI * (0.1 + 0.8 * t)), 6); layer = 13; stroke(2, [-0.19, 1.485], [-0.14, 1.49], 0, () => 0.05, 1);
  yield;
}

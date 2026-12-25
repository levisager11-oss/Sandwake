// The three skins that make rock out of a smooth form, all as heights in metres, so that light, shade
// and the shadows of ledges can be worked out from them:
//
// WALL, a hundred and fifty metres of cliff: beds of hard and soft stone, ledges that stand out, joints that
// split them into blocks, blocks that are missing, honeycombs, scars, and curtains of dark varnish.
// CROWN, sixty metres of a round top: a skin of stone cracked into cushions, with bowls full of sand.
// FACE, twenty-six metres from close by: thin layers, small hollows with sharp rims, flakes.
//
// Each holds the two slopes of its relief, its height, and how pale it is (dark where it lies deep).
import { rand2 } from "../../world/noise";

/** Points along a side, all of one size; and the width of one repeat (m). */
const N = 512;
export const WALL_M = 150, CROWN_M = 60, FACE_M = 26;
/** Heights are kept between these (m), and a slope of 1 is this much of a channel. */
export interface Range { low: number; high: number; steep: number }
export const RANGES: Record<"wall" | "crown" | "face", Range> = { wall: { low: -6, high: 4, steep: 0.28 }, crown: { low: -1.2, high: 0.8, steep: 0.42 }, face: { low: -0.6, high: 0.3, steep: 0.42 } };

const TAU = Math.PI * 2, wrap = (v: number): number => v & (N - 1);
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Smooth noise that repeats after nx by ny cells, for all points at once. About -1 to 1. */
function field(nx: number, ny: number, seed: number): Float32Array {
  const out = new Float32Array(N * N), W = nx + 1, gx = new Float32Array(W * (ny + 1)), gy = new Float32Array(W * (ny + 1));
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const a = rand2((j % ny) * nx + i % nx, 3, seed) * TAU; gx[j * W + i] = Math.cos(a) * 1.5; gy[j * W + i] = Math.sin(a) * 1.5; }
  // What holds for a whole column is worked out once.
  const at = new Int32Array(N), us = new Float32Array(N), sus = new Float32Array(N);
  for (let x = 0; x < N; x++) { const f = (x + 0.5) / N * nx, i = Math.floor(f), u = f - i; at[x] = i; us[x] = u; sus[x] = u * u * (3 - 2 * u); }
  for (let y = 0, k = 0; y < N; y++) {
    const fy = (y + 0.5) / N * ny, j = Math.floor(fy), v = fy - j, v1 = v - 1, a = j * W, b = a + W, sv = v * v * (3 - 2 * v);
    for (let x = 0; x < N; x++, k++) {
      const p = a + at[x], q = b + at[x], u = us[x], u1 = u - 1, su = sus[x];
      const l = gx[p] * u + gy[p] * v, top = l + (gx[p + 1] * u1 + gy[p + 1] * v - l) * su, m = gx[q] * u + gy[q] * v1, low = m + (gx[q + 1] * u1 + gy[q + 1] * v1 - m) * su;
      out[k] = top + (low - top) * sv;
    }
  }
  return out;
}

/** Points strewn on a net of nx by ny cells: the two nearest to a place, in cells, and which the nearest is. */
interface Strewn { near: number; next: number; id: number }
function strewn(nx: number, ny: number, seed: number): (x: number, y: number, out: Strewn) => void {
  // (With a rim of two cells all round, so that nobody has to ask whether a neighbour lies past the edge.)
  const W = nx + 4, px = new Float32Array(W * (ny + 4)), py = new Float32Array(W * (ny + 4)), ids = new Int32Array(W * (ny + 4));
  for (let j = 0; j < ny + 4; j++) for (let i = 0; i < W; i++) { const id = ((j - 2 + ny) % ny) * nx + (i - 2 + nx) % nx, o = j * W + i; ids[o] = id; px[o] = i - 2 + 0.12 + 0.76 * rand2(id, 1, seed); py[o] = j - 2 + 0.12 + 0.76 * rand2(id, 2, seed); }
  return (x, y, out) => {
    x -= Math.floor(x / nx) * nx; y -= Math.floor(y / ny) * ny;
    const o = (Math.floor(y) + 1) * W + Math.floor(x) + 1; let a = 9, b = 9, id = 0;
    for (let q = o; q < o + 3 * W; q += W) for (let p = q; p < q + 3; p++) { const dx = px[p] - x, dy = py[p] - y, d = dx * dx + dy * dy; if (d < a) { b = a; a = d; id = p; } else if (d < b) b = d; }
    out.near = Math.sqrt(a); out.next = Math.sqrt(b); out.id = ids[id];
  };
}

/** The mean over a square of 2 r + 1 points, all round the edges. */
function* blurred(from: Float32Array, r: number, out: Float32Array, line: Float32Array): Generator<void> {
  const w = 1 / (2 * r + 1);
  for (let y = 0; y < N; y++) {
    const o = y * N; let sum = 0;
    for (let x = -r; x <= r; x++) sum += from[o + wrap(x)];
    for (let x = 0; x < N; x++) { out[o + x] = sum * w; sum += from[o + wrap(x + r + 1)] - from[o + wrap(x - r)]; }
  }
  yield;
  // Whole rows at a time: that is many times quicker than going down the columns.
  const kept = Float32Array.from(out);
  line.fill(0);
  for (let y = -r; y <= r; y++) { const o = wrap(y) * N; for (let x = 0; x < N; x++) line[x] += kept[o + x]; }
  for (let y = 0; y < N; y++) {
    const o = y * N, a = wrap(y + r + 1) * N, b = wrap(y - r) * N;
    for (let x = 0; x < N; x++) { out[o + x] = line[x] * w; line[x] += kept[a + x] - kept[b + x]; }
  }
}

/** Writes a layer. `deep`: how dark a place gets that lies a metre deeper than what is round it, for three sizes of surroundings. */
function* write(data: Uint8Array, layer: number, high: Float32Array, tone: Float32Array, metres: number, range: Range, round: readonly (readonly [number, number])[]): Generator<void> {
  const at = layer * N * N * 4, step = N / metres / 2, shade = new Float32Array(N * N), mean = new Float32Array(N * N), line = new Float32Array(N);
  for (const [r, much] of round) {
    yield* blurred(high, r, mean, line);
    for (let k = 0; k < N * N; k++) { const d = mean[k] - high[k]; shade[k] += d > 0 ? d * much : d * much * 0.22; }
    yield;
  }
  for (let j = 0; j < N; j++) {
    const L = j * N, U = wrap(j + 1) * N, D = wrap(j - 1) * N;
    for (let i = 0; i < N; i++) {
      const o = at + (L + i) * 4, dx = (high[L + wrap(i + 1)] - high[L + wrap(i - 1)]) * step, dy = (high[U + i] - high[D + i]) * step;
      data[o] = clamp(127.5 + dx * range.steep * 255, 0, 255); data[o + 1] = clamp(127.5 + dy * range.steep * 255, 0, 255);
      data[o + 2] = clamp((high[L + i] - range.low) / (range.high - range.low), 0, 1) * 255;
      data[o + 3] = clamp(tone[L + i] - Math.min(0.42, shade[L + i]), 0, 1) * 255;
    }
    if (j % 32 === 31) yield;
  }
}

// --- A cliff ------------------------------------------------------------------------------------
const MASSIVE = 0, LEDGE = 1, SOFT = 2, COMB = 3;
interface Course { from: number; to: number; out: number; kind: number; tone: number; sway: number; joints: Float32Array; blocks: Float32Array }

export function* paintWall(data: Uint8Array, layer: number): Generator<void> {
  const M = WALL_M / N, S = 9100, high = new Float32Array(N * N), tone = new Float32Array(N * N);
  let at = 0; const next = (): number => rand2(at++, 7, S);
  // The courses from below upwards: great smooth walls, and between them packs of ledges and soft seams.
  const list: Course[] = [], put = (thick: number, out: number, kind: number, pale: number, sway: number): void => {
    const from = list.length ? list[list.length - 1].to : 0, joints: number[] = [], space = kind === MASSIVE ? 34 : kind === LEDGE ? 5 + thick * 2.6 : 19;
    for (let x = next() * space; x < WALL_M - space * 0.3; x += space * (0.25 + 1.7 * next() ** 1.6)) joints.push(x);
    const blocks = joints.map(() => { const d = next(); return kind === LEDGE && d < 0.2 ? -(0.9 + 1.2 * next()) : (d - 0.5) * (kind === LEDGE ? 1.1 : kind === MASSIVE ? 1.3 : 0.4); });
    list.push({ from, to: from + thick, out, kind, tone: pale, sway, joints: Float32Array.from(joints), blocks: Float32Array.from(blocks) });
  };
  for (const [wall, pack, comb] of [[30, 3, 0], [17, 1, 8], [36, 2, 0], [13, 4, 0], [22, 1, 11]]) {
    put(wall * (0.85 + 0.3 * next()), 0.2 + 0.5 * next(), MASSIVE, 0.04 * (next() - 0.4), 2.6);
    for (let i = 0; i < pack; i++) { put(0.7 + 1.5 * next(), -0.9 - 0.6 * next(), SOFT, -0.04 + 0.03 * next(), 0.7); if (i < pack - 1 || next() < 0.6) put(1.2 + 3.6 * next() ** 1.5, 0.8 + 1.1 * next(), LEDGE, 0.05 * next(), 0.9); }
    if (comb) put(comb, -0.4 * next(), COMB, 0.02, 1.6);
  }
  const total = list[list.length - 1].to; for (const c of list) { c.from *= WALL_M / total; c.to *= WALL_M / total; }

  const wave = field(23, 19, S + 2); yield;
  const chip = field(61, 67, S + 3); yield;
  const grit = field(149, 163, S + 4); yield;
  const lay = field(7, 9, S + 5); yield;
  const run = field(67, 6, S + 6); yield;
  const patch = field(6, 7, S + 7); yield;
  // A line of each of these belongs to one course: how its upper edge bends, and where it stands out or melts into the wall.
  const bend = field(4, 64, S + 1); yield;
  const melt = field(6, 64, S + 17), line = (n: number): number => (n * 8 + 4) % N * N; yield;
  const comb = strewn(52, 60, S + 8), caves = strewn(15, 19, S + 9), hit: Strewn = { near: 0, next: 0, id: 0 }, fresh = new Float32Array(N * N);
  // Great flat scars under a round arch, where a shell of rock has come down.
  const scars = Array.from({ length: 7 }, () => ({ x: next() * WALL_M, y: next() * WALL_M, w: 5 + 11 * next(), h: 8 + 13 * next(), d: 0.7 + 1.1 * next(), slant: (next() - 0.5) * 0.7 }));
  // The old joints that cut through everything, leaning and wandering.
  const splits = Array.from({ length: 9 }, () => ({ x: next() * WALL_M, y: next() * WALL_M, long: 26 + 70 * next(), lean: (next() - 0.5) * 0.35, wide: 0.35 + 1.1 * next() ** 2, step: (next() - 0.5) * 2 }));

  const ends = new Float32Array(list.length);
  for (let i = 0; i < N; i++) {
    let last = 0;
    for (let n = 0; n < list.length; n++) { const c = list[n]; last = ends[n] = n === list.length - 1 ? c.to : Math.max(last + 0.15, c.to + c.sway * bend[line(n) + i] + 0.35 * c.sway * bend[line(n + 9) + wrap(i * 3)]); }
    for (let j = 0; j < N; j++) {
      const k = j * N + i, x = (i + 0.5) * M, y = (j + 0.5) * M, c0 = chip[k], w0 = wave[k];
      // Nothing here is ruled: every edge is ragged.
      let py = y + 0.30 * w0 + 0.34 * c0; py -= Math.floor(py / WALL_M) * WALL_M;
      let px = x + 1.3 * w0 + 0.5 * c0 + 0.12 * grit[k]; px -= Math.floor(px / WALL_M) * WALL_M;
      let n = 0; while (n < list.length - 1 && py > ends[n]) n++;
      const c = list[n], J = c.joints, over = ends[n] - py, below = py - (n ? ends[n - 1] : 0);
      let q = J.length - 1; for (let a = 0; a < J.length; a++) if (px < J[a]) { q = a - 1; break; }
      const b = q < 0 ? J.length - 1 : q, x0 = J[b] - (q < 0 ? WALL_M : 0), x1 = b + 1 < J.length && q >= 0 ? J[b + 1] : J[(b + 1) % J.length] + (q < 0 ? 0 : WALL_M), side = Math.min(px - x0, x1 - px), block = c.blocks[b];
      const on = c.kind === MASSIVE || c.kind === COMB ? 1 : smooth(-0.30, 0.28, melt[line(n & ~1) + i] + 0.2 * w0), split = c.kind === LEDGE ? on : 0.35 + 0.65 * smooth(-0.2, 0.3, melt[line(n + 3) + i]);
      let h = c.out * on + block * split, t = 0.56 + c.tone + 0.05 * (rand2(b, n, S + 10) - 0.5) * split;
      const worn = c.kind === LEDGE ? 0.55 : 0.9;
      // Edges worn round; what stands far out overhangs, so that light falls away sharply under it.
      h -= on * (0.55 * Math.max(0, 1 - over / (worn * 1.6)) ** 2 + 0.30 * Math.max(0, 1 - below / worn) ** 2);
      if (c.kind !== SOFT) { h -= split * (c.kind === MASSIVE ? 0.8 : 0.5) * Math.max(0, 1 - side / (c.kind === MASSIVE ? 1.3 : 0.7)) ** 2; if (side < 0.2) h -= 0.6 * split; }
      if (c.kind === LEDGE && block < -0.8) { h += (0.35 * c0 + 0.3 * w0) * on; fresh[k] = 0.7 * on; t += 0.09 * on; }
      if (c.kind === MASSIVE || (c.kind !== COMB && on < 0.5)) {
        // Old dunes turned to stone: slanting thin layers in sets, and a wall that swells and sinks.
        const set = Math.floor((py + 3 * lay[k]) / 6.5), lean = (rand2(set, 1, S + 11) - 0.5) * 0.7, thin = Math.sin((py + lean * px * 0.5) * 4.6 + 3 * w0), strong = smooth(-0.15, 0.5, patch[k] + 0.7 * (rand2(set, 2, S + 12) - 0.5));
        h += 1.0 * lay[k] + 0.34 * w0 + 0.05 * thin * strong + 0.34 * run[k]; t += 0.02 * thin * strong + 0.04 * lay[k];
        for (const s of scars) {
          let u = px - s.x, v = py - s.y; u -= Math.round(u / WALL_M) * WALL_M; v -= Math.round(v / WALL_M) * WALL_M;
          if (v > s.h + 2 || v < -s.h - 2 || u > s.w + 14 || u < -s.w - 14) continue;
          u += s.slant * v + 1.2 * w0; v += 1.2 * lay[k];
          const rim = s.w * Math.sqrt(Math.max(0, 1 - Math.max(0, v / s.h) ** 2)) - Math.abs(u);
          if (v > -s.h * 0.9 && v < s.h && rim > 0) { const in_ = Math.min(1, rim / (u * s.slant > 0 ? 0.5 : 2.6), (v + s.h * 0.9) / (s.h * 0.9)); h -= s.d * in_; if (in_ > 0.2) { fresh[k] = Math.max(fresh[k], in_ * 0.85); t += 0.07 * in_; } }
        }
      } else if (c.kind === SOFT) { const thin = Math.sin(py * 13 + 2.5 * w0); h += 0.10 * thin + 0.5 * w0; t += 0.03 * thin; }
      for (const s of splits) {
        let v = py - s.y; v -= Math.round(v / WALL_M) * WALL_M; if (Math.abs(v) > s.long / 2) continue;
        let u = px - s.x - s.lean * v - 1.1 * lay[k]; u -= Math.round(u / WALL_M) * WALL_M;
        const end = Math.min(1, (s.long / 2 - Math.abs(v)) / 12), d = Math.abs(u);
        h -= end * (1.6 * Math.max(0, 1 - d / (0.3 + s.wide)) + 0.5 * Math.max(0, 1 - d / 2.6) ** 2); if (u > 0 && u < 14) h += end * s.step * 0.5 * (1 - u / 14);
      }
      // Honeycombs: whole beds of them, and swarms elsewhere, each hollow with a thin sharp rim.
      const much = c.kind === COMB ? 0.25 + 0.9 * smooth(-0.35, 0.3, patch[k]) : c.kind === MASSIVE ? smooth(0.36, 0.62, patch[k] + 0.35 * lay[k] + 0.2 * w0) : 0;
      if (much > 0) {
        comb((px + 0.5 * c0) / WALL_M * 52, (py + 0.3 * c0) / WALL_M * 60, hit); const big = rand2(hit.id, 5, S + 13); if (big > 0.3) h -= much * (0.2 + 0.85 * big) * smooth(0.03, 0.42, hit.next - hit.near);
        caves((px + w0) / WALL_M * 15, (py + 0.6 * c0) / WALL_M * 19, hit); const size = rand2(hit.id, 6, S + 14); if (size > 0.5) h -= much * 1.6 * size * Math.max(0, 1 - (hit.near / (0.20 + 0.22 * size)) ** 2) ** 0.7;
      }
      high[k] = h + 0.14 * c0 + 0.075 * grit[k]; tone[k] = t + 0.035 * c0 + 0.045 * grit[k] + 0.03 * w0;
    }
    if (i % 8 === 7) yield;
  }
  // Varnish: water runs over an edge and down the wall below it, darkest near the edge. From the top
  // down, twice, because the picture goes on above where it ends below.
  const wet = new Float32Array(N), fine = field(131, 5, S + 15), long = field(41, 7, S + 16); yield;
  for (let turn = 0; turn < 2; turn++) for (let j = N - 1; j >= 0; j--) {
    const o = j * N, up = wrap(j + 3) * N;
    for (let i = 0; i < N; i++) {
      const k = o + i, fall = high[up + i] - high[k], much = smooth(0.0, 0.55, long[k] + 0.45 * fine[k] + 0.35 * patch[k]);
      if (fall > 0.7) wet[i] = Math.max(wet[i], much);
      wet[i] += 0.05 * (wet[wrap(i + 1)] + wet[wrap(i - 1)] - 2 * wet[i]); // (it spreads a little)
      wet[i] = Math.max(0, wet[i] - M / (5 + 34 * smooth(-0.4, 0.6, fine[k] + 0.6 * long[k])));
      if (turn) tone[k] -= 0.30 * smooth(0, 0.7, wet[i]) * (1 - fresh[k]) * (0.75 + 0.5 * grit[k]);
    }
    if (j % 64 === 0) yield;
  }
  yield* write(data, layer, high, tone, WALL_M, RANGES.wall, [[2, 0.13], [7, 0.075], [22, 0.03]]);
}

// --- A round top ----------------------------------------------------------------------------------
export function* paintCrown(data: Uint8Array, layer: number): Generator<void> {
  const S = 9200, high = new Float32Array(N * N), tone = new Float32Array(N * N), a = field(5, 6, S + 1), b = field(17, 19, S + 2), c = field(53, 47, S + 3); yield;
  const d = field(151, 139, S + 4), great = strewn(8, 9, S + 5), small = strewn(31, 34, S + 6), bowls = strewn(8, 7, S + 7), hit: Strewn = { near: 0, next: 0, id: 0 }; yield;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i, x = (i + 0.5) / N + 0.012 * b[k] + 0.004 * c[k], y = (j + 0.5) / N + 0.012 * a[k] - 0.004 * c[k];
      // Cushions between cracks, wide ones here and hair-thin there, each split into smaller ones.
      great((x + 0.02 * b[k]) * 8, (y + 0.02 * b[k]) * 9, hit); const r = hit.next - hit.near, lift = rand2(hit.id, 3, S + 8) - 0.5, open = smooth(-0.55, 0.35, a[k] + 0.6 * b[k]), gap = open * (1 - smooth(0.0, 0.02 + 0.07 * open, r));
      let h = open * 0.30 * Math.min(1, r * 1.5) ** 0.5 + 0.20 * lift - 0.45 * gap, t = 0.58 + 0.07 * lift;
      small((x + 0.01 * c[k]) * 31, (y + 0.02 * b[k]) * 34, hit); const q = hit.next - hit.near, on = smooth(-0.1, 0.45, b[k] - 0.6 * a[k]);
      h += on * (0.06 * Math.min(1, q * 2.4) - 0.07 * (1 - smooth(0.0, 0.11, q)));
      // Bowls in which rain once stood, and now lies sand.
      bowls(x * 8, y * 7, hit); const size = 0.42 * rand2(hit.id, 4, S + 9) - 0.12, hole = size > 0.1 ? 1 - smooth(size * 0.7, size, hit.near + 0.09 * b[k] + 0.03 * c[k]) : 0;
      h -= hole * 0.22; h = Math.max(h, hole > 0.9 ? -0.05 : -0.42);
      high[k] = h + 0.10 * a[k] + 0.05 * b[k] + 0.03 * c[k] + 0.016 * d[k];
      tone[k] = t + 0.09 * hole + 0.05 * a[k] + 0.05 * b[k] + 0.05 * c[k] + 0.05 * d[k] - 0.05 * gap;
    }
    if (j % 16 === 15) yield;
  }
  yield* write(data, layer, high, tone, CROWN_M, RANGES.crown, [[2, 0.55], [7, 0.3], [20, 0.14]]);
}

// --- From close by --------------------------------------------------------------------------------
export function* paintFace(data: Uint8Array, layer: number): Generator<void> {
  const S = 9300, high = new Float32Array(N * N), tone = new Float32Array(N * N), a = field(4, 5, S + 1), b = field(13, 11, S + 2), c = field(41, 43, S + 3); yield;
  const d = field(127, 131, S + 4), e = field(5, 90, S + 5), mask = field(6, 5, S + 6), drip = field(83, 3, S + 7); yield;
  const plates = strewn(7, 10, S + 8), chips = strewn(31, 47, S + 9), pits = strewn(30, 37, S + 10), large = strewn(7, 13, S + 11), hit: Strewn = { near: 0, next: 0, id: 0 }; yield;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const k = j * N + i, u = (i + 0.5) / N, v = (j + 0.5) / N, x = u + 0.010 * b[k] + 0.004 * c[k], y = v + 0.012 * a[k] + 0.005 * b[k];
      // Shells of stone a hand thick; where one has come off the next one shows, with a sharp edge on one side.
      plates((x + 0.035 * b[k] + 0.01 * c[k]) * 7, (y + 0.03 * a[k] + 0.014 * c[k]) * 10, hit); const step = rand2(hit.id, 1, S + 12), edge = hit.next - hit.near;
      let h = 0.15 * (Math.floor(step * 3) / 2 - 0.5) * smooth(0.0, 0.05 + 0.6 * rand2(hit.id, 7, S + 12), edge), t = 0.5 + 0.06 * (step - 0.5) * smooth(0, 0.2, edge);
      chips((x + 0.02 * c[k]) * 31, y * 47, hit); h += 0.05 * (rand2(hit.id, 2, S + 13) - 0.5) * smooth(0.05, 0.4, b[k] + mask[k]);
      // Thin layers that run through all of it, now close, now far apart.
      const on = smooth(-0.35, 0.35, a[k] - mask[k]), line = 0.7 * e[k] + 0.55 * Math.sin((v + 0.02 * a[k] + 0.004 * b[k]) * TAU * 38 + 2.6 * b[k] + 1.2 * c[k]);
      h += 0.030 * line * (0.2 + 0.8 * on); t += 0.028 * line * (0.2 + 0.8 * on);
      // Hollows, small ones in swarms with rims like a comb, and a few as large as a cupboard: steep above, running out below.
      const swarm = smooth(0.12, 0.5, mask[k] + 0.35 * b[k]);
      if (swarm > 0) { pits((x + 0.008 * c[k]) * 30, (y + 0.006 * c[k]) * 37, hit); const s = rand2(hit.id, 3, S + 14); if (s > 0.25) h -= swarm * (0.06 + 0.17 * s) * smooth(0.05, 0.42, hit.next - hit.near); }
      const lx = (x + 0.03 * b[k] + 0.012 * c[k]) * 7, ly = (y + 0.02 * b[k] + 0.01 * c[k]) * 13; large(lx, ly, hit); const s = rand2(hit.id, 4, S + 15);
      if (s > 0.55) h -= 0.34 * Math.max(0, 1 - (hit.near / (0.06 + 0.30 * (s - 0.4))) ** 2) ** 0.6 * smooth(-0.05, 0.22, mask[k] + 0.3 * b[k]);
      high[k] = h + 0.06 * b[k] + 0.035 * c[k] + 0.017 * d[k];
      tone[k] = t + 0.05 * c[k] + 0.06 * d[k] + 0.04 * b[k] + 0.05 * drip[k] * smooth(-0.2, 0.3, -mask[k]);
    }
    if (j % 16 === 15) yield;
  }
  // Cracks that wander down through it.
  const cut = new Float32Array(N * N);
  for (let n = 0; n < 5; n++) {
    let px = rand2(n, 1, S + 20) * N, py = rand2(n, 2, S + 20) * N, dir = Math.PI / 2 + (rand2(n, 3, S + 20) - 0.5) * 0.4; const way = dir, long = 260 + 320 * rand2(n, 4, S + 20);
    for (let s = 0; s < long; s++) {
      dir = way + (dir - way) * 0.93 + (rand2(s, n, S + 21) - 0.5) * 0.5; px += Math.cos(dir) * 0.8; py += Math.sin(dir) * 0.8;
      const wide = (0.35 + 0.8 * rand2(s >> 4, n, S + 22)) * Math.min(1, s / 12, (long - s) / 20);
      for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const f = 1 - Math.hypot(Math.floor(px) + p - px, Math.floor(py) + q - py) / (wide + 0.7); if (f > 0) { const k = wrap(Math.floor(py) + q) * N + wrap(Math.floor(px) + p); cut[k] = Math.max(cut[k], 0.26 * f * wide); } }
    }
  }
  for (let k = 0; k < N * N; k++) high[k] -= cut[k];
  yield* write(data, layer, high, tone, FACE_M, RANGES.face, [[2, 0.9], [6, 0.55], [18, 0.25]]);
}

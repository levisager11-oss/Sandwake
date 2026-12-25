// What a courier's chart shows of the desert, as plain lines: the crests of the great dunes with their slip faces, the
// arms of the giants, the outlines of rock, the front of the storm. All of it lies where it really lies. No picture in here.
import { height, WIND } from "./dunes";
import { atHome, landAt, SALT, SEA, type Land } from "./lands";
import { hash2, noise } from "./noise";
import { CELL, islandIn, reach, type Island, type Rock } from "./rocks";
import { before, type Storm } from "./storm";

/** The chart is worked out in squares of this size (m): those in which the rock islands stand. */
export const SQUARE = CELL;
/** From point to point when the great rows are looked for (m): on a chart nobody sees finer bends. */
const STEP = 80, N = SQUARE / STEP;
/** Lower than this a crest is not drawn (m). */
export const LEAST = 9;

/** A crest, point by point: x, z, how far the sand falls behind it (m), and from there the way down to the foot of its slip face. */
export type Crest = Float32Array;
export const EACH = 5;
export interface Square {
  crests: Crest[];
  /** Lines along the long slopes that rise to them: x and z in turn. */
  slopes: Float32Array[];
  /** The arms of a giant dune whose peak stands here: like crests, but they fall off on both sides. */
  arms: Crest[];
  island: Island | null;
}

const smooth = (a: number, b: number, x: number): number => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };

const L1 = 1040, SPLIT = 5200;
// The net of a square, one point wider on each side so that lines go on into the next one: the rows as they wind about, how
// their crests bow, how far, and how steep they are. Out of these: the rows counted downwind, how high they stand, the
// share of a row that its slip face takes.
const W = N + 3, winds = new Float64Array(W * W), bows = new Float32Array(W * W), horns = new Float32Array(W * W), steeps = new Float32Array(W * W);
const counts = new Float64Array(W * W), highs = new Float32Array(W * W), lees = new Float32Array(W * W);
/** The great rows alone, as `height` in dunes.ts lays them, in a quarter of its time. Change one, change the other: tests/chart.test.ts holds the two together. */
function ask(x: number, z: number, k: number): void {
  const s = x * WIND.x + z * WIND.z, c = z * WIND.x - x * WIND.z;
  let p = s / L1 + 0.95 * noise(c / 2700, s / 4400, 21) + 0.035 * noise(c / 310, s / 900, 26), whole = 1;
  const i = Math.floor(c / SPLIT), j = Math.floor(s / SPLIT), h = hash2(i, j, 51), half = 380 + (h & 255) * 2.1;
  const c0 = (i + 0.5 + ((h >>> 8 & 255) / 255 - 0.5) * 0.12) * SPLIT, s0 = (j + 0.5 + ((h >>> 16 & 255) / 255 - 0.5) * 0.12) * SPLIT, x1 = c - c0 + half, x2 = c - c0 - half, y = s - s0, r = Math.hypot(c - c0, y);
  if (r < SPLIT * 0.43) {
    p += (Math.atan2(y, -x1) - Math.atan2(y, -x2)) * (h >>> 24 & 1 ? 1 : -1) / (2 * Math.PI) * (1 - smooth(half * 1.05, SPLIT * 0.43, r));
    whole = smooth(35, 520, Math.sqrt(Math.min(x1 * x1, x2 * x2) + y * y));
  }
  const wave = noise(c / 760, s / 880, 24);
  winds[k] = p; bows[k] = noise(c / 860, s / 2400, 22); horns[k] = 0.52 + 0.4 * noise(c / 4300, s / 5000, 25);
  steeps[k] = 0.144 * smooth(-0.72, 0.05, noise(x / 3800, z / 3800, 23) + 0.3 * wave) * (0.8 + 0.28 * wave) * whole;
}
const wrapped = (a: number): number => a - Math.round(a);
function solve(k: number): void {
  const px = wrapped(winds[k + 1] - winds[k - 1]) / (2 * STEP), pz = wrapped(winds[k + W] - winds[k - W]) / (2 * STEP), n = bows[k], bow = horns[k] / (2 * STEP), ax = (bows[k + 1] - bows[k - 1]) * bow, az = (bows[k + W] - bows[k - W]) * bow, q = px * px + pz * pz;
  highs[k] = steeps[k] / Math.sqrt(q + 0.4 / (L1 * L1));
  lees[k] = Math.min(0.6, Math.hypot(highs[k] * Math.sqrt(Math.max(0, q + ax * ax + az * az + (px * ax + pz * az) * 2 * n / Math.sqrt(n * n + 0.12))) / 0.61, 0.02));
}

/** A chain with its corners cut, its ends where they were. */
function rounded(c: number[]): number[] {
  const n = c.length, out = [c[0], c[1]];
  for (let k = 0; k + 3 < n; k += 2) out.push(c[k] * 0.75 + c[k + 2] * 0.25, c[k + 1] * 0.75 + c[k + 3] * 0.25, c[k] * 0.25 + c[k + 2] * 0.75, c[k + 1] * 0.25 + c[k + 3] * 0.75);
  out.push(c[n - 2], c[n - 1]);
  return out;
}
/** The lines on which a value of the net is a whole number, each as a chain of points (x, z in turn, in steps of the net). */
function* lines(value: (k: number) => number): Generator<undefined, number[][]> {
  // From edge to edge of the net's squares; an edge is named by its lower end and its direction.
  const next = new Map<number, number[]>(), at = new Map<number, [number, number]>(), join = (a: number, b: number): void => { for (const [p, q] of [[a, b], [b, a]]) { const l = next.get(p); if (l) l.push(q); else next.set(p, [q]); } };
  for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
    const k = (j + 1) * W + i + 1, v = value(k), a = [0, wrapped(value(k + 1) - v), 0, wrapped(value(k + W) - v)], f = v - Math.floor(v);
    a[2] = a[1] + wrapped(value(k + W + 1) - value(k + 1));
    // (Whole numbers are the same all over the square: at most one of them runs through it.)
    const up = 1 - f, level = a.some((q) => q >= up) ? up : a.some((q) => q < -f) ? -f : NaN;
    if (Number.isNaN(level)) continue;
    const cut: number[] = [], side = (p: number, q: number, x: number, z: number, along: boolean, key: number): void => { if ((p >= level) === (q >= level)) return; const u = (level - p) / (q - p); at.set(key, [x + (along ? u : 0), z + (along ? 0 : u)]); cut.push(key); };
    side(a[0], a[1], i, j, true, k * 2); side(a[1], a[2], i + 1, j, false, (k + 1) * 2 + 1); side(a[3], a[2], i, j + 1, true, (k + W) * 2); side(a[0], a[3], i, j, false, k * 2 + 1);
    for (let q = 0; q + 1 < cut.length; q += 2) join(cut[q], cut[q + 1]);
  }
  yield;
  const out: number[][] = [], done = new Set<number>(), walk = (from: number): void => {
    const chain: number[] = [];
    for (let k: number | undefined = from; k !== undefined; k = next.get(k)!.find((q) => !done.has(q))) { done.add(k); chain.push(...at.get(k)!); }
    if (chain.length > 2) out.push(rounded(chain));
  };
  for (const [k, l] of next) if (l.length === 1 && !done.has(k)) walk(k);
  for (const k of next.keys()) if (!done.has(k)) walk(k);
  return out;
}

/** The great rows in a square. */
function* rows(x0: number, z0: number, crests: Crest[], slopes: Float32Array[]): Generator<undefined, void> {
  for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) ask(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP, j * W + i); if (j % 8 === 7) yield; }
  for (let k = 0; k < W * W; k++) counts[k] = winds[k] + horns[k] * Math.sqrt(bows[k] * bows[k] + 0.05);
  for (let j = 1; j < W - 1; j++) for (let i = 1; i < W - 1; i++) solve(j * W + i);
  yield;
  const spot = (x: number, z: number): number => (Math.min(N - 1, Math.floor(z)) + 1) * W + Math.min(N - 1, Math.floor(x)) + 1;
  const read = (list: Float32Array, x: number, z: number): number => { const k = spot(x, z), u = x - (k % W - 1), v = z - (Math.floor(k / W) - 1); return (list[k] * (1 - u) + list[k + 1] * u) * (1 - v) + (list[k + W] * (1 - u) + list[k + W + 1] * u) * v; };
  for (const chain of yield* lines((k) => counts[k] + lees[k])) {
    const n = chain.length / 2, out = new Float32Array(n * EACH);
    for (let k = 0; k < n; k++) {
      const u = chain[k * 2], v = chain[k * 2 + 1], at = spot(u, v), x = x0 + u * STEP, z = z0 + v * STEP;
      // The way downwind is the way in which the count goes up.
      const gx = wrapped(counts[at + 1] - counts[at]) / STEP, gz = wrapped(counts[at + W] - counts[at]) / STEP, g = Math.max(1 / 2600, Math.hypot(gx, gz)), long = Math.min(420, read(lees, u, v) / g), fx = gx / g * long, fz = gz / g * long;
      // What stands there in the end, lesser dunes and giants and all.
      const falls = read(highs, u, v) < LEAST || landAt(x, z).share > 0.5 ? 0 : height(x, z) - height(x + fx, z + fz);
      out.set([x, z, Math.max(0, falls), fx, fz], k * EACH);
    }
    crests.push(out);
  }
  yield;
  for (const share of [0.30, 0.55]) for (const chain of yield* lines((k) => counts[k] - share)) {
    const kept: number[] = [];
    for (let k = 0; k < chain.length; k += 2) if (read(highs, chain[k], chain[k + 1]) > 30) kept.push(x0 + chain[k] * STEP, z0 + chain[k + 1] * STEP); else if (kept.length) { if (kept.length > 4) slopes.push(new Float32Array(kept)); kept.length = 0; }
    if (kept.length > 4) slopes.push(new Float32Array(kept));
  }
}

/** Where the ground of the other lands falls off: at which heights a line is drawn, how much it falls there, and over what way (m). */
const EDGES: Record<Land, readonly (readonly [level: number, falls: number, way: number])[]> = {
  salt: [[SALT + 2, 16, 45]], black: [[125, 26, 90], [190, 44, 110], [320, 60, 170], [480, 80, 190], [640, 100, 150]], canyon: [[150, 150, 60]], coast: [[90, 160, 55], [SEA + 0.6, 0, 1]],
};
const heights = new Float32Array(W * W);
/** The edges of a land in a square, as if they were crests: a line, and from it the way down. */
function* edges(x0: number, z0: number, land: Land, out: Crest[]): Generator<undefined, void> {
  for (let j = 0; j < W; j++) { for (let i = 0; i < W; i++) heights[j * W + i] = height(x0 + (i - 1) * STEP, z0 + (j - 1) * STEP); if (j % 6 === 5) yield; }
  // (`lines` looks for whole numbers and only sees differences of less than a half.)
  for (const [level, falls, way] of EDGES[land]) for (const chain of yield* lines((k) => Math.max(-0.24, Math.min(0.24, (heights[k] - level) / 200)))) {
    const n = chain.length / 2, line = new Float32Array(n * EACH);
    for (let k = 0; k < n; k++) {
      const x = x0 + chain[k * 2] * STEP, z = z0 + chain[k * 2 + 1] * STEP, gx = height(x + 25, z) - height(x - 25, z), gz = height(x, z + 25) - height(x, z - 25), g = Math.hypot(gx, gz) || 1;
      line.set([x, z, Math.max(falls, LEAST), -gx / g * way, -gz / g * way], k * EACH);
    }
    out.push(line);
    yield;
  }
}
/** Which land a tint is for, how much of it lies at a place, and whether that is sea. */
export function tintAt(x: number, z: number): { land: Land | null; share: number; sea: boolean } {
  const { land, share } = landAt(x, z);
  return { land, share, sea: land === "coast" && share >= 1 && height(x, z) < SEA + 0.5 };
}

/** A giant dune whose peak stands in a square: found from its height alone, and its arms followed down from the peak. */
function* giant(x0: number, z0: number, arms: Crest[]): Generator<undefined, void> {
  const M = 12, wide = SQUARE / M;
  let px = 0, pz = 0, top = 0;
  for (let j = 0; j < M; j++) { for (let i = 0; i < M; i++) { const x = x0 + (i + 0.5) * wide, z = z0 + (j + 0.5) * wide, y = height(x, z); if (y > top) { top = y; px = x; pz = z; } } if (j % 4 === 3) yield; }
  if (top < 190) return;
  for (let by = wide / 2; by > 3;) { let moved = false; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const y = height(px + a * by, pz + b * by); if (y > top) { top = y; px += a * by; pz += b * by; moved = true; break; } } if (!moved) by /= 2; }
  yield;
  if (top < 250 || px < x0 || pz < z0 || px >= x0 + SQUARE || pz >= z0 + SQUARE) return;
  // Where the sand stands highest on a circle round the peak an arm begins.
  const ROUND = 48, FROM = 170, ring = Array.from({ length: ROUND }, (_, k) => height(px + Math.cos(k / ROUND * 6.2832) * FROM, pz + Math.sin(k / ROUND * 6.2832) * FROM)), starts: number[] = [];
  for (let k = 0; k < ROUND; k++) if ([1, 2, 3, 4].every((d) => ring[k] >= ring[(k + d) % ROUND] && ring[k] > ring[(k - d + ROUND) % ROUND])) starts.push(k / ROUND * 6.2832);
  const been: [number, number][] = [];
  for (const start of starts) {
    const line = [px, pz, top * 0.4, 0, 0], from = been.length;
    let a = start;
    for (let r = FROM; r < 1700; r += 70) {
      let best = -Infinity, to = a;
      const spread = 62 / r;
      for (let q = -5; q <= 5; q++) { const b = a + q / 5 * spread, y = height(px + Math.cos(b) * r, pz + Math.sin(b) * r); if (y > best) { best = y; to = b; } }
      a = to;
      const x = px + Math.cos(a) * r, z = pz + Math.sin(a) * r, side = 90, left = best - height(x - Math.sin(a) * side, z + Math.cos(a) * side), right = best - height(x + Math.sin(a) * side, z - Math.cos(a) * side);
      // It ends where it runs out, or where another one has come down already.
      if (Math.min(left, right) < 6 || been.slice(0, from).some(([u, v]) => Math.hypot(u - x, v - z) < 75)) break;
      been.push([x, z]);
      // (The way down is to one side; whoever draws it turns it round for the other.)
      const high = (left + right) / 2;
      line.push(x, z, high, -Math.sin(a) * high * 1.7, Math.cos(a) * high * 1.7);
      yield;
    }
    if (line.length > 2 * EACH) arms.push(new Float32Array(line));
  }
}

const kept = new Map<string, Square>();
/** What the chart shows of a square, if it is known. */
export const squareAt = (i: number, j: number): Square | undefined => kept.get(i + "," + j);
/** Works one out, in steps of a fraction of a millisecond. One after the other: they share the net above. True: the next step takes
 * longer, some milliseconds in one piece (an island nobody has asked for yet). */
export function* lay(i: number, j: number): Generator<true | undefined, Square> {
  const key = i + "," + j, known = kept.get(key);
  if (known) return known;
  const it: Square = { crests: [], slopes: [], arms: [], island: null };
  const x = (i + 0.5) * SQUARE, z = (j + 0.5) * SQUARE, home = atHome(x, z, SQUARE * 0.72), { land, share } = home ? { land: null, share: 0 } : { ...landAt(x, z) };
  if (home || share < 1) yield* rows(i * SQUARE, j * SQUARE, it.crests, home ? it.slopes : []);
  yield;
  if (home) yield* giant(i * SQUARE, j * SQUARE, it.arms);
  else if (land) yield* edges(i * SQUARE, j * SQUARE, land, it.crests);
  yield true;
  it.island = islandIn(i, j);
  if (kept.size > 900) kept.delete(kept.keys().next().value!);
  kept.set(key, it);
  return it;
}

/** The outline of a rock at a share of its height: x and z in turn. */
export function outline(k: Rock, share: number, points: number): Float32Array {
  const out = new Float32Array(points * 2), lean = share * share;
  for (let i = 0; i < points; i++) { const a = i / points * Math.PI * 2, r = reach(k, a, share); out[i * 2] = k.x + Math.cos(a) * r + k.leanX * lean; out[i * 2 + 1] = k.z + Math.sin(a) * r + k.leanZ * lean; }
  return out;
}

/** The front of the storm near a place: x and z in turn, `far` to both sides. Its points lie `step` apart (m) and always in the same
 * spots, wherever one looks from; `first` is the number of the first one along the front. */
export function frontOf(s: Storm, t: number, x: number, z: number, far: number, step: number): { line: Float32Array; first: number } {
  const ux = Math.cos(s.heading), uz = Math.sin(s.heading), first = Math.floor(((x - s.x) * ux + (z - s.z) * uz - far) / step), n = Math.ceil(2 * far / step) + 2, line = new Float32Array(n * 2);
  for (let k = 0; k < n; k++) { const a = (first + k) * step, px = s.x + ux * a, pz = s.z + uz * a, on = -before(s, px, 0, pz, t); line[k * 2] = px + Math.sin(s.heading) * on; line[k * 2 + 1] = pz - Math.cos(s.heading) * on; }
  return { line, first };
}

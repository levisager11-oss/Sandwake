// The bare forms of all rock: sandstone worn into loaves. Every rock in the desert is one of these
// few forms, turned, stretched and made larger, and nothing else.
//
// A form is worked out once into a table: how far it reaches from its axis at each height and in
// each direction. What stops the aircraft and what is drawn are both read from this same table.
//
// A body is a cluster of round-headed columns leaning on one another. Where two meet, a joint runs
// through the whole height. On top of that: beds with overhanging lips, hollows the wind has eaten
// out, faces from which slabs have broken off, and a blocky darker foot.
import { hash2, noise, rand2 } from "./noise";

export type RockKind = "cliff" | "needle" | "table";

/** Rows of the wall (from the foot over the round shoulders) and of the flat middle of the top. */
export const WALL = 120, ROWS = 128;
/** How many forms there are of each kind. The last two needles are the legs of arches. */
export const FORMS: Record<RockKind, number> = { cliff: 9, needle: 10, table: 2 };
export const LEGS = 8;
/** Columns round a form. */
export const COLUMNS: Record<RockKind, number> = { cliff: 512, needle: 256, table: 256 };
/** Usual height of such a rock when its radius is 1: hollows and beds get their proportions from it. */
export const ASPECT: Record<RockKind, number> = { cliff: 1.55, needle: 5.2, table: 1.35 };

export interface Shape {
  cols: number;
  /** Share of the height at each row: they lie closer where the form closes to its top. */
  u: Float32Array;
  /** Reach at each row and column (columns first), the flat top included. */
  r: Float32Array;
  /** The farthest it reaches. */
  most: number;
  /** Beds of rock by height: where each ends, and how pale and how hard it is. Only for the look. */
  beds: Bed[];
  /** At each row of the wall and column: 100 where a slab has come off lately, -100 on the old dark foot. Only for the look. */
  mark: Int8Array;
}
export interface Bed { top: number; tone: number; hard: number }
export interface Scar { at: number; wide: number; low: number; high: number; deep: number }

const TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number): number => { const t = x <= a ? 0 : x >= b ? 1 : (x - a) / (b - a); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;
const GX = new Float64Array(16), GY = new Float64Array(16);
for (let i = 0; i < 16; i++) { const a = (i + 0.37) * Math.PI / 8; GX[i] = Math.cos(a); GY[i] = Math.sin(a); }

/** Smooth noise on a band that closes after `n` cells. `at`: 0 to 1 all round. About -1 to 1. */
export function band(at: number, n: number, y: number, seed: number): number {
  const x = at * n, i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, i0 = (i % n + n) % n, i1 = (i0 + 1) % n;
  const a = hash2(i0, j, seed) & 15, b = hash2(i1, j, seed) & 15, c = hash2(i0, j + 1, seed) & 15, d = hash2(i1, j + 1, seed) & 15;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const top = (GX[a] * u + GY[a] * v) * (1 - su) + (GX[b] * (u - 1) + GY[b] * v) * su;
  const low = (GX[c] * u + GY[c] * (v - 1)) * (1 - su) + (GX[d] * (u - 1) + GY[d] * (v - 1)) * su;
  return (top + (low - top) * sv) * 1.5;
}
/** A narrow cut wherever noise changes its sign: 1 in the middle of it, 0 between two of them. */
const cut = (n: number, narrow: number): number => { const q = 1 - Math.min(1, Math.abs(n) * narrow); return q * q; };

/** One round-headed column: place in the ground plan, radius, height, and how square its shoulders are. */
interface Loaf { x: number; z: number; r: number; h: number; round: number; wob: number }
/** A joint: a plane that cuts through everything. */
interface Joint { nx: number; nz: number; d: number; wide: number; deep: number; low: number }

interface Plan {
  loaves: Loaf[]; joints: Joint[]; beds: Bed[]; scars: Scar[];
  /** How far the foot flares out, and over what share of the height. */
  flare: number; flareHigh: number;
  /** How much the columns bulge and pinch on their way up, how strongly beds stand out, and hollows. */
  bulge: number; ledge: number; hollow: number;
  /** Height of the blocky foot, and how it leans in on its way up. */
  plinth: number; batter: number;
  /** The share of a column's radius that is left at its very top. */
  blunt: number;
  /** How far hard courses stand out of the wall as ledges, and soft ones lie back. */
  step: number;
  /** Flat faces along which it has broken: direction, distance, and the height from which each counts. */
  faces: number[][];
}

function plan(kind: RockKind, i: number): Plan {
  const seed = kind === "cliff" ? 700 : kind === "needle" ? 740 : 790, dice = (n: number): number => rand2(i, n, seed);
  let k = 0;
  const next = (): number => dice(1000 + k++), loaves: Loaf[] = [], joints: Joint[] = [];
  const add = (a: number, off: number, r: number, h: number, round: number): void => { loaves.push({ x: Math.cos(a) * off, z: Math.sin(a) * off, r, h, round, wob: next() * 97 }); };
  const beds: Bed[] = [], scars: Scar[] = [];
  const layers = (n: number): void => { let sum = 0; const t = Array.from({ length: n }, () => { const v = 0.35 + 1.9 * next() ** 2; sum += v; return v; }); let u = 0; for (const v of t) { u += v / sum; beds.push({ top: u, tone: next(), hard: next() }); } };

  if (kind === "table") {
    // The stump of a tower: broad, worn round, wide enough on top to stand on.
    const n = 7 + i, turn = next() * TAU;
    for (let j = 0; j < n; j++) add(turn + (j + 0.5 * (next() - 0.5)) / n * TAU, 0.47 + 0.05 * next(), 0.50 + 0.09 * next(), 1.6, 8);
    add(0, 0, 0.93, 1.6, 8);
    for (let j = 0; j < 3; j++) { const a = next() * Math.PI; joints.push({ nx: Math.cos(a), nz: Math.sin(a), d: (next() - 0.5) * 1.1, wide: 0.05 + 0.03 * next(), deep: 0.055, low: 0 }); }
    layers(5);
    return { loaves, joints, beds, scars, flare: 0.20, flareHigh: 0.16, bulge: 0.03, ledge: 1.5, hollow: 0.030, plinth: 0, batter: 0.03, blunt: 1, step: 0.020, faces: [] };
  }
  if (kind === "needle") {
    const faces = Array.from({ length: 9 }, (_, j) => { const a = (j * 0.382 + 0.11 * next()) * TAU; return [Math.cos(a), Math.sin(a), 0.84 + 0.34 * next(), j < 4 ? -1 : 0.15 + 0.7 * next()]; });
    if (i >= LEGS) {
      // The leg of an arch: as thick at its head as at its waist, where it meets the other one.
      add(0, 0.05, 0.86, 1.25, 7);
      for (let j = 0; j < 4; j++) add(next() * TAU, 0.34 + 0.2 * next(), 0.42 + 0.2 * next(), j < 2 ? 1.2 : 0.25 + 0.5 * next(), 5);
      layers(6);
      return { loaves, joints, beds, scars, flare: 0.30, flareHigh: 0.08, bulge: 0.10, ledge: 2.4, hollow: 0.05, plinth: 0, batter: -0.06, blunt: 1, step: 0.030, faces };
    }
    // What is left of a massif: a few steep columns that lean on one another and end at different
    // heights. Some are one thick tower, some a row of thin ones, some hardly more than a stump.
    const turn = next() * TAU, row = i % 3 === 1, more = 1 + Math.floor(next() * 3);
    add(turn, 0.06 + 0.16 * next(), 0.56 + 0.16 * next(), 1, 5 + 4 * next());
    for (let j = 0; j < more; j++) {
      const a = row ? turn + (j % 2 ? 0 : Math.PI) + (next() - 0.5) * 0.35 : turn + Math.PI + (j - (more - 1) / 2) * 1.6 + (next() - 0.5) * 0.9;
      add(a, row ? 0.52 + 0.25 * j : 0.38 + 0.22 * next(), 0.34 + 0.24 * next(), j === 0 ? 0.70 + 0.27 * next() : 0.30 + 0.55 * next(), 4.5 + 4 * next());
    }
    for (let j = 0; j < 4; j++) add(next() * TAU, 0.62 + 0.18 * next(), 0.18 + 0.20 * next(), 0.08 + 0.50 * next() ** 1.5, 3 + 3 * next());
    for (let j = 0; j < 4; j++) { const a = turn + 0.3 + (j % 2) * 1.4 + (next() - 0.5) * 0.3; joints.push({ nx: Math.cos(a), nz: Math.sin(a), d: (next() - 0.5) * 1.1, wide: 0.05 + 0.05 * next(), deep: 0.10 + 0.16 * next(), low: next() * 0.4 }); }
    layers(9);
    if (dice(5) < 0.7) scars.push({ at: next(), wide: 0.08 + 0.07 * next(), low: 0.05 + 0.1 * next(), high: 0.4 + 0.4 * next(), deep: 0.05 });
    return { loaves, joints, beds, scars, flare: 0.34 + 0.22 * next(), flareHigh: 0.035 + 0.02 * next(), bulge: 0.13 + 0.06 * next(), ledge: 2.4, hollow: 0.05, plinth: 0.05 + 0.06 * next(), batter: 0.05 + 0.1 * next(), blunt: 0.62, step: 0.045, faces };
  }

  // A mountain: a few great domes in the middle, columns of all sizes leaning on them all round.
  add(next() * TAU, 0.10 * next(), 0.68 + 0.10 * next(), 1, 4.2 + 3 * next());
  // What leans on the middle ends about where its round roof has come down to: all reaches seen from the
  // axis are filled, so a tall column far out would stand there as a wall.
  const roof = (off: number): number => (1 - Math.min(0.97, off * 0.86 / loaves[0].r) ** 2) ** (1 / loaves[0].round);
  const great = 2 + Math.floor(next() * 2), turn = next() * TAU;
  for (let j = 0; j < great; j++) { const off = 0.34 + 0.14 * next(); add(turn + j * TAU / great + (next() - 0.5) * 0.9, off, 0.42 + 0.14 * next(), Math.min(0.965, roof(off) * (0.84 + 0.19 * next())), 3.2 + 2.5 * next()); }
  const mid = 7 + Math.floor(next() * 4);
  for (let j = 0, a = next() * TAU; j < mid; j++) { a += TAU / mid * (0.55 + 0.9 * next()); const off = 0.60 + 0.16 * next(); add(a, off, 0.21 + 0.17 * next(), next() < 0.25 ? 0.28 + 0.22 * next() : Math.min(0.94, Math.max(0.5, roof(off - 0.12)) * (0.72 + 0.34 * next())), 3.5 + 4 * next()); }
  const small = 9 + Math.floor(next() * 7);
  for (let j = 0; j < small; j++) { const r = 0.07 + 0.09 * next(); add(next() * TAU, 0.97 - r * (0.7 + 0.8 * next()), r, 0.12 + 0.62 * next() ** 1.3, 3 + 3 * next()); }
  // Two families of joints, each nearly parallel, at uneven distances.
  const main = next() * Math.PI;
  for (let j = 0; j < 14; j++) {
    const a = main + (j % 3 === 2 ? 1.35 : 0) + (next() - 0.5) * 0.22, wide = 0.013 + 0.035 * next() ** 3;
    joints.push({ nx: Math.cos(a), nz: Math.sin(a), d: (next() - 0.5) * 1.75, wide, deep: 0.05 + 0.21 * next() ** 2, low: next() < 0.6 ? 0 : 0.5 * next() });
  }
  layers(9);
  const n = 1 + Math.floor(next() * 3);
  for (let j = 0; j < n; j++) { const low = next() < 0.5 ? 0 : 0.35 * next(); scars.push({ at: next(), wide: 0.035 + 0.055 * next(), low, high: Math.min(0.88, low + 0.28 + 0.4 * next()), deep: 0.035 + 0.045 * next() }); }
  return { loaves, joints, beds, scars, flare: 0.16, flareHigh: 0.07, bulge: 0.055, ledge: 1, hollow: 0.030, plinth: 0.10 + 0.07 * next(), batter: 0.09, blunt: 0.30, step: 0.0135, faces: [] };
}

/** Works a form out, a few columns at a time. */
function* carve(kind: RockKind, i: number): Generator<void, Shape> {
  const P = plan(kind, i), W = COLUMNS[kind], A = ASPECT[kind], L = P.loaves.length, S = 900 + i * 16 + (kind === "cliff" ? 0 : kind === "needle" ? 400 : 800);
  /** The radius of a column at a height; `out` gets it for all of them. */
  const at = (j: number, u: number): number => {
    const l = P.loaves[j], v = u / l.h;
    if (v >= 1 && P.blunt < 1 && l.h < 1) return 0;
    const head = Math.sqrt(Math.max(P.blunt < 1 && l.h < 1 ? 0 : P.blunt * P.blunt, 1 - Math.min(1, v) ** l.round * (l.h >= 1 ? 1 - P.blunt * P.blunt : 1)));
    // Each bulges and pinches in its own way, the slim ones more.
    const w = band(l.wob / 97, 7, u * A * 1.7 + l.wob, S + 1) * 0.65 + band(l.wob / 97, 11, u * A * 4.1 + l.wob, S + 2) * 0.45;
    return l.r * head * (1 - P.batter * u) * (1 + P.bulge * w * Math.min(2.2, 0.32 / l.r)) + P.flare * l.r * Math.exp(-u / P.flareHigh) * (0.6 + 0.8 * (l.wob % 1));
  };
  const cast = (c: number, s: number, radius: ArrayLike<number>, from: number): number => {
    let far = 0;
    for (let j = 0; j < L; j++) {
      const l = P.loaves[j], r = radius[from + j], side = l.x * s - l.z * c, q = r * r - side * side;
      if (q > 0) { const t = l.x * c + l.z * s + Math.sqrt(q); if (t > far) far = t; }
    }
    return far;
  };

  // Where the rows lie: partly even, partly so that each covers as much of the surface as the next.
  const LOOK = 200, cover = new Float64Array(LOOK + 1), widths = new Float64Array(L), last = new Float64Array(24);
  let mid = 0;
  for (let q = 0; q <= LOOK; q++) {
    for (let j = 0; j < L; j++) widths[j] = at(j, q / LOOK);
    let way = 0;
    for (let a = 0; a < 24; a++) { const r = cast(Math.cos(a / 24 * TAU), Math.sin(a / 24 * TAU), widths, 0); if (q > 0) way += Math.min(0.12, Math.abs(r - last[a])); last[a] = r; if (q === LOOK / 2) mid += r / 24; }
    cover[q] = (q > 0 ? cover[q - 1] + 0.6 / LOOK + way / 24 / A * (kind === "table" ? 0 : 1) : 0);
  }
  yield;
  const u = new Float32Array(ROWS + 1);
  for (let j = 0, q = 0; j <= ROWS; j++) {
    const want = Math.min(1, j / WALL) * cover[LOOK];
    while (q < LOOK - 1 && cover[q + 1] < want) q++;
    u[j] = j >= WALL ? 1 : (q + Math.min(1, (want - cover[q]) / (cover[q + 1] - cover[q] || 1))) / LOOK;
  }
  // The stump keeps close rows at its worn rim.
  if (kind === "table") for (let j = 0; j <= WALL; j++) { const t = j / WALL; u[j] = t < 0.8 ? t * 1.13 : 0.904 + (1 - (1 - (t - 0.8) / 0.2) ** 1.7) * 0.096; }

  const radii = new Float32Array((WALL + 1) * L), r = new Float32Array((ROWS + 1) * W), mark = new Int8Array((WALL + 1) * W);
  for (let j = 0; j <= WALL; j++) for (let n = 0; n < L; n++) radii[j * L + n] = at(n, u[j]);
  yield;
  // Beds end in a lip, under which the softer rock has weathered back.
  const lips = P.beds.slice(0, -1).filter((_, n) => n % 3 !== 1).map((b, n) => ({ at: b.top, long: 0.03 + 0.10 * rand2(n, i, S) ** 1.5, deep: (0.012 + 0.030 * rand2(n, i, S + 3) ** 1.5) * P.ledge }));
  const scale = 1 / Math.max(0.3, mid), cells = (n: number): number => n * A / TAU;
  // Features round the wall: the same size in metres on a slim tower means fewer of them.
  const [n0, n1, n2, n3, n4, n5, n6] = kind === "cliff" ? [9, 29, 11, 37, 83, 43, 17] : [4, 11, 5, 13, 31, 17, 7];
  // The bare columns first, their edges worn a little: a jump from one column to the next would come out as a ladder.
  const bare = new Float32Array((WALL + 1) * W), soften = new Float32Array(W);
  for (let j = 0; j <= WALL; j++) {
    for (let q = 0; q < W; q++) soften[q] = cast(Math.cos(q / W * TAU), Math.sin(q / W * TAU), radii, j * L) * scale;
    for (let q = 0; q < W; q++) bare[j * W + q] = 0.36 * soften[q] + 0.23 * (soften[(q + 1) % W] + soften[(q + W - 1) % W]) + 0.09 * (soften[(q + 2) % W] + soften[(q + W - 2) % W]);
    if (j % 8 === 7) yield;
  }
  // The courses: massive walls, and between them packs of ledges with soft seams under them.
  const courses: { top: number; out: number }[] = [], dice = (n: number): number => rand2(n, i, S + 30);
  for (let y = 0, n = 0; y < 1;) {
    courses.push({ top: y += 0.055 + 0.10 * dice(n++), out: 0 });
    for (let more = 1 + Math.floor(2.7 * dice(n++)); more > 0; more--) { courses.push({ top: y += 0.007 + 0.008 * dice(n++), out: -0.9 }); courses.push({ top: y += 0.011 + 0.019 * dice(n++), out: 0.6 + 0.8 * dice(n++) }); }
  }
  const strong = new Float64Array(courses.length);
  // Every bed has weathered back by its own amount.
  const runs = Float64Array.from(u, (y) => { const b = P.beds.findIndex((e) => y <= e.top); return rand2(b, i, S + 24) - 0.5; });
  const lipAt = new Float64Array(lips.length), lipOn = new Float64Array(lips.length);
  let most = 0;
  for (let q = 0; q < W; q++) {
    const t = q / W, c = Math.cos(t * TAU), s = Math.sin(t * TAU);
    const warp = band(t, 5, 0.5, S + 4) * 0.035 + band(t, 13, 0.5, S + 5) * 0.012, plinth = P.plinth * (1 + 0.8 * band(t, 9, 0.5, S + 6) + 0.35 * band(t, 31, 0.5, S + 7));
    for (let n = 0; n < lips.length; n++) {
      lipAt[n] = 0.045 * band(t, 6, n * 5.3 + 0.5, S + 20) + 0.014 * band(t, 21, n * 5.3 + 0.5, S + 21);
      lipOn[n] = smooth(-0.05, 0.42, band(t, 8, n * 3.7 + 0.5, S + 14) + 0.3 * band(t, 23, n * 3.7 + 0.5, S + 22));
    }
    // Each course stands out here and melts into the wall there.
    for (let n = 0; n < courses.length; n++) strong[n] = smooth(-0.22, 0.30, band(t, 7, (n >> 1) * 3.3 + 0.5, S + 31) + 0.4 * band(t, 19, n * 3.3 + 0.5, S + 32));
    let course = 0;
    for (let j = 0; j <= WALL; j++) {
      const y = u[j];
      // (Lower down everything stays as it always was: there the havens have found their places.)
      const high = kind === "table" ? 0 : smooth(0.38, 0.46, y);
      let w = bare[j * W + q];
      // How level it is here: 0 on a wall, 1 on a round top. What is told by direction all runs together
      // up there, like the ribs of a pumpkin, so it is left out.
      const j0 = Math.max(0, j - 1), j1 = Math.min(WALL, j + 1), level = kind === "table" ? 0 : high * smooth(0.9, 3.2, (bare[j0 * W + q] - bare[j1 * W + q]) / Math.max(1e-5, (u[j1] - u[j0]) * A));
      // Wide faces from which slabs have come off, flat and sharp-edged under an arch.
      for (const f of P.scars) {
        const v = (y - f.low) / (f.high - f.low);
        if (v <= 0 || v >= 1) continue;
        const d = Math.abs((((t - f.at - 0.025 * (v - 0.5) * (f.deep * 200 % 2 - 1) + 2.5) % 1) - 0.5) / f.wide + 0.16 * band(t, 41, y * 9, S + 23));
        if (d >= 1 || v <= 0 || v >= 1) continue;
        const inside = Math.min((1 - d) * 6, (Math.sqrt(1 - v * v * v * v) - d) * 5, v * 9);
        if (inside > 0) mark[j * W + q] = 100 * Math.min(1, inside);
        if (inside > 0) w -= Math.min(1, inside) * f.deep * (0.65 + 0.35 * v) * Math.min(1, w);
      }
      for (const f of P.faces) {
        const e = c * f[0] + s * f[1];
        if (e > 0.25 && y > f[3]) { const far = f[2] * (1 - P.batter * y) + 0.05 * runs[j] + 0.6 * P.flare * Math.exp(-y / P.flareHigh); if (w * e > far) w = mix(w, far / e, Math.min(1, (y - f[3]) * 25) * 0.85); }
      }
      const full = smooth(0, 0.62, w) * (1 - 0.85 * level);
      // Joints: only where they run into the wall, not where they run along it.
      for (const f of P.joints) {
        if (y < f.low) continue;
        const across = Math.abs(f.nx * s - f.nz * c);
        if (across < 0.4) continue;
        const off = Math.abs(f.nx * c * w + f.nz * s * w - f.d + 0.02 * band(f.d * 0.5 + 0.5, 3, y * A * 3 + f.d * 9, S + 8)), wide = f.wide * (0.75 + 0.6 * y);
        if (off < wide) { const e = 1 - off / wide; w -= f.deep * e * (2 - e) * smooth(0.4, 0.75, across) * smooth(f.low, f.low + 0.12, y) * full; }
      }
      // Molten-looking swellings, then flutes that run down the wall, then hollows eaten into it.
      const broad = band(t, n0, y * cells(n0) * 0.75 + 3, S + 9), run = band(t, n1, y * cells(n1) * 0.16 + 0.35 * broad, S + 10), soft = band(t, n2, y * cells(n2) + 7, S + 11);
      w += full * P.bulge * (0.62 * broad + 0.42 * run - (kind === "cliff" ? 0.55 : 0.30) * cut(run, 3.8) * smooth(-0.35, 0.3, soft + 0.2));
      const pit = band(t, n3, y * cells(n3) * 1.25 + 0.6 * soft, S + 12);
      w -= full * P.hollow * smooth(0.12, 0.62, pit + 0.35 * soft) * (0.35 + 0.65 * smooth(-0.2, 0.4, broad));
      w += full * P.hollow * 0.28 * band(t, n4, y * cells(n4) * 0.8, S + 13);
      if (level > 0) w += level * 0.075 * (noise(c * w * 5.5 + i * 9, s * w * 5.5, S + 33) + 0.5 * noise(c * w * 13 + i * 9, s * w * 13, S + 34));
      { const v = y + 0.5 * warp + 0.006 * band(t, 31, y * 6, S + 35); while (course < courses.length - 1 && v > courses[course].top) course++; while (course > 0 && v <= courses[course - 1].top) course--; w += full * high * P.step * courses[course].out * strong[course]; }
      // The lips, here strong and there worn away.
      for (let n = 0; n < lips.length; n++) {
        const l = lips[n], x = (l.at + warp + lipAt[n] - y) / l.long;
        if (x > -0.25 && x < 1) w -= full * l.deep * (x < 0 ? (1 + x * 4) ** 2 : (1 - x) * (1 - x)) * lipOn[n];
      }
      // The foot is of another, older rock: square blocks, a little farther out.
      if (y < plinth) {
        const e = 1 - smooth(plinth * 0.80, plinth, y);
        mark[j * W + q] = -100 * e;
        const blockT = t * n5 + 0.3 * band(t, n6, y * 9, S + 15), row = Math.floor(y / 0.028 + 0.5 * band(t, 7, 0.5, S + 16)), side = Math.floor(blockT + row * 0.37);
        w += e * (0.035 + 0.055 * (rand2((side % n5 + n5) % n5, row, S + 17) - 0.45) * smooth(0, 0.12, Math.min(blockT + row * 0.37 - side, 1 - (blockT + row * 0.37 - side)))) * (kind === "cliff" ? 1 : 0.8);
      }
      if (kind === "table") {
        // A waist the wind has cut, and a worn rim.
        w *= 1 - 0.23 * smooth(0.10, 0.40, y) * (1 - smooth(0.58, 0.90, y));
        w = mix(w, 0.965 + 0.022 * band(t, 9, 0.5, S + 18), smooth(0.70, 0.90, y) * 0.80) - (0.045 + 0.03 * band(t, 13, 0.5, S + 19)) * smooth(0.80 + 0.12 * band(t, 5, 0.5, S + 25), 1, y) ** 1.6;
      }
      // The two legs of an arch grow thick where they lean on one another, and are worn round on top.
      if (kind === "needle" && i >= LEGS) w *= (1 + 0.40 * smooth(0.30, 0.92, y)) * (1 - 0.30 * smooth(0.88, 1, y) ** 1.7);
      r[j * W + q] = w = Math.max(kind === "table" ? 0.6 : 0.1, w);
      if (w > most) most = w;
    }
    for (let j = WALL + 1; j <= ROWS; j++) r[j * W + q] = r[WALL * W + q] * (ROWS - j) / (ROWS - WALL);
    if (q % 8 === 7) yield;
  }
  return { cols: W, u, r, most, beds: P.beds, mark };
}

const done = new Map<string, Shape>(), begun = new Map<string, Generator<void, Shape>>();
/** Goes on with a form until a time (ms, like performance.now()). The form, once it is done. */
export function growShape(kind: RockKind, i: number, until: number): Shape | null {
  const key = kind + i, ready = done.get(key);
  if (ready) return ready;
  let work = begun.get(key);
  if (!work) begun.set(key, work = carve(kind, i));
  do {
    const step = work.next();
    if (step.done) { done.set(key, step.value); begun.delete(key); return step.value; }
  } while (performance.now() < until);
  return null;
}
/** A form, worked out now if it was not known yet. */
export const shapeOf = (kind: RockKind, i: number): Shape => done.get(kind + i) ?? growShape(kind, i, Infinity)!;

/** The row (with a fraction) at a share of the height. */
export function rowAt(s: Shape, u: number): number {
  if (u <= 0) return 0;
  if (u >= 1) return WALL;
  let a = 0, b = WALL;
  while (b - a > 1) { const m = (a + b) >> 1; if (s.u[m] <= u) a = m; else b = m; }
  return a + (u - s.u[a]) / (s.u[b] - s.u[a] || 1);
}
/** Reach of a form in a direction (0 to 1 all round) at a share of its height. */
export function reachIn(s: Shape, round: number, u: number): number {
  const v = rowAt(s, u), j = Math.min(WALL - 1, Math.floor(v)), f = v - j, x = (round - Math.floor(round)) * s.cols, i = Math.floor(x) % s.cols, g = x - Math.floor(x), i1 = (i + 1) % s.cols, o = j * s.cols, p = o + s.cols;
  return (s.r[o + i] * (1 - g) + s.r[o + i1] * g) * (1 - f) + (s.r[p + i] * (1 - g) + s.r[p + i1] * g) * f;
}

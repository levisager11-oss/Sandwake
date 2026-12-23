// The rock islands in the dune sea: giant lone cliffs, forests of needles, and stranded wrecks.
// Plain functions of the place, like the dunes. What is drawn is built from the same `reach` and
// `bones` that stop the aircraft, so that what looks like rock is rock.
import { height } from "./dunes";
import { noise, rand2 } from "./noise";

export type RockKind = "cliff" | "needle" | "table";
export interface Rock {
  kind: RockKind;
  /** Middle of its foot. */
  x: number; z: number;
  /** Lowest point of its foot, a little under the sand, and its top. */
  foot: number; top: number;
  /** Half its width in the middle of its height. */
  r: number;
  /** How far the top stands off to one side. */
  leanX: number; leanZ: number;
  /** Longer than wide, and in which direction. */
  long: number; turn: number;
  seed: number;
}
/** A straight piece of a wreck: a beam from one point to the other. */
export interface Bone { ax: number; ay: number; az: number; bx: number; by: number; bz: number; r: number }
export interface Wreck { x: number; z: number; y: number; heading: number; length: number; width: number; bones: Bone[]; seed: number }
export interface Island { kind: "cliff" | "needles" | "wreck"; x: number; z: number; size: number; rocks: Rock[]; wreck: Wreck | null }

/** One island at most stands in each square of this size (m). */
export const CELL = 2400;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** How many forms there are of each kind. The whole part of a rock's seed picks one, the rest turns it. */
export const FORMS: Record<RockKind, number> = { cliff: 9, needle: 10, table: 1 };
export const formOf = (k: Rock): number => Math.floor(k.seed) % FORMS[k.kind];
/** How far a rock's form is turned round before it is stretched (radians). */
export const spinOf = (k: Rock): number => (k.seed - Math.floor(k.seed)) * TAU;

/** A narrow cut wherever smooth noise changes its sign: 1 in the middle of it, 0 between two of them. */
const cut = (n: number, narrow: number): number => { const q = 1 - Math.min(1, Math.abs(n) * narrow); return q * q; };
/** A row of flat pieces side by side, each standing out by its own amount (-0.5 to 0.5), with short steps between. */
function panels(at: number, round: number, seed: number, edge: number): number {
  const i = Math.floor(at), a = rand2((i % round + round) % round, seed, 15), into = at - i;
  return into < edge ? a - 0.5 : mix(a, rand2(((i + 1) % round + round) % round, seed, 15), smooth(edge, 1, into)) - 0.5;
}

/** The same, but in every tier of rock (`h` counts them) other pieces, shifted against those below. */
function tiers(at: number, round: number, h: number, seed: number, edge: number): number {
  const n = Math.floor(h), into = h - n, here = panels(at + rand2(n, seed, 98), round, seed + n, edge);
  return into < 0.84 ? here : mix(here, panels(at + rand2(n + 1, seed, 98), round, seed + n + 1, edge), smooth(0.84, 1, into));
}

/** Rock breaks along planes: a ring of flat faces (direction and distance of each), kept once worked out. */
const prisms = new Map<number, Float64Array>();
function prism(seed: number, faces: number, uneven: number): Float64Array {
  let p = prisms.get(seed);
  if (!p) {
    p = new Float64Array(faces * 3);
    for (let k = 0; k < faces; k++) {
      const a = (k + 0.62 * (rand2(k, seed, 92) - 0.5)) / faces * TAU;
      p[k * 3] = Math.cos(a); p[k * 3 + 1] = Math.sin(a); p[k * 3 + 2] = 1 + uneven * (rand2(k, seed, 93) - 0.5);
    }
    prisms.set(seed, p);
  }
  return p;
}
/** How far such a ring reaches in a direction; its corners are worn off over `worn`. */
function ring(p: Float64Array, c: number, s: number, worn: number): number {
  let a = 9, b = 9;
  for (let k = 0; k < p.length; k += 3) {
    const d = c * p[k] + s * p[k + 1];
    if (d < 0.1) continue;
    const r = p[k + 2] / d;
    if (r < a) { b = a; a = r; } else if (r < b) b = r;
  }
  const q = worn - (b - a);
  return q > 0 ? a - q * q / (4 * worn) : a;
}

/** How far the wall of a cliff has stepped back at the start of each tier. */
const steps: Float64Array[] = [];
function stepsOf(i: number): Float64Array {
  const out = new Float64Array(12);
  for (let q = 1; q < 12; q++) out[q] = out[q - 1] + 0.015 + 0.13 * rand2(q, i, 97) ** 2.2;
  return out;
}

/** One block of a needle: its own turn, size and place on the pile. */
function block(i: number, n: number, c: number, s: number): number {
  const seed = i * 40 + n, a = (rand2(n, i, 94) - 0.5) * 1.1, ca = Math.cos(a), sa = Math.sin(a), side = rand2(n, i, 95) * TAU;
  return ring(prism(2000 + i * 3 + n % 3, 6, 0.34), c * ca + s * sa, s * ca - c * sa, 0.12) * (0.86 + 0.24 * rand2(seed, 1, 96)) + (c * Math.cos(side) + s * Math.sin(side)) * 0.13 * rand2(seed, 2, 96);
}

/**
 * The bare form of a rock with radius 1 and height 1: how far it reaches from its axis in the
 * direction (c, s) at a share of its height. Real rocks are this form, turned, stretched and made
 * larger, and nothing else. So a form can be painted once and stand in many places.
 */
export function form(kind: RockKind, i: number, c: number, s: number, u: number): number {
  const round = Math.atan2(s, c) / TAU + 0.5;
  if (kind === "table") {
    // A landing table: a flat top on a drawn-in neck of jointed stone.
    const lobes = noise(c * 1.3 + 4, s * 1.3, 11) * 0.55 + noise(c * 3.1, s * 3.1 + 4, 12) * 0.25;
    const neck = mix(1.24, 0.76, smooth(0, 0.46, u) ** 0.8), calm = 0.25 + 0.75 * smooth(0.1, 0.42, u), cap = smooth(0.52, 0.8, u), tier = u * 6 + 0.3 * noise(c, s, 14);
    const rough = tiers(round * 13 + 0.2 * noise(c * 2, s * 2, 14), 13, tier, 0, 0.8) * 0.13 - cut(noise(c * 3.4 + 9, s * 3.4 + u * 0.4, 16), 3.5) * 0.07;
    return mix(neck * ring(prism(3000, 8, 0.2), c, s, 0.08) * 0.95 + lobes * 0.14 + rough * calm, ring(prism(3001, 11, 0.09), c, s, 0.06) * 0.955 + lobes * 0.05 + rough * 0.42 * (1 - 0.6 * smooth(0.9, 1, u)), cap) - 0.02 * smooth(0.965, 1, u);
  }
  const dice = (n: number): number => rand2(i, n, 91);
  if (kind === "needle") {
    // A tower of stacked blocks: some end in a thin point, some carry a heavy head.
    const waist = 0.6 + 0.2 * dice(1), head = 0.42 * dice(2) ** 1.6, at = 0.55 + 0.25 * dice(3), top = 0.24 + 0.22 * dice(4);
    const w = mix(1.45, waist, smooth(-0.04, 0.27, u) ** 0.75) + head * smooth(at - 0.2, at, u) - top * smooth(at + 0.05, 1.02, u) ** 1.3 - 0.06 * u;
    const h = u * (5 + 4 * dice(5)) + 0.9 * noise(u * 2.3 + i * 3.7, i, 13) + 0.35 * noise(c * 0.8, s * 0.8 + i, 14), n = Math.floor(h), into = h - n;
    let b = block(i, n, c, s);
    if (into > 0.9) b = mix(b, block(i, n + 1, c, s), smooth(0.9, 1, into));
    // Worn joints between the blocks, and a crack or two from top to bottom.
    b -= Math.abs(into * 2 - 1) ** 9 * (0.03 + 0.11 * rand2(Math.floor(h + 0.5), i, 18));
    b += tiers(round * 11 + 0.3 * noise(c * 2, s * 2 + i, 14), 11, h, i * 9, 0.75) * 0.09 - cut(noise(c * 1.9 + i * 3, s * 1.9 + u * 0.5, 16), 4) * 0.12;
    return Math.max(0.16, w * b);
  }
  // A cliff: sheer flat faces cut by joints and gullies, in a few tiers, over a skirt of fallen stone.
  const body = ring(prism(1000 + i, 6 + i % 3, 0.42), c, s, 0.09) * 0.93 + noise(c * 1.7 + i * 7.3, s * 1.7, 11) * 0.09;
  const foot = 0.17 + 0.11 * dice(6) + 0.075 * noise(c * 1.9 + i, s * 1.9, 19) + 0.035 * noise(c * 6, s * 6 + i, 23), wall = smooth(foot * 0.84, foot * 1.05, u);
  let w = body - 0.05 * u;
  if (wall > 0) {
    // Tiers of hard rock with a softer band under each, where the wall steps back.
    const h = u * (3.1 + 1.7 * dice(1)) + 0.5 * noise(u * 1.7 + i * 3.7, i, 13) + 0.09 * noise(c * 2.2 + i, s * 2.2, 14), n = Math.max(0, Math.floor(h)), into = h - n;
    const back = steps[i] ??= stepsOf(i), stepped = back[n] + smooth(0.87, 1, into) * (back[n + 1] - back[n]);
    // Pillars side by side, broad ones that run through and narrow ones that end with their tier.
    const slant = 0.25 * noise(c * 2 + i, s * 2 + u * 0.6, 24);
    const broad = panels(round * 14 + slant, 14, i * 31, 0.84) * 0.15, small = tiers(round * 47 + slant * 2.6, 47, h, i * 31 + 7, 0.68) * 0.045;
    const gully = cut(noise(c * 2.3 + i * 3, s * 2.3 + u * 0.2, 16), 4.2) * (0.05 + 0.2 * u);
    w += wall * (broad + small - gully - stepped - 0.026 * smooth(0.72, 0.8, into) * (1 - smooth(0.86, 0.94, into)));
  }
  w -= 0.035 * smooth(0.965, 1, u);
  if (u < foot) {
    // The skirt: steepest at the wall, in broad fans, strewn with great blocks.
    const q = 1 - u / foot, fan = noise(c * 3.1 + i, s * 3.1, 25);
    w += (0.56 + 0.13 * fan) * q ** 1.35 + 0.022 * smooth(0.1, 0.35, noise(c * 17 + i, s * 17 + u * 12, 21) + 0.5 * noise(c * 11, s * 11 + u * 26, 22)) * smooth(0, 0.2, q);
  }
  return Math.max(0.3, w);
}

/** How far a rock reaches from its axis, at an angle and a share of its height (0 foot, 1 top). */
export function reach(k: Rock, angle: number, u: number): number {
  const a = angle - k.turn, x = Math.cos(a) / k.long, z = Math.sin(a), l = Math.sqrt(x * x + z * z);
  const p = spinOf(k), cp = Math.cos(p), sp = Math.sin(p);
  return k.r / l * form(k.kind, formOf(k), (x * cp + z * sp) / l, (z * cp - x * sp) / l, u);
}

/** Puts a rock on the sand: its foot under the lowest sand all round, its top `tall` over the middling sand. */
function stand(k: Rock, tall: number): Rock {
  let low = height(k.x, k.z), sum = low;
  const N = 12;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, r = reach(k, a, 0), h = height(k.x + Math.cos(a) * r, k.z + Math.sin(a) * r);
    low = Math.min(low, h, height(k.x + Math.cos(a) * r * 0.55, k.z + Math.sin(a) * r * 0.55));
    sum += h;
  }
  k.foot = low - 3; k.top = Math.max(k.foot, sum / (N + 1) - 14) + tall;
  return k;
}

function cliff(x: number, z: number, seed: number): Rock {
  // Every third is a slim butte, the others are broad table mountains.
  const slim = rand2(x, z, 20) < 0.36, r = slim ? 78 + 50 * rand2(x, z, 21) : 135 + 145 * rand2(x, z, 21), tall = 250 + 210 * rand2(x, z, 22);
  return stand({ kind: "cliff", x, z, foot: 0, top: 0, r, leanX: 0, leanZ: 0, long: 1 + (slim ? 0.5 : 0.85) * rand2(x, z, 35), turn: TAU * rand2(x, z, 24), seed }, tall);
}
/** (Not on the sand yet: `stand` does that.) */
function needle(x: number, z: number, seed: number): Rock {
  const r = 9 + 15 * rand2(x, z, 25) ** 1.6, tall = r * (6.5 + 4.5 * rand2(x, z, 26)), a = TAU * rand2(x, z, 27), l = tall * 0.12 * rand2(x, z, 28);
  return { kind: "needle", x, z, foot: 0, top: tall, r, leanX: Math.cos(a) * l, leanZ: Math.sin(a) * l, long: 1 + 0.35 * rand2(x, z, 29), turn: a, seed };
}
const grown = (x: number, z: number, seed: number): Rock => { const k = needle(x, z, seed); return stand(k, k.top); };
/** A landing table with a flat top `up` metres over the sand around it. */
export function table(x: number, z: number, up = 24, r = 34): Rock {
  let high = -Infinity;
  for (let i = 0; i < 12; i++) for (const q of [0, 0.6, 1.2]) high = Math.max(high, height(x + Math.cos(i * TAU / 12) * r * q, z + Math.sin(i * TAU / 12) * r * q));
  const k = stand({ kind: "table", x, z, foot: 0, top: 0, r, leanX: 0, leanZ: 0, long: 1, turn: 0, seed: rand2(Math.round(x), Math.round(z), 30) * 0.999 }, 0);
  k.top = high + up;
  return k;
}

/** The ribs, the keel and the spine of a stranded carrier, half sunk in the sand and leaning to one side. */
function wreckAt(x: number, z: number, seed: number): Wreck {
  const length = 230 + 130 * rand2(x, z, 41), width = 56 + 22 * rand2(x, z, 42), tilt = (rand2(x, z, 44) - 0.5) * 0.5;
  // It came to rest along the sand, not across a dune: of some directions the most even one.
  let heading = 0, y = 0, pitch = 0, least = Infinity;
  for (let i = 0; i < 9; i++) {
    const a = TAU * rand2(x, z, 43) + i * Math.PI / 9, sx = Math.sin(a), cz = -Math.cos(a), at = (l: number): number => height(x + sx * l * length, z + cz * l * length);
    const h = [at(-0.45), at(-0.22), at(0), at(0.22), at(0.45)], mean = (h[0] + h[1] + h[2] + h[3] + h[4]) / 5, rise = ((h[4] - h[0]) * 0.9 + (h[3] - h[1]) * 0.44) / (2 * (0.45 ** 2 + 0.22 ** 2)) / length / 2;
    let off = Math.abs(rise) * length * 0.35;
    h.forEach((v, j) => { off = Math.max(off, Math.abs(v - mean - rise * length * [-0.45, -0.22, 0, 0.22, 0.45][j])); });
    if (off < least) { least = off; heading = a; pitch = Math.max(-0.2, Math.min(0.2, rise)); y = mean; }
  }
  y -= width * 0.16;
  const sh = Math.sin(heading), ch = Math.cos(heading), st = Math.sin(tilt), ct = Math.cos(tilt), bones: Bone[] = [];
  /** From the wreck's own space (across, up, along) into the world. */
  const put = (a: number, u: number, l: number): [number, number, number] => { const q = a * ct - u * st, v = a * st + u * ct; return [x + ch * q + sh * l, y + v + pitch * l, z + sh * q - ch * l]; };
  const beam = (p: [number, number, number], q: [number, number, number], r: number): void => { bones.push({ ax: p[0], ay: p[1], az: p[2], bx: q[0], by: q[1], bz: q[2], r }); };
  const slim = (l: number): number => Math.sqrt(Math.max(0.05, 1 - (2 * l / length) ** 2 * 0.86));
  const RIBS = Math.round(length / 27);
  const upTo = (i: number, side: number): number => { const full = rand2(i, side + Math.floor(seed * 100), 45); return full < 0.24 ? 2 : full < 0.5 ? 4 : 6; };
  let crown: [number, number, number] | null = null;
  for (let i = 0; i <= RIBS; i++) {
    const l = (i / RIBS - 0.5) * length * 0.94, w = width * slim(l), next = (Math.min(RIBS, i + 1) / RIBS - 0.5) * length * 0.94;
    if (i < RIBS) beam(put(0, -w * 0.1, l), put(0, -width * slim(next) * 0.1, next), 2.6);
    let whole: [number, number, number] | null = null;
    for (const side of [-1, 1]) {
      // Each rib is an arc from the keel to over the middle; some have broken off on the way.
      const n = upTo(i, side);
      let last = put(0, -w * 0.1, l);
      for (let j = 1; j <= n; j++) {
        const a = j / 6 * Math.PI, p = put(side * Math.sin(a) * w * 0.5, (1 - Math.cos(a)) * w * 0.5 - w * 0.1, l + (j < 6 ? (rand2(i, j, 46) - 0.5) * 1.5 : 0));
        beam(last, p, 2.1 - 0.15 * j);
        last = p;
      }
      if (n === 6) whole = last;
    }
    // Where two neighbours still reach the top, a piece of the spine hangs between them.
    if (whole && crown) beam(crown, whole, 1.3);
    crown = whole;
  }
  // The stem rises in a long curve at one end and stands highest of all; at the other a stump is left.
  for (const [end, steps] of [[1, 4], [-1, 2]] as const) {
    let last = put(0, -width * slim(0.47 * length) * 0.1, end * 0.47 * length);
    for (let j = 1; j <= steps; j++) {
      const a = j / 5 * Math.PI / 2, p = put(0, -width * 0.04 + (1 - Math.cos(a)) * width * 0.95, end * (0.47 * length + Math.sin(a) * width * 0.62));
      beam(last, p, 2.5 - 0.3 * j);
      last = p;
    }
  }
  return { x, z, y, heading, length, width, bones, seed };
}

/** Squares that have to stay free, for instance around a start or a goal. */
export interface Clear { x: number; z: number; r: number }

function build(i: number, j: number): Island | null {
  const p = rand2(i, j, 51);
  if (p > 0.62) return null;
  // Of a few places the one with the lowest sand: rock stands in the valleys, not on a giant dune.
  let x = 0, z = 0, low = Infinity;
  for (let k = 0; k < 5; k++) {
    const a = (i + 0.24 + 0.52 * rand2(i, j * 5 + k, 52)) * CELL, b = (j + 0.24 + 0.52 * rand2(i * 5 + k, j, 53)) * CELL;
    const h = Math.max(height(a, b), height(a + 170, b), height(a - 170, b), height(a, b + 170), height(a, b - 170));
    if (h < low) { low = h; x = a; z = b; }
  }
  const seed = rand2(i, j, 54) * 60;
  if (p < 0.2) {
    const main = cliff(x, z, seed), rocks = [main];
    // Pieces that have come off it stand around.
    const n = Math.floor(rand2(i, j, 55) * 4);
    for (let k = 0; k < n; k++) {
      const a = TAU * rand2(i * 7 + k, j, 56), d = main.r * main.long * (1.9 + 0.9 * rand2(i, j * 7 + k, 57));
      rocks.push(grown(x + Math.cos(a) * d, z + Math.sin(a) * d, seed * 1.7 + k * 1.37 + 1));
    }
    return { kind: "cliff", x, z, size: main.r * main.long * 1.8, rocks, wreck: null };
  }
  if (p < 0.42) {
    const size = 260 + 220 * rand2(i, j, 58), rocks: Rock[] = [], want = 14 + Math.floor(12 * rand2(i, j, 59));
    for (let k = 0; k < want * 4 && rocks.length < want; k++) {
      const a = TAU * rand2(i * 31 + k, j, 60), d = size * Math.sqrt(rand2(i, j * 31 + k, 61)), nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d, one = needle(nx, nz, seed + k * 1.37);
      // Room for wings between any two of them.
      if (rocks.every((o) => Math.hypot(o.x - nx, o.z - nz) > (o.r + one.r) * 1.5 + 34)) rocks.push(stand(one, one.top));
    }
    return { kind: "needles", x, z, size: size + 30, rocks, wreck: null };
  }
  const w = wreckAt(x, z, seed);
  return { kind: "wreck", x, z, size: w.length * 0.6, rocks: [], wreck: w };
}

const kept = new Map<string, Island | null>();
/** The island in a square, or none. The ones asked for last are kept. */
export function islandIn(i: number, j: number): Island | null {
  const key = i + "," + j;
  let is = kept.get(key);
  if (is === undefined) {
    is = build(i, j);
    if (kept.size > 500) for (const old of kept.keys()) { kept.delete(old); break; }
  } else kept.delete(key);
  kept.set(key, is);
  return is;
}

/** All islands whose middle lies within `far` metres. */
export function islandsNear(x: number, z: number, far: number): Island[] {
  const out: Island[] = [];
  for (let i = Math.floor((x - far) / CELL); i <= Math.floor((x + far) / CELL); i++) for (let j = Math.floor((z - far) / CELL); j <= Math.floor((z + far) / CELL); j++) {
    const is = islandIn(i, j);
    if (is && Math.hypot(is.x - x, is.z - z) <= far) out.push(is);
  }
  return out;
}

/** The way out of the nearest rock: `d` is how far it is away (negative inside), n points out of it. */
export interface Near { d: number; nx: number; ny: number; nz: number; rock: Rock | null }

/** The outline of a rock near an angle, at one height: a few points of it, x and z in turn. */
const LINE = 7, line = new Float64Array(LINE * 2);
/** The nearest point of the outline, seen from (x, z) off the axis: how far, and the way out of the rock. */
let outX = 0, outZ = 0;
function toLine(k: Rock, x: number, z: number, angle: number, d: number, side: number, u: number): number {
  const w = Math.min(0.32, clamp(Math.abs(side) * 0.45, 2.5, 16) / Math.max(d, 1));
  let best = Infinity, bx = 0, bz = 0;
  for (let i = 0; i < LINE; i++) {
    const a = angle + (i - (LINE - 1) / 2) * w, r = i === (LINE - 1) / 2 ? d - side : reach(k, a, u);
    line[i * 2] = Math.cos(a) * r; line[i * 2 + 1] = Math.sin(a) * r;
    if (i === 0) continue;
    const ax = line[i * 2 - 2], az = line[i * 2 - 1], ex = line[i * 2] - ax, ez = line[i * 2 + 1] - az;
    const t = clamp(((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez + 1e-9), 0, 1), px = x - ax - ex * t, pz = z - az - ez * t, q = px * px + pz * pz;
    // Exactly on the outline there is no way to it: take the one square to it.
    if (q < best) { best = q; bx = px; bz = pz; if (q < 1e-6) { bx = ez; bz = -ex; if (side < 0) { bx = -bx; bz = -bz; } } }
  }
  const l = Math.hypot(bx, bz) || 1, f = side < 0 ? -1 / l : 1 / l;
  outX = bx * f; outZ = bz * f;
  return Math.sqrt(best) * (side < 0 ? -1 : 1);
}

export function nearRock(k: Rock, x: number, y: number, z: number, out: Near): void {
  const tall = k.top - k.foot, u = clamp((y - k.foot) / tall, 0, 1);
  const dx = x - k.x - k.leanX * u * u, dz = z - k.z - k.leanZ * u * u, d = Math.hypot(dx, dz);
  if (d > k.r * k.long * 2.6 + out.d) return;
  const angle = Math.atan2(dz, dx), over = y - k.top;
  let side = d - reach(k, angle, u), c = d > 1e-6 ? dx / d : 1, s = d > 1e-6 ? dz / d : 0;
  // (Nothing is nearer than a third of what it looks like straight in towards the axis.)
  if (over <= 0 && side * 0.33 > out.d) return;
  const rx = c, rz = s;
  // Close by, not straight in towards the axis but to the nearest piece of wall: whoever flies along
  // a cliff meets the side of the next buttress.
  if (side < k.r * 0.3 + 45 && d > 1e-6) { 
    side = toLine(k, dx, dz, angle, d, side, u);
    // From inside a little towards straight outwards, which is sure to lead out at some point.
    const lean = side < 0 ? 0.7 : 0, l = Math.hypot(outX + lean * rx, outZ + lean * rz) || 1;
    c = (outX + lean * rx) / l; s = (outZ + lean * rz) / l;
  }
  let far: number, nx = c, ny = 0, nz = s;
  if (over > 0) {
    if (side <= 0) { far = over; nx = 0; ny = 1; nz = 0; }
    else { far = Math.hypot(over, side); nx = c * side / far; nz = s * side / far; ny = over / far; }
  } else {
    // Slanting walls are nearer than they look from the side.
    // Looked at over a longer piece, so that a single ledge does not turn the way out downwards.
    const e = 0.07, hi = Math.min(1, u + e), lo = Math.max(0, u - e);
    const slope = clamp((reach(k, angle, hi) - reach(k, angle, lo)) / ((hi - lo) * tall), -1.1, 0.6) * Math.max(0, c * rx + s * rz), l = Math.hypot(1, slope);
    far = side / l; nx = c / l; nz = s / l; ny = -slope / l;
    if (side < 0 && -over < -far) { far = over; nx = 0; ny = 1; nz = 0; } // in the top: up is the short way out
  }
  if (far < out.d) { out.d = far; out.nx = nx; out.ny = ny; out.nz = nz; out.rock = k; }
}

export function nearBone(b: Bone, x: number, y: number, z: number, out: Near): void {
  const ux = b.bx - b.ax, uy = b.by - b.ay, uz = b.bz - b.az, l = ux * ux + uy * uy + uz * uz;
  const t = clamp(((x - b.ax) * ux + (y - b.ay) * uy + (z - b.az) * uz) / l, 0, 1);
  const dx = x - b.ax - ux * t, dy = y - b.ay - uy * t, dz = z - b.az - uz * t, d = Math.hypot(dx, dy, dz) || 1e-6;
  if (d - b.r < out.d) { out.d = d - b.r; out.nx = dx / d; out.ny = dy / d; out.nz = dz / d; out.rock = null; }
}

/** Nothing nearer than this is looked for (m). */
export const SIGHT = 120;

// The islands around the last square asked for: the flight asks for the same few all the time.
let atI = NaN, atJ = NaN, around: Island[] = [];
/** How far the nearest rock or beam is from a place, up to SIGHT. `extra` are rocks of the moment (the goal). */
export function nearest(x: number, y: number, z: number, out: Near, extra: readonly Rock[] = []): Near {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (i !== atI || j !== atJ) {
    atI = i; atJ = j; around = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const is = islandIn(a, b); if (is) around.push(is); }
  }
  out.d = SIGHT; out.nx = 0; out.ny = 1; out.nz = 0; out.rock = null;
  for (const is of around) {
    if (Math.hypot(is.x - x, is.z - z) > is.size * 1.6 + SIGHT + 60) continue;
    for (const k of is.rocks) nearRock(k, x, y, z, out);
    if (is.wreck) for (const b of is.wreck.bones) nearBone(b, x, y, z, out);
  }
  for (const k of extra) nearRock(k, x, y, z, out);
  return out;
}

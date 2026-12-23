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

/** Lowest sand around a foot of radius r: the rock begins under it everywhere. */
function footOf(x: number, z: number, r: number): number {
  let low = height(x, z);
  for (let i = 0; i < 8; i++) low = Math.min(low, height(x + Math.cos(i * TAU / 8) * r, z + Math.sin(i * TAU / 8) * r));
  return low - 3;
}

/**
 * How far a rock reaches from its axis, at an angle and a share of its height (0 foot, 1 top).
 * Harder and softer layers, gullies washed out from above, and a skirt of fallen stone at the foot.
 */
export function reach(k: Rock, angle: number, u: number): number {
  const c = Math.cos(angle), s = Math.sin(angle);
  const lobes = noise(c * 1.3 + k.seed, s * 1.3, 11) * 0.55 + noise(c * 3.1, s * 3.1 + k.seed, 12) * 0.22;
  const a = angle - k.turn, oval = 1 / Math.hypot(Math.cos(a) / k.long, Math.sin(a));
  if (k.kind === "table") {
    // A landing table: a flat top on a drawn-in neck.
    const neck = mix(1.5, 0.62, smooth(0, 0.55, u)), cap = smooth(0.62, 0.86, u);
    return k.r * mix(neck + lobes * 0.12, 1 + lobes * 0.05, cap);
  }
  if (k.kind === "needle") {
    const waist = 1.75 - 1.1 * smooth(0, 0.3, u) + 0.35 * smooth(0.5, 0.78, u) - 0.62 * smooth(0.84, 1, u);
    const layer = noise(u * 9 + k.seed, c * 0.6, 13) * 0.24;
    return k.r * oval * Math.max(0.12, waist + layer + lobes * 0.5);
  }
  const skirt = 0.72 * (1 - smooth(0, 0.24, u)) ** 1.6;
  const wall = smooth(0.2, 0.3, u);
  // Layers: each stands back or out a little, all round the rock at nearly the same height.
  const at = u * 8 + noise(c + k.seed, s, 14) * 0.35, i = Math.floor(at), into = at - i;
  const step = (n: number): number => rand2(n, Math.floor(k.seed * 100), 15) - 0.5;
  const layers = mix(step(i), step(i + 1), smooth(0.86, 1, into)) * 0.12;
  const gully = Math.abs(noise(c * 5 + k.seed, s * 5 + u * 0.35, 16)) * 0.34 + Math.abs(noise(c * 13, s * 13 + k.seed, 17)) * 0.1;
  return k.r * oval * Math.max(0.3, 1.02 - 0.1 * u + skirt + lobes * 0.6 + wall * (layers + 0.12 - gully) - 0.16 * smooth(0.93, 1, u));
}

function cliff(x: number, z: number, seed: number): Rock {
  const r = 130 + 170 * rand2(x, z, 21), tall = 230 + 230 * rand2(x, z, 22);
  const foot = footOf(x, z, r * 1.7);
  return { kind: "cliff", x, z, foot, top: foot + tall, r, leanX: 0, leanZ: 0, long: 1 + 0.9 * rand2(x, z, 23), turn: TAU * rand2(x, z, 24), seed };
}
function needle(x: number, z: number, seed: number): Rock {
  const r = 9 + 15 * rand2(x, z, 25) ** 1.6, tall = r * (6.5 + 4.5 * rand2(x, z, 26)), a = TAU * rand2(x, z, 27), l = tall * 0.12 * rand2(x, z, 28);
  const foot = footOf(x, z, r * 1.8);
  return { kind: "needle", x, z, foot, top: foot + tall, r, leanX: Math.cos(a) * l, leanZ: Math.sin(a) * l, long: 1 + 0.35 * rand2(x, z, 29), turn: a, seed };
}
/** A landing table with a flat top `up` metres over the sand around it. */
export function table(x: number, z: number, up = 24, r = 34): Rock {
  let high = -Infinity;
  for (let i = 0; i < 12; i++) for (const q of [0, 0.6, 1.2]) high = Math.max(high, height(x + Math.cos(i * TAU / 12) * r * q, z + Math.sin(i * TAU / 12) * r * q));
  return { kind: "table", x, z, foot: footOf(x, z, r * 1.5), top: high + up, r, leanX: 0, leanZ: 0, long: 1, turn: 0, seed: rand2(Math.round(x), Math.round(z), 30) * 50 };
}

/** The ribs and the keel of a stranded carrier, half sunk in the sand and leaning to one side. */
function wreckAt(x: number, z: number, seed: number): Wreck {
  const length = 190 + 110 * rand2(x, z, 41), width = 46 + 18 * rand2(x, z, 42), heading = TAU * rand2(x, z, 43), tilt = (rand2(x, z, 44) - 0.5) * 0.5;
  const y = height(x, z) - width * 0.16, sh = Math.sin(heading), ch = Math.cos(heading), st = Math.sin(tilt), ct = Math.cos(tilt), bones: Bone[] = [];
  /** From the wreck's own space (across, up, along) into the world. */
  const put = (a: number, u: number, l: number): [number, number, number] => { const q = a * ct - u * st, v = a * st + u * ct; return [x + ch * q + sh * l, y + v, z + sh * q - ch * l]; };
  const beam = (p: [number, number, number], q: [number, number, number], r: number): void => { bones.push({ ax: p[0], ay: p[1], az: p[2], bx: q[0], by: q[1], bz: q[2], r }); };
  const slim = (l: number): number => Math.sqrt(Math.max(0.05, 1 - (2 * l / length) ** 2 * 0.86));
  const RIBS = Math.round(length / 27);
  for (let i = 0; i <= RIBS; i++) {
    const l = (i / RIBS - 0.5) * length * 0.94, w = width * slim(l), next = (Math.min(RIBS, i + 1) / RIBS - 0.5) * length * 0.94;
    if (i < RIBS) beam(put(0, -w * 0.1, l), put(0, -width * slim(next) * 0.1, next), 2.6);
    for (const side of [-1, 1]) {
      // Each rib is an arc from the keel to over the middle; some have broken off on the way.
      const full = rand2(i, side + Math.floor(seed * 100), 45), upTo = full < 0.28 ? 2 : full < 0.55 ? 4 : 6;
      let last = put(0, -w * 0.1, l);
      for (let j = 1; j <= upTo; j++) {
        const a = j / 6 * Math.PI, p = put(side * Math.sin(a) * w * 0.5, (1 - Math.cos(a)) * w * 0.5 - w * 0.1, l + (rand2(i, j, 46) - 0.5) * 1.5);
        beam(last, p, 1.5 - 0.1 * j);
        last = p;
      }
    }
  }
  return { x, z, y, heading, length, width, bones, seed };
}

/** Squares that have to stay free, for instance around a start or a goal. */
export interface Clear { x: number; z: number; r: number }

function build(i: number, j: number): Island | null {
  const p = rand2(i, j, 51);
  if (p > 0.62) return null;
  const x = (i + 0.24 + 0.52 * rand2(i, j, 52)) * CELL, z = (j + 0.24 + 0.52 * rand2(i, j, 53)) * CELL, seed = rand2(i, j, 54) * 60;
  if (p < 0.2) {
    const main = cliff(x, z, seed), rocks = [main];
    // Pieces that have come off it stand around.
    const n = Math.floor(rand2(i, j, 55) * 4);
    for (let k = 0; k < n; k++) {
      const a = TAU * rand2(i * 7 + k, j, 56), d = main.r * main.long * (1.9 + 0.9 * rand2(i, j * 7 + k, 57));
      rocks.push(needle(x + Math.cos(a) * d, z + Math.sin(a) * d, seed + k + 1));
    }
    return { kind: "cliff", x, z, size: main.r * main.long * 1.8, rocks, wreck: null };
  }
  if (p < 0.42) {
    const size = 260 + 220 * rand2(i, j, 58), rocks: Rock[] = [], want = 14 + Math.floor(12 * rand2(i, j, 59));
    for (let k = 0; k < want * 4 && rocks.length < want; k++) {
      const a = TAU * rand2(i * 31 + k, j, 60), d = size * Math.sqrt(rand2(i, j * 31 + k, 61)), nx = x + Math.cos(a) * d, nz = z + Math.sin(a) * d, one = needle(nx, nz, seed + k * 0.77);
      // Room for wings between any two of them.
      if (rocks.every((o) => Math.hypot(o.x - nx, o.z - nz) > (o.r + one.r) * 1.5 + 34)) rocks.push(one);
    }
    return { kind: "needles", x, z, size: size + 30, rocks, wreck: null };
  }
  const w = wreckAt(x, z, seed);
  return { kind: "wreck", x, z, size: w.length * 0.6, rocks: [], wreck: w };
}

const kept = new Map<string, Island | null>();
/** The island in a square, or none. */
export function islandIn(i: number, j: number): Island | null {
  const key = i + "," + j;
  let is = kept.get(key);
  if (is === undefined) {
    if (kept.size > 400) kept.clear();
    kept.set(key, is = build(i, j));
  }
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

export function nearRock(k: Rock, x: number, y: number, z: number, out: Near): void {
  const tall = k.top - k.foot, u = clamp((y - k.foot) / tall, 0, 1);
  const dx = x - k.x - k.leanX * u * u, dz = z - k.z - k.leanZ * u * u, d = Math.hypot(dx, dz);
  if (d > k.r * k.long * 2.6 + out.d) return;
  const angle = Math.atan2(dz, dx), side = d - reach(k, angle, u), over = y - k.top;
  const c = d > 1e-6 ? dx / d : 1, s = d > 1e-6 ? dz / d : 0;
  let far: number, nx = c, ny = 0, nz = s;
  if (over > 0) {
    if (side <= 0) { far = over; nx = 0; ny = 1; nz = 0; }
    else { far = Math.hypot(over, side); nx = c * side / far; nz = s * side / far; ny = over / far; }
  } else {
    // Slanting walls are nearer than they look from the side.
    // Looked at over a longer piece, so that a single ledge does not turn the way out downwards.
    const e = 0.07, hi = Math.min(1, u + e), lo = Math.max(0, u - e);
    const slope = clamp((reach(k, angle, hi) - reach(k, angle, lo)) / ((hi - lo) * tall), -1.1, 0.6), l = Math.hypot(1, slope);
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

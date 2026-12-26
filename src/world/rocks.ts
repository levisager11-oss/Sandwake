// The rock islands in the dune sea: sandstone mountains half drowned in sand, the towers that are
// left of others, and stranded wrecks. Plain functions of the place, like the dunes. What is drawn
// is built from the same tables and `bones` that stop the aircraft, so that what looks like rock is rock.
import { height, WIND } from "./dunes";
import { atHome, crustAt, depthOf, SALT } from "./lands";
import { noise, rand2 } from "./noise";
import { rimAt } from "./stilts";
import { FORMS, LEGS, reachIn, ROWS, rowAt, shapeOf, WALL, type RockKind } from "./rockforms";

export { FORMS, type RockKind } from "./rockforms";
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
  /** Not rock at all but a round floor of boards on posts, where a haven stands in the salt (see stilts.ts). */
  timber?: true;
}
/** A straight piece of a wreck: a beam from one point to the other. */
export interface Bone { ax: number; ay: number; az: number; bx: number; by: number; bz: number; r: number; part: "rib" | "keel" | "spine" | "strake" }
export interface Wreck { x: number; z: number; y: number; heading: number; length: number; width: number; bones: Bone[]; seed: number }
export interface Island { kind: "cliff" | "needles" | "wreck"; x: number; z: number; size: number; rocks: Rock[]; wreck: Wreck | null }

/** One island at most stands in each square of this size (m). */
export const CELL = 2400;
const TAU = Math.PI * 2;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The whole part of a rock's seed picks its form, the rest turns it. */
export const formOf = (k: Rock): number => Math.floor(k.seed) % FORMS[k.kind];
/** How far a rock's form is turned round before it is stretched (radians). */
export const spinOf = (k: Rock): number => (k.seed - Math.floor(k.seed)) * TAU;

/** How far a rock reaches from its axis, at an angle and a share of its height (0 foot, 1 top). */
export function reach(k: Rock, angle: number, u: number): number {
  if (k.timber) return rimAt(angle - k.turn);
  const a = angle - k.turn, x = Math.cos(a) / k.long, z = Math.sin(a);
  return k.r / Math.sqrt(x * x + z * z) * reachIn(shapeOf(k.kind, formOf(k)), (Math.atan2(z, x) - spinOf(k)) / TAU, u);
}
/** No part of a rock is farther from its axis than this (m), its lean left out. */
export const widest = (k: Rock): number => k.r * k.long * shapeOf(k.kind, formOf(k)).most;

// --- Blown sand --------------------------------------------------------------------------------
// The wind drives the sand against the rock: high ramps on the side it comes from, low ones along
// the flanks, and a long tail in the lee. They are sand like any other: one can land on them.

export interface Drift { from: number; high: number; wide: number }
/** The ramp against a rock in one direction: where the wall begins, how high the sand lies there over
 * the open sand, and how far out it runs. */
export function driftAt(k: Rock, angle: number, out: Drift): Drift {
  const tall = k.top - k.foot, c = Math.cos(angle), s = Math.sin(angle), into = -(c * WIND.x + s * WIND.z);
  const size = k.kind === "cliff" ? Math.min(tall * 0.27, k.r * 0.46) : k.kind === "needle" ? Math.min(tall * 0.15, k.r * 0.62) : 7;
  const uneven = noise(c * 1.6 + k.seed * 3.1, s * 1.6 + k.seed, 71), rough = noise(c * 4.4 + k.seed, s * 4.4, 72);
  const front = smooth(-0.35, 0.9, into + 0.28 * uneven), lee = smooth(0.2, 0.95, -into);
  out.high = size * (0.12 + 0.80 * front + 0.20 * lee) * (1 + 0.30 * uneven + 0.16 * rough);
  out.wide = out.high * (3.1 + 2.6 * lee + 0.5 * uneven) + k.r * 0.10 + 5;
  // It does not follow every buttress: sand lies in the clefts between them.
  const u = clamp((k.kind === "table" ? 0.2 : 0.09) + out.high / tall * 0.5, 0.05, 0.4);
  let sum = 0, most = 0;
  for (let i = -2; i <= 2; i++) { const far = reach(k, angle + i * 0.075, u); sum += far; if (far > most) most = far; }
  out.from = 0.6 * most + 0.08 * sum;
  return out;
}
/** How high the ramp stands over the open sand, `off` metres before the wall (less than 0: in its clefts). */
export const rampAt = (d: Drift, off: number): number => { const t = 1 - off / d.wide; return t <= 0 ? 0 : d.high * Math.min(1.7, t * t); };
/** The sand that has gathered in and before a wreck: a low mound, its middle and how far it reaches in a direction. */
export function moundOf(w: Wreck): { x: number; z: number; high: number } { return { x: w.x - WIND.x * w.width * 0.20, z: w.z - WIND.z * w.width * 0.20, high: 3.2 + w.width * 0.045 }; }
export function moundWide(w: Wreck, angle: number): number {
  const c = Math.cos(angle) * Math.sin(w.heading) - Math.sin(angle) * Math.cos(w.heading), s = Math.sqrt(Math.max(0, 1 - c * c)), n = noise(Math.cos(angle) * 1.7 + w.seed, Math.sin(angle) * 1.7, 73);
  return (1 + 0.22 * n) / Math.hypot(c / (w.length * 0.58), s / (w.width * 0.86));
}
/** Height of a mound at a share of its width. */
export const moundAt = (high: number, share: number): number => share >= 1 ? 0 : high * (1 - share * share) ** 2;
/** The ramps round a rock, in ROUND directions: where the wall begins, how high the sand lies there and
 * how far it runs out, in turn. Worked out once; the picture and the ground one can touch are both read from it. */
export const ROUND = 64;
export interface Ramps { at: Float32Array; swept: number }
const ramps = new WeakMap<object, Ramps>(), blown: Drift = { from: 0, high: 0, wide: 0 };
export const rampsKnown = (k: Rock | Wreck): boolean => ramps.has(k);
export function rampsOf(k: Rock | Wreck): Ramps {
  let out = ramps.get(k);
  if (!out) {
    const at = new Float32Array(ROUND * 3), m = "bones" in k ? moundOf(k) : null;
    let swept = 0;
    const bare = !atHome(k.x, k.z) && height(k.x, k.z) < SALT + 0.05;
    for (let i = 0; i < ROUND && !("timber" in k); i++) { // (no sand lies round a table on stilts)
      const a = i / ROUND * TAU;
      // (Less than 0 high: not a ramp but the mound in a wreck, measured from its middle.)
      if (m) { blown.from = 0; blown.high = -m.high; blown.wide = moundWide(k as Wreck, a); } else driftAt(k as Rock, a, blown);
      // (No sand is blown up against rock that stands in the salt.)
      if (bare) { blown.high = 0; blown.wide = 0.1; }
      at[i * 3] = blown.from; at[i * 3 + 1] = blown.high; at[i * 3 + 2] = blown.wide;
      swept = Math.max(swept, blown.from + blown.wide);
    }
    ramps.set(k, out = { at, swept });
  }
  return out;
}
/** How high the blown sand of a rock or a wreck stands over the open sand; dx, dz from its axis (or the mound's middle). */
export function heapAt(k: Rock | Wreck, dx: number, dz: number): number {
  const d = Math.hypot(dx, dz), { at, swept } = rampsOf(k);
  if (d > swept || !swept) return 0;
  const x = (Math.atan2(dz, dx) / TAU + 1) * ROUND, i = Math.floor(x), f = x - i, a = i % ROUND * 3, b = (i + 1) % ROUND * 3;
  blown.from = at[a] + (at[b] - at[a]) * f; blown.high = at[a + 1] + (at[b + 1] - at[a + 1]) * f; blown.wide = at[a + 2] + (at[b + 2] - at[a + 2]) * f;
  return blown.high < 0 ? moundAt(-blown.high, d / blown.wide) : rampAt(blown, d - blown.from);
}

/** Puts a rock on the sand: its foot under the lowest sand all round, its top `tall` over the middling sand. */
function stand(k: Rock, tall: number): Rock {
  let low = height(k.x, k.z), sum = low;
  const N = 12, wide = k.r * 1.05, foot = k.r * 1.4;
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, q = Math.cos(a - k.turn) / k.long, r = wide / Math.hypot(q, Math.sin(a - k.turn)), h = height(k.x + Math.cos(a) * r, k.z + Math.sin(a) * r), f = r / wide * foot;
    low = Math.min(low, h, height(k.x + Math.cos(a) * f, k.z + Math.sin(a) * f));
    sum += h;
  }
  k.foot = low - 3; k.top = Math.max(k.foot + tall * 0.6, sum / (N + 1) - (k.kind === "cliff" ? 8 : 0) + tall);
  return k;
}

/** How far a rock stands out towards a direction at most, between two heights: a plane there does not touch it. */
function side(k: Rock, dir: number): number {
  let far = 0;
  for (let i = -4; i <= 4; i++) { const a = dir + i * 0.3; far = Math.max(far, Math.max(reach(k, a, 0.12), reach(k, a, 0.45)) * Math.cos(i * 0.3)); }
  return far + Math.max(0, k.leanX * Math.cos(dir) + k.leanZ * Math.sin(dir));
}
/** The free way between two rocks (m), a little less than the true one; negative when they have grown together. */
export function between(a: Rock, b: Rock): number {
  const dir = Math.atan2(b.z - a.z, b.x - a.x), d = Math.hypot(b.x - a.x, b.z - a.z), free = d - side(a, dir) - side(b, dir + Math.PI);
  if (free > 0) return free;
  const shut = d - reach(a, dir, 0.3) - reach(b, dir + Math.PI, 0.3);
  return Math.min(shut, 0);
}
/** Ways between two bodies are either wide enough for wings or plainly closed. */
const WAY = 50;
const fits = (k: Rock, others: readonly Rock[], way: number): boolean => others.every((o) => { const b = between(k, o); return b >= way || b < -0.12 * Math.min(k.r, o.r); });

/** A mountain range: a few bodies grown together, here and there a canyon between them. */
function massif(x: number, z: number, seed: number): Rock[] {
  const d = (n: number): number => rand2(Math.round(x), n, 26), rocks: Rock[] = [], axis = TAU * d(1), want = 2 + Math.floor(4.9 * Math.sqrt(d(2))), great = 170 + 85 * d(3);
  const body = (bx: number, bz: number, r: number, tall: number, n: number): Rock => stand({ kind: "cliff", x: bx, z: bz, foot: 0, top: 0, r, leanX: 0, leanZ: 0, long: 1.10 + 0.45 * d(n + 1), turn: axis + (d(n + 2) - 0.5) * 0.9, seed: (seed + n * 1.618) % 90 }, tall);
  rocks.push(body(x, z, great, clamp(great * (1.25 + 0.90 * d(5)), 245, 480), 10));
  const ends = [rocks[0], rocks[0]];
  for (let i = 1; i < want; i++) for (let t = 0; t < 4; t++) {
    const n = 20 + i * 40 + t * 9, to = (i + (d(6) < 0.5 ? 1 : 0)) % 2, from = d(n) < 0.8 ? ends[to] : rocks[Math.floor(d(n + 3) * rocks.length)], a = axis + (to ? Math.PI : 0) + (d(n + 4) - 0.5) * 1.1;
    const r = great * (0.42 + 0.48 * d(n + 5)), tall = clamp((rocks[0].top - rocks[0].foot) * (0.38 + 0.58 * d(n + 6)), 125, r * 2.3);
    const k = body(from.x + Math.cos(a) * 400, from.z + Math.sin(a) * 400, r, tall, n), open = d(n + 7) < 0.30;
    // Measured first, then moved to where it belongs.
    const off = open ? side(from, a) + side(k, a + Math.PI) + WAY + 6 + 38 * d(n + 8) : (reach(from, a, 0.3) + reach(k, a + Math.PI, 0.3)) - (0.20 + 0.32 * d(n + 8)) * r;
    k.x = from.x + Math.cos(a) * off; k.z = from.z + Math.sin(a) * off;
    if (Math.hypot(k.x - x, k.z - z) + r * k.long > 700 || !fits(stand(k, tall), rocks, WAY)) continue;
    rocks.push(k); ends[to] = k;
    break;
  }
  return rocks;
}
/** (Not on the sand yet: `stand` does that.) */
function needle(x: number, z: number, seed: number, turn: number, share: number): Rock {
  const d = (n: number): number => rand2(Math.round(x * 8), Math.round(z * 8), 25 + n), fin = d(1) < 0.42, r = (fin ? 12 + 12 * d(2) : 14 + 17 * d(2) ** 1.4) * (0.8 + 0.3 * share);
  const tall = Math.max(38, r * (fin ? 4.4 + 3.6 * d(3) : 3.8 + 3.0 * d(3)) * (0.45 + 0.75 * share)), a = turn + (d(4) - 0.5) * 0.5, l = tall * (0.02 + 0.10 * d(5));
  return { kind: "needle", x, z, foot: 0, top: tall, r, leanX: Math.cos(turn + 1.2) * l, leanZ: Math.sin(turn + 1.2) * l, long: fin ? 1.7 + 0.9 * d(6) : 1 + 0.4 * d(6), turn: a, seed: Math.floor(seed) % LEGS + seed % 1 };
}
/** Two legs that lean on one another high up: an arch wide enough to fly through. */
function arch(x: number, z: number, seed: number): Rock[] {
  const d = (n: number): number => rand2(Math.round(x), n, 33), a = TAU * d(1), r = 15 + 5 * d(2), half = 45 + 14 * d(3), c = Math.cos(a), s = Math.sin(a);
  const leg = (way: number): Rock => stand({ kind: "needle", x: x + c * half * way, z: z + s * half * way, foot: 0, top: 0, r, leanX: -c * way * (half - r * 0.25), leanZ: -s * way * (half - r * 0.25), long: 1.25, turn: a + Math.PI / 2, seed: LEGS + (way > 0 ? 1 : 0) + seed % 1 }, 88 + 26 * d(4));
  const legs = [leg(-1), leg(1)], top = Math.max(legs[0].top, legs[1].top);
  for (const k of legs) k.top = top;
  return legs;
}
/** A landing table with a flat top `up` metres over the sand around it, ramps blown up against other rock included. */
export function table(x: number, z: number, up = 24, r = 34): Rock {
  let high = -Infinity;
  for (let i = 0; i < 12; i++) for (const q of [0, 0.6, 1.2]) { const a = x + Math.cos(i * TAU / 12) * r * q, b = z + Math.sin(i * TAU / 12) * r * q; high = Math.max(high, drifted(a, b, height(a, b))); }
  const k = stand({ kind: "table", x, z, foot: 0, top: 0, r, leanX: 0, leanZ: 0, long: 1, turn: 0, seed: rand2(Math.round(x), Math.round(z), 30) * FORMS.table * 0.999 }, 0);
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
  const beam = (p: [number, number, number], q: [number, number, number], r: number, part: Bone["part"] = "rib"): void => { bones.push({ ax: p[0], ay: p[1], az: p[2], bx: q[0], by: q[1], bz: q[2], r, part }); };
  const slim = (l: number): number => Math.sqrt(Math.max(0.05, 1 - (2 * l / length) ** 2 * 0.86));
  const RIBS = Math.round(length / 27);
  const upTo = (i: number, side: number): number => { const full = rand2(i, side + Math.floor(seed * 100), 45); return full < 0.24 ? 2 : full < 0.5 ? 4 : 6; };
  let crown: [number, number, number] | null = null;
  const joints: ([number, number, number] | null)[][] = [];
  for (let i = 0; i <= RIBS; i++) {
    // Each has settled in its own way: a little forwards, a little back.
    const sway = (rand2(i, 7, 46 + Math.floor(seed * 10)) - 0.5) * 0.30, kept: ([number, number, number] | null)[] = [];
    const l = (i / RIBS - 0.5) * length * 0.94, w = width * slim(l), next = (Math.min(RIBS, i + 1) / RIBS - 0.5) * length * 0.94;
    if (i < RIBS) beam(put(0, -w * 0.1, l), put(0, -width * slim(next) * 0.1, next), 2.6, "keel");
    let whole: [number, number, number] | null = null;
    for (const side of [-1, 1]) {
      // Each rib is an arc from the keel to over the middle; some have broken off on the way.
      const n = upTo(i, side);
      let last = put(0, -w * 0.1, l);
      for (let j = 1; j <= n; j++) {
        const a = j / 6 * Math.PI, p = put(side * Math.sin(a) * w * 0.5, (1 - Math.cos(a)) * w * 0.5 - w * 0.1, l + (j < 6 ? (rand2(i, j, 46) - 0.5) * 1.5 : 0) + sway * (1 - Math.cos(a)) * w * 0.5);
        beam(last, p, 2.1 - 0.15 * j);
        kept[(side < 0 ? 0 : 7) + j] = p;
        last = p;
      }
      if (n === 6) whole = last;
    }
    // Where two neighbours still reach the top, a piece of the spine hangs between them.
    if (whole && crown) beam(crown, whole, 1.3, "spine");
    crown = whole;
    joints.push(kept);
  }
  // Here and there the hull's planking still holds between two ribs, more of it low down.
  for (let i = 0; i < RIBS; i++) for (const side of [0, 7]) {
    if (rand2(i, side, 47 + Math.floor(seed * 10)) > 0.34) continue;
    for (let j = 1; j <= 4; j++) {
      const p = joints[i][side + j], q = joints[i + 1][side + j], p0 = joints[i][side + j - 1], q0 = joints[i + 1][side + j - 1];
      if (!p || !q) break;
      for (let k = 0; k < 3; k++) {
        const t = 1 - k / 3, up = rand2(i * 13 + j, side + k, 48);
        if ((k > 0 && (!p0 || !q0)) || up > 1.05 - j * 0.17) continue;
        const a: [number, number, number] = k ? [p0![0] + (p[0] - p0![0]) * t, p0![1] + (p[1] - p0![1]) * t, p0![2] + (p[2] - p0![2]) * t] : p, b: [number, number, number] = k ? [q0![0] + (q[0] - q0![0]) * t, q0![1] + (q[1] - q0![1]) * t, q0![2] + (q[2] - q0![2]) * t] : q;
        // Some have broken off on the way.
        const whole = up < 0.55 ? 1 : 0.3 + 0.5 * rand2(i * 7 + k, side + j, 49);
        beam(a, [a[0] + (b[0] - a[0]) * whole, a[1] + (b[1] - a[1]) * whole - (whole < 1 ? 0.8 : 0), a[2] + (b[2] - a[2]) * whole], 0.85, "strake");
      }
    }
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

/** Where the ground is looked at round a mesa: all of it has to be plateau. */
const RIMS = [0, 330, 620].flatMap((r) => Array.from({ length: r ? 12 : 1 }, (_, k) => [Math.cos(k * TAU / 12) * r, Math.sin(k * TAU / 12) * r] as const));
function build(i: number, j: number): Island | null {
  let p = rand2(i, j, 51);
  const mx = (i + 0.5) * CELL, mz = (j + 0.5) * CELL;
  if (p > 0.62) return null;
  const away = !atHome(mx, mz, CELL * 0.6), mesa = away && depthOf("canyon", mx, mz) > 3600, salty = away && !mesa;
  // On the plateau of the canyon some stand like the last of a layer that is gone, wide apart; never near a gorge.
  if (mesa) { if (p > 0.20) return null; p = p < 0.13 ? 0.1 : 0.3; }
  if (salty) {
    // In the other lands these do not stand. Only in the salt there are a few, alone on the wide plain.
    if (depthOf("salt", mx, mz) < 6000 || p > 0.055) return null;
    p = p < 0.022 ? 0.1 : 0.3;
  }
  // Of a few places the one with the lowest sand: rock stands in the valleys, not on a giant dune.
  let x = 0, z = 0, low = Infinity;
  for (let k = 0; k < 5; k++) {
    const a = (i + 0.24 + 0.52 * rand2(i, j * 5 + k, 52)) * CELL, b = (j + 0.24 + 0.52 * rand2(i * 5 + k, j, 53)) * CELL;
    // (In the salt the one with the most water round it, where one sees the rock twice.)
    const h = mesa ? RIMS.reduce((n, [u, v]) => n + (height(a + u, b + v) < 205 ? 1 : 0), 0) : salty ? -[[0, 0], [260, 0], [-260, 0], [0, 260], [0, -260]].reduce((n, [u, v]) => n + crustAt(a + u, b + v).water, 0) : Math.max(height(a, b), height(a + 170, b), height(a - 170, b), height(a, b + 170), height(a, b - 170));
    if (h < low) { low = h; x = a; z = b; }
  }
  if (mesa && low > 0) return null;
  const seed = rand2(i, j, 54) * 60, d = (n: number, s = 55): number => rand2(i * 31 + n, j * 7 - n, s);
  if (p < 0.2) {
    const rocks = massif(x, z, seed);
    // Towers that the wind has left standing before its walls, and now and then an arch.
    for (let t = 0, n = 0; t < 7 && n < 3; t++) {
      const by = rocks[Math.floor(d(t) * Math.min(rocks.length, 6)) % rocks.length], a = TAU * d(t, 56);
      if (by.kind !== "cliff") continue;
      const off = by.r * by.long * (1.35 + 0.9 * d(t, 57)), nx = by.x + Math.cos(a) * off, nz = by.z + Math.sin(a) * off;
      const some = d(t, 62) < 0.22 ? arch(nx, nz, seed + t) : [needle(nx, nz, seed * 1.7 + t * 1.37 + 1, by.turn, 0.5 + 0.6 * d(t, 63))].map((k) => stand(k, k.top));
      if (some.every((k) => fits(k, rocks, WAY))) { rocks.push(...some); n++; }
    }
    let size = 0;
    for (const k of rocks) size = Math.max(size, Math.hypot(k.x - x, k.z - z) + k.r * k.long);
    return { kind: "cliff", x, z, size, rocks, wreck: null };
  }
  if (p < 0.42) {
    // The remains of one mountain: they stand in rows along its old joints, highest in the middle.
    const size = 270 + 190 * d(1, 58), rocks: Rock[] = [], want = 9 + Math.floor(8 * d(1, 59)), main = TAU * d(1, 64), cm = Math.cos(main), sm = Math.sin(main);
    // Under some of them its stump is still there, worn down to a low back of rock.
    if (d(3, 65) < 0.72) { const r = size * (0.22 + 0.13 * d(4, 65)); rocks.push(stand({ kind: "cliff", x: x - cm * r * 0.4, z: z - sm * r * 0.4, foot: 0, top: 0, r, leanX: 0, leanZ: 0, long: 1.25 + 0.6 * d(5, 65), turn: main, seed: (seed * 1.3) % 90 }, 26 + 34 * d(6, 65))); }
    if (d(2, 65) < 0.45) { const legs = arch(x + cm * size * 0.62, z + sm * size * 0.62, seed); if (legs.every((k) => fits(k, rocks, WAY - 4))) rocks.push(...legs); }
    for (let k = 0; k < want * 6 && rocks.length < want; k++) {
      const row = Math.round((d(k, 60) - 0.5) * 2 * size / 115) * 115, along = (d(k, 61) - 0.5) * 2 * Math.sqrt(Math.max(0, size * size - row * row)), wob = (d(k, 66) - 0.5) * 26;
      const nx = x + cm * along - sm * (row + wob), nz = z + sm * along + cm * (row + wob), share = 1 - 0.75 * (along * along + row * row) / (size * size);
      const one = stand(needle(nx, nz, seed + k * 1.37, main, share), 0); one.top = one.foot + 3 + needle(nx, nz, seed + k * 1.37, main, share).top;
      if (!fits(one, rocks, WAY - 4)) continue;
      rocks.push(one);
      // Some have a lesser one leaning on them, grown together at the foot.
      if (d(k, 67) < 0.5 && rocks.length < want) {
        const a = main + (d(k, 68) < 0.5 ? 0 : Math.PI) + (d(k, 69) - 0.5) * 0.7, two = needle(nx + Math.cos(a), nz + Math.sin(a), seed + k * 2.11 + 3, main, share * (0.3 + 0.5 * d(k, 70)));
        const off = (reach(one, a, 0.25) + reach(two, a + Math.PI, 0.25)) * (0.62 + 0.16 * d(k, 72));
        two.x = nx + Math.cos(a) * off; two.z = nz + Math.sin(a) * off;
        // It leans towards the greater one.
        const l = Math.hypot(two.leanX, two.leanZ); two.leanX = -Math.cos(a) * l; two.leanZ = -Math.sin(a) * l;
        if (fits(stand(two, two.top), rocks, WAY - 4)) rocks.push(two);
      }
    }
    return { kind: "needles", x, z, size: size + 40, rocks, wreck: null };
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

// The nearest place on a rock is looked for on the very net of points from which it is drawn: first
// with wide steps from where one would guess, then closer, at last on the triangles themselves.
const m = [0, 0, 0, 0], at = [0, 0, 0], best = [0, 0, 0], cosines = new Map<number, Float64Array>();
/** Cosine and sine for each column of a net, in turn. */
function roundOf(cols: number): Float64Array {
  let c = cosines.get(cols);
  if (!c) { c = new Float64Array(cols * 2); for (let i = 0; i < cols; i++) { c[i * 2] = Math.cos(i / cols * TAU); c[i * 2 + 1] = Math.sin(i / cols * TAU); } cosines.set(cols, c); }
  return c;
}
/** Nearest point of a triangle to a point; keeps it in `best` if it is nearer than `least` (squared). */
function onTriangle(px: number, py: number, pz: number, a: number[], b: number[], c: number[], least: number): number {
  const abx = b[0] - a[0], aby = b[1] - a[1], abz = b[2] - a[2], acx = c[0] - a[0], acy = c[1] - a[1], acz = c[2] - a[2], apx = px - a[0], apy = py - a[1], apz = pz - a[2];
  const d1 = abx * apx + aby * apy + abz * apz, d2 = acx * apx + acy * apy + acz * apz;
  let v = 0, w = 0;
  if (!(d1 <= 0 && d2 <= 0)) {
    const bpx = px - b[0], bpy = py - b[1], bpz = pz - b[2], d3 = abx * bpx + aby * bpy + abz * bpz, d4 = acx * bpx + acy * bpy + acz * bpz;
    const cpx = px - c[0], cpy = py - c[1], cpz = pz - c[2], d5 = abx * cpx + aby * cpy + abz * cpz, d6 = acx * cpx + acy * cpy + acz * cpz;
    const vc = d1 * d4 - d3 * d2, vb = d5 * d2 - d1 * d6, va = d3 * d6 - d5 * d4;
    if (d3 >= 0 && d4 <= d3) v = 1;
    else if (vc <= 0 && d1 >= 0 && d3 <= 0) v = d1 / (d1 - d3);
    else if (d6 >= 0 && d5 <= d6) w = 1;
    else if (vb <= 0 && d2 >= 0 && d6 <= 0) w = d2 / (d2 - d6);
    else if (va <= 0 && d4 - d3 >= 0 && d5 - d6 >= 0) { w = (d4 - d3) / (d4 - d3 + (d5 - d6)); v = 1 - w; }
    else { const q = 1 / (va + vb + vc); v = vb * q; w = vc * q; }
  }
  const x = a[0] + abx * v + acx * w, y = a[1] + aby * v + acy * w, z = a[2] + abz * v + acz * w, q = (x - px) ** 2 + (y - py) ** 2 + (z - pz) ** 2;
  if (q >= least) return least;
  best[0] = x; best[1] = y; best[2] = z;
  return q;
}
const grid = Array.from({ length: 9 }, () => [0, 0, 0]);

export function nearRock(k: Rock, x: number, y: number, z: number, out: Near): void {
  if (k.timber) return; // (it belongs to its village: see `nearStilts` in havens.ts)
  const tall = k.top - k.foot, X = x - k.x, Z = z - k.z, Y = y - k.foot, shape = shapeOf(k.kind, formOf(k)), W = shape.cols, { r, u: rows } = shape;
  // Farther than what is known already, whatever its form.
  const wide = Math.hypot(X, Z) - k.r * k.long * shape.most - Math.hypot(k.leanX, k.leanZ), over = Y - tall;
  if (Math.max(wide, over) > out.d) return;
  const ct = Math.cos(k.turn), st = Math.sin(k.turn), p = spinOf(k), cp = Math.cos(p), sp = Math.sin(p), l = k.long, C = roundOf(W);
  m[0] = k.r * (ct * l * cp - st * sp); m[1] = k.r * (-ct * l * sp - st * cp); m[2] = k.r * (st * l * cp + ct * sp); m[3] = k.r * (-st * l * sp + ct * cp);
  const det = m[0] * m[3] - m[1] * m[2], share = clamp(Y / tall, 0, 1), dx = X - k.leanX * share * share, dz = Z - k.leanZ * share * share;
  const bx = (m[3] * dx - m[1] * dz) / det, bz = (m[0] * dz - m[2] * dx) / det, off = Math.hypot(bx, bz), round = Math.atan2(bz, bx) / TAU + 1;
  const here = reachIn(shape, round, share), inside = over < 0 && Y > 0 && off < here;
  const point = (i: number, j: number, to: number[]): void => {
    i = ((i % W) + W) % W;
    const q = r[j * W + i], c = C[i * 2] * q, s = C[i * 2 + 1] * q, v = rows[j];
    to[0] = m[0] * c + m[1] * s + k.leanX * v * v; to[1] = v * tall; to[2] = m[2] * c + m[3] * s + k.leanZ * v * v;
  };
  const far = (i: number, j: number): number => { point(i, j, at); return (at[0] - X) ** 2 + (at[1] - Y) ** 2 + (at[2] - Z) ** 2; };
  // Two guesses: straight in towards the axis, and straight down (or up) onto the round top.
  const i0 = Math.round(round * W) % W, j0 = Math.round(rowAt(shape, share));
  let j1 = ROWS; while (j1 > 0 && r[j1 * W + i0] < off) j1 -= 4;
  j1 = Math.max(0, j1);
  let bi = i0, bj = j0, least = far(i0, j0);
  const down = far(i0, j1); if (down < least) { least = down; bj = j1; }
  for (let step = 16; step >= 1; step >>= 1) for (let again = 0; again < 3; again++) {
    const ci = bi, cj = bj;
    for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
      const j = cj + b * step;
      if ((a === 0 && b === 0) || j < 0 || j > ROWS) continue;
      const q = far(ci + a * step, j);
      if (q < least) { least = q; bi = ci + a * step; bj = j; }
    }
    if (bi === ci && bj === cj) break;
  }
  for (let b = 0; b < 3; b++) for (let a = 0; a < 3; a++) point(bi + a - 1, clamp(bj + b - 1, 0, ROWS), grid[b * 3 + a]);
  least = Infinity;
  for (let b = 0; b < 2; b++) for (let a = 0; a < 2; a++) {
    const o = b * 3 + a;
    least = onTriangle(X, Y, Z, grid[o], grid[o + 3], grid[o + 1], least);
    least = onTriangle(X, Y, Z, grid[o + 1], grid[o + 3], grid[o + 4], least);
  }
  const d = Math.sqrt(least) * (inside ? -1 : 1);
  if (d >= out.d) return;
  let nx = X - best[0], ny = Y - best[1], nz = Z - best[2];
  const h = Math.hypot(dx, dz) || 1;
  if (inside) {
    // From inside a little towards straight outwards, which is sure to lead out at some point.
    // Deep inside, where only somebody looking ahead asks, straight outwards counts most.
    const n = Math.max(1e-6, -d), w = 0.45 + Math.max(0, n - 6) * 0.12; nx = -nx / n + dx / h * w; ny = -ny / n; nz = -nz / n + dz / h * w;
  } else if (d < 0.02) { nx = dx / h; nz = dz / h; ny = over > -0.05 ? 9 : 0; }
  const n = Math.hypot(nx, ny, nz) || 1;
  out.d = d; out.nx = nx / n; out.ny = ny / n; out.nz = nz / n; out.rock = k;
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
function look(x: number, z: number): readonly Island[] {
  const i = Math.floor(x / CELL), j = Math.floor(z / CELL);
  if (i !== atI || j !== atJ) {
    atI = i; atJ = j; around = [];
    for (let a = i - 1; a <= i + 1; a++) for (let b = j - 1; b <= j + 1; b++) { const is = islandIn(a, b); if (is) around.push(is); }
  }
  return around;
}
/** How far the nearest rock or beam is from a place, up to SIGHT. `extra` are rocks of the moment (the goal). */
export function nearest(x: number, y: number, z: number, out: Near, extra: readonly Rock[] = []): Near {
  out.d = SIGHT; out.nx = 0; out.ny = 1; out.nz = 0; out.rock = null;
  for (const is of look(x, z)) {
    if (Math.hypot(is.x - x, is.z - z) > is.size * 1.6 + SIGHT + 60) continue;
    const before = out.d;
    for (const k of is.rocks) nearRock(k, x, y, z, out);
    if (is.wreck) for (const b of is.wreck.bones) nearBone(b, x, y, z, out);
    if (is.kind === "cliff" && out.d < before && Math.abs(out.d) > 3) {
      // Close to the wall the normal is that of the wall. Whoever looks ahead, from afar or into the
      // rock, is shown the way round the nearer end of the whole range, and not into its next bay.
      const dx = x - is.x, dz = z - is.z, h = Math.hypot(dx, dz) || 1, w = Math.min(6, (Math.abs(out.d) - 3) * 1.2), l = Math.hypot(out.nx + dx / h * w, out.ny, out.nz + dz / h * w) || 1;
      out.nx = (out.nx + dx / h * w) / l; out.ny /= l; out.nz = (out.nz + dz / h * w) / l;
    }
  }
  for (const k of extra) nearRock(k, x, y, z, out);
  return out;
}

/** The sand at a place with what the wind has piled up against rock there. `sand`: `height(x, z)`. */
export function drifted(x: number, z: number, sand: number, extra: readonly Rock[] = []): number {
  let up = 0;
  for (const is of look(x, z)) if (Math.hypot(is.x - x, is.z - z) < is.size + 900) {
    for (const k of is.rocks) up = Math.max(up, heapAt(k, x - k.x, z - k.z));
    if (is.wreck) { const m = moundOf(is.wreck); up = Math.max(up, heapAt(is.wreck, x - m.x, z - m.z)); }
  }
  for (const k of extra) up = Math.max(up, heapAt(k, x - k.x, z - k.z));
  return sand + up;
}

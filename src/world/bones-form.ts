// The skeletons of the graveyard of whales: which lies where, how it came to rest, and from that every single bone, as numbers. A bone is either a rod that bends and grows
// thinner on its way (a rib, a jaw), or one of the bodies of bones-shape.ts, put somewhere, turned and stretched. Heights are those of the world; x and z are counted from the middle of the place.
import { SHAPES, type ShapeName } from "./bones-shape";
import { WIND } from "./dunes";
import { noise, rand2 } from "./noise";

const { abs, atan2, cos, hypot, max, min, PI, sin, sqrt } = Math, TAU = PI * 2;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
type Three = readonly [number, number, number];
const dot = (a: Three, b: Three): number => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a: Three, b: Three): Three => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Three): Three => { const l = hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, add = (a: Three, b: Three, k: number): Three => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k];
/** Turned round an axis (of length 1). */
export const spin = (v: Three, axis: Three, a: number): Three => { const c = cos(a), s = sin(a), k = dot(v, axis) * (1 - c), w = cross(axis, v); return [v[0] * c + w[0] * s + axis[0] * k, v[1] * c + w[1] * s + axis[1] * k, v[2] * c + w[2] * s + axis[2] * k]; };

/** Everything here is measured on the largest of them, which is so long (m); the others are smaller by their length. */
export const OLDEST = 180;
/** Ribs on a side, metres from one to the next, half as wide as they stand and as far as their tips are from the backbone; how thick the joints of the back are at the loins. */
export const RIBS = 14, STEP = 4.7, WIDE = 19.2, HIGH = 31, THICK = 2.3;
/** How wide and how long the ribs are from the first to the last, as shares of that. */
const WIDTHS = [0.85, 0.89, 0.93, 0.96, 0.98, 1, 1, 1, 1, 0.99, 0.97, 0.95, 0.94, 0.93], LONGS = [0.60, 0.78, 0.89, 0.96, 1, 1.02, 1, 1, 0.97, 0.93, 0.86, 0.76, 0.62, 0.46];
/** Joints: over the ribs, at the loins, in the tail. */
const JOINTS = [RIBS, 7, 14] as const;

/** Points of a rod: its middle (x, y, z), the way across it in which it is wide (x, y, z), half as wide, half as thick, and how much farther it stands out on the one side it is thick to. */
export const SIZE = 9;
export type Part = "rib" | "jaw" | "chip" | "iron" | "rope";
export interface Ball { x: number; y: number; z: number; r: number }
export interface Rod extends Ball { part: Part; at: Float64Array; n: number; /** Broken off at its beginning (1), at its end (2), at both. */ broken: number; dice: number }
export interface Block extends Ball { shape: ShapeName; o: Three; /** Its three ways, and how many metres one of its own is along each. */ x_: Three; y_: Three; z_: Three; size: Three; dice: number }
export interface Skeleton extends Ball { rods: Rod[]; blocks: Block[]; long: number; /** What of it can be run into lies no farther from its middle than `r`. */ dice: number }
/** Sand blown together: middle, how high, half its width across the wind, how far it reaches against the wind and with it. */
export interface Drift { x: number; z: number; high: number; wide: number; before: number; behind: number; /** Which way it points, if that is not the wind's (radians, as `atan2(z, x)`). */ way?: number }

/** One of them, as it came to rest. */
interface Whale {
  long: number;
  /** Where the middle of its chest lies, and which way its head points (as an aircraft's heading). */
  x: number; z: number; way: number;
  /** How it lies: 0 on its belly, PI on its back, half of that on its side. */
  roll: number;
  /** How far its backbone lies over the sand, in joints (less than 0: under it), or as many metres higher than the sand at its head, straight on. */
  up: number; level?: true;
  /** How its tail bends away (radians for its whole length). */
  bend: number;
  /** Its ribs, left and right, from the first to the last: W whole, 1 to 9 broken after so many tenths, a point: gone. Or how worn they are, 0 to 1. */
  ribs: readonly [string, string] | number;
  /** Its skull: where it lies from the middle of the place, which way it points, how it leans, how deep it has sunk (m). `half`: so much of its length is above the sand, the tip has gone under. */
  skull?: { x: number; z: number; way: number; lean?: number; nose?: number; sunk?: number };
  /** Its jaws, in the space of its skull (as if that were 46 m long): where the thick end lies, to its right and behind it, how far they point away from where it looks (radians), and how far they lean out of the level (1: they would stand upright on that end). What is left of one that has broken. */
  jaws?: readonly { side: number; back: number; turn: number; stands?: number; sunk?: number; left?: number }[];
  /** Joints that are no longer there, counted from the front. */
  lost?: readonly number[];
  /** How high the sand stands against its ribs on the side from which the wind blows, as a share of what is usual; and more of it elsewhere. */
  blown?: number; drifts?: readonly Drift[];
}
const WIND_ = [WIND.x, WIND.z] as const;
const deg = (a: number): number => a * PI / 180;
/** They lie in a hollow among high dunes, some eight kilometres from where the evening's free flight begins. The oldest lies in the middle on its back; the others have come to it and lie round it, their heads towards its own.
 * (tests/bones.test.ts asks the world whether all of that ground is still what it was, and far from everything else.) */
export const MIDDLE = { x: -3100, z: -36210 } as const;
/** The one on the crest lies apart from the others. */
export const HERALD = { x: -348, z: -222 } as const;
export const WHALES: readonly Whale[] = [
  // The oldest: one flies through its ribs from end to end. Its skull has come off and looks to the north, from where the sun shines here at noon: so light falls through the blowhole into its hall.
  { long: 180, x: 20, z: -22, way: deg(209), roll: PI, up: 0.15, bend: 0.75, ribs: ["WWWWW8WWWWW7W5", "W6WWWWWW3WWWWW"], lost: [2, 26], skull: { x: -56, z: 36, way: deg(8), nose: 0.02, sunk: 0.7 }, jaws: [{ side: 20, back: 16, turn: 0.04 }, { side: -23, back: 12, turn: -0.12, stands: 0.05, left: 0.56 }] },
  // On its belly, the backbone still aloft on its ribs; its tail has gone into the great dune.
  { long: 152, x: -124, z: -28, way: deg(118), roll: 0, up: 21.5, level: true, bend: -0.2, ribs: ["WWWWWWWW6WW9W5", "WWW8WWWWWWWW7W"], blown: 0.9, skull: { x: -80, z: -9, way: deg(98), lean: -0.10, sunk: 1.4 }, jaws: [{ side: -18, back: 14, turn: -0.16 }] },
  // On its back, and the southern dune has taken its tail.
  { long: 142, x: 8, z: 150, way: deg(-14), roll: PI - 0.22, up: 0.1, bend: 0.4, ribs: 0.42, skull: { x: 0, z: 94, way: deg(-38), lean: 0.5, sunk: 2.4 }, jaws: [{ side: 22, back: 10, turn: 0.3, sunk: 0.5 }] },
  // On its side: its ribs stand in a row like the arches of a cloister.
  { long: 134, x: -124, z: 104, way: deg(48), roll: deg(74), up: 0.8, bend: -0.5, ribs: 0.14, skull: { x: -88, z: 64, way: deg(28), lean: -0.25, sunk: 1.8 }, jaws: [{ side: 20, back: 6, turn: 0.4, sunk: 0.6 }] },
  // Nearly gone: only what stood highest looks out.
  { long: 118, x: -156, z: 40, way: deg(82), roll: deg(24), up: 0.85, bend: 0.3, ribs: 0.5, blown: 0.8 },
  { long: 124, x: 72, z: 94, way: deg(-62), roll: PI + 0.5, up: -0.3, bend: 0.5, ribs: 0.32, skull: { x: 24, z: 70, way: deg(-84), lean: 0.12, sunk: 2.2 } },
  // Towards the east, where the ground rises: on its side, its back to the sun.
  { long: 150, x: 108, z: 24, way: deg(-82), roll: deg(-76), up: 0.6, bend: -0.35, ribs: 0.2, skull: { x: 48, z: 20, way: deg(-106), lean: 0.1, sunk: 1.4 }, jaws: [{ side: -20, back: 12, turn: -0.2 }] },
  { long: 126, x: 118, z: -138, way: deg(224), roll: PI, up: -0.5, bend: -0.6, ribs: 0.72, skull: { x: 86, z: -104, way: deg(200), lean: -0.2, sunk: 2.8 } },
  { long: 140, x: -26, z: -144, way: deg(172), roll: deg(73), up: 0.7, bend: 0.4, ribs: 0.22, skull: { x: -32, z: -80, way: deg(188), lean: 0.2, sunk: 1.8 }, jaws: [{ side: 21, back: 13, turn: 0.15 }] },
  { long: 104, x: 42, z: -214, way: deg(190), roll: PI - 0.3, up: -0.1, bend: 0.8, ribs: 0.35, skull: { x: 38, z: -178, way: deg(170), sunk: 1.4 } },
  // One has gone up on the crest to the south-east. Whoever comes from there sees its ribs first, against the sky.
  { long: 132, x: 120, z: 136, way: deg(-52), roll: PI, up: -0.9, bend: -0.15, ribs: 0.3, blown: 0.5 },
  // In the west only the thorns of its back look out of the sand, a row of old stones.
  { long: 112, x: -214, z: 90, way: deg(64), roll: 0.06, up: 0.4, bend: 0.5, ribs: 1, blown: 0.6, skull: { x: -196, z: 76, way: deg(70), lean: 0.3, sunk: 3.8 } },
  // And one lies on the highest crest of all, over the slope that falls down to the others. Its ribs one sees from kilometres away, from every side, a few pale strokes against the sky; and whoever comes over that crest sees all the rest below at once.
  { long: 156, x: HERALD.x, z: HERALD.z, way: deg(12), roll: PI + 0.06, up: 0.1, bend: 0.25, ribs: ["8W.WWWW6WWWW.4", "WWW7WWWW.WWW63"], blown: 0.45 },
];
/** All sand that the wind has blown together: a long bank against the ribs of each, a tail behind each skull, and a bank along each tail. */
export function driftsOf(): Drift[] {
  const out: Drift[] = [], [wx, wz] = WIND_;
  WHALES.forEach((w, n) => {
    const k = w.long / OLDEST, f = [sin(w.way), -cos(w.way)], r = [cos(w.way), sin(w.way)], side = wx * r[0] + wz * r[1] > 0 ? -1 : 1, d = (q: number): number => rand2(n, q, 922), much = w.blown ?? 1, along = atan2(f[1], f[0]), lies = abs(cos(w.roll)) < 0.5 ? 0.55 : 1, off = side * (WIDE * 0.90 * lies + 1.5) * k;
    out.push({ x: w.x + r[0] * off + f[0] * 8 * k * (d(1) - 0.5), z: w.z + r[1] * off + f[1] * 8 * k * (d(1) - 0.5), high: 4.3 * k * much * (0.8 + 0.4 * d(2)), wide: 17 * k, before: (30 + 14 * d(3)) * k, behind: (30 + 14 * d(4)) * k, way: along });
    out.push({ x: w.x - r[0] * off * 0.8 - f[0] * 14 * k, z: w.z - r[1] * off * 0.8 - f[1] * 14 * k, high: 2.9 * k * much, wide: 13 * k, before: 22 * k, behind: 30 * k, way: along });
    const t = along + PI - w.bend * 0.4; if (!w.level) out.push({ x: w.x - f[0] * 56 * k + r[0] * side * 5 * k, z: w.z - f[1] * 56 * k + r[1] * side * 5 * k, high: 2.8 * k * much, wide: 11 * k, before: 26 * k, behind: 30 * k, way: t });
    if (w.skull) out.push({ x: w.skull.x + wx * 13 * k, z: w.skull.z + wz * 13 * k, high: 3.1 * k, wide: 15 * k, before: 15 * k, behind: 46 * k });
    out.push(...(w.drifts ?? []));
  });
  for (const s of [-1, 1]) out.push({ x: GATE.x + cos(GATE.way) * GATE.half * s + wx * 4, z: GATE.z + sin(GATE.way) * GATE.half * s + wz * 4, high: 2.2, wide: 7.5, before: 8, behind: 22 });
  return out;
}
/** Before the way in from the north two jaws stand upright, as wide apart as a haven's gate. Somebody has put them up: rope still hangs on them. Of what they belonged to nothing else is left. */
export const GATE = { x: 122, z: -262, way: deg(206), half: 17.6, high: 36 } as const;
/** And one more, alone, on the slope to the east, leaning like a tusk. */
const TUSK = { x: 236, z: -22, way: deg(-70), long: 38 } as const;

/** Heights of the open sand round the middle of the place. */
export type Sand = (x: number, z: number) => number;

function ballOf(at: Float64Array, n: number): Ball {
  let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (let k = 0; k < n; k++) { const o = k * SIZE; x0 = min(x0, at[o]); x1 = max(x1, at[o]); y0 = min(y0, at[o + 1]); y1 = max(y1, at[o + 1]); z0 = min(z0, at[o + 2]); z1 = max(z1, at[o + 2]); }
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2; let r = 0;
  for (let k = 0; k < n; k++) { const o = k * SIZE; r = max(r, hypot(at[o] - x, at[o + 1] - y, at[o + 2] - z) + max(at[o + 6], at[o + 7]) + abs(at[o + 8])); }
  return { x, y, z, r };
}
/** A rod through points that are told one after the other. */
export function rodOf(part: Part, n: number, f: (t: number) => { p: Three; u: Three; a: number; b: number; c?: number }, broken = 0, dice = 0): Rod {
  const at = new Float64Array(n * SIZE);
  for (let k = 0; k < n; k++) { const { p, u, a, b, c = 0 } = f(k / (n - 1)); at.set([p[0], p[1], p[2], u[0], u[1], u[2], a, b, c], k * SIZE); }
  return { part, at, n, broken, dice, ...ballOf(at, n) };
}
export function blockOf(shape: ShapeName, o: Three, x_: Three, y_: Three, z_: Three, size: Three, dice: number): Block {
  const s = SHAPES[shape], my = (s.y[0] + s.y[1]) / 2 * size[1], mz = (s.z[0] + s.z[1]) / 2 * size[2], m = add(add(o, y_, my), z_, mz);
  return { shape, o, x_, y_, z_, size, dice, x: m[0], y: m[1], z: m[2], r: hypot(s.x * size[0], (s.y[1] - s.y[0]) / 2 * size[1], (s.z[1] - s.z[0]) / 2 * size[2]) };
}

/** A rib as it grows out of the back, `t` from 0 to 1: how far it is to its side and how far towards the belly. (Out in a wide bow, then in again to its tip: two of them make a pointed arch.) */
export function ribAt(k: number, t: number): [number, number] {
  const w = WIDTHS[k] * WIDE, l = LONGS[k], x0 = 1.58 * THICK, end = 6.2 + (1 - l) * 13, u = 1 - t, b1 = 3 * u * u * t, b2 = 3 * u * t * t, b3 = t * t * t;
  return [u * u * u * x0 + b1 * w * 1.13 + b2 * w * 1.27 + b3 * end, u * u * u * 0.2 + b1 * -0.6 + b2 * HIGH * 0.74 * l + b3 * HIGH * l];
}

/** A jaw: how far it bows out of the straight line between its ends, as a share of its length; half its height and half its thickness, and the flange before its thick end. */
const JAW = 0.262 * OLDEST;
/** (Round at both ends, thickest where it turned in the skull.) */
const jawAt = (t: number): { bow: number; a: number; b: number; c: number } => { const e = sqrt(min(1, (t + 0.0015) / 0.022)) * sqrt(min(1, (1.002 - t) / 0.03)), j = jawBare(t); return { bow: j.bow, a: j.a * e, b: j.b * e, c: j.c * e }; };
const jawBare = (t: number): { bow: number; a: number; b: number; c: number } => ({ bow: 0.155 * (sin(PI * min(1, t * 1.02)) ** 0.85) * (1 - 0.25 * t) + 0.02 * t, a: 1.80 - 0.45 * sin(PI * t) + 0.75 * smooth(0.09, 0.02, t) - 0.45 * smooth(0.86, 1, t), b: 1.15 - 0.10 * t + 0.95 * smooth(0.08, 0.02, t), c: 1.9 * Math.exp(-(((t - 0.17) / 0.045) ** 2)) });
/** One jaw from its thick end `o` along `f`, bowing out towards `side`, scaled by `k`. */
const jaw = (o: Three, f: Three, side: Three, k: number, dice: number, left = 1): Rod => { const up = cross(f, side); return rodOf("jaw", 34, (s) => { const t = (s < 0.12 ? s * 0.4 : 0.048 + (s - 0.12) / 0.88 * 0.952) * left, j = jawAt(t), l = JAW * k; return { p: add(add(o, f, t * l), side, j.bow * l), u: up, a: j.a * k, b: j.b * k * (1 + 0.05 * noise(t * 5, dice * 40, 905)), c: j.c * k }; }, left < 1 ? 2 : 0, dice); };

/** A harpoon that sits in something: how long, how thick (m). And its rope, what is left of it: down to the sand in a bow, and on along it. */
function harpoon(rods: Rod[], sand: Sand, p: Three, way: Three, long: number, dice: number, rope: number): void {
  const d = unit(way), u = unit(cross(d, [0.3, 0.2, 0.9])), end = add(p, d, long);
  rods.push(rodOf("iron", 5, (t) => ({ p: add(add(p, d, long * t), [0, -1, 0], 0.012 * long * t * t), u, a: 0.066 + 0.036 * (t > 0.9 ? 1 : 0), b: 0.066 + 0.036 * (t > 0.9 ? 1 : 0) }), 0, dice));
  if (rope <= 0) return;
  const a = dice * TAU * 7, far = rope * 0.55, low: Three = [end[0] + cos(a) * far * 0.35, 0, end[2] + sin(a) * far * 0.35];
  rods.push(rodOf("rope", 15, (t) => {
    // (The first half hangs, the second lies.)
    const s = min(1, t * 1.7), on = max(0, t * 1.7 - 1), x = end[0] + (low[0] - end[0]) * s + cos(a + 1.1 * on) * far * on, z = end[2] + (low[2] - end[2]) * s + sin(a + 1.1 * on) * far * on, y = sand(x, z) + 0.02;
    return { p: [x, max(y, end[1] + (y - end[1]) * (1 - (1 - s) ** 1.6) - (1 - s) * s * 0.6), z], u: [0, 1, 0], a: 0.05, b: 0.05 };
  }, 0, dice));
}

/** All bones of one of them, in small steps. `sand`: with what has been blown together. */
export function* bonesOf(n: number, sand: Sand): Generator<undefined, Skeleton> {
  const w = WHALES[n], k = w.long / OLDEST, d = (a: number, b: number): number => rand2(a, b, 910 + n), rods: Rod[] = [], blocks: Block[] = [];
  const many = JOINTS[0] + JOINTS[1] + JOINTS[2], front = -RIBS * STEP / 2;
  // The way of its backbone over the ground, from the first joint to the last: straight as far as the ribs go, then bent.
  const line: { p: Three; to: Three; r: number }[] = [];
  let x = w.x + sin(w.way) * -front * k, z = w.z - cos(w.way) * -front * k, a = w.way + PI;
  const base = sand(w.x + sin(w.way) * -front * k, w.z - cos(w.way) * -front * k);
  for (let i = 0; i < many; i++) {
    const tail = max(0, i - RIBS) / (many - RIBS), r = THICK * k * (i < RIBS ? 0.84 + 0.16 * smooth(0, RIBS, i) : 1 - 0.80 * smooth(0.22, 1.05, tail)), step = STEP * k * (0.35 + 0.65 * r / THICK / k);
    if (i >= RIBS) a += w.bend / (many - RIBS);
    // (Under it the sand counts as far as two joints to both sides, or it would follow every ripple.)
    const s = sin(a), c = -cos(a), low = (sand(x, z) + sand(x + s * 6 * k, z + c * 6 * k) + sand(x - s * 6 * k, z - c * 6 * k)) / 3;
    line.push({ p: [x, w.level ? base + w.up - 0.35 * r * smooth(4, 0, i) - 0.0018 * (i * step) ** 2 * k : low + w.up * r, z], to: [s, 0, c], r });
    x += s * step; z += c * step;
  }
  yield;
  const up0: Three = [0, 1, 0], strings = typeof w.ribs === "number" ? null : w.ribs, worn = typeof w.ribs === "number" ? w.ribs : 0.1;
  const frames = line.map(({ p, to, r }, i) => {
    const q = line[min(many - 1, i + 1)].p, o = line[max(0, i - 1)].p, z_ = unit([q[0] - o[0], q[1] - o[1], q[2] - o[2]]), right = unit(cross(up0, z_)), over = cross(z_, right), c = cos(w.roll), s = sin(w.roll);
    void to; return { p, r, z_, y_: add([over[0] * c, over[1] * c, over[2] * c], right, s), x_: add([right[0] * c, right[1] * c, right[2] * c], over, -s) };
  });
  for (let i = 0; i < many; i++) {
    if (w.lost?.includes(i) || !w.level && i > RIBS && d(i, 1) < 0.10 * worn) continue;
    const { p, r, x_, y_, z_ } = frames[i], loose = (w.level ? 0.35 : 1) * (0.05 + 0.10 * d(i, 2) ** 3 * 4), t1 = (d(i, 3) - 0.5) * loose, t2 = (d(i, 4) - 0.5) * loose, t3 = (d(i, 5) - 0.5) * loose * 1.6;
    // Each has settled a little in its own way.
    const X = spin(spin(x_, z_, t3), y_, t1), Y0 = spin(spin(y_, z_, t3), x_, t2), Z = unit(cross(X, Y0)), Y = cross(Z, X);
    const o = add(add(p, x_, (d(i, 6) - 0.5) * 0.35 * r * loose * 6), y_, (d(i, 7) - 0.5) * 0.25 * r * loose * 6), shape: ShapeName = i < RIBS ? "chest" : i < RIBS + JOINTS[1] + 4 ? "loin" : "tail", long = STEP * k * (0.35 + 0.65 * r / THICK / k) * 0.86 / 1.68;
    // (Towards the tail its thorns and wings shrink faster than its drums.)
    const thin = 1 - 0.30 * smooth(RIBS + 5, RIBS + 11, i);
    blocks.push(blockOf(shape, o, X, Y, Z, [r * thin, r * (0.94 + 0.12 * d(i, 8)), max(long, r * 0.8)], d(i, 9)));
    // What is wholly under the sand is not there.
    const b = blocks[blocks.length - 1], s = SHAPES[shape]; let top = -1e9;
    for (let e = 0; e < 5; e++) { const q = e < 2 ? add(b.o, b.x_, (e ? 1 : -1) * s.x * b.size[0]) : e < 4 ? add(b.o, b.y_, (e === 2 ? s.y[1] : s.y[0]) * b.size[1]) : b.o; top = max(top, q[1] - sand(q[0], q[2])); }
    if (top < 0.9 * k && b.o[1] + r - sand(b.o[0], b.o[2]) < 0.1) blocks.pop();
  }
  yield;
  // Its ribs.
  const fallen: number[] = [];
  for (const side of [-1, 1]) for (let i = 0; i < RIBS; i++) {
    const { p, x_, y_, z_ } = frames[i], q = i * 2 + (side > 0 ? 1 : 0), sign = strings?.[side < 0 ? 0 : 1][i], luck = d(q, 20), left = sign ? sign === "W" ? 1 : sign === "." ? 0 : Number(sign) / 10 : luck < worn * 0.34 ? 0 : luck < worn * 0.9 ? 0.30 + 0.55 * d(q, 21) : 1;
    if (left <= 0) { if (!w.level) fallen.push(q); continue; }
    // They sweep back towards the tail, each has given way a little, and none is quite as its neighbour.
    const sweep = (3.4 + 4.4 * (d(q, 22) - 0.5) + 0.12 * (i - 6)) * k, sag = 1 + 0.055 * (d(q, 23) - 0.5), leans = (d(q, 24) - 0.5) * 0.12 * (w.level ? 0.4 : 1), wob = d(q, 25) * 50;
    const rib = rodOf("rib", max(6, Math.round(22 * left) + 1), (s) => {
      const t = s * left, [across, deep] = ribAt(i, t), e = 0.01, [a1, d1] = ribAt(i, min(1, t + e)), [a0, d0] = ribAt(i, max(0, t - e)), c = cos(leans), n0 = sin(leans);
      const X = (across * c - deep * n0) * sag * k, Y = (across * n0 + deep * c) * k, back = (sweep / k * t ** 1.4 + 0.45 * noise(t * 3 + wob, wob, 906) * t) * k;
      const tangent = unit(add(add([x_[0] * side * (a1 - a0), x_[1] * side * (a1 - a0), x_[2] * side * (a1 - a0)], y_, -(d1 - d0)), z_, 0.6 * (t + 0.05)));
      // Flat, its broad side along the body at first; it winds on its way down.
      const u = unit(add(z_, tangent, -dot(z_, tangent))), broad = 1.22 - 0.20 * smooth(0, 0.35, t) + 0.14 * smooth(0.5, 0.95, t) + 0.30 * smooth(0.05, 0, t), thick = 0.86 - 0.22 * smooth(0.25, 0.8, t) + 0.10 * smooth(0.85, 1, t) + 0.30 * smooth(0.06, 0, t);
      return { p: add(add(add(p, x_, side * X), y_, -Y), z_, back), u: spin(u, tangent, side * (0.25 - 0.75 * t)), a: broad * k * (1 + 0.06 * noise(t * 7, wob, 907)), b: thick * k * (1 + 0.07 * noise(t * 6 + 9, wob, 908)) };
    }, left < 1 ? 2 : 0, d(q, 26));
    // (Whatever has gone under with all its length is left out.)
    let out = 0; for (let e = 0; e < rib.n; e++) if (rib.at[e * SIZE + 1] + 0.3 * k > sand(rib.at[e * SIZE], rib.at[e * SIZE + 2])) out++;
    if (out > 1) rods.push(rib);
    // What broke off lies below.
    if (left < 1 && left > 0.3 && !w.level) fallen.push(q);
    if (i % 5 === 4) yield;
  }
  yield;
  // Those that have come down lie in the sand round it, half in it, bent as they grew.
  for (const q of fallen) {
    if (d(q, 30) > 0.80) continue;
    const i = q >> 1, side = q & 1 ? 1 : -1, l = line[i], out = (17 + 9 * d(q, 31)) * k * side, right: Three = [-l.to[2], 0, l.to[0]], at = [l.p[0] + right[0] * out + l.to[0] * 6 * k * (d(q, 32) - 0.5), l.p[2] + right[2] * out + l.to[2] * 6 * k * (d(q, 32) - 0.5)], way = d(q, 33) * TAU, cs = cos(way), sn = sin(way), from = 0.05 + 0.35 * d(q, 34), to = 0.75 + 0.25 * d(q, 35), sunk = (0.10 + 0.42 * d(q, 36)) * k, mid = ribAt(i, (from + to) / 2), tips = (d(q, 37) - 0.35) * 3.5 * k;
    rods.push(rodOf("rib", 15, (t) => {
      const [b0, b1] = ribAt(i, from + (to - from) * t), u0 = (b0 - mid[0]) * k, v0 = (b1 - mid[1]) * k, px = at[0] + u0 * cs - v0 * sn, pz = at[1] + u0 * sn + v0 * cs, y = sand(px, pz) - sunk + max(0, tips * (t - 0.55)) * 1.4 - 0.9 * k * smooth(0.12, 0, t);
      return { p: [px, y + 0.42 * k, pz], u: [0.15, 0.97, 0.18], a: 0.66 * k, b: (1.02 - 0.12 * t) * k };
    }, 1 + (d(q, 38) < 0.5 ? 2 : 0), d(q, 39)));
  }
  yield;
  if (w.skull) {
    const { x: sx, z: sz, way, lean = 0, nose = 0, sunk = 0 } = w.skull, f: Three = [sin(way), 0, -cos(way)], half = 20 * k, rise = (sand(sx + f[0] * half, sz + f[2] * half) - sand(sx - f[0] * half, sz - f[2] * half)) / (2 * half), y0 = (sand(sx, sz) + (sand(sx + f[0] * half, sz + f[2] * half) + sand(sx - f[0] * half, sz - f[2] * half)) / 2) / 2;
    const z_ = unit([-f[0], -(rise + nose), -f[2]]), right = unit(cross(up0, z_)), x_ = spin(right, z_, lean), y_ = cross(z_, x_);
    blocks.push(blockOf("skull", [sx, y0 - sunk * k - abs(lean) * 3 * k, sz], x_, y_, z_, [k, k, k], d(1, 60)));
  }
  for (const [q, j] of (w.jaws ?? []).entries()) {
    const h = w.skull!, way = h.way + j.turn, right = [cos(h.way), sin(h.way)], ahead = [sin(h.way), -cos(h.way)], jx = h.x + (right[0] * j.side - ahead[0] * j.back) * k, jz = h.z + (right[1] * j.side - ahead[1] * j.back) * k;
    const len = JAW * k, gx = jx + sin(way) * len, gz = jz - cos(way) * len, y0 = sand(jx, jz) - (j.sunk ?? 0.3) * k, y1 = sand(gx, gz) - 0.2 * k + (j.stands ?? 0) * len, f = unit([gx - jx, y1 - y0, gz - jz]), out = unit(cross(f, up0)), bow = Math.sign(j.side);
    rods.push(jaw([jx, y0 + 0.75 * k, jz], f, [out[0] * bow, 0.03, out[2] * bow], k, d(q, 61), j.left));
  }
  // Harpoons, older than anybody can say: in the skull, between the joints, in the sand.
  if (n === 0) {
    const s = blocks[blocks.length - 1], on = (px: number, py: number, pz: number): Three => add(add(add(s.o, s.x_, px), s.y_, py), s.z_, pz), way = (px: number, py: number, pz: number): Three => add(add([s.x_[0] * px, s.x_[1] * px, s.x_[2] * px], s.y_, py), s.z_, pz);
    harpoon(rods, sand, on(-4.4, 9.4, 14.2), way(-0.55, 0.75, 0.35), 8.6, 0.31, 17); harpoon(rods, sand, on(5.0, 9.6, 4.0), way(0.45, 0.80, -0.25), 7.4, 0.62, 13); harpoon(rods, sand, on(-2.5, 6.6, -9), way(-0.62, 0.62, -0.3), 6.2, 0.83, 0);
    for (const [i, side, r] of [[9, 1, 15], [17, -1, 11]] as const) { const { p, x_ } = frames[i]; harpoon(rods, sand, add(p, up0, 1.4), [x_[0] * side * 0.6, 0.85, x_[2] * side * 0.6 + 0.3], 7.2, d(i, 70), r); }
  } else if (n === 1 || n === 6 || n === 3) { const { p, y_ } = frames[n === 1 ? 8 : 5]; harpoon(rods, sand, add(p, y_, 1.2 * k), [y_[0] * 0.6 + 0.25, 0.7, y_[2] * 0.6 - 0.2], 6.4, d(2, 71), 12); }
  yield;
  return gather(rods, blocks, w.long, d(0, 99));
}
function gather(rods: Rod[], blocks: Block[], long: number, dice: number): Skeleton {
  const all: Ball[] = [...rods, ...blocks]; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9, z0 = 1e9, z1 = -1e9;
  for (const b of all) { x0 = min(x0, b.x - b.r); x1 = max(x1, b.x + b.r); y0 = min(y0, b.y - b.r); y1 = max(y1, b.y + b.r); z0 = min(z0, b.z - b.r); z1 = max(z1, b.z + b.r); }
  const x = (x0 + x1) / 2, y = (y0 + y1) / 2, z = (z0 + z1) / 2; let r = 0; for (const b of all) r = max(r, hypot(b.x - x, b.y - y, b.z - z) + b.r);
  return { rods, blocks, x, y, z, r, long, dice };
}

/** The gate, and the lone one: each like a skeleton of its own. */
export function gateOf(sand: Sand): Skeleton {
  const { x, z, way, half, high } = GATE, right: Three = [cos(way), 0, sin(way)], rods: Rod[] = [], k = 0.98;
  for (const side of [-1, 1] as const) {
    const fx = x + right[0] * side * half, fz = z + right[2] * side * half, y0 = sand(fx, fz) - 5.5, long = high + 5.5;
    // They bow outwards, and lean in to one another above.
    rods.push(rodOf("jaw", 28, (t) => { const j = jawAt(0.03 + t * 0.965), a = (0.02 + 0.93 * t ** 0.94) * PI / 2, off = side * (2.2 + (half - 2.2) * cos(a) ** 0.80 + 3.4 * sin(PI * min(1, t * 1.9)) * (1 - t)) , aft = 1.5 * side * t * t + 0.6 * sin(t * 4); return { p: [x + right[0] * off - right[2] * aft, y0 + long * sin(a) / sin(0.95 * PI / 2) * (side > 0 ? 0.965 : 1), z + right[2] * off + right[0] * aft], u: [-right[2], 0, right[0]], a: j.a * k * 1.1, b: j.b * k * 1.2, c: j.c * k * 0.7 }; }, 0, 0.3 + 0.4 * (side > 0 ? 1 : 0)));
  }
  // What once bound them together: turns of rope near the top, an end that hangs down, and one that reaches across no longer.
  const on = (s: number, t: number): Three => { const r = rods[s], q = t * (r.n - 1), i = min(r.n - 2, Math.floor(q)), g = q - i, a = i * SIZE, b = a + SIZE; return [r.at[a] + (r.at[b] - r.at[a]) * g, r.at[a + 1] + (r.at[b + 1] - r.at[a + 1]) * g, r.at[a + 2] + (r.at[b + 2] - r.at[a + 2]) * g]; };
  const ropes: Rod[] = [];
  for (const [s, t0] of [[0, 0.905], [1, 0.93], [0, 0.60]] as const) ropes.push(rodOf("rope", 40, (t) => { const c = on(s, t0 + 0.022 * t), a = t * TAU * 3.5, r = 1.02 - 0.2 * (t0 > 0.8 ? 1 : 0); return { p: [c[0] + right[0] * cos(a) * r * 1.05 - right[2] * sin(a) * r * 1.35, c[1] + 0.10 * sin(a * 2), c[2] + right[2] * cos(a) * r * 1.05 + right[0] * sin(a) * r * 1.35], u: [0, 1, 0], a: 0.085, b: 0.085 }; }, 0, 0.5));
  for (const [s, t0, long, swing] of [[0, 0.91, 13, 0.9], [1, 0.94, 6.5, -0.7], [0, 0.61, 9, 0.5]] as const) { const c = on(s, t0); ropes.push(rodOf("rope", 12, (t) => ({ p: [c[0] - right[2] * 1.2 + swing * sin(t * 2.2) * 0.8, c[1] - long * t, c[2] + right[0] * 1.2 + swing * t * t * 0.7], u: [1, 0, 0], a: 0.07, b: 0.07 }), 2, 0.7)); }
  rods.push(...ropes);
  harpoon(rods, sand, [x + 10, sand(x + 10, z + 21) - 0.8, z + 21], [0.3, 0.9, 0.35], 7.8, 0.15, 14);
  return gather(rods, [], 170, 0.5);
}
export function tuskOf(sand: Sand): Skeleton {
  const { x, z, way, long } = TUSK, f = unit([sin(way), 1.25, -cos(way)]), side = unit(cross(f, [0, 1, 0]));
  return gather([jaw([x, sand(x, z) - 6, z], f, cross(side, f), long / JAW * 1.05, 0.71)], [], 150, 0.8);
}
/** How many skeletons there are in all. */
export const MANY = WHALES.length + 2;

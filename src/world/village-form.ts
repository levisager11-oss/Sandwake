// The sunken village as plain numbers: a church without a roof whose arches still stand, a tower with its bell, a dozen houses along two lanes, a square
// with a basin, a quay, a vault for boats. All of its walls are of one kind: so long, so thick, with openings in them and with what time and the
// sea have taken from their tops. The picture, the walls one cannot walk through and the light inside are all worked out from here.
//
// In its own space: x to the right, y up from the level of the open sea, z to the back, towards the cliffs. It is built once; the four bays have it turned, or
// as in a mirror, and each has lost other stones.
import { BASIN } from "./bays";
import { noise, rand2 } from "./noise";

const { abs, atan2, cos, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
/** The lanes lie about so high (m), and one row of stones is so high. */
export const LANE = 0.62, COURSE = 0.27;

// --- Walls -------------------------------------------------------------------------------------------------------------------

/** An opening: its middle along the wall, half as wide as it is, from how high to how high. */
export interface Gap { at: number; half: number; low: number; high: number; /** With a square head, a round one, or round all over. */ kind: "square" | "arch" | "round" }
/** Something is missing from its top: where, how far to both sides, and down to where (m). */
export type Bite = readonly [number, number, number];
export interface Wall {
  /** Its middle line from end to end, half as thick as it is, how deep it reaches down. */
  ax: number; az: number; bx: number; bz: number; half: number; foot: number;
  /** How high it was: heights along it. */
  crest: readonly (readonly [number, number])[];
  gaps: readonly Gap[]; bites: readonly Bite[];
  /** How much its top has crumbled (m), a die, how much plaster is left on its inside, and which side that is (1: to the left of the way from a to b). */
  worn: number; dice: number; lime: number; inner: 1 | -1;
  /** It belongs to this: what stands far off is drawn without some of them. */
  of: "house" | "church" | "tower" | "low";
}
export const longOf = (w: Wall): number => hypot(w.bx - w.ax, w.bz - w.az);
/** How high it once was at a place along it. */
export function crestAt(w: Wall, t: number): number { const { crest } = w; let k = 1; while (k < crest.length - 1 && t > crest[k][0]) k++; const [t0, y0] = crest[k - 1], [t1, y1] = crest[k]; return mix(y0, y1, clamp((t - t0) / (t1 - t0 || 1), 0, 1)); }
/** How high its top is there now: where something is missing, in whole rows of stones. */
export function topAt(w: Wall, t: number): number {
  const was = crestAt(w, t); let y = was;
  for (const [at, half, to] of w.bites) { const q = abs(t - at) / half; if (q < 1) y = min(y, to + (y - to) * q ** 1.7); }
  y -= w.worn * max(0, 0.3 + noise(t * 0.62 + w.dice * 71, w.dice * 13, 521) + 0.6 * noise(t * 1.9 + w.dice * 31, w.dice * 17, 522));
  return was - y < 0.16 ? was : w.foot + max(1, floor((y - w.foot) / COURSE + 0.5)) * COURSE;
}
/** From where to where an opening goes at a place along the wall; null beside it. */
export function openAt(g: Gap, t: number): readonly [number, number] | null {
  const u = (t - g.at) / g.half; if (abs(u) >= 1) return null;
  const c = sqrt(1 - u * u) * g.half;
  if (g.kind === "round") { const mid = (g.low + g.high) / 2; return [mid - c, mid + c]; }
  return [g.low, g.kind === "arch" ? g.high - g.half + c : g.high];
}
/** Where a wall is cut into upright strips: at every edge of an opening, more closely under a round head, and elsewhere every `step` metres or so. */
export function cutsOf(w: Wall, step: number, round: number): number[] {
  const long = longOf(w), at = new Set<number>([0, long]);
  for (const g of w.gaps) if (g.kind === "square") { at.add(g.at - g.half); at.add(g.at + g.half); } else for (let k = 0; k <= round; k++) at.add(g.at - g.half * cos(k / round * PI));
  for (const [t] of w.crest) if (t > 0.05 && t < long - 0.05) at.add(t);
  const all = [...at].filter((t) => t >= 0 && t <= long).sort((a, b) => a - b), out: number[] = [all[0]];
  for (let k = 1; k < all.length; k++) {
    const from = out[out.length - 1], gap = all[k] - from; if (gap < 0.03) continue;
    const many = max(1, Math.round(gap / step)); for (let n = 1; n <= many; n++) out.push(from + gap * n / many);
  }
  return out;
}
/** What of a strip is stone, from below upwards, with its top at `top`. */
export function stoneIn(w: Wall, t: number, top: number): [number, number][] {
  let parts: [number, number][] = [[w.foot, top]];
  for (const g of w.gaps) { const o = openAt(g, t); if (!o) continue; parts = parts.flatMap(([a, b]): [number, number][] => o[1] <= a || o[0] >= b ? [[a, b]] : [[a, min(b, o[0])], [max(a, o[1]), b]].filter(([p, q]) => q - p > 0.02) as [number, number][]); }
  return parts;
}

// --- The church and its tower ----------------------------------------------------------------------------------------------------

/** The nave: its middle, half its inside along x and z, its walls, how high they and its gable are. */
export const NAVE = { x: 5, z: 15, a: 14, b: 4.8, wall: 0.45, eaves: 7.4, ridge: 13.0 } as const;
/** The round window in its gable: how high its middle is, how wide it is. */
export const ROSE = { y: 7.9, r: 2.0 } as const;
/** Arches of stone that stand across it and once bore the roof: where; the third has come down. */
export const ARCHES = [-3.4, 2.2, 7.8, 13.4] as const;
/** The tower: its middle, half its inside, half as thick as its walls are; the floor under the bell, the top of its walls and of its spire. */
export const TOWER = { x: -13.55, z: 15, in: 2.65, wall: 0.45, bell: 14.2, top: 20.4, spire: 34.5 } as const;
/** Half its outside. */
export const OUTER = TOWER.in + 2 * TOWER.wall;
/** The clock on the side that looks out to sea: how high, how wide. Its hand goes round once in half a day, as the tide does. */
export const CLOCK = { y: 11.4, r: 1.35 } as const;
/** The stair along the inside of its walls: so wide; steps of that height. */
export const STAIR = { wide: 1.1, rise: 2.95, low: LANE } as const;
/** The hole in the floor under the bell, for its rope: half as wide as it is. */
export const HATCH = 0.72;

// --- Houses ----------------------------------------------------------------------------------------------------------------------

export interface House { x: number; z: number; /** Which way its ridge runs: its own x points to (cos, sin). */ turn: number; /** Half its inside along its ridge and across it. */ hx: number; hz: number; eaves: number; ridge: number;
  /** A chimney at one end, or none; how much of its roof is left: rafters, or some slates on them. */
  hearth: 1 | -1 | 0; roof: 0 | 1 | 2; walls: Wall[] }
export const THICK = 0.3;
/** A place in the space of a house: `u` along its ridge, `v` across it. */
export const inHouse = (h: Pick<House, "x" | "z" | "turn">, u: number, v: number): [number, number] => [h.x + u * cos(h.turn) - v * sin(h.turn), h.z + u * sin(h.turn) + v * cos(h.turn)];
export const houseOwn = (h: Pick<House, "x" | "z" | "turn">, x: number, z: number): [number, number] => { const dx = x - h.x, dz = z - h.z; return [dx * cos(h.turn) + dz * sin(h.turn), dz * cos(h.turn) - dx * sin(h.turn)]; };

/** An opening of a house: in which of its walls (0 its long side at -v, 1 the end at +u, 2 the other long side, 3 the end at -u), and where along that, counted from its middle towards +u or +v. */
interface Hole { in: 0 | 1 | 2 | 3; at: number; door?: true; half?: number; low?: number; high?: number; arch?: true }
type Lost = { in: 0 | 1 | 2 | 3; at: number; half: number; to: number };
interface Plan { x: number; z: number; turn: number; hx: number; hz: number; eaves: number; ridge: number; hearth: 1 | -1 | 0; roof: 0 | 1 | 2; holes: Hole[]; lost: Lost[] }
const door = (n: Hole["in"], at: number): Hole => ({ in: n, at, door: true }), sash = (n: Hole["in"], at: number, low = LANE + 1.0): Hole => ({ in: n, at, low, high: low + 1.05, half: 0.42 });
/** From the quay up the lane, round the square, and behind the church. Heights over the sea: at high water some four and a half metres of it are gone. */
const PLANS: readonly Plan[] = [
  // Along the lane, on its left and on its right.
  { x: -10.0, z: -31.0, turn: 0.07, hx: 4.0, hz: 2.8, eaves: 3.4, ridge: 7.2, hearth: -1, roof: 0, holes: [door(1, 0.4), sash(0, -1.6), sash(0, 1.7), sash(2, 0.2)], lost: [{ in: 0, at: 2.9, half: 2.6, to: 1.4 }] },
  { x: -10.6, z: -21.6, turn: -0.06, hx: 4.4, hz: 2.9, eaves: 3.4, ridge: 7.0, hearth: 1, roof: 1, holes: [door(1, -1.3), sash(1, 1.1), sash(0, -0.6), sash(2, -2.0), sash(2, 1.6)], lost: [{ in: 3, at: 0.6, half: 3.2, to: 1.0 }, { in: 2, at: -3.8, half: 2.6, to: 1.2 }] },
  { x: -12.0, z: -11.4, turn: 0.04, hx: 5.0, hz: 3.2, eaves: 6.0, ridge: 10.0, hearth: -1, roof: 0, holes: [door(1, 0.9), sash(1, -1.4), sash(1, 0.0, 4.1), door(2, 1.6), sash(0, -2.6), sash(0, 1.4), sash(0, -2.6, 4.0), sash(0, 1.4, 4.0), sash(2, -2.4, 4.0)], lost: [{ in: 2, at: 3.6, half: 3.4, to: 2.6 }, { in: 1, at: 3.0, half: 2.4, to: 4.4 }] },
  { x: 5.4, z: -31.6, turn: -0.09, hx: 4.3, hz: 2.9, eaves: 3.4, ridge: 7.4, hearth: 1, roof: 0, holes: [door(3, 0.2), sash(0, -1.8), sash(0, 1.5), sash(2, -0.4)], lost: [{ in: 2, at: 2.6, half: 2.8, to: 0.9 }, { in: 0, at: -3.9, half: 1.8, to: 2.0 }] },
  { x: 5.8, z: -21.8, turn: 0.05, hx: 4.5, hz: 3.0, eaves: 3.6, ridge: 7.4, hearth: -1, roof: 2, holes: [door(3, -1.2), sash(3, 1.2), sash(2, -2.2), sash(2, 1.8), sash(0, 0.6)], lost: [{ in: 1, at: -1.2, half: 2.6, to: 1.6 }] },
  // On the far side of the square.
  { x: 24.4, z: -19.0, turn: 1.66, hx: 4.4, hz: 3.0, eaves: 3.5, ridge: 7.6, hearth: -1, roof: 0, holes: [door(2, -0.8), sash(2, 1.8), sash(0, 0.4), sash(3, 0.3)], lost: [{ in: 0, at: -2.8, half: 2.8, to: 1.1 }] },
  { x: 26.0, z: -6.6, turn: 1.52, hx: 4.7, hz: 3.1, eaves: 3.6, ridge: 7.2, hearth: 1, roof: 1, holes: [door(2, 0.9), sash(2, -2.4), sash(0, -1.0), sash(1, 0.8)], lost: [{ in: 3, at: 1.4, half: 2.4, to: 1.8 }, { in: 0, at: 3.4, half: 2.2, to: 1.3 }] },
  // Out on the left.
  { x: -26.4, z: -20.0, turn: 0.46, hx: 4.2, hz: 2.9, eaves: 3.3, ridge: 7.0, hearth: 1, roof: 0, holes: [door(2, -0.6), sash(2, 1.8), sash(0, 0.2)], lost: [{ in: 3, at: 0, half: 3.6, to: 0.8 }, { in: 0, at: -3.4, half: 2.8, to: 0.9 }] },
  { x: -28.0, z: -5.4, turn: -0.24, hx: 4.4, hz: 3.0, eaves: 3.5, ridge: 7.3, hearth: -1, roof: 0, holes: [door(1, 0.5), sash(0, 1.4), sash(0, -1.6), sash(2, 0.8)], lost: [{ in: 2, at: -2.8, half: 2.6, to: 1.5 }] },
  { x: -29.0, z: 11.0, turn: 0.22, hx: 4.0, hz: 3.0, eaves: 3.4, ridge: 7.1, hearth: 1, roof: 1, holes: [door(0, 0.8), sash(0, -1.8), sash(1, -0.6)], lost: [{ in: 2, at: 1.8, half: 3.4, to: 0.7 }] },
  // Behind the church.
  { x: 30.5, z: 12.4, turn: -0.36, hx: 3.9, hz: 2.9, eaves: 3.4, ridge: 6.8, hearth: -1, roof: 0, holes: [door(3, 0.6), sash(0, 0.6), sash(2, -0.6)], lost: [{ in: 1, at: 0.8, half: 3.0, to: 1.2 }] },
  { x: 9.5, z: 28.6, turn: 0.10, hx: 4.8, hz: 3.0, eaves: 3.5, ridge: 7.4, hearth: 1, roof: 0, holes: [door(0, -1.2), sash(0, 1.6), sash(3, 0.2), sash(2, 2.2)], lost: [{ in: 2, at: -2.6, half: 3.0, to: 1.0 }, { in: 3, at: 2.2, half: 2.0, to: 2.2 }] },
  { x: -7.0, z: 29.8, turn: -0.12, hx: 4.1, hz: 2.9, eaves: 3.4, ridge: 7.0, hearth: -1, roof: 0, holes: [door(1, -0.4), sash(0, -1.0), sash(0, 1.6)], lost: [{ in: 0, at: 3.2, half: 2.2, to: 1.3 }, { in: 2, at: 0.4, half: 2.4, to: 1.9 }] },
];

/** The four walls of a house. `luck`: which stones are missing in this village. */
function raise(p: Plan, n: number, luck: number): House {
  const walls: Wall[] = [], T = THICK, d = (k: number): number => rand2(n * 7 + k, luck, 531), lime = 0.45 + 0.4 * d(1);
  for (const k of [0, 1, 2, 3] as const) {
    const long = k % 2 === 0, half = long ? p.hx + 2 * T : p.hz, e = k === 0 || k === 3 ? -1 : 1, off = (long ? p.hz : p.hx) + T;
    const [ax, az] = long ? inHouse(p, -half, e * off) : inHouse(p, e * off, -half), [bx, bz] = long ? inHouse(p, half, e * off) : inHouse(p, e * off, half);
    // (An end reaches up to the ridge, over the walls beside it as well.)
    const crest: [number, number][] = long ? [[0, p.eaves], [2 * half, p.eaves]] : [[0, p.eaves + 0.3], [half, p.ridge], [2 * half, p.eaves + 0.3]];
    const gaps = p.holes.filter((q) => q.in === k).map((q): Gap => q.door ? { at: half + q.at, half: 0.58, low: -2, high: LANE + 2.15, kind: d(20 + k) < 0.3 ? "arch" : "square" } : { at: half + q.at, half: q.half!, low: q.low!, high: q.high!, kind: "square" });
    const bites = p.lost.filter((q) => q.in === k).map((q, i): Bite => [half + q.at + 0.8 * (d(30 + k + i) - 0.5), q.half * (0.85 + 0.35 * d(40 + k + i)), q.to + 0.8 * (d(50 + k + i) - 0.4)]);
    walls.push({ ax, az, bx, bz, half: T, foot: -1.2, crest, gaps, bites, worn: long ? 0.9 : 0.55, dice: d(60 + k), lime, inner: (k === 0 || k === 1 ? 1 : -1) as 1 | -1, of: "house" });
  }
  return { x: p.x, z: p.z, turn: p.turn, hx: p.hx, hz: p.hz, eaves: p.eaves, ridge: p.ridge, hearth: p.hearth, roof: p.roof, walls };
}

// --- The square, the quay and the vault ----------------------------------------------------------------------------------------------

/** The basin in the square (see BASIN in bays.ts): steps lead down into it from its back, `many` of them down to `deep`; its rim. */
export const POOL = { ...BASIN, many: 9, from: BASIN.z + BASIN.b, to: BASIN.z - 0.1, deep: -1.95, rim: LANE + 0.14, wall: 0.42, /** Broad flags lie round it, so wide and so high. */ apron: BASIN.apron, flags: LANE + 0.07 } as const;
export const stepInPool = (z: number): number => { const k = clamp(floor((POOL.from - z) / (POOL.from - POOL.to) * POOL.many), 0, POOL.many); return mix(POOL.flags, POOL.deep, k / POOL.many); };
/** The well, and the stone in the middle of the square on which somebody has marked how high the water came; a bronze ring says how high it comes now. */
export const WELL = { x: 3.4, z: -13.6, r: 0.92, high: LANE + 0.86 } as const, STONE = { x: 1.4, z: -4.4, r: 0.52, base: 1.7, top: 6.9 } as const;
/** The quay: from where to where, its edge, how high it is; from its back it falls to the lane. The steps in its edge down to the sand. */
export const QUAY = { x0: -21, x1: 15.5, edge: -45.6, back: -38.6, end: -33.6, y: 0.98, steps: { x: -3.2, half: 2.1, many: 8, out: 3.0, low: -0.85 } } as const;
export const quayAt = (x: number, z: number): number => {
  const { steps: s } = QUAY;
  if (abs(x - s.x) < s.half && z < QUAY.edge && z > QUAY.edge - s.out) return mix(QUAY.y, s.low, Math.ceil((QUAY.edge - z) / s.out * s.many) / s.many);
  if (z < QUAY.edge || z > QUAY.end || x < QUAY.x0 || x > QUAY.x1) return -Infinity;
  return QUAY.y - max(0, z - QUAY.back) * 0.14 - max(0, QUAY.x0 + 4 - x) * 0.05;
};
/** A long vault for boats, half sunk into the sand: the sea comes into it first. Its middle, half its inside, where its arch springs and how deep its walls go; a piece of it has fallen in. */
export const VAULT = { x: 22.2, z: -40.4, a: 2.1, b: 5.2, spring: 0.95, wall: 0.4, foot: -1.6, hole: { z: -38.0, half: 0.85, from: 0.7, to: 1.9 } } as const;
export const VAULT_TOP = VAULT.spring + VAULT.a;

/** Low walls round gardens and along the lanes: from, to, how high (m). */
const LOW: readonly (readonly [number, number, number, number, number])[] = [
  [-6.4, -27.8, -6.6, -25.0, 1.9], [1.0, -28.2, 1.2, -25.2, 1.6], [-15.6, -30.6, -22.6, -23.8, 1.8], [-17.6, -13.0, -22.4, -15.8, 1.7], [-22.6, -2.4, -18.8, 9.2, 1.9], [10.8, -30.8, 20.0, -24.6, 1.7],
  [23.6, 0.6, 26.4, 8.0, 1.8], [-24.2, 14.4, -13.4, 28.2, 1.7], [-1.6, 31.6, 3.4, 30.6, 1.6], [15.6, 30.0, 26.0, 18.8, 1.8],
];

/** A boat that sank: its middle, which way its stern lies (as `ways` in giant.ts), how far its nose hangs and how it leans; how long, half as wide and how deep it is, how far its keel lies over the sand,
 * how much of its planks has gone, how high the stump of its mast is, and whether some of its paint is left. */
export interface Sunk { x: number; z: number; turn: number; pitch: number; roll: number; long: number; wide: number; deep: number; up: number; gone: number; mast: number; paint: boolean }
export const BOATS: readonly Sunk[] = [
  { x: -25.0, z: -54.0, turn: 0.75, pitch: 0.03, roll: -0.34, long: 11.4, wide: 1.85, deep: 1.75, up: -0.38, gone: 0.62, mast: 0, paint: false },
  { x: 5.2, z: -53.2, turn: -1.05, pitch: -0.02, roll: 0.42, long: 7.0, wide: 1.25, deep: 0.98, up: -0.06, gone: 0.16, mast: 2.6, paint: true },
  { x: 5.4, z: 16.4, turn: 0.98, pitch: 0.06, roll: -0.30, long: 5.0, wide: 0.92, deep: 0.72, up: -0.02, gone: 0.10, mast: 0, paint: true },
];

export interface Village { houses: House[]; walls: Wall[]; /** Which of the four it is. */ n: number }
const kept = new Map<number, Village>();
/** One of the four villages. */
export function villageOf(n: number): Village {
  const known = kept.get(n); if (known) return known;
  const luck = 17 + n * 101, houses = PLANS.map((p, k) => raise(p, k, luck)), d = (k: number): number => rand2(k, luck, 532), walls: Wall[] = houses.flatMap((h) => h.walls);
  const add = (ax: number, az: number, bx: number, bz: number, half: number, crest: Wall["crest"], gaps: readonly Gap[], bites: readonly Bite[], worn: number, inner: 1 | -1, of: Wall["of"], lime = 0.4, foot = -1.3): void => { walls.push({ ax, az, bx, bz, half, foot, crest, gaps, bites, worn, dice: d(walls.length), lime, inner, of }); };
  // The nave: tall windows between its arches; the side towards the sea has a breach in it, wide enough to walk in.
  const { x, z, a, b, wall: w, eaves, ridge } = NAVE, x0 = x - a, x1 = x + a, tall = (at: number): Gap => ({ at: at - x0, half: 0.78, low: 3.1, high: 6.3, kind: "arch" }), bays = [-6.4, -0.6, 5.0, 10.6, 16.2];
  add(x0, z - b - w, x1, z - b - w, w, [[0, eaves], [2 * a, eaves]], bays.map(tall), [[10.6 - x0 + 0.4, 4.6 + d(1), 0.7], [x1 - x0 - 1, 3.2, 6.0]], 0.7, 1, "church");
  add(x0, z + b + w, x1, z + b + w, w, [[0, eaves], [2 * a, eaves]], bays.map(tall), [[5.0 - x0 + 2 * d(2), 4.2, 3.0 + d(3)]], 0.8, -1, "church");
  // Its gable stands whole, with the round window.
  add(x1 + w, z - b - 2 * w, x1 + w, z + b + 2 * w, w, [[0, eaves + 0.5], [b + 2 * w, ridge], [2 * b + 4 * w, eaves + 0.5]], [{ at: b + 2 * w, half: ROSE.r, low: ROSE.y - ROSE.r, high: ROSE.y + ROSE.r, kind: "round" }, { at: b + 2 * w, half: 0.8, low: -2, high: LANE + 2.6, kind: "arch" }], [[2 * b + 3 * w, 2.6 + d(4), 6.6]], 0.35, 1, "church");
  for (const [k, at] of ARCHES.entries()) add(at, z - b, at, z + b, 0.42, k === 2 ? [[0, 8.4], [2 * b, 8.4]] : [[0, 8.9], [b * 0.7, 10.0], [b * 1.3, 10.0], [2 * b, 8.9]], [{ at: b, half: 4.05, low: -2, high: 8.35, kind: "arch" }], k === 2 ? [[b + 1.0, 4.4, -1], [2 * b, 1.6, 4.8]] : k === 1 ? [[b * 1.6, 2.2, 8.9]] : [], 0.45, 1, "church", 0.25);
  // The tower: a door in its foot, the way on into the nave, slits, and four wide openings round the bell.
  const t = TOWER, o = t.in + t.wall, side = 2 * (t.in + 2 * t.wall), sound = (at: number): Gap => ({ at, half: 1.15, low: t.bell + 0.95, high: t.bell + 4.3, kind: "arch" }), slit = (at: number, low: number): Gap => ({ at, half: 0.19, low, high: low + 1.5, kind: "arch" });
  const up: Wall["crest"] = [[0, t.top], [side, t.top]], down: Wall["crest"] = [[0, t.top], [2 * t.in, t.top]];
  add(t.x - side / 2, t.z - o, t.x + side / 2, t.z - o, t.wall, up, [sound(side / 2), slit(side / 2 + 0.6, 7.2)], [], 0, 1, "tower");
  add(t.x - side / 2, t.z + o, t.x + side / 2, t.z + o, t.wall, up, [sound(side / 2), slit(side / 2 - 0.4, 4.0)], [[side - 0.2, 1.9 + d(6), t.top - 2.4]], 0.2, -1, "tower");
  add(t.x + o, t.z - t.in, t.x + o, t.z + t.in, t.wall, down, [sound(t.in), { at: t.in, half: 1.3, low: -2, high: LANE + 3.5, kind: "arch" }, slit(t.in - 0.7, 9.2)], [], 0, 1, "tower");
  add(t.x - o, t.z - t.in, t.x - o, t.z + t.in, t.wall, down, [sound(t.in), { at: t.in, half: 1.05, low: -2, high: LANE + 2.9, kind: "arch" }, slit(t.in + 0.7, 11.6)], [], 0, -1, "tower");
  for (const [ax, az, bx, bz, high] of LOW) { const long = hypot(bx - ax, bz - az); add(ax, az, bx, bz, 0.24, [[0, high], [long, high]], [], [[long * (0.2 + 0.6 * d(70 + ax)), 1.4 + 1.8 * d(80 + az), 0.5]], 0.55, 1, "low", 0, -0.8); }
  const made = { houses, walls, n }; kept.set(n, made);
  return made;
}
/** Which way a wall runs, and the way out of its left side. */
export const wayOf = (w: Wall): { ux: number; uz: number; long: number; angle: number } => { const long = longOf(w), ux = (w.bx - w.ax) / long, uz = (w.bz - w.az) / long; return { ux, uz, long, angle: atan2(uz, ux) }; };

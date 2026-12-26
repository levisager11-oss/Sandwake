// The lands beyond the dunes: where each lies, and how high its ground is. The dunes are home, some fifty kilometres to
// all sides; then comes the salt in the west, the canyon in the north, the black land in the east and the coast in the south.
//
// Two lands never touch: on the diagonals the dunes run on between them. So at any place there is at most one, and how much
// of it (its share). The graphics card works all this out once more, see src/render/lands.glsl.ts: change both together.
import { BAR, bayBy, bedAt, hollowed, SPIT, wayOut } from "./bays";
import { waterAt } from "./tide";
import { brookOver, fallNear, withFalls } from "./falls-site";
import { frontAt } from "./front";
import { fanAt, freeOf, profileAt } from "./shelves";
import { du, dv, hash2, noise, rand2, sloped } from "./noise";

export type Land = "salt" | "black" | "canyon" | "coast";
export const LANDS: readonly Land[] = ["salt", "black", "canyon", "coast"];

/** So far from the middle in x or z there are only dunes (m). Whoever asks for a height compares with this first. */
export const HOME = 40000;
/** Over this way dunes turn into another land (m). */
export const WIDE = 2600;
/** `depthOf` changes by no more than this for a metre one goes. */
export const STEEPEST = 1.8;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** Where the lands begin and end, and how far their borders wander (m). */
const NEAR = 50000, FAR = 112000, SHORE = 47000, WANDER = 5000, SWAY = 23000;

let X = 0, Z = 0;
/** The place as the borders see it: they are straight there. */
function sway(x: number, z: number): void { X = x + WANDER * noise(x / SWAY, z / SWAY, 401); Z = z + WANDER * noise(x / SWAY + 7.3, z / SWAY, 402); }
/** One of the three lands between NEAR and FAR: `out` is the way out from the middle, `aside` the other one. */
const between = (out: number, aside: number): number => Math.min(out - NEAR, FAR - out, (0.74 * out - Math.abs(aside)) * 0.8);
const swayed = (land: Land): number => land === "salt" ? between(-X, Z) : land === "black" ? between(X, Z) : land === "canyon" ? between(-Z, X)
  : (Z - SHORE - 0.92 * Math.max(0, Math.abs(X) - 42000)) * 0.735;

/** How far inside a land a place lies (m), less than 0 outside. (Roughly: along a border that wanders.) */
export function depthOf(land: Land, x: number, z: number): number { sway(x, z); return swayed(land); }
/** How far inside a land a whole square lies at least (its corner with the least x and z, and its side). Never too much, and hardly ever more
 * than a few per cent of its side too little. (A land bulges outwards everywhere, so its corners tell, but for the wandering of its border.) */
export const leastDepth = (land: Land, x: number, z: number, wide: number): number =>
  Math.min(depthOf(land, x, z), depthOf(land, x + wide, z), depthOf(land, x, z + wide), depthOf(land, x + wide, z + wide)) - Math.min(2.5e-5 * wide * wide, 0.6 * wide);

/** What there is besides dunes at a place: one land, how much of it (0 to 1), and how far inside its border (m). */
export interface Here { land: Land | null; share: number; depth: number }
const here: Here = { land: null, share: 0, depth: 0 };
/** The answer is overwritten by the next question. */
export function landAt(x: number, z: number): Here {
  here.land = null; here.share = 0; here.depth = 0;
  if (x < HOME && x > -HOME && z < HOME && z > -HOME) return here;
  sway(x, z);
  const a = Math.abs(X), b = Math.abs(Z), first: Land = X < 0 ? "salt" : "black", second: Land = Z < 0 ? "canyon" : "coast";
  let land = a > b ? first : second, depth = swayed(land);
  // (Far out in the south the shore runs beyond where salt and black land end.)
  if (depth <= 0 && land !== "coast" && Z > 0) { land = "coast"; depth = swayed(land); }
  if (depth <= 0) return here;
  here.land = land; here.depth = depth; here.share = smooth(0, WIDE, depth);
  return here;
}
/** Whether nothing but dunes lies within `r` metres of a place. For everything that belongs to the dunes. */
export function atHome(x: number, z: number, r = 0): boolean {
  if (Math.abs(x) + r < HOME && Math.abs(z) + r < HOME) return true;
  sway(x, z);
  return LANDS.every((land) => swayed(land) + r * STEEPEST <= 0);
}

// --- How high the ground is -----------------------------------------------------------------------

/** The salt lies at this height, all of it (m), and the dunes sink so far below it. */
export const SALT = 24, SUNK = 60;

/** What lies on the salt at a place. `water`: a finger of it over the crust, 0 (dry) to 1; from a half on it is a mirror. `thin`: how little the
 * crust there bears, 0 (firm, pale) to 1 (dark and wet); from a half on it breaks under an aircraft. Under water it holds. */
export interface Crust { water: number; thin: number }
const crust: Crust = { water: 0, thin: 0 };
/** The answer is overwritten by the next question. The graphics card asks the same (render/salt.glsl.ts). */
export function crustAt(x: number, z: number): Crust {
  const s = noise(x / 3700, z / 3700, 411) + 0.42 * noise(x / 1150, z / 1150, 412) + 0.12 * noise(x / 230, z / 230, 413);
  crust.water = smooth(WATER - 0.05, WATER + 0.05, s);
  // Thin along the shores of the water, and in pools that have only just dried up.
  crust.thin = (1 - crust.water) * Math.max(smooth(WATER - 0.17, WATER - 0.10, s), smooth(0.40, 0.48, noise(x / 410, z / 410, 414)));
  return crust;
}
/** Round a stack the swell washes over all that lies lower than this (m): what looks like water there is water (see `surfAt` in render/sea.glsl.ts). */
const WASHED = 4.6;
/** What one stands on at a place whose ground is `y` high: for feet, dust and sounds. */
export type Floor = "sand" | "salt" | "water" | "sea";
export function floorAt(x: number, z: number, y: number): Floor {
  const { land, depth } = landAt(x, z);
  if (land === "salt" && y < SALT + 0.05) return crustAt(x, z).water > 0.5 ? "water" : "salt";
  if (land === "canyon" && (y < FLOOR + 0.2 ? riverAt(x, z) : y > FLOOR + 90 && brookOver(x, z))) return "water";
  // (In a bay it is the tide that tells, not how low the ground lies.)
  if (land === "coast" && y < 12) { const level = waterAt(x, z); if (level > -Infinity) return level > y + 0.03 ? "water" : "sand"; if (y < SEA + 0.1 || y < WASHED && seaward(x, z, depth) > 1500) return "sea"; }
  return "sand";
}
/** From this value on there is water: on some two thirds of the salt. */
export const WATER = -0.14;

/** The great volcano: its middle, how far it reaches, how high it is, and the width of its crater (m). */
export const VOLCANO = { x: 80500, z: 3000, reach: 9500, high: 780, rim: 420 } as const;
/** Where the observatory stands on its rim (see observatory.ts), and which way it looks, as an aircraft's heading: out over the land, to where the sun goes down. */
export const LOOKOUT = { x: 80110, z: 3000, turn: -1.47 } as const;
/** Whoever built it has levelled the ground there: a ledge to land on, below the rim on its outer side, and the place it stands on itself; and where the house slid the ground has sunk. Middles, how high, how far they are level, and over how many metres they run out (m). */
export const LEVELLED = [{ x: 80056, z: 2997.2, y: 754.4, r: 22.5, soft: 13 }, { x: 80107.3, z: 2996.7, y: 761.6, r: 16, soft: 11 }, { x: 80124.1, z: 2988.7, y: 760.3, r: 3, soft: 3.6 }] as const;
/** The nearest crack: how far off its middle is (m), and how much it glows, 0 (cold, or none) to 1. The graphics card asks the same (render/black.glsl.ts). */
export interface Crack { far: number; hot: number }
const crack: Crack = { far: 1e3, hot: 0 };
/** Half the width of a crack at its rim (m). */
export const RIFT = 3.4;
/** The answer is overwritten by the next question. `share`: how much of the black land there is at the place, if that is known. (Where there is still sand nothing glows.) */
export function crackAt(x: number, z: number, share = smooth(0, WIDE, depthOf("black", x, z))): Crack {
  // They run in long bends, and jagged.
  const a = x + 13 * noise(x / 71, z / 71, 453), b = z + 13 * noise(x / 71, z / 71, 454), n = Math.abs(sloped(a / 820, b / 820, 451));
  crack.far = n * 820 / (Math.hypot(du, dv) + 0.25);
  const near = Math.hypot(x - VOLCANO.x, z - VOLCANO.z);
  crack.hot = smooth(0.02, 0.20, noise(x / 2700, z / 2700, 452) + 0.30 * smooth(7500, 2800, near)) * smooth(0.97, 1, share);
  return crack;
}
/** A hole in the lava that breathes. `up`: how fast its breath rises in the middle (m/s), `top`: how high it carries, `period` and `phase` in seconds. */
export interface Vent { x: number; z: number; r: number; up: number; top: number; period: number; phase: number }
/** Side of the squares with one of them at most (m). */
export const VENTS = 1900;
export function ventIn(i: number, j: number): Vent | null {
  if (rand2(i, j, 471) > 0.72) return null;
  const x = (i + 0.2 + 0.6 * rand2(i, j, 472)) * VENTS, z = (j + 0.2 + 0.6 * rand2(i, j, 473)) * VENTS;
  // (Well inside the land, and not in the crater.)
  if (depthOf("black", x, z) < 3200 || Math.hypot(x - VOLCANO.x, z - VOLCANO.z) < VOLCANO.rim * 2.2) return null;
  return { x, z, r: 84 + 34 * rand2(i, j, 474), up: 42 + 11 * rand2(i, j, 475), top: 430 + 260 * rand2(i, j, 476), period: 14 + 8 * rand2(i, j, 477), phase: 40 * rand2(i, j, 478) };
}
/** Side of the squares with one cinder cone at most (m). */
const CONES = 3000;
function black(x: number, z: number, share: number): number {
  let h = 60 + 22 * noise(x / 3100, z / 3100, 421);
  // Flows that came to rest upon each other, each with a ragged front as high as a house; where they lie the ground is thrown up into hummocks and ridges.
  // Round a cone they have run, not over it.
  const i = Math.floor(x / CONES), j = Math.floor(z / CONES), n = hash2(i, j, 426), reach = (n & 15) < 9 ? 260 + (n >>> 4 & 255) * 1.1 : 0, free = CONES / 2 - reach - 60;
  const off = reach ? Math.hypot(x - (i + 0.5) * CONES - ((n >>> 12 & 1023) / 511.5 - 1) * free, z - (j + 0.5) * CONES - ((n >>> 22 & 1023) / 511.5 - 1) * free) : 1e4;
  const vx = x - VOLCANO.x, vz = z - VOLCANO.z, r = Math.hypot(vx, vz), dry = Math.max(reach ? smooth(reach * 1.06, reach * 0.94, off) : 0, smooth(2600, 1500, r));
  const one = noise(x / 900, z / 720, 423), two = noise(x / 330, z / 400, 424), late = noise(x / 560, z / 660, 467), bumps = noise(x / 46, z / 46, 425), summit = smooth(2600, 1500, r);
  let flat = 0;
  if (summit < 1) {
    const frayed = noise(x / 165, z / 150, 465), big = smooth(0, 0.024, one + 0.030 * frayed - dry), low = smooth(0, 0.030, late + 0.040 * frayed - dry), ridge = 1 - Math.min(1, 2.6 * Math.abs(noise(x / 150, z / 126, 466)));
    flat = 13 * big + 7 * low + (1.2 + 1.4 * Math.max(big, low)) * bumps + 3.4 * Math.max(big, low) * ridge * ridge;
  }
  // (Up on the great volcano they are old and worn round.)
  if (summit > 0) { const worn = 13 * smooth(-0.10, 0.06, one) + 7 * smooth(-0.05, 0.06, two) + 2.2 * bumps; flat = summit < 1 ? flat + (worn - flat) * summit : worn; }
  h += flat;
  if (off < reach) h = cone(h, off, reach, 0.56 * reach, 0.21 * reach);
  if (r < VOLCANO.reach) {
    const out = 1 - r / VOLCANO.reach, rise = VOLCANO.high * out * out * (0.35 + 0.65 * out);
    // Gullies run down its sides, and the crater is broken open on one of them.
    const gully = 1 - 0.09 * smooth(0.2, 0.7, out) * (1 - out) * 4 * (0.5 + 0.5 * noise(vx / (r + 1) * 9, vz / (r + 1) * 9 + r / 2600, 427));
    const edge = VOLCANO.rim * (1 + 0.16 * noise(vx / 300, vz / 300, 428));
    h += rise * gully - 210 * (1 - smooth(edge * 0.35, edge, r));
    if (r < VOLCANO.rim * 1.3) for (const l of LEVELLED) { const d = Math.hypot(x - l.x, z - l.z); if (d < l.r + l.soft) h += (l.y - h) * (1 - smooth(l.r, l.r + l.soft, d)); }
  }
  // A vent has thrown up a low ring round its hole.
  const v = ventIn(Math.floor(x / VENTS), Math.floor(z / VENTS));
  if (v) { const d = Math.hypot(x - v.x, z - v.z); if (d < 44) h += 7.5 * smooth(44, 10, d) - 15 * smooth(10, 4, d); }
  // Where it still glows the crust has parted, its rims a little raised.
  const c = crackAt(x, z, share);
  if (c.hot > 0 && c.far < RIFT * 4) h += c.hot * (0.7 * smooth(RIFT * 4, RIFT * 1.3, c.far) - 3.4 * smooth(RIFT * 1.15, RIFT * 0.6, c.far));
  return h;
}
/** A cone on the ground `h`, with a hollow in its top: `r` from its middle, `reach` wide, `top` high, `hole` the width of the hollow. */
function cone(h: number, r: number, reach: number, top: number, hole: number): number {
  const side = r > hole ? top * (1 - r / reach) : top * (1 - hole / reach) - (hole - r) * 0.55;
  return h + (side < 10 ? side * side / 20 : side - 5); // (flaring out at its foot)
}

/** Floor of the canyon (m). */
export const FLOOR = 22;
/** The two kinds of gorge, wide ones and narrow ones: how far apart they lie, the noise they follow, half the width of their floor and how much that changes (m), how much higher than the first the floor of the second lies, how thick their walls are
 * from the foot up to the rim, how far bays and buttresses reach into them and out of them, and how high the rubble lies at their foot (m). */
export const GORGES = [{ size: 6800, seed: 432, x: 0, z: 0, half: 92, more: 38, up: 0, wall: 88, rough: 19, rubble: 11 }, { size: 2900, seed: 436, x: 900, z: -400, half: 36, more: 12, up: 14, wall: 48, rough: 7, rubble: 5 }] as const;
/** A gorge as it is cut: how far off its middle a place lies and half the width of its floor there (m); how many real metres one of these is; the way across it, away from the middle; and on which side of that one is, 1 or -1. */
export interface Cut { off: number; wide: number; real: number; ax: number; az: number; side: number }
const cut: Cut = { off: 0, wide: 0, real: 1, ax: 0, az: 0, side: 1 };
/** The answer is overwritten by the next question. */
export function cutAt(x0: number, z0: number, k: 0 | 1): Cut {
  const { size, seed, half, more, rough } = GORGES[k], x = x0 + GORGES[k].x, z = z0 + GORGES[k].z;
  const n = sloped(x / size, z / size, seed), g = Math.sqrt(du * du + dv * dv), s = n < 0 ? -1 : 1;
  cut.off = Math.abs(n) * size / (g + 0.25); cut.real = (g + 0.25) / Math.max(g, 0.05); cut.ax = s * du / Math.max(g, 1e-6); cut.az = s * dv / Math.max(g, 1e-6); cut.side = s;
  cut.wide = half + more * noise(x / (size * 0.31), z / (size * 0.31), seed + 1) + rough * (noise(x / 210, z / 210, 447 + k) + 0.35 * noise(x / 118, z / 118, 449 + k));
  return cut;
}
/** Halfway up every wall softer rock has worn back to a slope of rubble between two sheer cliffs: where it begins and ends on the way through the wall, and how high that is, all as shares.
 * In the canyon counted from the foot up, at the coast from the edge down. And where the wall begins and where it ends, if that is not all of it. (In the canyon it is another one everywhere: shelves.ts. This is how it is by a waterfall and by a village,
 * and what those went by who chose where something stands.) */
export type Shelf = readonly [a: number, b: number, low: number, high: number, foot?: number, rim?: number];
export const SHELF: Shelf = [0.19, 0.72, 0.41, 0.52], UNDERCLIFF: Shelf = [0.36, 0.70, 0.60, 0.72];
/** How high a wall is (or how far down) at a share of its thickness. */
export function ledges(u: number, [a, b, low, high, foot = 0, rim = 1]: Shelf): number {
  if (u <= foot || u >= rim) return u <= foot ? 0 : 1;
  return u < a ? (u - foot) / (a - foot) * low : u < b ? low + (u - a) / (b - a) * (high - low) : high + (u - b) / (rim - b) * (1 - high);
}
/** The way back: how far through a wall it has reached a share of its height. */
export function backAt(h: number, [a, b, low, high, foot = 0, rim = 1]: Shelf): number {
  if (h <= 0 || h >= 1) return h <= 0 ? foot : rim;
  return h < low ? foot + h / low * (a - foot) : h < high ? a + (h - low) / (high - low) * (b - a) : b + (h - high) / (1 - high) * (rim - b);
}
/** How high the foot of a wall lies: rubble leans against it. */
export const footAt = (x: number, z: number, k: 0 | 1): number => (k ? FLOOR + 18 : FLOOR + 4) + GORGES[k].rubble * (0.6 + noise(x / 140, z / 140, 440));
/** Up to this share of the floor's half width the river's bed reaches; and from this value of its noise on there is water in it. */
export const BED = 0.40, RIVER = -0.10;
/** Whether the river runs at a place of the canyon, or the water that comes to it from a fall: what lies lower than the river's banks there is wet. */
export const riverAt = (x: number, z: number): boolean => { const { off, wide } = cutAt(x, z, 0); return riverRuns(x, z) && (off < wide * (BED + 0.06) || !!fallNear(x, z, 120)); };
/** Whether the wide gorge at a place has a river in it at all. */
export const riverRuns = (x: number, z: number): boolean => noise(x / 5200, z / 5200, 439) > RIVER;
/** How high the plateau lies. */
export const rimAt = (x: number, z: number): number => 236 + 13 * noise(x / 2700, z / 2700, 431) + 4 * noise(x / 640, z / 640, 434);
/** What the plateau is like away from the gorges: benches of bare rock one upon the other, each some metres high, and long swells under them (m). */
function benches(x: number, z: number): number {
  // (Their fronts bend no more sharply than a net can follow whose points lie thirty metres apart: or they would move while one comes nearer.)
  const t = 3.6 * noise(x / 1900, z / 1900, 455) + 1.3 * noise(x / 780, z / 780, 456) + 0.05 * noise(x / 190, z / 190, 462), f = Math.floor(t);
  return 11 * (f + smooth(0.90, 0.94, t - f)) + 5 * noise(x / 700, z / 700, 457) + 0.9 * noise(x / 60, z / 60, 458);
}
/** Where a wide gorge and a narrow one meet both have a wall, and the spur between them stands in both. Were the lower of the two to count, they would meet in a ridge as sharp as a knife that runs down from the plateau, and a net would
 * make a row of spikes of it. So the wall goes round such a corner in a bow: how far through it a place is, 0 at the foot to 1 at the rim, is told by how far it still is from both together. `u`, `v`: the same for each of the two alone.
 * BOW: as far as this both count, in walls: a little farther in than their rims, so that the rim itself does not run to a point there.
 * `much`: 0 without any bow, 1 with all of it. (A waterfall has flanks that lean against the wall as it was: round it there is none.) */
export const BOW = 1.3, throughBoth = (u: number, v: number, much = 1): number => {
  const least = Math.min(u, v); return u < BOW && v < BOW && much > 0 ? least + (BOW - Math.sqrt((BOW - u) * (BOW - u) + (BOW - v) * (BOW - v)) - least) * much : least;
};
/** How much of the wide gorge that wall has there, 0 to 1: its foot lies lower. On the floor of the wide one it is all of it, so the floor of a narrow one comes down to it in a ramp. */
export const ofWide = (u: number, v: number): number => u < BOW && v < BOW ? (BOW - u) / Math.max(1e-6, BOW - u + (BOW - v) * Math.max(0, u)) : u < v ? 1 : 0;
/** How much of the height that `canyon` has just told belongs to the benches of the plateau (m). */
export let lift = 0;
/** (As if there were no waterfalls: those have a wall of their own, see falls-site.ts. `rough`: how much of its benches the plateau has there, and of the bow in which its walls go round corners. `sharp`: with the ridges that once were where two gorges meet, see `throughBoth`: only for
 * those who choose where something stands. They went by that ground, and would choose otherwise today.) */
export function canyon(x: number, z: number, rough = 1, sharp = false): number {
  // (Asked for first: a village that is not known yet is looked for now, and that asks for cuts as well.)
  const free = sharp || rough <= 0 ? 0 : rough * freeOf(x, z);
  const top = rimAt(x, z), c0 = cutAt(x, z, 0), wide0 = c0.wide, side0 = c0.side, main = c0.off < wide0 ? c0.off / wide0 : 1 + (c0.off - wide0) / GORGES[0].wall;
  // (In half widths and walls: 0 to 1 on the floor, 1 to 2 up the wall, more on the plateau.)
  const c1 = cutAt(x, z, 1), wide1 = c1.wide, side = c1.off < wide1 ? c1.off / wide1 : 1 + (c1.off - wide1) / GORGES[1].wall;
  // The floor is level where the river runs or once ran, and rises a little towards the walls; side gorges end a few metres higher.
  const p = smooth(BED, 1, main), q = Math.min(1, side), a = FLOOR + 1.5 * p + (footAt(x, z, 0) - FLOOR - 1.5) * p ** 5, b = FLOOR + 14 + (footAt(x, z, 1) - FLOOR - 14) * q ** 4;
  lift = rough > 0 ? benches(x, z) * smooth(2, 5, Math.min(main, side)) * rough : 0;
  if (sharp) return Math.min(a + (top - a) * ledges(main - 1, SHELF), b + (top - b) * ledges(side - 1, SHELF)) + lift;
  const much = ofWide(main - 1, side - 1), low = b + (a - b) * much, t = throughBoth(main - 1, side - 1, rough);
  if (t > 1.25) return top + lift;
  const thick = GORGES[1].wall + (GORGES[0].wall - GORGES[1].wall) * much, wide = wide1 + (wide0 - wide1) * much, shape = profileAt(x, z, side0, c1.side, thick, free);
  return low + Math.max((top - low) * ledges(t, shape), t < shape[0] ? fanAt(t, wide, thick, (top - low) * shape[2]) : 0) + lift;
}

/** The sea. */
export const SEA = 0;
/** So far inside the land the cliffs stand, on the whole, and how thick their walls are (m). */
const CLIFF = 4800;
export const FALL = 56;
/** How far out from the edge of the cliff a place lies (m), less than 0 on the land. `depth` as in `landAt`. */
export function seaward(x: number, z: number, depth: number): number { const b = 210 * noise(x / 640, z / 640, 442), c = 34 * noise(x / 130, z / 130, 443); return hollowed(x, z, depth - CLIFF + 700 * noise(x / 2600, z / 2600, 441) + b + c, b, c); }
/** How high the land ends (m). */
export const browAt = (x: number, z: number): number => 170 + 26 * noise(x / 3300, z / 3300, 444) + 5 * noise(x / 420, z / 420, 445);
/** A stack of rock that the sea has left standing, some kilometres off the cliffs: its middle, how wide its top is, and how high. */
export interface Stack { x: number; z: number; r: number; top: number; /** Where its outline is read from the noise. */ a: number; b: number }
/** Side of the squares with one of them at most (m). */
export const STACKS = 4300;
export function stackIn(i: number, j: number): Stack | null {
  if (rand2(i, j, 481) > 0.62) return null;
  const x = (i + 0.2 + 0.6 * rand2(i, j, 482)) * STACKS, z = (j + 0.2 + 0.6 * rand2(i, j, 483)) * STACKS, out = depthOf("coast", x, z) - CLIFF;
  if (out < 2300 || out > 15000) return null;
  return { x, z, r: 78 + 74 * rand2(i, j, 484), top: 62 + 58 * rand2(i, j, 485), a: 40 * rand2(i, j, 489), b: 40 * rand2(i, j, 490) };
}
/** How far outside of its top a place lies (m), less than 0 on it. It is not round. */
export function stackFar(s: Stack, x: number, z: number): number {
  const dx = x - s.x, dz = z - s.z, d = Math.hypot(dx, dz) + 1e-3;
  return d - s.r * (1 + 0.24 * noise(dx / d * 1.3 + s.a, dz / d * 1.3 + s.b, 486)) - 7 * noise(x / 31, z / 31, 487);
}
function coast(x: number, z: number): number {
  const out = seaward(x, z, depthOf("coast", x, z)), top = browAt(x, z);
  // (The turf bends down towards the edge, and behind it the land rolls.)
  if (out <= 0) return top + 5 * smooth(0, -45, out) + (30 * noise(x / 900, z / 900, 459) + 13 * noise(x / 270, z / 270, 460) + 1.5 * noise(x / 52, z / 52, 461)) * smooth(-40, -420, out);
  // Below lies what has fallen down, here and there a beach.
  const heap = 11 * (0.35 + noise(x / 260, z / 260, 446)) * (1 - smooth(FALL, FALL + 85, out));
  let h = Math.max(SEA, top * (1 - ledges(out / FALL, UNDERCLIFF)), heap);
  if (out < 640) {
    // (In a bay wall and rubble go on down into its floor, which is lower here and there than the sea.)
    const q = bayBy(x), far = wayOut(q, x, z);
    if (far < SPIT) h = Math.max(far > BAR ? SEA : -99, bedAt(q, x, z, far, out), out < FALL ? h : (FALL - out) * 3, heap - 7 * smooth(FALL, FALL + 85, out) * (1 - smooth(BAR, BAR + 60, far)));
  }
  if (out > 1500) {
    const s = stackIn(Math.floor(x / STACKS), Math.floor(z / STACKS));
    if (s) { const far = stackFar(s, x, z); if (far < FALL + 30) h = Math.max(h, far <= 0 ? s.top + 3 * noise(x / 70, z / 70, 488) * smooth(0, -30, far) : s.top * (1 - ledges(far / FALL, UNDERCLIFF)), 5 * (1 - smooth(FALL - 4, FALL + 30, far)) - 1); }
  }
  return h;
}

/** The ground where there is `share` of a land and the dunes would be `own` high. Into the salt they sink, and it stands between the last of them like water. Over them lies the front of the lava. */
export const meet = (land: Land, share: number, own: number, x: number, z: number): number =>
  land === "salt" ? Math.max(SALT, own + (SALT - SUNK - own) * share) : own + (height(land, x, z, share) - own) * share + (land === "black" ? frontAt(x, z, depthOf(land, x, z)).high : 0);
/** The ground of a land, whatever its share. (Only the black land asks for that.) */
export const height = (land: Land, x: number, z: number, share = 1): number => land === "salt" ? SALT : land === "black" ? black(x, z, share) : land === "canyon" ? withFalls(x, z) : coast(x, z);

/** Where a free flight in a land begins, and which way it looks. */
export const BEGINNINGS: Readonly<Record<Land, { x: number; z: number; heading: number; up: number }>> = {
  salt: { x: -51500, z: 2000, heading: -1.35, up: 38 },
  black: { x: 69500, z: 1000, heading: 1.40, up: 45 },
  canyon: { x: -88, z: -88533, heading: 0.26, up: 60 },
  coast: { x: -15517, z: 52570, heading: 1.57, up: 210 },
};

// The observatory on the rim of the volcano as plain numbers: a round tower with one high room in it, a stair that winds up along its
// wall, the platform under the dome, a gallery over the crater, and the house that has slid away from it. The picture, the walls one
// cannot walk through and the dark inside are all taken from here. There is only one, so nothing of it is left to dice.
//
// In its own space: x to the right, y up from the levelled ground, z back towards the crater; it looks out over the land along -z.
// Round the tower an angle counts from there to the right, as a heading does.
import { ways } from "./giant";
import { hull, lies, type Half } from "./giant-ground";
import { noise, rand2 } from "./noise";

const { abs, atan2, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, t: number): number => a + (b - a) * t;
export const deg = (a: number): number => a * PI / 180;
export const TAU = PI * 2;
/** x, y, z. */
export type Spot = readonly [number, number, number];
export const round = (a: number, r: number, y = 0): Spot => [sin(a) * r, y, -cos(a) * r];
/** The angle of a place, 0 to a full turn. */
export const angleOf = (x: number, z: number): number => { const a = atan2(x, -z); return a < 0 ? a + TAU : a; };
/** How far one angle is from another, the short way round, to the right counted up. */
export const aside = (a: number, from: number): number => { const d = (a - from) % TAU; return d > PI ? d - TAU : d < -PI ? d + TAU : d; };

// --- The tower ------------------------------------------------------------------------------------------------------------

/** Radius of the room (m), height of its floor and of its ceiling, of the platform, and of the ring on which the dome turns. */
export const INNER = 5.5, FOOT = 0.10, CEILING = 8.68, HIGH = 9.0, RING = 10.15;
/** Its wall leans in a little, and stands on a broader foot. */
export const outer = (y: number): number => 6.72 - 0.052 * clamp(y, 0, 9) + 0.42 * smooth(0.9, -0.2, y);
/** The low wall that carries the dome: inside and outside. */
export const DRUM = 5.88, CORNICE = 6.42;
/** The dome: how wide outside, and how much higher than half a ball. */
export const DOME = 6.12, STEEP = 1.05;
export const domeAt = (r: number): number => RING + STEEP * sqrt(max(0, DOME * DOME - r * r));

/** An opening in the wall of the tower: where round it, half as wide (m), from where to where; `arch`: its head is round. */
export interface Opening { a: number; half: number; low: number; high: number; arch?: boolean }
export const DOOR: Opening = { a: deg(-22.7), half: 0.86, low: FOOT, high: 2.55, arch: true };
/** One over the door for the evening sun, one for noon, two over the crater, and one low down beside the crack. */
export const WINDOWS: readonly Opening[] = [
  { a: deg(-9), half: 0.46, low: 4.3, high: 6.2, arch: true }, { a: deg(64), half: 0.36, low: 6.3, high: 7.6 }, { a: deg(118), half: 0.44, low: 4.75, high: 6.5, arch: true },
  { a: deg(152), half: 0.52, low: 5.75, high: 7.75, arch: true }, { a: deg(214), half: 0.42, low: 1.15, high: 2.75, arch: true }, { a: deg(270), half: 0.36, low: 6.6, high: 7.9 },
];
/** On the side of the crater the wall has parted: from here to there, and how wide (m), at a height. */
export const CRACK = { a: deg(186), low: 0.15, high: 8.2 } as const;
export const crackAt = (y: number): { a: number; half: number } => {
  const u = (y - CRACK.low) / (CRACK.high - CRACK.low), k = y * 1.35, n = floor(k), f = k - n, zig = (rand2(n, 1, 801) - 0.5) * (1 - f) + (rand2(n + 1, 1, 801) - 0.5) * f;
  return { a: CRACK.a + 0.085 * zig + 0.05 * (u - 0.5), half: u < 0 || u > 1 ? 0 : 0.16 * (4 * u * (1 - u)) ** 0.8 * (0.65 + 0.7 * rand2(floor(y * 2.2), 2, 801)) };
};

// --- The way up -----------------------------------------------------------------------------------------------------------

/** The stair along the wall: from this angle to that one, always to the right, its inner edge, and how many steps it has. */
export const STAIR = { from: deg(8), to: deg(300), in: 3.92, steps: 49 } as const;
/** Height of the stair at an angle, as if it were a ramp. */
export const stairAt = (a: number): number => mix(FOOT, HIGH, (a - STAIR.from) / (STAIR.to - STAIR.from));
/** From this angle on there is no floor of the platform over it, or one would hit one's head. */
export const OPEN = deg(219);
/** How far past its foot (less than 0: before it) a place lies on the stair, as an angle; NaN beside it. */
export const onStair = (x: number, z: number, more = 0): number => { const r = hypot(x, z); return r < STAIR.in - more || r > INNER + 0.02 ? NaN : angleOf(x, z); };
/** Whether there is no floor on the platform. */
export const hollow = (x: number, z: number, more = 0): boolean => { const a = angleOf(x, z), r = hypot(x, z); return r > STAIR.in - more && a > OPEN - more / r && a < STAIR.to; };

// --- The dome ---------------------------------------------------------------------------------------------------------------

/** Half as wide as the slit is, and how far back over the top it reaches (z). */
export const SLIT = { half: 1.22, back: 1.7 } as const;
/** Plates round it, rows of them from the ring to the top, and the height of a row as an angle. */
export const GORES = 24, TIERS = 7;
export const tierAt = (j: number): number => deg(82) * j / TIERS;
/** A spot of the dome: angle round it, angle up from the ring; `off`: so far outside (m). */
export const onDome = (a: number, up: number, off = 0): Spot => { const r = (DOME + off) * cos(up); return [sin(a) * r, RING + (DOME + off) * STEEP * sin(up), -cos(a) * r]; };
export const inSlit = (x: number, z: number, more = 0): boolean => abs(x) < SLIT.half + more && z < SLIT.back + more;
/** The gallery outside, over the crater: from this angle to that one, its edge, and the way out to it. */
export const GALLERY = { from: deg(122), to: deg(238), in: CORNICE - 0.1, out: 7.95, door: deg(180), half: 0.62, high: 2.15 } as const;
/** Whether a copper plate is gone, `g` round and `j` up: over the crater most of them are. */
export const plateGone = (g: number, j: number): boolean => {
  const a = deg(360) * (g + 0.5) / GORES, up = tierAt(j + 0.5), d = aside(a, deg(186)), much = 1.25 - (d / 0.98) ** 2 - ((up - 0.42) / 0.72) ** 2 + 0.55 * noise(g * 0.61 + 3, j * 0.77, 802);
  return much > 0.35 && !(j === 0 && abs(d) > 0.5) || (g === 17 && j === 4) || (g === 5 && j === 2);
};

// --- The great telescope ------------------------------------------------------------------------------------------------------

/** It still points to where the great moon goes down: its middle, how far up it looks, and how far it reaches ahead and back from there (m). */
export const TUBE = { y: HIGH + 3.25, z: 0.12, up: deg(33), ahead: 5.75, back: 3.35, wide: 0.44, narrow: 0.27 } as const;
export const tubeAt = (t: number): Spot => [0, TUBE.y + sin(TUBE.up) * t, TUBE.z - cos(TUBE.up) * t];
export const PIER = 0.52;

// --- The house ------------------------------------------------------------------------------------------------------------------

/** Half its size inside, how high its walls are, how thick, and how high its ridge. Its space is that of a hull: s back towards the crater, x to the right, y up from its floor. */
export const HOUSE = { x: 3.15, z: 3.9, high: 2.7, wall: 0.5, ridge: 4.55 } as const;
/** It has slid some five metres and leans towards the crater; `level`: height of the ground in the world. */
export const houseAt = (level: number): Half => ({ stern: false, s0: 0, o: [12.2, level - 0.40, 12.6], ...ways(deg(6), deg(9.5), deg(3.4)), holes: [] });
/** Where it once stood: its floor is still there, the lowest stones of its wall, and the hearth with its chimney. x0, x1, z0, z1. */
export const PLOT = { x0: 8.6, x1: 15.8, z0: 1.4, z1: 9.4 } as const;
export const HEARTH = { x: 14.75, z: 4.1, a: 0.75, b: 0.95, high: 5.2 } as const;
/** How high the lowest stones of its wall still stand at a spot of that line (m), 0 where there are none; `u` along the line from its first corner, round to the right. */
export const stumpAt = (side: 0 | 1 | 2, u: number): number => {
  // (Before, to the right, to the left. The gap before is where its door was.)
  if (side === 0 && abs(u - 4.4) < 0.75) return 0;
  const h = 0.62 + 0.42 * noise(u * 0.55 + side * 9, 2, 805) + 0.16 * noise(u * 1.9 + side * 5, 4, 805) - 0.5 * smooth(4.5, 7.5, u) * (side ? 1 : 0);
  return h < 0.42 ? 0 : h;
};
/** Openings in its walls: which wall (0 before, 1 right, 2 behind, 3 left), where along it, half as wide, from where to where. */
export interface Gap { wall: 0 | 1 | 2 | 3; at: number; half: number; low: number; high: number }
export const GAPS: readonly Gap[] = [{ wall: 0, at: 0.9, half: 0.76, low: 0, high: 2.12 }, { wall: 0, at: -1.7, half: 0.5, low: 0.95, high: 1.95 }, { wall: 1, at: 0.6, half: 0.55, low: 0.95, high: 2.0 }, { wall: 3, at: -1.4, half: 0.5, low: 0.95, high: 1.95 }];
/** How high its walls still stand over its floor; those over the crater have come down. */
export const wallTop = (wall: number, u: number): number => {
  const jag = 0.35 * noise(u * 1.1 + wall * 7, 3, 803) + 0.16 * noise(u * 3.1 + wall * 5, 5, 803);
  if (wall === 2) return max(0.18, 0.30 + 1.9 * smooth(0.7, 3.0, u) + 1.3 * smooth(-2.1, -3.1, u) + jag);
  if (wall === 0) return HOUSE.high + (HOUSE.ridge - HOUSE.high) * max(0, 1 - abs(u) / (HOUSE.x + HOUSE.wall));
  return HOUSE.high - 1.4 * smooth(2.4, 4.2, u) * (wall === 3 ? 1 : 0.6) + jag * smooth(1.2, 2.6, u);
};
/** Whether a slab of its roof is still there: side 1 right, -1 left, `s` along it, `v` from the eaves (0) to the ridge (1). */
export const roofed = (side: number, s: number, v: number): boolean => s < (side > 0 ? 1.5 : -0.4) + 0.9 * noise(v * 2.3, side * 4 + 9, 804) && !(side < 0 && hypot((s + 2.1) * 0.8, (v - 0.55) * 3) < 0.85);

// --- The terrace and the steps -----------------------------------------------------------------------------------------------

/** The steps up from the ledge: their middle, half as wide, from where to where (z), and how high both ends are. */
export const STEPS = { x: -2.55, half: 1.45, z0: -34.2, z1: -20.6, y0: -7.16, y1: 0.08, many: 40 } as const;
export const stepsAt = (z: number): number => mix(STEPS.y0, STEPS.y1, clamp((z - STEPS.z0) / (STEPS.z1 - STEPS.z0), 0, 1));
/** The low wall round the terrace: a circle, between two angles round its middle on either side of the steps. */
export const TERRACE = { x: 3, z: -3, r: 15.1, thick: 0.44, high: 0.74, right: [deg(-14.5), deg(98)], left: [deg(-62), deg(-29.5)] } as const;
export const PAVED = 0.07;
/** The dial for two moons. */
export const DIAL = { x: 9.3, z: -9.2, r: 1.15, high: 0.62 } as const;
/** Whether stones have been laid on the ground there. */
export const paved = (x: number, z: number): boolean => {
  const r = hypot(x - TERRACE.x, z - TERRACE.z), a = aside(atan2(x - TERRACE.x, -(z - TERRACE.z)), 0);
  if (z < -15 && abs(x - STEPS.x) < STEPS.half + 0.3) return z > STEPS.z1 - 0.3;
  if (r > TERRACE.r - 0.2 || hypot(x, z) < 6.9) return false;
  return a > -0.75 && a < deg(97) + 0.10 * sin(r * 1.7) && z < 0.6 || (x < 0 && z < -1.5 && x > -9 && a > -1.2);
};

// --- Light --------------------------------------------------------------------------------------------------------------------

export type Room = "hall" | "dome" | "house";
export interface Home { /** Height of the ground in the world. */ level: number; tower: Half; house: Half; holes: readonly Hole[] }
/** A hole through which light comes: its middle (z, x, y), the way in, how large it is (m²), half its length and half its width; how much of the sky is before it, and how much of the crater (0 to 1). */
export interface Hole { room: Room; at: [number, number, number]; into: [number, number, number]; size: number; a: number; b: number; sky: number; fire: number }

/** Which room a place belongs to, or none in the open. */
export function roomAt(h: Home, x: number, y: number, z: number): Room | null {
  const r = hypot(x, z);
  if (r < CORNICE + 0.3) {
    if (y < CEILING + 0.05) return r < INNER + 0.12 && y > -0.4 ? "hall" : null;
    return (y < RING ? r < DRUM + 0.12 : hypot(r, (y - RING) / STEEP) < DOME - 0.02) ? "dome" : null;
  }
  const [s, u, v] = hull(h.house, x, y + h.level, z);
  return abs(u) < HOUSE.x + 0.1 && abs(s) < HOUSE.z + 0.1 && v > -0.3 && v < HOUSE.high + (HOUSE.ridge - HOUSE.high) * (1 - abs(u) / HOUSE.x) ? "house" : null;
}

/** Where the lake of lava lies, seen from the tower: its middle, and how wide it is. */
export const LAKE = { x: 39.2, y: -159.5, z: 388, r: 138 } as const;
/** The way to it from the dome: round, and up. */
const TOWARDS = { a: atan2(LAKE.x, LAKE.z - 6), up: atan2(LAKE.y - 9, hypot(LAKE.x, LAKE.z - 6)) } as const;

export function holesOf(level: number, house: Half): Hole[] {
  const holes: Hole[] = [], add = (room: Room, p: Spot, into: Spot, size: number, a: number, b: number, sky: number, fire: number): void => { const l = hypot(...into); holes.push({ room, at: [p[2], p[0], p[1]], into: [into[2] / l, into[0] / l, into[1] / l], size, a, b, sky, fire }); };
  /** (From low down the rim hides the lake itself: then only its glow is seen.) */
  const over = (a: number, y: number): number => smooth(0.1, -0.75, cos(a)) * (0.22 + 0.78 * smooth(1.5, 5.5, y));
  for (const o of [DOOR, ...WINDOWS]) for (const k of o.high - o.low > 1.7 ? [-1, 1] : [0]) { const y = (o.low + o.high) / 2 + k * (o.high - o.low) / 4, high = (o.high - o.low) / (k ? 2 : 1); add("hall", round(o.a, INNER + 0.35, y), round(o.a + PI, 1), 2 * o.half * high * 0.9, high / 2, o.half, o === DOOR ? 0.8 : 0.72, over(o.a, y)); }
  for (let y = CRACK.low + 0.4; y < CRACK.high; y += 0.8) { const c = crackAt(y); add("hall", round(c.a, INNER + 0.2, y), round(c.a + PI, 1), 0.8 * 2 * c.half, 0.4, c.half, 0.6, over(c.a, y)); }
  // Down the stair falls what the dome has of light.
  for (const a of [236, 262, 288]) add("hall", round(deg(a), 4.75, CEILING), [0, -1, 0], 2.9, 0.9, 0.7, 0.42, 0.10);
  // The slit, and wherever plates are gone.
  for (const u of [6, 22, 38, 54, 70, 86, 102]) { const c = cos(deg(u)) * DOME, y = RING + DOME * STEEP * sin(deg(u)); add("dome", [0, y, -c], [0, -sin(deg(u)), cos(deg(u))], 2 * SLIT.half * 1.65, 0.8, SLIT.half, 1, 0); }
  for (let g = 0; g < GORES; g++) for (let j = 0; j < TIERS; j++) {
    const a = TAU * (g + 0.5) / GORES, up = tierAt(j + 0.5), p = onDome(a, up); if (!plateGone(g, j) || inSlit(p[0], p[2], 0.3)) continue;
    const wide = DOME * cos(up) * TAU / GORES, high = DOME * tierAt(1); add("dome", p, [-p[0], -(p[1] - RING), -p[2]], wide * high * 0.85, high / 2, wide / 2, 0.9, smooth(0.1, -0.6, cos(a)));
  }
  add("dome", round(GALLERY.door, DRUM + 0.2, HIGH + 0.9), round(GALLERY.door + PI, 1), 2.1, 0.8, GALLERY.half, 0.55, 1);
  // The house, in its own space first.
  const from = (s: number, u: number, v: number): Spot => { const p = lies(house, s, u, v); return [p[0], p[1] - level, p[2]]; }, way = (s: number, u: number, v: number): Spot => [house.a[0] * s + house.x[0] * u + house.y[0] * v, house.a[1] * s + house.x[1] * u + house.y[1] * v, house.a[2] * s + house.x[2] * u + house.y[2] * v];
  for (const g of GAPS) { const v = (g.low + g.high) / 2, side = g.wall === 1 ? 1 : -1, p = g.wall === 0 ? from(-HOUSE.z - 0.2, g.at, v) : from(g.at, side * (HOUSE.x + 0.2), v); add("house", p, g.wall === 0 ? way(1, 0, 0) : way(0, -side, 0), 2 * g.half * (g.high - g.low) * 0.9, (g.high - g.low) / 2, g.half, 0.75, g.wall === 0 ? 0 : 0.15); }
  for (const u of [-1.5, 0, 1.5]) for (const v of [1.2, 2.5]) add("house", from(HOUSE.z + 0.2, u, v), way(-1, 0, 0), 1.9, 0.65, 0.75, 1, 0.9);
  for (const side of [1, -1]) for (const s of [-3, -1.6, -0.2, 1.2, 2.6]) for (const v of [0.28, 0.72]) if (!roofed(side, s, v)) add("house", from(s, side * HOUSE.x * (1 - v), mix(HOUSE.high, HOUSE.ridge, v)), way(0, -side * 0.5, -0.85), 2.1, 0.7, 0.8, 1, 0.25);
  return holes;
}
/** How much light comes to a place (0 to 1), of the sky's and of the fire's; m: the way it faces (z, x, y), or none for all ways at once. The answer is overwritten by the next one. */
const told = { sky: 0, fire: 0 };
export function lightAt(holes: readonly Hole[], room: Room, s: number, x: number, y: number, m: readonly [number, number, number] | null): typeof told {
  let sky = 0, fire = 0;
  for (const h of holes) {
    if (h.room !== room) continue;
    const ds = h.at[0] - s, dx = h.at[1] - x, dy = h.at[2] - y, q = ds * ds + dx * dx + dy * dy, l = sqrt(q) || 1e-3, from = -(h.into[0] * ds + h.into[1] * dx + h.into[2] * dy) / l;
    if (from <= 0) continue;
    const on = m ? max(0, (m[0] * ds + m[1] * dx + m[2] * dy) / l) : 0.25, much = h.size * from / (PI * q + h.size);
    sky += h.sky * much * (on + 0.11);
    // The fire lies in one place: past this hole one sees it, or its glow in the crater, or neither.
    if (h.fire > 0) { const a = aside(atan2(dx, ds), TOWARDS.a), up = atan2(dy, hypot(dx, ds)) - TOWARDS.up; fire += h.fire * much * (on + 0.05) * (exp(-((a / 0.45) ** 2) - (up / 0.17) ** 2) + 0.13 * exp(-((a / 1.1) ** 2) - (up / 0.55) ** 2)); }
  }
  told.sky = 1 - exp(-1.25 * sky); told.fire = 1 - exp(-3.2 * fire);
  return told;
}
void min;

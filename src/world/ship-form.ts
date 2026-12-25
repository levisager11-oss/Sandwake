// The ship in the salt as plain numbers: the lines of its hull, which of its planks are gone, its decks and what has been cut
// out of them, its rooms, its masts, and the ways by which light gets in. The picture, the walls one cannot walk through and
// the dark inside are all taken from here.
//
// In the space of the ship as it once floated: s in metres from bow to stern, x to the right, y up from the line up to which
// the sea came. The wind that has blown the salt against it comes from its left.
import { noise, rand2 } from "./noise";

const { abs, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number): number => a + (b - a) * t;

/** The salt it stands in lies so far under the old water line, amidships (m). */
export const SUNK = 1.7;
/** From rib to rib, where the first one stands, and how many there are. */
export const BAY = 1.5, FIRST = 3, RIBS = 40;
export const ribAt = (k: number): number => FIRST + k * BAY;
/** How deep the ribs stand into the room (m). */
export const DEEP = 0.34;

// --- Its lines ---------------------------------------------------------------------------------------------------------

/** Where the stem begins at a height, and where the stern ends: the one leans out over the water, the other as well. */
export const stemAt = (y: number): number => y > 0 ? 3.2 - 0.78 * y + 0.034 * y * y : 3.2 - 0.9 * y;
export const sternAt = (y: number): number => 59.8 + 0.25 * y + 1.7 * smooth(1.4, 3.4, y) + 0.06 * max(0, y - 3.4);
/** Half as wide as it is there, outside. */
export function half(s: number, y: number): number {
  const wide = y > 0.3 ? 6.6 - 0.06 * (y - 0.3) ** 1.7 : 6.6 * sqrt(max(0, 1 - ((0.3 - y) / 5.2) ** 2.6));
  const t = clamp((s - stemAt(y)) / 17, 0, 1), u = clamp((s - 36) / 26, 0, 1.1), full = smooth(-2, 5, y);
  return max(0.04, wide * max(0, 1 - (1 - t) ** 2.1) ** mix(1.15, 0.72, full) * (1 - mix(0.97, 0.26, smooth(-0.5, 4.2, y)) * u ** 2.2));
}
/** The deck along the middle: it rises to both ends. To the sides it falls off a little. */
export const deckAt = (s: number, x = 0): number => 3.4 + 2.0 * max(0, (32 - s) / 32) ** 2.3 + 1.3 * max(0, (s - 36) / 28) ** 2 - 0.006 * x * x;
/** The high deck over the cabin: from here on, and how high. */
export const POOP = 43.8;
export const poopAt = (s: number, x = 0): number => 6.55 + 0.055 * (s - 44) - 0.006 * x * x;
/** The rail along the deck; and the upper edge of the hull, which sweeps up to the high deck. */
export const railAt = (s: number): number => deckAt(s) + 1.05 + 0.35 * smooth(14, 4, s);
export const topAt = (s: number): number => mix(railAt(s), poopAt(s) + 1.0, smooth(42.2, 45.4, s));
/** The lowest plank one can see. */
const baseAt = (s: number): number => -2.9 + 0.5 * max(0, (30 - s) / 28) ** 2 + 0.8 * max(0, (s - 40) / 22) ** 2;
/** Rows of planks up to the rail, and from there to the top of the stern. */
export const LOW = 15, ROWS = 21;
/** Height of the lower edge of a row; `j` may lie between two. */
export function rowAt(s: number, j: number): number { const rail = railAt(s); return j <= LOW ? mix(baseAt(s), rail, j / LOW) : rail + (topAt(s) - rail) * (j - LOW) / (ROWS - LOW); }
/** The row at a height. */
export function rowOf(s: number, y: number): number { const base = baseAt(s), rail = railAt(s), top = topAt(s); return y <= rail ? (y - base) / (rail - base) * LOW : top - rail < 0.02 ? ROWS : LOW + (y - rail) / (top - rail) * (ROWS - LOW); }
/** The way its side faces there: along s, x (on the right side), y. */
export function facing(s: number, y: number): [number, number, number] {
  const e = 0.25, a = (half(s - e, y) - half(s + e, y)) / (2 * e), b = (half(s, y - e) - half(s, y + e)) / (2 * e), l = hypot(1, a, b);
  return [a / l, 1 / l, b / l];
}

// --- Decks, rooms and what has been cut out ------------------------------------------------------------------------------

/** Something with a floor plan: from s to s, from x to x. */
export interface Plan { s0: number; s1: number; x0: number; x1: number }
const inPlan = (p: Plan, s: number, x: number, more = 0): boolean => s > p.s0 - more && s < p.s1 + more && x > p.x0 - more && x < p.x1 + more;
/** The hatch over the hold, and the opening for the stairs that lead up out of it. */
export const HATCH: Plan = { s0: 17.6, s1: 22.2, x0: -1.95, x1: 1.95 }, WELL: Plan = { s0: 37.4, s1: 41.0, x0: -3.55, x1: -1.85 };
/** Stairs: from their foot to their head, how high both are, and from x to x. The first come up out of the hold, the others lead to the high deck. */
export interface Stairs { s0: number; s1: number; x0: number; x1: number; y0: number; y1: number }
export const INNER: Stairs = { s0: 33.6, s1: 41.0, x0: -3.5, x1: -1.9, y0: -2.15, y1: deckAt(41, -2.7) }, OUTER: Stairs = { s0: 39.9, s1: 43.9, x0: 3.1, x1: 4.7, y0: deckAt(39.9, 3.9), y1: poopAt(43.9, 3.9) };
export const stairAt = (q: Stairs, s: number): number => q.y0 + (q.y1 - q.y0) * (s - q.s0) / (q.s1 - q.s0);
export const onStairs = (q: Stairs, s: number, x: number, more = 0): boolean => inPlan(q, s, x, more);
/** The wall before the bow's end of the hold, that before the stern, and the one between the lobby and the great cabin. */
export const BULK = 11.6, FRONT = 44.2, PART = 51.2;
/** The ways through them: middle, half as wide, how high over the floor. */
export const GAP = { x: 0.55, half: 0.85, high: 2.35 } as const, DOOR = { x: -2.3, half: 0.72, high: 2.15 } as const, DOORWAY = { x: 1.8, half: 0.74, high: 2.15 } as const;
/** Windows across the stern: their middles, half as wide, from where to where over the deck. */
export const PANES = [-3.3, -1.65, 0, 1.65, 3.3] as const, PANE = { half: 0.58, low: 0.95, high: 2.25 } as const;
/** Between these the hold can be walked. */
export const HOLD = [6.0, 43.2] as const;

/** Where the hull stands open on its right side, at the height of the salt: from which rib on, how many bays, up to where. */
export const BREACH = { k: 14, many: 3, top: 2.05 } as const;
export const BREACH_AT = ribAt(BREACH.k) + BREACH.many * BAY / 2;
/** Where the salt has grown up its left side so high that one can walk up on it and step over what is left of the rail. */
export const CLIMB = 27.0;

/** Planks of the decks are so wide (m). */
export const PLANK = 0.36;
/** Where the deck has rotted away: middles and half axes. */
const ROTTEN: readonly (readonly [number, number, number, number])[] = [[30.6, 3.5, 2.6, 1.35], [14.4, -2.9, 1.7, 1.25], [34.4, 1.9, 1.3, 0.75], [25.0, -3.9, 1.0, 0.75], [8.9, -1.08, 0.80, 0.42]];

// --- Its masts ----------------------------------------------------------------------------------------------------------

export type Spot = readonly [number, number, number];
/** A mast: where it stands, how high its top is, how far that leans back, how thick it is at the deck. */
export interface Mast { s: number; top: number; rake: number; r: number }
export const MAIN: Mast = { s: 31.0, top: 37, rake: 1.6, r: 0.46 }, MIZZEN: Mast = { s: 50.2, top: 27, rake: 2.2, r: 0.34 }, FORE: Mast = { s: 13.2, top: 9.4, rake: -0.15, r: 0.40 };
export const mastAt = (m: Mast, y: number): Spot => [0, y, m.s + m.rake * (y - 3) / (m.top - 3)];
/** What broke off the first one: from the splinters to its head, which hangs before the bow on the right, over the rail. */
export const FALLEN: readonly [Spot, Spot] = [[0.75, 8.6, 13.0], [11.6, 0.9, 2.4]];
/** The long slanting yards the sails hung from: lower end, upper end. */
export const YARDS: readonly { mast: Mast; low: Spot; high: Spot; r: number }[] = [
  { mast: MAIN, low: [0.75, 15.5, 16.5], high: [0.75, 38.5, 45.5], r: 0.20 },
  { mast: MIZZEN, low: [0.6, 14.4, 42.4], high: [0.6, 28.6, 58.6], r: 0.14 },
];
export const along = (a: Spot, b: Spot, t: number): Spot => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

// --- One of them ---------------------------------------------------------------------------------------------------------

export interface Form {
  seed: number;
  /** Whether a plank is gone. k: between which ribs, j: which row, side: 1 right, -1 left. */
  gone(k: number, j: number, side: number): boolean;
  /** How high a rib still stands: its upper end, and for those in the breach the lower one. */
  rib(k: number, side: number): { from: number; to: number };
  /** Whether there is no deck at a place, for one who walks there and for the light: hatch, stairs, and where it has rotted. */
  open(s: number, x: number): boolean;
  /** The same for a single plank of it (by number, 0 in the middle). */
  rotten(q: number, s: number): number;
  /** Salt that has blown in, over the level of the salt outside (m). */
  drift(s: number, x: number): number;
  /** Things in the hold one walks round: middle, half its size, height, turn. */
  cargo: readonly Box[];
}
export interface Box { s: number; x: number; a: number; b: number; h: number; turn: number; kind: "crate" | "barrel" | "jar" }

export const inBreach = (s: number, y: number, side: number): boolean => side > 0 && s > ribAt(BREACH.k) && s < ribAt(BREACH.k + BREACH.many) && y < BREACH.top + 0.25 * sin(s * 2.1);

export function shipForm(seed: number): Form {
  const n = floor(seed * 9973), dice = (a: number, b: number): number => rand2(a, b, 600 + n % 89), wave = (x: number, y: number): number => noise(x + seed * 57, y, 612);
  /** A plank goes from its first bay on over some six of them; its neighbours begin elsewhere. */
  const plank = (k: number, j: number, side: number): number => floor((k + 40 + floor(6 * dice(j * 2 + side, 1))) / 6);
  const gone = (k: number, j: number, side: number): boolean => {
    if (j < 0 || j >= ROWS) return false;
    const s = ribAt(k) + BAY / 2, y = rowAt(s, j + 0.5), id = plank(k, j, side) * 64 + j * 2 + (side > 0 ? 1 : 0);
    if (side > 0 && k >= BREACH.k && k < BREACH.k + BREACH.many && rowAt(s, j) < BREACH.top - 0.1 + 0.42 * ((k * 2 + n) % 3 - 1)) return true;
    if (s < 7 || s > 60) return false;
    // Where one steps over it the rail is gone.
    if (side < 0 && abs(s - CLIMB) < 1.9 && y > deckAt(s) + 0.02 && y < 7) return true;
    const cabin = s > FRONT, patch = 0.5 + 0.5 * wave(s * 0.13, y * 0.5 + side * 9);
    let often = y > deckAt(s) && !cabin ? 0.20 : cabin ? 0.07 : side > 0 ? 0.62 * smooth(-1.1, 0.4, y) * smooth(11, 15, s) * smooth(43, 38, s) * smooth(0.34, 0.72, patch) : 0.30 * smooth(1.2, 1.9, y) * smooth(12, 16, s) * smooth(43, 38, s) * smooth(0.35, 0.7, patch);
    // (Those next to the breach hold on: it is a hole and not a missing wall.)
    if (side > 0 && y < 3 && s > ribAt(BREACH.k - 2) && s < ribAt(BREACH.k + BREACH.many + 2)) often *= 0.25;
    return dice(id, 2) < often && dice(id, 30 + (k + 40) % 6) < 0.86;
  };
  const rib = (k: number, side: number): { from: number; to: number } => {
    const s = ribAt(k), top = s > FRONT ? topAt(s) - 0.1 : deckAt(s) + 0.95, inside = side > 0 && k > BREACH.k && k < BREACH.k + BREACH.many;
    return { from: inside ? BREACH.top - 0.75 + 0.55 * dice(k, 7) : -9, to: s > FRONT ? top : top - (dice(k, 8 + side) < 0.25 ? 0.8 * dice(k, 11 + side) : 0) };
  };
  const rotten = (q: number, s: number): number => {
    // How far past the end of what is left of it, less than 0 where it is still there.
    const x = q * PLANK; let past = -9;
    for (const [n, [ms, mx, a, b]] of ROTTEN.entries()) {
      const r = 1 - ((x - mx) / b) ** 2;
      if (r > 0) past = max(past, a * sqrt(r) * (0.72 + 0.5 * dice(q + 50, 20 + n)) - abs(s - ms - 0.8 * (dice(q + 50, 25 + n) - 0.5)));
    }
    return past;
  };
  const open = (s: number, x: number): boolean => inPlan(HATCH, s, x) || inPlan(WELL, s, x) || rotten(Math.round(x / PLANK), s) > 0;

  const cargo: Box[] = [], put = (kind: Box["kind"], s: number, x: number, a: number, b: number, h: number, turn: number): void => { cargo.push({ s, x, a, b, h, turn: turn + 0.4 * (dice(cargo.length, 41) - 0.5), kind }); };
  // Great jars in rows, sunk into the salt as they once stood in sand, and what else a trader carries.
  for (const [s, x] of [[14.0, 3.0], [15.2, 3.5], [16.5, 3.9], [14.6, 4.2], [17.7, 4.25], [15.9, 4.7], [14.1, -4.0], [15.3, -4.4], [19.0, 4.55]]) put("jar", s + 0.3 * (dice(cargo.length, 42) - 0.5), x, 0.43, 0.43, 1.25 + 0.2 * dice(cargo.length, 43), 0);
  put("crate", 31.6, 4.1, 0.70, 0.52, 0.86, 0.2); put("crate", 33.1, 4.35, 0.55, 0.50, 0.72, -0.4); put("barrel", 32.5, 3.05, 0.40, 0.40, 1.02, 0); put("barrel", 36.0, 3.7, 0.40, 0.40, 1.02, 0); put("barrel", 36.9, 4.2, 0.40, 0.40, 1.02, 0);
  put("crate", 37.9, 3.2, 0.62, 0.62, 0.80, 0.7); put("barrel", 29.4, -4.3, 0.40, 0.40, 1.02, 0);
  const drift = (s: number, x: number): number => {
    // Under every opening lies a heap, and all along the side the wind comes from it has come in through the seams.
    const heaps = [[19.9, 0.2, 3.3, 0.62], [30.6, 3.3, 2.3, 0.38], [14.4, -2.7, 2.2, 0.42], [25.0, -3.6, 2.2, 0.40]] as const;
    let up = 0.13 + 0.06 * wave(s * 0.35, x * 0.4);
    for (const [ms, mx, r, h] of heaps) { const q = 1 - ((s - ms) ** 2 + (x - mx) ** 2) / (r * r); if (q > 0) up += h * q * q * (1 + 0.25 * wave(s * 0.8, x * 0.8 + 3)); }
    const side = half(s, -0.8) - 0.5;
    up += 0.85 * smooth(-side + 3.2, -side, x) ** 2 * (0.75 + 0.35 * wave(s * 0.17, 5)) + 0.35 * smooth(side - 1.7, side, x) ** 2 * (inBreach(s, 0, 1) ? 0 : 1);
    up += 0.55 * smooth(10.5, 6, s) + 0.5 * smooth(41, 44, s);
    // Out through the breach it runs level.
    return mix(up, 0.10, smooth(3.4, 5.6, x) * smooth(3.4, 2.0, abs(s - BREACH_AT)));
  };
  return { seed, gone, rib, open, rotten, drift, cargo };
}

// --- Light --------------------------------------------------------------------------------------------------------------

export type Room = "bow" | "hold" | "lobby" | "cabin";
/** Which room a place belongs to, or none in the open. */
export function roomAt(s: number, x: number, y: number): Room | null {
  if (s < 5 || s > sternAt(y) + 0.05 || abs(x) > half(s, y)) return null;
  if (y < deckAt(s, x) - 0.1) return s > 44.4 ? null : s < BULK ? "bow" : "hold";
  return s > FRONT && y < poopAt(s, x) - 0.04 ? s < PART ? "lobby" : "cabin" : null;
}
/** A hole through which light comes: its middle, the way in, how large it is (m²), half its length and half its width; `dim`: it leads only to another room. */
export interface Hole { room: Room; at: [number, number, number]; into: [number, number, number]; size: number; a: number; b: number; dim?: number }
export function holesOf(form: Form): Hole[] {
  const holes: Hole[] = [];
  // Planks that are gone one over the other make one hole.
  for (const side of [1, -1]) for (let k = 0; k < RIBS; k++) for (let j = 0; j < ROWS; j++) {
    if (!form.gone(k, j, side)) continue;
    const s = ribAt(k) + BAY / 2, from = j; while (form.gone(k, j + 1, side) && j - from < 3) j++;
    const y0 = rowAt(s, from), y1 = rowAt(s, j + 1), y = (y0 + y1) / 2, room = roomAt(s, side * (half(s, y) - 0.4), y);
    if (!room || y < -1.6) continue;
    const f = facing(s, y); holes.push({ room, at: [s, side * half(s, y), y], into: [-f[0], -f[1] * side, -f[2]], size: BAY * (y1 - y0) * 0.72, a: BAY / 2 - 0.15, b: (y1 - y0) / 2 });
  }
  const down = (s: number, x: number, a: number, b: number, size: number, y = deckAt(s, x) - 0.05): void => { holes.push({ room: "hold", at: [s, x, y], into: [0, 0, -1], size, a, b }); };
  for (const s of [HATCH.s0 + 1.15, HATCH.s1 - 1.15]) for (const x of [-0.95, 0.95]) down(s, x, 1.1, 0.85, 3.6);
  down((WELL.s0 + WELL.s1) / 2, (WELL.x0 + WELL.x1) / 2, 1.7, 0.6, 4.2);
  for (const [s, x, a, b] of ROTTEN) if (s > BULK) down(s, x, a * 0.8, b * 0.75, a * b * 2.4); else holes.push({ room: "bow", at: [s, x, deckAt(s, x) - 0.05], into: [0, 0, -1], size: a * b * 2.4, a: a * 0.7, b: b * 0.8 });
  holes.push({ room: "bow", at: [BULK, GAP.x, -0.4], into: [-1, 0, 0], size: 3.2, a: 0.7, b: 1.1, dim: 0.10 });
  const mid = deckAt(FRONT), across = deckAt(61);
  holes.push({ room: "lobby", at: [FRONT, DOOR.x, mid + 1.05], into: [1, 0, 0], size: 2.6, a: 0.6, b: 1.0 }, { room: "lobby", at: [PART, DOORWAY.x, mid + 1.2], into: [-1, 0, 0], size: 2.5, a: 0.6, b: 1.0, dim: 0.25 });
  holes.push({ room: "cabin", at: [PART, DOORWAY.x, mid + 1.2], into: [1, 0, 0], size: 2.5, a: 0.6, b: 1.0, dim: 0.10 });
  for (const x of PANES) { const y = across + (PANE.low + PANE.high) / 2; holes.push({ room: "cabin", at: [sternAt(y), x, y], into: [-1, 0, 0], size: 1.25, a: PANE.half, b: (PANE.high - PANE.low) / 2 }); }
  return holes;
}
/** How much of the sky's light comes to a place (0 to 1); m: the way it faces (s, x, y), or none for all ways at once. */
export function daylight(holes: readonly Hole[], room: Room, s: number, x: number, y: number, m: readonly [number, number, number] | null): number {
  let sum = 0;
  for (const h of holes) {
    if (h.room !== room) continue;
    const ds = h.at[0] - s, dx = h.at[1] - x, dy = h.at[2] - y, q = ds * ds + dx * dx + dy * dy, l = sqrt(q) || 1e-3, from = -(h.into[0] * ds + h.into[1] * dx + h.into[2] * dy) / l;
    if (from <= 0) continue;
    const on = m ? max(0, (m[0] * ds + m[1] * dx + m[2] * dy) / l) : 0.25;
    sum += (h.dim ?? 1) * h.size * from * (on + 0.11) / (PI * q + h.size);
  }
  return 1 - exp(-1.25 * sum);
}

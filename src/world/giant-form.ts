// The stranded giant as plain numbers: the shape of its hull, which of its plates are gone, where its windows are and
// what stands in it. The picture, the walls one cannot walk through and the light inside are all taken from here.
//
// In the space of the hull as it once flew: s in metres from the tip of the bow towards the stern, x to the right, y up
// from the middle of the widest frame.
import { noise, rand2 } from "./noise";

const { abs, atan2, cos, exp, floor, hypot, max, min, PI, sign, sin } = Math;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How long it was, where the bow ends now and where the stern begins (m, give or take what is torn). */
export const LONG = 122, BOW = 58, STERN = 66;
/** From frame to frame, and where the first one stands. */
export const BAY = 2.6, FIRST = 4.2, FRAMES = 46;
export const frameAt = (k: number): number => FIRST + k * BAY;
/** Rows of plates round the hull; the angle counts from the ridge, to the right. */
export const ROWS = 16, ROW = 2 * PI / ROWS;
/** The deck, how deep frames and what is fixed between them stand into the room, and as far as racks do (m). */
export const DECK = -2.5, DEEP = 0.5, RACKS = 4.75;
/** The bulkhead with the painted bird, the end of the cabin behind it, and the hatch: its middle, half its width, its height. */
export const WALL = 20, CABIN = 12.6, HATCH = { x: -2.6, half: 0.9, high: 2.35 } as const;
/** The cabin across: its middle, and half as wide. */
export const ROOM = { x: -1.0, half: 2.75 } as const;
/** The windows: over the deck, half as wide. */
export const PANE = { y: -0.45, r: 0.42 } as const;
/** The gangway under the ridge: over the deck, half as wide; where it begins, where it hangs no more, and where its end lies now. */
export const GANG = { y: 4.0, half: 0.55, from: WALL + 0.2, breaks: 37.2, ends: 48.6 } as const;

const POWER = 2.4;
export interface Section { wide: number; high: number; mid: number }
/** The frame at s: half as wide, half as high, and how high its middle is. */
export function section(s: number, to: Section = { wide: 0, high: 0, mid: 0 }): Section {
  const t = max(0, 1 - s / 30), q = clamp((s - 80) / 42, 0, 1);
  to.wide = max(0.05, 6.6 * max(0, 1 - t ** 2.3) ** 0.75 * (1 - 0.82 * q ** 1.7));
  to.high = max(0.05, 5.2 * max(0, 1 - t ** 2.6) ** 0.62 * (1 - 0.70 * q ** 1.5));
  to.mid = 1.7 * t * t + 2.4 * q * q;
  return to;
}
const bent = (v: number): number => sign(v) * abs(v) ** (2 / POWER), here: Section = { wide: 0, high: 0, mid: 0 };
/** A place on the skin, `deep` metres within it. */
export function skinAt(s: number, a: number, deep = 0): [number, number] { section(s, here); return [bent(sin(a)) * max(0.02, here.wide - deep), here.mid + bent(cos(a)) * max(0.02, here.high - deep)]; }
/** The way the skin faces there, along s, x and y. */
export function facing(s: number, a: number): [number, number, number] {
  const e = 0.4, [px, py] = skinAt(max(0.05, s - e), a), [qx, qy] = skinAt(s + e, a), [x, y] = skinAt(s, a);
  section(s, here);
  const nx = sign(x) * abs(x / here.wide) ** (POWER - 1) / here.wide, ny = sign(y - here.mid) * abs((y - here.mid) / here.high) ** (POWER - 1) / here.high, l = hypot(nx, ny) || 1, along = -(nx * (qx - px) + ny * (qy - py)) / l / (2 * e), m = hypot(1, along);
  return [along / m, nx / l / m, ny / l / m];
}
/** Where a place lies in its frame: 0 in the middle, 1 on the skin; and the angle. */
export function within(s: number, x: number, y: number): { out: number; a: number } {
  section(s, here);
  const u = x / here.wide, v = (y - here.mid) / here.high, p = abs(u) ** POWER, q = abs(v) ** POWER;
  return { out: (p + q) ** (1 / POWER), a: atan2(sign(u) * abs(u) ** (POWER / 2), sign(v) * abs(v) ** (POWER / 2)) };
}

export interface Box { s: number; x: number; y: number; /** Half its size, and its turn. */ a: number; b: number; h: number; turn: number; round: boolean }
export interface Form {
  seed: number;
  /** Whether a plate is gone; k: between which frames, j: which row, 0 begins at the ridge. */
  gone(k: number, j: number): boolean;
  /** Where the skin of the bow ends, and that of the stern begins. */
  torn(a: number, stern: boolean): number;
  /** Whether a frame still stands there: they are cut away where one walks through, and broken at the break. */
  frame(k: number, a: number): boolean;
  /** Windows by frame (in the middle after it) and side. */
  panes: readonly { k: number; side: number; broken: boolean }[];
  /** Crates and barrels that slid to the low side, on the deck of the bow. */
  crates: readonly Box[];
  /** Whether a rack is left there, behind frame k on a side. */
  rack(k: number, side: number): boolean;
  /** Sand on the deck of the bow (m). */
  drift(s: number, x: number): number;
}
/** Where one can step in through the flank: behind which frame it begins, how many plates long, from which row, how many. */
export const DOORS = [{ stern: false, k: 11, many: 2, j: 3, rows: 3 }, { stern: true, k: 30, many: 2, j: 0, rows: 2 }] as const;
const inDoor = (k: number, j: number): boolean => DOORS.some((d) => k >= d.k && k < d.k + d.many && j >= d.j && j < d.j + d.rows);
/** The middle of the door in the flank of the bow. */
export const DOOR = frameAt(DOORS[0].k) + BAY;

export function giantForm(seed: number): Form {
  const n = floor(seed * 9973), dice = (a: number, b: number): number => rand2(a, b, 500 + n % 89), wave = (x: number, y: number): number => noise(x + seed * 57, y, 512);
  const row = (j: number): number => (j % ROWS + ROWS) % ROWS;
  const gone = (k: number, j: number): boolean => {
    const r = row(j), up = r < 8 ? r + 0.5 : ROWS - r - 0.5, s = frameAt(k) + BAY / 2;
    if (inDoor(k, r)) return true;
    // The bird's wall and the cabin behind it are whole, and so is what one could walk through but should not.
    if (k < 0 || s < WALL + 3) return false;
    if (s < 62) return up < 3.2 && dice(k * 31 + r, 1) < (up < 2.2 ? 0.82 : 0.42) * smooth(29, 60, s) + (up < 1.2 ? 0.13 : 0.03);
    // The stern lies on its right side: what looks up there is the left one. Its floor was below and holds.
    const left_ = r >= 9 && r <= 13;
    return left_ && s < 108 && dice(k * 31 + r, 2) < 0.30 * smooth(104, 76, s) + 0.06;
  };
  const torn = (a: number, stern: boolean): number => {
    const jag = 1.9 * wave(cos(a) * 1.7, sin(a) * 1.7 + (stern ? 9 : 0)) + 0.8 * wave(cos(a) * 6, sin(a) * 6 + 4);
    // (It was the ridge that gave way last.)
    return stern ? STERN + 0.6 - jag - 1.6 * max(0, cos(a)) : BOW - 0.6 + jag + 1.4 * max(0, cos(a));
  };
  const frame = (k: number, a: number): boolean => {
    const s = frameAt(k), j = row(floor(a / ROW));
    if (k < 0 || k >= FRAMES) return false;
    if (s > BOW + 2.6 && s < STERN - 2.6) return false;
    for (const d of DOORS) if (k > d.k && k < d.k + d.many && j >= d.j - 0.01 && j < d.j + d.rows) return false;
    const stern = s > (BOW + STERN) / 2, past = (b: number): number => stern ? torn(b, true) - s : s - torn(b, false);
    if (past(a) < 0.3) return true;
    // Those that stand out past the skin have lost their upper part, each at another height.
    const over = past(a > 0 ? 1.9 : -1.9);
    return abs(a) > 0.35 + 0.5 * over + 0.8 * dice(k, a > 0 ? 7 : 8);
  };
  const panes: { k: number; side: number; broken: boolean }[] = [];
  for (let k = 0; k < FRAMES; k++) for (const side of [1, -1]) {
    const s = frameAt(k) + BAY / 2;
    if (s < WALL + 1 || s > 106 || s > BOW - 3 && s < STERN + 3 || inDoor(k, 3) && side > 0 && s < BOW) continue;
    panes.push({ k, side, broken: dice(k, 11 + side) < 0.30 });
  }
  const crates: Box[] = [], put = (s: number, x: number, a: number, b: number, h: number, turn: number, round: boolean, y = 0): void => { crates.push({ s, x, y, a, b, h, turn: turn + 0.3 * (dice(crates.length, 21) - 0.5), round }); };
  put(25.2, 3.75, 0.62, 0.48, 0.45, 0.2, false); put(26.7, 3.95, 0.36, 0.36, 0.50, 0, true); put(25.7, 2.55, 0.50, 0.42, 0.36, 0.9, false); put(27.8, 3.55, 0.36, 0.36, 0.50, 0, true);
  put(40.6, 4.0, 0.66, 0.50, 0.48, -0.25, false); put(41.9, 3.55, 0.36, 0.36, 0.50, 0, true); put(43.4, 3.95, 0.50, 0.44, 0.38, 0.5, false);
  put(25.3, 3.80, 0.44, 0.36, 0.30, 0.6, false, 0.92);
  const rack = (k: number, side: number): boolean => { const s = frameAt(k) + BAY / 2; return s > WALL + 1 && s < BOW - 5 && !(side > 0 && abs(s - DOOR) < BAY * 1.6) && dice(k, 31 + side) < 0.86; };
  const heaps = [...Array(26).keys()].filter((k) => k > 7 && frameAt(k) < BOW - 5 && [15, 0].some((j) => gone(k, j)) && dice(k, 41) < 0.6).map((k) => ({ s: frameAt(k) + BAY * (0.3 + 0.4 * dice(k, 42)), x: 1.0 + 1.6 * (dice(k, 43) - 0.5), r: 1.5 + 1.1 * dice(k, 44), h: 0.16 + 0.20 * dice(k, 45) }));
  const drift = (s: number, x: number): number => {
    let up = -0.05;
    const low = smooth(2.3, 6.0, x + 0.7 * wave(s * 0.16, 2)) * (0.62 + 0.25 * wave(s * 0.09, 7)) * smooth(WALL + 0.4, WALL + 5, s), fan = max(0, 1 - ((s - DOOR) / 5.2) ** 2 - ((x - 5.6) / 5.4) ** 2);
    up = max(up, low - 0.05, 1.05 * fan * fan * (1 + 0.12 * wave(s * 0.5, x * 0.5)) - 0.04);
    up = max(up, 0.50 * smooth(BOW - 11, BOW - 2, s + 1.4 * wave(x * 0.22, 5)) - 0.05);
    for (const h of heaps) { const q = 1 - ((s - h.s) ** 2 + (x - h.x) ** 2) / (h.r * h.r); if (q > 0) up = max(up, h.h * q * q - 0.03); }
    return up;
  };
  return { seed, gone, torn, frame, panes, crates, rack, drift };
}

type Spot = readonly [number, number, number];
/** The arm of the left wing, which still stands up against the sky: aside, up, along. */
export const MAST: readonly Spot[] = [[-5.9, 3.7, 43], [-9.4, 8.2, 43.8], [-11.6, 13.4, 45.6], [-12.2, 18.6, 48.6], [-11.2, 23.0, 52.4]];
/** The ribs that stand off from it: where each begins, where it once ended, and how much of it is left; and how far they are bent upwards (m). */
export const BENT = 0.55;
export function ribsOf(seed: number): { from: Spot; to: Spot; left: number }[] {
  return Array.from({ length: 9 }, (_, k) => {
    const q = 0.75 + k * 0.40, i = min(3, floor(q)), t = q - i, [a, b] = [MAST[i], MAST[i + 1]], x = a[0] + (b[0] - a[0]) * t, y = a[1] + (b[1] - a[1]) * t, s = a[2] + (b[2] - a[2]) * t;
    return { from: [x, y, s + 0.5], to: [x - 1.0 + 0.2 * k, y - 3.6 + 0.95 * k, s + 13.5 - 0.75 * k], left: 0.71 + 0.29 * rand2(k, 1, 550 + floor(seed * 89)) };
  });
}

/** A hole through which light comes: its middle, the way into the hull, and how large (m²). */
export interface Hole { at: [number, number, number]; into: [number, number, number]; size: number; /** Half its length and half its width. */ a: number; b: number }
export function holesOf(form: Form, stern: boolean): Hole[] {
  const holes: Hole[] = [], add = (s: number, a: number, size: number, la: number, lb: number): void => { const [x, y] = skinAt(s, a), n = facing(s, a); holes.push({ at: [s, x, y], into: [-n[0], -n[1], -n[2]], size, a: la, b: lb }); };
  for (let k = 0; k < FRAMES; k++) {
    const s = frameAt(k) + BAY / 2;
    if ((s > (BOW + STERN) / 2) !== stern) continue;
    for (let j = 0; j < ROWS; j++) { const a = (j + 0.5) * ROW, edge = form.torn(a, stern); if (form.gone(k, j) && (stern ? s - 0.6 > edge : s + 0.6 < edge)) { section(s, here); add(s, a, BAY * ROW * (here.wide + here.high) / 2 * 0.86, BAY / 2 - 0.12, ROW * (here.wide + here.high) / 4 - 0.12); } }
  }
  for (const p of form.panes) { const s = frameAt(p.k) + BAY / 2; if ((s > (BOW + STERN) / 2) === stern) add(s, within(s, p.side * 9, PANE.y).a, p.broken ? 0.55 : 0.30, PANE.r * 0.9, PANE.r * 0.9); }
  const end = stern ? STERN : BOW;
  section(end, here);
  // (As far out as the last of its skin reaches.)
  holes.push({ at: [end + (stern ? -2.5 : 2.5), 0, here.mid + (stern ? 0 : 1)], into: [stern ? 1 : -1, 0, 0], size: PI * here.wide * here.high * 0.8, a: 5, b: 5 });
  return holes;
}
/** How much of the sky's light comes to a place (0 to 1); m: the way it faces, or none for all ways at once. */
export function daylight(holes: readonly Hole[], s: number, x: number, y: number, m: readonly [number, number, number] | null): number {
  let sum = 0;
  if (s < WALL && s > CABIN - 4) {
    // In the cabin there is only what comes through the hatch, out of a room that is half dark itself.
    const ds = WALL - s, dx = HATCH.x - x, dy = DECK + 1.2 - y, q = ds * ds + dx * dx + dy * dy, l = Math.sqrt(q) || 1, on = m ? max(0, (m[0] * ds + m[1] * dx + m[2] * dy) / l) : 0.25;
    return 0.055 * 4 * (ds / l) * (on + 0.10) / (PI * q + 4) + 0.0004;
  }
  for (const h of holes) {
    const ds = h.at[0] - s, dx = h.at[1] - x, dy = h.at[2] - y, q = ds * ds + dx * dx + dy * dy, l = Math.sqrt(q) || 1e-3, from = -(h.into[0] * ds + h.into[1] * dx + h.into[2] * dy) / l;
    if (from <= 0) continue;
    const on = m ? max(0, (m[0] * ds + m[1] * dx + m[2] * dy) / l) : 0.25;
    sum += h.size * from * (on + 0.11) / (PI * q + h.size);
  }
  return 1 - exp(-1.25 * sum);
}

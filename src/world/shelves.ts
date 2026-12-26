// How the walls of the canyon are shaped: two cliffs with a slope of rubble between them, the shelf, and no two bends alike. It lies higher here and lower there, is sixty metres wide or hardly more than a ledge, and each side
// of a gorge goes its own way. Here and there a gully comes down, and a fan of rubble leans against the foot of the wall.
// Round what stands on these walls they are what they always were (SHELF in lands.ts): by a waterfall and by a village. The bridges grow on whatever wall there is. The same on the graphics card: render/shelves.glsl.ts.
import { inGorge, VILLAGE, type HangingSpot } from "./hanging-spots";
import type { Shelf } from "./lands";
import { du, dv, sloped } from "./noise";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const ease = (v: number): number => { const t = clamp(v, 0, 1); return t * t * (3 - 2 * t); };

/** The noise it follows: how far its bends lie apart (m), and how far the sides of the two kinds of gorge are from each other in it: so they have nothing in common. */
export const FIELD = { size: 900, seed: 503, wide: [37.31, 5.73], narrow: [11.93, 71.17] } as const;
/** Where the shelf begins, as a share of the wall's height: as it always was, at the lowest, at the highest. How wide it is, as a share of the wall's thickness, and at the least (m). */
export const LOW = { was: 0.41, least: 0.17, most: 0.69 } as const, WIDTH = { was: 0.53, least: 3.8, most: 0.70 } as const;
/** How steep the lower cliff, the shelf and the upper cliff are: thickness for height, height for thickness, thickness for height. */
export const LEANS = [0.19 / 0.41, 0.11 / 0.53, 0.28 / 0.48] as const;
/** A wall may stand back so far beyond where its rim used to be, as a share of its thickness; and of what it is thinner than before its foot stands back by this much, from least to most. */
export const BACK = 1.1, FOOT = [0.15, 0.80] as const;
/** The gullies: they run where another noise is nothing, whose bends lie so far apart (m). So far the wall steps back in one, and so far to both sides of it, as shares of its thickness. */
export const GULLIES = { size: 310, seed: 504, deep: 0.15, wide: 0.58 } as const;
/** The fans that have come down in them: how much of the floor's half width one takes at most; how steep it is where it runs out, and how much steeper up at its tip; how much of the lower cliff it covers at most; how much
 * wider it is along the wall than across; how far its tip lies back in the gully, where nobody sees it (a share of the wall's thickness); and how far its tongues reach beyond the rest of it, the broad ones and the small ones. */
export const FANS = { reach: 0.19, slope: 0.45, more: 0.30, high: 0.42, wide: 1.6, deep: 0.10, tongues: [0.09, 0.06] } as const;

const was: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 1];
/** How a wall is shaped at a place: see `Shelf`. `side0`, `side1`: on which side of a wide and of a narrow gorge it lies. `thick`: how thick such a wall is on the whole (m). `much`: how much of all this there is, 0 to 1. Overwritten by the next question. */
export function profileAt(x: number, z: number, side0: number, side1: number, thick: number, much: number): Shelf {
  const ox = side0 * FIELD.wide[0] + side1 * FIELD.narrow[0], oz = side0 * FIELD.wide[1] + side1 * FIELD.narrow[1], [k1, k2, k3] = LEANS; let notch = 0; gully.much = 0;
  if (much > 0) {
    gully.far = sloped(x / GULLIES.size + ox, z / GULLIES.size + oz, GULLIES.seed) * GULLIES.size / (Math.hypot(du, dv) + 0.25); gully.turn = 2.3 * du; gully.much = ease(0.5 + 0.40 * du + 0.30 * dv) * much;
    const u = Math.max(0, 1 - (gully.far / (GULLIES.wide * thick)) ** 2); notch = GULLIES.deep * gully.much * u * u;
  }
  const v = much > 0 ? sloped(x / FIELD.size + ox, z / FIELD.size + oz, FIELD.seed) : 0;
  const low = LOW.was + (LOW.least + (LOW.most - LOW.least) * ease(0.5 + 0.85 * v) - LOW.was) * much, least = WIDTH.least / thick;
  const wide = Math.min((BACK - k3 + (k3 - k1) * low) / (1 - k3 * k2), WIDTH.was + (least + (WIDTH.most - least) * ease(0.5 + 0.36 * du) - WIDTH.was) * much), high = low + k2 * wide;
  const back = Math.max(0, 1 - k1 * low - wide - k3 * (1 - high)) * (FOOT[0] + (FOOT[1] - FOOT[0]) * ease(0.5 + 0.36 * dv)), foot = back + notch;
  gully.back = back + GULLIES.deep * gully.much; was[4] = foot; was[0] = foot + k1 * low; was[1] = was[0] + wide; was[2] = low; was[3] = high; was[5] = was[1] + k3 * (1 - high);
  return was;
}
/** The gully that is nearest to the place that has been asked for last: how far to the side it is (m, less than 0 on the other side), how much of one it is, 0 to 1, how far the foot of the wall stands back in it, as a share of its thickness, and which way its tongues lie (radians). */
const gully = { far: 0, much: 0, back: 0, turn: 0 };
/** How high the fan of rubble that has come down there lies over the foot of the wall (m). `t`: how far through the wall the place lies, less than 0 before it in half widths of the floor, `wide`: that half width (m), `thick` as above, `cliff`: how high the lower cliff is (m). */
export function fanAt(t: number, wide: number, thick: number, cliff: number): number {
  if (gully.much <= 0) return 0;
  const back = (gully.back + FANS.deep) * thick, side = gully.far / FANS.wide, out = Math.max(0, back - (t < 0 ? t * wide : t * thick)), reach = Math.min(gully.much * (FANS.reach * wide + back), FANS.high * cliff / (FANS.slope + FANS.more)), far = Math.hypot(side, out, 0.14 * reach); // (its tip is round)
  if (far >= reach) return 0;
  // (In turns of four and of eight round its tip: the cosine and the sine of so many times the angle. None of them reaches farther than the fan may.)
  const c = out / far, s = side / far, c2 = c * c - s * s, s2 = 2 * c * s, c4 = c2 * c2 - s2 * s2, s4 = 2 * c2 * s2, a = Math.cos(gully.turn), b = Math.sin(gully.turn), [most, less] = FANS.tongues;
  const u = Math.max(0, 1 - far / reach * (1 + most * (1 - c4 * a - s4 * b) + less * (1 - (c4 * c4 - s4 * s4) * b + 2 * c4 * s4 * a)));
  return reach * u * (FANS.slope + FANS.more * u);
}

/** Side of the squares with one village at most (m): NET in havens.ts. */
export const VILLAGES = 10800;
const kept = new Map<number, HangingSpot | null>();
let lastI = NaN, lastJ = NaN, last: HangingSpot | null = null;
/** Where the village of a square may hang (whether anybody has ever built it is asked in havens.ts). */
export function villageIn(i: number, j: number): HangingSpot | null {
  if (i === lastI && j === lastJ) return last;
  let s = kept.get(i * 8192 + j);
  if (s === undefined) { const work = villageAhead(i, j); let r = work.next(); while (!r.done) r = work.next(); s = r.value; }
  lastI = i; lastJ = j;
  return last = s;
}
/** The same in small steps, long before anybody asks for the ground there. */
export function* villageAhead(i: number, j: number): Generator<undefined, HangingSpot | null> {
  const key = i * 8192 + j, known = kept.get(key);
  if (known !== undefined) return known;
  const s = yield* inGorge(i, j, VILLAGES);
  if (kept.size > 600) kept.delete(kept.keys().next().value!);
  kept.set(key, s);
  return s;
}
/** Round a village everything is as it was: so far along the wall from its table, and from there on ever less, over so many metres. (Those who built it looked at the other wall as well, up to 344 m from it: `measure` in hanging-lie.ts. It never reaches beyond the square: a village hangs in the middle part of it.) */
export const ALONG = 260, FADES = [40, 330] as const, INTO = [-VILLAGE.out - 96, VILLAGE.in + 10] as const;
/** How much of the shapes of this file there is at a place: 0 by a village, 1 away from all of them. */
export function freeOf(x: number, z: number): number {
  const s = villageIn(Math.floor(x / VILLAGES), Math.floor(z / VILLAGES)); if (!s) return 1;
  const dx = x - s.x, dz = z - s.z; if (Math.abs(dx) > 900 || Math.abs(dz) > 900) return 1;
  const nx = Math.sin(s.wall), nz = -Math.cos(s.wall), into = dx * nx + dz * nz;
  return ease((Math.hypot(Math.max(0, Math.abs(dz * nx - dx * nz) - ALONG), Math.max(0, into - INTO[1], INTO[0] - into)) - FADES[0]) / (FADES[1] - FADES[0]));
}

// What one game says to the others ten times a second: where its aircraft is, how it moves, and what the hands do. Short, and always
// the whole of it, so that it does not matter if a word is lost. And what one makes of a word one hears: it may be anything.
import type { Controls } from "../core/types";
import type { Flight } from "../flight/flight";
import { CRAFTS, type Craft } from "../flight/spec";
import { hasSail, type SailId } from "../render/craft/sails";
import type { Shared } from "../run/together";
import { takeSaid, takeShared, type Said } from "./told";
import { takeAfoot, type OnFoot } from "./stroller";
import { takeWild } from "./wild";
import { takeWhale, type Whaling } from "./whale";
import { takeWithin, type Within } from "./within";

/** Goes up by one whenever anything about a word changes, or a rule that all games have to work out alike: two versions cannot fly together. */
export const TALK = 6;

export interface Word {
  /** See `TALK`. */
  v: number;
  /** Counts up, and the clock of whoever says it (ms). */
  n: number; c: number;
  /** The aircraft and its sail. */
  k: Craft; s: SailId | null;
  /** The flight, as `FIELDS` has it, then what is so or not. */
  f: number[];
  /** Stick, beat, fold. */
  h: [number, number, number, number];
  /** For everybody one has heard: their clock then, and how long ago that was (ms). */
  e?: Record<string, [number, number]>;
  /** What is so with the pilot; and from the keeper what holds for all. */
  p?: Said; g?: Shared;
  /** Goodbye: whoever says so is gone, and does not come back. (A line that is cut says nothing, and may be there again in a moment.) */
  b?: 1;
  /** Whoever is on foot: how they walk, see `OnFoot`. */
  w?: OnFoot;
  /** Whoever is inside of a haven: which one, and what the others have to know there. `w` is in the space of its house then. */
  i?: Within;
  /** The stair beside Varrak stands open to them, and they are there: whoever is with them may come along. */
  o?: 1;
  /** The raiders this game moves, and the darts, see `Wild`. */
  r?: string;
  /** The whale, if this game thinks for it, see net/whale.ts; and how it is between it and whoever says this: 1, it has swallowed them; 2, it leaves them in peace (their first journey, or they are inside of something). */
  q?: Whaling; j?: 1 | 2;
}

const TURN = 2 * Math.PI;
/** What a flight goes on from: how finely it is told, and between what it has to lie. */
const FIELDS = [
  ["t", 100, 0, 1e7], ["x", 100, -250000, 250000], ["y", 100, -500, 20000], ["z", 100, -250000, 250000], ["vx", 100, -400, 400], ["vy", 100, -400, 400], ["vz", 100, -400, 400],
  ["heading", 1000, -7, 7], ["pitch", 1000, -7, 7], ["roll", 1000, -7, 7], ["headingRate", 1000, -40, 40], ["pitchRate", 1000, -40, 40], ["rollRate", 1000, -40, 40],
  ["power", 1000, 0, 1], ["fold", 1000, 0, 1], ["phase", 1000, 0, 1], ["strain", 100, 0, 1], ["settle", 100, 0, 1], ["stalled", 100, 0, 1], ["lift", 100, -99, 99], ["burden", 100, 0.1, 9], ["cushion", 100, 0.1, 99], ["rest", 10, 0, 1e6],
] as const satisfies readonly (readonly [keyof Flight, number, number, number])[];
const SEIZED = 1, SAND = 2, CRASHED = 4, RIGHT = 8, LEFT = 16;

const near = (v: number, fine: number): number => Math.round(v * fine) / fine;

export function say(kind: Craft, sail: SailId | null, f: Flight, hands: Controls, n: number, c: number): Word {
  const list: number[] = FIELDS.map(([key, fine, lo, hi]) => near(Math.min(hi, Math.max(lo, key === "heading" || key === "roll" ? f[key] - TURN * Math.round(f[key] / TURN) : f[key])), fine));
  list.push((f.seized ? SEIZED : 0) | (f.onSand ? SAND : 0) | (f.crashed ? CRASHED : 0) | (f.dropped > 0 ? RIGHT : f.dropped < 0 ? LEFT : 0));
  return { v: TALK, n, c: Math.round(c), k: kind, s: sail, f: list, h: [near(hands.x, 100), near(hands.y, 100), near(hands.beat, 100), near(hands.fold, 100)] };
}

const number = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi;
/** Said by a game of another version? */
export const foreign = (told: unknown): boolean => typeof told === "object" && !!told && "n" in told && "f" in told && (told as { v?: unknown }).v !== TALK;
/** What was heard, if it makes sense. */
export function take(told: unknown): Word | null {
  if (typeof told !== "object" || !told) return null;
  const { v, n, c, k, s, f, h, e, p, g, w, i, r, q } = told as Record<string, unknown>;
  if (v !== TALK) return null;
  if (!number(n, 0, 1e12) || !number(c, -1e15, 1e15) || !CRAFTS.includes(k as Craft)) return null;
  if (!Array.isArray(f) || f.length !== FIELDS.length + 1 || !FIELDS.every(([, , lo, hi], i) => number(f[i], lo, hi)) || !number(f[FIELDS.length], 0, 31)) return null;
  if (!Array.isArray(h) || h.length !== 4 || !number(h[0], -1, 1) || !number(h[1], -1, 1) || !number(h[2], 0, 1) || !number(h[3], 0, 1)) return null;
  const word: Word = { v: TALK, n, c, k: k as Craft, s: typeof s === "string" && hasSail(k as Craft, s) ? s : null, f: [...f] as number[], h: [h[0], h[1], h[2], h[3]] };
  if (typeof e === "object" && e) {
    const all = Object.entries(e).slice(0, 8).filter((q): q is [string, [number, number]] => q[0].length < 65 && Array.isArray(q[1]) && number(q[1][0], -1e15, 1e15) && number(q[1][1], 0, 1e9));
    if (all.length) word.e = Object.fromEntries(all.map(([who, [at, held]]) => [who, [at, held]]));
  }
  const afoot = w === undefined ? null : takeAfoot(w), within = i === undefined ? null : takeWithin(i);
  // (Somebody inside who does not say where they stand is nowhere; and where that is means nothing without the house. But whoever has been swallowed is gone at once, long before they wake up in there.)
  if (afoot && (within || i === undefined)) word.w = afoot; if (within && (afoot || within.at === "whale")) word.i = within;
  if (r !== undefined && takeWild(r)) word.r = r as string;
  const whale = q === undefined ? null : takeWhale(q); if (whale) word.q = whale; { const { j } = told as { j?: unknown }; if (j === 1 || j === 2) word.j = j; }
  if ((told as { b?: unknown }).b === 1) word.b = 1; if ((told as { o?: unknown }).o === 1) word.o = 1;
  const said = p === undefined ? null : takeSaid(p), shared = g === undefined ? null : takeShared(g);
  if (said) word.p = said;
  if (shared) word.g = shared;
  return word;
}

/** Puts what was heard into a flight of the same kind. */
export function lay(w: Word, f: Flight): void {
  FIELDS.forEach(([key], i) => { f[key] = w.f[i]; });
  const so = w.f[FIELDS.length];
  f.seized = !!(so & SEIZED); f.onSand = !!(so & SAND); f.crashed = !!(so & CRASHED); f.dropped = so & RIGHT ? 1 : so & LEFT ? -1 : 0;
  f.speed = Math.hypot(f.vx, f.vy, f.vz);
}

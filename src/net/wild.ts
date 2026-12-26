// What a game says of the raiders it moves and of the darts that are after it or that it has let go of: ten times a second, always the whole
// of it. All measured from its own aircraft, whose place is in the same word, and packed as tightly as it goes: up to two raiders and five
// darts in at most 150 letters.
import type { Controls } from "../core/types";
import type { Flight } from "../flight/flight";
import type { Mood } from "../run/raiders";

const MOODS: readonly Mood[] = ["circles", "comes", "hunts", "aims", "searches", "leaves", "falls"];
/** One number: how finely it is told, from where, and how many bits it takes. (Whatever is outside is told as the nearest there is.) */
type Bits = readonly [by: number, from: number, bits: number];
const FAR: Bits = [0.1, -26000, 19], HIGH: Bits = [0.1, -1638, 15], FAST: Bits = [0.1, -204, 12], LEAN: Bits = [0.0031, -3.17, 11], TURNS: Bits = [0.02, -10, 10], SHARE: Bits = [1 / 63, 0, 6], STICK: Bits = [1 / 31, -1, 6], SO: Bits = [1, 0, 1];
const NEAR: Bits = [0.1, -1638, 15], DARTS: Bits = [0.2, -204, 11];

/** A raider: what it flies on from, and what whoever takes it over has to know. */
const FIELDS = [
  ["i", SO], ["mood", [1, 0, 3]], ["done", SO], ["side", SO], ["x", FAR], ["y", HIGH], ["z", FAR], ["vx", FAST], ["vy", FAST], ["vz", FAST], ["heading", LEAN], ["pitch", LEAN], ["roll", LEAN], ["headingRate", TURNS], ["pitchRate", TURNS], ["rollRate", TURNS],
  ["power", SHARE], ["fold", SHARE], ["phase", SHARE], ["strain", SHARE], ["seized", SO], ["stickX", STICK], ["stickY", STICK], ["beat", SO], ["folds", SO], ["sure", [1 / 15, 0, 4]], ["ready", [1 / 15, 0, 4]], ["all", [1, 0, 8]],
] as const satisfies readonly (readonly [string, Bits])[];
const DART = [["n", [1, 0, 6]], ["at", [1, 0, 2]], ["so", [1, 0, 2]], ["x", NEAR], ["y", NEAR], ["z", NEAR], ["vx", DARTS], ["vy", DARTS], ["vz", DARTS]] as const satisfies readonly (readonly [string, Bits])[];
/** The leg all this is about, which raiders one's own darts have brought down on it (1 and 2, added up), which have had enough of oneself, and how many of each there are. */
const HEAD = [["leg", [1, 0, 5]], ["struck", [1, 0, 2]], ["enough", [1, 0, 2]], ["raiders", [1, 0, 2]], ["darts", [1, 0, 3]]] as const satisfies readonly (readonly [string, Bits])[];

type Told<F extends readonly (readonly [string, Bits])[]> = Record<F[number][0], number>;
export type Raiding = Told<typeof FIELDS>;
/** `at`: 0 it is after whoever says this, 1 or 2 after that raider. `so`: 0 it flies, 1 it has ended somewhere, 2 it has hit. */
export type Flying = Told<typeof DART>;
export interface Wild { leg: number; struck: number; enough: number; raiders: Raiding[]; darts: Flying[] }
export const TWO = 2, FIVE = 5, LEGS = 32;

const SIGNS = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
const long = (fields: readonly (readonly [string, Bits])[]): number => Math.ceil(fields.reduce((n, [, [, , bits]]) => n + bits, 0) / 6);
const letters = { head: long(HEAD), raider: long(FIELDS), dart: long(DART) };

function write(fields: readonly (readonly [string, Bits])[], what: Record<string, number>): string {
  let out = "", held = 0, many = 0;
  for (const [key, [by, from, bits]] of fields) {
    const v = Math.max(0, Math.min(2 ** bits - 1, Math.round((what[key] - from) / by))) || 0;
    for (let b = bits - 1; b >= 0; b--) { held = held * 2 + (v >> b & 1); if (++many === 6) { out += SIGNS[held]; held = many = 0; } }
  }
  return many ? out + SIGNS[held * 2 ** (6 - many)] : out;
}
function read(fields: readonly (readonly [string, Bits])[], text: string): Record<string, number> {
  const out: Record<string, number> = {}, all = Array.from(text, (c) => SIGNS.indexOf(c)); let k = 0;
  for (const [key, [by, from, bits]] of fields) { let v = 0; for (let b = 0; b < bits; b++, k++) v = v * 2 + (all[Math.floor(k / 6)] >> (5 - k % 6) & 1); out[key] = v * by + from; }
  return out;
}

export function sayWild(w: Wild): string {
  const raiders = w.raiders.slice(0, TWO), darts = w.darts.slice(-FIVE);
  return write(HEAD, { leg: w.leg % LEGS, struck: w.struck, enough: w.enough, raiders: raiders.length, darts: darts.length }) + raiders.map((r) => write(FIELDS, r)).join("") + darts.map((d) => write(DART, d)).join("");
}
/** What was heard, if it makes sense: just as long as it says itself, and nothing in it but what there is. */
export function takeWild(told: unknown): Wild | null {
  if (typeof told !== "string" || told.length < letters.head || !/^[\w-]{1,160}$/.test(told)) return null;
  const h = read(HEAD, told) as Told<typeof HEAD>, body = letters.head + h.raiders * letters.raider;
  if (h.raiders > TWO || h.darts > FIVE || told.length !== body + h.darts * letters.dart) return null;
  const raiders = Array.from({ length: h.raiders }, (_, k) => read(FIELDS, told.slice(letters.head + k * letters.raider, letters.head + (k + 1) * letters.raider)) as Raiding), darts = Array.from({ length: h.darts }, (_, k) => read(DART, told.slice(body + k * letters.dart, body + (k + 1) * letters.dart)) as Flying);
  return raiders.every((r) => r.mood < MOODS.length) && darts.every((d) => d.at < 3 && d.so < 3) ? { leg: h.leg, struck: h.struck, enough: h.enough, raiders, darts } : null;
}

export interface Known { mood: Mood; done: boolean; side: number; sure: number; ready: number; all: number }
const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));
type Spot = { x: number; y: number; z: number };
/** The `i`-th raider, seen from `from`. */
export function sayRaider(i: number, f: Flight, c: Controls, k: Known, from: Spot): Raiding {
  return {
    i, mood: MOODS.indexOf(k.mood), done: k.done ? 1 : 0, side: k.side > 0 ? 1 : 0, x: f.x - from.x, y: f.y - from.y, z: f.z - from.z, vx: f.vx, vy: f.vy, vz: f.vz, heading: turned(f.heading), pitch: turned(f.pitch), roll: turned(f.roll), headingRate: f.headingRate, pitchRate: f.pitchRate, rollRate: f.rollRate,
    power: f.power, fold: f.fold, phase: f.phase, strain: f.strain, seized: f.seized ? 1 : 0, stickX: c.x, stickY: c.y, beat: c.beat > 0.5 ? 1 : 0, folds: c.fold > 0.5 ? 1 : 0, sure: k.sure, ready: k.ready, all: k.all,
  };
}
/** Puts it into a flight, and gives back what else is known of it. */
export function layRaider(r: Raiding, from: Spot, f: Flight, c: Controls): Known {
  f.x = from.x + r.x; f.y = from.y + r.y; f.z = from.z + r.z;
  for (const k of ["vx", "vy", "vz", "heading", "pitch", "roll", "headingRate", "pitchRate", "rollRate", "power", "fold", "phase", "strain"] as const) f[k] = r[k];
  f.seized = r.seized > 0; f.speed = Math.hypot(f.vx, f.vy, f.vz); c.x = Math.min(1, r.stickX); c.y = Math.min(1, r.stickY); c.beat = r.beat; c.fold = r.folds;
  return { mood: MOODS[r.mood], done: r.done > 0, side: r.side ? 1 : -1, sure: r.sure, ready: r.ready, all: r.all };
}

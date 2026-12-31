// What a game says of the whale, ten times a second, if it is the one that thinks for it: where it is, what it does and for how long already. From that every other game moves it on in the same way (run/whale.ts), so that all see it at
// the same place. Whoever it is after thinks for it: then nobody is caught by something they see too late. And what one makes of what one hears: it may be anything.
import { become, MOODS, newMind, type Mind, type Mood } from "../run/whale";
import { newTrail, type Burst } from "../world/whale-moves";
import { BEFORE } from "../world/whale-way";

/** One number after the other, how finely each is told, and between what it has to lie. */
const FIELDS = [
  ["been", 100, 0, 1e6], ["t", 100, 0, 1e7], ["x", 10, -250000, 250000], ["z", 10, -250000, 250000], ["way", 1000, -1e4, 1e4], ["speed", 10, 0, 99], ["bend", 1e5, -0.1, 0.1], ["deep", 100, -9, 40], ["high", 100, 0, 20], ["hurry", 10, 0, 99], ["heat", 100, 0, 1], ["sated", 10, 0, 999], ["ridden", 10, 0, 1e4], ["stirred", 100, 0, 1e4],
] as const satisfies readonly (readonly [keyof Mind, number, number, number])[];
const LEAPS = [["x", 10, -250000, 250000], ["z", 10, -250000, 250000], ["way", 1000, -1e4, 1e4], ["fast", 10, 0, 60], ["side", 1, -1, 1], ["swells", 100, 1.5, 9]] as const satisfies readonly (readonly [keyof Burst, number, number, number])[];
/** `e`: how often somebody else has begun to think for it; `m`: what it does; `n`: numbers as FIELDS has them, then where it wants to go; `h`: where it belongs, and its dice; `p`: whom it is after; `l`: how it bursts out, and when it has shut its mouth (-1: not yet). */
export interface Whaling { e: number; m: number; n: number[]; h: [x: number, z: number, far: number, yard: number, sun: 0 | 1, seed: number]; p?: string; l?: number[] }
const fine = (v: number, by: number): number => Math.round(v * by) / by, number = (v: unknown, lo: number, hi: number): v is number => typeof v === "number" && v >= lo && v <= hi;

/** `late`: how old all of it is by the time this is said (s). */
export function sayWhale(m: Mind, late = 0): Whaling {
  const on = { ...m, been: m.been + late, t: m.t + late, x: m.x + Math.sin(m.way) * m.speed * late, z: m.z - Math.cos(m.way) * m.speed * late }, { home: h, leap: l } = m;
  const w: Whaling = { e: m.epoch, m: MOODS.indexOf(m.mood), n: [...FIELDS.map(([k, by, lo, hi]) => fine(Math.min(hi, Math.max(lo, on[k])), by)), Math.round(m.goal.x), Math.round(m.goal.z)], h: [h.x, h.z, h.far, h.yard, h.sun ? 1 : 0, m.seed] };
  if (m.prey) w.p = m.prey; if (l) w.l = [...LEAPS.map(([k, by]) => fine(l[k], by)), m.shut < 90 ? fine(m.shut, 100) : -1]; return w;
}
/** What was heard, if it makes sense. */
export function takeWhale(told: unknown): Whaling | null {
  if (typeof told !== "object" || !told) return null; const { e, m, n, h, p, l } = told as Record<string, unknown>;
  if (!number(e, 1, 1e6) || !Number.isInteger(e) || !number(m, 0, MOODS.length - 1) || !Number.isInteger(m)) return null;
  if (!Array.isArray(n) || n.length !== FIELDS.length + 2 || !FIELDS.every(([, , lo, hi], k) => number(n[k], lo, hi)) || !number(n[FIELDS.length], -250000, 250000) || !number(n[FIELDS.length + 1], -250000, 250000)) return null;
  if (!Array.isArray(h) || h.length !== 6 || !number(h[0], -250000, 250000) || !number(h[1], -250000, 250000) || !number(h[2], 100, 20000) || !number(h[3], 0, 5000) || h[4] !== 0 && h[4] !== 1 || !number(h[5], 0, 1e9)) return null;
  if (p !== undefined && (typeof p !== "string" || p.length > 64)) return null;
  // (Whoever leaps says how; and nothing leaps that has not swelled a deep breath long before.)
  if (MOODS[m] === "bursts" ? !Array.isArray(l) || l.length !== LEAPS.length + 1 || !LEAPS.every(([, , lo, hi], k) => number(l[k], lo, hi)) || Math.abs(l[4]) !== 1 || !number(l[LEAPS.length], -1, 90) : l !== undefined) return null;
  const w: Whaling = { e, m, n: [...n] as number[], h: [...h] as Whaling["h"] }; if (p) w.p = p; if (l) w.l = [...l as number[]]; return w;
}
/** Another one than what one sees there is believed at once if it is farther off than this (m); else what differs is made up for bit by bit. */
const LEAPT = 60, MELTS = 0.22;
/** Puts what was heard, `ago` seconds old, into the whale one sees; gives back that one, or a new one if there was none. */
export function hearWhale(m: Mind | null, w: Whaling, ago: number): Mind {
  const v = Object.fromEntries(FIELDS.map(([k], i) => [k, w.n[i]])) as Record<(typeof FIELDS)[number][0], number>, mood = MOODS[w.m] as Mood, x = v.x + Math.sin(v.way) * v.speed * ago, z = v.z - Math.cos(v.way) * v.speed * ago, [hx, hz, far, yard, sun, seed] = w.h;
  const anew = !m || m.seed !== seed || m.home.x !== hx || m.home.z !== hz; if (anew) m = newMind({ x: hx, z: hz, far, yard, sun: sun === 1, ...(yard ? { gate: BEFORE } : {}) }, seed, x, z, v.way); const it = m!; let was: Mood | "" = "";
  if (it.mood !== mood || anew) { was = it.mood; become(it, mood); it.been = v.been + ago; if (!anew) it.events.push(...TOLD[mood] ?? (was === "comes" || was === "below" ? ["forgets" as const] : [])); }
  it.been += Math.max(-0.02, Math.min(0.02, (v.been + ago - it.been) * 0.3)); if (Math.abs(v.been + ago - it.been) > 0.5) it.been = v.been + ago; const lag = v.t + ago - it.t; it.t += Math.abs(lag) > 0.6 ? lag : lag * 0.1;
  if (w.l && mood === "bursts") { const [lx, lz, way, fast, side, swells, shut] = w.l; if (!it.leap || it.leap.x !== lx || it.leap.z !== lz) it.leap = { x: lx, z: lz, way, fast, side, swells }; it.shut = shut < 0 ? Infinity : shut; }
  const off = Math.hypot(x - it.x, z - it.z), lies = mood === "sleeps" || mood === "wakes"; if (anew || off > LEAPT || was === "bursts" || lies && (off > 0 || it.way !== v.way)) { it.x = x; it.z = z; it.way = v.way; it.trail = newTrail(x, z, v.way, v.bend); it.deep = v.deep; it.high = v.high; } else if (mood !== "bursts") { it.x += (x - it.x) * MELTS; it.z += (z - it.z) * MELTS; it.way += Math.atan2(Math.sin(v.way - it.way), Math.cos(v.way - it.way)) * MELTS; it.deep += (v.deep - it.deep) * MELTS; it.high += (v.high - it.high) * MELTS; }
  it.speed = v.speed; it.bend = v.bend; it.hurry = v.hurry; it.heat = v.heat; it.sated = v.sated; it.ridden = v.ridden; it.stirred = v.stirred; it.goal.x = w.n[FIELDS.length]; it.goal.z = w.n[FIELDS.length + 1]; it.prey = w.p ?? ""; it.epoch = w.e; return it;
}
/** Whether a word counts: the latest who has begun to think for it is right, and of two at once the one with the lower name. `by`: whose word has held until now. */
export const heeds = (m: Mind | null, w: Whaling, from: string, by: string): boolean => !m || w.e > m.epoch || w.e === m.epoch && from <= by;
/** Whether it falls to me to think for it now: I am the one it is after, or nobody has been heard of who does and I am the group's keeper. `silent`: for how long that has been so (ms). */
export const falls = (m: Mind, by: string, me: string, keeper: boolean, silent: number): boolean => by !== me && (m.prey === me || keeper && silent > SILENT);
export const SILENT = 2200;
/** What has happened when it is suddenly in another mood. */
const TOLD: Partial<Record<Mood, readonly Mind["events"][number][]>> = { comes: ["hears"], below: ["below"], bursts: ["swells"], leads: ["leads"], sleeps: ["lies"], wakes: ["wakes"], rests: ["gone"], holds: ["gone"] };

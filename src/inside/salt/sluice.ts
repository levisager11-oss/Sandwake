// The sluices of the white house: one wheel opens them all. The water runs from every pool into the next, and out of the basin at the end, until its steps lie dry; then the hatch at the bottom, which nothing holds shut any more, swings open.
// No picture in it.
import { maker, of, WOOD } from "../things";
import { TAU, type P3, type Surface } from "../form";
import { BASIN, GREY_WOOD, POOLS, SLUICE } from "./hall";

export interface Sluice {
  /** How far the wheel has been turned (radians), how fast it turns; how far the boards are up, 0 to 1. */
  turn: number; speed: number; up: number;
  /** How much water runs, 0 to 1; how high it stands in every pool and in the basin. */
  runs: number; levels: number[];
  /** How far the hatch has swung open, 0 to 1. */
  hatch: number;
}
export const newSluice = (): Sluice => ({ turn: 0, speed: 0, up: 0, runs: 0, levels: [...POOLS.map((p) => p.level), BASIN.level], hatch: 0 });
/** So long one has to turn the wheel (s); so long the basin takes to run empty; so low the water has to stand before the hatch gives way. */
export const TURNS = 5.2, EMPTIES = 10, FREE = -2.2, DRY = BASIN.floor + 0.012;
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); };
/** One step on. Tells what has just happened: a board has knocked against its frame, the hatch has begun to move. */
export function stepSluice(s: Sluice, held: boolean, dt: number): "knocks" | "opens" | null {
  const done = s.up >= 1, want = held && !done ? 1 : 0; s.speed += (want - s.speed) * (1 - Math.exp(-(want ? 3.2 : 2.2) * dt)); if (s.speed < 0.002) s.speed = 0; s.turn += s.speed * 2.3 * dt; let what: "knocks" | "opens" | null = null;
  if (!done) { s.up = Math.min(1, s.up + s.speed * dt / TURNS); if (s.up >= 1) what = "knocks"; /* (Let go too early, and the boards sink back.) */ else if (!held && s.up > 0) s.up = Math.max(0, s.up - dt / 14); }
  const open = smooth((s.up - 0.12) / 0.88); s.runs += (open - s.runs) * (1 - Math.exp(-1.1 * dt));
  // The pools sink a hand's breadth while they run; the basin runs dry once everything is open.
  POOLS.forEach((p, k) => { const to = p.level - 0.055 * s.runs * (1 - 0.15 * k); s.levels[k] += (to - s.levels[k]) * (1 - Math.exp(-0.7 * dt)); });
  if (s.up >= 1) { const left = (s.levels[4] - DRY) / (BASIN.level - DRY); s.levels[4] = Math.max(DRY, s.levels[4] - (BASIN.level - DRY) / EMPTIES * (0.35 + 0.95 * Math.sqrt(Math.max(0, left))) * dt * s.runs); }
  if (s.levels[4] < FREE) { if (s.hatch === 0) what = "opens"; s.hatch = Math.min(1, s.hatch + dt / 3.2); }
  return what;
}
/** How far the hatch really stands open: it swings slowly at first. */
export const swung = (s: Sluice): number => smooth(s.hatch);

const made = (f: (m: ReturnType<typeof maker>) => void): Surface[] => { const s: Surface[] = []; f(maker(s, [])); return s; };
/** The wheel, its axle along x at the origin: a rim of bent wood, four spokes, pegs for hands. */
export const sluiceWheel = (): Surface[] => made((m) => {
  const R = 0.44; for (const [k, r, w] of [[0, 0.030, 0], [1, 0.012, 0.030]] as const) m.add("rim " + k, k ? of(3, [0.10, 0.085, 0.075], 0.6, 0.25, 0.6) : GREY_WOOD, 36, 8, (u, v) => { const a = TAU * u, b = TAU * v, q = R + w * 0.6 + Math.cos(b) * r; return [-Math.sin(b) * r * 1.15, Math.cos(a) * q, Math.sin(a) * q]; }, (_, u, v) => [u * 2.8, v * 0.2]);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 4, c = Math.cos(a), s = Math.sin(a); m.log("spoke " + k, GREY_WOOD, [0, -c * R, -s * R], [0, c * R, s * R], 0.019, 0.019, 7); }
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + 0.2, y = Math.cos(a) * R, z = Math.sin(a) * R; m.log("peg " + k, WOOD, [-0.02, y, z], [0.17, y, z], 0.016, 0.019, 7); }
  m.turnedAlong("hub", GREY_WOOD, [-0.07, 0, 0], [[0.02, 0], [0.075, 0.005], [0.085, 0.07], [0.075, 0.135], [0.02, 0.14]]); m.log("axle", of(3, [0.10, 0.085, 0.075], 0.6, 0.25, 0.6), [-0.02, 0, 0], [0.34, 0, 0], 0.022, 0.022, 8);
});
/** A board of a sluice, its foot at the origin, with the crossbar by which it is lifted. */
export const board = (): Surface[] => made((m) => { m.box("board", GREY_WOOD, 0, 0, 0, 0.50, 0.62, 0.028, 0, { below: true, worn: 0.012 }); m.box("bar", WOOD, 0, 0.47, 0.045, 0.40, 0.06, 0.018, 0, { below: true, worn: 0.008 }); m.log("rope", of(15, [0.42, 0.34, 0.22], 1, 0, 0), [0, 0.56, 0.045], [0, 1.45, 0.045], 0.014, 0.014, 6); });
/** The hatch: planks with two iron bands, hinged on its left edge (x 0), and cracks between the planks. */
export const hatch = (): Surface[] => made((m) => {
  const w = BASIN.hatch * 2, many = 5, each = w / many, high = (x: number): number => { const s = Math.min(1, Math.abs(x / BASIN.hatch - 1)); return BASIN.tall - BASIN.hatch + BASIN.hatch * Math.sqrt(Math.max(0, 1 - s * s)) - 0.02; };
  for (let k = 0; k < many; k++) { const x0 = k * each + 0.008, x1 = (k + 1) * each - 0.008, at = (x: number, v: number, z: number): P3 => [x, 0.02 + (high(x) - 0.02) * v, z + 0.004 * Math.sin(k * 5 + v * 4)]; for (const e of [1, -1]) m.add(`plank ${k} ${e}`, GREY_WOOD, 3, 5, (u, v) => at(e > 0 ? x0 + (x1 - x0) * u : x1 + (x0 - x1) * u, v, e * 0.028), (p) => [p[1] + k * 0.77, p[0]]); for (const [x, e] of [[x0, -1], [x1, 1]] as const) m.add(`edge ${k} ${e}`, GREY_WOOD, 1, 5, (u, v) => at(x, v, e * (0.028 - 0.056 * u)), (p) => [p[1], p[2]]); }
  for (const y of [0.38, 1.18]) for (const e of [1, -1]) m.box(`band ${y} ${e}`, of(3, [0.13, 0.085, 0.06], 0.9, 0.2, 0.5), w / 2, y, e * 0.034, w / 2 - 0.03, 0.075, 0.008, 0, { below: true }); void SLUICE;
});

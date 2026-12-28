// The bucket wheel over the well: a wheel of old wood across the shaft, a long chain with buckets over it, and beside the post a smaller wheel with handles, with which one turns it. How it turns, how much water comes up, and when it brings up
// something else, stands here; whoever draws it (render/inside/wheel.ts) shows it.
import { mix, TAU, type P3, type Surface } from "../form";
import { BRASS, IRON, maker, of, PALE_WOOD, WOOD } from "../things";
import { RILL, WHEEL } from "./hall";
import { WORN } from "../form";

/** Down there the chain turns back, under the water (m). Buckets: how many, and the length of the whole chain. */
const LOW = -13.4; export const ROUND = 2 * (WHEEL.y - LOW) + 2 * Math.PI * WHEEL.r, BUCKETS = 28;
/** Where a bucket is that lies `s` metres along the chain (0: it leaves the water on the side of the gate, and comes up): height, distance from the axle's line, and by how much it has tipped over. */
export function bucketAt(s: number): { y: number; z: number; tips: number; up: boolean } {
  const up = WHEEL.y - LOW, over = Math.PI * WHEEL.r, q = ((s % ROUND) + ROUND) % ROUND;
  if (q < up) return { y: LOW + q, z: WHEEL.r, tips: 0, up: true }; if (q < up + over) { const a = (q - up) / WHEEL.r; return { y: WHEEL.y + Math.sin(a) * WHEEL.r, z: Math.cos(a) * WHEEL.r, tips: a, up: a < 1.9 }; }
  if (q < 2 * up + over) return { y: WHEEL.y - (q - up - over), z: -WHEEL.r, tips: Math.PI, up: false }; const a = (q - 2 * up - over) / WHEEL.r; return { y: LOW - Math.sin(a) * WHEEL.r, z: -Math.cos(a) * WHEEL.r, tips: Math.PI + a, up: false };
}
export interface Wheel {
  /** How far it has turned (radians), and how fast it does (radians a second). */
  turn: number; speed: number;
  /** Buckets have come over the top, full, since it began to turn; how strongly water runs in the trough, 0 to 1. */
  poured: number; runs: number;
  /** How far the water has come from the basin, round the well in its gutter to either side (m); and how strongly it still runs there, 0 to 1. */
  came: number; fills: number;
  /** What it has brought up besides water: 0 not yet, 1 it lies in the basin. */
  brought: number;
}
export const newWheel = (): Wheel => ({ turn: 0, speed: 0, poured: 0, runs: 0, came: 0, fills: 0, brought: 0 });
/** So many buckets have to come up before the one that has lain at the very bottom does. */
export const LAST = 11;
/** Half the way round the well: there the water from both sides meets, on the side of the gate. */
export const MEETS = Math.PI * RILL.r;
/** One step: `held`: somebody turns it. It is heavy: it starts slowly, and runs on for a while. Tells what has just happened: a bucket has emptied itself, or the last one. */
export function turnWheel(w: Wheel, held: boolean, dt: number): "pour" | "brings" | null {
  w.speed += ((held ? 0.62 : 0) - w.speed) * (1 - Math.exp(-(held ? 0.9 : 0.75) * dt)); if (!held && w.speed < 0.01) w.speed = 0;
  const each = ROUND / BUCKETS, before = Math.floor((w.turn * WHEEL.r - 2.2) / each); w.turn += w.speed * dt; const now = Math.floor((w.turn * WHEEL.r - 2.2) / each); w.runs += ((w.speed > 0.1 && w.poured > 0 ? Math.min(1, w.speed * 1.9) : 0) - w.runs) * (1 - Math.exp(-1.4 * dt));
  // (The basin has to run over first. When nobody turns any more the gutter runs dry slowly, and stays wet.)
  w.came = Math.min(MEETS, w.came + dt * 1.05 * w.runs * (w.poured > 1 ? 1 : 0)); w.fills += ((w.came > 0 ? w.runs : 0) - w.fills) * (1 - Math.exp(-(w.runs > w.fills ? 1.6 : 0.35) * dt));
  if (now <= before || now < 0) return null; w.poured++; if (w.poured === LAST) { w.brought = 1; return "brings"; } return "pour";
}

type Making = ReturnType<typeof maker>;
const made = (f: (m: Making) => void): Surface[] => { const s: Surface[] = []; f(maker(s, [])); return s; };
/** The great wheel round its axle, which lies along x through the origin: two rims, spokes, boards between the rims that carry the chain. */
export const greatWheel = (): Surface[] => made((m) => {
  const r = WHEEL.r, half = 0.27, N = 8; m.log("axle", WOOD, [-WHEEL.posts - 0.55, 0, 0], [WHEEL.posts + 0.85, 0, 0], 0.095, 0.095, 12); m.log("hub", WOOD, [-half - 0.10, 0, 0], [half + 0.10, 0, 0], 0.19, 0.19, 14);
  for (const e of [-1, 1]) for (const [w, q0, q1] of [[0, r - 0.11, r - 0.02], [1, 0.62, 0.68]] as const) for (const f of [1, -1]) { m.add(`rim ${e} ${w} ${f}`, WOOD, 40, 1, (u, v) => { const a = f * TAU * u, q = mix(q0, q1, v); return [e * half + f * 0.03, Math.sin(a) * q, -Math.cos(a) * q * 1]; }, (_, u, v) => [u * q1 * TAU, v * 0.1]); m.add(`rim edge ${e} ${w} ${f}`, WOOD, 40, 1, (u, v) => { const a = f * TAU * u, q = f > 0 ? q1 : q0; return [e * half + mix(0.03, -0.03, v), Math.sin(a) * q, Math.cos(a) * q]; }, (_, u, v) => [u * q1 * TAU, v * 0.06]); }
  for (let k = 0; k < N; k++) for (const e of [-1, 1]) { const a = TAU * k / N + 0.1; m.log(`spoke ${k} ${e}`, WOOD, [e * half, Math.sin(a) * 0.12, Math.cos(a) * 0.12], [e * half, Math.sin(a) * (r - 0.05), Math.cos(a) * (r - 0.05)], 0.034, 0.028, 6); }
  for (let k = 0; k < 24; k++) { const a = TAU * k / 24; m.log("board " + k, PALE_WOOD, [-half - 0.02, Math.sin(a) * (r - 0.03), Math.cos(a) * (r - 0.03)], [half + 0.02, Math.sin(a) * (r - 0.03), Math.cos(a) * (r - 0.03)], 0.026, 0.026, 6); }
});
/** The wheel with the handles, on the end of the axle: eight spokes that stand out beyond its rim. Whoever has built it had once built ships. */
export const handWheel = (): Surface[] => made((m) => {
  const x = WHEEL.hand + 0.42, R = 0.50; m.turnedAlong("hand hub", BRASS, [x - 0.07, 0, 0], [[0.001, 0], [0.085, 0.004], [0.10, 0.05], [0.10, 0.09], [0.07, 0.135], [0.001, 0.14]]); m.add("hand rim", WOOD, 40, 10, (u, v) => { const a = TAU * u, b = TAU * v, q = R + 0.034 * Math.cos(b); return [x + 0.030 * Math.sin(b), Math.sin(a) * q, Math.cos(a) * q]; }, (_, u, v) => [u * TAU * R, v * 0.2]);
  m.add("hand band", BRASS, 40, 6, (u, v) => { const a = TAU * u, b = Math.PI * (v - 0.5), q = R + 0.012 * Math.sin(b); return [x + 0.031 + 0.004 * Math.cos(b), Math.sin(a) * q, Math.cos(a) * q]; });
  for (let k = 0; k < 8; k++) { const a = TAU * k / 8, d: P3 = [0, Math.sin(a), Math.cos(a)]; m.log("hand spoke " + k, WOOD, [x, d[1] * 0.08, d[2] * 0.08], [x, d[1] * R, d[2] * R], 0.019, 0.021, 8); m.turnedAlong("handle " + k, WOOD, [x, d[1] * (R + 0.03), d[2] * (R + 0.03)], [[0.014, 0], [0.024, 0.03], [0.017, 0.07], [0.026, 0.115], [0.021, 0.155], [0.001, 0.165]], d); }
});
/** One bucket with its piece of the chain, which runs through the origin; the bucket hangs outside of it. */
export const bucket = (): Surface[] => made((m) => {
  const each = ROUND / BUCKETS, SLIMY = of(WORN, [0.17, 0.12, 0.075], 1, 0.35); m.turned("bucket", SLIMY, 0, -0.26, 0.20, [[0.115, 0], [0.135, 0.12], [0.155, 0.25]], { round: 12, fine: 1 }); m.turned("bucket inside", SLIMY, 0, -0.26, 0.20, [[0.001, 0.02], [0.11, 0.025], [0.148, 0.25]], { round: 12, fine: 1, inner: true }); for (const y of [-0.22, -0.06]) m.turned("hoop " + y, IRON, 0, y, 0.20, [[y < -0.1 ? 0.124 : 0.147, 0], [y < -0.1 ? 0.128 : 0.151, 0.025]], { round: 12, fine: 1 });
  // (In so many pieces that it can bend over the wheel.)
  for (const e of [-1, 1]) m.add("chain " + e, IRON, 4, 10, (u, v) => { const t = TAU * u; return [e * 0.17 + Math.cos(t) * 0.011, (v - 0.5) * each, 0.02 - Math.sin(t) * 0.011]; }, (_, u, v) => [v * each, u * 0.07]);
});
/** What lies in the basin afterwards: a shell as large as two fists, with a mouth of mother-of-pearl, and nothing like it lives in any desert. */
export const shell = (): Surface[] => made((m) => {
  const at = (t: number, b: number, k = 1): P3 => { const a = t * TAU * 3.1, g = Math.exp(0.42 * (a - TAU * 3.1)), R = 0.098 * g, r = 0.066 * g * k * (1 + 0.07 * Math.sin(b * 9)), h = 0.150 * (1 - g); return [Math.cos(a) * (R + r * Math.cos(b)), h + r * Math.sin(b) + 0.03, Math.sin(a) * (R + r * Math.cos(b))]; };
  m.add("shell", of(WORN, [0.78, 0.66, 0.53], 0.7, 0.35), 90, 14, (u, v) => at(u, -TAU * v), (_, u, v) => [u * 1.6, v * 0.3]); m.add("shell mouth", of(WORN, [0.93, 0.66, 0.58], 0.15, 0.8), 14, 4, (u, v) => at(mix(0.93, 0.999, v), TAU * u, 0.94));
});

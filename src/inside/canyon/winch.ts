// The great basket on its winch: how it comes up out of the canyon through the hole in the floor and goes on up past the galleries, and what else hangs on the same ropes: a net of stones that sinks while it rises. Almost up, it pulls loose a long cloth that lies rolled up under the gallery: that falls open before the eyes of whoever turns the winch, and everything on it swims and flies up to where, in the end, the old hanging is drawn from the cave.
// No picture in it but the form of the things that move; whoever draws them (render/inside/canyon/winch.ts) shows them.
import { PAINTED, smooth, TAU, WORN, WOVEN, type P3, type Surface } from "../form";
import { CLAY, IRON, maker, of } from "../things";
import { CREAM, DARK, kit, POLE, ROPE, SAFFRON, TERRA, TRUNK, wicker, wool, wound, type Kit } from "./kit";
import { BANNER, front, HOLE } from "./plan";

/** How deep down the basket hangs at first, how high it goes in the end (the floor of it, m); the axle of the wheel over it; the net of stones: where, from which height to which. */
export const DEEP = -13.5, HIGH = 10.3, WHEEL = { x: HOLE.x + 0.42, y: 13.12, z: HOLE.z, r: 0.42 } as const, STONES = { x: front(7.08, 0, 2.74)[0], z: front(7.08, 0, 2.74)[2], from: 11.2, to: 3.75 } as const;
/** At this height of the basket the long cloth comes loose; so long it is. */
export const LOOSE = HIGH - 3.7, LONG = BANNER.top - BANNER.foot;
/** So fast it goes at most (m/s), and so far with every turn of the drum (m): there are blocks between them. Out in the air, where nothing can catch on anything, it comes up faster: one soon sees what one is doing. */
const PACE = 1.55, FREE = 2.6, EACH = 2.9;
export interface Winch {
  /** Where the basket is (m), how fast it goes, how far the drum has turned (radians). */
  high: number; speed: number; turn: number;
  /** How far it swings: along x and z, and how fast. */
  sway: [number, number]; swings: [number, number];
  /** How far the hanging is drawn up, 0 to 1. */
  drawn: number; clicks: number;
  /** The long cloth: how much of it has fallen open, 0 to 1, and how fast it falls (m/s); how far its foot swings (m), and how fast; how much it still flaps. */
  fallen: number; falls: number; swing: number; swung: number; flaps: number;
}
export const newWinch = (): Winch => ({ high: DEEP, speed: 0, turn: 0, sway: [0.03, 0], swings: [0, 0.02], drawn: 0, clicks: 0, fallen: 0, falls: 0, swing: 0, swung: 0, flaps: 0 });
/** One step. `held`: somebody turns it. Let go, it stops at once: a catch falls into its teeth. Tells what has just happened: the catch has clicked, the basket has passed the floor, the long cloth has come loose, has fallen open, the basket is all the way up. */
export function turnWinch(w: Winch, held: boolean, dt: number): "click" | "passes" | "loose" | "open" | "up" | null {
  const left = HIGH - w.high, want = held ? (PACE + (FREE - PACE) * smooth(-1.6, -4.2, w.high)) * Math.min(1, 0.12 + left / 0.9) : 0; w.speed += ((left <= 0.004 ? 0 : want) - w.speed) * (1 - Math.exp(-(held ? 1.1 : 6) * dt)); if (!held && w.speed < 0.02) w.speed = 0; if (left <= 0.004 && w.speed < 0.02) w.speed = 0;
  const was = w.high; w.high = Math.min(HIGH, w.high + w.speed * dt); w.turn += (w.high - was) / EACH * TAU; w.drawn = smooth(HIGH - 2.0, HIGH - 0.05, w.high);
  // It hangs on a long rope: the longer, the slower it swings; the hands on the winch are never quite even.
  const long = Math.max(1.5, WHEEL.y - w.high - 1.6), pull = 9.8 / long; for (const k of [0, 1] as const) { w.swings[k] += (-pull * w.sway[k] - 0.12 * w.swings[k] + w.speed * 0.022 * Math.sin(w.turn * (k ? 1 : 0.7) * 2 + k)) * dt; w.sway[k] += w.swings[k] * dt; }
  // Once loose the cloth needs nobody any more: it unrolls under its own weight, its rod strikes the end of it, and then it swings and flaps for a while.
  const shut = w.fallen < 1; if (shut && w.high >= LOOSE) { w.falls += (5.8 - 0.35 * w.falls) * dt; w.fallen = Math.min(1, w.fallen + w.falls * dt / LONG); if (w.fallen === 1) { w.swung = 0.85; w.flaps = 1; w.falls = 0; } }
  w.swung += (-2.3 * w.swing - 0.42 * w.swung) * dt; w.swing += w.swung * dt; w.flaps *= Math.exp(-0.75 * dt);
  const clicks = Math.floor(w.turn / 0.7); if (was < 0 && w.high >= 0) return "passes"; if (was < LOOSE && w.high >= LOOSE) return "loose"; if (shut && w.fallen === 1) return "open"; if (was < HIGH - 0.02 && w.high >= HIGH - 0.02) return "up"; if (clicks > w.clicks) { w.clicks = clicks; return "click"; } return null;
}

const made = (f: (m: ReturnType<typeof maker>, k: Kit) => void): Surface[] => { const s: Surface[] = [], m = maker(s, []); f(m, kit(s, m)); return s; };
/** The drum with its rope, on its axle along z through the origin, and the spokes with which one turns it. */
export const drum = (): Surface[] => made((m, k) => {
  m.turnedAlong("drum", TRUNK, [0, 0, -0.40], [[0.001, 0], [0.19, 0], [0.20, 0.03], [0.145, 0.05], [0.145, 0.75], [0.20, 0.77], [0.19, 0.80], [0.001, 0.80]], [0, 0, 1]); k.logs("axle", DARK, [[[[0, 0, -0.62], [0, 0, 0.62]], 0.045]], { round: 10, step: 2 });
  m.add("coils", ROPE, 13, 27, (u, v) => { const a = -TAU * u, t = v * 9, q = 0.150 + 0.034 * Math.abs(Math.sin(Math.PI * (t + u))) ** 0.7; return [Math.cos(a) * q, Math.sin(a) * q, -0.26 + 0.50 * v]; }, (_, u, v) => [u * 1.05, v * 0.30]);
  k.logs("spokes", POLE, [0, 1, 2, 3].flatMap((i) => [-0.43, 0.43].map((z) => { const a = i * Math.PI / 2 + (z > 0 ? 0.4 : 0), c = Math.cos(a), s = Math.sin(a); return [[[c * 0.12, s * 0.12, z], [c * 0.52, s * 0.52, z]], 0.026, 0.020] as const; })), { round: 6, step: 2 });
});
/** The wheel under the roof over which the rope runs. (It turns, but is so far up that it may be a part of the hall: canyon.glsl.ts turns it.) */
export function pulley(m: ReturnType<typeof maker>, k: Kit): void {
  const { x, y, z, r } = WHEEL; m.add("wheel rim", DARK, 22, 6, (u, v) => { const a = -TAU * u, w = TAU * v, q = r + 0.02 + (Math.cos(w) > 0 ? 0.028 * Math.abs(Math.sin(w)) - 0.004 : 0.055 * Math.cos(w)); return [x + Math.cos(a) * q, y + Math.sin(a) * q, z + Math.sin(w) * 0.055]; }, (_, u, v) => [u * TAU * r, v * 0.3]);
  k.logs("wheel spokes", TRUNK, [0, 1, 2].map((i) => { const a = i * Math.PI / 3, c = Math.cos(a) * r, s = Math.sin(a) * r; return [[[x - c, y - s, z], [x + c, y + s, z]], 0.030] as const; }), { round: 6, step: 2 });
}
/** The basket: its floor at the origin; what is in it; four ropes that meet in a ring. */
export const basket = (): Surface[] => made((m, k) => {
  const R = 0.74, H = 0.86, ring = 2.0, W = wicker([0.47, 0.325, 0.185], 0.034);
  m.add("basket", W, 30, 5, (u, v) => { const a = TAU * u, q = R * (0.80 + 0.20 * Math.sin(v * Math.PI / 2) + 0.012 * Math.sin(a * 5 + v * 3)); return [Math.sin(a) * q, H * v, Math.cos(a) * q]; }, (_, u, v) => [u * TAU * R, v * H]); m.add("basket in", W, 26, 2, (u, v) => { const a = -TAU * u, q = (R - 0.03) * (0.82 + 0.18 * Math.sin(v * Math.PI / 2)); return [Math.sin(a) * q, 0.05 + (H - 0.05) * v, Math.cos(a) * q]; }, (_, u, v) => [u * TAU * R, v * H]); m.add("basket floor", W, 24, 2, (u, v) => { const a = TAU * u, q = R * 0.80 * v; return [Math.sin(a) * q, 0.002, Math.cos(a) * q]; }, (p) => [p[0], p[2]]);
  m.add("basket rim", W, 30, 7, (u, v) => { const a = TAU * u, w = TAU * v, q = R + 0.045 * Math.cos(w); return [Math.sin(a) * q, H + 0.045 * Math.sin(w), Math.cos(a) * q]; }, (_, u, v) => [u * TAU * R, v * 0.28]);
  k.logs("basket ropes", ROPE, [0, 1, 2, 3].map((i) => { const a = i * TAU / 4 + 0.6; return [[[Math.sin(a) * (R + 0.03), H - 0.12, Math.cos(a) * (R + 0.03)], [Math.sin(a) * R * 0.62, H + 0.55, Math.cos(a) * R * 0.62], [0, ring, 0]], 0.016] as const; }), { round: 6, step: 0.7 }); m.add("ring", IRON, 12, 5, (u, v) => { const a = TAU * u, w = TAU * v, q = 0.065 + 0.012 * Math.cos(w); return [Math.cos(a) * q, ring + 0.055 + Math.sin(a) * q, 0.012 * Math.sin(w)]; });
  // Wool from down there, white as it comes from the sheep; jars; blue clay from the river.
  for (const [i, x, z, s, dye] of [[0, -0.26, 0.20, 1, CREAM], [1, 0.25, 0.27, 0.9, CREAM], [2, 0.02, -0.30, 1.05, SAFFRON]] as const) m.turned("bale " + i, wool(dye as P3, i === 2 ? 0.12 : 0), x, 0.30, z, [[0.20 * s, 0], [0.30 * s, 0.14 * s], [0.31 * s, 0.40 * s], [0.20 * s, 0.60 * s], [0.06, 0.66 * s], [0.10, 0.76 * s], [0.02, 0.75 * s]], { round: 13, fine: 1, turn: i, squash: 0.9 });
  k.pots("jar", CLAY, [[0.08, 0], [0.17, 0.12], [0.19, 0.30], [0.13, 0.46], [0.08, 0.52], [0.105, 0.57], [0, 0.50]], [[0.40, 0.36, -0.22], [-0.42, 0.34, -0.20, 0.86]], { round: 12 }); k.pots("balls", wound(TERRA), [[0.03, 0.01], [0.078, 0.055], [0.066, 0.118], [0, 0.150]], [[0.02, 0.78, 0.16], [0.17, 0.80, 0.02], [-0.10, 0.80, 0.02]], { round: 10 });
});
/** All that hangs on ropes and moves beside the winch, in one piece: which thing a point belongs to one sees by its x (canyon.glsl.ts puts it where it belongs). From 100 on four ropes, each as long as it has to be: from 0 up, and whatever would go farther than its wheel stays there. At 1000 the net of stones, the ring by which it hangs at the origin. At 2000 the long cloth: x along it, y how far from its pole, z its folds; and at 3000 the rod at its foot. */
export const hung = (): Surface[] => { const s = made((m, k) => {
  k.logs("ropes", ROPE, [1, 2, 3, 4].map((i) => [Array.from({ length: 2 }, (_, j): P3 => [i * 100, j * 27.2, 0]), 0.017] as const), { round: 5, step: 2.6 });
  const X = 1000; for (let i = 0; i < 6; i++) { const a = i * 2.4, q = i ? 0.17 : 0, r = 0.17 + 0.03 * Math.sin(i * 3); m.turned("stone " + i, of(WORN, [[0.50, 0.33, 0.25], [0.62, 0.49, 0.38], [0.42, 0.27, 0.20]][i % 3] as unknown as P3, 1.3), X + Math.sin(a) * q, -1.22 + (i % 3) * 0.18, Math.cos(a) * q, [[0.02, 0], [r * 0.8, r * 0.25], [r, r * 0.8], [r * 0.75, r * 1.35], [0.02, r * 1.6]], { round: 9, fine: 1, squash: 0.85, turn: i }); }
  const net: [P3[], number][] = []; for (let i = 0; i < 7; i++) for (const e of [1, -1]) { const pts: P3[] = []; for (let q = 0; q <= 6; q++) { const t = q / 6, a = i * TAU / 7 + e * t * 1.5, w = 0.38 * Math.sin(Math.PI * Math.min(1, 0.04 + t * 0.62) ** 0.8) * (t < 0.12 ? t / 0.12 : 1); pts.push([X + Math.sin(a) * w, -1.30 + t * 1.30, Math.cos(a) * w]); } net.push([pts, 0.009]); } k.logs("net", ROPE, net, { round: 3, step: 0.23 });
  m.add("long cloth", { skin: PAINTED, size: 6, tint: [1, 1, 1], shine: 0, rough: 1 }, 10, 54, (u, v) => [2 * X + (u - 0.5) * 2 * BANNER.half * (1 - 0.012 * Math.sin(v * 9)), (v - 1) * LONG, 0.034 * Math.sin(u * 11.5 + 0.8 + v * 2) * Math.sin(Math.PI * (0.12 + 0.86 * v)) + 0.012 * Math.sin(u * 26 + v * 5) * (1 - v) * v * 3], (_, u, v) => [v, 1 - u]);
  k.logs("rod", TRUNK, [[[[3 * X - BANNER.half - 0.10, 0, 0], [3 * X + BANNER.half + 0.10, 0, 0]], 0.030, 0.027]], { round: 8, step: 2 });
}); for (const q of s) if (q.name === "long cloth") q.lets = [0.4, 0.4, 0.4]; return s; };
/** The hanging before the way into the cave: its foot at the origin, its pole at the top; old, heavy, and worn at its edges. */
export const RUG = { wide: 1.72, high: 2.52 } as const;
export const rug = (): Surface[] => made((m) => {
  const { wide, high } = RUG, at = (u: number, v: number, e: number): P3 => [(u - 0.5) * wide * (1 - 0.02 * Math.sin(v * 5)), high * v + (v < 0.01 ? 0.03 * Math.sin(u * 19) : 0), 0.045 * Math.sin(u * 9 + v * 1.5) * (1.1 - 0.7 * v) + 0.02 * Math.sin(u * 23 + 1) * (1 - v) + e];
  m.add("rug", { skin: PAINTED, size: 5, tint: [1, 1, 1], shine: 0, rough: 1 }, 14, 24, (u, v) => at(u, v, 0.012), (_, u, v) => [v, 1 - u]); m.add("rug behind", { skin: WOVEN, size: 0, tint: [0.40, 0.31, 0.21], shine: 0, rough: 1 }, 14, 24, (u, v) => at(1 - u, v, -0.012), (_, u, v) => [u * wide, v * high]);
});

// What works in the houses in the sea: the lens of the lighthouse. One takes hold of its wheel, and slowly it turns; four beams go round with it. Once one of them falls on her who hangs over the gate, and who once went before a ship, a last piece of its
// light goes on from the mirror on her breast to a door that nobody would have taken for one. How it turns and when it catches stands here; whoever draws it (render/inside/works/coast.ts) shows it.
import { clamp, mix, smooth, TAU, type P3, type Surface } from "../form";
import { maker } from "../things";
import { HALL, inBay, LENS, shell, WHEEL } from "./shape";
import { bar, BLACK_IRON, BRASS, cross, GREY, OLD_BRASS, TARRED, TEAK, through3 } from "./kit";

const FOURTH = Math.PI / 2;
export interface Lens {
  /** How far it is turned (radians; at 0 a beam falls on her), how fast it turns. */
  turn: number; speed: number;
  /** For so long it still stays where it has caught (s); a beam falls on her just now, 0 to 1; it has done so once. */
  rests: number; shines: number; found: boolean;
  /** How far the plank door stands open (radians). */
  leaf: number;
}
/** Before the first time it has to go this far; so fast it goes at most; so long it stays there. */
export const AWAY = 1.30, FAST = 0.21, STAYS = 6.5;
export const newLens = (): Lens => ({ turn: -AWAY, speed: 0, rests: 0, shines: 0, found: false, leaf: 0 });
/** One step: `held`: somebody turns the wheel. It is heavy, and runs on a little. Tells what has just happened: a tooth of its gear has gone by, or it has caught. */
export function turnLens(l: Lens, held: boolean, dt: number): "tooth" | "catches" | null {
  l.rests = Math.max(0, l.rests - dt); l.speed += ((held && l.rests <= 0 ? FAST : 0) - l.speed) * (1 - Math.exp(-(held ? 1.3 : 1.7) * dt)); if (!held && l.speed < 0.004) l.speed = 0; if (l.rests > 0) l.speed = 0;
  const from = l.turn, next = Math.ceil((from + 1e-6) / FOURTH) * FOURTH; l.turn += l.speed * dt; let what: "tooth" | "catches" | null = Math.floor(from * 9) !== Math.floor(l.turn * 9) ? "tooth" : null;
  // (Right before the place it falls into a notch that somebody has filed there long ago.)
  if (l.turn >= next - 0.012 && from < next - 0.012) { l.turn = next; l.speed = 0; l.rests = STAYS; l.found = true; what = "catches"; }
  const off = Math.abs(l.turn - Math.round(l.turn / FOURTH) * FOURTH), want = smooth(0.055, 0.012, off); l.shines += (want - l.shines) * (1 - Math.exp(-(want > l.shines ? 1.6 : 4) * dt)); return what;
}
/** At night, while nobody holds the wheel, clockwork turns the lens: slowly, all the time. That is only shown: how far a guest has got stands in `Lens` and does not move with it. `off`: so much farther than `Lens.turn` it is turned (radians), and how fast that grows; `to`: how far off it will be when the lens catches, once somebody
 * has taken hold of the wheel; `waits`: so long it still leaves the wheel to whoever has just let go of it (s); `glint`: a beam passes over her just now, 0 to 1. */
export interface Clockwork { off: number; speed: number; to: number | null; waits: number; glint: number }
/** So fast it goes (one of the four beams passes every fourteen seconds); so long it waits after somebody has let go half way. */
export const DRIVE = 0.11, LEAVES = 8;
export const newClockwork = (): Clockwork => ({ off: 0, speed: 0, to: null, waits: 0, glint: 0 });
/** One step, after `turnLens` (`was`: how far the lens was turned before it). Whoever takes hold of the wheel leads the next beam to her, however far off that is: beam and wheel arrive in the same moment, and where the lens catches the light lies on her as it does by day. By day the clockwork stands still. `night`: 0 to 1. */
export function runClockwork(c: Clockwork, l: Lens, was: number, held: boolean, night: number, dt: number): void {
  const moved = l.turn - was, left = Math.ceil((was + 1e-6) / FOURTH) * FOURTH - was;
  if (moved > 0) {
    // (At least half as far as the wheel goes itself: one has to see that it moves.)
    c.to ??= Math.ceil((c.off - 0.5 * left) / FOURTH - 1e-9) * FOURTH; c.speed = 0; c.waits = LEAVES; if (left - moved < 1e-9) { c.off = 0; c.to = null; c.waits = 0; } else c.off += (c.to - c.off) * moved / left;
  } else if (!held && (c.waits = Math.max(0, c.waits - dt)) <= 0) {
    c.to = null; const drives = l.rests <= 0 && night > 0.3; c.speed += ((drives ? DRIVE : 0) - c.speed) * (1 - Math.exp(-0.9 * dt)); c.off += c.speed * dt; if (night <= 0.3) c.off += clamp(Math.round(c.off / FOURTH) * FOURTH - c.off, -0.2 * dt, 0.2 * dt);
    // (It looks the same after every quarter: more need not be kept.)
    if (c.off >= FOURTH - 1e-9) c.off = Math.max(0, c.off - FOURTH);
  }
  const at = l.turn + c.off, away = Math.abs(at - Math.round(at / FOURTH) * FOURTH), want = night > 0.3 && c.off !== 0 && l.shines < 0.05 ? smooth(0.085, 0.02, away) : 0; c.glint += (want - c.glint) * (1 - Math.exp(-(want > c.glint ? 5 : 3) * dt));
}
/** The door gives way to whoever comes near (m); and once its place has been shown it stands ajar. */
export function moveLeaf(l: Lens, near: number, dt: number): void { const want = near < 1.45 ? 1.72 : near < 2.1 && l.leaf > 0.5 ? 1.72 : l.found ? 0.20 : 0; l.leaf += clamp(want - l.leaf, -0.9 * dt, 2.3 * dt); }

type Making = ReturnType<typeof maker>;
const made = (f: (m: Making) => void): Surface[] => { const s: Surface[] = []; f(maker(s, [])); return s; };
/** What holds the glass: a toothed ring, eight uprights, hoops, a crown with a ball. Round the axis of the lens, y as in the hall. */
export const lensFrame = (): Surface[] => made((m) => {
  const { low, high, r, y } = LENS, hoop = (name: string, h: number, q: number, tall: number, deep: number): void => { m.turned(name, BRASS, 0, h, 0, [[q - deep, 0], [q, 0], [q, tall], [q - deep, tall]], { round: 36, fine: 1 }); };
  m.turned("gear", OLD_BRASS, 0, low - 0.18, 0, [[0.30, 0], [0.86, 0], [0.92, 0.02], [0.92, 0.10], [0.86, 0.12], [0.30, 0.13]], { round: 40, fine: 1 }); m.add("teeth", OLD_BRASS, 180, 1, (u, v) => { const k = Math.round(u * 180), a = TAU * (k - (k % 2) * 0.1) / 180, q = 0.922 + ((k >> 1) % 2 ? 0.032 : 0); return [Math.sin(a) * q, low - 0.155 + 0.085 * v, Math.cos(a) * q]; });
  hoop("foot hoop", low - 0.05, 0.80, 0.07, 0.10); hoop("low hoop", y - 0.66, r + 0.02, 0.055, 0.05); hoop("high hoop", y + 0.61, r + 0.02, 0.055, 0.05); hoop("top hoop", high - 0.06, 0.58, 0.07, 0.10);
  for (let k = 0; k < 8; k++) { const a = TAU * (k + 0.5) / 8, W = through3([[0.76, low - 0.02, 0], [0.98, low + 0.42, 0], [r + 0.03, y - 0.62, 0], [r + 0.035, y, 0], [r + 0.03, y + 0.62, 0], [0.90, y + 1.18, 0], [0.55, high - 0.02, 0]]); bar(m, "upright " + k, BRASS, { way: (t) => { const [q, h] = W(t); return [Math.sin(a) * q, h, Math.cos(a) * q]; }, face: [Math.sin(a), 0, Math.cos(a)], wide: 0.040, deep: 0.055, n: 11, worn: 0.008, flat: true }); }
  m.turned("crown", BRASS, 0, high, 0, [[0.56, 0], [0.60, 0.02], [0.52, 0.07], [0.30, 0.16], [0.13, 0.22], [0.07, 0.27], [0.10, 0.32], [0.115, 0.375], [0.09, 0.43], [0.03, 0.47], [0.001, 0.56]], { round: 26, fine: 1 });
});
/** The outline of the glass: how far out it stands in each height (m over the middle). In its middle eight round eyes, below and above them hoops of prisms. */
export const glassAt = (h: number): number => { const { r } = LENS, up = Math.abs(h) - 0.62; return up <= 0 ? r : h > 0 ? r - 0.60 * (up / 0.97) ** 1.45 : r - 0.40 * (up / 0.80) ** 1.5; };

/** The wheel by which one turns it: like one that once steered a ship. Round its own axle, which lies along z. */
export const lensWheel = (): Surface[] => made((m) => {
  const R = 0.40; m.turnedAlong("hub", BRASS, [0, 0, -0.07], [[0.001, 0], [0.070, 0.004], [0.085, 0.05], [0.085, 0.09], [0.055, 0.135], [0.001, 0.14]], [0, 0, 1]); m.add("rim", TEAK, 32, 8, (u, v) => { const a = TAU * u, b = TAU * v, q = R + 0.030 * Math.cos(b); return [Math.cos(a) * q, Math.sin(a) * q, 0.027 * Math.sin(b)]; }, (_, u, v) => [u * TAU * R, v * 0.2]); for (const e of [1, -1]) m.add("band " + e, BRASS, 32, 1, (u, v) => { const a = TAU * u * e, q = R + 0.022 * (v - 0.5); return [Math.cos(a) * q, Math.sin(a) * q, e * 0.0285]; });
  for (let k = 0; k < 8; k++) { const a = TAU * k / 8, d: P3 = [Math.cos(a), Math.sin(a), 0]; m.log("spoke " + k, TEAK, [d[0] * 0.07, d[1] * 0.07, 0], [d[0] * R, d[1] * R, 0], 0.016, 0.018, 7); limb(m, "handle " + k, TEAK, (t) => [d[0] * (R + 0.025 + 0.145 * t), d[1] * (R + 0.025 + 0.145 * t), 0], (t) => t > 0.99 ? 0.001 : 0.012 + 0.010 * Math.sin(t * 9.2) ** 2, 8, 9, [0, 0, 1]); }
});
/** What the wheel stands on, and the shaft that goes from it to the gear: part of the hall. */
export function wheelPost(m: Making): void {
  const s = Math.sin(WHEEL.a), c = Math.cos(WHEEL.a), P = (q: number, y: number, x = 0): P3 => [s * q + c * x, y, c * q - s * x], y0 = HALL.deck; m.turned("wheel post", TEAK, s * (WHEEL.r - 0.16), y0, c * (WHEEL.r - 0.16), [[0.20, 0], [0.20, 0.05], [0.15, 0.09], [0.10, 0.16], [0.085, 0.45], [0.11, 0.70], [0.075, 0.78], [0.10, 0.88], [0.10, 1.10], [0.06, 1.16], [0.001, 1.18]], { round: 12, fine: 1 });
  m.log("wheel shaft", BLACK_IRON, P(0.96, WHEEL.y + 0.02), P(WHEEL.r, WHEEL.y), 0.024, 0.024, 7); m.turnedAlong("wheel pinion", OLD_BRASS, P(0.93, WHEEL.y + 0.02), [[0.001, 0], [0.085, 0.003], [0.085, 0.055], [0.001, 0.06]], [s, 0, c]);
}

/** Something round along any way, thick as told. */
function limb(m: Making, name: string, stuff: Surface["stuff"], way: (t: number) => P3, thick: (t: number, a: number) => number, round: number, n: number, face: P3 = [0, 1, 0]): void {
  let long = 0; for (let i = 0; i < 8; i++) { const a = way(i / 8), b = way((i + 1) / 8); long += Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); }
  m.add(name, stuff, round, n, (u, v) => { const e = 0.01, a = way(Math.max(0, v - e)), b = way(Math.min(1, v + e)), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), T: P3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l], E0 = cross(face, T), q = Math.hypot(...E0) || 1, E: P3 = [E0[0] / q, E0[1] / q, E0[2] / q], F = cross(T, E), w = TAU * u, r = thick(v, w), p = way(v), x = Math.cos(w) * r, y = Math.sin(w) * r; return [p[0] + E[0] * x + F[0] * y, p[1] + E[1] * x + F[1] * y, p[2] + E[2] * x + F[2] * y]; }, (_, u, v) => [v * long + name.length * 0.7, u * 0.24]);
}
/** She who once went before a ship: wood as grey as driftwood, her face worn smooth by water. She leans out over the gate; one hand lies under the mirror on her breast, the other points down along the wall. Made as if she pointed to +x; the origin is her breast,
 * she looks to -z. */
export const figurehead = (): Surface[] => made((m) => {
  const WOOD = { ...GREY, tint: [0.47, 0.40, 0.305] as P3, rough: 0.7, shine: 0.10 }, HAIR = { ...GREY, tint: [0.33, 0.255, 0.17] as P3, rough: 0.9 }, DRESS = { ...GREY, tint: [0.335, 0.375, 0.355] as P3, rough: 0.8 };
  // Her body, from the scroll in which it ends up to the neck: height, half its width and depth, how far it is set back, how deep its folds are.
  const B: readonly (readonly number[])[] = [[-1.62, 0.05, 0.05, 0.98, 0], [-1.50, 0.11, 0.13, 0.86, 0.03], [-1.25, 0.17, 0.20, 0.64, 0.07], [-0.95, 0.225, 0.255, 0.42, 0.11], [-0.65, 0.235, 0.245, 0.25, 0.10], [-0.40, 0.205, 0.185, 0.15, 0.06], [-0.25, 0.180, 0.150, 0.115, 0.03], [-0.08, 0.205, 0.170, 0.075, 0.012], [0.06, 0.225, 0.175, 0.065, 0.004], [0.19, 0.235, 0.135, 0.095, 0], [0.27, 0.150, 0.095, 0.105, 0], [0.33, 0.070, 0.070, 0.095, 0], [0.42, 0.062, 0.066, 0.080, 0]];
  const N = B.length - 1, at = (v: number): number[] => { const k = clamp(v, 0, 1) * N, i = Math.min(N - 1, Math.floor(k)), f = k - i, a = B[Math.max(0, i - 1)], b = B[i], c = B[i + 1], d = B[Math.min(N, i + 2)]; return b.map((_, q) => { const m0 = (c[q] - a[q]) / 2, m1 = (d[q] - b[q]) / 2, g = f * f, h = g * f; return (2 * h - 3 * g + 1) * b[q] + (h - 2 * g + f) * m0 + (-2 * h + 3 * g) * c[q] + (h - g) * m1; }); };
  const body = (from: number, to: number, name: string, stuff: typeof WOOD, nv: number, more = 0): void => m.add(name, stuff, 30, nv, (u, v) => { const [y, w, d, back, fold] = at(mix(from, to, v)), a = TAU * u, f = 1 + fold * (Math.sin(a * 7 + y * 5) * 0.62 + Math.sin(a * 11 - y * 9) * 0.38), front = Math.cos(a), bust = 0.045 * Math.exp(-(((y - 0.03) / 0.085) ** 2)) * (Math.exp(-(((Math.sin(a) * w - 0.095) / 0.07) ** 2)) + Math.exp(-(((Math.sin(a) * w + 0.095) / 0.07) ** 2))) * (front > 0 ? 1 : 0); return [-Math.sin(a) * (w + more) * f, y, back - front * ((d + more) * f + bust)]; }, (p, u) => [p[1] * 1.0 + 3, u * 1.3]);
  body(0, 0.60, "dress", DRESS, 18, 0.012); body(0.565, 1, "body", WOOD, 13);
  // (A hem and a girdle of rope, and the scroll below, where she grew out of the bow.)
  limb(m, "girdle", { ...TARRED, tint: [0.30, 0.215, 0.10] }, (t) => { const a = TAU * t * 0.9999, [y, w, d, back] = at(0.49); return [-Math.sin(a) * (w + 0.025), y + 0.02 * Math.cos(a), back - Math.cos(a) * (d + 0.025)]; }, () => 0.022, 6, 22);
  { const S = through3([[0, -1.30, 0.62], [0, -1.58, 0.86], [0, -1.68, 1.12], [0, -1.55, 1.34], [0, -1.36, 1.28], [0, -1.36, 1.12], [0, -1.47, 1.12]]); limb(m, "scroll", HAIR, S, (t) => mix(0.135, 0.035, t), 10, 18, [1, 0, 0]); }
  // Head, hair that flows back into what carries her, a braid round it.
  m.add("head", WOOD, 20, 13, (u, v) => { const a = TAU * u, w = Math.PI * (v - 0.5), k = Math.cos(w), y = Math.sin(w), f = Math.cos(a), x = Math.sin(a) * k; /* (What water has left of a face: a brow, a nose, a chin.) */ const nose = f > 0 ? 0.021 * Math.exp(-((x / 0.17) ** 2)) * smooth(0.45, -0.05, y) * smooth(-0.42, -0.12, y) : 0, eyes = f > 0 ? 0.013 * (Math.exp(-(((x - 0.36) / 0.20) ** 2)) + Math.exp(-(((x + 0.36) / 0.20) ** 2))) * Math.exp(-(((y - 0.10) / 0.14) ** 2)) : 0, chin = f > 0 ? 0.010 * Math.exp(-((x / 0.3) ** 2) - ((y + 0.72) / 0.18) ** 2) : 0; return [-x * 0.098, 0.545 + y * 0.135, 0.055 - f * k * 0.112 - nose + eyes - chin]; });
  m.add("hair", HAIR, 22, 10, (u, v) => { const a = TAU * u, w = Math.PI * (v - 0.5), k = Math.cos(w), y = Math.sin(w), f = Math.cos(a), g = 1 + 0.05 * Math.sin(a * 13 + y * 6), face = f > 0 ? smooth(0.62, 0.15, y) * smooth(0.25, 0.85, f) : 0; return [-Math.sin(a) * k * 0.118 * g * (1 - 0.35 * face), 0.565 + y * 0.140, 0.075 - f * k * 0.120 * g * (1 - 0.6 * face) + face * 0.03]; });
  limb(m, "braid", HAIR, (t) => { const a = -2.2 + 4.4 * t; return [Math.sin(a) * 0.122, 0.62 + 0.035 * Math.cos(a), 0.075 - Math.cos(a) * 0.112]; }, (t, w) => 0.021 * (1 + 0.22 * Math.sin(t * 60 + w)), 6, 24); for (const e of [-1, 0, 1]) limb(m, "lock " + e, HAIR, through3([[e * 0.07, 0.56, 0.16], [e * 0.13, 0.36, 0.25], [e * 0.15, 0.10, 0.30], [e * 0.10, -0.20, 0.36], [e * 0.13, -0.46, 0.48]]), (t, w) => mix(0.085, 0.02, t ** 1.4) * (1 + 0.14 * Math.sin(w * 5 + t * 9)), 9, 9);
  // The arm that points (its hand with one finger out), and the one that lies under the mirror.
  const ARM = through3([[0.205, 0.175, 0.09], [0.40, 0.12, 0.045], [0.60, -0.015, 0.00], [0.81, -0.16, -0.02], [0.92, -0.235, -0.025]]); limb(m, "arm", WOOD, ARM, (t, w) => mix(0.068, 0.031, t ** 0.8) * (1 + 0.10 * Math.exp(-(((t - 0.45) / 0.2) ** 2)) * Math.cos(w)), 10, 10); limb(m, "sleeve", DRESS, (t) => ARM(t * 0.52 - 0.0), (t, w) => mix(0.088, 0.072, t) * (1 + 0.09 * Math.sin(w * 5 + t * 8)) + (t > 0.93 ? -0.012 : 0), 14, 9);
  const H = through3([[0.905, -0.225, -0.025], [0.955, -0.262, -0.028], [1.00, -0.296, -0.030]]); limb(m, "hand", WOOD, H, (t, w) => 0.034 * (1 + 0.35 * Math.sin(Math.PI * t)) * (1 - 0.35 * Math.cos(w) ** 2) * (t > 0.96 ? 0.55 : 1), 10, 6); limb(m, "finger", WOOD, through3([[0.985, -0.276, -0.030], [1.055, -0.328, -0.034], [1.115, -0.372, -0.036]]), (t) => mix(0.0145, 0.009, t), 7, 5); limb(m, "thumb", WOOD, through3([[0.945, -0.235, -0.045], [0.985, -0.240, -0.070], [1.012, -0.262, -0.078]]), (t) => mix(0.014, 0.009, t), 6, 4);
  limb(m, "other arm", WOOD, through3([[-0.205, 0.175, 0.09], [-0.31, 0.02, 0.07], [-0.30, -0.145, 0.0], [-0.17, -0.165, -0.095], [-0.06, -0.150, -0.135]]), (t) => mix(0.068, 0.030, t ** 0.8), 10, 12); limb(m, "other sleeve", DRESS, (t) => through3([[-0.205, 0.175, 0.09], [-0.31, 0.02, 0.07], [-0.30, -0.145, 0.0], [-0.17, -0.165, -0.095], [-0.06, -0.150, -0.135]])(t * 0.46), (t, w) => mix(0.088, 0.075, t) * (1 + 0.09 * Math.sin(w * 5 + t * 8)), 14, 8); limb(m, "other hand", WOOD, through3([[-0.075, -0.152, -0.130], [-0.02, -0.148, -0.150], [0.035, -0.135, -0.160]]), (t, w) => 0.034 * (1 - 0.4 * Math.cos(w) ** 2) * (t > 0.95 ? 0.6 : 1), 10, 5);
  // The mirror: a disc of brass that somebody has kept bright.
  m.turnedAlong("mirror", { ...BRASS, tint: [0.75, 0.52, 0.24], shine: 0.9, rough: 0.05 }, [0, 0.0, -0.150], [[0.001, 0.020], [0.085, 0.018], [0.118, 0.012], [0.128, 0.016], [0.130, 0.004], [0.10, 0.0]].map(([r, h]) => [r, h] as const).reverse(), [0, 0, -1]);
});
/** Where the plank door has its middle, on that side (1: the right-hand one as one comes in). */
export const doorPlace = (bay: number): P3 => inBay(bay)(0, 1.18, shell(1.2));

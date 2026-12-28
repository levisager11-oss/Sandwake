// The bell of an abandoned haven: how it swings when somebody pulls at its rope, when it sounds, and what that does to the sand: with the third stroke it runs like water, and the drift before one of the doors is gone. And the draught, which knows the way: every now and then it goes through the house,
// and the flame of one's lamp ducks and leans to where it goes. No picture in here.
import { clamp, mix, onFloor, smooth, TAU, WORN, WOVEN, type P3, type Stuff, type Surface } from "../form";
import { of } from "../things";
import { BRONZE, GREY, made, SAND } from "./kit";
import { BELL, DRIFT } from "./shape";

export interface Bell {
  /** How far it hangs aside (radians), and how fast that changes; the same of its clapper. */
  a: number; v: number; c: number; cv: number;
  /** How often it has sounded; how much of the last stroke is still in the air, 0 to 1. */
  strokes: number; sound: number;
  /** How much of the drift has run out, 0 to 1; how much trickles from the dome, 0 to 1; since the third stroke (s). */
  gone: number; falls: number; since: number;
}
export const newBell = (): Bell => ({ a: 0, v: 0, c: 0, cv: 0, strokes: 0, sound: 0, gone: 0, falls: 0, since: 0 });
/** How fast it swings by itself (1/s); how hard one pulls; from how wide a swing on it sounds, and wider than that nobody gets it (radians). Its clapper has so much room. So many strokes it takes, and so long the sand runs (s). */
const W = 2.35, PULL = 0.60, SOUNDS = 0.60, MOST = 0.98, ROOM = 0.40; export const STROKES = 3, RUNS = 7.5;
/** How wide it swings. */
export const wide = (b: Bell): number => Math.acos(clamp(Math.cos(b.a) - b.v * b.v / (2 * W * W), -1, 1));
/** One step on. "rings": it has just sounded; "creaks": it has only turned round; "runs": the sand begins to move. */
export function stepBell(b: Bell, held: boolean, dt: number): "rings" | "creaks" | "runs" | null {
  let what: ReturnType<typeof stepBell> = null; const n = Math.max(1, Math.ceil(dt / 0.012)), h = dt / n;
  for (let i = 0; i < n; i++) {
    const was = b.v, far = wide(b); b.v += (-W * W * Math.sin(b.a) - (held ? 0.055 : 0.15) * b.v + (held && far < MOST ? PULL * (b.v >= 0 ? 1 : -1) : 0)) * h; b.a += b.v * h;
    // (The clapper hangs by itself, and is taken along.)
    b.cv += (-7.4 * Math.sin(b.c) - 0.5 * b.cv) * h; b.c += b.cv * h; const lim = clamp(b.c, b.a - ROOM, b.a + ROOM); if (lim !== b.c) { b.c = lim; b.cv = b.v; }
    if (was * b.v < 0 && Math.abs(b.a) > 0.12) { if (Math.abs(b.a) > SOUNDS) { b.strokes++; b.sound = 1; what = "rings"; } else if (what !== "rings") what = "creaks"; }
  }
  b.sound *= Math.exp(-0.42 * dt); if (!held && Math.abs(b.a) < 0.004 && Math.abs(b.v) < 0.01) b.a = b.v = 0;
  if (b.strokes >= STROKES) { const before = b.since; b.since += dt; b.gone = smooth(0.7, RUNS, b.since); b.falls = smooth(0, 1.4, b.since) * (1 - smooth(RUNS - 1, RUNS + 6, b.since)); if (before < 0.7 && b.since >= 0.7) return "runs"; } return what;
}
/** How far one has got with it, for the ring: every stroke is a third of the way. */
export const much = (b: Bell): number => b.strokes >= STROKES ? 1 : Math.min(0.98, (b.strokes + Math.min(1, wide(b) / SOUNDS) * 0.9) / STROKES);

/** The draught: how strong it is just now, 0 to 1. It comes every 20 to 40 seconds, and the oftener the longer one has not found what is here. */
export interface Draught { t: number; next: number; blows: number; since: number }
export const LASTS = 4.2;
export const newDraught = (): Draught => ({ t: 0, next: 9, blows: 0, since: 99 });
/** True when it begins. */
export function stepDraught(d: Draught, found: boolean, dt: number, dice: () => number): boolean {
  d.t += dt; d.since += dt; const s = d.since; d.blows = s < LASTS ? smooth(0, 0.55, s) * (1 - smooth(2.6, LASTS, s)) * (0.88 + 0.12 * Math.sin(s * 9)) : 0; d.next -= dt; if (d.next > 0) return false;
  d.next = (found ? 70 : mix(36, 19, clamp(d.t / 240, 0, 1))) + 9 * dice(); d.since = 0; return true;
}
/** How much of its light the lamp keeps meanwhile: it ducks at once, and comes back with a flutter. */
export const keeps = (d: Draught): number => { const s = d.since; if (s >= LASTS + 1) return 1; const down = smooth(0.05, 0.40, s) * (1 - smooth(2.3, LASTS, s)); return clamp(1 - 0.76 * down * (0.94 + 0.10 * Math.sin(s * 23) * Math.sin(s * 7)) + 0.10 * smooth(LASTS - 0.8, LASTS, s) * (1 - smooth(LASTS, LASTS + 1, s)), 0.2, 1.12); };

// --- How it looks ------------------------------------------------------------------------------------------------------------
const IRON_: Stuff = { skin: 3, size: 0.6, tint: [0.12, 0.085, 0.06], shine: 0.12, rough: 0.9 };
/** From its mouth to its crown: how wide, and how high over the mouth. */
const OUTSIDE = [[0.86, 0], [0.905, 0.004], [0.925, 0.035], [0.915, 0.085], [0.872, 0.17], [0.845, 0.215], [0.862, 0.225], [0.862, 0.245], [0.828, 0.258], [0.775, 0.36], [0.735, 0.47], [0.695, 0.61], [0.655, 0.78], [0.620, 0.96], [0.592, 1.14], [0.578, 1.24], [0.596, 1.25], [0.596, 1.27], [0.572, 1.28], [0.562, 1.36], [0.576, 1.37], [0.576, 1.39], [0.548, 1.40], [0.515, 1.50], [0.445, 1.60], [0.330, 1.68], [0.180, 1.73], [0.001, 1.75]] as const, INSIDE = [[0.001, 1.60], [0.36, 1.55], [0.50, 1.36], [0.56, 1.05], [0.62, 0.72], [0.70, 0.40], [0.79, 0.16], [0.86, 0]] as const;
const outline = (name: string, list: readonly (readonly [number, number])[], way: 1 | -1, round = 40): Surface => ({ name, stuff: way > 0 ? BRONZE : of(WORN, [0.075, 0.065, 0.045], 0.8, 0.12), nu: round, nv: list.length - 1, at: (u, v) => { const k = clamp(v, 0, 1) * (list.length - 1), i = Math.min(list.length - 2, Math.floor(k)), a = way * TAU * u, r = mix(list[i][0], list[i + 1][0], k - i); return [Math.sin(a) * r, -BELL.mouth + mix(list[i][1], list[i + 1][1], k - i), Math.cos(a) * r]; }, lay: (p, u) => [u * 4.4, p[1] + BELL.mouth] });
/** The bell with the timber it hangs from, its axle, and the wheel with the rope at the end of that; all of it turns round the x-axis. */
export const bellForm = (): Surface[] => [outline("bell", OUTSIDE, 1), outline("bell inside", INSIDE, -1), ...made((m) => {
  m.log("axle", GREY, [-BELL.posts - 0.32, 0, 0], [BELL.rope + 0.24, 0, 0], 0.085, 0.085, 10); m.box("headstock", GREY, 0, -0.26, 0, 0.60, 0.50, 0.15, 0, { worn: 0.04, below: true }); for (const e of [-1, 1]) m.box("strap " + e, IRON_, e * 0.34, -0.36, 0, 0.045, 0.63, 0.162, 0, { worn: 0.02, below: true }); for (const e of [-1, 1]) m.log("crown " + e, BRONZE, [e * 0.30, -0.24, 0], [e * 0.20, -0.46, 0], 0.050, 0.062, 8);
  const R = BELL.wheel, x = BELL.rope; for (const [n, k] of [["out", 0], ["side", 1], ["in", 2], ["back", 3]] as const) m.add("rope wheel " + n, GREY, 32, 1, (u, v) => { const corner = (j: number): [number, number] => ([[-0.035, R], [0.035, R], [0.035, R - 0.085], [-0.035, R - 0.085]] as const)[j % 4] as [number, number], [x0, q0] = corner(k), [x1, q1] = corner(k + 1), a = TAU * u, q = mix(q1, q0, v); return [x + mix(x1, x0, v), Math.sin(a) * q, Math.cos(a) * q]; }, (_, u, v) => [u * 3.9, v * 0.09]);
  for (let k = 0; k < 6; k++) { const a = TAU * k / 6 + 0.2; m.log("rope wheel spoke " + k, GREY, [x, Math.sin(a) * 0.06, Math.cos(a) * 0.06], [x, Math.sin(a) * (R - 0.05), Math.cos(a) * (R - 0.05)], 0.026, 0.022, 6); }
  m.add("rope on it", of(WORN, [0.30, 0.225, 0.14], 1.4), 32, 5, (u, v) => { const a = TAU * u, b = TAU * v, q = R + 0.008 + 0.016 * Math.cos(b); return [x + 0.016 * Math.sin(b), Math.sin(a) * q, Math.cos(a) * q]; }, (_, u, v) => [u * 3.9, v * 0.1]);
})];
export const clapper = (): Surface[] => made((m) => { m.log("clapper", IRON_, [0, -0.50, 0], [0, -1.86, 0], 0.022, 0.030, 8); m.turned("clapper ball", IRON_, 0, -2.10, 0, [[0.001, 0], [0.050, 0.006], [0.060, 0.06], [0.115, 0.11], [0.130, 0.18], [0.105, 0.25], [0.035, 0.29]], { round: 14, soft: true }); });
/** The rope: from where it leaves the wheel (0, 0, 0) down to a loop; where hands take hold it is wound with wool that was red once. */
export const rope = (): Surface[] => { const L = BELL.y - BELL.low, at = (h: number): P3 => [0.015 * Math.sin(h * 1.4), -h, 0.012 * Math.sin(h * 2.1 + 1)], tube = (name: string, stuff: Stuff, a: number, b: number, r: (t: number) => number, nv: number, round = 7): Surface => ({ name, stuff, nu: round, nv, at: (u, v) => { const h = mix(b, a, v), [x, y, z] = at(h), w = TAU * u, q = r((h - a) / (b - a)); return [x + Math.sin(w) * q, y, z + Math.cos(w) * q]; }, lay: (_, u, v) => [u * 0.11, mix(b, a, v)] }); const hemp = of(WORN, [0.33, 0.25, 0.155], 1.4); return [tube("rope", hemp, -0.05, L - 1.45, () => 0.014, 8), tube("wool", { skin: WOVEN, size: 0, tint: [0.215, 0.085, 0.062], shine: 0, rough: 1 }, L - 1.46, L - 0.80, (t) => 0.017 + 0.024 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.5, 10, 10), tube("rope below", hemp, L - 0.81, L - 0.06, () => 0.014, 4), tube("knot", hemp, L - 0.12, L, (t) => 0.012 + 0.030 * Math.sin(Math.PI * clamp(t, 0, 1)) ** 0.6, 6)]; };
/** The drift, flat: its height comes when it is drawn (left.glsl.ts), since it changes. */
export const driftForm = (): Surface[] => [{ name: "drift", stuff: SAND, nu: 30, nv: 26, at: (u, v) => { const t = u * 2 - 1; return [DRIFT.x * (0.45 * t + 0.55 * t * t * t), 0, mix(DRIFT.z1, DRIFT.z0, v)]; }, lay: onFloor }];


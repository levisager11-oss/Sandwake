// What somebody painted on the wall of a cave before anyone kept count of the years: birds and wings, the storm as a great
// spiral, people as strokes with raised arms, two moons, hands. Ochre, soot and chalk, each with its own channel; how much of it
// is still there the stone itself decides (see cave-stone.glsl.ts).
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from "three";
import { noise, rand2 } from "../../world/noise";
import { late, rest } from "../../world/steps";

/** Points across and up; and how many of them go into a metre of the wall. */
const W = 1024, H = 344, M = 172;
const OCHRE = 0, SOOT = 1, CHALK = 2, TAU = Math.PI * 2;
type P = readonly [number, number];
type Pigment = 0 | 1 | 2;

/** A hand that paints: everything in metres from the lower left corner of the wall. */
class Hand {
  readonly on = new Float32Array(W * H * 3);
  /** What is still to be done, stroke by stroke: each is a step of its own. */
  readonly todo: (() => Generator<void>)[] = [];
  private n = 0;
  constructor(private readonly seed: number) {}
  dice(): number { return rand2(this.n++, this.seed, 961); }
  /** A stroke of a brush or a finger along some places, r0 to r1 wide on each side; it runs dry towards its end. */
  stroke(pigment: Pigment, pts: readonly P[], r0: number, r1 = r0, full = 1): void {
    const own = this.dice() * 90; this.todo.push(() => this.draw(pigment, pts, r0, r1, full, own));
  }
  private *draw(pigment: Pigment, pts: readonly P[], r0: number, r1: number, full: number, own: number): Generator<void> {
    let long = 0, gone = 0;
    for (let i = 1; i < pts.length; i++) long += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]);
    for (let i = 1; i < pts.length; i++) {
      const [ax, ay] = pts[i - 1], [bx, by] = pts[i], ex = bx - ax, ey = by - ay, l = Math.hypot(ex, ey) || 1e-6, most = Math.max(r0, r1) * 1.5 + 0.012;
      const x0 = Math.max(0, Math.floor((Math.min(ax, bx) - most) * M)), x1 = Math.min(W - 1, Math.ceil((Math.max(ax, bx) + most) * M)), y0 = Math.max(0, Math.floor((Math.min(ay, by) - most) * M)), y1 = Math.min(H - 1, Math.ceil((Math.max(ay, by) + most) * M));
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) {
        if ((x & 15) === 0 && late()) yield* rest();
        const px = (x + 0.5) / M, py = (y + 0.5) / M, t = Math.min(1, Math.max(0, ((px - ax) * ex + (py - ay) * ey) / (l * l))), s = (gone + t * l) / Math.max(long, 1e-6), r = (r0 + (r1 - r0) * s) * (1 + 0.28 * noise(px * 23 + own, py * 23, 962)), d = Math.hypot(px - ax - ex * t, py - ay - ey * t) - r;
        const dry = 1 - 0.55 * s * s * Math.max(0, noise(px * 60 + own, py * 60, 963) + 0.4), k = (y * W + x) * 3 + pigment;
        this.on[k] = Math.max(this.on[k], Math.min(1, Math.max(0, 0.5 - d * M / 2.2)) * full * dry);
      }
      gone += l;
    }
  }
  dot(pigment: Pigment, x: number, y: number, r: number, full = 1): void { this.stroke(pigment, [[x, y], [x + r * 0.3, y + r * 0.1]], r, r * 0.9, full); }
  disc(pigment: Pigment, x: number, y: number, r: number, full = 1): void { this.stroke(pigment, [[x - r * 0.02, y], [x + r * 0.02, y]], r, r, full); }
  /** Bent through its places. */
  curve(pigment: Pigment, a: P, b: P, c: P, r0: number, r1 = r0, full = 1): void {
    this.stroke(pigment, Array.from({ length: 11 }, (_, i): P => { const t = i / 10, u = 1 - t; return [a[0] * u * u + b[0] * 2 * u * t + c[0] * t * t, a[1] * u * u + b[1] * 2 * u * t + c[1] * t * t]; }), r0, r1, full);
  }

  /** Somebody `h` tall. `lift`: how high the arms go, 0 to 1. `wings`: feathers hang from them. */
  person(pigment: Pigment, x: number, y: number, h: number, lift: number, lean = 0, wings = false): void {
    const r = h * 0.028, hip: P = [x + lean * h * 0.15, y + h * 0.42], neck: P = [x + lean * h * 0.32, y + h * 0.80], j = (): number => (this.dice() - 0.5) * h * 0.05;
    this.curve(pigment, hip, [x + h * 0.10 + j(), y + h * 0.24], [x + h * 0.11 + j(), y], r * 1.1, r * 0.7); this.curve(pigment, hip, [x - h * 0.05 + j(), y + h * 0.22], [x - h * 0.12 + j(), y + h * 0.01], r * 1.1, r * 0.7);
    this.curve(pigment, hip, [x + lean * h * 0.18 + j(), y + h * 0.6], neck, r * 1.1, r * 1.7);
    this.dot(pigment, neck[0] + lean * h * 0.05, neck[1] + h * 0.10, h * 0.055);
    for (const e of [-1, 1]) {
      const hand: P = [neck[0] + e * h * (0.34 - 0.12 * lift) + j(), neck[1] + h * (lift * 0.42 - 0.18) + j()], elbow: P = [neck[0] + e * h * 0.24, neck[1] + h * (0.10 * lift - 0.10)];
      this.curve(pigment, [neck[0], neck[1] - h * 0.03], elbow, hand, r, r * 0.6);
      for (let k = -1; k < 2; k++) this.stroke(pigment, [hand, [hand[0] + (e * 0.02 + k * 0.022) * h, hand[1] + h * 0.055 * (lift > 0.4 ? 1 : -1)]], r * 0.35);
      if (wings) for (let k = 0; k < 7; k++) { const t = 0.2 + k / 8, px = neck[0] + (hand[0] - neck[0]) * t, py = neck[1] + (hand[1] - neck[1]) * t * t; this.stroke(pigment, [[px, py], [px + e * h * 0.03, py - h * (0.12 + 0.16 * t) - Math.abs(j())]], r * 0.45, r * 0.25); }
    }
  }
  /** A bird of a few strokes, `s` from tip to tip, that flies to the right (`to` 1) or left (-1); `up`: how far its wings are raised. */
  bird(pigment: Pigment, x: number, y: number, s: number, to: number, up: number, tilt = 0): void {
    if (s < 0.31) {
      // One far away is two strokes and a tail.
      const w = s * 0.55, r0 = s * 0.030;
      for (const e of [-1, 1]) this.curve(pigment, [x, y], [x + e * w * 0.45, y + w * 0.62 * up], [x + e * w, y + w * (0.30 * up - 0.12) + e * w * tilt * 2], r0 * 1.2, r0 * 0.45);
      this.stroke(pigment, [[x + to * w * 0.12, y + w * 0.05], [x - to * w * 0.10, y - w * 0.24]], r0 * 1.1, r0 * 0.7); for (const e of [-1, 1]) this.stroke(pigment, [[x - to * w * 0.10, y - w * 0.22], [x - to * w * 0.16 + e * w * 0.09, y - w * 0.46]], r0 * 0.6, r0 * 0.4);
      return;
    }
    const c = Math.cos(tilt), q = Math.sin(tilt), at = (a: number, b: number): P => [x + (a * c - b * q) * s * to, y + (a * q + b * c) * s], r = s * 0.018;
    this.curve(pigment, at(-0.20, -0.01), at(0, -0.045), at(0.21, 0.02), r * 1.0, r * 1.5); this.stroke(pigment, [at(0.21, 0.02), at(0.29, 0.01)], r * 0.8, r * 0.3);
    for (const e of [-0.05, 0.05]) this.stroke(pigment, [at(-0.18, -0.01), at(-0.33, e - 0.01)], r * 0.7, r * 0.3);
    for (const [a, b] of [[-0.10, 0.44], [0.16, 0.36]]) {
      const tip: P = at(a, b * up), mid: P = at(0.10 + a * 0.2, b * up * 0.75 + 0.05);
      this.curve(pigment, at(0.05, 0), mid, tip, r * 1.3, r * 0.5);
      for (let k = 1; k < 6; k++) { const t = k / 6, u = 1 - t, px = at(0.05, 0)[0] * u * u + mid[0] * 2 * u * t + tip[0] * t * t, py = at(0.05, 0)[1] * u * u + mid[1] * 2 * u * t + tip[1] * t * t; this.stroke(pigment, [[px, py], [px - to * s * (0.06 + 0.09 * t), py - s * 0.05 * (1 - t)]], r * 0.55, r * 0.3); }
    }
  }
  /** The great bird, seen from below with its wings spread, `s` from tip to tip. */
  great(x: number, y: number, s: number): void {
    for (const e of [-1, 1]) {
      const root: P = [x + e * s * 0.045, y + s * 0.03], bend: P = [x + e * s * 0.22, y + s * 0.17], tip: P = [x + e * s * 0.50, y + s * 0.02];
      this.curve(OCHRE, root, bend, tip, s * 0.020, s * 0.010); this.curve(SOOT, [root[0], root[1] + s * 0.022], [bend[0], bend[1] + s * 0.028], [tip[0], tip[1] + s * 0.014], s * 0.0065, s * 0.004);
      for (let k = 0; k < 17; k++) {
        const t = 0.06 + k / 17 * 0.92, u = 1 - t, px = root[0] * u * u + bend[0] * 2 * u * t + tip[0] * t * t, py = root[1] * u * u + bend[1] * 2 * u * t + tip[1] * t * t, long = s * (0.20 - 0.10 * Math.abs(t - 0.45)) * (0.88 + 0.2 * this.dice());
        this.curve(k % 3 === 1 ? SOOT : OCHRE, [px, py], [px + e * s * 0.01 * t, py - long * 0.5], [px + e * s * 0.055 * t, py - long], s * 0.0075, s * 0.0045);
        if (k % 2) this.dot(CHALK, px + e * s * 0.004, py + s * 0.004, s * 0.0068);
      }
    }
    this.curve(OCHRE, [x, y + s * 0.13], [x - s * 0.006, y], [x, y - s * 0.13], s * 0.026, s * 0.018); this.dot(OCHRE, x, y + s * 0.155, s * 0.027); this.stroke(SOOT, [[x, y + s * 0.175], [x + s * 0.004, y + s * 0.205]], s * 0.008, s * 0.003);
    for (let k = -3; k <= 3; k++) this.stroke(k % 2 ? SOOT : OCHRE, [[x, y - s * 0.12], [x + k * s * 0.022, y - s * (0.255 - 0.006 * k * k)]], s * 0.0075, s * 0.005);
    for (let k = 0; k < 5; k++) this.dot(CHALK, x + s * 0.002, y + s * (0.09 - 0.045 * k), s * 0.0075);
  }
  /** The storm: a wall that turns in itself and drags all sand along. */
  storm(x: number, y: number, r: number, turns: number, to: number): void {
    // (Drawn in many goes, each with new paint, and never quite meeting the last.)
    const arms: [number, number, Pigment, number, number][] = [[0.4, 1, OCHRE, 0.010, 0.026], [0.4 + Math.PI, 0.97, OCHRE, 0.006, 0.013], [1.25, 0.985, SOOT, 0.005, 0.008]];
    for (const [from, wide, pigment, w0, w1] of arms) for (let g = 0; g < 9; g++) {
      const off = (this.dice() - 0.5) * 0.022;
      this.stroke(pigment, Array.from({ length: 12 }, (_, i): P => { const t = (g + i / 11 * 1.02) / 9, a = from + t * turns * TAU, q = r * (0.05 + 0.95 * t ** 0.85) * wide * (1 + 0.035 * Math.sin(a * 2.3 + from)) + off; return [x + Math.cos(a) * q * to, y + Math.sin(a) * q * 0.9]; }), w0 + (w1 - w0) * (g + 0.6) / 9, w0 + (w1 - w0) * (g + 0.3) / 9);
    }
    // Hair of sand along its rim, and grains of chalk in between.
    for (let k = 0; k < 46; k++) { const a = k / 46 * TAU + 0.1 * this.dice(), q = r * (1.02 + 0.05 * this.dice()), long = r * (0.13 + 0.16 * this.dice()), b = a + 0.32 * to * to; this.curve(k % 4 ? OCHRE : SOOT, [x + Math.cos(a) * q * to, y + Math.sin(a) * q * 0.9], [x + Math.cos(a + 0.12) * (q + long * 0.5) * to, y + Math.sin(a + 0.12) * (q + long * 0.5) * 0.9], [x + Math.cos(b) * (q + long) * to, y + Math.sin(b) * (q + long) * 0.9], 0.0065, 0.0035); }
    for (let k = 0; k < 40; k++) { const t = (k + 0.5) / 40, a = 2.2 + t * turns * TAU, q = r * (0.05 + 0.95 * t ** 0.85); this.dot(CHALK, x + Math.cos(a) * q * to, y + Math.sin(a) * q * 0.9, 0.0075 + 0.004 * this.dice()); }
  }
  /** A hand laid on the wall: printed, or left free where paint was blown over it. */
  hand(pigment: Pigment, x: number, y: number, s: number, turn: number, blown: boolean, left = false): void { const own = this.dice() * 50; this.todo.push(() => this.lay(pigment, x, y, s, turn, blown, left, own)); }
  private *lay(pigment: Pigment, x: number, y: number, s: number, turn: number, blown: boolean, left: boolean, own: number): Generator<void> {
    const c = Math.cos(turn), q = Math.sin(turn), m = left ? -1 : 1, at = (a: number, b: number): P => [x + (a * m * c - b * q) * s, y + (a * m * q + b * c) * s];
    const limbs: [P, P, number, number][] = [[at(0, -0.10), at(0.02, 0.16), 0.24, 0.235], [at(-0.17, 0.26), at(-0.23, 0.62), 0.060, 0.048], [at(-0.06, 0.32), at(-0.075, 0.76), 0.064, 0.050], [at(0.065, 0.32), at(0.085, 0.72), 0.063, 0.049], [at(0.175, 0.24), at(0.235, 0.56), 0.055, 0.042], [at(-0.17, -0.04), at(-0.46, 0.20), 0.076, 0.055]];
    const far = blown ? 1.35 : 0.95, x0 = Math.max(0, Math.floor((x - s * far) * M)), x1 = Math.min(W - 1, Math.ceil((x + s * far) * M)), y0 = Math.max(0, Math.floor((y - s * far) * M)), y1 = Math.min(H - 1, Math.ceil((y + s * far) * M));
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) {
      if ((i & 15) === 0 && late()) yield* rest();
      const px = (i + 0.5) / M, py = (j + 0.5) / M; let d = 9;
      for (const [a, b, r0, r1] of limbs) { const ex = b[0] - a[0], ey = b[1] - a[1], t = Math.min(1, Math.max(0, ((px - a[0]) * ex + (py - a[1]) * ey) / (ex * ex + ey * ey))); d = Math.min(d, Math.hypot(px - a[0] - ex * t, py - a[1] - ey * t) - (r0 + (r1 - r0) * t) * s); }
      const in_ = Math.min(1, Math.max(0, 0.5 - d * M / 2.4)), k = (j * W + i) * 3 + pigment, mist = Math.max(0, 1 - Math.hypot(px - x, py - y - s * 0.2) / (s * 1.12)), grain = 0.75 + 0.5 * noise(px * 70 + own, py * 70, 964);
      const v = blown ? (1 - in_) * Math.min(1, mist * 2.1) * grain : in_ * (0.72 + 0.4 * noise(px * 45 + own, py * 45, 965));
      this.on[k] = blown ? Math.max(this.on[k] * (1 - in_), v) : Math.max(this.on[k], v);
    }
  }
  /** Dunes: long lines, one behind the other. */
  dunes(y: number, many: number, x0: number, x1: number): void {
    for (let k = 0; k < many; k++) { const o = this.dice() * 9, h = y + k * 0.055; this.stroke(k % 2 ? SOOT : OCHRE, Array.from({ length: 40 }, (_, i): P => { const x = x0 + (x1 - x0) * i / 39; return [x, h + 0.035 * Math.abs(Math.sin(x * 2.1 + o)) + 0.012 * Math.sin(x * 5 + o)]; }), 0.0075, 0.0045); }
  }
}

function* compose(layout: number): Generator<void, Hand> {
  const h = new Hand(layout + 1);
  if (layout === 0) {
    // The storm comes, and all that has wings flees before it; those who have none lift their arms.
    h.storm(1.45, 1.10, 0.66, 3.2, 1);
    h.dunes(0.10, 3, 0.3, 5.4);
    for (let k = 0; k < 9; k++) { if (late()) yield* rest(); h.person(k === 4 ? SOOT : OCHRE, 2.62 + k * 0.235 + 0.05 * h.dice(), 0.30 + 0.035 * Math.sin(k * 1.4), 0.36 + 0.07 * h.dice(), 0.75 + 0.25 * h.dice(), -0.25 + 0.5 * h.dice(), k === 6); }
    for (const [x, y, s, up, tilt] of [[2.75, 1.42, 0.46, 0.9, 0.10], [3.32, 1.62, 0.40, 0.5, 0.18], [3.42, 1.22, 0.34, 1.0, 0.02], [3.95, 1.50, 0.44, 0.75, 0.12], [4.42, 1.72, 0.30, 0.4, 0.2], [2.98, 1.02, 0.28, 0.7, 0.05]] as const) { if (late()) yield* rest(); h.bird(x === 3.32 ? SOOT : OCHRE, x, y, s, 1, up, tilt); }
    h.disc(CHALK, 4.98, 1.60, 0.135, 0.95); h.stroke(SOOT, Array.from({ length: 26 }, (_, i): P => [4.98 + Math.cos(i / 25 * TAU) * 0.165, 1.60 + Math.sin(i / 25 * TAU) * 0.165]), 0.0055); h.disc(OCHRE, 5.36, 1.33, 0.050);
    for (const [x, y, s, a, blown, left, p] of [[5.18, 0.72, 0.155, 0.2, true, false, OCHRE], [5.52, 0.86, 0.150, -0.15, true, true, OCHRE], [5.42, 0.50, 0.135, 0.35, false, false, CHALK], [0.42, 0.66, 0.150, -0.2, true, true, SOOT], [0.36, 1.40, 0.125, 0.3, false, false, OCHRE]] as const) { if (late()) yield* rest(); h.hand(p, x, y, s, a, blown, left); }
  } else if (layout === 1) {
    // One great bird, and all of them under its wings.
    h.great(2.95, 1.22, 2.5);
    for (let k = 0; k < 13; k++) { if (late()) yield* rest(); const x = 1.80 + k * 0.19 + 0.03 * h.dice(); h.person(k % 5 === 2 ? SOOT : OCHRE, x, 0.20 + 0.03 * Math.cos(k), 0.27 + 0.05 * h.dice(), 0.95, 0.15 * Math.sign(2.95 - x), k === 6); }
    h.storm(0.78, 1.32, 0.34, 2.4, -1);
    for (const [x, y, s] of [[4.75, 1.62, 0.30], [5.10, 1.42, 0.26], [5.40, 1.66, 0.24], [4.80, 1.18, 0.22]] as const) { if (late()) yield* rest(); h.bird(SOOT, x, y, s, -1, 0.7, 0.05); }
    for (const [x, y, s, a, blown, left, p] of [[4.72, 0.55, 0.150, 0.1, true, false, OCHRE], [5.10, 0.70, 0.155, -0.2, true, true, OCHRE], [5.42, 0.48, 0.145, 0.25, true, false, SOOT], [1.02, 0.50, 0.150, -0.1, true, true, OCHRE], [0.62, 0.62, 0.140, 0.2, false, false, CHALK], [5.55, 1.05, 0.120, 0.4, false, false, OCHRE]] as const) { if (late()) yield* rest(); h.hand(p, x, y, s, a, blown, left); }
  } else if (layout === 3) {
    // The water that comes down from the sky, and all that lives by it: birds that drink the spray, those who dance at its foot, and a hand of everybody who ever stood here.
    h.stroke(OCHRE, [[2.30, 1.88], [2.95, 1.93], [3.62, 1.88]], 0.030, 0.022);
    for (let k = 0; k < 11; k++) { if (late()) yield* rest(); const u = (k + 0.5) / 11 - 0.5, x = 2.95 + u * 0.80, w = 2.95 + u * 1.45; h.curve(k % 4 === 1 ? SOOT : CHALK, [x, 1.86], [x + 0.05 * Math.sin(k * 2.1), 1.25], [w, 0.50 + 0.05 * Math.sin(k)], 0.014, 0.021); }
    for (let k = -2; k <= 2; k++) { if (late()) yield* rest(); const x = 2.95 + k * 0.42, r = 0.15 + 0.03 * ((k + 2) % 2); h.stroke(k % 2 ? OCHRE : CHALK, Array.from({ length: 18 }, (_, i): P => { const a = Math.PI * (1 - i / 17 * 2.5) + (k < 0 ? Math.PI : 0), q = r * (1 - i / 22); return [x + Math.cos(a) * q, 0.40 + Math.sin(a) * q * 0.8]; }), 0.015, 0.009); }
    for (const [x, y, s, to, up, tilt] of [[1.10, 1.45, 1.00, 1, 0.8, 0.12], [1.98, 1.52, 0.56, 1, 0.55, -0.05], [1.88, 1.02, 0.46, 1, 0.95, 0.2], [0.42, 1.18, 0.50, 1, 0.6, 0.05], [4.66, 1.42, 1.06, -1, 0.85, 0.10], [3.84, 1.55, 0.54, -1, 0.5, 0], [3.94, 1.04, 0.46, -1, 0.9, 0.18], [5.50, 1.12, 0.46, -1, 0.7, 0.05]] as const) { if (late()) yield* rest(); h.bird(x === 1.98 || x === 3.94 ? SOOT : OCHRE, x, y, s, to, up, tilt); }
    for (let k = 0; k < 6; k++) { if (late()) yield* rest(); const e = k < 3 ? -1 : 1, x = 2.95 + e * (1.10 + 0.33 * (k % 3)); h.person(k === 4 ? SOOT : OCHRE, x, 0.24 + 0.03 * Math.sin(k * 2), 0.52 + 0.07 * h.dice(), 0.75 + 0.25 * h.dice(), -0.3 * e, k === 1); }
    h.disc(CHALK, 0.36, 1.68, 0.12, 0.95); h.disc(OCHRE, 5.62, 1.66, 0.085);
    for (const [x, y, s, a, blown, left, p] of [[0.32, 0.70, 0.165, 0.15, true, false, OCHRE], [0.74, 0.48, 0.160, -0.12, true, true, SOOT], [1.12, 0.74, 0.165, 0.22, true, false, OCHRE], [0.40, 0.26, 0.120, 0.1, false, false, OCHRE], [4.90, 0.56, 0.165, -0.15, true, true, OCHRE], [5.34, 0.42, 0.160, 0.2, true, false, SOOT], [5.62, 0.76, 0.150, -0.1, true, true, OCHRE], [4.86, 0.22, 0.110, 0.3, false, false, CHALK]] as const) { if (late()) yield* rest(); h.hand(p, x, y, s * 0.78, a, blown, left); }
  } else {
    // A long line of them on their way, with the storm behind and birds ahead.
    h.dunes(0.12, 4, 0.2, 5.8);
    h.storm(4.85, 1.12, 0.58, 2.8, -1);
    for (let k = 0; k < 14; k++) { if (late()) yield* rest(); const x = 0.55 + k * 0.255; h.person(k % 6 === 3 ? SOOT : OCHRE, x, 0.40 + 0.05 * Math.sin(x * 2.1), (k % 5 === 1 ? 0.24 : 0.34) + 0.05 * h.dice(), k % 4 ? 0.12 : 0.9, -0.55); if (k % 4 === 2) h.stroke(CHALK, [[x + 0.02, 0.72], [x + 0.11, 0.70]], 0.030, 0.024); }
    // They fly as wild ones do, in an angle.
    for (let k = -4; k <= 4; k++) { if (late()) yield* rest(); h.bird(k % 2 ? SOOT : OCHRE, 0.75 + Math.abs(k) * 0.33, 1.42 + k * 0.085, 0.27, -1, 0.65 + 0.1 * (k & 1), 0.03); }
    h.disc(CHALK, 3.05, 1.66, 0.12, 0.95); h.disc(OCHRE, 3.42, 1.78, 0.045);
    for (const [x, y, s, a, blown, left, p] of [[3.15, 1.12, 0.150, 0.15, true, false, OCHRE], [3.52, 1.30, 0.140, -0.2, true, true, SOOT], [5.72, 0.62, 0.145, 0.1, false, false, CHALK]] as const) { if (late()) yield* rest(); h.hand(p, x, y, s, a, blown, left); }
  }
  return h;
}

const made: (DataTexture | null)[] = [null, null, null, null];
/** Paints the wall of an arrangement, in small steps, if nobody has yet. */
export function* need(layout: number): Generator<void> {
  if (made[layout]) return;
  const { on, todo } = yield* compose(layout), data = new Uint8Array(W * H * 4);
  yield;
  for (const one of todo) yield* one();
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      if ((x & 63) === 0 && late()) yield* rest();
      // Water has run over some of it, and here and there a scale has come off.
      const u = x / M, v = y / M, gone = Math.max(0, noise(u * 1.3 + layout * 7, v * 1.6, 966) * 0.9 + noise(u * 5.1, v * 3.3 + layout * 3, 967) * 0.45 + 0.4 * Math.max(0, noise(u * 7, v * 0.7, 968)) - 0.06), edge = Math.min(1, Math.min(x, W - 1 - x, y, H - 1 - y) / 14), k = y * W + x;
      for (let p = 0; p < 3; p++) data[k * 4 + p] = 255 * edge * on[k * 3 + p] * Math.max(0.16, 1 - gone * (p === CHALK ? 1.3 : 1.15));
      data[k * 4 + 3] = 255;
    }
  }
  const t = new DataTexture(data, W, H, RGBAFormat, UnsignedByteType);
  t.minFilter = LinearMipmapLinearFilter; t.magFilter = LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  made[layout] = t;
}
export const artOf = (layout: number): DataTexture | null => made[layout];
export function forget(): void { for (let k = 0; k < made.length; k++) { made[k]?.dispose(); made[k] = null; } }

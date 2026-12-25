// The slip on which the sunken village is built: its walls, course by course, with every opening in them and with what has fallen from their tops; and how much
// light gets to a spot of it. Everything is given in the village's own space (see village-form.ts).
import { clamp, crestAt, cutsOf, openAt, stoneIn, topAt, wayOf, type Gap, type Wall } from "../../world/village-form";
import { dayIn, roomAt } from "../../world/village-ground";
import type { Half } from "../../world/giant-ground";
import type { VillagePlace } from "../../world/village";
import { late, rest } from "../../world/steps";
import { rand2 } from "../../world/noise";
import { CLAY } from "./cave-stone.glsl";
import { BLOCKWORK, WHOLE, WITHIN, type Mould } from "./mould";
import { ShopSlip } from "./shop-slip";
import type { Detail, Spot } from "./slip";

export type { Detail, Spot } from "./slip";
const { abs, cos, hypot, max, min, PI, sin } = Math;
/** Stone in one piece, without joints: the age that tells it (see old-work.glsl.ts). */
export const SOLID = 1;
const HALF: Half = { stern: false, s0: 0, o: [0, 0, 0], a: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0], way: [0, 1], holes: [] };

export class VillageSlip extends ShopSlip {
  constructor(m: Mould, readonly of: VillagePlace, detail: Detail, readonly zero: number, half: Half = HALF) { super(m, half, detail, zero); }
  /** (What stands close to the ground and looks down sees less of the sky; that is seen to by `above`.) */
  day(x: number, y: number, z: number, n: Spot): number {
    const r = roomAt(x + n[0] * 0.15, y + n[1] * 0.15, z + n[2] * 0.15) ?? roomAt(x + n[0] * 0.5, y + n[1] * 0.5, z + n[2] * 0.5) ?? roomAt(x, y, z);
    return r ? dayIn(r, x, y, z, n) : 0.8;
  }
  /** (Whoever has built indoors says so when that is done, or all that follows would lie in the dark.) */
  out(): void { this.m.sheet = 0; this.rows(); }
  /** Stone in one piece from here on, or masonry again: `tone` 0 to 0.98 is how much weather it has seen. */
  whole(): void { this.m.sheet = BLOCKWORK + (this.m.sheet & WITHIN); this.m.age = SOLID; }
  rows(tone = 0.4): void { this.m.sheet = BLOCKWORK + (this.m.sheet & WITHIN); this.m.age = tone; }

  /** A block of stone in one piece: its middle, half its size along x, y and z, turned; it may lean a little. */
  slab(x: number, y: number, z: number, a: number, h: number, b: number, turn = 0, lean = 0, faces = 0b111111): void {
    const c = cos(turn), s = sin(turn), { m } = this, at = (u: number, v: number, w: number): Spot => [x + u * a * c - w * b * s, y + v * h + lean * u * a, z + u * a * s + w * b * c], u0 = x * 1.7 + z * 0.9;
    const side = (p: Spot, q: Spot, r: Spot, t: Spot, n: Spot, wide: number, high: number): void => { const i = this.put(CLAY, ...p, n, u0, y, WHOLE, 0.85), j = this.put(CLAY, ...q, n, u0 + wide, y, WHOLE, 0.85), k = this.put(CLAY, ...r, n, u0 + wide, y + high, WHOLE, 1), l = this.put(CLAY, ...t, n, u0, y + high, WHOLE, 1); m.face(i, j, k); m.face(i, k, l); };
    if (faces & 1) side(at(-1, 1, -1), at(1, 1, -1), at(1, 1, 1), at(-1, 1, 1), [0, 1, 0], 2 * a, 2 * b);
    if (faces & 2) side(at(-1, -1, -1), at(1, -1, -1), at(1, 1, -1), at(-1, 1, -1), [s, 0, -c], 2 * a, 2 * h);
    if (faces & 4) side(at(-1, -1, 1), at(1, -1, 1), at(1, 1, 1), at(-1, 1, 1), [-s, 0, c], 2 * a, 2 * h);
    if (faces & 8) side(at(-1, -1, -1), at(-1, -1, 1), at(-1, 1, 1), at(-1, 1, -1), [-c, 0, -s], 2 * b, 2 * h);
    if (faces & 16) side(at(1, -1, -1), at(1, -1, 1), at(1, 1, 1), at(1, 1, -1), [c, 0, s], 2 * b, 2 * h);
    if (faces & 32) side(at(-1, -1, -1), at(1, -1, -1), at(1, -1, 1), at(-1, -1, 1), [0, -1, 0], 2 * a, 2 * b);
  }

  /** What lies flat on the ground sees the whole sky: nothing from point `from` on is told how near to the sand it is. */
  lies(from: number): void { const { m } = this; for (let k = from; k < m.points; k++) m.on[k * 4 + 3] = 0.9; }

  /** One of its walls. `rows`: its inside is cut into pieces no higher than this, for the light. */
  *wall(w: Wall, rows = 1e9): Generator<void> {
    const { m, detail } = this, { ux, uz, long } = wayOf(w), fine = detail === 2, dice = (k: number): number => rand2(k, Math.floor(w.dice * 4096), 541);
    if (!detail) { yield* this.plain(w); return; }
    const cuts = cutsOf(w, fine ? w.of === "house" ? 0.80 : 0.72 : 2.8, fine ? 8 : 4), N = cuts.length - 1, tops = Array.from({ length: N }, (_, k) => topAt(w, (cuts[k] + cuts[k + 1]) / 2)), whole = tops.map((y, k) => y === crestAt(w, (cuts[k] + cuts[k + 1]) / 2));
    /** Where nothing is missing it runs on as it was built. */
    const topOf = (k: number, end: 0 | 1): number => whole[k] ? crestAt(w, cuts[k + end]) : tops[k];
    // The left side of its way looks along (uz, -ux).
    const lx = uz, lz = -ux, spot = (t: number, y: number, e: number): Spot => [w.ax + ux * t + lx * e * w.half, y, w.az + uz * t + lz * e * w.half], ids = new Map<string, number>(), { lime } = w, tone = 0.15 + 0.6 * w.dice;
    const face = (e: 1 | -1, t: number, y: number): number => {
      const key = e + "," + t.toFixed(2) + "," + y.toFixed(2); let k = ids.get(key);
      if (k === undefined) { k = this.put(CLAY, ...spot(t, y, e), [lx * e, 0, lz * e], t + w.dice * 37, y - w.foot, WHOLE, 1, e === w.inner ? lime : 0); ids.set(key, k); }
      return k;
    };
    const quad = (a: Spot, b: Spot, c: Spot, d: Spot, n: Spot, u: number, v: number, wide: number, high: number, shade = 1): void => { const i = this.put(CLAY, ...a, n, u, v, WHOLE, shade), j = this.put(CLAY, ...b, n, u + wide, v, WHOLE, shade), k = this.put(CLAY, ...c, n, u + wide, v + high, WHOLE, shade), l = this.put(CLAY, ...d, n, u, v + high, WHOLE, shade); m.face(i, j, k); m.face(i, k, l); };
    /** Where the edge of an opening is at a place, also where it has just ended. */
    const edge = (g: Gap, t: number, up: 0 | 1): number => { const o = openAt(g, clamp(t, g.at - g.half * 0.9999, g.at + g.half * 0.9999))!; return o[up]; };
    let level = -1; // where the piece of its top began that is as high as here
    for (let k = 0; k < N; k++) {
      const t0 = cuts[k], t1 = cuts[k + 1], mid = (t0 + t1) / 2, top = tops[k], here = w.gaps.filter((g) => openAt(g, mid) !== null);
      this.rows(tone);
      for (const [lo, hi] of stoneIn(w, mid, top)) {
        // (Which opening an edge belongs to, so that it follows its curve.)
        const under = here.find((g) => abs(openAt(g, mid)![1] - lo) < 1e-6), over = here.find((g) => abs(openAt(g, mid)![0] - hi) < 1e-6), a0 = under ? min(edge(under, t0, 1), hi) : lo, a1 = under ? min(edge(under, t1, 1), hi) : lo, b0 = over ? max(edge(over, t0, 0), lo) : hi === top ? topOf(k, 0) : hi, b1 = over ? max(edge(over, t1, 0), lo) : hi === top ? topOf(k, 1) : hi;
        for (const e of [1, -1] as const) {
          const cut = e === w.inner && fine ? max(1, Math.ceil((hi - lo) / rows)) : 1;
          for (let q = 0; q < cut; q++) { const p = (r: number, t: 0 | 1): number => (t ? a1 : a0) + ((t ? b1 : b0) - (t ? a1 : a0)) * r / cut, i = face(e, t0, p(q, 0)), j = face(e, t1, p(q, 1)), c = face(e, t1, p(q + 1, 1)), d = face(e, t0, p(q + 1, 0)); m.face(i, j, c); m.face(i, c, d); }
        }
        // In the thickness of the wall: over an opening and under it.
        if (!under && !over && hi === top) continue;
        this.whole();
        if (under) { const g = under, cx = g.at - mid, cy = (g.kind === "round" ? (g.low + g.high) / 2 : g.high - g.half) - (a0 + a1) / 2, l = hypot(cx, cy) || 1, n: Spot = g.kind === "square" ? [0, -1, 0] : [ux * cx / l, cy / l, uz * cx / l]; quad(spot(t0, a0, -1), spot(t1, a1, -1), spot(t1, a1, 1), spot(t0, a0, 1), n, t0, 0, t1 - t0, 2 * w.half, 0.8); }
        if (over) { const g = over, round = g.kind === "round", cx = g.at - mid, cy = (g.low + g.high) / 2 - (b0 + b1) / 2, l = hypot(cx, cy) || 1; quad(spot(t0, b0, -1), spot(t1, b1, -1), spot(t1, b1, 1), spot(t0, b0, 1), round ? [ux * cx / l, cy / l, uz * cx / l] : [0, 1, 0], t0, 0, t1 - t0, 2 * w.half); }
        this.rows(tone);
      }
      // The top of it, in one piece, and the step to the next one.
      this.whole();
      const y0 = topOf(k, 0), y1 = topOf(k, 1), l = hypot(t1 - t0, y1 - y0), shut = (q: number, y: number): boolean => q < N && !w.gaps.some((g) => { const o = openAt(g, (cuts[q] + cuts[q + 1]) / 2); return !!o && o[1] >= y; });
      if (!shut(k, top)) level = -1;
      else if (y0 !== y1) { quad(spot(t0, y0, -1), spot(t1, y1, -1), spot(t1, y1, 1), spot(t0, y0, 1), [-ux * (y1 - y0) / l, (t1 - t0) / l, -uz * (y1 - y0) / l], t0 + 3 * dice(k), 0.3, l, 2 * w.half); level = -1; }
      else { if (level < 0) level = k; if (!shut(k + 1, top) || tops[k + 1] !== top || topOf(k + 1, 0) !== topOf(k + 1, 1)) { const a = cuts[level]; quad(spot(a, top, -1), spot(t1, top, -1), spot(t1, top, 1), spot(a, top, 1), [0, 1, 0], a + 3 * dice(k), 0.3, t1 - a, 2 * w.half); level = -1; } }
      this.rows(tone);
      if (k + 1 < N && abs(topOf(k + 1, 0) - y1) > 0.05) { const next = topOf(k + 1, 0), lo = min(y1, next), hi = max(y1, next), e = y1 > next ? 1 : -1; quad(spot(t1, lo, -1), spot(t1, lo, 1), spot(t1, hi, 1), spot(t1, hi, -1), [ux * e, 0, uz * e], 0.2, lo - w.foot, 2 * w.half, hi - lo); }
      if (late()) yield* rest();
    }
    // Both ends, and the sides of the openings.
    for (const [t, e, top] of [[0, -1, topOf(0, 0)], [long, 1, topOf(N - 1, 1)]] as const) quad(spot(t, w.foot, -1), spot(t, w.foot, 1), spot(t, top, 1), spot(t, top, -1), [ux * e, 0, uz * e], 0.1, 0, 2 * w.half, top - w.foot);
    this.whole();
    for (const g of w.gaps) if (g.kind !== "round") for (const e of [-1, 1]) {
      const t = g.at + e * g.half, high = g.kind === "arch" ? g.high - g.half : g.high, top = topAt(w, clamp(t + e * 0.2, 0.05, long - 0.05)), hi = min(high, top), lo = max(g.low, w.foot); if (t < 0 || t > long || hi - lo < 0.1) continue;
      quad(spot(t, lo, -1), spot(t, lo, 1), spot(t, hi, 1), spot(t, hi, -1), [-ux * e, 0, -uz * e], 0.4, lo, 2 * w.half, hi - lo, 0.9);
    }
    yield;
    if (fine) yield* this.dressed(w, spot);
    this.rows();
  }
  /** Cut stones round its openings: a lintel and a sill, or a ring of wedges; where they still have something to lie on. */
  private *dressed(w: Wall, spot: (t: number, y: number, e: number) => Spot): Generator<void> {
    const { ux, uz, long, angle } = wayOf(w); this.whole();
    for (const g of w.gaps) {
      if (w.of === "low" || topAt(w, clamp(g.at, 0.05, long - 0.05)) < g.high + 0.2) continue;
      const big = g.half > 2, deep = big ? 0.46 : w.of === "house" ? 0.24 : 0.30, thick = 2 * w.half + (big ? 0.10 : 0.07);
      if (g.kind === "square") {
        const [x, , z] = spot(g.at, 0, 0); this.slab(x, g.high + 0.13, z, g.half + 0.24, 0.13, thick / 2, angle, 0, 0b111110);
        if (g.low > 0) this.slab(x, g.low - 0.07, z, g.half + 0.12, 0.07, thick / 2 + 0.03, angle, 0, 0b011111);
      } else if (g.half > 0.3) {
        // (From springing to springing, or all round.)
        const round = g.kind === "round", mid = round ? (g.low + g.high) / 2 : g.high - g.half, many = big ? 16 : round ? 20 : 9, r = g.half + deep / 2 - 0.02, path: Spot[] = [], up: Spot[] = [];
        for (let k = 0; k <= many; k++) { const a = round ? k / many * 2 * PI : k / many * PI, c = cos(a), s = sin(a); path.push([w.ax + ux * (g.at - r * c), mid + r * s, w.az + uz * (g.at - r * c)]); up.push([-ux * c, s, -uz * c]); }
        this.beam(CLAY, path, (k) => up[k], thick, deep, [false, true, true]);
      } else { const [x, , z] = spot(g.at, 0, 0); this.slab(x, g.low - 0.08, z, g.half + 0.2, 0.08, thick / 2, angle, 0, 0b011111); }
      if (late()) yield* rest();
    }
  }
  /** What is left of a wall kilometres away: one sheet, with the great openings only. */
  private *plain(w: Wall): Generator<void> {
    if (w.of === "low") return;
    const { m } = this, { ux, uz } = wayOf(w), gaps = w.gaps.filter((g) => g.half > 1.0), cut: Wall = { ...w, gaps }, cuts = cutsOf(cut, 3.2, 4), n: Spot = w.inner > 0 ? [-uz, 0, ux] : [uz, 0, -ux]; this.rows(0.4);
    for (let k = 0; k + 1 < cuts.length; k++) {
      const t0 = cuts[k], t1 = cuts[k + 1], mid = (t0 + t1) / 2, put = (t: number, y: number): number => this.put(CLAY, w.ax + ux * t, y, w.az + uz * t, n, t, y - w.foot);
      for (const [lo, hi] of stoneIn(cut, mid, topAt(w, mid))) if (hi - lo > 0.3) { const a = put(t0, lo), b = put(t1, lo), c = put(t1, hi), d = put(t0, hi); m.face(a, b, c); m.face(a, c, d); }
    }
    yield;
  }
}

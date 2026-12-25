// Where the great hulls are built, the giant and the ship, and the observatory: everything is given in the space of the hull (x to
// the right, y up, s from the bow towards the stern) and gets into the mesh as the hull lies there. Beams, round spars, ropes, planks.
import type { Half } from "../../world/giant-ground";
import type { Frame } from "../craft/frame";
import { kept, WHOLE, WITHIN, WOOD, type Mould, type Point } from "./mould";

const { cos, max, min, PI, sin } = Math;
export type Spot = readonly [number, number, number];
/** 0 from kilometres away, 1 from the air, 2 for whoever stands before it or in it. */
export type Detail = 0 | 1 | 2;

export const cross = (a: Spot, b: Spot): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const unit = (a: Spot): [number, number, number] => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export abstract class Slip {
  /** The hull's x, y and s and its zero, as a frame: for things that are built elsewhere. */
  readonly f: Frame;
  private readonly p: Point = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 };
  constructor(readonly m: Mould, readonly h: Half, readonly detail: Detail, zero: number) {
    this.f = Float64Array.of(...h.x, ...h.y, ...h.a, h.o[0] - h.a[0] * h.s0, h.o[1] - h.a[1] * h.s0 - zero, h.o[2] - h.a[2] * h.s0);
  }
  /** Where a spot of the hull lies in the place. */
  at(x: number, y: number, s: number): [number, number, number] { const { f } = this; return [f[0] * x + f[3] * y + f[6] * s + f[9], f[1] * x + f[4] * y + f[7] * s + f[10], f[2] * x + f[5] * y + f[8] * s + f[11]]; }
  way(x: number, y: number, s: number): [number, number, number] { const { f } = this; return [f[0] * x + f[3] * y + f[6] * s, f[1] * x + f[4] * y + f[7] * s, f[2] * x + f[5] * y + f[8] * s]; }
  /** Metres over the sand. */
  above(x: number, y: number, s: number): number { const [a, b, c] = this.at(x, y, s); return b - this.m.ground(a, c); }
  put(what: number, x: number, y: number, s: number, n: Spot, u: number, v: number, left = WHOLE, shade = 1, worn = 0, sway = 0): number {
    const { p } = this, [a, b, c] = this.at(x, y, s), [d, e, g] = this.way(n[0], n[1], n[2]);
    p.x = a; p.y = b; p.z = c; p.nx = d; p.ny = e; p.nz = g; p.u = u; p.v = v; p.left = left; p.shade = shade; p.worn = worn; p.sway = sway;
    return this.m.put(p, what);
  }
  quad(what: number, a: Spot, b: Spot, c: Spot, d: Spot, n: Spot, wide: number, high: number, u0 = 0, v0 = 0, left = WHOLE): void {
    const { m } = this, p = this.put(what, ...a, n, u0, v0, left), q = this.put(what, ...b, n, u0 + wide, v0, left), r = this.put(what, ...c, n, u0 + wide, v0 + high, left), t = this.put(what, ...d, n, u0, v0 + high, left);
    m.face(p, q, r); m.face(p, r, t);
  }
  /** A beam along some spots, `wide` across and `deep` along `up`, which is given for each. `faces`: which of its sides there are: below (against `up`), both sides, above. */
  beam(what: number, path: readonly Spot[], up: (k: number) => Spot, wide: number | ((k: number) => number), deep: number | ((k: number) => number), faces: readonly [boolean, boolean, boolean] = [true, true, true], left: (k: number) => number = () => WHOLE, u0 = 0): void {
    const { m } = this, n = path.length;
    let last: number[] = [], along = u0;
    for (let k = 0; k < n; k++) {
      const p = path[k], a = path[Math.max(0, k - 1)], b = path[Math.min(n - 1, k + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(t, up(k))), top = cross(side, t), row: number[] = [], w = (typeof wide === "number" ? wide : wide(k)) / 2, d = (typeof deep === "number" ? deep : deep(k)) / 2;
      if (k) along += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]);
      const corner = (e: number, g: number, nn: Spot, v: number): void => { row.push(this.put(what, p[0] + side[0] * e * w + top[0] * g * d, p[1] + side[1] * e * w + top[1] * g * d, p[2] + side[2] * e * w + top[2] * g * d, nn, along, v, left(k))); };
      if (faces[0]) { const nn: Spot = [-top[0], -top[1], -top[2]]; corner(-1, -1, nn, 0); corner(1, -1, nn, 2 * w); }
      if (faces[1]) for (const e of [-1, 1]) { const nn: Spot = [side[0] * e, side[1] * e, side[2] * e]; corner(e, -1, nn, 0.4); corner(e, 1, nn, 0.4 + 2 * d); }
      if (faces[2]) { corner(-1, 1, top, 0.8); corner(1, 1, top, 0.8 + 2 * w); }
      if (k && (left(k) > -0.3 || left(k - 1) > -0.3)) for (let i = 0; i < row.length; i += 2) { m.face(last[i], last[i + 1], row[i]); m.face(row[i], last[i + 1], row[i + 1]); }
      last = row;
    }
  }
  /** A straight piece of wood or metal with six sides from one spot to another. */
  stick(what: number, a: Spot, b: Spot, up: Spot, wide: number, deep: number, broken = 0): void {
    this.beam(what, [a, b], () => up, wide, deep, undefined, broken ? (k) => k ? -0.05 : broken : undefined, a[2] * 3.1 + a[0] * 1.7);
    if (this.detail < 2) return;
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(t, up)), top = cross(side, t), w = wide / 2, d = deep / 2;
    for (const [p, e] of [[a, -1], [b, 1]] as const) { const c = (i: number, j: number): Spot => [p[0] + side[0] * i * w + top[0] * j * d, p[1] + side[1] * i * w + top[1] * j * d, p[2] + side[2] * i * w + top[2] * j * d]; this.quad(what, c(-1, -1), c(1, -1), c(1, 1), c(-1, 1), [t[0] * e, t[1] * e, t[2] * e], wide, deep); }
  }
  /** A round spar along some spots; `left`: how far it is from where it is broken, for each. */
  round(what: number, path: readonly Spot[], r: (k: number) => number, sides: number, left: (k: number) => number = () => WHOLE, u0 = 0, worn: (k: number, a: number) => number = () => 0): void {
    const { m } = this, n = path.length;
    let last: number[] = [], along = u0;
    for (let k = 0; k < n; k++) {
      const p = path[k], a = path[max(0, k - 1)], b = path[min(n - 1, k + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), f = cross(e, t), row: number[] = [], q = r(k);
      if (k) along += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]);
      for (let j = 0; j <= sides; j++) { const w = j / sides * 2 * PI, c = cos(w), d = sin(w), nn: Spot = [e[0] * c + f[0] * d, e[1] * c + f[1] * d, e[2] * c + f[2] * d]; row.push(this.put(what, p[0] + nn[0] * q, p[1] + nn[1] * q, p[2] + nn[2] * q, nn, along, j / sides * max(0.22, 2 * PI * q), left(k), 1, worn(k, w))); }
      if (k) for (let j = 0; j < sides; j++) { m.face(last[j], last[j + 1], row[j]); m.face(row[j], last[j + 1], row[j + 1]); }
      last = row;
    }
  }
  /** A rope, three-sided, that sags so far (m) between its ends and swings in the wind as much as `sway` (m) in its middle. */
  rope(a: Spot, b: Spot, sag: number, thick: number, sway = 0.10, parts = 0, from = 0): void {
    const { m } = this, n = parts || (sag > 0.05 ? this.detail === 2 ? 6 : 3 : this.detail === 2 ? 2 : 1), t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), f = cross(e, t), g = this.down;
    let last: number[] = [];
    for (let k = 0; k <= n; k++) {
      const q = k / n, fall = sag * 4 * q * (1 - q), row: number[] = [];
      for (let j = 0; j < 3; j++) { const w = j / 3 * 2 * PI, nn: Spot = [e[0] * cos(w) + f[0] * sin(w), e[1] * cos(w) + f[1] * sin(w), e[2] * cos(w) + f[2] * sin(w)]; row.push(this.put(WOOD, a[0] + (b[0] - a[0]) * q + g[0] * fall + nn[0] * thick, a[1] + (b[1] - a[1]) * q + g[1] * fall + nn[1] * thick, a[2] + (b[2] - a[2]) * q + g[2] * fall + nn[2] * thick, nn, q * 7 + from, j * 0.05, WHOLE, 1, 0, sway * 4 * q * (1 - q) + (from ? sway * from : 0))); }
      if (k) for (let j = 0; j < 3; j++) { const i = (j + 1) % 3; m.face(last[j], last[i], row[j]); m.face(row[j], last[i], row[i]); }
      last = row;
    }
  }
  /** Straight down, in the space of the ship. */
  get down(): Spot { const { f } = this; return [-f[1], -f[4], -f[7]]; }
  /** One board with all of its visible sides, from spot to spot: `wide` across, `thick` along `up`. Its grain runs along it. */
  board(a: Spot, b: Spot, up: Spot, wide: number, thick: number, dice: number, worn = 0, ends = true): void {
    const { m } = this, t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(t, up)), top = cross(side, t), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = wide / 2, d = thick / 2, v0 = Math.floor(dice * 40) * 0.225 + 0.008, u0 = dice * 9;
    const c = (p: Spot, i: number, j: number): Spot => [p[0] + side[0] * i * w + top[0] * j * d, p[1] + side[1] * i * w + top[1] * j * d, p[2] + side[2] * i * w + top[2] * j * d];
    const face = (p: Spot, q: Spot, r: Spot, o: Spot, n: Spot, v: number): void => { const i = this.put(WOOD, ...p, n, u0, v0, WHOLE, 1, worn), j = this.put(WOOD, ...q, n, u0 + l, v0, WHOLE, 1, worn), k = this.put(WOOD, ...r, n, u0 + l, v0 + v, WHOLE, 1, worn), h = this.put(WOOD, ...o, n, u0, v0 + v, WHOLE, 1, worn); m.face(i, j, k); m.face(i, k, h); };
    const down: Spot = [-top[0], -top[1], -top[2]], left: Spot = [-side[0], -side[1], -side[2]], wv = min(0.208, wide * 0.7), dv = min(0.1, thick);
    face(c(a, -1, 1), c(b, -1, 1), c(b, 1, 1), c(a, 1, 1), top, wv); face(c(a, -1, -1), c(b, -1, -1), c(b, 1, -1), c(a, 1, -1), down, wv);
    face(c(a, 1, -1), c(b, 1, -1), c(b, 1, 1), c(a, 1, 1), side, dv); face(c(a, -1, -1), c(b, -1, -1), c(b, -1, 1), c(a, -1, 1), left, dv);
    if (!ends || this.detail < 2) return;
    face(c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1), [-t[0], -t[1], -t[2]], dv); face(c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), t, dv);
  }

  /** How much daylight there is at a spot that looks along n. */
  abstract day(x: number, y: number, s: number, n: Spot): number;
  /** In small steps: gives all points from `from` on that are marked as lying indoors the light they have where they lie. */
  *light(from: number): Generator<void> {
    const { m, f } = this;
    for (let k = from; k < m.points; k++) {
      if (!(m.how[k * 4] >> 4 & WITHIN)) continue;
      const [x, y, z] = m.own(k), [a, b, c] = m.look(k), p = x - f[9], q = y - f[10], r = z - f[11];
      m.how[k * 4 + 1] = 255 * kept(this.day(p * f[0] + q * f[1] + r * f[2], p * f[3] + q * f[4] + r * f[5], p * f[6] + q * f[7] + r * f[8], [a * f[0] + b * f[1] + c * f[2], a * f[3] + b * f[4] + c * f[5], a * f[6] + b * f[7] + c * f[8]]) * m.how[k * 4 + 1] / 255);
      if (k % 24 === 23) yield;
    }
  }
}

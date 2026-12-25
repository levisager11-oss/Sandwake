// How the parts of the giant get into the mesh: everything is given in the space of its hull (x to the right, y up from the
// middle of the widest frame, s from the tip of the bow towards the stern), and lies there as the half does it belongs to.
import { daylight, frameAt, BAY, ROW, clamp, section, smooth, within, type Form } from "../../world/giant-form";
import type { Ground, Half } from "../../world/giant-ground";
import type { Frame } from "../craft/frame";
import { kept, WHOLE, WITHIN, type Mould, type Point } from "./mould";

export type Spot = readonly [number, number, number];
/** 0 from kilometres away, 1 from the air, 2 for whoever stands before it or in it. */
export type Detail = 0 | 1 | 2;

const cross = (a: Spot, b: Spot): [number, number, number] => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const unit = (a: Spot): [number, number, number] => { const l = Math.hypot(a[0], a[1], a[2]) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

export class Berth {
  /** The hull's x, y and s and its zero, as a frame: for things that are built elsewhere. */
  readonly f: Frame;
  private readonly p: Point = { x: 0, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 };
  constructor(readonly m: Mould, readonly h: Half, readonly form: Form, readonly ground: Ground | null, readonly detail: Detail, zero: number) {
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

  /** Metres from a spot on the skin to where the skin is torn or a plate is gone, less than 0 past it. */
  tear(s: number, a: number): number {
    const { form, h } = this, edge = form.torn(a > Math.PI ? a - 2 * Math.PI : a, h.stern), k = Math.floor((s - frameAt(0)) / BAY), j = Math.floor(a / ROW);
    let left = h.stern ? s - edge : edge - s;
    section(s);
    const round = section(s).wide * 0.5 + section(s).high * 0.5;
    for (let p = k - 1; p <= k + 1; p++) for (let q = j - 1; q <= j + 1; q++) if (form.gone(p, q)) {
      const ds = Math.max(0, frameAt(p) - s, s - frameAt(p + 1)), da = Math.max(0, q * ROW - a, a - (q + 1) * ROW) * round;
      left = Math.min(left, Math.hypot(ds, da));
    }
    return Math.min(WHOLE, left);
  }
  /** How much daylight there is at a spot that looks along n: what comes through the holes, and outside all of it but what the hull itself hides. */
  day(x: number, y: number, s: number, n: Spot): number {
    const { h, form } = this, { out, a } = within(clamp(s, 0.2, 121), x, y), past = h.stern ? form.torn(a, true) - s : s - form.torn(a, false), inside = smooth(1.08, 0.97, out) * smooth(0.6, -1.2, past);
    const open = inside < 1 ? 0.35 + 0.65 * smooth(-0.1, 2.5, this.above(x, y, s) + 1.5 * Math.max(0, this.way(...n)[1])) : 0;
    return (1 - inside) * open + (inside > 0 ? inside * daylight(h.holes, s, x, y, [n[2], n[0], n[1]]) : 0);
  }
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

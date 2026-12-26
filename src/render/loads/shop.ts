// The workshop in which the three great loads are made: skins over a form, irons, straps, timbers, and the ring at which all ropes meet. Everything is
// given round the middle of the load, y up, its front towards -z, in the materials of the places (render/places/stuff.ts).
import { CELLS, type CellName } from "../craft/cells";
import { aim, frame, type Frame } from "../craft/frame";
import type { Solid } from "../craft/solid";
import { HARD, WHOLE, WOOD, type Mould } from "../places/mould";
import { cross, Slip, unit, type Detail, type Spot } from "../places/slip";
import { hard } from "../places/things";
import { late, rest } from "../../world/steps";

export { cross, unit, type Detail, type Spot } from "../places/slip";
export { late, rest } from "../../world/steps";
const { cos, max, min, PI, sin } = Math;
/** What a point of a skin is told besides where it lies: metres along and up, what is left there, how much light gets to it, how worn it is. */
export interface Told { u: number; v: number; left?: number; shade?: number; worn?: number }
export const smooth = (a: number, b: number, x: number): number => { const t = min(1, max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** A soft line through some points given as [x, y, ...], read at x. */
export function curve(points: readonly (readonly number[])[], x: number, n = 1): number {
  let k = 0; while (k < points.length - 2 && x > points[k + 1][0]) k++;
  const a = points[k], b = points[k + 1], w = b[0] - a[0], t = min(1, max(0, (x - a[0]) / w)), p = points[max(0, k - 1)], q = points[min(points.length - 1, k + 2)];
  const m0 = k ? (b[n] - p[n]) / (b[0] - p[0]) * w : b[n] - a[n], m1 = k < points.length - 2 ? (q[n] - a[n]) / (q[0] - a[0]) * w : b[n] - a[n], t2 = t * t, t3 = t2 * t;
  return (2 * t3 - 3 * t2 + 1) * a[n] + (t3 - 2 * t2 + t) * m0 + (3 * t2 - 2 * t3) * b[n] + (t3 - t2) * m1;
}

export class Shop extends Slip {
  constructor(m: Mould, detail: Detail) { super(m, { stern: false, s0: 0, o: [0, 0, 0], a: [0, 0, 1], x: [1, 0, 0], y: [0, 1, 0], way: [0, 1], holes: [] }, detail, 0); m.fine = detail === 2; }
  day(): number { return 1; }
  /** Of a number of pieces what the plain form needs. */
  some(fine: number, plain: number): number { return this.detail === 2 ? fine : plain; }

  /** A skin over a form: `at` gives the place for u (round it, 0 to 1) and v. `rows`: where along v. `out`: 1 if the way round it goes and the way along make a normal that points outwards. */
  skin(what: number, round: number, rows: readonly number[], at: (u: number, v: number) => Spot, tell: (u: number, v: number, p: Spot, n: Spot) => Told, out = 1): void { for (const _ of this.skins(what, round, rows, at, tell, out, true)) { /* all in one */ } }
  /** The same in small steps, for a large one. */
  *skins(what: number, round: number, rows: readonly number[], at: (u: number, v: number) => Spot, tell: (u: number, v: number, p: Spot, n: Spot) => Told, out = 1, whole = false): Generator<undefined, void> {
    const { m } = this, e = 1e-3; let last: number[] = [], lost: boolean[] = [];
    for (const v of rows) {
      if (!whole && late()) yield* rest();
      const row: number[] = [], gone: boolean[] = [];
      for (let i = 0; i <= round; i++) {
        const u = i / round, p = at(u, v), a = at(u - e, v), b = at(u + e, v), c = at(u, max(0, v - e)), d = at(u, min(1, v + e)); let n = cross([b[0] - a[0], b[1] - a[1], b[2] - a[2]], [d[0] - c[0], d[1] - c[1], d[2] - c[2]]);
        n = Math.hypot(...n) < 1e-12 ? [0, 1, 0] : unit(n); if (out < 0) n = [-n[0], -n[1], -n[2]];
        const t = tell(u, v, p, n); row.push(this.put(what, ...p, n, t.u, t.v, t.left ?? WHOLE, t.shade ?? 1, t.worn ?? 0)); gone.push((t.left ?? WHOLE) < -0.25);
      }
      if (last.length) for (let i = 0; i < round; i++) { if (lost[i] && lost[i + 1] && gone[i] && gone[i + 1]) continue; m.face(last[i], last[i + 1], row[i]); m.face(row[i], last[i + 1], row[i + 1]); }
      last = row; lost = gone;
    }
  }
  /** A ridge that stands out from a surface: between two spots, so wide and so high along `up`, with a normal of its own on each flank. */
  ridge(what: number, a: Spot, b: Spot, up: Spot, wide: number, high: number, tell: Told): void {
    const { m } = this, t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(t, up)), w = wide / 2, l = w * 0.35, at = (p: Spot, s: number, h: number, k: number): Spot => [p[0] + side[0] * s + up[0] * h + t[0] * k, p[1] + side[1] * s + up[1] * h + t[1] * k, p[2] + side[2] * s + up[2] * h + t[2] * k];
    for (const e of [-1, 1]) {
      const n: Spot = [side[0] * e * 0.8 + up[0] * 0.6, side[1] * e * 0.8 + up[1] * 0.6, side[2] * e * 0.8 + up[2] * 0.6], put = (p: Spot, worn: number, shade: number): number => this.put(what, ...p, n, tell.u + p[0] - a[0], tell.v + p[1] - a[1], tell.left ?? WHOLE, shade, worn);
      const p = put(at(a, e * w, -0.004, -w * 0.3), 0.1, 0.62), q = put(at(b, e * w, -0.004, w * 0.3), 0.1, 0.62), r = put(at(b, 0, high, -l), tell.worn ?? 1, 1), s = put(at(a, 0, high, l), tell.worn ?? 1, 1); m.face(p, q, r); m.face(p, r, s);
    }
  }
  /** A round thing along a line, as thick as `r` tells for each spot, with `sides` sides and a lid at each end. */
  spar(what: number, path: readonly Spot[], r: readonly number[], sides: number, u0 = 0, worn: (k: number) => number = () => 0, left?: (k: number) => number, shade: (k: number) => number = () => 1): void {
    const { m } = this, n = path.length; let last: number[] = [], along = u0, e: Spot = [1, 0, 0];
    for (let k = 0; k < n; k++) {
      const p = path[k], a = path[max(0, k - 1)], b = path[min(n - 1, k + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]);
      // (Each ring goes on from the last one: so nothing is wrung.)
      if (!k) e = unit(cross(t, Math.abs(t[1]) > 0.85 ? [0, 0, 1] : [0, 1, 0])); else { const d = e[0] * t[0] + e[1] * t[1] + e[2] * t[2]; e = unit([e[0] - t[0] * d, e[1] - t[1] * d, e[2] - t[2] * d]); along += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]); }
      const f = cross(e, t), row: number[] = [], lean = k && k < n - 1 ? 0 : 0;
      for (let j = 0; j <= sides; j++) { const w = j / sides * 2 * PI, nn: Spot = [e[0] * cos(w) + f[0] * sin(w) + t[0] * lean, e[1] * cos(w) + f[1] * sin(w) + t[1] * lean, e[2] * cos(w) + f[2] * sin(w) + t[2] * lean]; row.push(this.put(what, p[0] + nn[0] * r[k], p[1] + nn[1] * r[k], p[2] + nn[2] * r[k], nn, along, j / sides * max(0.2, 2 * PI * r[k]), left?.(k) ?? WHOLE, shade(k), worn(k))); }
      if (k) for (let j = 0; j < sides; j++) { m.face(last[j], last[j + 1], row[j]); m.face(row[j], last[j + 1], row[j + 1]); }
      if ((k === 0 || k === n - 1) && r[k] > 0.02 && this.detail === 2) { const s = k ? 1 : -1, nn: Spot = [t[0] * s, t[1] * s, t[2] * s], rim = row.slice(0, sides).map((_, j) => { const w = j / sides * 2 * PI; return this.put(what, p[0] + (e[0] * cos(w) + f[0] * sin(w)) * r[k], p[1] + (e[1] * cos(w) + f[1] * sin(w)) * r[k], p[2] + (e[2] * cos(w) + f[2] * sin(w)) * r[k], nn, cos(w) * r[k], sin(w) * r[k], left?.(k) ?? WHOLE, 0.9, 0.4 * worn(k)); }); for (let j = 1; j < sides - 1; j++) m.face(rim[0], rim[j], rim[j + 1]); }
      last = row;
    }
  }
  /** Something of iron, bronze or leather, built as the hard parts of an aircraft are. */
  iron(name: CellName, build: (s: Solid) => void, worn = 0.6, at: Frame = frame()): void { hard(this.m, at, name, build, worn); }
  /** A ring that lies round an axis: its middle, the way of the axis, how wide and how thick. */
  hoop(name: CellName, c: Spot, axis: Spot, wide: number, thick: number, n = 16, sides = 6): void {
    if (this.detail < 2 && thick < 0.03) return;
    this.iron(name, (s) => { const g = frame(); aim(g, 0, 0, 0, ...axis, 0.1, 0.2, 1); const pts = Array.from({ length: n + 1 }, (_, k) => { const a = k / n * 2 * PI; return [0, 1, 2].map((q) => c[q] + (g[3 + q] * cos(a) + g[6 + q] * sin(a)) * wide); }); tube(s, pts, thick, this.some(sides, 4)); });
  }
  /** A rope of three strands, laid along some spots in a soft line. */
  strop(path: readonly Spot[], thick: number, close = 0.11): void {
    const { m } = this, fine = this.detail === 2, sides = fine ? thick < 0.015 ? 3 : thick < 0.025 ? 4 : 6 : 3, c = CELLS.canvas, was = m.age, sheet = m.sheet, pts: Spot[] = [], N = path.length - 1; m.sheet = 0; m.age = 0.22;
    for (let k = 0; k < N; k++) {
      const p = path[max(0, k - 1)], a = path[k], b = path[k + 1], q = path[min(N, k + 2)], many = fine ? max(1, Math.round(Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) / close)) : 1;
      for (let i = 0; i < many; i++) { const t = i / many, f = (j: 0 | 1 | 2): number => 0.5 * (2 * a[j] + (b[j] - p[j]) * t + (2 * p[j] - 5 * a[j] + 4 * b[j] - q[j]) * t * t + (3 * a[j] - p[j] - 3 * b[j] + q[j]) * t * t * t); pts.push([f(0), f(1), f(2)]); }
    }
    pts.push(path[N]);
    let last: number[] = [], along = path[0][0] * 1.7 + path[0][2], e: Spot = [1, 0, 0];
    for (let k = 0; k < pts.length; k++) {
      const p = pts[k], a = pts[max(0, k - 1)], b = pts[min(pts.length - 1, k + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), row: number[] = [];
      if (!k) e = unit(cross(t, Math.abs(t[1]) > 0.85 ? [0, 0, 1] : [0, 1, 0])); else { const d = e[0] * t[0] + e[1] * t[1] + e[2] * t[2]; e = unit([e[0] - t[0] * d, e[1] - t[1] * d, e[2] - t[2] * d]); along += Math.hypot(p[0] - a[0], p[1] - a[1], p[2] - a[2]); }
      const f = cross(e, t), u = c.u + c.w * (0.04 + 0.92 * Math.abs((((along * 0.5) % 2) + 2) % 2 - 1));
      for (let j = 0; j <= sides; j++) { const w = j / sides * 2 * PI, lies = max(0, cos(3 * w - along * 24)), r = thick * (0.90 + 0.18 * lies), n: Spot = [e[0] * cos(w) + f[0] * sin(w), e[1] * cos(w) + f[1] * sin(w), e[2] * cos(w) + f[2] * sin(w)]; row.push(this.put(HARD, p[0] + n[0] * r, p[1] + n[1] * r, p[2] + n[2] * r, n, u, c.v + c.h * (0.1 + 0.12 * j / sides), WHOLE, fine ? 0.62 + 0.38 * lies : 0.85, 0)); }
      if (k) for (let j = 0; j < sides; j++) { m.face(last[j], last[j + 1], row[j]); m.face(row[j], last[j + 1], row[j + 1]); }
      last = row;
    }
    m.age = was; m.sheet = sheet;
  }
  /** Rope wound round a spar that lies along z, turn beside turn. */
  winding(x: number, y: number, z: number, r: number, turns: number, thick = 0.028): void {
    const { m } = this, c = CELLS.canvas, was = m.age, n = 2 * turns; m.age = 0.25;
    this.skin(HARD, 11, Array.from({ length: n + 1 }, (_, k) => k / n), (u, v) => { const a = u * 2 * PI, k = Math.round(v * n), q = r + (k & 1 ? thick * 1.9 : thick * 0.5); return [x + cos(a) * q, y + sin(a) * q, z + (v - 0.5) * turns * 2 * thick]; }, (u, v) => ({ u: c.u + c.w * (0.05 + 0.9 * Math.abs(((u * 4) % 2) - 1)), v: c.v + c.h * (0.1 + 0.5 * v), shade: Math.round(v * n) & 1 ? 1 : 0.45 }), -1);
    m.age = was;
  }
  /** The ring at which the ropes of all who carry it meet, at a height, with a shackle below. */
  eye(y: number): void {
    const { m } = this; m.sheet = 0; m.age = 0.5;
    this.hoop("steel", [0, y, 0], [0, 0, 1], 0.17, 0.034, 22, 8); if (this.detail === 2) this.hoop("steel", [0, y - 0.24, 0], [1, 0, 0], 0.10, 0.028, 16, 7);
  }
}
/** A round tube of the painted sheet through points. */
function tube(s: Solid, pts: readonly (readonly number[])[], r: number, sides: number): void {
  const g = frame(), n = pts.length - 1, uv = s.home().spread(sides, n, 1.2, 0.3);
  s.sheet(sides, n, (i, k, out) => { const p = pts[k], a = pts[k ? k - 1 : n - 1], b = pts[k < n ? k + 1 : 1], w = i / sides * 2 * PI; aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], 0.11, 1, 0.13); for (let q = 0; q < 3; q++) out[q] = p[q] + (g[3 + q] * cos(w) + g[6 + q] * sin(w)) * r; }, uv);
}
export const cellOf = (name: CellName) => CELLS[name];
export const METAL = HARD;

// What the mesh of the whale is put together from: the names of its parts, and lists of points and triangles that fill up a little at a time.
import type { PerLevel } from "../stage";
import { HINGE, trunk } from "../../world/whale-form";

/** What a part is made of, and what it hangs on. */
export const HIDE = 0, FLESH = 1, BALEEN = 2, EYES = 3, SHELL = 4, IRON = 5, ROPE = 6, WOOD = 7, LID = 8, LIP = 9;
export const TRUNK = 0, UPPER = 1, LOWER = 2, RIGHT = 3, LEFT = 4, TAIL = 5;
/** Points along the trunk and round it, and plates of baleen to each side, for each level of quality. */
export const ALONG: PerLevel = [68, 86, 108, 134, 156], ROUND: PerLevel = [44, 56, 68, 80, 92], PLATES: PerLevel = [44, 64, 88, 110, 120];
/** No more triangles than this. */
export const MOST = 90000;

const { abs, floor, hypot, max, min, PI, sign } = Math;
export const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
export const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const mix = (a: number, b: number, k: number): number => a + (b - a) * k, bell = (x: number): number => Math.exp(-x * x);

/** One point: where it is (from the nose, to the right, up; on a fin: along it, towards its leading edge, up), and what else is told of it. `open`: how much of the sky it sees, 0 to 1; `u`, `v`: two numbers for its look. */
export interface Point { s: number; b: number; h: number; u: number; v: number; open: number; much: number; more: number }
export const point = (): Point => ({ s: 0, b: 0, h: 0, u: 0, v: 0, open: 1, much: 0, more: 0 });

/** Room for more points than any level has. */
const ROOM = 60000;
/** Lists that fill up. */
export class List {
  readonly at = new Float32Array(ROOM * 3); readonly look = new Float32Array(ROOM * 2); readonly way = new Int8Array(ROOM * 4); readonly what = new Uint8Array(ROOM * 4); readonly index = new Uint32Array(MOST * 3); many = 0; corners = 0;
  add(p: Point, ns: number, nb: number, nh: number, part: number, joint: number): number {
    const n = this.many++; this.at[n * 3] = p.s; this.at[n * 3 + 1] = p.b; this.at[n * 3 + 2] = p.h; this.look[n * 2] = p.u; this.look[n * 2 + 1] = p.v; const w = this.way, q = this.what, k = n * 4; w[k] = Math.round(ns * 127); w[k + 1] = Math.round(nb * 127); w[k + 2] = Math.round(nh * 127); w[k + 3] = Math.round(clamp(p.open, 0, 1) * 127); q[k] = part; q[k + 1] = joint; q[k + 2] = Math.round(clamp(p.much, 0, 1) * 255); q[k + 3] = Math.round(clamp(p.more, 0, 1) * 255); return n;
  }
  /** One triangle. */
  tri(a: number, b: number, c: number): void { const i = this.index; i[this.corners++] = a; i[this.corners++] = b; i[this.corners++] = c; }
  two(a: number, b: number, c: number, d: number, e: number, f: number): void { this.tri(a, b, c); this.tri(d, e, f); }
  /** A net of `n` by `m` squares over a surface; its normals come from the surface itself. `flip`: seen from the other side. `ring`: its last column is its first. */
  *net(n: number, m: number, part: number, joint: number, surface: (i: number, j: number, p: Point) => void, flip = false, both = false): Generator<undefined, number[]> {
    const p = point(), a = point(), c = point(), first = this.many, e = 0.02;
    for (let i = 0; i <= n; i++) {
      for (let j = 0; j <= m; j++) {
        surface(i, j, p); const i0 = max(0, i - e), i1 = min(n, i + e), j0 = max(0, j - e), j1 = min(m, j + e);
        surface(i1, j, a); surface(i0, j, c); let us = -(a.s - c.s), ub = a.b - c.b, uh = a.h - c.h; surface(i, j1, a); surface(i, j0, c); const vs = -(a.s - c.s), vb = a.b - c.b, vh = a.h - c.h;
        // (At a point where all columns meet there is nothing across: a little farther on there is.)
        if (hypot(vs, vb, vh) < 1e-7) { surface(i ? i - 0.5 : 0.5, j1, a); surface(i ? i - 0.5 : 0.5, j0, c); const q = [-(a.s - c.s), a.b - c.b, a.h - c.h]; this.push(p, us, ub, uh, q[0], q[1], q[2], part, joint, flip); } else { if (hypot(us, ub, uh) < 1e-7) us = 1; this.push(p, us, ub, uh, vs, vb, vh, part, joint, flip); }
      }
      if (i) for (let j = 0; j < m; j++) { const q = first + (i - 1) * (m + 1) + j, r = q + m + 1; if (flip) this.two(q, q + 1, r, r, q + 1, r + 1); else this.two(q, r, q + 1, q + 1, r, r + 1); }
      if (i % 2) yield;
    }
    if (both) yield* this.net(n, m, part, joint, surface, !flip); return [first, this.many];
  }
  private push(p: Point, us: number, ub: number, uh: number, vs: number, vb: number, vh: number, part: number, joint: number, flip: boolean): void {
    // (Ahead, up and right are the three directions of a right-handed space.)
    let x = uh * vb - ub * vh, y = ub * vs - us * vb, z = us * vh - uh * vs; const l = (hypot(x, y, z) || 1) * (flip ? -1 : 1); x /= l; y /= l; z /= l; this.add(p, -x, z, y, part, joint);
  }
}

/** How far round it a place is, from the ridge of its back (m, to the right): so its look knows where it is. Worked out once for every half metre. */
const rounds = new Map<number, Float64Array>(), q = { b: 0, h: 0 };
const TURNS = 96;
export function arc(s: number, a: number): number {
  const i = Math.round(s * 2); let r = rounds.get(i);
  if (!r) { r = new Float64Array(TURNS + 1); let b = 0, h = 0; for (let k = 0; k <= TURNS; k++) { trunk(i / 2, PI * k / TURNS, q); if (k) r[k] = r[k - 1] + hypot(q.b - b, q.h - h); b = q.b; h = q.h; } rounds.set(i, r); }
  const x = min(TURNS - 1e-6, abs(a) / PI * TURNS), k = floor(x); return sign(a) * (r[k] + (r[k + 1] - r[k]) * (x - k));
}
/** Dice of its own: always the same whale. */
export const dice = (n: number) => (): number => { n = (n * 48271) % 2147483647; return n / 2147483647; };
/** How much its throat blows up there, 0 to 1. */
export const blown = (s: number, a: number): number => smooth(1, 14, s) * smooth(64, 36, s) * smooth(1.45, 2.3, abs(a));
/** How far a place goes along with a jaw that opens: nothing at the hinge, all of it some metres before it. */
export const goes = (s: number): number => smooth(HINGE, HINGE - 9, s);

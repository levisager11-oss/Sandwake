// The mesh of the whale: everything of it in one list of points, stretched out straight as whale-form.ts has it. The graphics card bends it (whale.glsl.ts). Built a little at a time while one flies.
import { BufferAttribute, BufferGeometry, Sphere, Vector3 } from "three";
import type { PerLevel } from "../stage";
import { deepAt, EYE, FIN, FLUKE, HINGE, jawAt, LIP, lipAt, lower, MOUTH, rimAt, topAt, trunk, upper, wideAt } from "../../world/whale-form";

/** What a part is made of, and what it hangs on. */
export const HIDE = 0, FLESH = 1, BALEEN = 2, EYES = 3, SHELL = 4, IRON = 5, ROPE = 6, WOOD = 7;
export const TRUNK = 0, UPPER = 1, LOWER = 2, RIGHT = 3, LEFT = 4, TAIL = 5;
/** Points along the trunk and round it, plates of baleen to each side, and shells that have grown on it, for each level of quality. */
export const ALONG: PerLevel = [74, 100, 132, 170, 200], ROUND: PerLevel = [44, 60, 76, 92, 100], PLATES: PerLevel = [44, 64, 88, 110, 120], SHELLS: PerLevel = [80, 140, 230, 320, 390];
/** No more triangles than this. */
export const MOST = 90000;

const { abs, cos, floor, hypot, max, min, PI, sin, sign, sqrt } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k, bell = (x: number): number => Math.exp(-x * x);

/** One point: where it is (from the nose, to the right, up; on a fin: along it, towards its leading edge, up), and what else is told of it. `open`: how much of the sky it sees, 0 to 1; `u`, `v`: two numbers for its look. */
interface Point { s: number; b: number; h: number; u: number; v: number; open: number; much: number; more: number }
const point = (): Point => ({ s: 0, b: 0, h: 0, u: 0, v: 0, open: 1, much: 0, more: 0 });

/** Room for more points than any level has. */
const ROOM = 60000;
/** Lists that fill up. */
class List {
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
function arc(s: number, a: number): number {
  const i = Math.round(s * 2); let r = rounds.get(i);
  if (!r) { r = new Float64Array(TURNS + 1); let b = 0, h = 0; for (let k = 0; k <= TURNS; k++) { trunk(i / 2, PI * k / TURNS, q); if (k) r[k] = r[k - 1] + hypot(q.b - b, q.h - h); b = q.b; h = q.h; } rounds.set(i, r); }
  const x = min(TURNS - 1e-6, abs(a) / PI * TURNS), k = floor(x); return sign(a) * (r[k] + (r[k + 1] - r[k]) * (x - k));
}
/** Grooves of its throat between the corners of its mouth: how many; and how strongly they are cut there, 0 to 1. */
export const GROOVES = 34;
const grooved = (s: number, a: number): number => smooth(63, 50, s + 9 * bell((abs(a) - 2.0) / 0.35)) * smooth(1.72, 1.92, abs(a)) * smooth(-1.0, 1.0, s);
/** How much its throat blows up there, 0 to 1. */
const blown = (s: number, a: number): number => smooth(1, 14, s) * smooth(64, 36, s) * smooth(1.45, 2.3, abs(a));
/** How far a place goes along with a jaw that opens: nothing at the hinge, all of it some metres before it. */
const goes = (s: number): number => smooth(HINGE, HINGE - 9, s);

/** Dice of its own: always the same whale. */
const dice = (n: number) => (): number => { n = (n * 48271) % 2147483647; return n / 2147483647; };

/** Closer together where there is more to see: at its head and at its fluke. */
const rowsOf = (n: number): number[] => { const out: number[] = []; let sum = 0; const dense = (s: number): number => 1 + 1.3 * smooth(46, 30, s) + 0.9 * smooth(84, 100, s) + 1.2 * bell((s - 66) / 6), all: number[] = [0]; for (let k = 1; k <= 400; k++) all.push(sum += dense(HINGE + (110 - HINGE) * (k - 0.5) / 400)); let k = 0; for (let i = 0; i <= n; i++) { const w = i / n * sum; while (k < 399 && all[k + 1] < w) k++; out.push(HINGE + (110 - HINGE) * (k + (w - all[k]) / (all[k + 1] - all[k])) / 400); } return out; };
const at = (list: readonly number[], x: number): number => { const k = min(list.length - 2, floor(x)); return list[k] + (list[k + 1] - list[k]) * (x - k); };

/** The whole of it, bit by bit: at the end the geometry. */
export function* build(level: number): Generator<undefined, BufferGeometry> {
  const l = new List(), along = ALONG[level], round = floor(ROUND[level] / 4) * 4, r = { b: 0, h: 0 };
  // --- The trunk, from the corners of its mouth to its fluke: down the back, round the belly and up again.
  const rows = rowsOf(along); const half = round / 2;
  // (Round it the points lie closer on the ridge and where the grooves are; and the corner of the mouth is one of them.)
  const top = Math.round(half * 0.46), turn = (j: number): number => { const k = j - half, m = abs(k); return sign(k) * (m <= top ? MOUTH * (m / top) ** 1.12 : MOUTH + (PI - MOUTH) * (m - top) / (half - top)); };
  yield* l.net(along, round, HIDE, TRUNK, (i, j, p) => { const s = at(rows, i), a = turn(j); trunk(s, a, r); p.s = s; p.b = r.b; p.h = r.h; p.u = arc(s, a); p.v = GROOVES * (abs(a) - MOUTH) / (PI - MOUTH) / 2 * sign(a); p.much = grooved(s, a); p.more = blown(s, a); p.open = 1; }); yield;
  // --- The upper jaw: its outside, then its roof.
  const ahead = Math.round(along * 0.27), front = (i: number): number => { const t = i / ahead; return HINGE - (HINGE + 0.35) * (1 - (1 - t) ** 1.0) * (0.72 + 0.28 * t); };
  yield* l.net(ahead, top * 2, HIDE, UPPER, (i, j, p) => { const s = front(i), k = (j - top) / top, e = sign(k) * abs(k) ** 1.12; upper(s, e, r); if (i > ahead - 1e-6) { r.b *= 0.02; r.h = mix(rimAt(0), topAt(0), 0.4); } p.s = s; p.b = r.b; p.h = r.h; p.u = arc(s, e * MOUTH); p.v = 0; p.much = goes(s); p.more = 0; p.open = 1; }, true);
  const deep = ahead + 8, inside = (i: number): number => i < 8 ? HINGE + 9 - 9 * i / 8 : front(i - 8), vault = 14;
  const gullet = (s: number): number => smooth(HINGE + 9, HINGE + 1, s);
  yield* l.net(deep, vault, FLESH, UPPER, (i, j, p) => { const s = inside(i), k = 2 * j / vault - 1, g = gullet(s), w = max(0.04, jawAt(min(s, HINGE)) - 0.25 * smooth(HINGE + 1, HINGE - 5, s)) * (s > HINGE ? 0.86 * g ** 0.5 : mix(0.86, 1, smooth(HINGE, HINGE - 4, s))), rim = rimAt(min(s, HINGE)); p.s = s + 0.02; p.b = w * k; p.h = mix(-3.4, rim + (0.3 + 1.5 * smooth(0, 12, s)) * (1 - k * k) - 0.05 * bell(k / 0.08), s > HINGE ? g : 1); if (i > deep - 1e-6) { p.b *= 0.02; p.h = rim + 0.3; } p.u = s * 1.0; p.v = p.b; p.much = goes(s); p.more = 0; p.open = 0.16 + 0.6 * smooth(26, 4, s); });
  // --- The lower jaw: its outside, then its lip and what lies in it.
  const under = round - top * 2, tip = (i: number): number => HINGE - (HINGE + 1.55) * (i / ahead);
  yield* l.net(ahead, under, HIDE, LOWER, (i, j, p) => {
    // (From its right lip under the throat to its left one, so that it goes on where the trunk has its columns.)
    const s = tip(i), k = 1 - 2 * j / under, a = k > 0 ? MOUTH + (PI - MOUTH) * (1 - k) : -MOUTH - (PI - MOUTH) * (1 + k); lower(s, k, r); if (i > ahead - 1e-6) { r.b *= 0.03; r.h = mix(lipAt(-1.6), -deepAt(-1.6), 0.3); } p.s = s; p.b = r.b; p.h = r.h; p.u = arc(max(0, s), a); p.v = GROOVES * (abs(a) - MOUTH) / (PI - MOUTH) / 2 * sign(a); p.much = goes(s); p.more = blown(s, a); p.open = 1;
  }, true);
  const bowl = 22, into = (i: number): number => i < 8 ? HINGE + 9 - 9 * i / 8 : tip(i - 8);
  yield* l.net(deep, bowl, FLESH, LOWER, (i, j, p) => {
    const s = into(i), k = 2 * j / bowl - 1, m = abs(k), g = gullet(s), w = wideAt(min(s, HINGE)), lip = lipAt(min(s, HINGE)), d = deepAt(max(-1.5, min(s, HINGE))), rimmed = smooth(0.80, 0.90, m), thick = min(LIP, w * 0.4);
    // The lip is round, then the wall goes down, and in the middle lies the tongue like a hill.
    let b = m > 0.86 ? mix(w - thick, w, (m - 0.86) / 0.14) : (w - thick) * (m / 0.86) ** 0.8, h = m > 0.86 ? lip + 0.28 * sin(PI * (m - 0.86) / 0.14) : mix(-d + 1.5, lip, (m / 0.86) ** 3.4); h += (1 - rimmed) * (0.42 * (d + lip) * bell(m / 0.42) * smooth(0, 8, s)) * smooth(HINGE + 2, HINGE - 5, s) * 0.8;
    if (s > HINGE) { b *= 0.9 * g ** 0.5; h = mix(-3.6, h, g); } p.s = s - 0.02; p.b = b * sign(k); p.h = h; if (i > deep - 1e-6) { p.b *= 0.03; p.h = lipAt(-1.6) + 0.05; } p.u = s; p.v = p.b * 0.9 + 40; p.much = goes(s); p.more = smooth(0.95, 0.4, m) * smooth(1, 14, s) * smooth(HINGE + 9, HINGE - 2, s); p.open = mix(0.14 + 0.62 * smooth(26, 2, s), 1, smooth(0.8, 0.95, m));
  }, true);
  // --- Baleen: plates that hang close together from the rim of the upper jaw, each cut like a sail; and behind them all the mat into which they fray.
  const plates = PLATES[level], some = dice(97), hangs = (s: number): number => 5.6 * smooth(1.4, 9, s) * (0.55 + 0.45 * smooth(27, 17, s)) + 0.3;
  for (const side of [1, -1]) {
    for (let k = 0; k < plates; k++) {
      const s0 = 2.2 + 23.6 * (k + 0.5) / plates, long = hangs(s0) * (0.86 + 0.24 * some()), root = jawAt(s0) - 0.32, broad = min(1.9, root * 0.42), lean = 0.5 + 0.25 * some(), tone = some();
      yield* l.net(4, 1, BALEEN, UPPER, (i, j, p) => { const t = i / 4; p.s = s0 + lean * t * t + j * 0.10; p.b = side * (root - 0.12 * t - j * broad * (1 - t) ** 0.8); p.h = rimAt(s0) - 0.05 - long * t + 0.35 * j * (1 - t); p.u = s0; p.v = t; p.much = goes(s0); p.more = tone; p.open = 0.85 - 0.5 * j; }, false, true);
      if (k % 5 === 4) yield;
    }
    yield* l.net(28, 3, BALEEN, UPPER, (i, j, p) => { const s = 2.0 + 24 * i / 28, t = j / 3, root = jawAt(s) - 0.32; p.s = s + 0.6 * t * t; p.b = side * max(0.05, root - 0.75 - 0.25 * t); p.h = rimAt(s) + 0.1 - hangs(s) * 0.86 * t; p.u = s; p.v = t; p.much = goes(s); p.more = 0; p.open = 0.4; }, false, true); yield;
  }
  // --- Its fins, long as wings: a thick knobbed edge ahead, a thin one behind.
  const span = 8 + Math.round(along * 0.14), chord = 9;
  for (const joint of [RIGHT, LEFT]) yield* l.net(span, chord * 2, HIDE, joint, (i, j, p) => {
    const t = i / span, u = abs(j - chord) / chord /* 1 at the trailing edge, 0 at the leading one */, up = j < chord ? 1 : -1, wide = 7.4 * (0.55 + 0.45 * smooth(0, 0.16, t)) * (1 - 0.62 * t ** 1.5) * sqrt(max(0, 1 - t ** 9)), knob = 0.42 * smooth(0.12, 0.3, t) * (1 - t * 0.6) * abs(sin(t * 21)) ** 3 * bell(u / 0.16), thick = 1.35 * (1 - 0.72 * t) * sqrt(max(0, 1 - t ** 12));
    p.s = FIN.long * t; p.b = 0.42 * wide - wide * u - 3.6 * t * t + knob - 0.35 * abs(sin(t * 33 + 1)) * smooth(0.8, 1, u) * smooth(0.1, 0.3, t); p.h = up * thick * 1.9 * sqrt(u) * (1 - u) ** 0.9 * 0.9 + (u === 0 ? 0 : 0); p.u = up * (7 * u + 1); p.v = 0; p.much = t; p.more = up > 0 ? 0 : 1; p.open = 1;
  }, joint === LEFT);
  yield;
  // --- Its fluke: two blades like a new moon lying flat, with a notch between them.
  const blades = 14 + Math.round(along * 0.1), thin = 8;
  yield* l.net(blades * 2, thin * 2, HIDE, TAIL, (i, j, p) => {
    const t = i / blades - 1, m = abs(t), u = abs(j - thin) / thin, up = j < thin ? 1 : -1, lead = FLUKE.s + 1.2 + 9.6 * m ** 1.25 + 1.1 * bell((m - 1) / 0.12) - 2.2 * bell(m / 0.16), trail = FLUKE.s + 9.4 - 3.0 * bell(m / 0.075) + 1.7 * sin(PI * min(1, m * 1.05)) + 3.9 * m ** 3, w = max(0.05, trail - lead) * sqrt(max(0, 1 - m ** 14));
    p.s = lead + w * u + 0.18 * sin(m * 47) * smooth(0.85, 1, u) * smooth(0.1, 0.3, m); p.b = FLUKE.wide * t; p.h = up * (0.95 * bell(m / 0.22) + 0.62 * (1 - 0.85 * m)) * 1.7 * u ** 0.42 * (1 - u) ** 0.8; p.u = up * (6 * u + 2) * (t < 0 ? -1 : 1); p.v = 0; p.much = m; p.more = up > 0 ? 0 : 1; p.open = 1;
  }); yield;
  // --- Its eyes: a ball behind lids; whether they are open the look of it knows (`u`, `v`: across and up, -1 to 1). Round them old folds.
  for (const side of [1, -1]) {
    let round_ = 0; const lies = (x: number, y: number, out: number, p: Point): void => { const s = EYE.s + x, h = EYE.h + y; let lo = 0, hi = PI; for (let n = 0; n < 24; n++) { const mid = (lo + hi) / 2; trunk(s, mid, r); if (r.h > h) lo = mid; else hi = mid; } trunk(s, round_ = lo, r); p.s = s; p.b = side * (r.b + out); p.h = h; };
    yield* l.net(8, 24, EYES, TRUNK, (i, j, p) => { const t = i / 8, a = j / 24 * PI * 2, e = EYE.r * t; lies(e * cos(a) * 1.18, e * sin(a) * 0.82, 0.02 + 0.52 * sqrt(max(0, 1 - t * t * 0.96)), p); p.u = t * cos(a); p.v = t * sin(a); p.much = 0; p.more = side > 0 ? 1 : 0; p.open = 0.9; }, side > 0);
    yield* l.net(9, 32, HIDE, TRUNK, (i, j, p) => { const t = i / 9, a = j / 32 * PI * 2, e = EYE.r * (0.94 + 1.55 * t); lies(e * cos(a) * 1.2, e * sin(a) * (0.86 + 0.1 * t), 0.02 + 0.30 * (1 - t) ** 0.7 * (0.6 + 0.4 * cos(t * 19)) + 0.12 * bell((t - 0.12) / 0.1) * (1 + 0.5 * sin(a)) - 0.16 * smooth(0.55, 1, t), p); /* (Its skin goes on where that round it ends.) */ p.u = arc(p.s, side * round_); p.v = 0; p.much = 0; p.more = 0; p.open = 0.72 + 0.28 * t; }, side > 0); yield;
  }
  // --- What has grown on it, and what has been left in it.
  yield* shells(l, SHELLS[level], r); yield* irons(l, r);
  const g = new BufferGeometry(), n = l.many; g.setAttribute("position", new BufferAttribute(l.at.slice(0, n * 3), 3)); g.setAttribute("aLook", new BufferAttribute(l.look.slice(0, n * 2), 2)); yield; g.setAttribute("aWay", new BufferAttribute(l.way.slice(0, n * 4), 4, true)); g.setAttribute("aWhat", new BufferAttribute(l.what.slice(0, n * 4), 4)); g.setIndex(new BufferAttribute(Uint16Array.from(l.index.subarray(0, l.corners)), 1)); g.boundingSphere = new Sphere(new Vector3(), 1e9); return g;
}

/** A place on its skin and which way it looks there: from the nose, round it. */
function skin(s: number, a: number, r: { b: number; h: number }, o: { s: number; b: number; h: number; nb: number; nh: number }): typeof o { trunk(s, a - 0.02, r); const b0 = r.b, h0 = r.h; trunk(s, a + 0.02, r); const tb = r.b - b0, th = r.h - h0, l = hypot(tb, th) || 1; trunk(s, a, r); o.s = s; o.b = r.b; o.h = r.h; o.nb = -th / l; o.nh = tb / l; if (o.nb * r.b + o.nh * r.h < 0) { o.nb *= -1; o.nh *= -1; } return o; }
/** Barnacles, each a cone with a hole in it, in crusts; and the knobs on its snout, each as large as a man's back. */
function* shells(l: List, many: number, r: { b: number; h: number }): Generator<undefined, void> {
  const some = dice(1311), o = { s: 0, b: 0, h: 0, nb: 0, nh: 0 }, p = point();
  const lump = (joint: number, much: number, cs: number, cb: number, ch: number, n: readonly [number, number, number], size: number, tall: number, part: number, sides: number, hollow: boolean, tone: number): void => {
    let ts = 1, tb = 0, th = 0; if (abs(n[0]) > 0.8) { ts = 0; tb = 1; } const d = ts * n[0] + tb * n[1] + th * n[2]; ts -= n[0] * d; tb -= n[1] * d; th -= n[2] * d; const q = hypot(ts, tb, th); ts /= q; tb /= q; th /= q; const us = n[1] * th - n[2] * tb, ub = n[2] * ts - n[0] * th, uh = n[0] * tb - n[1] * ts;
    const ring = (radius: number, up: number, tilt: number, open: number): number => { const first = l.many; for (let k = 0; k < sides; k++) { const a = k / sides * PI * 2, w = radius * (hollow ? (k % 2 ? 0.80 : 1.06) * (0.94 + 0.12 * some()) : 0.9 + 0.2 * some()), c = cos(a), e = sin(a), xs = ts * c + us * e, xb = tb * c + ub * e, xh = th * c + uh * e; p.s = cs + xs * w + n[0] * up; p.b = cb + xb * w + n[1] * up; p.h = ch + xh * w + n[2] * up; p.u = tone; p.v = up / tall; p.much = much; p.more = 0; p.open = open; const ns = n[0] * (1 - tilt) + xs * tilt, nb = n[1] * (1 - tilt) + xb * tilt, nh = n[2] * (1 - tilt) + xh * tilt, m = hypot(ns, nb, nh); l.add(p, ns / m, nb / m, nh / m, part, joint); } return first; };
    const join = (a: number, b: number): void => { for (let k = 0; k < sides; k++) { const k1 = (k + 1) % sides; l.two(a + k, a + k1, b + k, b + k, a + k1, b + k1); } }, cap = (a: number, up: number, open: number): void => { p.s = cs + n[0] * up; p.b = cb + n[1] * up; p.h = ch + n[2] * up; p.u = tone; p.v = up / tall; p.much = much; p.more = 0; p.open = open; const c = l.add(p, n[0], n[1], n[2], part, joint); for (let k = 0; k < sides; k++) l.tri(a + k, a + (k + 1) % sides, c); };
    if (hollow) { const a = ring(size, -0.08 * size, 0.9, 0.7), b = ring(size * 0.56, tall, 0.55, 1), c = ring(size * 0.40, tall * 0.88, -0.7, 0.35); join(a, b); join(b, c); cap(c, tall * 0.25, 0.05); } else { const a = ring(size, -0.10 * size, 0.85, 1), b = ring(size * 0.66, tall * 0.72, 0.45, 1); join(a, b); cap(b, tall, 1); }
  };
  // Three rows of knobs along its snout, and one along each lip.
  for (const row of [0, -1, 1, -2, 2]) for (let k = 0; k < (row === 0 ? 7 : 8); k++) {
    const s = 2.4 + 2.35 * k + 0.6 * some(), size = 0.42 + 0.22 * some(); if (abs(row) < 2) { upper(s, row * (0.50 + 0.04 * some()), r); const b = r.b, h = r.h; upper(s, row * 0.52 + 0.03, r); const tb = r.b - b, th = r.h - h, m = hypot(tb, th) || 1; lump(UPPER, goes(s), s, b, h, [0, -th / m, tb / m], size, size * 0.5, HIDE, 8, false, 0); } else { lower(s, sign(row) * 0.86, r); lump(LOWER, goes(s), s, r.b, r.h, [0, sign(row) * 0.96, 0.28], size * 0.9, size * 0.42, HIDE, 8, false, 0); } } yield;
  // Crusts of shells: where the sand rubs least.
  const spots: { s: number; a: number; wide: number; share: number }[] = [{ s: 29, a: 2.1, wide: 3.0, share: 1.4 }, { s: 29, a: -2.3, wide: 2.4, share: 1.2 }, { s: 46, a: 0.5, wide: 3.2, share: 1.2 }, { s: 40, a: -0.7, wide: 2.2, share: 0.8 }, { s: 58, a: -0.35, wide: 3.6, share: 1.3 }, { s: 66, a: 0.1, wide: 1.8, share: 0.9 }, { s: 72, a: 0.8, wide: 2.6, share: 0.8 }, { s: 84, a: -0.4, wide: 2.4, share: 0.7 }, { s: 96, a: 0.3, wide: 2.0, share: 0.6 }, { s: 34, a: 1.35, wide: 1.8, share: 0.6 }, { s: 50, a: 1.7, wide: 3.4, share: 0.8 }, { s: 62, a: -1.5, wide: 3.0, share: 0.7 }], sum = spots.reduce((n, e) => n + e.share, 0);
  for (const e of spots) for (let k = 0; k < many * 0.72 * e.share / sum; k++) { const d = some() ** 0.8 * e.wide, w = some() * PI * 2, s = e.s + cos(w) * d * 1.25, a = e.a + sin(w) * d / max(1.5, wideAt(s)); skin(s, a, r, o); const size = (0.12 + 0.30 * some() ** 2) * (1.15 - 0.5 * d / e.wide); lump(TRUNK, 0, o.s, o.b, o.h, [0, o.nb, o.nh], size, size * (0.62 + 0.40 * some()), SHELL, 8, true, some()); if (k % 24 === 23) yield; }
  // On its chin, and along the edges of its fins.
  for (let k = 0; k < many * 0.12; k++) { const s = -0.6 + 9 * some() ** 1.4, j = (some() * 2 - 1) * 0.55; lower(s, j, r); const m = hypot(r.b * 0.4, r.h) || 1, size = 0.14 + 0.24 * some() ** 2; lump(LOWER, goes(s), s, r.b, r.h, [-0.25, r.b * 0.4 / m * 0.96, r.h / m * 0.96], size, size * 0.7, SHELL, 8, true, some()); if (k % 24 === 23) yield; }
  for (let k = 0; k < many * 0.16; k++) { const t = 0.18 + 0.8 * some(), size = 0.12 + 0.22 * some() ** 2, wide = 7.4 * (1 - 0.62 * t ** 1.5), joint = k % 2 ? RIGHT : LEFT; lump(joint, t, FIN.long * t, 0.42 * wide - 3.6 * t * t + 0.02, (some() - 0.5) * 0.5, [0, 0.95, (some() - 0.5) * 0.6], size, size * 0.7, SHELL, 8, true, some()); if (k % 24 === 23) yield; }
}

/** Harpoons that somebody has left in its back a long time ago, and what is left of their ropes. */
export const HARPOONS = [{ s: 41, a: 0.42, lean: 0.5, turn: 0.3, long: 5.2 }, { s: 44.5, a: -0.28, lean: 0.75, turn: -0.8, long: 4.1 }, { s: 52, a: 0.16, lean: 0.35, turn: 1.9, long: 5.8 }, { s: 55, a: -0.62, lean: 0.6, turn: -0.2, long: 4.7 }, { s: 61.5, a: 0.55, lean: 0.8, turn: 0.7, long: 3.4 }, { s: 76, a: -0.25, lean: 0.55, turn: 0.1, long: 4.4 }, { s: 36, a: -0.8, lean: 0.7, turn: 2.6, long: 3.9 }, { s: 70, a: 0.9, lean: 0.5, turn: -1.2, long: 3.6 }] as const;
function* irons(l: List, r: { b: number; h: number }): Generator<undefined, void> {
  const some = dice(77), o = { s: 0, b: 0, h: 0, nb: 0, nh: 0 }, p = point();
  /** A rod through some points, so thick at each. */
  const rod = (at: readonly (readonly [number, number, number])[], thick: (k: number) => number, part: number, sides: number): void => {
    const first = l.many; for (let k = 0; k < at.length; k++) { const a = at[max(0, k - 1)], b = at[min(at.length - 1, k + 1)]; let ds = b[0] - a[0], db = b[1] - a[1], dh = b[2] - a[2]; const m = hypot(ds, db, dh) || 1; ds /= m; db /= m; dh /= m; let us = -dh * 0.01, ub = -dh, uh = db; if (hypot(ub, uh) < 0.1) { us = 0; ub = 1; uh = 0; } const n = hypot(us, ub, uh); us /= n; ub /= n; uh /= n; const vs = db * uh - dh * ub, vb = dh * us - ds * uh, vh = ds * ub - db * us; for (let j = 0; j <= sides; j++) { const w = j / sides * PI * 2, c = cos(w), e = sin(w), ns = us * c + vs * e, nb = ub * c + vb * e, nh = uh * c + vh * e, t = thick(k); p.s = at[k][0] + ns * t; p.b = at[k][1] + nb * t; p.h = at[k][2] + nh * t; p.u = k * (part === ROPE ? 0.3 : 0.5); p.v = j / sides; p.much = 0; p.more = 0; p.open = 0.85; l.add(p, ns, nb, nh, part, TRUNK); } if (k) for (let j = 0; j < sides; j++) { const q0 = first + (k - 1) * (sides + 1) + j, q1 = q0 + sides + 1; l.two(q0, q0 + 1, q1, q1, q0 + 1, q1 + 1); } }
  };
  for (const q of HARPOONS) {
    skin(q.s, q.a, r, o); const { s, b, h, nb, nh } = o, ls = sin(q.lean) * cos(q.turn), lq = sin(q.lean) * sin(q.turn), up = cos(q.lean), db = nb * up + nh * lq, dh = nh * up - nb * lq, on = (t: number): [number, number, number] => [s + ls * t, b + db * t, h + dh * t], iron = q.long * 0.46;
    // The iron, bent by what has come over it; the socket; the shaft, broken off.
    rod(Array.from({ length: 6 }, (_, k) => { const t = -0.5 + (iron + 0.5) * k / 5, e = on(t); return [e[0] + 0.12 * sin(t * 1.4 + q.s), e[1], e[2]] as const; }), (k) => 0.075 + 0.02 * (k % 2), IRON, 6); rod([on(iron - 0.1), on(iron + 0.12), on(iron + 0.55), on(iron + 0.7)], (k) => [0.10, 0.17, 0.16, 0.12][k], IRON, 7); rod(Array.from({ length: 5 }, (_, k) => on(iron + 0.5 + (q.long - iron - 0.5) * k / 4)), (k) => 0.125 - 0.012 * k - (k === 4 ? 0.06 : 0), WOOD, 6); yield;
    // The rope is wound round the socket, falls onto its skin and lies there, dragged backwards by years of swimming; where it is torn it hangs down.
    const line: [number, number, number][] = [], far = 7 + 8 * some(), side = q.a > 0 ? 1 : -1, sway = some() * 6; for (let k = 0; k <= 7; k++) { const e = on(iron + 0.35 - 0.08 * k), w = k * 1.5; line.push([e[0] + 0.21 * cos(w), e[1] + 0.21 * sin(w), e[2] + 0.02 * sin(w)]); } const from = line[line.length - 1];
    for (let k = 1; k <= 34; k++) { const t = k / 34, d = far * t, a = q.a + side * (0.05 + 0.55 * t ** 1.6) + 0.06 * sin(d * 1.1 + sway) + 0.05 * sin(d * 2.7 + 2 * sway); skin(s + 0.3 + d, a, r, o); const lift = 0.07 + max(0, 1 - t * 9) ** 2 * 0.2, e = smooth(0, 0.14, t); line.push([mix(from[0], o.s, e), mix(from[1], o.b + o.nb * lift, e), mix(from[2], o.h + o.nh * lift, e)]); }
    rod(line, (k) => k > line.length - 3 ? 0.03 : 0.062, ROPE, 5); yield;
  }
}

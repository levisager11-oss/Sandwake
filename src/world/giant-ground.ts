// Where one can walk in and round one half of the giant, on what, and how dark it is there: worked out once for every
// quarter of a metre, along the hull, so that its long walls are smooth to walk along.
import { BOW, CABIN, clamp, DECK, DEEP, DOOR, DOORS, frameAt, daylight, GANG, HATCH, holesOf, LONG, RACKS, ROOM as ACROSS, smooth, STERN, WALL, within, type Form, type Hole } from "./giant-form";

/** Metres between two points of a net, and how far it reaches past the hull to the sides. */
export const CELL = 0.25, ASIDE = 12;
/** As near as this one's middle comes to anything (m), and how wide the way has to be for that. */
const NEAREST = 0.42, ROOM = 0.60;
/** Heights over the floor at which nothing may be in the way. */
const BODY = [0.35, 0.6, 0.85, 1.1, 1.35, 1.6, 1.85, 2.14] as const;

/** One half of it, as it lies: a place in the hull's space and one in that of the wreck (x right, y height in the world, z back). */
export interface Half {
  stern: boolean;
  /** Where s = `s0`, x = y = 0 lies, and the three ways of the hull. */
  s0: number; o: readonly [number, number, number];
  a: readonly [number, number, number]; x: readonly [number, number, number]; y: readonly [number, number, number];
  /** Along the ground: which way s runs. */
  way: readonly [number, number];
  holes: readonly Hole[];
}
type Three = [number, number, number];
export function lies(h: Half, s: number, x: number, y: number): Three { const t = s - h.s0; return [h.o[0] + h.a[0] * t + h.x[0] * x + h.y[0] * y, h.o[1] + h.a[1] * t + h.x[1] * x + h.y[1] * y, h.o[2] + h.a[2] * t + h.x[2] * x + h.y[2] * y]; }
export function hull(h: Half, X: number, Y: number, Z: number): Three { const p = X - h.o[0], q = Y - h.o[1], r = Z - h.o[2]; return [h.s0 + p * h.a[0] + q * h.a[1] + r * h.a[2], p * h.x[0] + q * h.x[1] + r * h.x[2], p * h.y[0] + q * h.y[1] + r * h.y[2]]; }
/** Height of the deck over a place, wherever it would be there. */
export function deckAt(h: Half, X: number, Z: number): number { const p = lies(h, h.s0, 0, DECK); return p[1] - (h.y[0] * (X - p[0]) + h.y[2] * (Z - p[2])) / h.y[1]; }

/** A net of numbers over the ground, `u` along the hull and `v` to its right. */
export class Net {
  readonly at: Float32Array;
  constructor(readonly nu: number, readonly nv: number, readonly u0: number, readonly v0: number, readonly cell: number) { this.at = new Float32Array(nu * nv); }
  /** Between its points; NaN outside or where one of them has none. */
  read(u: number, v: number): number {
    const a = (u - this.u0) / this.cell, b = (v - this.v0) / this.cell;
    if (!(a >= 0 && b >= 0 && a < this.nu - 1 && b < this.nv - 1)) return NaN;
    const i = Math.floor(a), j = Math.floor(b), f = a - i, g = b - j, o = j * this.nu + i, { at, nu } = this;
    return (at[o] * (1 - f) + at[o + 1] * f) * (1 - g) + (at[o + nu] * (1 - f) + at[o + nu + 1] * f) * g;
  }
}

/** Metres from every point to the nearest one where `is` is not 0 (after Felzenszwalb and Huttenlocher). */
export function* distance(is: Uint8Array, nu: number, nv: number): Generator<void, Float32Array> {
  const d = new Float32Array(nu * nv), most = Math.max(nu, nv), v = new Int32Array(most), z = new Float32Array(most + 1), f = new Float32Array(most);
  for (let k = 0; k < d.length; k++) d[k] = is[k] ? 0 : 1e8;
  for (let run = 0; run < 2; run++) {
    const n = run ? nu : nv, step = run ? 1 : nu, next = run ? nu : 1, lines = run ? nv : nu;
    for (let line = 0; line < lines; line++) {
      const o = line * next;
      for (let q = 0; q < n; q++) f[q] = d[o + q * step];
      let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
      for (let q = 1; q < n; q++) {
        let s = 0;
        do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
        v[++k] = q; z[k] = s; z[k + 1] = 1e9;
      }
      k = 0;
      for (let q = 0; q < n; q++) { while (z[k + 1] < q) k++; d[o + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
      if (line % 90 === 89) yield;
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = Math.sqrt(d[k]) * CELL;
  return d;
}

export interface Ground {
  /** Metres to where one can stand, less than 0 there. */
  out: Net;
  /** Height in the world of the floor inside; NaN where there is only sand. */
  floor: Net;
  /** How much daylight there is at the height of one's eyes; and metres one has come in from the open, 0 outside. */
  day: Net; deep: Net;
}

/** Whether something of it is there that nobody walks through. */
export function solidAt(form: Form, h: Half, s: number, x: number, y: number): boolean {
  const { out, a } = within(s, x, y);
  // (Each half has its own: past the middle of the gap nothing belongs to it.)
  if (out > 1.015 || s < 0.3 || s > LONG - 0.3 || s > (BOW + STERN) / 2 !== h.stern) return false;
  const edge = form.torn(a, h.stern), past = h.stern ? edge - s : s - edge, wall = 1 - DEEP / 5.2, k = Math.round((s - frameAt(0)) / 2.6), at = Math.abs(s - frameAt(k)) < 0.24;
  if (out > wall) {
    if (at && form.frame(k, a)) return true;
    return past < 0 && !DOORS.some((d) => d.stern === h.stern && s > frameAt(d.k) + 0.1 && s < frameAt(d.k + d.many) - 0.1 && a > d.j * Math.PI / 8 && a < (d.j + d.rows) * Math.PI / 8);
  }
  if (h.stern) return y < DECK + 0.25 && s > STERN - 1;
  if (s < CABIN) return true;
  // The bulkhead and its hatch, and what the cabin's sides are hung with.
  if (Math.abs(s - WALL) < 0.22) return !(Math.abs(x - HATCH.x) < HATCH.half && y < DECK + HATCH.high);
  if (s < WALL) return Math.abs(x - ACROSS.x) > ACROSS.half;
  if (Math.abs(x) > RACKS && y < DECK + 1.6 && s < BOW - 4 && !(x > 0 && Math.abs(s - DOOR) < 4.2)) return true;
  if (s > GANG.breaks && s < GANG.ends + 0.5 && Math.abs(x) < GANG.half + 0.12 && y < DECK + GANG.y * (GANG.ends - s) / (GANG.ends - GANG.breaks) + 0.25) return true;
  return form.crates.some((c) => { const p = (s - c.s) * Math.cos(c.turn) + (x - c.x) * Math.sin(c.turn), q = (x - c.x) * Math.cos(c.turn) - (s - c.s) * Math.sin(c.turn); return y < DECK + c.y + 2 * c.h && (c.round ? Math.hypot(p, q) < c.a : Math.abs(p) < c.a && Math.abs(q) < c.b); });
}

/** Height in the world of what one walks on in there; NaN where there is only the sand of the desert. `sand`: height of that, mounds and all. */
function floorAt(form: Form, h: Half, X: number, Z: number, sand: number): number {
  if (h.stern) {
    const [s, x, y] = hull(h, X, sand + 0.4, Z), { out } = within(s, x, y);
    if (s < STERN - 3.5 || s > 112 || out > 1.25) return NaN;
    // The desert has come in, and has filled what was the narrow end.
    const door = clamp(1.4 - Math.abs(s - frameAt(DOORS[1].k) - 2.6) / 2.6, 0, 1), in_ = smooth(1.06, 0.99 - 0.16 * door, out) * smooth(STERN - 1.5, STERN + 5, s);
    return sand - 0.12 + in_ * (0.26 + 2.7 * smooth(88, 106, s) + 0.35 * smooth(1.6, -2.4, y) * smooth(STERN + 2, STERN + 9, s));
  }
  const top = deckAt(h, X, Z), [s, x, y] = hull(h, X, top, Z), side = within(Math.min(s, BOW), 0.01, DECK);
  if (s < CABIN - 1 || s > BOW + 7.5 || side.out > 1) return NaN;
  const edge = s > 30 ? 6.05 : 6.05 * smooth(-6, 26, s), end = BOW - 1.6, over = Math.max(0, Math.abs(x) - edge), past = Math.max(0, s - end), aside = Math.abs(s - DOOR), door = x > 0 && aside < 5, back = Math.max(0, end - 3 - s);
  // Out through the door it runs down gently, and round the torn end in a bank.
  if (y > DECK + 0.01 || over > (door ? 4.5 : Math.hypot(over, back) < 3.4 ? 3.4 : 0.8)) return NaN;
  const up = Math.max(0, form.drift(Math.min(s, end), clamp(x, -edge, edge))), falls = door ? 0.36 * over + 0.95 * smooth(0, 0.6, over) * Math.max(0, aside - 2.4) : (0.36 + 0.5 * smooth(end - 4, end - 1, s)) * Math.min(over, 0.8) + (over > 0.8 ? 0.86 * (over - 0.8 + back) : 0);
  return Math.max(top + up - falls - 0.30 * past - 0.045 * past * past, over + past > 0.4 ? -Infinity : sand + 0.08);
}

/** In small steps. `sand`: height in the world of the desert with all that is blown up on it, in the space of the wreck. */
export function* explore(form: Form, h: Half, sand: (X: number, Z: number) => number): Generator<void, Ground> {
  const u0 = h.stern ? STERN - 8 : -3, u1 = h.stern ? 125 : BOW + 8, nu = Math.round((u1 - u0) / CELL) + 1, nv = Math.round(2 * ASIDE / CELL) + 1, net = (): Net => new Net(nu, nv, u0, -ASIDE, CELL);
  const out = net(), floor = net(), day = net(), deep = net(), N = nu * nv, open = new Float32Array(N), stone = new Uint8Array(N), [dx, dz] = h.way;
  const X = (i: number, j: number): number => h.o[0] + (u0 + i * CELL - h.s0) * dx + (-ASIDE + j * CELL) * dz, Z = (i: number, j: number): number => h.o[2] + (u0 + i * CELL - h.s0) * dz - (-ASIDE + j * CELL) * dx;
  // (The dunes are smooth: a point to a metre will do.)
  const big = new Net(Math.ceil((nu - 1) / 4) + 2, Math.ceil((nv - 1) / 4) + 2, u0, -ASIDE, CELL * 4);
  for (let j = 0; j < big.nv; j++) { for (let i = 0; i < big.nu; i++) { big.at[j * big.nu + i] = sand(X(i * 4, j * 4), Z(i * 4, j * 4)); if (i % 40 === 39) yield; } yield; }
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const o = j * nu + i, x = X(i, j), z = Z(i, j), low = big.read(u0 + i * CELL, -ASIDE + j * CELL), is = floorAt(form, h, x, z, low), on = is === is ? Math.max(low, is) : low;
      open[o] = on; floor.at[o] = is === -Infinity ? NaN : is;
      // (Most of it is open sand, far from any of this.)
      { const [s, p, q] = hull(h, x, on + 1.2, z); if (within(s, p, q).out > 1.7) { if (i % 64 === 63) yield; continue; } }
      for (const b of BODY) { const [s, p, q] = hull(h, x, on + b, z); if (solidAt(form, h, s, p, q)) { stone[o] = 1; break; } }
      if (i % 64 === 63) yield;
    }
    yield;
  }
  // As near as one's shoulders allow; and nothing so narrow that one would be stuck in it.
  const from = yield* distance(stone, nu, nv), wide = new Uint8Array(N), can = new Uint8Array(N);
  for (let k = 0; k < N; k++) wide[k] = from[k] >= ROOM ? 1 : 0;
  const back = yield* distance(wide, nu, nv);
  for (let k = 0; k < N; k++) can[k] = from[k] >= NEAREST && back[k] <= ROOM - NEAREST + 0.02 ? 2 : 0;
  yield;
  // Only what one gets to from the open, on ground that does not give way.
  let edge: number[] = [], waves = 0;
  for (let k = 0; k < N; k++) { const i = k % nu, j = (k - i) / nu; if (can[k] && (i === 0 || j === 0 || i === nu - 1 || j === nv - 1)) { can[k] = 1; edge.push(k); } }
  while (edge.length) {
    const next: number[] = [];
    for (const k of edge) for (const step of [1, -1, nu, -nu]) { const q = k + step; if (can[q] === 2 && Math.abs(open[q] - open[k]) < 0.22) { can[q] = 1; next.push(q); } }
    edge = next; if (++waves % 24 === 0) yield;
  }
  for (let k = 0; k < N; k++) can[k] = can[k] === 1 ? 1 : 0;
  yield;
  const a = yield* distance(can, nu, nv), b = yield* distance(can.map((v) => v ? 0 : 1), nu, nv);
  for (let k = 0; k < N; k++) out.at[k] = a[k] > 0 ? a[k] - CELL / 2 : CELL / 2 - b[k];
  yield;
  // How far in one is, along the ways one can walk; and the light there.
  const inside = new Uint8Array(N); deep.at.fill(1e9);
  for (let j = 0; j < nv; j++) {
    for (let i = 0; i < nu; i++) {
      const o = j * nu + i, [s, x, y] = hull(h, X(i, j), open[o] + 1.6, Z(i, j)), { out: r, a: way } = within(s, x, y), past = h.stern ? form.torn(way, true) - s : s - form.torn(way, false);
      inside[o] = r < 0.97 && past < 0 ? 1 : 0; day.at[o] = 1;
      if (inside[o]) { if (from[o] > 0.2) day.at[o] = daylight(h.holes, s, x, y, null) * 4; }
      else if (can[o]) { deep.at[o] = 0; edge.push(o); }
      if (i % 40 === 39) yield;
    }
  }
  while (edge.length) {
    const next: number[] = [];
    for (const k of edge) for (let c = -1; c < 2; c++) for (let e = -1; e < 2; e++) { const q = k + c * nu + e, far = deep.at[k] + CELL * (c && e ? 1.4142 : 1); if (inside[q] && can[q] && far < deep.at[q] - 1e-4) { deep.at[q] = far; next.push(q); } }
    edge = next; if (++waves % 24 === 0) yield;
  }
  yield;
  // (Nobody stands in a wall; but what is read between two points must not come out of one.)
  for (let run = 0; run < 3; run++) { for (const f of [day.at, deep.at]) { const was = f.slice(), none = f === deep.at ? 1e8 : 0.999; for (let k = nu + 1; k < N - nu - 1; k++) if (inside[k] && was[k] > none) { let sum = 0, n = 0; for (const q of [k - 1, k + 1, k - nu, k + nu]) if (inside[q] && was[q] <= none) { sum += was[q]; n++; } if (n) f[k] = sum / n; } } yield; }
  for (let k = 0; k < N; k++) if (deep.at[k] > 1e8) deep.at[k] = 0;
  return { out, floor, day, deep };
}

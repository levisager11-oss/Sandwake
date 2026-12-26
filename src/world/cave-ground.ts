// Where one can walk in a cave, on what, and how dark it is there: worked out once for every quarter of a metre of it.
import type { Form } from "./cave-form";
import { smooth } from "./cave-form";
import { lighten, type Light } from "./cave-light";
import { noise } from "./noise";
import { late, rest } from "./steps";

/** Points to a side, how far apart they are, and where the first one lies (m). */
export const SIDE = 200, CELL = 0.25, HALF = SIDE * CELL / 2;
/** As near as this one's middle comes to stone (m), and how wide the way has to be for that. */
export const NEAREST = 0.42, ROOM = 0.54;
/** From knee to over the head nothing may be in the way (m over the floor). */
export const KNEE = 0.3, HEAD = 2.12;

export interface Ground {
  /** Metres to where one can stand, less than 0 there. */
  readonly out: Float32Array;
  /** Height of what one stands on, inside and out, over the cave's own zero. */
  readonly on: Float32Array;
  /** The same of the sand that lies inside; NaN where there is none. */
  readonly floor: Float32Array;
  /** Metres one has come in from the open, 0 outside. */
  readonly depth: Float32Array;
  /** How dark it is at the height of one's eyes. */
  readonly dark: Float32Array;
  readonly light: Light;
}
/** What lies between the points of one of the nets; NaN if one of them is. */
export function between(net: Float32Array, x: number, z: number): number {
  const u = Math.min(SIDE - 1.001, Math.max(0, (x + HALF) / CELL)), v = Math.min(SIDE - 1.001, Math.max(0, (z + HALF) / CELL)), i = Math.floor(u), j = Math.floor(v), f = u - i, g = v - j, o = j * SIDE + i;
  return (net[o] * (1 - f) + net[o + 1] * f) * (1 - g) + (net[o + SIDE] * (1 - f) + net[o + SIDE + 1] * f) * g;
}

/** For every point its distance (m) to the nearest of those where `is` is not 0 (after Felzenszwalb and Huttenlocher). */
export function* distance(is: Uint8Array): Generator<void, Float32Array> {
  const d = new Float32Array(SIDE * SIDE), v = new Int32Array(SIDE), z = new Float32Array(SIDE + 1), f = new Float32Array(SIDE);
  for (let k = 0; k < d.length; k++) d[k] = is[k] ? 0 : 1e8;
  for (let run = 0; run < 2; run++) {
    const step = run ? 1 : SIDE, next = run ? SIDE : 1;
    for (let line = 0; line < SIDE; line++) {
      const o = line * next;
      for (let q = 0; q < SIDE; q++) f[q] = d[o + q * step];
      let k = 0; v[0] = 0; z[0] = -1e9; z[1] = 1e9;
      for (let q = 1; q < SIDE; q++) {
        let s = 0;
        do { const p = v[k]; s = (f[q] + q * q - f[p] - p * p) / (2 * q - 2 * p); } while (s <= z[k] && --k >= 0);
        v[++k] = q; z[k] = s; z[k + 1] = 1e9;
      }
      k = 0;
      for (let q = 0; q < SIDE; q++) { while (z[k + 1] < q) k++; d[o + q * step] = (q - v[k]) ** 2 + f[v[k]]; }
      if ((line & 7) === 7 && late()) yield* rest();
    }
  }
  for (let k = 0; k < d.length; k++) d[k] = Math.sqrt(d[k]) * CELL;
  return d;
}
/** Metres to the edge of a set, less than 0 within it. */
export function* edge(is: Uint8Array): Generator<void, Float32Array> {
  const a = yield* distance(is), b = yield* distance(is.map((v) => v ? 0 : 1));
  for (let k = 0; k < a.length; k++) a[k] = a[k] > 0 ? a[k] - CELL / 2 : CELL / 2 - b[k];
  return a;
}
/** Goes from the points where `from` is 0 over all where `may` allows it, and leaves the length of the way. */
export function* spread(from: Float32Array, may: (k: number) => boolean): Generator<void> {
  let edge_: number[] = [];
  for (let k = 0; k < from.length; k++) if (from[k] === 0) edge_.push(k);
  while (edge_.length) {
    const next: number[] = [];
    for (const k of edge_) {
      for (let c = -1; c < 2; c++) for (let a = -1; a < 2; a++) {
        const i = k % SIDE + a, q = k + c * SIDE + a, long = from[k] + CELL * (a && c ? 1.4142 : 1);
        if (i < 0 || i >= SIDE || q < 0 || q >= from.length || from[q] <= long + 1e-4 || !may(q)) continue;
        from[q] = long; next.push(q);
      }
      if ((k & 15) === 0 && late()) yield* rest();
    }
    edge_ = next;
  }
}
/** The mean of the nine round each point. */
export function* soften(a: Float32Array): Generator<void> {
  const b = a.slice();
  for (let j = 1; j < SIDE - 1; j++) { if (late()) yield* rest(); for (let i = 1; i < SIDE - 1; i++) { const o = j * SIDE + i; a[o] = (b[o] * 4 + (b[o - 1] + b[o + 1] + b[o - SIDE] + b[o + SIDE]) * 2 + b[o - SIDE - 1] + b[o - SIDE + 1] + b[o + SIDE - 1] + b[o + SIDE + 1]) / 16; } }
}

/** In small steps. `sand`: height of the dunes and what is blown up on them, over the cave's own zero. `bulk`: what stands about (x, z, how wide). */
export function* explore(form: Form, sand: (x: number, z: number) => number, seed: number, bulk: readonly (readonly [number, number, number])[] = []): Generator<void, Ground> {
  const n = SIDE * SIDE, at = (i: number): number => i * CELL - HALF, dune = new Float32Array(n), floor = new Float32Array(n), depth = new Float32Array(n), dark = new Float32Array(n), on = new Float32Array(n);
  for (let j = 0; j < SIDE; j++) { for (let i = 0; i < SIDE; i++) { dune[j * SIDE + i] = sand(at(i), at(j)); if ((i & 15) === 15 && late()) yield* rest(); } }
  const light = yield* lighten(form, (x, z) => between(dune, x, z));

  // How far it is into the hollow, at first as if there were no floor yet: first the open, then the way in.
  const hollow = new Uint8Array(n), open = new Uint8Array(n);
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) { if ((i & 7) === 7 && late()) yield* rest(); const x = at(i), z = at(j), o = j * SIDE + i, far = Math.hypot(x, z) > form.r + 3; if (far || !light.covered(x, z)) open[o] = 1; hollow[o] = far ? 1 : form.rock(x, Math.max(dune[o], 0) + 1.1, z) > 0 ? 1 : 0; }
  }
  // (What sees the sky through a hole in the roof is not outside.)
  const reach = new Float32Array(n).fill(1e6); reach[0] = 0;
  yield* spread(reach, (k) => open[k] > 0);
  for (let k = 0; k < n; k++) depth[k] = reach[k] < 1e6 ? 0 : 1e6;
  yield* spread(depth, (k) => hollow[k] > 0);
  yield;
  // Under the walls it goes on as it is beside them.
  yield* spreadUnder(depth);
  yield;
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      if ((i & 15) === 15 && late()) yield* rest();
      const o = j * SIDE + i, x = at(i), z = at(j), d = depth[o];
      on[o] = dune[o];
      if (d <= 0 || d >= 1e5) { floor[o] = NaN; continue; }
      // At the mouth it is the sand of the desert itself; farther in it lies a hand over that, as the wind has left it.
      let up = 0.10 + 0.13 * noise(x / 3.4 + seed * 9, z / 3.4, 231) + 0.05 * noise(x / 1.1, z / 1.1 + seed * 5, 232);
      for (const h of form.holes) up += 0.30 * Math.exp(-(((x - h.x + h.dx * 0.5) ** 2 + (z - h.z + h.dz * 0.5) ** 2) / 3.2));
      const least = dune[o] + 0.26, gap = Math.max(0, 0.35 - Math.abs(up - least)), own = Math.max(up, least) + gap * gap / 1.4;
      floor[o] = dune[o] + (own - dune[o]) * smooth(0.6, 5.2, d); on[o] = Math.max(floor[o], dune[o]);
    }
  }

  const shut = new Uint8Array(n);
  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const o = j * SIDE + i, x = at(i), z = at(j);
      if (Math.hypot(x, z) > form.r + 3) continue;
      if (late()) yield* rest();
      if (bulk.some(([bx, bz, r]) => Math.hypot(bx - x, bz - z) < r)) { shut[o] = 1; continue; }
      // (Half a cell is as much as it can come nearer between two of them.)
      for (let b = KNEE; b < HEAD; ) { const d = form.rock(x, on[o] + b, z); if (d < CELL / 2) { shut[o] = 1; break; } b += Math.max(0.12, d * 0.6); }
    }
  }
  // One may stand wherever there is room enough all round and a way back out to the desert.
  const far = yield* distance(shut), wide = new Float32Array(n).fill(1e6), can = new Uint8Array(n);
  wide[0] = 0; yield* spread(wide, (k) => far[k] >= ROOM);
  for (let k = 0; k < n; k++) can[k] = wide[k] < 1e6 ? 1 : 0;
  yield;
  const out = yield* edge(can);
  for (let k = 0; k < n; k++) out[k] -= ROOM - NEAREST;
  yield* soften(out);

  for (let j = 0; j < SIDE; j++) {
    for (let i = 0; i < SIDE; i++) {
      const o = j * SIDE + i, x = at(i), z = at(j);
      if (floor[o] !== floor[o]) continue;
      if (late()) yield* rest();
      const seen = shut[o] ? -1 : light.seen(x, floor[o] + 1.6, z);
      dark[o] = seen < 0 ? -1 : smooth(0, 1, (Math.log(0.60) - Math.log(Math.max(1e-4, seen))) / (Math.log(0.60) - Math.log(0.008)));
    }
  }
  yield* fill(dark, floor);
  for (let k = 0; k < 6; k++) yield* soften(dark);
  return { out, on, floor, depth, dark, light };
}
/** What is not known yet (1e6) gets the mean of what is known beside it, for some three metres. */
export function* spreadUnder(a: Float32Array): Generator<void> {
  for (let run = 0; run < 13; run++) {
    const b = a.slice();
    for (let j = 1; j < SIDE - 1; j++) for (let i = 1; i < SIDE - 1; i++) {
      const o = j * SIDE + i;
      if ((i & 63) === 63 && late()) yield* rest();
      if (b[o] < 1e5) continue;
      let sum = 0, m = 0;
      for (const q of [o - 1, o + 1, o - SIDE, o + SIDE]) if (b[q] < 1e5) { sum += b[q]; m++; }
      if (m) a[o] = sum / m;
    }
    yield;
  }
}
/** The same for the dark (-1: not known), wherever there is a floor. */
export function* fill(a: Float32Array, floor: Float32Array): Generator<void> {
  for (let run = 0; run < 10; run++) {
    const b = a.slice();
    for (let j = 1; j < SIDE - 1; j++) for (let i = 1; i < SIDE - 1; i++) {
      const o = j * SIDE + i;
      if ((i & 63) === 63 && late()) yield* rest();
      if (b[o] >= 0) continue;
      let sum = 0, m = 0;
      for (const q of [o - 1, o + 1, o - SIDE, o + SIDE]) if (b[q] >= 0 && floor[q] === floor[q]) { sum += b[q]; m++; }
      if (m) a[o] = sum / m;
    }
    yield;
  }
  for (let k = 0; k < a.length; k++) if (a[k] < 0) a[k] = 0;
}

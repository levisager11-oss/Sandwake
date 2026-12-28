// The board and its 36 stones as things that weigh something, without any picture: where the hollows are and how deep, and how a stone falls into one, knocks against the others and comes to rest.
// A stone is either in a hand (then it goes where the hand goes) or it belongs to a place (then it falls, rolls and lies there, and cannot get out of it).
//
// Everything in the space of the board: metres, the middle of its underside is zero, x to the right of the guest, y up, z towards the guest.
import { rand2 } from "../world/noise";
import { isBowl, PLACES, STONES, type Who } from "./stones";

export const LONG = 0.72, WIDE = 0.30, TOP = 0.05;
/** From one hollow to the next, how far the rows lie from the middle, how wide and how deep a hollow is. */
export const PITCH = 0.09, ROW = 0.078, ROUND = 0.0385, DEEP = 0.0265;
/** The bowls are long: how far out they lie, half their width, and how far their middle line reaches to both sides. */
export const BOWL_X = 0.3085, BOWL_R = 0.0335, BOWL_L = 0.070, BOWL_DEEP = 0.029;
export const midX = (h: number): number => h === 6 ? BOWL_X : h === 13 ? -BOWL_X : h < 6 ? (h - 2.5) * PITCH : (9.5 - h) * PITCH;
export const midZ = (h: number): number => isBowl(h) ? 0 : h < 6 ? ROW : -ROW;

// They were cut by hand: none is quite round, and none as deep as the next.
const WOBBLE = Array.from({ length: PLACES }, (_, h) => { const r = (k: number): number => rand2(h, k, 811) * 2 - 1; return [0.022 * r(1), 0.022 * r(2), 0.014 * r(3), 0.014 * r(4), 1 + 0.018 * r(5), 1 + 0.06 * r(6)]; });
/** How far out a place lies in a hollow: 0 in its middle, 1 where it meets the top, squared. */
export function outward(h: number, x: number, z: number): number {
  let dx = x - midX(h), dz = z - midZ(h), r = ROUND; if (isBowl(h)) { r = BOWL_R; dz = dz > BOWL_L ? dz - BOWL_L : dz < -BOWL_L ? dz + BOWL_L : 0; }
  const s = dx * dx + dz * dz; if (s < 1e-12) return 0; const w = WOBBLE[h], c2 = (dx * dx - dz * dz) / s, s2 = 2 * dx * dz / s, l = Math.sqrt(s), c = dx / l, n = dz / l;
  r *= w[4] * (1 + w[0] * c2 + w[1] * s2 + w[2] * (c2 * c - s2 * n) + w[3] * (s2 * c + c2 * n)); return s / (r * r);
}
/** How high the wood is in hollow h, or on the rim round it. The rim is round from all the hands. */
export function wood(h: number, x: number, z: number): number {
  const s = Math.min(outward(h, x, z), 3), a = (isBowl(h) ? BOWL_DEEP : DEEP) * WOBBLE[h][5] * (1 - s * (0.74 + 0.26 * s)); return TOP - 0.5 * (a + Math.sqrt(a * a + 1.0e-5));
}

/** One stone: half its length, height and width (m), which of the three colours, and a number of its own from 0 to 1. */
export interface Pebble { a: number; c: number; b: number; kind: 0 | 1 | 2; own: number }
export const PEBBLES: readonly Pebble[] = Array.from({ length: STONES }, (_, i) => { const r = (k: number): number => rand2(i, k, 977), big = 0.92 + 0.15 * r(1); return { a: 0.0124 * big * (0.95 + 0.15 * r(2)), b: 0.0104 * big * (0.95 + 0.10 * r(3)), c: 0.0071 * big * (0.92 + 0.20 * r(4)), kind: ((i * 7 + (i / 5 | 0)) % 3) as 0 | 1 | 2, own: r(5) }; });

/** In a hand: what stones have for a place there. */
export const HELD = PLACES;
export interface Hit { place: number; /** How fast it was (m/s). */ hard: number; /** Against wood, or against another stone. */ wood: boolean }
export interface Hand { x: number; y: number; z: number; readonly holds: number[] }
export interface Pebbles {
  /** Seven numbers for each: where it is, and how it is turned (x, y, z, w). */
  readonly pose: Float64Array;
  /** Where each belongs: 0 to 13, or 14 (`HELD`). */
  readonly place: Int8Array;
  readonly many: (h: number) => number;
  readonly hands: readonly [Hand, Hand];
  /** All stones of a place go into a hand, or only so many, those on top. */
  take(who: Who, h: number, many?: number): void;
  /** The lowest one of a hand falls. */
  drop(who: Who, h: number): void;
  /** From now on all of it is seen from the other side of the board: what lay in one's own row lies across, and nothing has moved. (Only while no hand holds anything.) */
  turn(): void;
  /** Goes on; `hits` are those of this step. */
  step(dt: number): void;
  readonly hits: Hit[];
  /** Nothing moves any more. */
  readonly still: boolean;
  /** How long that takes (ms), at most, since it was last asked. */
  readonly work: number;
}

const STEP = 1 / 300, G = 9.8, BALLS = 7, RUBS = 0.42, SPRINGS = 0.24, FASTEST = 1.5;
/** So long a stone takes from where it lies into a hand (s). */
export const LIFTS = 0.30;

export function createPebbles(lies: readonly number[], seed = 1): Pebbles { const laying = layPebbles(lies, seed); for (;;) { const s = laying.next(); if (s.done) return s.value; } }
/** Stones that lie as `lies` says (how many in each place), at rest. In small steps: until they do lie still is a matter of 20 to 40 ms. */
export function* layPebbles(lies: readonly number[], seed = 1): Generator<undefined, Pebbles> {
  const n = STONES, at = new Float64Array(n * 3), was = new Float64Array(n * 3), q = new Float64Array(n * 4), q0 = new Float64Array(n * 4), v = new Float64Array(n * 3), w = new Float64Array(n * 3), pose = new Float64Array(n * 7), place = new Int8Array(n), inv = new Float64Array(n * 3), balls = new Float64Array(n * BALLS * 4), now = new Float64Array(n * BALLS * 3);
  /** How long a place has been moving, and been quiet (s); at 0.15 it sleeps. */
  const awake = new Float64Array(PLACES).fill(9), quiet = new Float64Array(PLACES).fill(9), hits: Hit[] = [], lists: number[][] = Array.from({ length: PLACES }, () => []);
  const slot = new Float64Array(n * 3), from = new Float64Array(n * 7), since = new Float64Array(n).fill(9), falls = new Uint8Array(n), hands: [Hand, Hand] = [{ x: 0, y: 0.15, z: 0.3, holds: [] }, { x: 0, y: 0.15, z: -0.3, holds: [] }];
  let rest = 0, count = 0, work = 0; const chance = (k: number): number => rand2(count++, k, seed);
  PEBBLES.forEach((p, i) => {
    inv[i * 3] = 5 / (p.b * p.b + p.c * p.c); inv[i * 3 + 1] = 5 / (p.a * p.a + p.b * p.b); inv[i * 3 + 2] = 5 / (p.a * p.a + p.c * p.c);
    // (To whatever it touches it is seven balls: one in the middle, six round it. That is as flat and as round as it looks, to within half a millimetre.)
    const r = p.c * 0.80 + 0.0003; balls[i * 28 + 3] = p.c + 0.0004; for (let k = 1; k < BALLS; k++) { const a = (k - 1) / 6 * Math.PI * 2, o = i * 28 + k * 4; balls[o] = Math.cos(a) * (p.a + 0.0003 - r); balls[o + 2] = Math.sin(a) * (p.b + 0.0003 - r); balls[o + 3] = r; }
  });
  // A few places to work in, so that nothing is thrown away sixty times a second.
  let gx = 0, gy = 1, gz = 0; const slopeOf = (h: number, x: number, z: number, y: number): void => { const e = 0.0007; gx = -(wood(h, x + e, z) - y) / e; gz = -(wood(h, x, z + e) - y) / e; const l = 1 / Math.sqrt(gx * gx + gz * gz + 1); gx *= l; gz *= l; gy = l; };
  const turned = (i: number, x: number, y: number, z: number, out: Float64Array, o: number, by = q): void => { const k = i * 4, a = by[k], b = by[k + 1], c = by[k + 2], d = by[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); out[o] = x + d * tx + b * tz - c * ty; out[o + 1] = y + d * ty + c * tx - a * tz; out[o + 2] = z + d * tz + a * ty - b * tx; };
  const back = new Float64Array(3), arm = new Float64Array(3), wide = (i: number, x: number, y: number, z: number): void => { const k = i * 4; const a = -q[k], b = -q[k + 1], c = -q[k + 2], d = q[k + 3], tx = 2 * (b * z - c * y), ty = 2 * (c * x - a * z), tz = 2 * (a * y - b * x); back[0] = x + d * tx + b * tz - c * ty; back[1] = y + d * ty + c * tx - a * tz; back[2] = z + d * tz + a * ty - b * tx; };
  /** How easily a stone gives way at r to a push along n; and that push. */
  const ease = (i: number, rx: number, ry: number, rz: number, nx: number, ny: number, nz: number): number => { wide(i, ry * nz - rz * ny, rz * nx - rx * nz, rx * ny - ry * nx); return 1 + back[0] * back[0] * inv[i * 3] + back[1] * back[1] * inv[i * 3 + 1] + back[2] * back[2] * inv[i * 3 + 2]; };
  const push = (i: number, rx: number, ry: number, rz: number, px: number, py: number, pz: number): void => {
    at[i * 3] += px; at[i * 3 + 1] += py; at[i * 3 + 2] += pz; wide(i, ry * pz - rz * py, rz * px - rx * pz, rx * py - ry * px); turned(i, back[0] * inv[i * 3], back[1] * inv[i * 3 + 1], back[2] * inv[i * 3 + 2], arm, 0); spin(i, arm[0], arm[1], arm[2]);
  };
  const spin = (i: number, x: number, y: number, z: number): void => { const k = i * 4, a = q[k], b = q[k + 1], c = q[k + 2], d = q[k + 3], qx = a + 0.5 * (x * d + y * c - z * b), qy = b + 0.5 * (y * d + z * a - x * c), qz = c + 0.5 * (z * d + x * b - y * a), qw = d - 0.5 * (x * a + y * b + z * c), l = 1 / Math.sqrt(qx * qx + qy * qy + qz * qz + qw * qw); q[k] = qx * l; q[k + 1] = qy * l; q[k + 2] = qz * l; q[k + 3] = qw * l; };
  const spread = (i: number): void => { for (let k = 0; k < BALLS; k++) { const b = i * 28 + k * 4, o = i * 21 + k * 3; turned(i, balls[b], balls[b + 1], balls[b + 2], now, o); now[o] += at[i * 3]; now[o + 1] += at[i * 3 + 1]; now[o + 2] += at[i * 3 + 2]; } };
  /** What a push along n has to hold back sideways: as far as it rubs, the place that is touched stays where it was. */
  const old = new Float64Array(3), rub = (i: number, j: number, rx: number, ry: number, rz: number, sx: number, sy: number, sz: number, nx: number, ny: number, nz: number, l: number): void => {
    const gone = (i: number, rx: number, ry: number, rz: number, o: Float64Array): void => { wide(i, rx, ry, rz); turned(i, back[0], back[1], back[2], o, 0, q0); o[0] = at[i * 3] + rx - was[i * 3] - o[0]; o[1] = at[i * 3 + 1] + ry - was[i * 3 + 1] - o[1]; o[2] = at[i * 3 + 2] + rz - was[i * 3 + 2] - o[2]; };
    gone(i, rx, ry, rz, old); let dx = old[0], dy = old[1], dz = old[2]; if (j >= 0) { gone(j, sx, sy, sz, old); dx -= old[0]; dy -= old[1]; dz -= old[2]; } const a = dx * nx + dy * ny + dz * nz; dx -= a * nx; dy -= a * ny; dz -= a * nz; const s = Math.sqrt(dx * dx + dy * dy + dz * dz); if (s < 1e-9) return;
    dx /= s; dy /= s; dz /= s; const k = Math.min(s / (ease(i, rx, ry, rz, dx, dy, dz) + (j >= 0 ? ease(j, sx, sy, sz, dx, dy, dz) : 0)), RUBS * l); push(i, rx, ry, rz, -dx * k, -dy * k, -dz * k); if (j >= 0) push(j, sx, sy, sz, dx * k, dy * k, dz * k);
  };
  /** How hard each has struck something in this step, and which way it is thrown back. */
  const struck = new Float64Array(n * 4);
  const strikes = (i: number, j: number, h: number, nx: number, ny: number, nz: number): void => {
    const a = i * 3, b = j * 3, u = (v[a] - (j >= 0 ? v[b] : 0)) * nx + (v[a + 1] - (j >= 0 ? v[b + 1] : 0)) * ny + (v[a + 2] - (j >= 0 ? v[b + 2] : 0)) * nz; if (u > -0.12) return;
    const back = -u * SPRINGS * (j >= 0 ? 0.5 : 1); if (back > struck[i * 4 + 3]) { struck[i * 4] = nx; struck[i * 4 + 1] = ny; struck[i * 4 + 2] = nz; struck[i * 4 + 3] = back; } if (j >= 0 && back > struck[j * 4 + 3]) { struck[j * 4] = -nx; struck[j * 4 + 1] = -ny; struck[j * 4 + 2] = -nz; struck[j * 4 + 3] = back; }
    // (The first touch of a stone that has just been dropped is told of, and any other hard one; but nobody hears one stone ten times.)
    if (falls[i] || j >= 0 && falls[j] || u < -0.4 && since[i] > 0.12 && (j < 0 || since[j] > 0.12)) { falls[i] = 0; since[i] = 0; if (j >= 0) falls[j] = since[j] = 0; hits.push({ place: h, hard: -u, wood: j < 0 }); }
  };

  function tick(h: number, dt: number): void {
    const all = lists[h], damp = awake[h] > 0.8 ? 1 + (awake[h] - 0.8) * 30 : 1; let most = 0;
    for (const i of all) {
      const o = i * 3, k = i * 4; v[o + 1] -= G * dt; was[o] = at[o]; was[o + 1] = at[o + 1]; was[o + 2] = at[o + 2]; q0[k] = q[k]; q0[k + 1] = q[k + 1]; q0[k + 2] = q[k + 2]; q0[k + 3] = q[k + 3];
      at[o] += v[o] * dt; at[o + 1] += v[o + 1] * dt; at[o + 2] += v[o + 2] * dt; spin(i, w[o] * dt, w[o + 1] * dt, w[o + 2] * dt); struck[k + 3] = 0; spread(i);
    }
    const least = 0.5 * dt; // (Whatever has got into each other comes apart slowly, not with a bang.)
    for (let x = 0; x < all.length; x++) for (let y = 0; y < x; y++) {
      const i = all[x], j = all[y], P = PEBBLES[i], Q = PEBBLES[j], dx = at[i * 3] - at[j * 3], dy = at[i * 3 + 1] - at[j * 3 + 1], dz = at[i * 3 + 2] - at[j * 3 + 2], s = P.a + Q.a; if (dx * dx + dy * dy + dz * dz > s * s) continue;
      // (Of all their balls only the pair that is deepest in each other counts: with small steps that is enough.)
      let deep = 0, bi = -1, bj = -1; for (let a = 0; a < BALLS; a++) { const o = i * 21 + a * 3, fx = now[o] - at[j * 3], fy = now[o + 1] - at[j * 3 + 1], fz = now[o + 2] - at[j * 3 + 2], near = balls[i * 28 + a * 4 + 3] + Q.a; if (fx * fx + fy * fy + fz * fz < near * near) for (let b = 0; b < BALLS; b++) { const p = j * 21 + b * 3, ex = now[o] - now[p], ey = now[o + 1] - now[p + 1], ez = now[o + 2] - now[p + 2], r = balls[i * 28 + a * 4 + 3] + balls[j * 28 + b * 4 + 3], d2 = ex * ex + ey * ey + ez * ez; if (d2 < r * r) { const d = r - Math.sqrt(d2); if (d > deep) { deep = d; bi = a; bj = b; } } } }
      if (bi < 0) continue; const o = i * 21 + bi * 3, p = j * 21 + bj * 3; let nx = now[o] - now[p], ny = now[o + 1] - now[p + 1], nz = now[o + 2] - now[p + 2]; const l = Math.sqrt(nx * nx + ny * ny + nz * nz); if (l < 1e-6) { nx = 0; ny = 1; nz = 0; } else { nx /= l; ny /= l; nz /= l; }
      strikes(i, j, h, nx, ny, nz); const ri = balls[i * 28 + bi * 4 + 3], rj = balls[j * 28 + bj * 4 + 3], rx = now[o] - nx * ri - at[i * 3], ry = now[o + 1] - ny * ri - at[i * 3 + 1], rz = now[o + 2] - nz * ri - at[i * 3 + 2], sx = now[p] + nx * rj - at[j * 3], sy = now[p + 1] + ny * rj - at[j * 3 + 1], sz = now[p + 2] + nz * rj - at[j * 3 + 2];
      const f = Math.min(deep, least + 0.15 * deep) / (ease(i, rx, ry, rz, nx, ny, nz) + ease(j, sx, sy, sz, nx, ny, nz)); push(i, rx, ry, rz, nx * f, ny * f, nz * f); push(j, sx, sy, sz, -nx * f, -ny * f, -nz * f); rub(i, j, rx, ry, rz, sx, sy, sz, nx, ny, nz, f); spread(i); spread(j);
    }
    const mx = midX(h), mz = midZ(h), bowl = isBowl(h), R = bowl ? BOWL_R : ROUND;
    for (const i of all) {
      for (let a = 0; a < BALLS; a++) {
        const o = i * 21 + a * 3, r = balls[i * 28 + a * 4 + 3]; if (now[o + 1] - r > TOP) continue; const y = wood(h, now[o], now[o + 2]); if (now[o + 1] - y > r * 2.6) continue; slopeOf(h, now[o], now[o + 2], y); const d = r - (now[o + 1] - y) * gy; if (d <= 0) continue;
        const nx = gx, ny = gy, nz = gz; strikes(i, -1, h, nx, ny, nz); const rx = now[o] - nx * r - at[i * 3], ry = now[o + 1] - ny * r - at[i * 3 + 1], rz = now[o + 2] - nz * r - at[i * 3 + 2], f = Math.min(d, least + 0.3 * d) / ease(i, rx, ry, rz, nx, ny, nz); push(i, rx, ry, rz, nx * f, ny * f, nz * f); rub(i, -1, rx, ry, rz, 0, 0, 0, nx, ny, nz, f); spread(i);
      }
      // Nobody lets a stone jump out: whoever sows holds a hand before it.
      let dx = at[i * 3] - mx, dz = at[i * 3 + 2] - mz; if (bowl) dz = dz > BOWL_L ? dz - BOWL_L : dz < -BOWL_L ? dz + BOWL_L : 0; const far = Math.sqrt(dx * dx + dz * dz), out = far - (R - 0.0085); if (out > 0) { const m = Math.min(out, 0.0006) / far; at[i * 3] -= dx * m; at[i * 3 + 2] -= dz * m; }
    }
    for (const i of all) {
      // (Whatever got stuck in the wood or in others comes out, but nobody sees it fly.)
      { const o = i * 3, x = at[o] - was[o], y = at[o + 1] - was[o + 1], z = at[o + 2] - was[o + 2], l = Math.sqrt(x * x + y * y + z * z), m = FASTEST * dt; if (l > m) { const f = m / l; at[o] = was[o] + x * f; at[o + 1] = was[o + 1] + y * f; at[o + 2] = was[o + 2] + z * f; } }
      const o = i * 3, k = i * 4, a = -q0[k], b = -q0[k + 1], c = -q0[k + 2], d = q0[k + 3], x = q[k], y = q[k + 1], z = q[k + 2], e = q[k + 3], s = (e * d - x * a - y * b - z * c < 0 ? -2 : 2) / dt; v[o] = (at[o] - was[o]) / dt; v[o + 1] = (at[o + 1] - was[o + 1]) / dt; v[o + 2] = (at[o + 2] - was[o + 2]) / dt;
      w[o] = (e * a + x * d + y * c - z * b) * s; w[o + 1] = (e * b - x * c + y * d + z * a) * s; w[o + 2] = (e * c + x * b - y * a + z * d) * s;
      if (struck[k + 3] > 0) { const u = v[o] * struck[k] + v[o + 1] * struck[k + 1] + v[o + 2] * struck[k + 2], m = Math.max(0, struck[k + 3] - Math.max(u, 0)); v[o] += struck[k] * m; v[o + 1] += struck[k + 1] * m; v[o + 2] += struck[k + 2] * m; }
      const low = at[o + 1] < TOP + 0.02, fast = Math.sqrt(v[o] ** 2 + v[o + 1] ** 2 + v[o + 2] ** 2), whirl = Math.sqrt(w[o] ** 2 + w[o + 1] ** 2 + w[o + 2] ** 2), m = Math.exp(-dt * damp * (low ? fast < 0.05 ? 9 : 1.5 : 0)), t = Math.exp(-dt * damp * (low ? whirl < 5 ? 14 : 5 : 0)); v[o] *= m; v[o + 1] *= m; v[o + 2] *= m; w[o] *= t; w[o + 1] *= t; w[o + 2] *= t; most = Math.max(most, fast, whirl * 0.012);
    }
    awake[h] += dt; quiet[h] = most < 0.016 ? quiet[h] + dt : 0; if (awake[h] > 1.7) quiet[h] = 9; if (quiet[h] > 0.15) for (const i of all) for (let c = 0; c < 3; c++) v[i * 3 + c] = w[i * 3 + c] = 0;
  }
  const asleep = (h: number): boolean => quiet[h] > 0.15 || !lists[h].length, wakes = (h: number): void => { awake[h] = 0; quiet[h] = 0; };
  /** Those in a hand lie as they lay before, a little closer, and none in another. */
  function gather(who: Who): void {
    const all = hands[who].holds, m = all.length; let cx = 0, cy = 0, cz = 0; for (const i of all) { cx += slot[i * 3] / m; cy += slot[i * 3 + 1] / m; cz += slot[i * 3 + 2] / m; }
    for (const i of all) { slot[i * 3] = (slot[i * 3] - cx) * 0.8; slot[i * 3 + 1] = (slot[i * 3 + 1] - cy) * 0.9; slot[i * 3 + 2] = (slot[i * 3 + 2] - cz) * 0.8; }
    for (let t = 0; t < 24; t++) for (let x = 0; x < m; x++) { const i = all[x] * 3; for (let c = 0; c < 3; c++) slot[i + c] *= 0.985; for (let y = 0; y < x; y++) { const j = all[y] * 3; let dx = slot[i] - slot[j], dy = (slot[i + 1] - slot[j + 1]) * 1.4, dz = slot[i + 2] - slot[j + 2]; const l = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-4, s = 0.0205 - l; if (s <= 0) continue; const k = 0.5 * s / l; dx *= k; dy *= k * 0.7; dz *= k; slot[i] += dx; slot[i + 1] += dy; slot[i + 2] += dz; slot[j] -= dx; slot[j + 1] -= dy; slot[j + 2] -= dz; } }
  }
  /** Where a stone in a hand is by now: on the way there it comes loose slowly, and arrives with the hand. */
  function carried(who: Who, dt: number): void {
    const { x, y, z, holds } = hands[who];
    for (const i of holds) {
      const o = i * 3, k = i * 4, f = i * 7; since[i] += dt; const late = 0.18 * PEBBLES[i].own * LIFTS, s = Math.min(1, Math.max(0, (since[i] - late) / (LIFTS - late))), e = s * s * (3 - 2 * s), p = [x + slot[o], y + slot[o + 1], z + slot[o + 2]];
      for (let c = 0; c < 3; c++) { const to = from[f + c] + (p[c] - from[f + c]) * e; if (dt > 0) v[o + c] = (to - at[o + c]) / dt; at[o + c] = to; }
      // (It turns a little as it is taken up, and hangs still then.)
      if (s < 1) { const a = 0.5 * (e * 1.1) * (PEBBLES[i].own - 0.5); for (let c = 0; c < 4; c++) q[k + c] = from[f + 3 + c]; spin(i, a * 1.7, a, a * -1.3); }
    }
  }
  function settle(i: number): void { const f = i * 7, o = i * 3, k = i * 4; pose[f] = at[o]; pose[f + 1] = at[o + 1]; pose[f + 2] = at[o + 2]; pose[f + 3] = q[k]; pose[f + 4] = q[k + 1]; pose[f + 5] = q[k + 2]; pose[f + 6] = q[k + 3]; }

  const me: Pebbles = {
    pose, place, hands, hits, many: (h) => lists[h].length,
    get still() { return !hands[0].holds.length && !hands[1].holds.length && lists.every((_, h) => asleep(h)); },
    get work() { const w = work; work = 0; return w; },
    take(who, h, many = 99) {
      const lie = lists[h], all = many >= lie.length ? lie.slice() : lie.slice().sort((i, j) => at[j * 3 + 1] - at[i * 3 + 1]).slice(0, many), { x, z, holds } = hands[who]; for (const i of all) { place[i] = HELD; since[i] = 0; for (let c = 0; c < 7; c++) from[i * 7 + c] = pose[i * 7 + c]; slot[i * 3] = at[i * 3] - x; slot[i * 3 + 1] = at[i * 3 + 1] - TOP + (holds.length ? -0.012 : 0); slot[i * 3 + 2] = at[i * 3 + 2] - z; }
      // (Those that are in the hand already move up a little: from where they are.)
      for (const i of holds) { since[i] = 0; for (let c = 0; c < 7; c++) from[i * 7 + c] = pose[i * 7 + c]; }
      holds.push(...all); lists[h] = lie.filter((i) => !all.includes(i)); if (lists[h].length) wakes(h); gather(who);
    },
    drop(who, h) {
      const all = hands[who].holds; if (!all.length) return; let low = 0; for (let k = 1; k < all.length; k++) if (slot[all[k] * 3 + 1] < slot[all[low] * 3 + 1]) low = k;
      const i = all.splice(low, 1)[0], o = i * 3; place[i] = h; lists[h].push(i); wakes(h); falls[i] = 1;
      // It falls towards the middle, but not into it: into a bowl where there is most room.
      let tx = midX(h) + (chance(1) - 0.5) * 0.018, tz = midZ(h) + (chance(2) - 0.5) * 0.018; if (isBowl(h)) { let best = 1e9; for (let k = 0; k < 9; k++) { const z = ((k + chance(3)) / 9 * 2 - 1) * BOWL_L; let full = Math.abs(z - at[o + 2]) * 3; for (const j of lists[h]) if (j !== i) full += Math.exp(-(((at[j * 3 + 2] - z) / 0.016) ** 2)); if (full < best) { best = full; tz = z; } } }
      const y = Math.max(0.01, at[o + 1] - TOP + 0.012), time = Math.sqrt(2 * y / G); v[o] = Math.max(-0.45, Math.min(0.45, (tx - at[o]) / time)); v[o + 2] = Math.max(-0.45, Math.min(0.45, (tz - at[o + 2]) / time)); v[o + 1] = 0; w[o] = (chance(4) - 0.5) * 9; w[o + 1] = (chance(5) - 0.5) * 6; w[o + 2] = (chance(6) - 0.5) * 9;
    },
    turn() {
      if (hands[0].holds.length || hands[1].holds.length) return; const rows = lists.map((l) => l.slice()), a = awake.slice(), c = quiet.slice();
      for (let h = 0; h < PLACES; h++) { const to = (h + PLACES / 2) % PLACES; lists[to] = rows[h]; awake[to] = a[h]; quiet[to] = c[h]; for (const i of rows[h]) place[i] = to; }
      for (let i = 0; i < n; i++) { const o = i * 3, k = i * 4, [x, y, z, r] = q.subarray(k, k + 4); q[k] = z; q[k + 1] = r; q[k + 2] = -x; q[k + 3] = -y; for (const l of [at, v, w]) { l[o] = -l[o]; l[o + 2] = -l[o + 2]; } settle(i); }
    },
    step(dt) {
      const t0 = typeof performance === "undefined" ? 0 : performance.now(); hits.length = 0; for (let i = 0; i < n; i++) if (place[i] !== HELD) since[i] += dt; carried(0, dt); carried(1, dt); rest += dt; let k = 0; for (; rest >= STEP && k < 40; rest -= STEP, k++) for (let h = 0; h < PLACES; h++) if (!asleep(h)) tick(h, STEP); if (k === 40) rest = 0;
      for (let i = 0; i < n; i++) settle(i); work = Math.max(work, (typeof performance === "undefined" ? 0 : performance.now()) - t0);
    },
  };
  // They are laid down one after the other, each a little above the last, and left alone until they lie still.
  let i = 0; for (let h = 0; h < PLACES; h++) for (let k = 0; k < lies[h]; k++, i++) {
    place[i] = h; lists[h].push(i); const a = k * 2.4 + chance(1) * 6.28, r = isBowl(h) ? 0.012 : lies[h] > 1 ? 0.0125 : 0.004; at[i * 3] = midX(h) + Math.cos(a) * r; at[i * 3 + 2] = midZ(h) + (isBowl(h) ? ((k * 0.618) % 1 * 2 - 1) * BOWL_L : Math.sin(a) * r); at[i * 3 + 1] = TOP - 0.012 + 0.0045 * k; const t = chance(2) * Math.PI; q[i * 4 + 1] = Math.sin(t); q[i * 4 + 3] = Math.cos(t);
  }
  for (let h = 0; h < PLACES; h++) if (lists[h].length) { wakes(h); for (let k = 0; k < 520 && !asleep(h); k++) { tick(h, STEP); if ((k & 63) === 63) yield; } quiet[h] = 9; yield; } falls.fill(0); hits.length = 0; for (let i = 0; i < n; i++) settle(i);
  return me;
}

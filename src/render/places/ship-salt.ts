// The salt: terraces round the hull, the floor of it in the hold, teeth that hang from the beams, what lies along the rail
// like snow, and the crystals behind the wall before the bow, where nobody has disturbed them.
import { along, BULK, CLIMB, deckAt, FRONT, half, HATCH, HOLD, inBreach, poopAt, POOP, smooth, sternAt, SUNK } from "../../world/ship-form";
import { APART, MOST, STEP } from "../../world/ship-crust";
import { hull, lies } from "../../world/giant-ground";
import { noise, rand2 } from "../../world/noise";
import { cross, unit } from "./slip";
import type { ShipSlip, Spot } from "./ship-slip";
import { SALTY, SAND, WHOLE, WITHIN } from "./mould";

const { abs, cos, max, min, PI, sin } = Math;
const OUT = SALTY, IN = SALTY + WITHIN;

/** A point of salt given in the space of the place, `high` over the salt round about. */
function lay(y: ShipSlip, X: number, high: number, Z: number, n: Spot, shade: number, left = WHOLE, clear = 0): number {
  return y.m.put({ x: X, y: high, z: Z, nx: n[0], ny: n[1], nz: n[2], u: 0, v: 0, left, sway: 0, shade, worn: clear }, SAND, [X, Z, left, 9]);
}

/** The terraces: each with its rim, its riser below that, and its shallow basin behind. */
export function* terraces(y: ShipSlip): Generator<void> {
  const { m, detail, ship: { crust: { many, at, high, rims }, form } } = y; m.sheet = OUT;
  if (!detail) {
    // From afar it is one slope.
    const N = 36, rows: number[][] = [];
    for (let k = 0; k <= N; k++) { const i = Math.round(k / N * many) % many, [x, z, nx, nz] = at.subarray(i * 4, i * 4 + 4), d = max(0.2, rims[i * MOST]); m.age = 0.35; rows.push([[d, -0.1], [d * 0.4, high[i] * 0.45], [-0.3, high[i]]].map(([o, h]) => lay(y, x + nx * o, h, z + nz * o, [nx, 1.1, nz], 1))); if (k) for (let q = 0; q < 2; q++) { m.face(rows[k - 1][q], rows[k - 1][q + 1], rows[k][q]); m.face(rows[k][q], rows[k - 1][q + 1], rows[k][q + 1]); } }
    return;
  }
  const step = detail === 2 ? 1 : 4, tall = detail === 2 ? 1 : 2, N = Math.floor(many / step), rim = (i: number, n: number): number => n < MOST ? rims[i * MOST + n] : -1;
  for (let n = 0; n < MOST; n += tall) {
    let last: number[] | null = null, first: number[] | null = null, some = false;
    for (let k = 0; k <= N; k++) {
      const i = k % N * step, here = rim(i, n) > 0, beside = rim((i + step) % many, n) > 0 || rim((i - step + many) % many, n) > 0;
      let row: number[] | null = null;
      if (here || beside) {
        if (k === N && first) row = first; else {
          some = true;
          const [x, z, nx, nz] = at.subarray(i * 4, i * 4 + 4), d = here ? rim(i, n) : -0.25, next = rim(i, n + tall), on = STEP * (n + tall), dice = noise(i * 0.09, n * 2.3 + form.seed * 9, 651), p = (o: number, h: number, a: number, b: number, shade: number): number => lay(y, x + nx * o, h, z + nz * o, [nx * a, b, nz * a], shade);
          m.age = 0.22 + 0.28 * dice + 0.12 * (n % 3);
          // (The way the rim itself runs tells how it is lit: its bows stand out.)
          const e = (rim((i + step) % many, n) - rim((i - step + many) % many, n)) / (2 * step * APART), turn = here && beside && abs(e) < 3 ? max(-0.9, min(0.9, e)) : 0, tx = -nz, tz = nx, lip = (o: number, h: number, a: number, b: number, shade: number): number => lay(y, x + nx * o, h, z + nz * o, [nx * a + tx * turn * a, b, nz * a + tz * turn * a], shade);
          row = [lip(d + 0.05, n ? STEP * n - 0.05 : -0.08, 1, 0.10, 0.62), lip(d + 0.01, on - 0.05, 1, 0.35, 0.95), lip(d - 0.07, on + 0.005, 0.2, 1, 1)];
          row.push(p(next > 0 ? next + 0.05 : -0.7, on - 0.045, 0, 1, next > 0 ? 0.70 : 0.8));
        }
      }
      if (row && last) for (let q = 0; q + 1 < row.length; q++) { m.face(last[q], last[q + 1], row[q]); m.face(row[q], last[q + 1], row[q + 1]); }
      if (!k) first = row;
      last = row;
      if (k % 40 === 39) yield;
    }
    if (!some) break;
  }
  yield;
  if (detail < 2) return;
  // Over the edge of the deck it runs out thinly, and along the rail on that side it lies like snow.
  const rows: number[][] = [], M = 13;
  for (let k = 0; k <= M; k++) { const s = CLIMB - 2.4 + 4.8 * k / M, w = half(s, deckAt(s)), row: number[] = []; for (let q = 0; q <= 6; q++) { const t = q / 6, x = -w - 0.35 + 3.0 * t, out = 1 - ((s - CLIMB) / 2.4) ** 2, thick = 0.13 * (1 - t) * min(1, out * 2) - 0.05 * (1 - out) - 0.02 + 0.03 * noise(s * 1.7, x * 1.7, 652); m.age = 0.25; row.push(y.put(SAND, x, deckAt(s, x) + max(-0.02, thick), s, [0.15, 1, 0.1 * noise(s * 2, x, 653)], x, s, thick * 9 + 0.10, 1)); m.on[(m.points - 1) * 4 + 3] = 9; } rows.push(row); }
  for (let k = 0; k < M; k++) for (let q = 0; q < 6; q++) { m.face(rows[k][q], rows[k][q + 1], rows[k + 1][q]); m.face(rows[k + 1][q], rows[k][q + 1], rows[k + 1][q + 1]); }
  yield;
  yield* drift(y, 6.5, CLIMB - 2.2, -1, deckAt, 0.34, 0.9, OUT); yield* drift(y, CLIMB + 2.2, FRONT - 0.1, -1, deckAt, 0.42, 1.0, OUT); yield* drift(y, POOP + 0.8, 62.3, -1, poopAt, 0.30, 0.8, OUT); yield* drift(y, 14, 38, 1, deckAt, 0.12, 0.45, OUT);
}
/** A drift against the side of a deck, from s to s, so high and so wide at most. */
function* drift(y: ShipSlip, s0: number, s1: number, side: number, at: (s: number, x?: number) => number, high: number, wide: number, sheet: number): Generator<void> {
  const { m } = y, N = Math.round((s1 - s0) / 0.95), rows: number[][] = []; m.sheet = sheet; m.age = 0.2;
  for (let k = 0; k <= N; k++) {
    const s = s0 + (s1 - s0) * k / N, w = half(s, at(s) + 0.1) - 0.05, e = sin(PI * k / N) ** 0.4, h = high * e * (0.62 + 0.55 * noise(s * 0.42, side * 3, 654)), b = wide * e * (0.75 + 0.45 * noise(s * 0.6, side * 5, 655));
    rows.push([0, 0.35, 0.7, 1].map((t) => { const x = side * (w - b * t), up = h * (1 - t) ** 1.6; return y.put(SAND, x, at(s, x) + up - 0.01, s, [-side * h / max(0.1, b) * 1.6 * (1 - t) ** 0.6, 1, 0], x, s, t > 0.9 ? 0.01 : 0.12 + up * 6, 0.92); }));
    for (const id of rows[k]) m.on[id * 4 + 3] = 9;
    if (k) for (let q = 0; q < 3; q++) { m.face(rows[k - 1][q], rows[k - 1][q + 1], rows[k][q]); m.face(rows[k][q], rows[k - 1][q + 1], rows[k][q + 1]); }
  }
  yield;
}

/** What has blown into the hold and lies there. */
export function* floor(y: ShipSlip): Generator<void> {
  const { m, detail, ship: { form, h, level } } = y, fine = detail === 2, N = fine ? 64 : 14, M = fine ? 20 : 5, rows: number[][] = [];
  if (!detail) return;
  m.sheet = IN; m.age = 0.28;
  const high = (X: number, Z: number): number => { const [s, x] = hull(h, X, level + 0.4, Z); return form.drift(s, x); };
  for (let k = 0; k <= N; k++) {
    const s = HOLD[0] - 0.3 + (HOLD[1] + 0.5 - HOLD[0]) * k / N, row: number[] = [];
    for (let q = 0; q <= M; q++) {
      const t = q / M * 2 - 1, side = t > 0 ? 1 : -1, ground = hull(h, 0, level, lies(h, s, 0, -SUNK)[2])[2], w = half(s, ground - side * 0.4) - 0.04, x = t * w, door = side > 0 && inBreach(s, 0, 1) ? 1 : 0, [X, , Z] = lies(h, s, x, ground), e = 0.25;
      const at = X + door * smooth(0.55, 1, t) * 1.5, up = door ? high(X, Z) * smooth(1.02, 0.8, t) - 0.03 : high(X, Z);
      m.age = 0.22 + 0.25 * noise(s * 0.4, x * 0.4, 656) + 0.25 * smooth(0.8, 1, abs(t));
      row.push(lay(y, at, up, Z, [-(high(X + e, Z) - high(X - e, Z)) / (2 * e), 1, -(high(X, Z + e) - high(X, Z - e)) / (2 * e)], 1));
    }
    rows.push(row);
    if (k) for (let q = 0; q < M; q++) { m.face(rows[k - 1][q], rows[k - 1][q + 1], rows[k][q]); m.face(rows[k][q], rows[k - 1][q + 1], rows[k][q + 1]); }
    if (k % 5 === 4) yield;
  }
}

/** A tooth of salt, from its root down (or up, if `long` is less than 0). */
function tooth(y: ShipSlip, x: number, h: number, s: number, r: number, long: number, dice: number): void {
  const { m } = y, K = r > 0.09 ? 7 : 5, N = abs(long) > 0.6 ? 5 : 4, g = y.down, ids: number[][] = [], d = long < 0 ? -1 : 1; m.age = 0.10 + 0.35 * dice;
  for (let k = 0; k < N; k++) { const t = k / N, q = r * (1 - t) ** 0.85 * (1 + 0.28 * sin(t * 17 + dice * 30)) * (k ? 1 : 1.35), bend = 0.05 * long * sin(t * 2 + dice * 9); ids.push(Array.from({ length: K }, (_, j) => { const a = j / K * 2 * PI + dice * 6; return y.put(SAND, x + g[0] * long * t + cos(a) * q + bend, h + g[1] * long * t, s + g[2] * long * t + sin(a) * q, [cos(a), -0.35 * d, sin(a)], 0, 0, WHOLE, 1, 0.12); })); }
  const tip = y.put(SAND, x + g[0] * long + 0.05 * long * sin(2 + dice * 9), h + g[1] * long, s + g[2] * long, [0, -d, 0], 0, 0, WHOLE, 1, 0.2);
  for (let k = 0; k < N; k++) for (let j = 0; j < K; j++) { const i = (j + 1) % K; if (k === N - 1) m.face(ids[k][j], ids[k][i], tip); else { m.face(ids[k][j], ids[k][i], ids[k + 1][j]); m.face(ids[k + 1][j], ids[k][i], ids[k + 1][i]); } }
}
/** Teeth under the beams of the hold, longest where the water once ran in; here and there one has grown down to the floor. */
export function* teeth(y: ShipSlip): Generator<void> {
  const { m, ship: { form } } = y; m.sheet = IN; let n = 0;
  for (let k = 0; k < 150 && n < 60; k++) {
    const d = (c: number): number => rand2(k, c, 657 + Math.floor(form.seed * 61)), rib = Math.floor(3 + 24 * d(1) ** 1.25), s = 3 + rib * 1.5 + 0.10 * (d(2) - 0.5), w = half(s, 3) - 0.35, x = -w + 2 * w * d(3) ** 1.25, near = min(abs(s - HATCH.s0), abs(s - HATCH.s1), 6);
    if (s > 43 || form.open(s, x) || form.open(s, x + 0.3) || form.open(s, x - 0.3)) continue;
    const many = 1 + Math.floor(3 * d(4)), long = (0.18 + 0.75 * d(5) ** 2.2) * (1.35 - near * 0.10) + (s < 14 ? 0.35 * d(6) : 0);
    for (let q = 0; q < many; q++) { const l = long * (q ? 0.35 + 0.4 * rand2(k, 10 + q, 658) : 1), at = x + (q ? (q % 2 ? 0.13 : -0.12) * q : 0); tooth(y, at, deckAt(s, at) - 0.33, s + 0.05 * (q - 1), 0.035 + 0.075 * l, l, rand2(k, 20 + q, 658)); n++; }
    if (k % 6 === 5) yield;
  }
  // Pillars against the side the wind comes from.
  for (const [s, r] of [[21.0, 0.16], [27.3, 0.22], [28.0, 0.12], [35.2, 0.18]] as const) {
    const w = half(s, 0) - 0.55, top = deckAt(s, w) - 0.2, foot = -1.9; m.age = 0.3;
    y.round(SAND, Array.from({ length: 8 }, (_, k): Spot => [-w + 0.04 * sin(k * 2 + s), foot + (top - foot) * k / 7, s + 0.04 * cos(k * 3 + s)]), (k) => r * (0.55 + 0.85 * 2 * abs(k / 7 - 0.45) ** 1.2 + 0.12 * sin(k * 2.7 + s)), 8);
    tooth(y, -w + 0.35, top, s + 0.2, 0.09, 0.9, s % 1); yield;
  }
}

/** Crystals of salt are cubes, grown into each other. `n`: the way the ground they grow on faces. */
function cube(y: ShipSlip, c: Spot, n: Spot, size: number, dice: number, clear: number): void {
  const { m } = y, t = unit([n[0] + 0.8 * (dice - 0.5), n[1] + 0.8 * ((dice * 7.3) % 1 - 0.5), n[2] + 0.8 * ((dice * 3.7) % 1 - 0.5)]), a = unit(cross(t, [cos(dice * 20), 0.3, sin(dice * 20)])), b = cross(t, a), h = size * (0.7 + 0.5 * ((dice * 11.1) % 1));
  m.age = 0.05 + 0.2 * dice;
  for (const [u, v, w, su, sv, sw] of [[a, b, t, size, size, h], [a, t, b, size, h, size], [b, t, a, size, h, size]] as const) for (const e of w === t ? [1] : [1, -1]) {
    const ids = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => y.put(SAND, c[0] + (w[0] * e * sw + u[0] * i * su + v[0] * j * sv) / 2, c[1] + (w[1] * e * sw + u[1] * i * su + v[1] * j * sv) / 2, c[2] + (w[2] * e * sw + u[2] * i * su + v[2] * j * sv) / 2, [w[0] * e, w[1] * e, w[2] * e], 0, 0, WHOLE, 1, clear));
    m.face(ids[0], ids[1], ids[2]); m.face(ids[0], ids[2], ids[3]);
  }
}
/** A cluster of them round a spot. */
export function cluster(y: ShipSlip, c: Spot, n: Spot, r: number, many: number, large: number, seed: number, clear = 0.8): void {
  for (let k = 0; k < many; k++) { const d = (q: number): number => rand2(k, q, seed), a = d(1) * 2 * PI, q = r * d(2) ** 0.7, u = unit(cross(n, abs(n[1]) > 0.8 ? [1, 0, 0] : [0, 1, 0])), v = cross(n, u), size = large * (0.25 + 0.75 * d(3) ** 2) * (1.15 - 0.6 * q / r); cube(y, [c[0] + (u[0] * cos(a) + v[0] * sin(a)) * q, c[1] + (u[1] * cos(a) + v[1] * sin(a)) * q, c[2] + (u[2] * cos(a) + v[2] * sin(a)) * q], n, size, d(4), clear * (0.6 + 0.4 * d(5))); }
}
/** Behind the wall before the bow it has closed over everything: a small cave of its own, set with crystals. */
export function* grotto(y: ShipSlip): Generator<void> {
  const { m, ship: { form } } = y, S = 11, R = 22, first = 5.6, last = BULK - 0.12, seed = 659 + Math.floor(form.seed * 41); m.sheet = IN;
  /** Round the room from the floor on the left over the top to the floor on the right. */
  const at = (a: number, t: number): [Spot, Spot] => {
    const s = first + (last - first) * a, deck = deckAt(s) - 0.30, q = t * 2 - 1, up = min(1, (1 - abs(q)) * 1.65), h = -2.1 + (deck + 2.1) * smooth(0, 1, up) ** 0.8, wide = half(s, min(h, 2.8)) - 0.16, x = Math.sign(q) * wide * (up < 0.98 ? 1 : 1) * min(1, abs(q) / 0.30), n: Spot = unit([-x / wide * (1 - smooth(0.55, 1, up)) - 0.001, -smooth(0.5, 1, up), 0.25 * smooth(0.4, 0, a) - 0.1]);
    const lump = 0.14 + 0.22 * abs(noise(s * 0.9 + 3, q * 3.1, 660)) + 0.12 * abs(noise(s * 2.3, q * 7.7, 661)) + 0.7 * smooth(0.22, 0, a) * (1 - abs(q) * 0.3);
    return [[x + n[0] * lump, h + n[1] * lump, s], n];
  };
  const ids: number[][] = [], spots: Spot[][] = [];
  for (let k = 0; k <= S; k++) spots.push(Array.from({ length: R + 1 }, (_, j) => at(k / S, j / R)[0]));
  for (let k = 0; k <= S; k++) {
    ids.push(spots[k].map((p, j) => {
      const a = spots[max(0, k - 1)][j], b = spots[min(S, k + 1)][j], c = spots[k][max(0, j - 1)], d = spots[k][min(R, j + 1)], n = unit(cross([d[0] - c[0], d[1] - c[1], d[2] - c[2]], [b[0] - a[0], b[1] - a[1], b[2] - a[2]])), inward = at(k / S, j / R)[1], e = n[0] * inward[0] + n[1] * inward[1] + n[2] * inward[2] < 0 ? -1 : 1;
      m.age = 0.15 + 0.4 * abs(noise(k * 0.4, j * 0.5, 662)); return y.put(SAND, ...p, [n[0] * e, n[1] * e, n[2] * e], 0, 0, WHOLE, 1, 0.10);
    }));
    if (k) for (let j = 0; j < R; j++) { m.face(ids[k - 1][j], ids[k - 1][j + 1], ids[k][j]); m.face(ids[k][j], ids[k - 1][j + 1], ids[k][j + 1]); }
    yield;
  }
  // (Its narrow end is closed.)
  for (let j = 1; j < R; j++) m.face(ids[0][0], ids[0][j], ids[0][j + 1]);
  for (let k = 0; k < 11; k++) { const a = 0.10 + 0.85 * rand2(k, 1, seed), t = 0.06 + 0.88 * rand2(k, 2, seed), [p, n] = at(a, t); cluster(y, along(p, [p[0] - n[0], p[1] - n[1], p[2] - n[2]], 0.02), n, 0.30 + 0.25 * rand2(k, 3, seed), 6, 0.20 + 0.24 * rand2(k, 4, seed) ** 2, seed + k + 1, 0.85); if (k % 3 === 2) yield; }
  for (let k = 0; k < 14; k++) { const a = 0.15 + 0.8 * rand2(k, 5, seed), t = 0.36 + 0.28 * rand2(k, 6, seed), [p] = at(a, t); tooth(y, p[0], p[1] + 0.05, p[2], 0.05 + 0.05 * rand2(k, 7, seed), 0.35 + 0.8 * rand2(k, 8, seed) ** 2, rand2(k, 9, seed)); }
  yield;
  // Out in the hold they grow where it was wettest: round the feet of things, and at the edge of the hatch.
  for (const [k, [x, h, s, r]] of ([[3.6, -1.5, 13.6, 0.5], [-4.9, -1.25, 18.6, 0.6], [4.6, -1.45, 33.8, 0.35], [-1.1, -1.35, 12.4, 0.4], [-5.2, -1.0, 26.8, 0.5]] as const).entries()) { cluster(y, [x, h + x * 0.03, s], [0, 1, 0], r, 8, 0.22, seed + 40 + k, 0.7); }
  yield;
}
/** Salt that has come in through the windows of the cabin. */
export function* sills(y: ShipSlip): Generator<void> {
  const { m } = y, N = 14, rows: number[][] = [], end = sternAt(deckAt(61)) - 0.12; m.sheet = IN; m.age = 0.2;
  for (let k = 0; k <= N; k++) { const x = -4.3 + 8.6 * k / N, high = 0.34 * (0.6 + 0.5 * noise(x * 0.7, 3, 663)), deep = 1.3 * (0.7 + 0.5 * noise(x * 0.5, 8, 663)); rows.push([0, 0.3, 0.65, 1].map((t) => { const s = end - deep * t, id = y.put(SAND, x, deckAt(s, x) + high * (1 - t) ** 1.7 - 0.01, s, [0, 1, -0.5 * (1 - t)], x, s, t > 0.9 ? 0.01 : 0.3, 1); m.on[id * 4 + 3] = 9; return id; })); if (k) for (let q = 0; q < 3; q++) { m.face(rows[k - 1][q], rows[k - 1][q + 1], rows[k][q]); m.face(rows[k][q], rows[k - 1][q + 1], rows[k][q + 1]); } }
  yield;
}

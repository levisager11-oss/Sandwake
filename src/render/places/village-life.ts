// What has moved in since people went: weed that hangs from every wall as high as the water stays for long, and floats when it comes; starfish, crabs that run from stone to stone, and gulls
// that sit on the gables until the water rises.
import { ARCHES, inHouse, LANE, longOf, NAVE, openAt, POOL, QUAY, STONE, topAt, wayOf } from "../../world/village-form";
import { late, rest } from "../../world/steps";
import { rand2 } from "../../world/noise";
import { WOOL } from "./cave-stone.glsl";
import { BIRD, CRAB, GULL, STAR, WEED, WHOLE } from "./mould";
import type { Spot, VillageSlip } from "./village-slip";

const { abs, cos, floor, max, min, PI, sin } = Math;
const diceOf = (y: VillageSlip, seed: number) => (a: number, b: number): number => rand2(a, b, seed + y.of.village.n * 19);

/** A bunch of it that is rooted at a spot of something that looks along `n`: upright walls let it hang down, on the level it lies about. Each is a few narrow sheets out of which the picture cuts
 * the strands (see drowned.glsl.ts). */
function tuft(y: VillageSlip, root: Spot, n: Spot, long: number, many: number, k: number): void {
  const { m } = y, d = (a: number, b: number): number => rand2(k * 11 + a, b, 591), flat = n[1] > 0.6, sx = -n[2], sz = n[0], N = 4; m.sheet = WEED;
  for (let b = 0; b < many; b++) {
    const half = (flat ? 0.10 : 0.17) + 0.12 * d(b, 2), far = long * (0.75 + 0.5 * d(b, 3)), a = b / many * 2 * PI + d(b, 5) * 1.5, off = (d(b, 4) - 0.5) * 0.42, ids: number[] = []; m.age = d(b, 9);
    for (let q = 0; q <= N; q++) {
      const run = far * q / N, out = 0.03 + 0.035 * b + (0.05 + 0.07 * d(b, 6)) * sin(q / N * 2.6), bend = 0.07 * sin(run * 4 + b * 2.1), c: Spot = flat ? [root[0] + cos(a) * run - sin(a) * bend, 0, root[2] + sin(a) * run + cos(a) * bend] : [root[0] + n[0] * out + sx * (off + bend), root[1] - run, root[2] + n[2] * out + sz * (off + bend)];
      for (const e of [-1, 1]) {
        const w = half * (0.75 + 0.35 * sin(q / N * PI)) * e, px = c[0] + (flat ? -sin(a) : sx) * w, pz = c[2] + (flat ? cos(a) : sz) * w, g = y.of.land(px, pz), high = flat ? max(root[1], g) + 0.03 + 0.012 * b + 0.03 * sin(q / N * PI) : max(c[1], g + 0.02 + 0.015 * b);
        // (What it is told: metres along and across, nothing torn, and how much higher it lies in the water; and how long it is in all.)
        const id = y.put(WOOL, px, high, pz, flat ? [0, 1, 0] : [n[0] + sx * e * 0.5, 0.25, n[2] + sz * e * 0.5], 0, 0, WHOLE, 0.70 + 0.30 * q / N, far / 2, 0.02 + 0.5 * q / N); m.on.set([run, half * e, WHOLE, flat ? run * 0.9 : root[1] + run * 0.8 - high], id * 4); ids.push(id);
      }
      if (q) { const o = ids.length; m.face(ids[o - 4], ids[o - 3], ids[o - 2]); m.face(ids[o - 2], ids[o - 3], ids[o - 1]); }
    }
  }
  m.sheet = 0;
}

export function* weed(y: VillageSlip): Generator<void> {
  const { of } = y, { walls } = of.village, d = diceOf(y, 592); let k = 0, set = 0;
  // On the walls, thickest near the lanes and never higher than the water stands for hours.
  while (set < 84 && k < 900) {
    const w = walls[floor(d(k, 1) * walls.length)], long = longOf(w), t = d(k, 2) * long, e = d(k, 3) < 0.5 ? 1 : -1, high = LANE + 0.35 + 1.75 * d(k, 4) ** 1.7; k++;
    if (w.of === "tower" && e === w.inner || high > topAt(w, t) - 0.05 || w.gaps.some((g) => { const o = openAt(g, t); return !!o && high > o[0] - 0.1 && high < o[1] + 0.1; })) continue;
    const { ux, uz } = wayOf(w), nx = uz * e, nz = -ux * e; tuft(y, [w.ax + ux * t + nx * w.half, high, w.az + uz * t + nz * w.half], [nx, 0, nz], 0.35 + 0.55 * d(k, 5), 2, k); set++;
    if (late()) yield* rest();
  }
  // Along the wall of the quay and in the basin; and what the last water has dropped on the stones.
  for (let i = 0; i < 30; i++) { const x = QUAY.x0 + 0.8 + (QUAY.x1 - QUAY.x0 - 1.6) * (i + d(i, 11)) / 30; if (abs(x - QUAY.steps.x) > QUAY.steps.half + 0.4) tuft(y, [x, 0.85 - 0.75 * d(i, 12), QUAY.edge], [0, 0, -1], 0.4 + 0.6 * d(i, 13), 2, 800 + i); if (late()) yield* rest(); }
  for (let i = 0; i < 14; i++) { if (late()) yield* rest(); const side = i % 3, u = d(i, 14), p: [Spot, Spot] = side === 0 ? [[POOL.x - POOL.a, 0, POOL.z - POOL.b + 5 * u], [1, 0, 0]] : side === 1 ? [[POOL.x + POOL.a, 0, POOL.z - POOL.b + 5 * u], [-1, 0, 0]] : [[POOL.x - POOL.a + 2 * POOL.a * u, 0, POOL.z - POOL.b], [0, 0, 1]]; tuft(y, [p[0][0], 0.3 - 1.4 * d(i, 15), p[0][2]], p[1], 0.35 + 0.45 * d(i, 16), 2, 900 + i); }
  yield;
  for (let i = 0; i < 24; i++) { const a = d(i, 17) * 2 * PI, r = 4 + 44 * d(i, 18), x = 1 + cos(a) * r, z = -8 + sin(a) * r * 0.85; tuft(y, [x, of.land(x, z), z], [0, 1, 0], 0.3 + 0.4 * d(i, 19), 4, 1000 + i); if (late()) yield* rest(); }
  y.out(); yield;
}

/** Starfish on the lowest stones and in the basin. */
export function* stars(y: VillageSlip): Generator<void> {
  const { m, of } = y, d = diceOf(y, 593), one = (c: Spot, n: Spot, r: number, k: number): void => {
    const u: Spot = abs(n[1]) > 0.7 ? [1, 0, 0] : [-n[2], 0, n[0]], v: Spot = [n[1] * u[2] - n[2] * u[1], n[2] * u[0] - n[0] * u[2], n[0] * u[1] - n[1] * u[0]], hue = d(k, 1), turn = d(k, 2) * 6; m.sheet = STAR; m.age = hue;
    const at = (a: number, q: number, up: number): number => { const e = cos(a) * q, f = sin(a) * q, id = y.put(WOOL, c[0] + u[0] * e + v[0] * f + n[0] * up, c[1] + u[1] * e + v[1] * f + n[1] * up, c[2] + u[2] * e + v[2] * f + n[2] * up, [n[0] + (u[0] * e + v[0] * f) * 3, n[1] + (u[1] * e + v[1] * f) * 3, n[2] + (u[2] * e + v[2] * f) * 3], q / r, a, WHOLE, 1, d(k, 3)); m.on[id * 4 + 3] = 2; return id; };
    const mid = at(0, 0.001, 0.035), rim = Array.from({ length: 10 }, (_, q) => at(turn + q / 10 * 2 * PI + (q & 1 ? 0 : 0.14 * (d(k, 10 + q) - 0.5)), q & 1 ? r * 0.36 : r * (0.9 + 0.2 * d(k, 20 + q)), 0.012)); for (let q = 0; q < 10; q++) m.face(mid, rim[q], rim[(q + 1) % 10]);
  };
  for (let k = 0; k < 9; k++) { if (late()) yield* rest(); const side = k % 3; one(side === 0 ? [POOL.x - POOL.a + 0.01, -0.2 - 1.2 * d(k, 4), POOL.z - POOL.b + 5 * d(k, 5)] : side === 1 ? [POOL.x + POOL.a - 0.01, -0.2 - 1.2 * d(k, 4), POOL.z - POOL.b + 5 * d(k, 5)] : [POOL.x - 2 + 4 * d(k, 4), POOL.deep - 0.34, POOL.z - POOL.b + 0.5 + 2.4 * d(k, 5)], side === 0 ? [1, 0, 0] : side === 1 ? [-1, 0, 0] : [0, 1, 0], 0.09 + 0.07 * d(k, 6), k); }
  for (let k = 9; k < 26; k++) { if (late()) yield* rest(); const x = QUAY.x0 + 1 + 34 * d(k, 4), on = k & 1, z = on ? QUAY.edge - 0.01 : QUAY.edge - 0.5 - 8 * d(k, 5); if (abs(x - QUAY.steps.x) > QUAY.steps.half + 0.4) one([x, on ? of.land(x, z) + 0.2 + 0.5 * d(k, 5) : of.land(x, z) + 0.01, z], on ? [0, 0, -1] : [0, 1, 0], 0.08 + 0.08 * d(k, 6), k); }
  m.sheet = 0; yield;
}

/** Crabs. They run sideways, wait, and run on; the picture moves them (see stuff.ts). */
export function* crabs(y: VillageSlip): Generator<void> {
  const { m, of } = y, d = diceOf(y, 594), spots: [number, number][] = [[4.5, -42.0 - 5], [-9.4, -46.6], [13.2, -47.4], [-2.6, -47.9], [1.0, -28.6], [-4.4, -20.4], [8.0, -13.6], [6.8, -1.2], [-3.0, 3.8], [-2.8, 13.2], [12.8, 11.8], [20.8, -46.8], [23.0, -38.4], [-19.4, 6.4], [17.4, -8.2], [-14.0, -26.4]];
  for (const [k, [x, z]] of spots.entries()) {
    if (late()) yield* rest();
    const g = of.land(x, z), dice = d(k, 1), big = 0.75 + 0.5 * d(k, 2), put = (a: number, h: number, b: number): number => { const id = y.put(BIRD, x, g + 0.02, z, [0, 1, 0], 0, 0); m.on.set([a * big, h * big, b * big, dice], id * 4); return id; }; m.sheet = CRAB;
    const top = put(0, 0.052, 0), shell = [[-0.062, 0.012], [-0.045, 0.042], [0, 0.050], [0.045, 0.042], [0.062, 0.012], [0.040, -0.034], [-0.040, -0.034]].map(([a, b]) => put(a, 0.026, b)); for (let q = 0; q < shell.length; q++) m.tri(top, shell[(q + 1) % shell.length], shell[q]);
    for (const e of [-1, 1]) { for (let q = 0; q < 3; q++) { const b = 0.026 - q * 0.026, a = put(e * 0.045, 0.03, b + 0.006), c = put(e * 0.045, 0.03, b - 0.006), f = put(e * 0.092, 0.045, b * 1.5), o = put(e * 0.125, 0.0, b * 2.1); m.tri(a, f, c); m.tri(c, f, o); } const a = put(e * 0.045, 0.03, 0.040), c = put(e * 0.085, 0.034, 0.070), f = put(e * 0.060, 0.034, 0.098), o = put(e * 0.036, 0.034, 0.088); m.tri(a, c, f); m.tri(a, f, o); }
  }
  m.sheet = 0; yield;
}

/** Gulls, a few: a hundred others live on the cliff over each of the bays (see colonies.ts), but these tell that the water is coming. Each has a place where it sits, told in what a bird does not need of its points otherwise; when the water comes they go up one after the other and circle. */
export function* gulls(y: VillageSlip): Generator<void> {
  const { m, of: { village } } = y, d = diceOf(y, 595), perches: Spot[] = [[STONE.x, STONE.top + 0.70, STONE.z]];
  const over = (w: typeof village.walls[number], t: number): void => { const { ux, uz } = wayOf(w); perches.push([w.ax + ux * t, topAt(w, t), w.az + uz * t]); };
  for (const [k, h] of village.houses.entries()) { const w = h.walls[k % 2 ? 1 : 3]; over(w, longOf(w) / 2 + 0.1); if (k % 3 === 0) over(h.walls[0], longOf(h.walls[0]) * 0.3); }
  for (const w of village.walls) if (w.of === "church" && w.half > 0.44 && longOf(w) > 20) for (const t of [0.12, 0.22, 0.30, 0.33]) over(w, longOf(w) * t);
  perches.push([ARCHES[0], 10.0, NAVE.z - 0.4], [ARCHES[3], 10.0, NAVE.z + 0.6]); { const [x, z] = inHouse(village.houses[4], -4, -3.3); perches.push([x, 3.6, z]); }
  const body = [[0, 0.44], [0.085, 0.16], [0.075, -0.20], [0.10, -0.52], [0, -0.48]], wing = [[0.06, 0.16, -0.12], [0.46, 0.27, -0.03], [0.86, 0.14, -0.05], [1.26, -0.20, -0.26]];
  for (const [n, p] of perches.filter((_, k) => k % 2 === 0).slice(0, 14).entries()) {
    if (late()) yield* rest();
    // (Where it lies in the world's directions, as every other point does.)
    const at = m.points; y.put(BIRD, ...p, [0, 1, 0], 0, 0); m.points = at; const w = [m.at[at * 3], m.at[at * 3 + 1] + 0.05, m.at[at * 3 + 2]], dice = d(n, 1);
    const put = (x: number, h: number, z: number): number => { m.sheet = GULL; const k = y.put(BIRD, 0, 0, 0, [0, 1, 0], 0, 0); m.at.set([x, h, z], k * 3); m.on.set([dice, 24 + 40 * d(n, 2), 22 + 34 * d(n, 3), 0.52 + 0.12 * d(n, 4)], k * 4); for (let a = 0; a < 3; a++) { const whole = floor(w[a]); m.normal[k * 4 + a] = whole; m.how[k * 4 + 1 + a] = min(255, floor((w[a] - whole) * 255 + 0.5)); } m.normal[k * 4 + 3] = 0; return k; };
    for (const e of [1, -1]) { const a = body.map(([x, z], q) => put(e * x, q === 1 ? 0.03 : 0, -z)); for (let k = 1; k < a.length - 1; k++) m.tri(a[0], a[k], a[k + 1]); const r = wing.map(([x, f, b]) => [put(e * x, 0.02, -f), put(e * x, 0.02, -b)]); for (let k = 0; k < r.length - 1; k++) { m.tri(r[k][0], r[k + 1][0], r[k][1]); m.tri(r[k][1], r[k + 1][0], r[k + 1][1]); } }
    // (Its breast, which one sees while it sits.)
    const a = put(0, -0.10, -0.10), b = put(0.085, 0.0, -0.16), c = put(-0.085, 0.0, -0.16), f = put(0, 0.03, -0.44), g = put(0, 0, 0.30); m.tri(a, b, f); m.tri(a, f, c); m.tri(a, g, b); m.tri(a, c, g);
  }
  m.sheet = 0;
}

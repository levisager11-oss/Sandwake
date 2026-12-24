// What there is inside the giant: the deck, the empty racks, the gangway that has come down at one end, ropes and nets that
// still hang there, what slid to the low side, and the sand that has run in. In the stern, which lies on its side, the deck is a wall.
import { BAY, BOW, DECK, frameAt, GANG, section, skinAt, STERN, WALL } from "../../world/giant-form";
import { ASIDE, deckAt, hull } from "../../world/giant-ground";
import { rand2 } from "../../world/noise";
import type { Berth, Spot } from "./giant-berth";
import { HARD, SAND, WHOLE, WITHIN, WOOD } from "./mould";

/** Bronze and iron on the painted sheet. */
export const BRONZE = [0.125, 0.625] as const, IRON = [0.375, 0.625] as const;
const UP: Spot = [0, 1, 0];
/** Half the width of the deck at s. */
export function deckWide(s: number): number { const { wide, high, mid } = section(s), q = Math.abs((DECK - mid) / high); return q < 1 ? wide * (1 - q ** 2.4) ** (1 / 2.4) : 0; }

/** Planks as long as the deck, each torn off at another place. */
export function* deck(y: Berth): Generator<void> {
  const { m, h, detail, form } = y, wide = detail === 2 ? 0.43 : 1.72, many = Math.floor(12.4 / wide), step = detail === 2 ? BAY : BAY * 2, from = h.stern ? STERN - 1.5 : 12.4, to = h.stern ? 108 : BOW - 0.2;
  m.sheet = WITHIN;
  if (!h.stern && detail) {
    // Under it, it is dark.
    let last: number[] = [];
    for (let s = from - 0.2; s < BOW - 2; s += BAY) { const row = [-1, 1].map((e) => { const k = y.put(WOOD, e * (deckWide(s) + 0.25), DECK - 0.13, s, UP, 0, 0); m.how[k * 4 + 1] = 0; return k; }); if (last.length) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); } last = row; }
  }
  for (let q = 0; q < many; q++) {
    const x = (q + 0.5 - many / 2) * wide, dice = rand2(q, 1, 530 + Math.floor(form.seed * 77)), end = 1.5 * dice + 0.5 * Math.sin(q * 0.7 + form.seed * 9), sink = 0.012 * rand2(q, 2, 531), gap = detail === 2 ? 0.008 : 0;
    let last: number[] = [];
    m.age = 0.35 + 0.5 * rand2(q, 3, 532);
    for (let s = from; s < to + step; s += step) {
      const at = Math.min(s, to), left = h.stern ? at - STERN - end + 1.2 : BOW - 0.4 - end - at;
      if (Math.abs(x) > deckWide(at) - 0.05 || y.above(x, DECK, at) < (h.stern ? -0.4 : -9)) { last = []; continue; }
      const row = [-1, 1].map((e) => y.put(WOOD, x + e * (wide / 2 - gap), DECK - sink, at, UP, at + dice * 9, q * 0.21 + (e + 1) * 0.1, Math.min(WHOLE, left)));
      if (last.length) { m.face(last[0], last[1], row[0]); m.face(last[1], row[1], row[0]); }
      last = row;
    }
    if (q % 3 === 2) yield;
  }
}

/** Empty racks between the frames, along both sides. In the stern those of the upper side hang over one's head now. */
export function* racks(y: Berth): Generator<void> {
  const { m, h, form } = y; m.sheet = WITHIN;
  for (let k = 0; k < 40; k++) for (const side of [1, -1]) {
    const s = frameAt(k), dice = (c: number): number => rand2(k * 2 + side, c, 533);
    if (h.stern ? side > 0 || s < STERN + 3 || s > 98 || dice(1) > 0.8 : !form.rack(k, side)) continue;
    m.age = 0.4 + 0.4 * dice(2);
    const a = s + 0.2, b = s + BAY - 0.2, x0 = side * 4.86, x1 = side * 5.62, slack = dice(3) < 0.35 ? 0.45 * dice(4) : 0;
    for (const at of [a, b]) for (const x of [x0, x1]) y.beam(WOOD, [[x, DECK, at], [x, DECK + 1.5, at]], () => [0, 0, 1], 0.07, 0.07, [true, true, true], undefined, dice(5) * 9);
    for (let n = 0; n < 3; n++) {
      if (n && dice(6 + n) < 0.22) continue;
      const high = DECK + 0.16 + n * 0.62, low = n === 1 ? slack : 0;
      for (let q = 0; q < 2; q++) { const x = x0 + (x1 - x0) * (q + 0.5) / 2; y.beam(WOOD, [[x, high - low, a - 0.04], [x, high, b + 0.04]], () => UP, 0.33, 0.035, [true, true, true], undefined, dice(9 + q) * 9); }
      y.beam(WOOD, [[x0 - side * 0.02, high + 0.11 - low, a], [x0 - side * 0.02, high + 0.11, b]], () => UP, 0.025, 0.09, [false, true, true], undefined, dice(12) * 5);
    }
    yield;
  }
}

/** Along the middle, over one's head: planks on two beams, hung from the frames. From where the frames gave way it has come down. */
export function* gangway(y: Berth): Generator<void> {
  const { m, detail } = y, { from, breaks, ends, half } = GANG, high = (s: number): number => DECK + GANG.y * (s < breaks ? 1 : (ends - s) / (ends - breaks)) + 0.10;
  m.sheet = WITHIN; m.age = 0.5;
  for (const e of [-1, 1]) { y.beam(WOOD, [[e * half, high(from), from], [e * half, high((from + breaks) / 2) - 0.05, (from + breaks) / 2], [e * half, high(breaks), breaks]], () => UP, 0.10, 0.18); y.beam(WOOD, [[e * half, high(breaks) - 0.05, breaks - 0.2], [e * half, high(43) - 0.10, 43], [e * half, high(ends), ends]], () => UP, 0.10, 0.18); }
  if (detail < 2) { y.beam(WOOD, [[0, high(from) + 0.1, from], [0, high(breaks) + 0.1, breaks], [0, high(ends) + 0.1, ends]], () => UP, half * 2, 0.04, [true, false, true]); return; }
  for (let s = from + 0.2, k = 0; s < ends; s += 0.40, k++) {
    const dice = rand2(k, 1, 534), n = s < breaks ? 0 : GANG.y / (ends - breaks);
    if (dice < (s > breaks ? 0.30 : 0.07)) continue;
    const w = 0.17, x = half + 0.05 + 0.08 * dice, top = high(s) + 0.11, tilt = (dice - 0.5) * 0.05, a: Spot = [-x, top + tilt, s - w], b: Spot = [x, top - tilt, s - w], c: Spot = [x, top - tilt - n * 2 * w, s + w], d: Spot = [-x, top + tilt - n * 2 * w, s + w], drop = (p: Spot): Spot => [p[0], p[1] - 0.035, p[2]];
    y.quad(WOOD, a, b, c, d, UP, 2 * x, 0.34, dice * 9, k * 0.37); y.quad(WOOD, drop(a), drop(b), drop(c), drop(d), [0, -1, 0], 2 * x, 0.34, dice * 7, k * 0.37); y.quad(WOOD, d, c, drop(c), drop(d), [0, 0, 1], 2 * x, 0.04, dice * 9, 0);
    if (k % 6 === 5) yield;
  }
  // Posts with a rope from one to the next, and the rods it hangs on.
  for (const e of [-1, 1]) {
    const rope: Spot[] = [];
    for (let k = 6; frameAt(k) < ends - 1; k++) {
      const s = frameAt(k), foot = high(s), x = e * (half + 0.03), lean = s > breaks ? 0.25 * (rand2(k, e, 535) - 0.3) : 0;
      if (rand2(k, 3 + e, 535) < 0.15) continue;
      y.beam(WOOD, [[x, foot, s], [x + lean, foot + 1.05, s]], () => [0, 0, 1], 0.055, 0.055);
      if (rope.length) { const p = rope[rope.length - 1]; rope.push([(p[0] + x + lean) / 2, (p[1] + foot + 1.02) / 2 - 0.16, (p[2] + s) / 2]); }
      rope.push([x + lean, foot + 1.02, s]);
      if (s <= breaks) y.beam(HARD, [[x, foot, s], [x * 1.5, skinAt(s, Math.atan2(x * 1.5, 5))[1] - 0.3, s]], () => [0, 0, 1], 0.03, 0.03, [true, true, true], undefined, 0.36);
    }
    line(y, rope, 0.028);
  }
  yield;
}
/** A rope or a cable, three-sided: it is thinner than a thumb. */
export function line(y: Berth, path: readonly Spot[], thick: number): void { if (path.length > 1) y.beam(WOOD, path, (k) => (Math.abs(path[Math.min(k + 1, path.length - 1)][1] - path[Math.max(0, k - 1)][1]) > 0.5 ? [1, 0, 0] : UP), thick, thick); }

/** What hangs from the frames: cables from one to the next, ends of them, and a net. */
export function* ropes(y: Berth): Generator<void> {
  const { m, h } = y; m.sheet = WITHIN; m.age = 0.55;
  const first = h.stern ? 25 : 7, last = h.stern ? 34 : 19;
  for (let n = 0; n < 9; n++) {
    const d = (c: number): number => rand2(n, c + (h.stern ? 20 : 0), 536), k = first + Math.floor(d(1) * (last - first - 3)), l = k + 2 + Math.floor(d(2) * 3), a = (d(3) - 0.5) * 1.9 - (h.stern ? 0.5 : 0), b = a + (d(4) - 0.5) * 0.9, [ax, ay] = skinAt(frameAt(k), a, 0.6), [bx, by] = skinAt(frameAt(l), b, 0.6), sag = 0.5 + 1.1 * d(5), path: Spot[] = [], g = [h.x[1], h.y[1], h.a[1]];
    const hangs = n % 3 === 2, long = 1.2 + 1.6 * d(6);
    for (let q = 0; q <= 10; q++) { const t = q / 10, fall = hangs ? long * t + 0.12 * Math.sin(t * 5 + n) : sag * 4 * t * (1 - t); path.push(hangs ? [ax - g[0] * fall + 0.10 * Math.sin(t * 4), ay - g[1] * fall, frameAt(k) + 0.12 * Math.sin(t * 6 + n)] : [ax + (bx - ax) * t - g[0] * fall, ay + (by - ay) * t - g[1] * fall, frameAt(k) + (frameAt(l) - frameAt(k)) * t]); }
    // (Nothing hangs where somebody could walk into it.)
    const low = path.findIndex(([px, py, s]) => (h.stern ? y.above(px, py, s) : py - DECK) < 2.45);
    line(y, low < 0 ? path : path.slice(0, low), 0.03 + 0.02 * d(7));
    yield;
  }
  if (h.stern) return;
  // The net hangs over the racks on the high side, half torn out of its hooks.
  const N = 9, knot = (u: number, v: number): Spot => { const x = -4.6 + 2.0 * v * v - 0.5 * u * v, top = 3.3 - 1.5 * u * u; return [x + 0.12 * Math.sin(u * 9 + v * 4), top - 3.1 * v + 0.35 * Math.cos((u - 0.5) * 6) * v, 41 + 3.6 * u + 0.15 * Math.sin(v * 7)]; };
  for (let q = 0; q <= N; q++) for (const turned of [false, true]) { const path: Spot[] = []; for (let p = 0; p <= N; p++) path.push(turned ? knot(p / N, q / N) : knot(q / N, p / N)); y.beam(WOOD, path, () => [0.7, 0.4, 0.5], 0.03, 0.02, [true, false, false]); }
  yield;
}

/** Crates and barrels, as they came to lie on the low side. */
export function* cargo(y: Berth): Generator<void> {
  const { m, form } = y; m.sheet = WITHIN;
  for (const [n, c] of form.crates.entries()) {
    const co = Math.cos(c.turn), si = Math.sin(c.turn), low = DECK + c.y + Math.max(0, form.drift(c.s, c.x)) * 0.35, at = (p: number, h: number, q: number): Spot => [c.x + si * p + co * q, low + h, c.s + co * p - si * q], n3 = (p: number, h: number, q: number): Spot => [si * p + co * q, h, co * p - si * q];
    m.age = 0.35 + 0.4 * rand2(n, 1, 537);
    if (c.round) {
      const R = 14, belly = [[0, 0.80], [0.25, 0.95], [0.5, 1], [0.75, 0.95], [1, 0.80]] as const, tall = 2 * c.h;
      const ring = (v: number, r: number, what: number, u0: number, uv?: readonly [number, number]): number[] => Array.from({ length: R + 1 }, (_, q) => { const t = q / R * 2 * Math.PI; return y.put(what, ...at(Math.cos(t) * r, v * tall, Math.sin(t) * r), n3(Math.cos(t), 0, Math.sin(t)), uv ? uv[0] + 0.01 * v : v * tall + u0, uv ? uv[1] + 0.001 * q : t * c.a); });
      const join = (a: number[], b: number[]): void => { for (let q = 0; q < R; q++) { m.face(a[q], a[q + 1], b[q]); m.face(a[q + 1], b[q + 1], b[q]); } };
      const rows = belly.map(([v, r]) => ring(v, r * c.a, WOOD, n * 3)); for (let q = 0; q < 4; q++) join(rows[q], rows[q + 1]);
      for (const v of [0.10, 0.30, 0.70, 0.90]) join(ring(v - 0.025, (0.80 + 0.8 * v * (1 - v)) * c.a + 0.012, HARD, 0, IRON), ring(v + 0.025, (0.80 + 0.8 * v * (1 - v)) * c.a + 0.012, HARD, 0, IRON));
      const lid = Array.from({ length: R }, (_, q) => { const t = q / R * 2 * Math.PI; return y.put(WOOD, ...at(Math.cos(t) * c.a * 0.78, tall - 0.04, Math.sin(t) * c.a * 0.78), UP, Math.cos(t) * c.a + n, Math.sin(t) * c.a); }); for (let q = 1; q < R - 1; q++) m.face(lid[0], lid[q], lid[q + 1]);
    } else {
      const A = c.a - 0.03, B = c.b - 0.03, H = 2 * c.h - 0.03, box = (p: number, h: number, q: number): Spot => at(p * A, h * H + 0.015, q * B);
      for (const e of [-1, 1]) { y.quad(WOOD, box(-1, 0, e), box(1, 0, e), box(1, 1, e), box(-1, 1, e), n3(0, 0, e), 2 * A, H, n * 2.3); y.quad(WOOD, box(e, 0, -1), box(e, 0, 1), box(e, 1, 1), box(e, 1, -1), n3(e, 0, 0), 2 * B, H, n * 3.1); }
      y.quad(WOOD, box(-1, 1, -1), box(1, 1, -1), box(1, 1, 1), box(-1, 1, 1), UP, 2 * A, 2 * B, n * 1.3);
      for (const e of [-1, 1]) for (const g of [-1, 1]) {
        y.stick(WOOD, at(-c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, e * c.b), at(c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, e * c.b), UP, 0.05, 0.09); y.stick(WOOD, at(e * c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, -c.b), at(e * c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, c.b), UP, 0.05, 0.09);
        y.stick(WOOD, at(e * c.a, 0.02, g * c.b), at(e * c.a, 2 * c.h - 0.01, g * c.b), n3(1, 0, 0), 0.075, 0.075);
      }
    }
    yield;
  }
}

/** The sand that has run in, on what one walks on. */
export function* sand(y: Berth): Generator<void> {
  if (!y.ground) return;
  const { m, h, detail, form, ground: { floor } } = y, step = detail === 2 ? 0.56 : 1.5, u0 = h.stern ? STERN - 3 : WALL - 7, u1 = h.stern ? 111 : BOW + 7.5, nu = Math.ceil((u1 - u0) / step), nv = Math.ceil(2 * (ASIDE - 1) / step), ids = new Int32Array((nu + 1) * (nv + 1)).fill(-1), zero = h.o[1] - h.a[1] * h.s0 - y.f[10];
  const high = (u: number, v: number): number => {
    const on = floor.read(u, v);
    if (on !== on || h.stern) return on;
    const X = h.o[0] + (u - h.s0) * h.way[0] + v * h.way[1], Z = h.o[2] + (u - h.s0) * h.way[1] - v * h.way[0], bare = deckAt(h, X, Z), [s, x] = hull(h, X, bare, Z);
    return on + Math.min(0, form.drift(Math.min(s, BOW - 1.6), Math.max(-6, Math.min(6, x))) + 0.02) * (Math.abs(on - bare) < 0.02 ? 1 : 0);
  };
  // Where it runs out on the planks it is thin, and its edge is as grains lie.
  const thick = (u: number, v: number): number => { const X = h.o[0] + (u - h.s0) * h.way[0] + v * h.way[1], Z = h.o[2] + (u - h.s0) * h.way[1] - v * h.way[0], bare = deckAt(h, X, Z), [at, x] = hull(h, X, bare, Z); return Math.min(WHOLE, Math.max(-0.2, (high(u, v) - bare) * 5, (Math.abs(x) - 5.6) * 9, (at - BOW + 2.6) * 9)); };
  m.sheet = WITHIN; m.age = 0.5;
  for (let j = 0; j <= nv; j++) {
    for (let i = 0; i <= nu; i++) {
      const u = u0 + i * step, v = -ASIDE + 1 + j * step, on = high(u, v), e = 0.3;
      if (!(on === on) || on === -Infinity) continue;
      const slope = (p: number, q: number): number => { const a = high(u + p, v + q), b = high(u - p, v - q); return a === a && b === b ? (a - b) / (2 * e) : 0; }, du = slope(e, 0), dv = slope(0, e);
      const p = m.put({ x: h.o[0] + (u - h.s0) * h.way[0] + v * h.way[1], y: on - zero, z: h.o[2] + (u - h.s0) * h.way[1] - v * h.way[0], nx: -du * h.way[0] - dv * h.way[1], ny: 1, nz: -du * h.way[1] + dv * h.way[0], u, v, left: WHOLE, sway: 0, shade: 1, worn: 0 }, SAND, [u, v, h.stern ? WHOLE : thick(u, v), 9]);
      ids[j * (nu + 1) + i] = p;
      if (i && j) { const a = ids[(j - 1) * (nu + 1) + i - 1], b = ids[(j - 1) * (nu + 1) + i], c = ids[j * (nu + 1) + i - 1]; if (a >= 0 && b >= 0 && c >= 0) { m.face(a, b, c); m.face(b, p, c); } }
    }
    yield;
  }
}

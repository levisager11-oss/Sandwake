// The church of the sunken village: the wheel of stone in its gable, what lies on its floor, and its tower with the stair, the bell, the clock and the spire.
import { ARCHES, CLOCK, HATCH, LANE, NAVE, OUTER, ROSE, STAIR, TOWER } from "../../world/village-form";
import { LANDINGS, LAST } from "../../world/village-ground";
import { late, rest } from "../../world/steps";
import { rand2 } from "../../world/noise";
import { CLAY } from "./cave-stone.glsl";
import { BIRD, BLOCKWORK, COPPER, HAND, HARD, MIRROR, WHOLE, WITHIN, WOOD } from "./mould";
import { IRON } from "./goods";
import type { Spot, VillageSlip } from "./village-slip";

const { abs, cos, max, min, PI, sin } = Math, UP: Spot = [0, 1, 0], T = TOWER;
const diceOf = (y: VillageSlip) => (a: number, b: number): number => rand2(a, b, 551 + y.of.village.n * 13);

/** A wheel of ten spokes with a ring in it. The sea has broken some of them out. */
export function* rose(y: VillageSlip): Generator<void> {
  const fine = y.detail === 2, d = diceOf(y), x = NAVE.x + NAVE.a + NAVE.wall, z = NAVE.z, c: Spot = [x, ROSE.y, z], at = (a: number, r: number): Spot => [x, ROSE.y + sin(a) * r, z + cos(a) * r], lost = (k: number): boolean => k === 2 || d(k, 1) < 0.22; y.whole();
  y.hoop(CLAY, c, [0, 0, 1], UP, 0.42, 0.20, 0.34, fine ? 12 : 6);
  for (let k = 0; k < 10; k++) {
    if (late()) yield* rest();
    const a = (k + 0.5) / 10 * 2 * PI, to = lost(k) ? 0.75 + 0.7 * d(k, 2) : ROSE.r + 0.05;
    y.beam(CLAY, [at(a, 0.46), at(a, to)], () => [1, 0, 0], 0.13, 0.26);
    // (Between two whole ones a little arch.)
    if (fine && !lost(k) && !lost((k + 1) % 10)) { const b = a + PI / 10, r = 0.40, m = at(b, 1.46); y.beam(CLAY, [-1.5, -0.75, 0, 0.75, 1.5].map((q): Spot => { const u = r * sin(q), v = r * cos(q); return [x, m[1] + sin(b) * v + cos(b) * u, m[2] + cos(b) * v - sin(b) * u]; }), () => [1, 0, 0], 0.11, 0.22); }
  }
  y.out(); yield;
}

/** What is left in the nave: flags half under the sand, the altar, the font, and the stones of the arch and of the wall that have come down. */
export function* nave(y: VillageSlip): Generator<void> {
  const { of } = y, d = diceOf(y), from = y.m.points; y.whole();
  for (let i = 0; i < 17; i++) for (let j = 0; j < 6; j++) {
    if (late()) yield* rest();
    if (d(i, j + 20) < 0.30 + 0.04 * i) continue;
    const x = NAVE.x - NAVE.a + 0.9 + i * 1.62 + (j & 1) * 0.4, z = NAVE.z - NAVE.b + 0.85 + j * 1.6; if (x > NAVE.x + NAVE.a - 0.6) continue;
    y.slab(x, of.land(x, z) - 0.02 + 0.020 * d(i, j + 30), z, 0.77, 0.03, 0.75, 0.02 * (d(i, j + 40) - 0.5), 0.02 * (d(i, j + 50) - 0.5), 0b000001);
  }
  y.lies(from); yield;
  // The altar on its step, before the wheel; the font beside the way in.
  { const x = NAVE.x + NAVE.a - 2.6, z = NAVE.z, g = of.land(x, z); y.slab(x, g + 0.10, z, 1.3, 0.16, 2.3, 0, 0, 0b011111); y.slab(x + 0.1, g + 0.62, z, 0.42, 0.42, 1.15, 0, 0, 0b011110); y.slab(x + 0.1, g + 1.12, z, 0.62, 0.10, 1.5, 0.02, 0.01); }
  { const x = NAVE.x - NAVE.a + 2.3, z = NAVE.z - 2.9, g = of.land(x, z); y.turned(CLAY, [x, g - 0.1, z], [x, g + 1.4, z], [[0, 0.44], [0.16, 0.44], [0.20, 0.30], [0.62, 0.22], [0.78, 0.30], [0.90, 0.58], [1.12, 0.62], [1.12, 0.48], [0.96, 0.40], [0.94, 0.01]], 12); }
  yield;
  const x3 = ARCHES[2], fallen = function* (n: number, x: number, z: number, wide: number, long: number, big: number): Generator<void> { for (let k = 0; k < n; k++) { if (late()) yield* rest(); const a = x + (d(k, n) - 0.5) * wide, b = z + (d(k, n + 1) - 0.5) * long, s = big * (0.55 + 0.7 * d(k, n + 2)); y.slab(a, of.land(a, b) + s * 0.35 * d(k, n + 3), b, s, s * (0.5 + 0.3 * d(k, n + 4)), s * 0.75, d(k, n + 5) * 3, 0.5 * (d(k, n + 6) - 0.5), 0b011111); } };
  yield* fallen(11, x3, NAVE.z + 1.6, 3.4, 4.6, 0.40); yield* fallen(13, 11.2, NAVE.z - NAVE.b - 0.8, 6.8, 3.2, 0.36); yield;
  y.out(); yield;
}

/** The spire, of which the side towards the cliffs has fallen in, the ledge below it, and the fish that shows the wind. */
export function* spire(y: VillageSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, d = diceOf(y), o = OUTER + 0.16, high = T.spire - T.top, nv = fine ? 12 : detail ? 5 : 2, nu = fine ? 6 : detail ? 3 : 1;
  y.whole(); if (detail) y.slab(T.x, T.top + 0.12, T.z, o + 0.12, 0.16, o + 0.12, 0, 0, 0b111110); y.rows(0.55);
  for (let k = 0; k < 4; k++) {
    if (late()) yield* rest();
    const c = cos(k * PI / 2), s = sin(k * PI / 2), slope = high / o, l = Math.hypot(slope, 1), n: Spot = [s * slope / l, 1 / l, c * slope / l];
    for (const e of fine && (k === 0 || k === 1 || k === 3) ? [1, -1] : [1]) y.patch(CLAY, nu, nv, (i, j) => {
      const v = min(0.985, j / nv), w = (o - (e < 0 ? 0.26 : 0)) * (1 - v), u = (i / nu * 2 - 1) * w;
      return { p: [T.x + c * u + s * w, T.top + 0.28 + v * high - (e < 0 ? 0.1 : 0), T.z - s * u + c * w], n: [n[0] * e, n[1] * e, n[2] * e], u: u + 40 + k * 9, v: v * high, shade: e < 0 ? 0.55 : 1 };
    }, (i, j) => { const t = (j + 0.5) / nv; return k === 0 ? abs((i + 0.5) / nu - 0.45) < 0.36 - 0.55 * abs(t - 0.34) + 0.12 * (d(i, j) - 0.5) : k === 1 ? (i + 0.5) / nu > 1.02 - 0.5 * max(0, 0.42 - abs(t - 0.38)) + 0.1 * d(i, j) - 0.05 : false; });
  }
  yield;
  // Small ones on its four corners; one of them lies below.
  y.whole(); for (const [n, [a, b]] of ([[1, 1], [1, -1], [-1, -1], [-1, 1]] as const).entries()) if (n !== (y.of.village.n & 1 ? 0 : 3)) y.turned(CLAY, [T.x + a * (OUTER - 0.28), T.top + 0.26, T.z + b * (OUTER - 0.28)], [T.x + a * (OUTER - 0.28), T.top + 4, T.z + b * (OUTER - 0.28)], [[0, 0.34], [0.7, 0.34], [0.76, 0.42], [2.1, 0.05], [2.2, 0.10], [2.4, 0.01]], fine ? 8 : 4);
  // A fish of copper on a rod.
  const top = T.spire + 0.1; m.sheet = 0; m.age = 0.8; const from = m.points; y.round(HARD, [[T.x, top - 1.0, T.z], [T.x, top + 1.7, T.z]], () => fine ? 0.035 : 0.06, fine ? 6 : 4); y.metal(from, IRON);
  m.sheet = COPPER; m.age = 0.7; const fish = [[-1.05, 0.02], [-0.78, 0.10], [-0.30, 0.30], [0.25, 0.32], [0.70, 0.16], [0.98, 0.02], [0.66, -0.16], [0.22, -0.24], [-0.34, -0.20], [-0.76, -0.04]], w = 0.7, cw = cos(w), sw = sin(w), put = (a: number, b: number): number => y.put(CLAY, T.x + a * cw, top + 1.35 + b, T.z + a * sw, [-sw, 0, cw], a, b), mid = put(0, 0.03), ids = fish.map(([a, b]) => put(a, b));
  for (let k = 0; k < ids.length; k++) m.face(mid, ids[k], ids[(k + 1) % ids.length]); { const a = put(-1.0, 0.04), b = put(-1.42, 0.30), c = put(-1.30, 0.02), e = put(-1.40, -0.22); m.face(a, b, c); m.face(a, c, e); }
  // (Its eye is a bright plate: now and then it throws the sun at somebody a long way out.)
  { m.sheet = 0; const rim = [[-0.10, -0.13], [0.08, -0.15], [0.13, 0.03], [0.04, 0.15], [-0.12, 0.12]].map(([u, v]) => { const k = y.put(MIRROR, T.x, top + 1.40, T.z, UP, 0, 0); m.on.set([u, v, WHOLE, 2], k * 4); return k; }); for (let k = 1; k < 4; k++) m.tri(rim[0], rim[k], rim[k + 1]); }
  y.out(); yield;
}

/** The stair of stone along the inside of the walls, flight after flight, with a landing in each corner. */
export function* stair(y: VillageSlip): Generator<void> {
  const { m } = y, I = T.in, S = I - STAIR.wide, W = STAIR.wide / 2, N = 12, run = 2 * S / N, up = STAIR.rise / N, d = diceOf(y); m.sheet = BLOCKWORK + WITHIN; y.whole();
  /** Along each wall in turn: where a flight is at a share of its way, and which way that lies. */
  const along = (k: number, q: number, off = I - W): readonly [number, number, number] => { const u = -S + q * 2 * S; return k === 0 || k === 4 ? [u, off, 0] : k === 1 ? [off, -u, PI / 2] : k === 2 ? [-u, -off, 0] : [-off, u, PI / 2]; };
  for (let k = 0; k < 5; k++) {
    const many = k < 4 ? N : Math.round(LAST / run);
    for (let i = 0; i < many; i++) {
      if (late()) yield* rest();
      const [a, b, turn] = along(k, (i + 0.5) / N), high = LANDINGS[k] + (i + 1) * up, deep = k === 0 ? (high - LANE) / 2 + 0.1 : up / 2 + 0.09;
      // (Hollow in their middle from all the feet; and none quite like the next one.)
      y.slab(T.x + a, high - deep, T.z + b, run / 2 + 0.02, deep, W - 0.02 * d(i, k), turn, 0, k === 0 ? 0b011111 : 0b111111);
    }
    yield;
    if (k < 4) { const c = I - W, [a, b] = [[c, c], [c, -c], [-c, -c], [-c, c]][k]; y.slab(T.x + a, LANDINGS[k + 1] - 0.14, T.z + b, W, 0.14, W, 0, 0); }
  }
  // A rope runs along the wall for one's hand.
  m.sheet = WITHIN; m.age = 0.6;
  for (let k = 0; k < 4; k++) { const p = along(k, 0.02, I - 0.07), q = along(k, 0.98, I - 0.07); y.rope([T.x + p[0], LANDINGS[k] + 0.95, T.z + p[1]], [T.x + q[0], LANDINGS[k + 1] + 0.95, T.z + q[1]], 0.10, 0.018, 0); }
  y.out(); yield;
}

/** Up there: the floor of boards round its hole, the frame that carries the bell, its wheel and the rope that hangs down through the whole tower. */
export function* belfry(y: VillageSlip): Generator<void> {
  const { m, detail } = y, fine = detail === 2, d = diceOf(y), I = T.in, S = I - STAIR.wide, top = T.bell, H = HATCH; m.sheet = 0;
  if (fine) {
    // (Boards from wall to wall; along the last flight of the stair there are none.)
    const N = 18, wide = 2 * I / N; for (let k = 0; k < N; k++) {
      if (late()) yield* rest();
      const z = T.z - I + (k + 0.5) * wide, b = z - T.z, parts: [number, number][] = b > S + 0.02 ? [[-S + LAST, I]] : abs(b) < H ? [[-I, -H], [H, I]] : [[-I, I]]; m.age = 0.45 + 0.4 * d(k, 60);
      for (const [p, q] of parts) y.board([T.x + p, top - 0.03, z], [T.x + q, top - 0.03 + 0.01 * d(k, 61), z], UP, wide - 0.014, 0.055, d(k, 62), 0, false);
      if (k % 6 === 5) yield;
    }
  } else y.slab(T.x, top - 0.05, T.z, I, 0.05, I, 0, 0, 0b100001);
  m.age = 0.6; for (const e of fine ? [-1.85, -H - 0.12, H + 0.12, 1.35] : []) y.stick(WOOD, [T.x - I, top - 0.20, T.z + e], [T.x + I, top - 0.20, T.z + e], UP, 0.20, 0.26);
  yield;
  // The frame: two pairs of legs and a tie, and the beam it swings from.
  const h = top + 2.75, legs = 1.05, half = 1.30; m.age = 0.7;
  for (const e of [-1, 1]) { for (const s of [-1, 1]) y.stick(WOOD, [T.x + s * half, top, T.z + e * legs], [T.x + s * 0.12, h, T.z + e * legs], [0, 0, 1], 0.17, 0.17); if (fine) y.stick(WOOD, [T.x - 0.9, top + 0.9, T.z + e * legs], [T.x + 0.9, top + 0.9, T.z + e * legs], UP, 0.12, 0.15); }
  y.stick(WOOD, [T.x, h - 0.02, T.z - legs - 0.2], [T.x, h - 0.02, T.z + legs + 0.2], UP, 0.24, 0.30);
  yield;
  // The bell itself, green, with bands round its mouth and its shoulder; it hangs a little askew.
  m.sheet = COPPER; m.age = 0.45; const hang: Spot = [T.x + 0.03, h - 0.16, T.z], low: Spot = [T.x + 0.12, h - 2.2, T.z + 0.03], form: [number, number][] = [[0.02, 0.14], [0.22, 0.16], [0.26, 0.38], [0.34, 0.50], [0.42, 0.51], [0.44, 0.49], [0.80, 0.53], [1.10, 0.61], [1.30, 0.72], [1.42, 0.86], [1.50, 0.93], [1.55, 0.92], [1.54, 0.84], [1.30, 0.66], [0.50, 0.44], [0.32, 0.02]];
  y.turned(CLAY, hang, low, fine ? form : form.filter((_, k) => [0, 2, 3, 7, 10, 15].includes(k)), fine ? 26 : 10, 0.25);
  if (!fine) { y.rows(); yield; return; }
  m.sheet = 0; m.age = 0.8; { const from = m.points; y.round(HARD, [[hang[0] + 0.03, h - 0.7, T.z], [hang[0] + 0.08, h - 1.75, T.z + 0.02]], (k) => k ? 0.10 : 0.035, 7); y.metal(from, IRON); }
  // The wheel on the end of its beam, and the rope.
  m.age = 0.6; const wx = T.x, wz = T.z + 0.62, c: Spot = [wx, h, wz]; y.hoop(WOOD, c, [1, 0, 0], UP, 0.86, 0.09, 0.07, 22); for (let k = 0; k < 6; k++) { const a = k / 6 * 2 * PI + 0.2; y.stick(WOOD, c, [wx + cos(a) * 0.84, h + sin(a) * 0.84, wz], [0, 0, 1], 0.05, 0.05); }
  y.rope([T.x + 0.48, h - 0.70, wz - 0.05], [T.x + 0.42, top + 0.02, T.z + 0.42], 0, 0.018, 0.02); m.sheet = WITHIN; y.rope([T.x + 0.42, top + 0.02, T.z + 0.42], [T.x + 0.25, LANE + 1.05, T.z + 0.18], 0, 0.018, 0.05, 6);
  y.out(); yield;
}

/** The clock of the tides on the side of the sea: a plate of copper with twelve studs, waves laid into it where the water is high, and one hand. */
export function* clock(y: VillageSlip): Generator<void> {
  const { m, detail, of } = y, fine = detail === 2, z = T.z - OUTER - 0.05, c: Spot = [T.x, CLOCK.y, z], R = CLOCK.r; y.whole();
  y.hoop(CLAY, [c[0], c[1], z + 0.02], [1, 0, 0], UP, R + 0.12, 0.26, 0.16, fine ? 28 : 12);
  m.sheet = COPPER; m.age = 0.5; const n: Spot = [0, 0, -1], mid = y.put(CLAY, ...c, n, 0, 0, WHOLE, 1, 0.25), N = fine ? 28 : 12, rim = Array.from({ length: N }, (_, k) => { const a = k / N * 2 * PI; return y.put(CLAY, c[0] + cos(a) * (R + 0.02), c[1] + sin(a) * (R + 0.02), z, n, cos(a) * R, sin(a) * R, WHOLE, 1, 0.1); }); for (let k = 0; k < N; k++) m.face(mid, rim[k], rim[(k + 1) % N]);
  // (Seen from the sea its own right lies on one's left. An hour's angle is counted from the top, to the right for whoever reads it, also where the village lies as in a mirror.)
  const side = of.mirror ? -1 : 1, at = (hour: number, r: number, out = 0.03): Spot => { const a = hour / 6 * PI; return [c[0] - side * sin(a) * r, c[1] + cos(a) * r, z - out]; };
  if (fine) {
    y.whole(); for (let k = 0; k < 12; k++) { const p = at(k, R - 0.16); y.slab(p[0], p[1], p[2], k % 3 ? 0.045 : 0.075, k % 3 ? 0.045 : 0.075, 0.03); }
    yield;
    // Three rows of waves from when it covers the lanes until it lets go of them.
    m.sheet = 0; m.age = 0.15; const from = m.points; for (const [r, a, b] of [[0.92, 10.9, 15.4], [0.72, 11.6, 14.9], [0.52, 12.3, 14.4]] as const) { const many = Math.round((b - a) * 9 * r); y.beam(HARD, Array.from({ length: many + 1 }, (_, k): Spot => at(a + (b - a) * k / many, r + 0.035 * sin(k * 1.55))), () => n, 0.035, 0.03, [false, true, true]); } y.metal(from, [0.125, 0.625]);
  }
  // The hand, which the picture turns (see stuff.ts): a sickle at its end.
  const hand = [[-0.045, -0.30], [0.045, -0.30], [0.035, 0.55], [-0.035, 0.55], [0.13, 0.70], [-0.13, 0.70], [0.10, 0.92], [-0.02, 1.16], [0.0, 0.84]];
  m.sheet = HAND; const ids = hand.map(([u, v]) => { const k = y.put(BIRD, c[0], c[1], z - 0.09, n, 0, 0); m.on.set([u, v, 0, 1], k * 4); return k; });
  for (const [a, b, e] of [[0, 1, 2], [0, 2, 3], [3, 2, 4], [3, 4, 5], [5, 4, 8], [4, 6, 8], [6, 7, 8]]) m.tri(ids[a], ids[b], ids[e]);
  y.out(); yield;
}

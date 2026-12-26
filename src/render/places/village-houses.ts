// What the sea has left of the houses besides their walls: chimneys, some rafters with a few slates on them, a door that still hangs, hearths, tables of stone and shards; and the
// stones that have come down from every gap in a wall.
import { inHouse, longOf, THICK, wayOf, type House } from "../../world/village-form";
import { late, rest } from "../../world/steps";
import { noise, rand2 } from "../../world/noise";
import { SMALL } from "./cave-stores";
import { CLAY } from "./cave-stone.glsl";
import { HARD, WHOLE, WOOD } from "./mould";
import { IRON } from "./goods";
import type { Spot, VillageSlip } from "./village-slip";

const { cos, floor, max, min, sin } = Math, UP: Spot = [0, 1, 0];
/** A spot of a house: along its ridge, up, across. */
const spotIn = (h: House, u: number, y: number, v: number): Spot => { const [x, z] = inHouse(h, u, v); return [x, y, z]; };

/** A chimney of stone on one of its ends, with a cap of slabs. */
function* chimney(y: VillageSlip, h: House, k: number): Generator<void> {
  if (!h.hearth) return;
  const fine = y.detail === 2, u = h.hearth * (h.hx + THICK), top = h.ridge + 1.25 - 0.8 * rand2(k, y.of.village.n, 571), a = 0.46, b = 0.62, c = cos(h.turn), s = sin(h.turn), at = (e: number, q: number, g: number): Spot => spotIn(h, u + e * a, q, g * b), foot = h.ridge - 1.6; y.rows(0.5);
  for (const [e0, g0, e1, g1, n, wide] of [[-1, -1, 1, -1, [s, 0, -c], 2 * a], [1, -1, 1, 1, [c, 0, s], 2 * b], [1, 1, -1, 1, [-s, 0, c], 2 * a], [-1, 1, -1, -1, [-c, 0, -s], 2 * b]] as const) y.quad(CLAY, at(e0, foot, g0), at(e1, foot, g1), at(e1, top, g1), at(e0, top, g0), n, wide, top - foot, e0 + g0 * 3 + k, foot + 1.2);
  y.whole(); const [x, z] = inHouse(h, u, 0); y.slab(x, top + 0.05, z, a + 0.09, 0.07, b + 0.09, h.turn); if (fine && k % 3 === 0) for (const g of [-0.3, 0.3]) { const [px, , pz] = spotIn(h, u, 0, g); y.turned(CLAY, [px, top + 0.1, pz], [px, top + 1, pz], [[0, 0.15], [0.34, 0.12], [0.36, 0.15], [0.42, 0.14], [0.42, 0.09], [0.1, 0.09]], 7); }
  y.out(); yield;
}
/** What of a roof there is: rafters from the walls to where the ridge was, some broken, and on one side a patch of slates. */
function* roof(y: VillageSlip, h: House, k: number): Generator<void> {
  if (!h.roof) return;
  const { m, detail } = y, fine = detail === 2, d = (a: number, b: number): number => rand2(a, b, 572 + k * 7 + y.of.village.n), eaves = h.eaves + 0.05, half = h.hz + THICK, rise = h.ridge - 0.25 - eaves, many = floor(2 * h.hx / 0.95); m.sheet = 0;
  const at = (u: number, q: number, e: number, off = 0): Spot => spotIn(h, u, eaves + rise * q + off, e * half * (1 - q)), from = h.hearth > 0 ? 0 : 0.35, to = h.hearth > 0 ? 0.65 : 1; // (it has held longest beside the chimney)
  for (let i = 0; i <= many; i++) {
    if (late()) yield* rest();
    const t = i / many, u = -h.hx + 0.15 + t * (2 * h.hx - 0.3), here = h.hearth > 0 ? 1 - t : t; m.age = 0.5 + 0.4 * d(i, 1);
    for (const e of [-1, 1]) { if (here > 0.75 && d(i, 2 + e) > 0.25 || !fine && i % 2) continue; const end = d(i, 5 + e) < 0.35 + 0.5 * here ? 0.35 + 0.4 * d(i, 8 + e) : 1; y.stick(WOOD, at(u, -0.06, e), at(u + 0.05 * (d(i, 11 + e) - 0.5), end, e), UP, fine ? 0.10 : 0.14, 0.15, end < 1 ? 0.4 : 0); }
  }
  m.age = 0.6; y.beam(WOOD, [0, 0.33, 0.66, 1].map((t): Spot => at((-h.hx + 2 * h.hx * (from + (to - from) * t)) , 1, 0, -0.03 - 0.10 * sin(t * 3))), () => UP, 0.13, 0.17, undefined, (q) => q === (h.hearth > 0 ? 3 : 0) ? -0.05 : WHOLE);
  yield;
  if (fine) for (const e of [-1, 1]) for (const q of [0.25, 0.5, 0.75]) { const a = -h.hx + 2 * h.hx * (from + 0.06 * d(q * 100, 20 + e)), b = -h.hx + 2 * h.hx * (from + (to - from) * (0.55 + 0.4 * d(q * 100, 22 + e))); m.age = 0.65; y.stick(WOOD, at(a, q, e, 0.09), at(b, q, e, 0.09), UP, 0.09, 0.05); }
  // Slates: each row over the one below it, ragged where they have slid off.
  if (h.roof > 1) {
    const e = 1, rows = fine ? 11 : 3, across = fine ? 9 : 2, a0 = -h.hx + 2 * h.hx * from, wide = 2 * h.hx * (to - from) * 0.72, s = sin(h.turn), c = cos(h.turn), slope = rise / half; y.whole();
    for (let j = 0; j < rows; j++) for (let i = 0; i < across; i++) {
      if (late()) yield* rest();
      const t = (i + 0.5) / across, q = (j + 0.5) / rows, reach = 0.95 - 0.5 * q + 0.5 * noise(q * 3 + k, 3, 573) - 0.12 * d(i, j + 40); if ((h.hearth > 0 ? 1 - t : t) < 1 - reach || d(i, j + 60) < 0.07) continue;
      const u0 = a0 + wide * i / across + (j & 1) * wide / across * 0.5, u1 = u0 + wide / across * 0.97, q0 = j / rows - 0.02, q1 = (j + 1.35) / rows, tilt = 0.03 * d(i, j + 80), n: Spot = [-s * slope * e, 1, c * slope * e].map((v) => v / Math.hypot(slope, 1)) as unknown as Spot;
      y.quad(CLAY, at(u0, q0, e, 0.17 + tilt), at(u1, q0, e, 0.17 + tilt), at(u1, q1, e, 0.14), at(u0, q1, e, 0.14), n, u1 - u0, 0.5, i * 1.7 + j, j * 0.9 + 60);
      if (fine) y.quad(CLAY, at(u0, q0, e, 0.13), at(u1, q0, e, 0.13), at(u1, q0, e, 0.17 + tilt), at(u0, q0, e, 0.17 + tilt), [-s * e, -0.2, c * e], u1 - u0, 0.04, i, j);
    }
    y.rows();
  }
  yield;
}
/** What somebody left who had to go in one night. */
function* left(y: VillageSlip, h: House, k: number): Generator<void> {
  const { m, of } = y, d = (a: number): number => rand2(k, a, 574 + of.village.n), at = (u: number, v: number): Spot => { const [x, z] = inHouse(h, u, v); return [x, of.land(x, z), z]; };
  // The hearth: two cheeks and a lintel under the chimney, black inside.
  if (h.hearth) { const u = h.hearth * (h.hx - 0.34); y.whole(); for (const v of [-0.85, 0.85]) { const p = at(u, v); y.slab(p[0], p[1] + 0.55, p[2], 0.34, 0.65, 0.16, h.turn); } const p = at(u + h.hearth * 0.02, 0); y.slab(p[0], p[1] + 1.32, p[2], 0.38, 0.15, 1.12, h.turn); y.slab(p[0], p[1] + 0.04, p[2], 0.44, 0.07, 0.70, h.turn, 0, 0b011111); y.rows(0.3); }
  if (late()) yield* rest();
  // A table of slate, or a bench along the wall.
  y.whole(); { const p = at(h.hearth * -0.6 + 0.8 * d(1), 0.9 - 1.6 * d(2)), t = h.turn + 0.5 * d(3); if (k % 3 !== 1) { y.slab(p[0], p[1] + 0.70, p[2], 0.85, 0.05, 0.45, t, 0.06 * (d(4) - 0.5)); y.slab(p[0], p[1] + 0.30, p[2], 0.20, 0.36, 0.30, t, 0, 0b011110); } else { const q = at(0.4, h.hz - 0.3); y.slab(q[0], q[1] + 0.40, q[2], 1.1, 0.05, 0.24, h.turn); y.slab(q[0], q[1] + 0.16, q[2], 0.9, 0.2, 0.14, h.turn, 0, 0b011110); } }
  y.rows(); m.sheet = 0;
  // Beams that have come down, one end still on the wall.
  if (k % 2) { m.age = 0.75; const a = at(-h.hx * 0.5, -h.hz + 0.1), b = at(h.hx * (0.1 + 0.3 * d(5)), h.hz * 0.6); y.stick(WOOD, [a[0], a[1] + 1.9, a[2]], [b[0], b[1] + 0.05, b[2]], UP, 0.16, 0.18); const c = at(h.hx * 0.7, -h.hz * 0.4), e = at(-h.hx * 0.1, h.hz * 0.2); y.stick(WOOD, [c[0], c[1] + 0.07, c[2]], [e[0], e[1] + 0.09, e[2]], UP, 0.15, 0.15, 0.3); }
  yield;
  // A door that still hangs in one hinge.
  if (k === 1 || k === 4 || k === 9) {
    const w = h.walls.find((q) => q.gaps.some((g) => g.half === 0.58))!, g = w.gaps.find((q) => q.half === 0.58)!, { ux, uz } = wayOf(w), a = 1.05, c = cos(a), s = sin(a), e = w.inner, hx = w.ax + ux * (g.at - g.half + 0.06), hz = w.az + uz * (g.at - g.half + 0.06), dx = ux * c + e * uz * s, dz = uz * c - e * ux * s, foot = of.land(hx, hz);
    m.age = 0.85; for (let i = 0; i < 6; i++) { const u = 0.09 + i * 0.178, high = 2.05 - 0.35 * d(20 + i) * (i > 3 ? 2 : 0.4); y.board([hx + dx * u, foot + 0.04, hz + dz * u], [hx + dx * u, foot + high, hz + dz * u], [dz, 0, -dx], 0.166, 0.045, d(30 + i), 0.35); }
    for (const q of [0.45, 1.5]) y.stick(WOOD, [hx + dx * 0.03 + dz * 0.045, foot + q, hz + dz * 0.03 - dx * 0.045], [hx + dx * 1.02 + dz * 0.045, foot + q, hz + dz * 1.02 - dx * 0.045], UP, 0.05, 0.13);
    m.age = 0.95; const from = m.points; for (const q of [0.45, 1.5]) y.stick(HARD, [hx - dz * 0.03, foot + q, hz + dx * 0.03], [hx + dx * 0.55 - dz * 0.03, foot + q, hz + dz * 0.55 + dx * 0.03], UP, 0.015, 0.06); y.metal(from, IRON);
  }
  // Jars against the wall, as they were put there.
  m.sheet = 0; m.age = 0.55; const many = k % 4 === 2 ? 3 : k % 4 === 0 ? 1 : 0; for (let i = 0; i < many; i++) { if (late()) yield* rest(); const p = at(h.hx - 0.4 - i * 0.36, -h.hz + 0.3 + 0.08 * d(40 + i)), big = 2.0 + 0.9 * d(44 + i); y.turned(CLAY, [p[0], p[1] - 0.06, p[2]], [p[0] + 0.05 * (d(48 + i) - 0.5), p[1] + 1, p[2]], SMALL.filter((_, i) => i !== 1 && i !== 9).map(([r, q]) => [q * big, r * big]), 8); }
  yield;
}
/** Under every gap in a wall lies what is missing there. */
export function* rubble(y: VillageSlip): Generator<void> {
  const { of } = y; y.whole(); let n = 0;
  for (const w of of.village.walls) {
    if (w.of === "church" || w.of === "tower") continue;
    const { ux, uz } = wayOf(w), long = longOf(w);
    for (const [at, half, to] of w.bites) {
      const many = min(5, 2 + floor((w.crest[0][1] - to) * 1.1));
      for (let k = 0; k < many; k++) {
        if (late()) yield* rest();
        const d = (c: number): number => rand2(n * 7 + k, c, 575 + of.village.n), t = max(-0.3, min(long + 0.3, at + (d(1) - 0.5) * 1.7 * half)), off = (d(2) < 0.62 ? -w.inner : w.inner) * (w.half + 0.25 + 1.1 * d(3) ** 1.5), x = w.ax + ux * t + uz * off, z = w.az + uz * t - ux * off, s = 0.13 + 0.17 * d(4);
        y.slab(x, of.land(x, z) + s * (0.5 * d(5) - 0.1), z, s * 1.5, s * 0.8, s, d(6) * 3, 0.5 * (d(7) - 0.5), 0b011111);
      }
      n++;
    }
    if (n % 6 === 5) yield;
  }
  y.out(); yield;
}

export function* houses(y: VillageSlip): Generator<void> {
  for (const [k, h] of y.of.village.houses.entries()) { yield* chimney(y, h, k); if (y.detail) yield* roof(y, h, k); if (y.detail === 2) yield* left(y, h, k); }
  y.m.sheet = 0;
}

// Barrels and crates as large as a man's chest, for the holds of the giant and of the ship.
import { HARD, WOOD } from "./mould";
import type { Slip, Spot } from "./slip";

/** Iron on the painted sheet. */
export const IRON = [0.375, 0.625] as const;
const UP: Spot = [0, 1, 0];
/** Where one of them lies: a place over the floor, `p` along it, `h` up, `q` across; and the same for a direction. Its half sizes; and which one it is, for the grain of its wood. */
export interface Good { at(p: number, h: number, q: number): Spot; way(p: number, h: number, q: number): Spot; a: number; b: number; h: number; n: number }

export function barrel(y: Slip, { at, way: n3, n, ...c }: Good): void {
  const { m } = y;
  const R = 14, belly = [[0, 0.80], [0.25, 0.95], [0.5, 1], [0.75, 0.95], [1, 0.80]] as const, tall = 2 * c.h;
  const ring = (v: number, r: number, what: number, u0: number, uv?: readonly [number, number]): number[] => Array.from({ length: R + 1 }, (_, q) => { const t = q / R * 2 * Math.PI; return y.put(what, ...at(Math.cos(t) * r, v * tall, Math.sin(t) * r), n3(Math.cos(t), 0, Math.sin(t)), uv ? uv[0] + 0.01 * v : v * tall + u0, uv ? uv[1] + 0.001 * q : t * c.a); });
  const join = (a: number[], b: number[]): void => { for (let q = 0; q < R; q++) { m.face(a[q], a[q + 1], b[q]); m.face(a[q + 1], b[q + 1], b[q]); } };
  const rows = belly.map(([v, r]) => ring(v, r * c.a, WOOD, n * 3)); for (let q = 0; q < 4; q++) join(rows[q], rows[q + 1]);
  for (const v of [0.10, 0.30, 0.70, 0.90]) join(ring(v - 0.025, (0.80 + 0.8 * v * (1 - v)) * c.a + 0.012, HARD, 0, IRON), ring(v + 0.025, (0.80 + 0.8 * v * (1 - v)) * c.a + 0.012, HARD, 0, IRON));
  const lid = Array.from({ length: R }, (_, q) => { const t = q / R * 2 * Math.PI; return y.put(WOOD, ...at(Math.cos(t) * c.a * 0.78, tall - 0.04, Math.sin(t) * c.a * 0.78), UP, Math.cos(t) * c.a + n, Math.sin(t) * c.a); }); for (let q = 1; q < R - 1; q++) m.face(lid[0], lid[q], lid[q + 1]);
}
export function crate(y: Slip, { at, way: n3, n, ...c }: Good): void {
  const A = c.a - 0.03, B = c.b - 0.03, H = 2 * c.h - 0.03, box = (p: number, h: number, q: number): Spot => at(p * A, h * H + 0.015, q * B);
  for (const e of [-1, 1]) { y.quad(WOOD, box(-1, 0, e), box(1, 0, e), box(1, 1, e), box(-1, 1, e), n3(0, 0, e), 2 * A, H, n * 2.3); y.quad(WOOD, box(e, 0, -1), box(e, 0, 1), box(e, 1, 1), box(e, 1, -1), n3(e, 0, 0), 2 * B, H, n * 3.1); }
  y.quad(WOOD, box(-1, 1, -1), box(1, 1, -1), box(1, 1, 1), box(-1, 1, 1), UP, 2 * A, 2 * B, n * 1.3);
  for (const e of [-1, 1]) for (const g of [-1, 1]) {
    y.stick(WOOD, at(-c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, e * c.b), at(c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, e * c.b), UP, 0.05, 0.09); y.stick(WOOD, at(e * c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, -c.b), at(e * c.a, g > 0 ? 2 * c.h - 0.04 : 0.05, c.b), UP, 0.05, 0.09);
    y.stick(WOOD, at(e * c.a, 0.02, g * c.b), at(e * c.a, 2 * c.h - 0.01, g * c.b), n3(1, 0, 0), 0.075, 0.075);
  }
}

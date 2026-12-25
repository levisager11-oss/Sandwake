// What hangs in the middle of the tower's room: the sky as somebody built it from brass. A sun, arms that carry its worlds, one of them
// with two moons, wheels in wheels that turned all of it, and round it a ring with the names of the months rubbed off. It hangs askew:
// one of its rods has broken, and the outermost world lies on the floor.
import { CEILING, FOOT, STAIR, TAU } from "../../world/observatory-form";
import { TABLE } from "../../world/observatory-things";
import { rand2 } from "../../world/noise";
import { BRASS, ENAMEL, STEEL, type Spot, type WorkSlip } from "./observatory-slip";
import { HARD, WHOLE, WITHIN } from "./mould";
import { cross, unit } from "./slip";

const { cos, PI, sin } = Math, UP: Spot = [0, 1, 0];
/** Where the sun hangs, and how large the ring is. */
const SUN = 4.15, RIM = STAIR.in - 0.85;
/** The plane of the ring: it has sunk on the side where its rod is gone. */
const LEAN = 0.10, DOWN = 2.2;
const E: Spot = unit([1, -sin(DOWN) * LEAN, 0]), N: Spot = unit([sin(DOWN) * LEAN, 1, -cos(DOWN) * LEAN]), F: Spot = cross(E, N);
/** A spot in that plane: an angle, so far out, so high over it. */
const on = (a: number, r: number, up = 0): Spot => [E[0] * cos(a) * r + F[0] * sin(a) * r + N[0] * up, SUN + E[1] * cos(a) * r + F[1] * sin(a) * r + N[1] * up, E[2] * cos(a) * r + F[2] * sin(a) * r + N[2] * up];

/** A toothed wheel lying in that plane, with spokes. */
function wheel(y: WorkSlip, up: number, r: number, teeth: number, spokes: number): void {
  y.hoop(HARD, on(0, 0, up), E, F, r, 0.045, 0.022, Math.round(teeth * 0.6)); y.hoop(HARD, on(0, 0, up), E, F, 0.05, 0.05, 0.03, 8);
  for (let k = 0; k < teeth; k++) { const a = k / teeth * TAU, w = 0.35 * TAU / teeth; y.quad(HARD, on(a - w, r + 0.015, up + 0.011), on(a + w, r + 0.015, up + 0.011), on(a + w * 0.6, r + 0.045, up + 0.011), on(a - w * 0.6, r + 0.045, up + 0.011), N, 0, 0); y.quad(HARD, on(a - w, r + 0.015, up - 0.011), on(a + w, r + 0.015, up - 0.011), on(a + w * 0.6, r + 0.045, up - 0.011), on(a - w * 0.6, r + 0.045, up - 0.011), [-N[0], -N[1], -N[2]], 0, 0); }
  for (let k = 0; k < spokes; k++) { const a = k / spokes * TAU + r * 7; y.beam(HARD, [on(a, 0.06, up), on(a, r - 0.01, up)], () => N, 0.022, 0.014); }
}
/** An arm with a world at its end and a weight at the other; `at`: which way it points now. */
function arm(y: WorkSlip, up: number, at: number, long: number, back: number): void {
  y.round(HARD, [on(at + PI, back, up), on(at + PI, back * 0.4, up), on(at, long * 0.5, up), on(at, long, up)], (k) => [0.016, 0.020, 0.018, 0.012][k], 6);
  const c = on(at + PI, back, up), d = on(at + PI, back + 0.16, up); y.turned(HARD, c, d, [[0, 0.015], [0.0, 0.055], [0.06, 0.066], [0.12, 0.055], [0.15, 0.02], [0.16, 0.002]], 9, 0.5);
}

export function* orrery(y: WorkSlip): Generator<void> {
  const { m, detail } = y; if (detail < 2) return;
  m.sheet = WITHIN; m.age = 0.12;
  let from = m.points; const seal = (of: readonly [number, number]): void => { y.metal(from, of); from = m.points; };
  // The rod it hangs from, in a rose of brass on the ceiling, and the sun: a ball with a crown of rays.
  y.turned(HARD, [0, CEILING - 0.34, 0], [0, SUN, 0], [[-0.02, 0.30], [0.03, 0.29], [0.06, 0.16], [0.16, 0.07], [0.22, 0.045], [1.4, 0.030], [1.44, 0.055], [1.52, 0.055], [1.56, 0.030], [3.15, 0.030], [3.2, 0.05]], 10, 0.4); yield;
  y.ball(HARD, [0, SUN, 0], 0.27, 18, 1); yield;
  for (let k = 0; k < 16; k++) { const a = k / 16 * TAU, long = k % 2 ? 0.40 : 0.50, w = 0.035; const p = y.put(HARD, ...on(a - w * 3, 0.265, 0.006), N, 0, 0, WHOLE, 1, 1), q = y.put(HARD, ...on(a + w * 3, 0.265, 0.006), N, 0, 0, WHOLE, 1, 1), t = y.put(HARD, ...on(a, long, 0), N, 0, 0, WHOLE, 1, 1), D: Spot = [-N[0], -N[1], -N[2]], p1 = y.put(HARD, ...on(a - w * 3, 0.265, -0.006), D, 0, 0, WHOLE, 1, 1), q1 = y.put(HARD, ...on(a + w * 3, 0.265, -0.006), D, 0, 0, WHOLE, 1, 1), t1 = y.put(HARD, ...on(a, long, 0), D, 0, 0, WHOLE, 1, 1); m.face(p, q, t); m.face(p1, q1, t1); }
  seal(BRASS); yield;
  // The wheels over it, the largest below, on their common shaft; small ones run in them.
  for (const [k, [up, r, teeth]] of ([[0.46, 0.52, 60], [0.55, 0.42, 48], [0.64, 0.33, 38], [0.73, 0.25, 30]] as const).entries()) { wheel(y, up, r, teeth, 4 + k % 2); const a = 1.1 + k * 1.7, c = r + 0.12; const p = on(a, c, up); y.hoop(HARD, p, E, F, 0.07, 0.05, 0.026, 12); y.round(HARD, [on(a, c, up - 0.05), on(a, c, 0.84)], () => 0.009, 4); seal(BRASS); yield; }
  y.hoop(HARD, on(0, 0, 0.84), E, F, 0.60, 0.05, 0.02, 24); for (let k = 0; k < 3; k++) y.beam(HARD, [on(k / 3 * TAU, 0.03, 0.84), on(k / 3 * TAU, 0.6, 0.84)], () => N, 0.03, 0.016); seal(BRASS); yield;
  // Its worlds: small and scorched, pale, ours with two moons, one with a ring.
  const worlds = [{ up: 0.10, at: 0.7, long: 0.86, back: 0.42, r: 0.062, of: STEEL }, { up: 0.22, at: 3.6, long: 1.28, back: 0.55, r: 0.095, of: ENAMEL }, { up: 0.34, at: 5.35, long: 1.86, back: 0.72, r: 0.120, of: ENAMEL }, { up: -0.14, at: 2.3, long: 2.42, back: 0.90, r: 0.155, of: BRASS }] as const;
  for (const [n, w] of worlds.entries()) {
    m.age = 0.12; arm(y, w.up, w.at, w.long, w.back); y.round(HARD, [on(w.at, w.long, w.up - 0.02), on(w.at, w.long, w.up + 0.10)], () => 0.010, 5); seal(BRASS);
    const c = on(w.at, w.long, w.up + 0.10 + w.r); m.age = n === 0 ? 0.6 : 0.35; y.ball(HARD, c, w.r, 12, 0.4); seal(w.of);
    m.age = 0.12;
    if (n === 2) for (const [q, lean, turn, big] of [[0.30, 0.44, 0.6, 0.038], [0.42, -0.72, 2.6, 0.022]] as const) { const e: Spot = unit([1, lean, 0]), f = cross([0, 0, 1], e), g: Spot = [0, 0, 1]; void f; y.hoop(HARD, c, e, g, q, 0.007, 0.009, 24); y.ball(HARD, [c[0] + (e[0] * cos(turn)) * q, c[1] + e[1] * cos(turn) * q, c[2] + sin(turn) * q], big, 8, 1); }
    if (n === 3) y.hoop(HARD, c, unit([1, 0.3, 0.1]), unit([-0.1, 0.05, 1]), w.r * 1.75, 0.06, 0.006, 26);
    seal(BRASS); yield;
  }
  // The ring round all of it, its degrees, and the rods that hold it; where the fourth was hooked in, its end hangs loose.
  y.hoop(HARD, on(0, 0), E, F, RIM, 0.10, 0.020, 64); y.hoop(HARD, on(0, 0, 0.03), E, F, RIM + 0.05, 0.012, 0.07, 64); yield;
  for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, w = 0.0016, l = k % 6 ? 0.03 : 0.065; m.age = 0.5; y.quad(HARD, on(a - w, RIM - 0.045, -0.0125), on(a + w, RIM - 0.045, -0.0125), on(a + w, RIM - 0.045 + l, -0.0125), on(a - w, RIM - 0.045 + l, -0.0125), [-N[0], -N[1], -N[2]], 0, 0); if (k % 24 === 23) yield; }
  seal(STEEL); m.age = 0.2;
  for (const k of [0, 1, 2, 3]) { const a = DOWN + k * PI / 2, foot = on(-a, RIM, 0.04), head: Spot = [foot[0] * 0.55, CEILING - 0.02, foot[2] * 0.55]; if (k) y.round(HARD, [foot, head], () => 0.008, 4); else y.round(HARD, [head, [head[0] * 1.02, head[1] - 1.5, head[2] * 1.02], [head[0] * 1.02 + 0.10, head[1] - 1.72, head[2] * 1.02], [head[0] * 1.02 + 0.03, head[1] - 1.80, head[2] * 1.02 + 0.02]], () => 0.008, 4); }
  for (let k = 0; k < 4; k++) { const a = k * PI / 2 + 0.5; y.beam(HARD, [on(a, 0.60, 0.84), on(a, RIM * 0.72, 0.42), on(a, RIM - 0.04, 0.03)], () => N, 0.022, 0.014); } seal(BRASS); yield;
  // What came down: the farthest world, dented, with a piece of its arm.
  const x = 1.95, z = 1.45; m.age = 0.25; y.ball(HARD, [x, FOOT + 0.178, z], 0.185, 14, 0.5); y.round(HARD, [[x + 0.1, FOOT + 0.30, z + 0.06], [x + 0.62, FOOT + 0.14, z + 0.42], [x + 1.18, FOOT + 0.016, z + 0.66]], () => 0.014, 6); y.hoop(HARD, [x - 0.7, FOOT + 0.012, z + 0.75], [1, 0, 0], [0, 0, 1], 0.27, 0.012, 0.012, 22, 0.3, 5.9); seal(BRASS); yield;
  void TABLE; void rand2; void UP;
}

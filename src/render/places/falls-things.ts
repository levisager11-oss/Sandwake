// What people have left behind the waterfall: a basin cut from one stone, into which a thread of water runs; the place of a fire; and in
// the small room a slab on two stones, on which whoever came by has laid down something that was dear to them.
import { TABLE, type FallsPlace } from "../../world/falls";
import { ROOM } from "../../world/falls-form";
import { rand2 } from "../../world/noise";
import { CELLS } from "../craft/cells";
import { aim, frame, type Frame } from "../craft/frame";
import { bar } from "../craft/parts";
import { stone } from "./cave";
import { BOWL, jar, SMALL } from "./cave-stores";
import { CLAY, ROCK } from "./cave-stone.glsl";
import { carry, CLOTH, RED, SAND, WHOLE, WITHIN, WOOD, type Mould, type Point } from "./mould";
import { at, board, coil, flask, goggles, hard, line, within } from "./things";
import { FLOOR } from "./cave-stone.glsl";

const { abs, cos, max, PI, sin } = Math, TAU = PI * 2;

/** A basin on a stout foot, all of one stone, with a row of birds cut round it: radius and height of its outline. */
function basin(m: Mould, f: Frame): void {
  const line_ = [[0.36, -0.10], [0.37, 0.05], [0.31, 0.12], [0.29, 0.30], [0.36, 0.42], [0.50, 0.52], [0.565, 0.60], [0.572, 0.745], [0.560, 0.775], [0.52, 0.785], [0.475, 0.77], [0.44, 0.70], [0.34, 0.60], [0.18, 0.55], [0.01, 0.54]] as const, N = line_.length - 1;
  m.sheet = WITHIN + RED; m.age = 0.5;
  m.net(48, N, ROCK, (u, v, p) => {
    const k = Math.round(v * N), a = u * TAU, [r0, y] = line_[k], band = k === 6 || k === 7 ? 1 : 0, carved = band * 0.016 * (sin(a * 12) > 0.1 ? 1 : 0) * (k === 6 ? 1 : 0.4), r = r0 * (1 + 0.022 * sin(a * 3 + 1) + 0.012 * sin(a * 7)) - carved;
    p.x = cos(a) * r; p.y = y + 0.012 * sin(a * 2 + 2) * (k > 5 ? 1 : 0); p.z = sin(a) * r; p.u = y * 1.5 + 3; p.v = 0.9; p.shade = k > 10 ? 0.8 : 1; p.worn = 0.5; carry(p, f);
  });
}

/** A bird as somebody has carved it from a piece of wood in an evening: round, its head turned, no legs. */
function carved(m: Mould, f: Frame, big: number, dice: number): void {
  m.sheet = WITHIN; m.age = 0.25 + 0.5 * dice;
  m.net(9, 10, WOOD, (u, v, p) => {
    // (From its bill over the head and the breast to the tail.)
    const a = u * TAU, t = v, body = 0.36 * Math.sqrt(max(0, 1 - ((t - 0.52) / 0.34) ** 2)), head = 0.20 * Math.sqrt(max(0, 1 - ((t - 0.20) / 0.115) ** 2)), bill = 0.05 * max(0, 1 - abs(t - 0.06) / 0.07), tail = t > 0.72 ? 0.10 * (1 - (t - 0.72) * 1.6) : 0, r = max(body, head, bill, tail) * big, high = (0.30 * Math.exp(-(((t - 0.18) / 0.15) ** 2)) + 0.12 * max(0, t - 0.75)) * big;
    p.x = cos(a) * r * (t > 0.72 ? 1.5 : 1); p.y = sin(a) * r * (t > 0.72 ? 0.45 : 0.95) + high + 0.27 * big; p.z = (t - 0.5) * 1.5 * big; p.u = p.z + dice * 5; p.v = u * 0.2 + dice; p.worn = 0; carry(p, f);
  });
}
/** A flat stone, or a clay lamp with its spout black from the flame. */
function lamp(m: Mould, f: Frame, dice: number): void {
  m.sheet = WITHIN; m.age = 0.5;
  m.net(12, 6, CLAY, (u, v, p) => {
    const a = u * TAU, [r, y] = [[0.012, 0], [0.036, 0.004], [0.050, 0.020], [0.044, 0.034], [0.024, 0.036], [0.020, 0.024], [0.004, 0.018]][Math.round(v * 6)], spout = Math.exp(-((((a - 0.0001 + PI) % TAU - PI) / 0.34) ** 2)) * (v > 0.25 && v < 0.8 ? 1 : 0.2);
    p.x = cos(a) * (r + 0.034 * spout); p.y = y + 0.006 * spout; p.z = sin(a) * r; p.u = u * 0.3 + dice; p.v = 0.15 + 0.1 * v; p.shade = v > 0.8 ? 0.4 : 1 - 0.6 * spout; carry(p, f);
  });
}
/** Beads on a string, laid down in a heap that has slid. */
function beads(m: Mould, f: Frame, many: number, dice: number): void {
  m.sheet = WITHIN; m.age = 0.15;
  for (let k = 0; k < many; k++) { const a = k / many * TAU * 1.12, r = 0.055 + 0.016 * sin(a * 3 + dice * 9), big = 0.0062 + 0.003 * rand2(k, 5, 1033); hard(m, within(f, at(cos(a) * r, big, sin(a) * r * 1.4)), k % 5 === 2 ? "enamel" : k % 3 ? "horn" : "bronze", (s) => { const g = frame(); aim(g, 0, 0, -big, 0, 0, big, 0, 1, 0); s.place(g).turned([{ x: 0, r: big * 0.5 }, { x: big, r: big }, { x: big * 2, r: big * 0.5 }], 6); }); }
}
/** A piece of cloth tied to the cord, that hangs down and moves a little in the draught. */
function strip(m: Mould, x: number, y: number, z: number, way: number, long: number, wide: number, dice: number): void {
  m.age = 0.35 + 0.5 * dice;
  const c = cos(way), s = sin(way);
  m.net(3, 7, CLOTH, (u, v, p) => { const e = (u - 0.5) * wide * (v < 0.1 ? 0.35 : 1 - 0.15 * v), fold = 0.018 * sin(u * 7 + dice * 9 + v * 3) * v; p.x = x + c * e - s * fold; p.y = y - v * long; p.z = z + s * e + c * fold; p.u = 0.08 + 0.7 * dice + u * 0.03; p.v = 0.05 + 0.8 * ((dice * 7.3) % 1) + v * 0.06; p.sway = 0.16 * v; p.left = Math.min(1 - v + 0.05 * sin(u * 19 + dice * 30), 0.4) * long; p.shade = 0.92; });
}

/** In small steps. Its light is still to come (see `lit` in cave.ts). */
export function* things(m: Mould, p: FallsPlace): Generator<void> {
  const on = (x: number, z: number): number => m.ground(x, z), d = (n: number): number => rand2(n, 9, Math.floor(p.seed * 9973)), { basin: b, table: t, fire } = p;
  m.fine = true;
  basin(m, at(b.x, on(b.x, b.z), b.z)); yield;

  // The fire: stones in a ring, black on the inside, and what is left of the last wood.
  m.sheet = WITHIN + RED;
  for (let k = 0; k < 9; k++) { const a = (k + 0.3 * d(k)) / 9 * TAU, r = 0.46 + 0.05 * d(k + 10), x = fire.x + cos(a) * r, z = fire.z + sin(a) * r, big = 0.10 + 0.05 * d(k + 20); m.sheet = WITHIN + RED; m.age = 0.5; stone(m, x, on(x, z) + big * 0.35, z, big * 1.15, big * 0.8, big, a + d(k + 30), k + 70, true); yield; }
  { const N = 14, ids: number[][] = []; m.sheet = WITHIN; for (const [r, open] of [[0, 0.04], [0.30, 0.06], [0.46, 0.16], [0.75, 1]] as const) { const ring: number[] = []; for (let k = 0; k < N; k++) { const x = fire.x + cos(k / N * TAU) * r, z = fire.z + sin(k / N * TAU) * r; m.age = open / 2; ring.push(m.put({ x, y: on(x, z) + 0.014 + 0.03 * max(0, 1 - r * 2.4), z, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: WHOLE, sway: 0, shade: 1, worn: 0 }, SAND, [x, z, WHOLE, FLOOR])); } ids.push(ring); }
    for (let q = 0; q < 3; q++) for (let k = 0; k < N; k++) { const n = (k + 1) % N; m.tri(ids[q][k], ids[q + 1][n], ids[q + 1][k]); m.tri(ids[q][k], ids[q][n], ids[q + 1][n]); } }
  for (let k = 0; k < 4; k++) { m.age = 0.1; const a = d(k + 50) * TAU; board(m, at(fire.x + cos(a) * 0.10, on(fire.x, fire.z) + 0.05 + 0.028 * k, fire.z + sin(a) * 0.10, a, 0.10 * (d(k + 54) - 0.5)), 0.055, 0.045, 0.42 + 0.2 * d(k + 58), d(k + 60), true); }
  yield;

  // The slab on its two stones.
  const y = on(t.x + sin(t.turn) * -0.4, t.z + cos(t.turn) * 0.4), table = at(t.x, y, t.z, t.turn), T = (x: number, h: number, z: number, turn = 0, up = 0, roll = 0): Frame => within(table, at(x, TABLE + h, z, turn, up, roll)), foot = (x: number): readonly number[] => { const q: Point = { x, y: 0, z: 0, nx: 0, ny: 1, nz: 0, u: 0, v: 0, left: 0, sway: 0, shade: 1, worn: 0 }; carry(q, table); return [q.x, q.y, q.z]; };
  m.sheet = WITHIN + RED; m.age = 0.5;
  for (const x of [-0.62, 0.58]) { const f = foot(x); stone(m, f[0], y + 0.24, f[2], 0.24, 0.31, 0.21, t.turn + x, 91 + x * 10, true); }
  yield;
  m.net(22, 13, ROCK, (u, v, q) => {
    // (Broken from a bed of stone as it lay: its rim is rough, its top smooth.)
    const a = u * TAU, k = Math.round(v * 13), rim = [0, 0.45, 0.8, 0.93, 0.985, 1, 1.0, 0.99, 0.955, 0.9, 0.7, 0.4, 0.2, 0][k], h = [0, 0, -0.002, -0.006, -0.016, -0.034, -0.055, -0.078, -0.095, -0.102, -0.106, -0.108, -0.108, -0.108][k], r = 1 + 0.06 * sin(a * 3 + 1) + 0.05 * sin(a * 5 + 4) + 0.02 * sin(a * 13), e = Math.abs(cos(a)) ** 0.5 * Math.sign(cos(a)), w = Math.abs(sin(a)) ** 0.6 * Math.sign(sin(a));
    q.x = e * rim * r * 0.95; q.z = w * rim * (1 + 0.6 * (r - 1)) * 0.30; q.y = TABLE + h + 0.006 * sin(q.x * 5); q.u = 7 + h * 2; q.v = 1; q.shade = k > 8 ? 0.45 : 1; q.worn = 0.5; carry(q, table);
  });
  yield;
  // On it: lamps that went out long ago, birds that somebody has carved, beads, a bowl, the goggles of a pilot.
  lamp(m, T(-0.76, 0, -0.10, 0.4), 0.2); lamp(m, T(0.02, 0, -0.16, 2.1), 0.6); lamp(m, T(0.70, 0, -0.12, 1.2), 0.9); yield;
  for (const [x, z, turn, big] of [[-0.56, -0.12, 2.7, 0.15], [-0.40, -0.17, 2.3, 0.10], [-0.30, -0.10, 3.5, 0.075], [0.86, 0.05, 3.9, 0.11]] as const) { carved(m, T(x, 0.002, z, turn), big, d(Math.round(big * 1000))); yield; }
  beads(m, T(-0.22, 0.002, 0.10, 0.5), 23, 0.3); yield;
  m.sheet = WITHIN; jar(m, T(0.50, 0, -0.14, 1), SMALL, 0.35); jar(m, T(-0.62, 0, 0.14, 2), BOWL, 0.7); yield;
  m.sheet = WITHIN; m.age = 0.3; goggles(m, T(0.58, 0.012, 0.13, 0.5)); m.age = 0.15; flask(m, within(table, at(-1.12, 0.01, 0.16, 0.8))); yield;
  m.age = 0.5; coil(m, within(table, at(1.10, 0.005, 0.12, 0.2)), 0.13, 0.012, 3, "canvas", 0.3); yield;
  // A brass bell with its clapper gone, and a comb of horn.
  hard(m, T(0.16, 0.0, -0.05, 0.2), "bronze", (s) => { const q = frame(); aim(q, 0, 0, 0, 0, 1, 0, 1, 0, 0); s.place(q).turned([{ x: 0, r: 0.046 }, { x: 0.006, r: 0.047 }, { x: 0.018, r: 0.039 }, { x: 0.048, r: 0.031 }, { x: 0.066, r: 0.019 }, { x: 0.072, r: 0.008 }, { x: 0.088, r: 0.008 }, { x: 0.092, r: 0.003 }], 16); }); yield;
  hard(m, T(-0.02, 0.004, 0.13, 1.9), "horn", (s) => { bar(s, [-0.05, 0.004, 0], [0.05, 0.004, 0], 0.022, 0.006, [0, 1, 0]); for (let k = 0; k < 13; k++) bar(s, [-0.046 + k * 0.0077, 0.004, 0.008], [-0.046 + k * 0.0077, 0.003, 0.046], 0.0034, 0.004); }); yield;

  // A cord from wall to wall over it, with a strip of cloth for each of them.
  const [cx, , cr] = ROOM, z = t.z - 0.35, reach = (e: number): number => { let x = cx; while (abs(x - cx) < cr + 1.5 && p.cave.form.rock(x, 2.1, z) > 0.02) x += e * 0.05; return x; }, l = reach(-1), r = reach(1), sag = (u: number): readonly number[] => [l + (r - l) * u, on(cx, z) + 2.08 - 0.30 * 4 * u * (1 - u), z + 0.03 * sin(u * 9)];
  m.sheet = WITHIN; m.age = 0.6; line(m, Array.from({ length: 25 }, (_, k) => sag(k / 24)), 0.006, "canvas", 5); yield;
  for (let k = 0; k < 15; k++) { const u = 0.07 + 0.86 * (k + 0.5 * d(k + 80)) / 15, [x, yy, zz] = sag(u); strip(m, x, yy, zz, 0.5 * (d(k + 96) - 0.5), 0.22 + 0.34 * d(k + 112), 0.05 + 0.05 * d(k + 128), d(k + 144)); if (k % 4 === 3) yield; }
}

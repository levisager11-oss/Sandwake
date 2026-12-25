// Small things that lie about: crates, rolls, ropes, plates, what a pilot has had on. Each is put together where it is
// told to be, in the space of whatever it belongs to.
import type { BufferGeometry } from "three";
import { CELLS, type CellName } from "../craft/cells";
import { aim, frame, place, back, lift, pitch, walk, type Frame } from "../craft/frame";
import { bar, bolts, tubeThrough } from "../craft/parts";
import { AFAR, FULL, Solid } from "../craft/solid";
import { CLOTH, carry, HARD, HULL, WOOD, type Mould, type Point } from "./mould";

/** From afar what is smaller than this (m) is left out. */
const solid = (m: Mould): Solid => m.fine ? new Solid(FULL) : new Solid(AFAR, 0.07);
/** Turned to the right, nose up, right side down, at a place. */
export function at(x: number, y: number, z: number, turn = 0, up = 0, roll = 0, out = frame()): Frame { place(out, x, y, z); back(out, turn); pitch(out, up); return lift(out, -roll); }
/** One frame within another. */
export function within(a: Frame, b: Frame): Frame {
  const o = frame();
  for (let c = 0; c < 4; c++) for (let r = 0; r < 3; r++) o[c * 3 + r] = a[r] * b[c * 3] + a[3 + r] * b[c * 3 + 1] + a[6 + r] * b[c * 3 + 2] + (c === 3 ? a[9 + r] : 0);
  return o;
}
/** Something built as the hard parts of an aircraft are, laid down at `f`. */
export function hard(m: Mould, f: Frame, name: CellName, build: (s: Solid) => void, worn = 1): void {
  const s = solid(m);
  s.cell = CELLS[name]; build(s);
  if (s.triangles) m.take(s.geometry(), (p) => { p.worn *= worn; carry(p, f); return HARD; });
}
/** A piece of wood w wide (x), h high, d long (z), its grain along the longest side. `end`: broken off at +z or +x, so far from the middle. */
export function board(m: Mould, f: Frame, w: number, h: number, d: number, dice: number, broken = false): void {
  const s = solid(m), long = d >= w;
  s.block(w, h, d, Math.min(0.006, h * 0.25));
  if (!s.triangles) return;
  m.take(s.geometry() as BufferGeometry, (p: Point) => {
    p.u = (long ? p.z : p.x) + dice * 7; p.v = (long ? p.x : p.z) + p.y + dice * 3.7;
    if (broken) p.left = (long ? d / 2 - p.z : w / 2 - p.x) - 0.02;
    p.worn = 0; carry(p, f); return WOOD;
  });
}

/** In small steps: a courier's crate, 0.64 by 0.40 by 0.42: boards in a frame of bronze, two straps, a rope at each end. Round its middle. `lid` 0: off, else on. */
export function* crate(m: Mould, f: Frame, dice: number, lid = true, gone = 0): Generator<void> {
  const W = 0.62, H = 0.38, D = 0.40, t = 0.022;
  let n = 0;
  const one = (x: number, y: number, z: number, w: number, h: number, d: number): void => { if (n++ && (n * 7 + Math.floor(dice * 50)) % 11 < gone) return; board(m, within(f, at(x, y, z)), w, h, d, dice + n * 0.13); };
  for (let k = 0; k < 3; k++) { const y = (k - 1) * H / 3; for (const e of [-1, 1]) { one(0, y, e * (D / 2 - t / 2), W, H / 3 - 0.006, t); one(e * (W / 2 - t / 2), y, 0, t, H / 3 - 0.006, D - 2 * t); } }
  yield;
  for (let k = 0; k < 4; k++) { const z = (k - 1.5) * D / 4; one(0, -H / 2 + t / 2, z, W - 0.01, t, D / 4 - 0.005); if (lid) one(0, H / 2 + t / 2, z, W + 0.012, t, D / 4 - 0.004); }
  if (lid) for (const x of [-0.19, 0.19]) one(x, H / 2 + t * 1.45, 0, 0.055, t * 0.9, D - 0.03);
  yield;
  // Corner posts and irons.
  for (const x of [-1, 1]) for (const z of [-1, 1]) {
    hard(m, within(f, at(x * (W / 2 + 0.001), 0, z * (D / 2 + 0.001))), "bronze", (s) => { s.block(0.05, 0.036, 0.05, 0.005); for (const y of [-H / 2 + 0.03, H / 2 - 0.02]) { s.place(place(frame(), -x * 0.035, y, 0)).block(0.115, 0.05, 0.05, 0.005); s.place(place(frame(), 0, y, -z * 0.035)).block(0.05, 0.05, 0.115, 0.005); } });
  }
  yield;
  // Straps with buckles, all the way round.
  for (const x of [-0.12, 0.12]) hard(m, within(f, at(x, 0, 0)), "leather", (s) => {
    const y = H / 2 + (lid ? t : 0) + 0.006, z = D / 2 + 0.005;
    bar(s, [0, y, -z], [0, y, z], 0.042, 0.007); bar(s, [0, -H / 2 - 0.004, -z], [0, -H / 2 - 0.004, z], 0.042, 0.007);
    for (const e of [-1, 1]) bar(s, [0, -H / 2, e * z], [0, y, e * z], 0.042, 0.007, [0, 0, 1]);
    s.cell = CELLS.rod;
    for (const [a, b] of [[[-0.03, y - 0.09, z + 0.007], [0.03, y - 0.09, z + 0.007]], [[-0.03, y - 0.14, z + 0.007], [0.03, y - 0.14, z + 0.007]], [[-0.03, y - 0.09, z + 0.007], [-0.03, y - 0.14, z + 0.007]], [[0.03, y - 0.09, z + 0.007], [0.03, y - 0.14, z + 0.007]], [[0, y - 0.09, z + 0.012], [0, y - 0.145, z + 0.012]]]) bar(s, a, b, 0.007);
  });
  yield;
  for (const e of [-1, 1]) hard(m, f, "canvas", (s) => {
    const x = e * (W / 2 + 0.004), pts: number[][] = [];
    for (let k = 0; k <= 12; k++) { const u = k / 12 * Math.PI; pts.push([x + e * (0.018 + 0.055 * Math.sin(u)), 0.055 - 0.07 * Math.sin(u), Math.cos(u) * 0.085]); }
    tubeThrough(s, pts, () => 0.0125, 7);
    for (const z of [-0.085, 0.085]) { const g = frame(); aim(g, x - e * 0.01, 0.055, z, x + e * 0.03, 0.055, z, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.026 }, { x: 0.03, r: 0.026 }, { x: 0.036, r: 0.018 }], 8); }
  });
  // An enamelled plate with the courier's number.
  hard(m, within(f, at(0, 0.02, D / 2 + 0.004)), "enamel", (s) => { const g = frame(); aim(g, 0, 0, -0.003, 0, 0, 0.004, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.045, q: 0.075 }, { x: 0.005, r: 0.045, q: 0.075 }, { x: 0.007, r: 0.041, q: 0.071 }], 18); s.cell = CELLS.rod; for (const x of [-0.058, 0.058]) { aim(g, x, 0, 0.002, x, 0, 0.008, 0, 1, 0); s.place(g).turned([{ x: 0, r: 0.006 }, { x: 0.004, r: 0.006 }, { x: 0.007, r: 0.003 }], 6); } });
}

/** A roll of wing cloth: `long` metres of it, so thick, with its layers showing at both ends. Lies along x. `v`: which stripe of the painted cloth. */
export function roll(m: Mould, f: Frame, long: number, r: number, v: number, loose = 0): void {
  const put = (x: number, a: number, q: number, p: Point): void => { p.x = x; p.y = Math.cos(a) * q; p.z = Math.sin(a) * q; carry(p, f); };
  // One sheet wound up: the outermost turn is what one sees, with its edge standing off a little.
  m.net(18, 34, CLOTH, (u, t, p) => {
    const a = t * Math.PI * 2.35, q = r * (1 + 0.05 * t + 0.035 * Math.sin(a * 3 + u * 5) + 0.02 * Math.sin(u * 23) + (t > 0.93 ? loose * (t - 0.93) * 6 : 0));
    put((u - 0.5) * long * (1 - 0.02 * t), a, q, p); p.u = 0.17 + u * 0.09; p.v = v + t * 0.09; p.shade = 0.9; p.left = t > 0.9 ? (1 - t) * 1.4 + 0.05 : 2;
  });
  for (const e of [-1, 1]) m.net(44, 3, CLOTH, (u, t, p) => {
    const a = u * Math.PI * 2, wind = u * 1 / 3.5, q = r * (0.08 + 0.94 * Math.min(1, t));
    put(e * (long / 2 - 0.012 - 0.014 * Math.abs(Math.sin((q / r + wind) * 11))), e > 0 ? a : -a, q, p); p.u = 0.17 + 0.03 * t; p.v = v + 0.07 * (q / r); p.shade = 0.35 + 0.55 * Math.abs(Math.sin((q / r + wind) * 11));
  });
}
/** Strap round something that lies along x, with a buckle on top. */
export function strapped(m: Mould, f: Frame, x: number, ry: number, rz: number, dy = 0): void {
  hard(m, f, "leather", (s) => {
    const n = 20; let last = [x, dy + ry, 0];
    for (let k = 1; k <= n; k++) { const a = k / n * Math.PI * 2, now = [x, dy + Math.cos(a) * ry, Math.sin(a) * rz]; bar(s, last, now, 0.036, 0.007, [0, Math.cos(a - 0.15), Math.sin(a - 0.15)]); last = now; }
    // Its end hangs loose.
    bar(s, [x + 0.004, dy + ry * 0.9, rz * 0.5], [x + 0.03, dy + ry * 0.35, rz * 1.12], 0.034, 0.006, [0, 0.4, 1]);
    s.cell = CELLS.rod;
    const y = dy + ry * 0.985 + 0.008, z = rz * 0.2;
    for (const [a, b] of [[[x - 0.026, y, z - 0.024], [x + 0.026, y, z - 0.024]], [[x - 0.026, y, z + 0.024], [x + 0.026, y, z + 0.024]], [[x - 0.026, y, z - 0.024], [x - 0.026, y, z + 0.024]], [[x + 0.026, y, z - 0.024], [x + 0.026, y, z + 0.024]], [[x, y + 0.004, z - 0.026], [x, y + 0.002, z + 0.024]]]) bar(s, a, b, 0.0065);
  });
}
/** Cable or rope laid in rings, lying flat. */
export function coil(m: Mould, f: Frame, r: number, thick: number, turns: number, name: CellName, end = 0.5): void {
  hard(m, f, name, (s) => {
    const pts: number[][] = [], n = turns * 18;
    for (let k = 0; k <= n; k++) { const a = k / 18 * Math.PI * 2, t = k / n, w = r + thick * 1.1 * Math.sin(k * 0.71) + thick * 1.9 * ((k / 18) % 3 - 1) * 0.6; pts.push([Math.cos(a) * w, thick + thick * 1.35 * Math.floor(t * turns / 3 * 2.999) + thick * 0.5 * Math.sin(k * 0.37), Math.sin(a) * w]); }
    if (end) { const [x, , z] = pts[n]; for (let k = 1; k <= 5; k++) pts.push([x + k / 5 * end * 0.5, thick, z + k / 5 * end * 0.7 + 0.05 * Math.sin(k)]); }
    tubeThrough(s, pts, () => thick, 6);
  }, 0.4);
}
/** A tube along some places, as they are given. */
export function line(m: Mould, pts: readonly (readonly number[])[], thick: number, name: CellName, sides = 6): void {
  const s = solid(m); s.cell = CELLS[name]; tubeThrough(s, pts, () => thick, m.fine ? sides : 3);
  m.take(s.geometry(), (p) => { p.worn *= 0.3; return HARD; });
}
/** A plate of a hull that has come off, w wide and l long, bent about its length. */
export function plate(m: Mould, f: Frame, w: number, l: number, bend: number, dice: number): void {
  const u0 = 0.25 + 0.4 * dice, v0 = 0.06 + 0.3 * ((dice * 7.1) % 1);
  m.net(10, 12, HULL, (u, v, p) => {
    const a = (u - 0.5) * bend, r = w / Math.max(0.05, bend), curl = 0.10 * (v - 0.5) ** 2 + 0.05 * Math.sin(v * 5 + dice * 9) * (u - 0.3);
    p.x = Math.sin(a) * r; p.y = (Math.cos(a) - 1) * r + curl; p.z = (v - 0.5) * l; p.u = u0 + v * l / 8; p.v = v0 + u * w / 5.2;
    p.left = Math.min(Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * l + 0.10 * Math.sin(u * 7 + dice * 20)) + 0.02; p.shade = 1; carry(p, f);
  });
}
/** A rag of a sail that hangs from between two places, or streams from them, `long` metres. */
export function rag(m: Mould, a: readonly number[], b: readonly number[], along: readonly number[], long: number, v0: number, sway = 1): void {
  m.net(8, 14, CLOTH, (u, v, p) => {
    const w = 1 - 0.35 * v, q = 0.5 + (u - 0.5) * w, fold = 0.05 * Math.sin(u * 13 + v0 * 40) * (0.3 + v), l = long * v;
    p.x = a[0] + (b[0] - a[0]) * q + along[0] * l + along[2] * fold; p.y = a[1] + (b[1] - a[1]) * q + along[1] * l + 0.08 * Math.sin(v * 5 + u * 3); p.z = a[2] + (b[2] - a[2]) * q + along[2] * l - along[0] * fold;
    p.u = 0.2 + u * 0.09; p.v = v0 + v * 0.10; p.sway = sway * v; p.left = Math.min((0.62 + 0.38 * Math.abs(Math.sin(u * 6.5 + v0 * 30)) - v) * long, 0.03 + Math.min(u, 1 - u) * 1.2);
  });
}
/** A pair of goggles with their strap. */
export function goggles(m: Mould, f: Frame): void {
  hard(m, f, "bronze", (s) => {
    const g = frame();
    for (const e of [-1, 1]) { aim(g, e * 0.036, 0.012, 0, e * 0.040, 0.046, -0.004, 0, 0, 1); s.cell = CELLS.bronze; s.place(g).turned([{ x: 0, r: 0.031 }, { x: 0.012, r: 0.033 }, { x: 0.026, r: 0.031 }, { x: 0.034, r: 0.027 }, { x: 0.03, r: 0.024 }], 14, false); s.cell = CELLS.dark; s.place(g).turned([{ x: 0.026, r: 0.0255 }, { x: 0.0275, r: 0.012 }, { x: 0.028, r: 0.001 }], 14); }
    s.cell = CELLS.leather; bar(s, [-0.012, 0.02, 0], [0.012, 0.02, 0], 0.02, 0.012);
    const pts: number[][] = []; for (let k = 0; k <= 10; k++) { const a = -0.3 + k / 10 * (Math.PI + 0.6); pts.push([Math.cos(a) * 0.095, 0.012 + 0.006 * Math.sin(k * 1.7), 0.02 + Math.sin(a) * 0.105]); }
    for (let k = 0; k < 10; k++) bar(s, pts[k], pts[k + 1], 0.005, 0.024);
  });
}
/** A water flask in leather. */
export function flask(m: Mould, f: Frame): void {
  hard(m, f, "leather", (s) => {
    const g = frame(); aim(g, 0, 0.05, 0.11, 0, 0.05, -0.18, 0, 1, 0);
    s.place(g).turned([{ x: 0, r: 0.03, q: 0.05 }, { x: 0.012, r: 0.045, q: 0.085 }, { x: 0.06, r: 0.052, q: 0.105 }, { x: 0.13, r: 0.05, q: 0.10 }, { x: 0.18, r: 0.04, q: 0.065 }, { x: 0.205, r: 0.024, q: 0.028 }], 16);
    s.cell = CELLS.bronze; s.place(g).turned([{ x: 0.20, r: 0.02 }, { x: 0.215, r: 0.022 }, { x: 0.22, r: 0.019 }, { x: 0.245, r: 0.019 }, { x: 0.25, r: 0.026 }, { x: 0.268, r: 0.026 }, { x: 0.274, r: 0.02 }], 12);
    s.cell = CELLS.leather; bar(s, [-0.10, 0.052, 0.03], [0.10, 0.052, 0.03], 0.02, 0.108); const pts: number[][] = []; for (let k = 0; k <= 9; k++) { const a = k / 9 * Math.PI; pts.push([Math.cos(a) * 0.105 + 0.03 * Math.sin(k), 0.012 + 0.02 * Math.sin(a), 0.04 + Math.sin(a) * 0.24]); }
    for (let k = 0; k < 9; k++) bar(s, pts[k], pts[k + 1], 0.02, 0.006, [0, 1, 0]);
  });
}
/** A spanner, as long as a forearm. */
export function spanner(m: Mould, f: Frame): void {
  hard(m, f, "steel", (s) => {
    s.plate([[-0.012, -0.14], [0.012, -0.14], [0.015, 0.1], [0.036, 0.125], [0.034, 0.17], [0.014, 0.165], [0.012, 0.142], [-0.012, 0.142], [-0.014, 0.165], [-0.034, 0.17], [-0.036, 0.125], [-0.015, 0.1]], 0.012, 0.003, 0.008);
    s.place(place(frame(), 0, 0.008, -0.155)).plate(Array.from({ length: 14 }, (_, k): [number, number] => [Math.cos(k / 14 * 6.283) * 0.027, Math.sin(k / 14 * 6.283) * 0.027]), 0.014, 0.003);
  });
}
/** What the havens call a rare part: a joint of a wing as nobody makes them any more, a toothed ring in a ring, that turns of itself. Lies flat, 0.26 across. */
export function heart(m: Mould, f: Frame): void {
  hard(m, f, "bronze", (s) => {
    const g = frame();
    aim(g, 0, 0, 0, 0, 1, 0, 1, 0, 0);
    // The outer ring with its teeth.
    s.place(g).turned([{ x: 0.0, r: 0.112 }, { x: 0.0, r: 0.121 }, { x: 0.004, r: 0.125 }, { x: 0.026, r: 0.125 }, { x: 0.030, r: 0.121 }, { x: 0.030, r: 0.104 }, { x: 0.024, r: 0.100 }, { x: 0.006, r: 0.100 }, { x: 0, r: 0.112 }], 40, false);
    s.cell = CELLS.bronze;
    for (let k = 0; k < 28; k++) { const a = k / 28 * Math.PI * 2; s.place(at(Math.cos(a) * 0.129, 0.015, Math.sin(a) * 0.129, a)).block(0.016, 0.022, 0.013, 0.003); }
    // The inner one hangs aslant in it, on two pins.
    const tilt = at(0, 0.022, 0, 0.6, 0.42, 0), h = within(tilt, g);
    s.cell = CELLS.rod;
    s.place(h).turned([{ x: -0.010, r: 0.081 }, { x: -0.012, r: 0.086 }, { x: -0.008, r: 0.092 }, { x: 0.008, r: 0.092 }, { x: 0.012, r: 0.086 }, { x: 0.010, r: 0.074 }, { x: -0.010, r: 0.074 }, { x: -0.010, r: 0.081 }], 36, false);
    s.cell = CELLS.bronze;
    for (const e of [-1, 1]) { const q = frame(); aim(q, e * 0.072, 0, 0, e * 0.106, 0, 0, 0, 1, 0); s.place(within(tilt, q)).turned([{ x: 0, r: 0.009 }, { x: 0.004, r: 0.011 }, { x: 0.03, r: 0.011 }, { x: 0.034, r: 0.008 }], 10); }
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2 + 0.3, q = frame(); aim(q, Math.cos(a) * 0.028, 0, Math.sin(a) * 0.028, Math.cos(a) * 0.078, 0, Math.sin(a) * 0.078, 0, 1, 0); s.place(within(tilt, q)).turned([{ x: 0, r: 0.010, q: 0.007 }, { x: 0.02, r: 0.006, q: 0.005 }, { x: 0.05, r: 0.008, q: 0.007 }], 8, false); }
    s.cell = CELLS.steel; s.place(h).turned([{ x: -0.020, r: 0.022 }, { x: -0.016, r: 0.032 }, { x: 0.012, r: 0.034 }, { x: 0.018, r: 0.030 }, { x: 0.020, r: 0.020 }], 20);
    s.cell = CELLS.enamel; s.place(h).turned([{ x: 0.018, r: 0.021 }, { x: 0.026, r: 0.019 }, { x: 0.031, r: 0.012 }, { x: 0.033, r: 0.001 }], 18);
    s.cell = CELLS.rod; const q = walk(at(0, 0, 0), 0, 0.030, 0); bolts(s.place(q), 0, 0.030, 0, 0.112, 9, 0.0055);
  });
}

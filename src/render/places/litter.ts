// What lies about each of the wrecks: thrown out of them, torn off, or left behind. Few things, each where it makes sense.
import { rand2 } from "../../world/noise";
import type { Frame } from "../craft/frame";
import type { Mould } from "./mould";
import { at, board, coil, crate, flask, goggles, hard, line, plate, roll, spanner } from "./things";

/** Puts one thing down; what takes longer does so in steps. */
type Thing = () => void | Generator<void>;

/** In small steps. What is smaller than a hand is only there in the full form. */
export function* litter(m: Mould, name: string, seed: number): Generator<void> {
  const y = (x: number, z: number): number => m.ground(x, z), d = (n: number): number => rand2(n, 7, Math.floor(seed * 9973));
  const on = (x: number, z: number, up = 0, turn = 0, tip = 0, side = 0): Frame => at(x, y(x, z) + up, z, turn, tip, side);
  /** A plate, half in the sand: how wide and long, and how it lies. */
  const shed = (x: number, z: number, w: number, l: number, turn: number, up: number, side: number, n: number): Thing => () => plate(m, on(x, z, 0.05, turn, up, side), w, l, 0.7 + 0.5 * d(n), d(n + 1));
  /** Boards of a crate that has burst. */
  const boards = (x: number, z: number, many: number, n: number): Thing[] => Array.from({ length: many }, (_, k) => () => {
    const a = d(n + k) * 6.28, r = 0.25 + 0.75 * d(n + k + 20);
    board(m, on(x + Math.cos(a) * r, z + Math.sin(a) * r, 0.015 + 0.03 * d(n + k + 40), d(n + k + 60) * 6.28, 0.16 * (d(n + k + 80) - 0.4), 0.3 * (d(n + k + 100) - 0.5)), 0.125, 0.022, 0.3 + 0.32 * d(n + k + 120), d(n + k + 140), k % 3 === 0);
  });
  /** Cable from a place so high on the wreck down to the sand, and along it to another. */
  const cable = (x: number, z: number, up: number, x1: number, z1: number, thick: number, n: number, what: "rod" | "leather" = "leather"): Thing => () => {
    const pts: number[][] = [], foot = y(x, z);
    for (let k = 0; k <= 9; k++) pts.push([x + 0.05 * Math.sin(k * 1.3 + n), foot + up * (1 - k / 9) ** 1.4, z + 0.06 * Math.sin(k * 0.9 + n * 2)]);
    for (let k = 1; k <= 12; k++) { const t = k / 12, px = x + (x1 - x) * t + 0.22 * Math.sin(t * 9 + n), pz = z + (z1 - z) * t + 0.22 * Math.cos(t * 7 + n * 3) * t; pts.push([px, y(px, pz) + thick * 0.5, pz]); }
    line(m, pts, thick, what);
  };
  const things: Thing[] = [], small: Thing[] = [];
  if (name === "sail") {
    // The crate that hung under it has burst; letters in canvas have rolled out.
    things.push(() => crate(m, on(3.7, 3.0, 0.09, 0.9, -0.12, 0.42), d(1), false, 3), ...boards(3.2, 2.5, 7, 200), shed(-3.1, -2.3, 0.9, 1.15, 0.5, 0.18, -0.25, 11), shed(1.9, 3.9, 0.7, 0.9, 2.2, -0.12, 0.35, 13), cable(0.55, 2.1, 0.75, 1.5, 3.4, 0.016, 1));
    small.push(() => hard(m, on(3.05, 3.45, 0.07, 0.3), "canvas", (s) => s.block(0.34, 0.16, 0.24, 0.05)), () => roll(m, on(4.35, 2.45, 0.05, 2.1), 0.42, 0.07, 0.30), () => flask(m, on(-1.55, -2.75, 0, 0.7, 0, 0.2)));
  } else if (name === "dart") {
    things.push(shed(-1.7, -1.7, 0.55, 0.8, 1.9, 0.35, 0.2, 15), shed(2.6, 0.2, 0.5, 0.7, 0.4, -0.2, -0.3, 17), () => coil(m, on(1.0, 2.65, 0, 1), 0.2, 0.012, 6, "canvas", 0.9), cable(-0.35, 0.75, 1.5, -1.9, 2.9, 0.011, 2, "rod"));
    small.push(() => goggles(m, on(1.05, -1.25, 0, 0.6)), ...boards(1.9, 2.1, 4, 230));
  } else if (name === "ribs") {
    things.push(() => crate(m, on(-0.45, 2.1, 0.02, 1.1, 0.10, -0.2), d(2), false, 6), ...boards(-0.1, 1.5, 6, 260));
    for (let k = 0; k < 5; k++) things.push(() => board(m, on(-2.2 - 1.6 * d(300 + k), -3 + 5.5 * d(310 + k), -0.02, d(320 + k) * 6.28, 0.10 * d(330 + k), 0.2), 0.16 + 0.08 * d(340 + k), 0.04, 1.3 + 1.2 * d(350 + k), d(360 + k), true));
    small.push(() => flask(m, on(0.35, -0.6, -0.01, 2.2)), () => spanner(m, on(-0.4, -1.4, 0, 0.8)));
  } else if (name === "trail") {
    // Pieces all along the way it slid.
    for (let k = 0; k < 6; k++) things.push(shed(0.2 + 0.32 * k + (d(400 + k) - 0.5) * 2.4, 0.7 + 0.96 * k + d(410 + k), 0.35 + 0.45 * d(420 + k), 0.4 + 0.5 * d(430 + k), d(440 + k) * 6.28, 0.5 * (d(450 + k) - 0.5), 0.7 * (d(460 + k) - 0.5), 470 + k));
    things.push(...boards(-0.9, 3.6, 5, 480), cable(0.4, 0.3, 0.5, 1.6, 3.6, 0.014, 4), cable(-0.3, 0.35, 0.35, -1.6, 2.0, 0.010, 7, "rod"));
    small.push(() => goggles(m, on(1.2, -2.9, 0, 2.4)), () => spanner(m, on(1.1, 0.9, 0, 0.5)), () => flask(m, on(-1.5, 2.6, 0, 1.2)));
  } else if (name === "slid" || name === "rolled") {
    // All that it lost on its way lies along the furrow, the last of it close by.
    const many = name === "slid" ? 5 : 7;
    for (let k = 0; k < many; k++) { const far = 2.4 + (k + d(600 + k)) * 2.0; things.push(shed((d(610 + k) < 0.5 ? -1 : 1) * (0.9 + 1.5 * d(620 + k)), far, 0.25 + 0.35 * d(630 + k), 0.3 + 0.45 * d(640 + k), d(650 + k) * 6.28, 0.5 * (d(660 + k) - 0.5), 0.7 * (d(670 + k) - 0.5), 680 + k)); }
    things.push(cable(0.35, 0.9, 0.5, 1.9, 3.6, 0.013, 9), cable(-0.4, 0.4, 0.45, -1.4, 2.9, 0.010, 11, "rod"));
    small.push(() => goggles(m, on(1.3, 2.6, 0, 1.1)), () => spanner(m, on(-1.2, 3.3, 0, 2.2)));
  } else if (name === "back") {
    things.push(...boards(2.1, 1.9, 6, 500), shed(-2.6, -1.8, 0.8, 1.0, 0.9, 0.2, 0.3, 19), shed(2.7, -0.6, 0.6, 0.8, 2.6, -0.15, 0.4, 21));
    small.push(() => spanner(m, on(1.3, -1.4, 0, 1.9)), () => flask(m, on(-1.2, -2.7, 0, 0.4)));
  } else {
    // Somebody has slept here, long ago: a bedroll, a flask, a crate to sit on.
    things.push(() => crate(m, on(4.9, 3.0, 0.15, -0.35, 0.02, 0.03), d(3)), ...boards(5.6, 1.7, 4, 530), shed(-2.7, 2.4, 1.0, 1.3, 0.3, 0.12, 0.25, 23), cable(1.0, 3.4, 0.9, 2.6, 4.7, 0.018, 5));
    small.push(() => roll(m, on(2.35, 1.35, 0.09, 1.3), 0.7, 0.10, 0.55, 0.6), () => flask(m, on(4.35, 3.3, 0, 0.9)), () => coil(m, on(5.5, 3.4, 0, 0.4), 0.22, 0.013, 7, "canvas", 0.7), () => spanner(m, on(2.9, 2.35, 0, 0.8)));
  }
  for (const thing of m.fine ? [...things, ...small] : things) { const more = thing(); if (more) yield* more; yield; }
}

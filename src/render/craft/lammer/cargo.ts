// What hangs under the Lammer. Three nets on ropes; what is in them depends on who has asked for what.
// Without a load the nets hang empty and long.
import type { CargoKind } from "../../../run/journey";
import type { Cells } from "../cells";
import { aim, frame, place } from "../frame";
import { LOAD, ROPE } from "../joints";
import type { Solid } from "../solid";

type Point = readonly [number, number, number];
export const LOADS: readonly { at: Point; free: number }[] = [{ at: [0, -2.42, -1.0], free: 0.8 }, { at: [0, -2.42, 0.45], free: 0.7 }, { at: [0, -2.2, 1.85], free: 0.9 }];
/** From the flanks of the hull down to the rings of the nets. */
export const ROPES: readonly { from: Point; load: number; to: Point }[] = LOADS.flatMap(({ at: [, y, z] }, load) => (load === 2 ? [[1, 0], [-1, 0]] : [[1, -1], [-1, -1], [0, 1]]).map(([a, b]): { from: Point; load: number; to: Point } =>
  ({ from: [a * (load === 2 ? 0.62 : 0.85), y + 0.95, z + b * 0.34], load, to: [a * 0.1, 0, b * 0.1] })));

export function buildRopes(s: Solid, cells: Cells): void {
  const g = frame();
  s.cell = cells.canvas; s.shade = 0.9;
  ROPES.forEach((_, i) => { s.bone = ROPE + i; s.place(place(g, 0, 0, 0)).turned([{ x: 0, r: 0.028 }, { x: 1, r: 0.028 }], 4, false); });
  s.shade = 1; s.bone = 0;
}

const g = frame();
/** A rope from point to point. */
function rope(s: Solid, a: readonly number[], b: readonly number[], r = 0.022): void {
  const d = aim(g, a[0], a[1], a[2], b[0], b[1], b[2], 0.3, 1, 0.2);
  s.place(g).turned([{ x: 0, r }, { x: d, r }], 3, false);
}

/** A net round a bag: `radius(t)` from its ring (t 0) to its bottom (1), `deep` metres down. */
function net(s: Solid, cells: Cells, deep: number, wide: number, long: number, radius: (t: number) => number, ways = 9, rows = 4): void {
  s.cell = cells.canvas;
  // Slanting both ways, knotted where they cross.
  const at = (i: number, k: number): number[] => { const t = k / rows, a = (i + k * 0.5) / ways * Math.PI * 2, r = radius(t); return [Math.cos(a) * r * wide, -deep * t, Math.sin(a) * r * long]; };
  for (let k = 0; k < rows; k++) for (let i = 0; i < ways; i++) { rope(s, at(i, k), at(i, k + 1)); rope(s, at(i, k), at(i - 1, k + 1)); }
}
/** A full sack or stone: a lumpy ball. */
function lump(s: Solid, x: number, y: number, z: number, r: number, flat = 0.8, turn = 0): void {
  aim(g, x, y - r * flat, z, x + 0.1 * Math.sin(turn), y + r, z + 0.1 * Math.cos(turn), Math.cos(turn), 0, Math.sin(turn));
  s.place(g).turned([{ x: 0, r: r * 0.35 }, { x: r * 0.12 * flat, r: r * 0.72, q: r * 0.62 }, { x: r * 0.7 * flat, r, q: r * 0.9 }, { x: r * 1.3 * flat, r: r * 0.86, q: r * 0.84 }, { x: r * 1.72 * flat, r: r * 0.45 }, { x: r * 1.8 * flat, r: r * 0.1 }], 8);
}
/** A crate with corner posts and slats. */
function crate(s: Solid, cells: Cells, y: number, w: number, h: number, d: number): void {
  s.cell = cells.horn; s.place(place(g, 0, y - h / 2, 0)).block(w, h, d, 0.02);
  s.cell = cells.steel;
  for (const x of [-w / 2, w / 2]) for (const z of [-d / 2, d / 2]) s.place(place(g, x, y - h / 2, z)).block(0.09, h + 0.05, 0.09, 0.012);
  s.cell = cells.horn;
  for (const x of [-1, 1]) for (const t of [0.2, 0.5, 0.8]) s.place(place(g, x * (w / 2 + 0.015), y - h * t, 0)).block(0.03, h * 0.2, d, 0.008);
  for (const z of [-1, 1]) for (const t of [0.2, 0.5, 0.8]) s.place(place(g, 0, y - h * t, z * (d / 2 + 0.015))).block(w, h * 0.2, 0.03, 0.008);
  s.cell = cells.canvas;
  for (const x of [-1, 1]) for (const z of [-1, 1]) rope(s, [0, 0, 0], [x * w / 2, y, z * d / 2], 0.026);
}
/** A cask on its side, along the ship. */
function cask(s: Solid, cells: Cells, x: number, y: number, r: number, half: number): void {
  aim(g, x, y, -half, x, y, half, 0, 1, 0);
  s.cell = cells.horn; s.place(g).turned([{ x: 0, r: r * 0.8 }, { x: 0.02, r: r * 0.86 }, { x: half * 0.5, r: r * 0.97 }, { x: half, r }, { x: half * 1.5, r: r * 0.97 }, { x: half * 2 - 0.02, r: r * 0.86 }, { x: half * 2, r: r * 0.8 }], 12);
  s.cell = cells.steel; for (const t of [0.25, 0.7, 1.3, 1.75]) s.place(g).turned([{ x: half * t - 0.03, r: r * 0.985 }, { x: half * t - 0.02, r: r * 1.03 }, { x: half * t + 0.02, r: r * 1.03 }, { x: half * t + 0.03, r: r * 0.985 }], 12, false);
}
const bag = (t: number): number => 0.14 + 0.86 * Math.sin(Math.PI * Math.min(1, 0.08 + t * 0.84)) ** 0.7 * (t > 0.99 ? 0.55 : 1);

export function buildCargo(s: Solid, cells: Cells, kind: CargoKind | "none"): void {
  s.bend = null; s.mirror = false; s.shade = 0.92;
  const load = (i: number): void => { s.bone = LOAD + i; };
  if (kind === "none") {
    for (const i of [0, 1, 2]) { load(i); net(s, cells, i === 1 ? 1.25 : 1.05, 0.26, 0.3, (t) => 0.3 + 0.9 * t * (1.15 - t) * 2 * (t > 0.99 ? 0.4 : 1), 7, 4); }
  } else if (kind === "light") { // bales of cloth and sacks of letters
    load(0); s.cell = cells.canvas; lump(s, 0.18, -0.95, 0.1, 0.42, 0.9, 1); lump(s, -0.2, -0.85, -0.16, 0.38, 0.9, 2.6); lump(s, 0.02, -0.5, 0, 0.34, 0.8, 4); net(s, cells, 1.4, 0.66, 0.62, bag);
    load(1); s.cell = cells.enamel; lump(s, 0, -0.9, 0.24, 0.42, 0.85, 0.4); s.cell = cells.canvas; lump(s, 0.05, -0.82, -0.24, 0.4, 0.9, 5); lump(s, 0, -0.45, 0, 0.32, 0.8, 2); net(s, cells, 1.35, 0.62, 0.68, bag);
    load(2); s.cell = cells.canvas; lump(s, 0, -0.75, 0, 0.42, 0.9, 3); net(s, cells, 1.15, 0.5, 0.5, bag, 8);
  } else if (kind === "heavy") { // casks, and a net of ore
    load(0); cask(s, cells, 0.3, -0.72, 0.31, 0.6); cask(s, cells, -0.3, -0.72, 0.31, 0.6); cask(s, cells, 0, -1.2, 0.31, 0.6);
    s.cell = cells.canvas; for (const z of [-0.34, 0.34]) { rope(s, [0, 0, 0], [0.62, -0.7, z], 0.03); rope(s, [0, 0, 0], [-0.62, -0.7, z], 0.03); rope(s, [0.62, -0.7, z], [0.26, -1.42, z], 0.03); rope(s, [-0.62, -0.7, z], [-0.26, -1.42, z], 0.03); rope(s, [0.26, -1.42, z], [-0.26, -1.42, z], 0.03); }
    load(1); s.cell = cells.dark; for (let k = 0; k < 7; k++) lump(s, 0.3 * Math.cos(k * 2.4), -1.15 + 0.11 * k, 0.32 * Math.sin(k * 2.4), 0.27 - 0.012 * k, 0.8, k); net(s, cells, 1.5, 0.6, 0.62, bag);
    load(2); cask(s, cells, 0, -0.7, 0.36, 0.5); s.cell = cells.canvas; for (const z of [-0.26, 0.26]) for (const x of [-1, 1]) { rope(s, [0, 0, 0], [x * 0.37, -0.68, z], 0.03); rope(s, [x * 0.37, -0.68, z], [0, -1.07, z], 0.03); }
  } else if (kind === "fragile") { // glass in crates, packed in straw and padding
    load(0); crate(s, cells, -0.55, 0.86, 0.72, 0.95);
    load(1); crate(s, cells, -0.55, 0.8, 0.95, 0.8);
    load(2); s.cell = cells.canvas; lump(s, 0, -0.8, 0, 0.44, 0.95, 1); net(s, cells, 1.25, 0.52, 0.52, bag, 8);
  } else { // sealed cases with a lamp between them, and nothing that could slow it down
    load(0); s.cell = cells.enamel; s.place(place(g, 0, -0.75, 0)).block(0.7, 0.46, 1.1, 0.07); s.cell = cells.bronze; for (const z of [-0.36, 0.36]) s.place(place(g, 0, -0.75, z)).block(0.74, 0.5, 0.08, 0.014); s.cell = cells.canvas; for (const x of [-1, 1]) for (const z of [-1, 1]) rope(s, [0, 0, 0], [x * 0.34, -0.52, z * 0.36], 0.026);
    load(1); s.cell = cells.enamel; s.place(place(g, 0, -0.72, 0)).block(0.6, 0.42, 0.9, 0.07); s.cell = cells.bronze; for (const z of [-0.3, 0.3]) s.place(place(g, 0, -0.72, z)).block(0.64, 0.46, 0.08, 0.014); s.cell = cells.canvas; for (const x of [-1, 1]) for (const z of [-1, 1]) rope(s, [0, 0, 0], [x * 0.29, -0.51, z * 0.3], 0.026);
    load(2); net(s, cells, 1.05, 0.26, 0.3, (t) => 0.3 + 0.9 * t * (1.15 - t) * 2 * (t > 0.99 ? 0.4 : 1), 7, 4);
  }
  s.shade = 1;
}

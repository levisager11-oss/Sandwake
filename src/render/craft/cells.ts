// The painted sheet of the hard parts: the upper half is the hull unrolled, the lower half holds
// eight squares of plain materials from which every other part cuts its piece.
import type { Cell } from "./solid";

export const SHEET_SIZE = 1024;
const names = ["bronze", "steel", "leather", "horn", "rod", "canvas", "dark", "enamel"] as const;
export type CellName = typeof names[number];

/** Pixels of a square, from its upper left corner. */
export const square = (name: CellName): { x: number; y: number; size: number } => {
  const i = names.indexOf(name);
  return { x: (i % 4) * 256, y: 512 + Math.floor(i / 4) * 256, size: 256 };
};

export type Cells = Record<CellName, Cell>;
export const CELLS = Object.fromEntries(names.map((name) => {
  const q = square(name);
  return [name, { u: q.x / SHEET_SIZE, v: q.y / SHEET_SIZE, w: q.size / SHEET_SIZE, h: q.size / SHEET_SIZE, metres: 1.6 }];
})) as Cells;

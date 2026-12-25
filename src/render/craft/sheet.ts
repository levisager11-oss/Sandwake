// The painted sheet of an aircraft's cloth: how the pieces are laid out on it.

export const CLOTH_SIZE = 1024;

/** A piece in pixels of the sheet at its full size, with the length of what it shows running along x. */
export interface Piece { x: number; y: number; w: number; h: number }

export interface Sheet {
  /** The stretched-out wing: metres out and back that its two strips show, and the height of one strip (pixels). The right wing lies above the left one. */
  x0: number; x1: number; z0: number; z1: number; rows: number;
  /** Vanes of the tail one after the other, then single feathers of the wing, then ribbons. */
  pieces: readonly Piece[];
}

/** In the corner beyond the tip of the right wing: the cloth from which patches are cut, and beside it the thread. */
export const SWATCH: Piece = { x: 912, y: 6, w: 88, h: 104 }, THREAD: Piece = { x: 1002, y: 6, w: 16, h: 104 };

/** Metres of the wing to texture coordinates. */
export const wingU = (s: Sheet, x: number): number => (x - s.x0) / (s.x1 - s.x0);
export const wingV = (s: Sheet, z: number, side: number): number => ((z - s.z0) / (s.z1 - s.z0) + side) * (s.rows / CLOTH_SIZE);

/** Pieces laid side by side: `across` in a row, starting at height `y`, each `h` pixels high. */
export function rowOf(count: number, across: number, y: number, h: number): Piece[] {
  const w = CLOTH_SIZE / across;
  return Array.from({ length: count }, (_, i) => ({ x: (i % across) * w, y: y + Math.floor(i / across) * h, w, h }));
}

/** What a piece shows of a vane that is `long` and at most `half` wide on either side: a little more than all of it. */
export const LONGER = 1.02, WIDER = 2.2;

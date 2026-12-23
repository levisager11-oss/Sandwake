// Which piece of the dune sea is kept ready, and in what detail.
//
// Square rings lie round the eye like the rings of a target. Each has the same number of cells, and
// each has cells twice as wide as the one inside it, so the ground is fine close by and coarse far
// away. A ring's data sits in one layer of a texture that wraps round: when the eye moves on, only
// the strip that came into view is worked out, over the strip that went out of it.
//
// This file only does the counting and knows nothing of the graphics card.

/** Rings, and the cells along each side of one. */
export const RINGS = 9, CELLS = 256;
/** Data points per cell along each side. */
export const FINE = 2;
/** Data points along each side of a ring's layer. */
export const POINTS = CELLS * FINE;
/** Rings move on by this many cells at a time. */
export const STEP = 4;

/** Width of a cell in metres. */
export const cellOf = (ring: number): number => 2 ** ring;

/** A strip of a ring to work out. It never wraps: x, z, w and h are data points in the layer. */
export interface Strip { ring: number; x: number; z: number; w: number; h: number }

export interface Ring {
  /** The first cell held, counted from the world's zero point in this ring's cells. */
  x: number; z: number;
  /** Nothing is held yet, or the eye has jumped too far for it to be of use. */
  empty: boolean;
}

export const wrap = (a: number, n: number): number => ((a % n) + n) % n;

/** Where a ring should start so that the eye is in its middle. */
export const startFor = (eye: number, ring: number): number =>
  Math.round((eye / cellOf(ring) - CELLS / 2) / STEP) * STEP;

export interface Clipmap {
  rings: Ring[];
  /**
   * The strips to work out now, coarse rings first. At most about `most` of them, except where a
   * ring would otherwise fall behind what is drawn. Whole rings count as one.
   */
  follow(eyeX: number, eyeZ: number, most: number): Strip[];
  /** Forget everything (the graphics card lost it). */
  clear(): void;
}

/** How many steps a ring may lag behind before it has to move on at any price. */
const LAG = 1;

export function createClipmap(): Clipmap {
  const rings: Ring[] = Array.from({ length: RINGS }, () => ({ x: 0, z: 0, empty: true }));

  /** Moves a ring one step towards where it should be, along the axis that is further off. */
  function move(ring: number, dx: number, dz: number): Strip {
    const r = rings[ring], s = STEP * FINE;
    if (Math.abs(dx) >= Math.abs(dz)) {
      const way = Math.sign(dx);
      const from = way > 0 ? r.x + CELLS : r.x - STEP;
      r.x += way * STEP;
      return { ring, x: wrap(from, CELLS) * FINE, z: 0, w: s, h: POINTS };
    }
    const way = Math.sign(dz);
    const from = way > 0 ? r.z + CELLS : r.z - STEP;
    r.z += way * STEP;
    return { ring, x: 0, z: wrap(from, CELLS) * FINE, w: POINTS, h: s };
  }

  return {
    rings,
    clear() { for (const r of rings) r.empty = true; },
    follow(eyeX, eyeZ, most) {
      const out: Strip[] = [];
      for (let i = RINGS - 1; i >= 0; i--) {
        const r = rings[i], x = startFor(eyeX, i), z = startFor(eyeZ, i);
        if (!r.empty && Math.max(Math.abs(x - r.x), Math.abs(z - r.z)) > CELLS / 4) r.empty = true;
        if (r.empty) {
          if (out.length >= most) continue;
          r.x = x; r.z = z; r.empty = false;
          out.push({ ring: i, x: 0, z: 0, w: POINTS, h: POINTS });
          continue;
        }
        for (;;) {
          const dx = (x - r.x) / STEP, dz = (z - r.z) / STEP;
          const behind = Math.max(Math.abs(dx), Math.abs(dz));
          if (behind === 0 || (behind <= LAG && out.length >= most)) break;
          out.push(move(i, dx, dz));
        }
      }
      return out;
    },
  };
}

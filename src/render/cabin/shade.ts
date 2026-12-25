// How much of the open sky a place in a cabin sees: worked out once for every point, against a few boxes that stand
// for the board, the walls and the floor. It is what makes a dial sit in its board and a lever stand on its foot.
type Point = readonly [number, number, number];
/** A box, from its lowest to its highest corner. */
export type Box = readonly [Point, Point];

/** Directions spread evenly over a ball. */
const RAYS = Array.from({ length: 26 }, (_, i): Point => { const y = 1 - 2 * (i + 0.5) / 26, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; });

/** Metres along a ray to the first box it meets (Infinity: none). What the point itself lies in or on does not count. */
function meets(x: number, y: number, z: number, d: Point, boxes: readonly Box[]): number {
  let first = Infinity;
  for (const [low, high] of boxes) {
    let near = 0.004, far = Infinity;
    for (let k = 0; k < 3; k++) {
      const p = k === 0 ? x : k === 1 ? y : z, v = d[k];
      if (Math.abs(v) < 1e-6) { if (p < low[k] || p > high[k]) { near = 1; far = 0; break; } continue; }
      const a = (low[k] - p) / v, b = (high[k] - p) / v;
      near = Math.max(near, Math.min(a, b)); far = Math.min(far, Math.max(a, b));
    }
    if (near < far && near > 0.0041 && near < first) first = near;
  }
  return first;
}

/** 1 in the open, less in corners. Light from above counts more than what the sand sends up. */
export function openness(boxes: readonly Box[], least = 0.16): (x: number, y: number, z: number, nx: number, ny: number, nz: number) => number {
  return (x, y, z, nx, ny, nz) => {
    let sum = 0, all = 0;
    for (const d of RAYS) {
      const c = d[0] * nx + d[1] * ny + d[2] * nz;
      if (c <= 0.05) continue;
      const w = c * (d[1] > 0 ? 1 : 0.55), far = meets(x + nx * 0.003, y + ny * 0.003, z + nz * 0.003, d, boxes);
      all += w; sum += w * (far === Infinity ? 1 : Math.min(0.5, far * 0.55));
    }
    return least + (1 - least) * Math.min(1, sum / Math.max(all, 1e-6));
  };
}

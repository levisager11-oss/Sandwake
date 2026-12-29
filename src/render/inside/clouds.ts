// The patches rust, soot, limewash and salt are made of. Worked out for every point of a picture they were most of what the ironworks cost, and made its shaders so long that a phone stood still for a quarter of a second at the first picture of each. So they are made once, a little at a time, and lie in a small picture that goes on over its edges.
import { DataTexture, LinearFilter, RepeatWrapping, RGFormat, UnsignedByteType } from "three";

/** So many cells across, then they come again; and so many points to a cell. */
export const CELLS = 64, FINE = 16;
/** The number of a cell, 0 to 1. */
export const die = (x: number, y: number): number => { const s = Math.sin((x & CELLS - 1) * 127.1 + (y & CELLS - 1) * 311.7) * 43758.5453; return s - Math.floor(s); };
/** One to a cell, and what the finer two begin with, so that they do not lie on the same places. */
const LAYERS: readonly (readonly [times: number, much: number, x: number, y: number])[] = [[1, 0.55, 0, 0], [2, 0.29, 23, 41], [4, 0.16, 11, 5]];

let made: DataTexture | null = null;
/** Two pictures in one: red three layers of clouds, each finer than the one before; green the coarsest of them alone. One for all rooms. */
export function* clouds(): Generator<undefined, DataTexture> {
  if (made) return made; const N = CELLS * FINE, to = new Uint8Array(N * N * 2), dice = new Float32Array(CELLS * CELLS); for (let y = 0; y < CELLS; y++) for (let x = 0; x < CELLS; x++) dice[y * CELLS + x] = die(x, y);
  const soft = (q: number): number => q * q * (3 - 2 * q), row = new Float32Array(N), M = CELLS - 1;
  for (let y = 0; y < N; y++) {
    row.fill(0);
    for (const [times, much, x0, y0] of LAYERS) {
      // (Every layer comes again after so many cells as well: four times as fine it has gone round four times by then.)
      const each = FINE / times, down = y / each, j = Math.floor(down), v = soft(down - j), a = (j + y0 & M) * CELLS, b = (j + 1 + y0 & M) * CELLS;
      for (let i = 0, x = 0; i < CELLS * times; i++) { const l = i + x0 & M, r = l + 1 & M, p = dice[a + l] + (dice[b + l] - dice[a + l]) * v, q = dice[a + r] + (dice[b + r] - dice[a + r]) * v; for (let k = 0; k < each; k++, x++) { const c = p + (q - p) * soft(k / each); row[x] += c * much; if (times === 1) to[(y * N + x) * 2 + 1] = c * 255 + 0.5; } }
    }
    for (let x = 0; x < N; x++) to[(y * N + x) * 2] = row[x] * 255 + 0.5; if ((y & 31) === 31) yield;
  }
  if (made) return made; const t = new DataTexture(to, N, N, RGFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.minFilter = t.magFilter = LinearFilter; t.generateMipmaps = false; t.needsUpdate = true; return made = t;
}
/** Nobody is in a haven any more: the graphics card may have its room back. */
export function wipe(): void { made?.dispose(); }
/** `die`: the number of a whole cell. `cloud`: soft patches, one to a cell; `clouds`: three layers of them. All 0 to 1. */
export const CLOUDS_GLSL = /* glsl */`uniform highp sampler2D uClouds;
float die(vec2 p) { return textureLod(uClouds, floor(p) * ${(1 / CELLS).toFixed(8)} + ${(0.5 / CELLS / FINE).toFixed(8)}, 0.0).g; }
float cloud(vec2 p) { return textureLod(uClouds, p * ${(1 / CELLS).toFixed(8)} + ${(0.5 / CELLS / FINE).toFixed(8)}, 0.0).g; }
float clouds(vec2 p) { return textureLod(uClouds, p * ${(1 / CELLS).toFixed(8)} + ${(0.5 / CELLS / FINE).toFixed(8)}, 0.0).r; }
`;

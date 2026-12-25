// Tools for painting surfaces at the start. Shapes are drawn with the browser's own 2D canvas,
// wear and grain are added pixel by pixel, and the height that was drawn becomes a normal map.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RGBAFormat, SRGBColorSpace } from "three";

export type Pen = CanvasRenderingContext2D;

/** Side of the noise tiles, a power of two. */
export const TILE = 256;

/** The same row of random numbers every time, so that every aircraft of a kind is the same. */
export function dice(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Seamless noise from 0 to 1, built from layers of `from` to `to` spots across the tile; a layer at a time. */
export function* noiseLayers(from: number, to: number, fall: number, seed: number): Generator<void, Float32Array> {
  const out = new Float32Array(TILE * TILE), roll = dice(seed);
  let amp = 1, sum = 0;
  for (let n = from; n <= to; n *= 2) {
    const grid = new Float32Array(n * n).map(roll), size = TILE / n;
    for (let y = 0; y < TILE; y++) {
      const gy = y / size, j = Math.floor(gy), fy = gy - j, v = fy * fy * (3 - 2 * fy);
      const r0 = j * n, r1 = ((j + 1) % n) * n;
      for (let x = 0; x < TILE; x++) {
        const gx = x / size, i = Math.floor(gx), fx = gx - i, u = fx * fx * (3 - 2 * fx), k = (i + 1) % n;
        const a = grid[r0 + i], b = grid[r1 + i];
        const top = a + (grid[r0 + k] - a) * u, low = b + (grid[r1 + k] - b) * u;
        out[y * TILE + x] += (top + (low - top) * v) * amp;
      }
    }
    sum += amp;
    amp *= fall;
    yield;
  }
  // Spread to the full range, otherwise many layers wash each other out.
  for (let i = 0; i < out.length; i++) out[i] = Math.min(1, Math.max(0, (out[i] / sum - 0.5) * 1.9 + 0.5));
  return out;
}

export function noiseTile(from: number, to: number, fall: number, seed: number): Float32Array {
  const layers = noiseLayers(from, to, fall, seed);
  for (;;) { const step = layers.next(); if (step.done) return step.value; }
}

/** One row of a noise tile at height `y`, stretched along x without steps: `out[i]` is read at `from + i * by`. */
export function stretch(tile: Float32Array, out: Float32Array, y: number, from: number, by: number): void {
  const j = Math.floor(y), v = y - j, M = TILE - 1, r0 = (j & M) * TILE, r1 = ((j + 1) & M) * TILE;
  for (let k = 0; k < out.length; k++) {
    const x = from + k * by, i = x | 0, u = x - i, c0 = i & M, c1 = (i + 1) & M;
    const top = tile[r0 + c0] + (tile[r0 + c1] - tile[r0 + c0]) * u, low = tile[r1 + c0] + (tile[r1 + c1] - tile[r1 + c0]) * u;
    out[k] = top + (low - top) * v;
  }
}

/** Desert light and the film curve lift every dark tone, so the darks are painted deeper than they should look. */
const DEEP = Uint8Array.from({ length: 256 }, (_, i) => 255 * (i / 255) ** 1.16);
export const deep = (v: number): number => DEEP[v < 0 ? 0 : v > 255 ? 255 : v | 0];

export function pen(width: number, height: number, fill: string): Pen {
  const c = document.createElement("canvas");
  c.width = width; c.height = height;
  const g = c.getContext("2d", { willReadFrequently: true }) as Pen;
  g.fillStyle = fill;
  g.fillRect(0, 0, width, height);
  return g;
}

/** Three painted sheets of one surface. */
export interface Sheets {
  /** What colour it is. */
  colour: Pen;
  /** Red: height (128 is flat). Green: roughness. Blue: metal, or how much light comes through. */
  form: Pen;
  /** What time has done to it; each surface says what the three colours mean. */
  wear: Pen;
}

/**
 * A browser only notes down what is drawn and does it when somebody looks: all at once, which takes longer than a
 * picture may. So one looks now and then. For the end of a piece of work: `yield settle(s)`.
 */
export function settle(s: Sheets): void { s.colour.getImageData(0, 0, 1, 1); s.form.getImageData(0, 0, 1, 1); s.wear.getImageData(0, 0, 1, 1); }

/** Lines through points, in whatever units the pen is set to. */
export function trace(g: Pen, pts: readonly (readonly number[])[], close = false): void {
  g.beginPath();
  g.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
  if (close) g.closePath();
}

/** How many pixels are given their relief in one step. */
const PIXELS = 1 << 16;
/**
 * Finished pixels as two textures: `map` with the colour, and `form`, where `rough` already holds
 * roughness (blue) and the material's own channel (alpha) and the relief is added as a normal in
 * red and green. `depth` is the strength of the relief.
 */
export function* textures(size: number, colour: Uint8ClampedArray, height: Float32Array, rough: Uint8Array, depth: number, smooth: number): Generator<void, Painted> {
  for (let y = 0; y < size; y++) {
    if (y * size % PIXELS === 0 && y) yield;
    const up = (y > 0 ? y - 1 : 0) * size, low = (y < size - 1 ? y + 1 : y) * size, row = y * size;
    for (let x = 0; x < size; x++) {
      const l = x > 0 ? x - 1 : 0, r = x < size - 1 ? x + 1 : x;
      const dx = (height[row + l] - height[row + r]) * depth, dy = (height[up + x] - height[low + x]) * depth;
      const s = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), i = (row + x) * 4;
      rough[i] = 127.5 + dx * s; rough[i + 1] = 127.5 + dy * s;
    }
  }
  const make = (data: Uint8Array, coloured: boolean): DataTexture => {
    const t = new DataTexture(data, size, size, RGBAFormat);
    t.colorSpace = coloured ? SRGBColorSpace : NoColorSpace;
    t.generateMipmaps = true;
    t.minFilter = LinearMipmapLinearFilter;
    t.magFilter = LinearFilter;
    t.anisotropy = smooth;
    t.needsUpdate = true;
    return t;
  };
  return { map: make(new Uint8Array(colour.buffer), true), form: make(rough, false) };
}
export interface Painted { map: DataTexture; form: DataTexture }

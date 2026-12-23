// The shape of the storm's clouds as a block of space: round domes grown out of each other, big
// ones covered with small ones. The wall is a slice through this block. Moving the slice makes
// domes swell and shrink, so the wall boils instead of sliding along like a picture.
import { Data3DTexture, LinearFilter, LinearMipmapNearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";

/** Points along each side of the block. */
export const SIDE = 72;
/** Domes along each side: big ones, and the small ones on them. */
const BIG = 4, SMALL = 10, SMALL_SHARE = 0.34;
/** The big domes cover everything down to about here. */
const FLOOR = 0.22;
/** The slice leans through the block, so that the same domes do not come back at every repeat. */
export const LEAN = [0.375, 0.25] as const;
/** Slopes up to this steep fit into the texture. */
export const STEEPEST = 13;

export interface Billows {
  /** Height (red), its slope across and up the slice (green, blue), loose wisps (alpha). */
  data: Uint8Array;
  /** Mean height, 0 to 1. */
  mean: number;
}

/** A dome's outline by how far in one is (squared): fuller than a hill, not as sharp at its rim as a ball. */
const STEPS = 1024, PUFF = Float32Array.from({ length: STEPS + 1 }, (_, i) => (i / STEPS) ** 0.68);

let kept: Billows | null = null;

export function billows(): Billows {
  if (kept) return kept;
  const n = SIDE, nn = n * n, all = nn * n;
  let seed = 20261;
  const rnd = (): number => (seed = (seed * 48271) % 2147483647) / 2147483647;
  const wrap = (v: number): number => ((v % n) + n) % n;

  /** The upper envelope of balls, one to a cell, each a little off its place. */
  const domes = (cells: number): Float32Array => {
    const out = new Float32Array(all), w = n / cells;
    for (let c = 0; c < cells ** 3; c++) {
      const r = w * (0.80 + 0.30 * rnd()), scale = r / w / 1.1, grain = STEPS / (r * r);
      const cx = (c % cells + 0.5 + (rnd() - 0.5) * 0.8) * w, cy = (Math.floor(c / cells) % cells + 0.5 + (rnd() - 0.5) * 0.8) * w, cz = (Math.floor(c / cells / cells) + 0.5 + (rnd() - 0.5) * 0.8) * w;
      for (let z = Math.ceil(cz - r); z <= cz + r; z++) {
        const kz = wrap(z) * nn, dz = r * r - (z - cz) ** 2;
        for (let y = Math.ceil(cy - r); y <= cy + r; y++) {
          const ky = kz + wrap(y) * n, dy = dz - (y - cy) ** 2;
          if (dy <= 0) continue;
          const reach = Math.sqrt(dy);
          for (let x = Math.ceil(cx - reach); x <= cx + reach; x++) {
            const h = PUFF[(dy - (x - cx) ** 2) * grain | 0] * scale, k = ky + (x < 0 ? x + n : x >= n ? x - n : x);
            if (h > out[k]) out[k] = h;
          }
        }
      }
    }
    return out;
  };
  const h = domes(BIG), small = domes(SMALL);
  let sum = 0;
  for (let i = 0; i < all; i++) {
    const a = h[i] < FLOOR ? 0 : (h[i] - FLOOR) / (1 - FLOOR);
    sum += h[i] = Math.min(1, (a * 0.9 + small[i] * SMALL_SHARE * (0.4 + 0.6 * a)) / (0.9 + SMALL_SHARE));
  }

  // Wisps: three sizes of smooth noise.
  const wisp = new Float32Array(all);
  for (const [cells, share] of [[5, 0.45], [10, 0.32], [20, 0.23]]) {
    const at = Float32Array.from({ length: cells ** 3 }, rnd), w = n / cells;
    const low = new Int32Array(n), high = new Int32Array(n), part = new Float32Array(n);
    for (let i = 0; i < n; i++) { const p = i / w, f = p - Math.floor(p); low[i] = Math.floor(p); high[i] = (low[i] + 1) % cells; part[i] = f * f * (3 - 2 * f); }
    for (let z = 0, k = 0; z < n; z++) for (let y = 0; y < n; y++) {
      const a = (low[z] * cells + low[y]) * cells, b = (low[z] * cells + high[y]) * cells, c = (high[z] * cells + low[y]) * cells, d = (high[z] * cells + high[y]) * cells;
      const fy = part[y], fz = part[z], wa = (1 - fy) * (1 - fz) * share, wb = fy * (1 - fz) * share, wc = (1 - fy) * fz * share, wd = fy * fz * share;
      for (let x = 0; x < n; x++, k++) {
        const i = low[x], j = high[x], f = part[x], g = 1 - f;
        wisp[k] += (at[a + i] * g + at[a + j] * f) * wa + (at[b + i] * g + at[b + j] * f) * wb + (at[c + i] * g + at[c + j] * f) * wc + (at[d + i] * g + at[d + j] * f) * wd;
      }
    }
  }

  const data = new Uint8Array(all * 4), q = 127 / STEEPEST * n / 2;
  const byte = (v: number): number => v < 0 ? 0 : v > 255 ? 255 : v + 0.5;
  for (let z = 0, k = 0; z < n; z++) {
    const up = (z + 1) % n * nn, down = (z + n - 1) % n * nn, here = z * nn;
    for (let y = 0; y < n; y++) {
      const row = y * n, above = (y + 1) % n * n, below = (y + n - 1) % n * n;
      for (let x = 0; x < n; x++, k++) {
        const dz = h[up + row + x] - h[down + row + x];
        const dx = h[here + row + (x + 1) % n] - h[here + row + (x + n - 1) % n] + dz * LEAN[0], dy = h[here + above + x] - h[here + below + x] + dz * LEAN[1];
        data[k * 4] = byte(h[k] * 255);
        data[k * 4 + 1] = byte(dx * q + 127.5); data[k * 4 + 2] = byte(dy * q + 127.5);
        data[k * 4 + 3] = byte((wisp[k] - 0.5) * 420 + 127.5);
      }
    }
  }
  return kept = { data, mean: sum / all };
}

export function billowTexture(b: Billows): Data3DTexture {
  const t = new Data3DTexture(b.data as Uint8Array<ArrayBuffer>, SIDE, SIDE, SIDE);
  t.format = RGBAFormat; t.type = UnsignedByteType;
  t.wrapS = t.wrapT = t.wrapR = RepeatWrapping;
  t.magFilter = LinearFilter; t.minFilter = LinearMipmapNearestFilter;
  t.generateMipmaps = true; t.unpackAlignment = 1;
  t.needsUpdate = true;
  return t;
}

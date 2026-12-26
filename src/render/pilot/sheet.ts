// What the pilot's clothes are like from close by, in one picture for all of them: four squares that carry on at their edges
// (waxed cloth, leather, knitted wool, a coarse weave). Red and green: how the surface leans; blue: how light or dark it is,
// which is also where dust stays and where it is rubbed; the last: how dull it is.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { noiseLayers, stretch, TILE } from "../craft/paint";

export const SIDE_OF_SHEET = 512;
const N = SIDE_OF_SHEET, LAYERS = 4, ROWS = 32;
/** Metres that each square shows. */
export const SPREAD = [0.95, 0.42, 0.40, 0.36] as const;

const ridge = (v: number): number => 1 - Math.abs(2 * v - 1);
/** Folds that were pressed into the cloth: how often each runs over the square, both ways, and how deep it is. */
const PRESSED = [[1, 2, 1], [2, -1, 0.9], [3, 2, 0.55], [-2, 5, 0.42], [5, 3, 0.36], [-6, 4, 0.30], [4, 9, 0.22], [-9, 5, 0.20], [11, 6, 0.15]] as const;

/** In small steps. */
export function* paintSheet(): Generator<void, DataArrayTexture> {
  const data = new Uint8Array(N * N * 4 * LAYERS), high = new Float32Array(N * N), tone = new Float32Array(N * N), dull = new Float32Array(N * N);
  const soft = yield* noiseLayers(3, 24, 0.55, 71), fine = yield* noiseLayers(16, 128, 0.7, 72), grain = yield* noiseLayers(64, 128, 0.9, 73), bent = yield* noiseLayers(4, 32, 0.6, 74);
  const row = (): Float32Array => new Float32Array(N), a = row(), b = row(), c = row(), d = row(), e = row(), HALF = TILE / N;
  // (Rows read at whole multiples of the noise's own size, so that everything meets at the edges.)
  const read = (tile: Float32Array, out: Float32Array, y: number, times: number, from: number): void => stretch(tile, out, y * HALF * times + from * 1.7, from, HALF * times);
  for (let layer = 0; layer < LAYERS; layer++) {
    for (let y = 0; y < N; y++) {
      read(soft, a, y, 1, 11 + layer * 40); read(fine, b, y, 1, 57 + layer * 31); read(grain, c, y, 2, 23 + layer * 17); read(bent, d, y, 1, 130 + layer * 29); read(soft, e, y, 3, 200 + layer * 7);
      for (let x = 0; x < N; x++) {
        const k = y * N + x, big = a[x], small = b[x], grit = c[x], warp = d[x], mid = e[x];
        if (layer === 0) {
          // Waxed cloth keeps every fold it was ever pressed into: it is flat between them, and pale along them where the wax has cracked.
          let folds = 0, rubbed = 0;
          for (let i = 0; i < PRESSED.length; i++) {
            const [kx, ky, deep] = PRESSED[i], w = (x * kx + y * ky) / N + i * 0.37 + 0.34 * (i % 2 ? big : warp), t = w - Math.floor(w), side = t < 0.5 ? t : 1 - t, here = Math.max(0, (i % 3 === 0 ? mid : i % 3 === 1 ? warp : big) - 0.30) * 2.2;
            folds += deep * 2 * side * here; const line = Math.max(0, 1 - Math.min(side, 0.5 - side) * (22 / (0.4 + Math.hypot(kx, ky) * 0.35))); rubbed = Math.max(rubbed, line * line * Math.min(1, here) * (0.5 + 0.5 * deep));
          }
          high[k] = 0.62 * folds + 0.25 * big + 0.05 * small + 0.035 * grit; tone[k] = 0.45 + 0.30 * (warp - 0.5) + 0.24 * (small - 0.5) + 0.20 * rubbed + 0.16 * (grit - 0.5); dull[k] = 0.60 + 0.15 * rubbed + 0.24 * (small - 0.5);
        } else if (layer === 1) {
          // Leather: a fine grain, lines where it bends, scuffs.
          const line = Math.max(ridge(big) ** 12, 0.8 * ridge(mid) ** 10), pore = Math.max(0, 0.55 - grit) * 2;
          high[k] = 0.40 * big - 0.10 * line + 0.10 * mid - 0.07 * pore + 0.05 * small; tone[k] = 0.47 + 0.24 * (warp - 0.5) + 0.30 * (small - 0.5) - 0.12 * line + 0.30 * Math.max(0, small - 0.66) * 2; dull[k] = 0.56 + 0.26 * (small - 0.5) + 0.18 * pore;
        } else if (layer === 2) {
          // Wool, knitted in ribs that wander a little.
          const run = (x + 14 * (warp - 0.5)) / N * 56, rib = Math.abs(Math.sin(Math.PI * run)), stitch = Math.sin(2 * Math.PI * (y / N * 72 + 0.5 * Math.abs(2 * (run - Math.floor(run)) - 1)));
          high[k] = 0.36 * Math.sqrt(rib) + 0.10 * rib * stitch + 0.7 * big + 0.12 * small; tone[k] = 0.36 + 0.24 * Math.sqrt(rib) + 0.05 * stitch * rib + 0.20 * (warp - 0.5) + 0.22 * (small - 0.5); dull[k] = 0.92;
        } else {
          // A coarse weave, with threads thicker here and thinner there.
          const u = Math.sin(2 * Math.PI * (x + y) / N * 112), v = Math.sin(2 * Math.PI * (x - y) / N * 112);
          high[k] = 0.030 * u + 0.022 * v + 0.6 * big + 0.16 * mid; tone[k] = 0.48 + 0.05 * u + 0.30 * (warp - 0.5) + 0.32 * (small - 0.5) + 0.10 * (grit - 0.5); dull[k] = 0.86;
        }
      }
      if (y % ROWS === ROWS - 1) yield;
    }
    const steep = [6.2, 8, 7.5, 9][layer], base = layer * N * N * 4;
    for (let y = 0; y < N; y++) {
      const up = ((y + N - 1) % N) * N, low = ((y + 1) % N) * N, at = y * N;
      for (let x = 0; x < N; x++) {
        const dx = (high[at + ((x + N - 1) % N)] - high[at + ((x + 1) % N)]) * steep, dy = (high[up + x] - high[low + x]) * steep, s = 127.5 / Math.sqrt(dx * dx + dy * dy + 1), i = base + (at + x) * 4;
        data[i] = 127.5 + dx * s; data[i + 1] = 127.5 + dy * s; data[i + 2] = 255 * Math.min(1, Math.max(0, tone[at + x])); data[i + 3] = 255 * Math.min(1, Math.max(0, dull[at + x]));
      }
      if (y % (ROWS * 2) === ROWS * 2 - 1) yield;
    }
  }
  const t = new DataArrayTexture(data, N, N, LAYERS);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return t;
}

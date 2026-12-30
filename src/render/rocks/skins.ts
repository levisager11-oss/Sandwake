// The close-up skins, painted once and repeated: the weathered sandstone wall as one sees it from a
// hundred metres, the same stone from ten, old timber, and rusted steel. Each holds the two slopes of
// its relief, how deep a place lies, and how pale it is. No large clouds in them: those come from the
// painted form underneath, so that nobody sees the skins repeat.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { hash2, rand2 } from "../../world/noise";
import { CROWN_M, FACE_M, paintCrown, paintFace, paintWall, WALL_M } from "./walls";

export const SKIN = 512;
/** Layers, and the width of one repeat (m) of the first two. */
export const STONE = 0, GRAIN = 1, TIMBER = 2, RUST = 3, TILE = [74, 6.7] as const;
/** Relief in metres (see walls.ts), and the width of one repeat of each. */
export const WALL = 4, CROWN = 5, FACE = 6, LAYERS = 7;
export { CROWN_M, FACE_M, WALL_M };
const N = SKIN, TAU = Math.PI * 2;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth noise that repeats after nx by ny cells; x and y from 0 to 1. About -1 to 1. */
export function cells(nx: number, ny: number, seed: number): (x: number, y: number) => number {
  const gx = new Float32Array(nx * ny), gy = new Float32Array(nx * ny);
  for (let i = 0; i < nx * ny; i++) { const a = rand2(i, 3, seed) * TAU; gx[i] = Math.cos(a) * 1.5; gy[i] = Math.sin(a) * 1.5; }
  return (x, y) => {
    x *= nx; y *= ny;
    let i = Math.floor(x), j = Math.floor(y);
    const u = x - i, v = y - j;
    i = ((i % nx) + nx) % nx; j = ((j % ny) + ny) % ny;
    const i1 = i + 1 === nx ? 0 : i + 1, a = j * nx, b = (j + 1 === ny ? 0 : j + 1) * nx, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
    const top = (gx[a + i] * u + gy[a + i] * v) * (1 - su) + (gx[a + i1] * (u - 1) + gy[a + i1] * v) * su;
    return top + ((gx[b + i] * u + gy[b + i] * (v - 1)) * (1 - su) + (gx[b + i1] * (u - 1) + gy[b + i1] * (v - 1)) * su - top) * sv;
  };
}

export interface Skins {
  texture: DataArrayTexture;
  /** Goes on painting until a time (ms). True when done. */
  paint(until: number): boolean;
  dispose(): void;
}

function* work(data: Uint8Array): Generator<void> {
  const high = new Float32Array(N * N), tone = new Float32Array(N * N), wrap = (v: number): number => v & (N - 1);
  /** Fills relief and tone, a few rows at a time. */
  function* each(f: (x: number, y: number, k: number) => void): Generator<void> { for (let j = 0; j < N; j++) { for (let i = 0; i < N; i++) f(i / N, j / N, j * N + i); if (j % 6 === 5) yield; } }
  /** Presses a round hollow into the relief: steep under its upper rim, running out below. */
  const pit = (px: number, py: number, rx: number, ry: number, deep: number, pale: number): void => {
    for (let j = Math.floor(py - ry); j <= py + ry; j++) for (let i = Math.floor(px - rx); i <= px + rx; i++) {
      const u = (i - px) / rx, v = (j - py) / ry, w = v > 0 ? v * v * v : v * v, d = u * u + w;
      if (d < 1) { const k = wrap(j) * N + wrap(i), q = (1 - d) ** 1.25; high[k] -= deep * q; tone[k] += pale * q; }
    }
  };
  /** A crack that wanders from a place in a direction. */
  const crack = (px: number, py: number, dir: number, long: number, wide: number, deep: number, seed: number, wild = 0.42): void => {
    let a = dir;
    for (let s = 0; s < long; s++) {
      a = dir + (a - dir) * 0.90 + (rand2(s, 1, seed) - 0.5) * wild;
      px += Math.cos(a) * 0.8; py += Math.sin(a) * 0.8;
      const w = wide * (0.5 + rand2(s >> 4, 2, seed)) * Math.min(1, (long - s) / 25, s / 12 + 0.2), R = Math.ceil(w * 2.2);
      for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = Math.hypot(Math.floor(px) + i - px, Math.floor(py) + j - py) / (w * 2.2); if (d < 1) { const k = wrap(Math.floor(py) + j) * N + wrap(Math.floor(px) + i), to = deep * (1 - d); pressed[k] = Math.max(pressed[k], to); } }
    }
  };
  let pressed = new Float32Array(N * N);
  /** Writes a layer: slopes, depth and tone. `rough`: how strong its relief is. */
  function* out(layer: number, rough: number, reach: number[], depth: number): Generator<void> {
    const at0 = layer * N * N * 4;
    for (let k = 0; k < N * N; k++) { high[k] -= pressed[k]; tone[k] -= pressed[k] * 0.22; }
    pressed = new Float32Array(N * N);
    yield;
    for (let j = 0; j < N; j++) {
      for (let i = 0; i < N; i++) {
        const o = at0 + (j * N + i) * 4, h = high[j * N + i], L = j * N, U = wrap(j + 1) * N, D = wrap(j - 1) * N;
        const dx = (high[L + wrap(i + 1)] - high[L + wrap(i - 1)]) / 2, dy = (high[U + i] - high[D + i]) / 2;
        let round = 0;
        for (const q of reach) round += high[L + wrap(i + q)] + high[L + wrap(i - q)] + high[wrap(j + q) * N + i] + high[wrap(j - q) * N + i];
        data[o] = Math.max(0, Math.min(255, 127.5 + dx * rough));
        data[o + 1] = Math.max(0, Math.min(255, 127.5 + dy * rough));
        data[o + 2] = Math.max(0, Math.min(255, 255 * (0.74 + (h - round / (4 * reach.length)) * depth)));
        data[o + 3] = Math.max(0, Math.min(255, 255 * tone[j * N + i]));
      }
      if (j % 6 === 5) yield;
    }
  }

  // --- The wall from a hundred metres: swellings with creases between them, hollows in swarms, a few
  // long cracks, and the slanting layers of the old dunes the stone was made from.
  {
    const a = cells(5, 4, 401), b = cells(11, 8, 402), c = cells(23, 17, 403), d = cells(49, 41, 404), e = cells(101, 93, 405), f = cells(203, 189, 406), warp = cells(4, 5, 407), thread = cells(97, 3, 408), mask = cells(6, 5, 409);
    const sets: { top: number; fy: number; kx: number; strong: number }[] = [];
    for (let y = 0, n = 0; y < 1; n++) { y = Math.min(1, y + 0.05 + 0.14 * rand2(n, 1, 410)); sets.push({ top: y > 0.95 ? 1 : y, fy: 26 + Math.floor(26 * rand2(n, 2, 410)), kx: Math.round((rand2(n, 3, 410) - 0.5) * 26), strong: rand2(n, 4, 410) }); if (y > 0.95) break; }
    yield* each((x, y, k) => {
      const w = warp(x, y), m = mask(x, y), nb = b(x, y), nc = c(x + 0.02 * w, y), fine = d(x, y);
      high[k] = 1.35 * Math.abs(a(x, y) + 0.25 * nb) + 0.70 * Math.abs(nb) + 0.34 * nc * (0.6 + 0.8 * m) + 0.20 * fine + 0.11 * e(x, y) + 0.06 * f(x, y);
      let ys = y + 0.035 * w + 0.008 * nb; ys -= Math.floor(ys);
      const s = sets.find((q) => ys <= q.top) ?? sets[0], phase = TAU * (s.fy * y + s.kx * x) + 2.4 * nb + 1.1 * nc, lam = Math.sin(phase) + 0.5 * Math.sin(phase * 2 + 1 + 2 * w), on = s.strong * smooth(-0.35, 0.35, m + 0.4 * w);
      high[k] += 0.045 * lam * on;
      tone[k] = 0.5 + 0.055 * lam * on + 0.10 * nc + 0.09 * fine + 0.08 * e(x, y) + 0.06 * f(x, y) + 0.13 * thread(x + 0.004 * nb, y) * smooth(-0.1, 0.5, -m);
    });
    for (let n = 0; n < 26; n++) {
      // Each swarm: one large hollow and many small ones under and beside it.
      const px = rand2(n, 1, 411) * N, py = rand2(n, 2, 411) * N, r = 4 + 9 * rand2(n, 3, 411) ** 2;
      pit(px, py, r * (0.9 + 1.1 * rand2(n, 4, 411)), r, 0.25 + 0.035 * r, -0.04);
      const more = n % 3 ? 3 : 18;
      for (let q = 0; q < more; q++) { const s = 1.8 + 4.5 * rand2(n * 40 + q, 5, 411) ** 2; pit(px + (rand2(n * 40 + q, 6, 411) - 0.5) * r * 7, py + (rand2(n * 40 + q, 7, 411) - 0.6) * r * 4, s * 1.15, s, 0.22 + 0.05 * s, -0.04); }
    }
    yield;
    for (let n = 0; n < 6; n++) { crack(rand2(n, 1, 412) * N, rand2(n, 2, 412) * N, Math.PI / 2 + (rand2(n, 3, 412) - 0.5) * 0.2, 260 + 420 * rand2(n, 4, 412), 0.55 + 0.6 * rand2(n, 5, 412), 0.6, 420 + n, 0.3); yield; }
    for (let n = 0; n < 9; n++) crack(rand2(n, 1, 413) * N, rand2(n, 2, 413) * N, (rand2(n, 3, 413) - 0.5) * 0.9, 50 + 150 * rand2(n, 4, 413), 0.7, 0.55, 430 + n);
    yield* out(STONE, 300, [5, 13], 0.62);
  }
  // --- The same stone from ten metres: grains, small holes, flakes.
  {
    const a = cells(7, 6, 501), b = cells(15, 13, 502), c = cells(37, 33, 503), d = cells(83, 79, 504), e = cells(173, 167, 505), m = cells(5, 6, 506);
    yield* each((x, y, k) => {
      const grit = (hash2(k & (N - 1), k >> 9, 507) & 255) / 255 - 0.5, q = m(x, y), nc = c(x, y);
      high[k] = 0.55 * Math.abs(a(x, y)) + 0.34 * b(x, y) + 0.26 * nc + 0.22 * d(x, y) + 0.17 * e(x, y) + 0.10 * grit;
      tone[k] = 0.5 + 0.13 * nc + 0.10 * d(x, y) + 0.13 * e(x, y) + 0.20 * grit + 0.06 * q - ((hash2(k >> 9, k & (N - 1), 508) & 255) > 251 ? 0.22 : 0);
    });
    for (let n = 0; n < 190; n++) { const r = 2 + 10 * rand2(n, 3, 511) ** 3; pit(rand2(n, 1, 511) * N, rand2(n, 2, 511) * N, r * (0.9 + 0.5 * rand2(n, 4, 511)), r, 0.25 + 0.06 * r, -0.06); }
    yield;
    for (let n = 0; n < 4; n++) crack(rand2(n, 1, 512) * N, rand2(n, 2, 512) * N, rand2(n, 3, 512) * TAU, 160 + 200 * rand2(n, 4, 512), 0.7, 0.8, 520 + n);
    yield* out(GRAIN, 250, [4, 9], 0.7);
  }
  // --- Timber that has lain in the sun for a hundred years. The grain runs along x; four boards wide.
  {
    const long = cells(4, 64, 601), thin = cells(7, 170, 602), fine = cells(20, 250, 603), cloud = cells(5, 7, 604), dots = cells(90, 160, 605), wave = cells(3, 5, 606);
    yield* each((x, y, k) => {
      const b = Math.floor(y * 4), in_ = y * 4 - b, y1 = y + 0.012 * wave(x, y), g = long(x, y1), t = thin(x, y1), edge = Math.min(in_, 1 - in_);
      high[k] = 0.42 * g + 0.34 * t + 0.16 * fine(x, y1) + 0.35 * cloud(x, y) - 1.5 * smooth(0.035, 0.0, edge) + 0.25 * smooth(0, 0.16, edge);
      tone[k] = 0.56 + 0.16 * (rand2(b, 1, 607) - 0.5) + 0.13 * g + 0.13 * t + 0.06 * fine(x, y1) + 0.12 * cloud(x, y) + 0.05 * dots(x, y) - 0.35 * smooth(0.03, 0.0, edge);
    });
    for (let n = 0; n < 26; n++) crack(rand2(n, 1, 611) * N, rand2(n, 2, 611) * N, (rand2(n, 3, 611) < 0.5 ? 0 : Math.PI) + (rand2(n, 4, 611) - 0.5) * 0.02, 70 + 260 * rand2(n, 5, 611), 0.5 + 0.7 * rand2(n, 6, 611) ** 2, 1.0, 620 + n, 0.05);
    for (let n = 0; n < 5; n++) { pit(rand2(n, 1, 612) * N, rand2(n, 2, 612) * N, 9, 5, 0.6, -0.3); pit(rand2(n, 1, 612) * N, rand2(n, 2, 612) * N, 3, 2, 0.9, -0.2); }
    yield* out(TIMBER, 260, [3, 8], 0.6);
  }
  // --- Steel: paint and mill scale that have come off in maps, pitted rust underneath.
  {
    const a = cells(6, 6, 701), b = cells(14, 13, 702), c = cells(31, 33, 703), d = cells(70, 71, 704), e = cells(151, 149, 705), run = cells(60, 4, 706);
    yield* each((x, y, k) => {
      const map = a(x, y) + 0.6 * b(x, y) + 0.4 * c(x, y) + 0.2 * d(x, y), off = smooth(-0.04, 0.10, map);
      high[k] = 0.5 * (1 - off) + 0.18 * c(x, y) + (0.10 + 0.22 * off) * d(x, y) + (0.06 + 0.16 * off) * e(x, y);
      tone[k] = 0.36 + 0.26 * off + 0.14 * b(x, y) + 0.12 * d(x, y) * off + 0.08 * e(x, y) + 0.12 * run(x, y);
    });
    for (let n = 0; n < 120; n++) { const r = 1.6 + 5 * rand2(n, 3, 711) ** 3; pit(rand2(n, 1, 711) * N, rand2(n, 2, 711) * N, r, r, 0.35, -0.10); }
    yield* out(RUST, 260, [4, 9], 0.6);
  }
  yield* paintWall(data, WALL);
  yield* paintCrown(data, CROWN);
  yield* paintFace(data, FACE);
}

export function createSkins(): Skins {
  const data = new Uint8Array(N * N * 4 * LAYERS).fill(128), texture = new DataArrayTexture(data, N, N, LAYERS);
  texture.format = RGBAFormat; texture.type = UnsignedByteType;
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true;
  texture.anisotropy = 4; texture.needsUpdate = true;
  let run: Generator<void> | null = work(data);
  return {
    texture,
    paint(until) {
      while (run) {
        if (run.next().done) { run = null; texture.needsUpdate = true; break; }
        if (performance.now() >= until) return false;
      }
      return true;
    },
    dispose() { texture.dispose(); },
  };
}

// The three small pictures of bone, painted once and repeated: how a rib looks that has lain in the sun for longer than anybody remembers, with fine splits along its grain; the bone of a skull or a joint, which has no grain but a net of hairlines, small holes
// where vessels went in, and here and there a flake gone; and its inside, a comb of hollows, that shows where it has broken. Each holds the two slopes of its relief, how deep a place lies, and how pale it is.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { rand2 } from "../../world/noise";
import { cells } from "../rocks/skins";

/** Points along a side: the longer ones, and those of the inside. A rib's is only half as high as it is long. */
const N = 512, M = 256;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Slopes, depth and tone as bytes, from a relief that repeats. */
function* write(data: Uint8Array, n: number, m: number, high: Float32Array, tone: Float32Array, rough: number, depth: number): Generator<undefined, void> {
  const w = (v: number): number => v & (n - 1), wy = (v: number): number => v & (m - 1), byte = (v: number): number => Math.max(0, Math.min(255, v));
  for (let j = 0; j < m; j++) {
    for (let i = 0; i < n; i++) {
      const k = j * n + i, o = k * 4, L = j * n, U = wy(j + 1) * n, D = wy(j - 1) * n, h = high[k];
      let round = 0; for (const q of [3, 8]) round += high[L + w(i + q)] + high[L + w(i - q)] + high[wy(j + q) * n + i] + high[wy(j - q) * n + i];
      data[o] = byte(127.5 + (high[L + w(i + 1)] - high[L + w(i - 1)]) / 2 * rough); data[o + 1] = byte(127.5 + (high[U + i] - high[D + i]) / 2 * rough); data[o + 2] = byte(255 * (0.72 + (h - round / 8) * depth)); data[o + 3] = byte(255 * tone[k]);
    }
    if (j % 5 === 4) yield;
  }
}

/** A rib's outside. The grain runs along x. */
function* outside(data: Uint8Array): Generator<undefined, void> {
  const R = N / 2, high = new Float32Array(N * R), tone = new Float32Array(N * R), wrap = (v: number): number => v & (N - 1), wy = (v: number): number => v & (R - 1);
  const long = cells(3, 17, 941), thin = cells(5, 53, 942), fine = cells(17, 110, 943), cloud = cells(4, 3, 944), wave = cells(2, 3, 945), flake = cells(5, 7, 946), edge = cells(19, 23, 947), pores = cells(83, 71, 948), blot = cells(9, 6, 949);
  yield;
  for (let j = 0; j < R; j++) {
    for (let i = 0; i < N; i++) {
      const x = i / N, y = j / R, k = j * N + i, y1 = y + 0.018 * wave(x, y), g = long(x, y1), t = thin(x, y1), f = fine(x, y1), c = cloud(x, y), q = flake(x, y1) + 0.34 * edge(x, y1) + 0.35 * c, off = smooth(0.62, 0.67, q), p = pores(x, y);
      // Where the outer layer has come off the bone below is a little rough, with a step round it.
      high[k] = 0.34 * g + 0.07 * t + 0.03 * f + 0.4 * c - off * (0.40 - 0.16 * t - 0.12 * f) - 0.22 * smooth(0.5, 0.85, p) * smooth(0, 0.4, c);
      tone[k] = 0.62 + 0.05 * g + 0.035 * t + 0.02 * f + 0.10 * c + 0.07 * blot(x, y) - off * 0.05 - 0.07 * smooth(0.55, 0.9, p);
    }
    if (j % 4 === 3) yield;
  }
  // Splits along the grain: a few that open and close again, and hairlines.
  const split = (px: number, py: number, much: number, wide: number, deep: number, seed: number): void => {
    let y = py, a = 0;
    for (let s = 0; s < much; s++) {
      a = a * 0.95 + (rand2(s, 1, seed) - 0.5) * 0.06; y += a;
      const u = s / much, w = wide * (0.30 + 0.70 * Math.sin(u * Math.PI) ** 0.8) * (0.8 + 0.4 * rand2(s >> 4, 2, seed)), S = Math.ceil(w + 1), x = Math.floor(px + s);
      for (let b = -S; b <= S; b++) { const d = Math.abs(Math.floor(y) + b + 0.5 - y) / w; if (d < 1) { const k = wy(Math.floor(y) + b) * N + wrap(x), v = deep * Math.min(1, (1 - d) * 1.6) * Math.min(1, u * 7, (1 - u) * 7); high[k] -= v; tone[k] -= v * 0.12; } }
    }
  };
  for (let n = 0; n < 9; n++) { split(rand2(n, 1, 951) * N, rand2(n, 2, 951) * R, 160 + 330 * rand2(n, 3, 951) ** 1.5, 1.0 + 1.0 * rand2(n, 4, 951) ** 2, 1.1, 960 + n); yield; }
  for (let n = 0; n < 90; n++) { split(rand2(n, 1, 952) * N, rand2(n, 2, 952) * R, 24 + 110 * rand2(n, 3, 952) ** 2, 0.75, 0.38, 1200 + n); if (n % 30 === 29) yield; }
  yield* write(data, N, R, high, tone, 165, 0.42);
}

/** Of a skull and of a joint: no grain. */
function* shell(data: Uint8Array): Generator<undefined, void> {
  const high = new Float32Array(N * N), tone = new Float32Array(N * N), wrap = (v: number): number => v & (N - 1), broad = cells(4, 4, 971), lumps = cells(11, 10, 972), small = cells(31, 33, 973), fine = cells(97, 91, 974), warp = cells(13, 12, 975), warp2 = cells(12, 13, 976), mask = cells(5, 6, 977), blot = cells(8, 7, 978), flake = cells(6, 6, 979);
  /** How near a place is to the edge between two cells of a net of G by G, drawn out unevenly. */
  const net = (G: number, seed: number): (x: number, y: number) => number => {
    const px = new Float32Array(G * G), py = new Float32Array(G * G); for (let k = 0; k < G * G; k++) { px[k] = rand2(k, 1, seed); py[k] = rand2(k, 2, seed); }
    return (x, y) => { x *= G; y *= G; const a = Math.floor(x), b = Math.floor(y); let one = 9, two = 9; for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = ((b + q) % G + G) % G * G + ((a + p) % G + G) % G, d = Math.hypot(a + p + px[k] - x, b + q + py[k] - y); if (d < one) { two = one; one = d; } else if (d < two) two = d; } return (two - one) / G; };
  };
  const wide = net(7, 981), narrow = net(19, 982);
  yield;
  for (let j = 0; j < N; j++) {
    for (let i = 0; i < N; i++) {
      const x = i / N, y = j / N, k = j * N + i, dx = 0.020 * warp(x, y) + 0.006 * small(x, y), dy = 0.020 * warp2(x, y) + 0.006 * small(y, x), m = mask(x, y), l = lumps(x, y), s = small(x, y), f = fine(x, y), b = broad(x, y);
      const crack = (1 - smooth(0.0008, 0.0042, wide(x + dx, y + dy))) * smooth(-0.15, 0.25, m), hair = (1 - smooth(0.0005, 0.0026, narrow(x + dx * 0.7, y + dy * 0.7))) * smooth(0.05, 0.5, 0.35 * l - m), off = smooth(0.50, 0.53, flake(x, y) + 0.22 * l + 0.10 * s);
      high[k] = 0.55 * b + 0.42 * l + 0.10 * s + 0.045 * f - 0.95 * crack - 0.38 * hair - off * (0.40 - 0.10 * s - 0.08 * f);
      tone[k] = 0.62 + 0.09 * b + 0.05 * l + 0.03 * s + 0.02 * f + 0.07 * blot(x, y) - 0.13 * crack - 0.05 * hair - off * 0.05;
    }
    if (j % 3 === 2) yield;
  }
  // Where vessels went in: small round holes, two or three beside each other.
  for (let n = 0; n < 54; n++) {
    const r = 1.3 + 3.2 * rand2(n, 3, 983) ** 3, g = n - n % 3, px = (rand2(g, 1, 983) + (n % 3) * 0.02 * (rand2(n, 4, 983) - 0.3)) * N, py = (rand2(g, 2, 983) + (n % 3) * 0.018 * (rand2(n, 5, 983) - 0.5)) * N;
    for (let b = -6; b <= 6; b++) for (let a = -6; a <= 6; a++) { const d = Math.hypot(Math.floor(px) + a - px, (Math.floor(py) + b - py) * 1.2) / r; if (d < 1) { const k = wrap(Math.floor(py) + b) * N + wrap(Math.floor(px) + a), v = Math.min(1, (1 - d) * 2.2); high[k] -= 0.9 * v; tone[k] -= 0.20 * v; } }
  }
  yield* write(data, N, N, high, tone, 165, 0.42);
}

/** The inside: hollows of all sizes, drawn out a little, with thin walls between them. */
function* inside(data: Uint8Array): Generator<undefined, void> {
  const high = new Float32Array(M * M), tone = new Float32Array(M * M), G = 21, warp = cells(7, 7, 955), cloud = cells(3, 3, 956), fine = cells(41, 47, 957), px = new Float32Array(G * G), py = new Float32Array(G * G), pr = new Float32Array(G * G);
  for (let k = 0; k < G * G; k++) { px[k] = rand2(k, 1, 958); py[k] = rand2(k, 2, 958); pr[k] = rand2(k, 3, 958); }
  yield;
  for (let j = 0; j < M; j++) {
    for (let i = 0; i < M; i++) {
      const u = i / M, v = j / M, x = (u + 0.02 * warp(u, v)) * G, y = (v + 0.02 * warp(v, u)) * G, a = Math.floor(x), b = Math.floor(y); let one = 9, two = 9, own = 0;
      for (let q = -1; q <= 1; q++) for (let p = -1; p <= 1; p++) { const k = ((b + q) % G + G) % G * G + ((a + p) % G + G) % G, dx = a + p + px[k] - x, dy = (b + q + py[k] - y) * 1.15, d = Math.hypot(dx, dy) + 0.16 * pr[k]; if (d < one) { two = one; one = d; own = pr[k]; } else if (d < two) two = d; }
      const wall = 1 - smooth(0.05, 0.30, two - one), k = j * M + i; high[k] = wall * 1.1 + 0.14 * fine(u, v) - 0.5 * own * (1 - wall); tone[k] = 0.24 + 0.36 * wall + 0.10 * cloud(u, v) + 0.06 * fine(u, v) + 0.12 * own * (1 - wall);
    }
    if (j % 8 === 7) yield;
  }
  yield* write(data, M, M, high, tone, 110, 0.5);
}

export interface BoneSkin { outside: DataTexture; shell: DataTexture; inside: DataTexture; /** Paints them, in small steps. */ paint(): Generator<undefined, void>; dispose(): void }
export function createSkin(): BoneSkin {
  const make = (n: number, m: number): DataTexture => { const t = new DataTexture(new Uint8Array(n * m * 4).fill(128), n, m, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; return t; }, a = make(N, N / 2), b = make(N, N), c = make(M, M), of = (t: DataTexture): Uint8Array => t.image.data as unknown as Uint8Array;
  return { outside: a, shell: b, inside: c, *paint() { yield* outside(of(a)); a.needsUpdate = true; yield; yield* shell(of(b)); b.needsUpdate = true; yield; yield* inside(of(c)); c.needsUpdate = true; }, dispose() { a.dispose(); b.dispose(); c.dispose(); } };
}

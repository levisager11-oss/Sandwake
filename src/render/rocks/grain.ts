// The skin of the stone, painted once and repeated over every rock: beds of uneven thickness, thin
// cracks between them, joints that run down through one or a few of them, and worn, pitted faces.
import { DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { hash2, rand2 } from "../../world/noise";

export const GRAIN = 512;
const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Smooth noise that repeats after `nx` and `ny` cells; x and y run from 0 to 1. */
function tiled(x: number, y: number, nx: number, ny: number, seed: number): number {
  const px = x * nx, py = y * ny, i = Math.floor(px), j = Math.floor(py), u = px - i, v = py - j;
  const g = (a: number, b: number, dx: number, dy: number): number => { const h = (hash2((a % nx + nx) % nx, (b % ny + ny) % ny, seed) & 15) * Math.PI / 8 + 0.2; return Math.cos(h) * dx + Math.sin(h) * dy; };
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const top = g(i, j, u, v) * (1 - su) + g(i + 1, j, u - 1, v) * su, low = g(i, j + 1, u, v - 1) * (1 - su) + g(i + 1, j + 1, u - 1, v - 1) * su;
  return (top * (1 - sv) + low * sv) * 1.5;
}

export interface Grain {
  texture: DataTexture;
  /** Goes on painting until a time (ms). True when done. */
  paint(until: number): boolean;
  dispose(): void;
}

export function createGrain(): Grain {
  const N = GRAIN, data = new Uint8Array(N * N * 4).fill(128), high = new Float32Array(N * N), tone = new Float32Array(N * N);
  const texture = new DataTexture(data, N, N, RGBAFormat, UnsignedByteType);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter; texture.minFilter = LinearMipmapLinearFilter; texture.generateMipmaps = true;
  texture.anisotropy = 4; texture.needsUpdate = true;

  // The beds, from thin to thick, filling the tile exactly.
  const thick: number[] = [];
  for (let i = 0, sum = 0; i < 12; i++) { const t = 0.35 + 1.9 * rand2(i, 1, 201) ** 2; thick.push(t); sum += t; if (i === 11) thick.forEach((v, k) => { thick[k] = v / sum; }); }
  const base: number[] = [0];
  for (const t of thick) base.push(base[base.length - 1] + t);
  const joints = thick.map((t, b) => {
    // Thick beds break into wide blocks, thin ones into narrow, some hardly at all.
    const n = rand2(b, 2, 201) < 0.3 ? 1 : Math.max(2, Math.round(0.55 / (t + 0.06) * (0.6 + 0.8 * rand2(b, 3, 201))));
    return Array.from({ length: n }, (_, k) => (k + 0.15 + 0.7 * rand2(b, k, 202)) / n);
  });

  let row = 0, stage = 0;
  function heightRow(j: number): void {
    const y = j / N;
    for (let i = 0; i < N; i++) {
      const x = i / N;
      const broad = tiled(x, y, 3, 4, 210), mid = tiled(x, y, 9, 13, 211), fine = tiled(x, y, 31, 43, 212), dots = tiled(x, y, 89, 97, 213);
      // The beds lie a little uneven.
      let at = y + 0.012 * tiled(x, y, 4, 2, 214) + 0.004 * mid;
      at -= Math.floor(at);
      let b = 0;
      while (b < thick.length - 1 && at >= base[b + 1]) b++;
      const from = at - base[b], to = base[b + 1] - at, edge = Math.min(from, to), hard = rand2(b, 4, 201);
      // Rounded edges, a dark crack where two beds meet; not everywhere equally open.
      const open = smooth(-0.35, 0.4, tiled(x, y, 5, 7, 215) + 0.2);
      let h = 0.38 * hard + 0.30 * smooth(0, 0.02, edge) * (0.4 + 0.6 * open) - 0.42 * open * (1 - smooth(0.0012, 0.005, edge));
      let near = 9;
      for (const p of joints[b]) { const wob = p + 0.016 * tiled(x, y, 3, 17, 216) + 0.005 * tiled(x, y, 5, 53, 217); let d = Math.abs(x - wob); d = Math.min(d, 1 - d); near = Math.min(near, d); }
      const gap = smooth(-0.3, 0.35, tiled(x, y, 7, 3, 218));
      h += 0.16 * smooth(0, 0.018, near) * gap - 0.36 * gap * (1 - smooth(0.0012, 0.0045, near));
      h += 0.30 * broad + 0.20 * mid + 0.13 * fine + 0.06 * dots;
      // Hollows where the wind has eaten in.
      h -= 0.30 * smooth(0.28, 0.62, tiled(x, y, 13, 19, 219)) * smooth(-0.1, 0.4, broad);
      high[j * N + i] = h;
      const run = tiled(x, y, 23, 2, 220) + 0.6 * tiled(x, y, 61, 5, 221);
      tone[j * N + i] = 0.5 + 0.30 * (rand2(b, 5, 201) - 0.5) + 0.16 * run + 0.14 * fine + 0.12 * mid + 0.10 * dots;
    }
  }
  function outRow(j: number): void {
    const W = (v: number): number => (v + N) % N;
    for (let i = 0; i < N; i++) {
      const o = (j * N + i) * 4, h = high[j * N + i];
      const dx = (high[j * N + W(i + 1)] - high[j * N + W(i - 1)]) / 2, dy = (high[W(j + 1) * N + i] - high[W(j - 1) * N + i]) / 2;
      let round = 0;
      for (const q of [4, 11]) round += high[j * N + W(i + q)] + high[j * N + W(i - q)] + high[W(j + q) * N + i] + high[W(j - q) * N + i];
      data[o] = Math.max(0, Math.min(255, 127.5 + dx * 620));
      data[o + 1] = Math.max(0, Math.min(255, 127.5 + dy * 620));
      data[o + 2] = Math.max(0, Math.min(255, 255 * (0.74 + (h - round / 8) * 1.5)));
      data[o + 3] = Math.max(0, Math.min(255, 255 * tone[j * N + i]));
    }
  }
  return {
    texture,
    paint(until) {
      if (stage === 2) return true;
      do {
        if (stage === 0) { heightRow(row++); if (row === N) { stage = 1; row = 0; } }
        else { outRow(row++); if (row === N) { stage = 2; texture.needsUpdate = true; return true; } }
      } while (performance.now() < until);
      return false;
    },
    dispose() { texture.dispose(); },
  };
}

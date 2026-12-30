// The skin of the whale, painted from numbers a little at a time: one picture of all of it, with its large folds, its ribs, scars and crusts; and a small one that repeats, with the net of cracks in old leather and its pores.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { hash2, noise } from "../../world/noise";
import { LONG, wideAt } from "../../world/whale-form";
import { HALF } from "./whale.glsl";

const { abs, cos, exp, floor, hypot, max, min, PI, sin, sqrt } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const bell = (x: number): number => exp(-x * x);
/** Points along it and round it; and along each side of the small one. */
export const WIDE = 1024, HIGH = 512, TILE = 512;

/** Dice of its own. */
const dice = (n: number) => (): number => { n = (n * 48271) % 2147483647; return n / 2147483647; };
const picture = (data: Uint8Array, w: number, h: number, repeats: boolean, sharp: number): DataTexture => { const t = new DataTexture(data, w, h, RGBAFormat, UnsignedByteType); t.wrapS = t.wrapT = repeats ? RepeatWrapping : ClampToEdgeWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = sharp; t.needsUpdate = true; return t; };

/** Leather from close by: rg how it slopes, b how high it is, a how pale. In rows; ends with the picture. */
export function* paintPores(sharp: number): Generator<undefined, DataTexture> {
  const n = TILE, h = new Float32Array(n * n), tone = new Float32Array(n * n);
  // Nets of cracks: how far a place is from the line between its two nearest cells. The cells are long, and lie as the skin is drawn.
  const net = (x: number, y: number, many: number, seed: number, long: number): number => {
    const u = x * many, v = y * many / long, i = floor(u), j = floor(v), rows = many / long; let one = 9, two = 9;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const p = ((i + a) % many + many) % many, q = ((j + b) % rows + rows) % rows, r = hash2(p, q, seed), dx = i + a + 0.15 + 0.7 * ((r & 1023) / 1023) - u, dy = j + b + 0.15 + 0.7 * ((r >>> 10 & 1023) / 1023) - v, d = dx * dx + dy * dy; if (d < one) { two = one; one = d; } else if (d < two) two = d; }
    return sqrt(two) - sqrt(one);
  };
  const wrap = (x: number, y: number, f: number, seed: number): number => { const a = noise(x * f, y * f, seed), b = noise((x - 1) * f, y * f, seed), c = noise(x * f, (y - 1) * f, seed), d = noise((x - 1) * f, (y - 1) * f, seed); return (a * (1 - x) + b * x) * (1 - y) + (c * (1 - x) + d * x) * y; };
  for (let j = 0; j < n; j++) {
    for (let i = 0; i < n; i++) {
      const x = i / n, y = j / n, wx = x + 0.012 * wrap(x, y, 9, 1121), wy = y + 0.012 * wrap(x, y, 9, 1122), large = net(wx, wy, 14, 1123, 1), mid = net(wx, wy, 34, 1124, 1), small = net(x, y, 88, 1125, 1), much = 0.5 + 0.9 * wrap(x, y, 5, 1126);
      h[j * n + i] = 0.62 * smooth(0, 0.16, large) + 0.30 * smooth(0, 0.20, mid) * (0.4 + 0.6 * clamp(much, 0, 1)) + 0.10 * smooth(0, 0.30, small) + 0.16 * wrap(x, y, 22, 1127); tone[j * n + i] = 0.5 + 0.42 * wrap(x, y, 14, 1128) + 0.26 * wrap(x, y, 48, 1129);
    }
    yield;
  }
  // Pores and little warts.
  const some = dice(5); for (let k = 0; k < 2600; k++) { const x = some() * n, y = some() * n, r = 1.1 + 2.0 * some() ** 2, up = some() < 0.72 ? -0.34 : 0.20, R = Math.ceil(r * 2); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) h[((floor(y) + b) & (n - 1)) * n + ((floor(x) + a) & (n - 1))] += up * bell(hypot(a, b) / r); if (k % 400 === 399) yield; }
  const out = new Uint8Array(n * n * 4), steep = 1.35;
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const k = j * n + i, dx = (h[j * n + (i + 1 & n - 1)] - h[j * n + (i - 1 & n - 1)]) * steep, dy = (h[(j + 1 & n - 1) * n + i] - h[(j - 1 & n - 1) * n + i]) * steep; out[k * 4] = clamp(127.5 + 127.5 * dx, 0, 255); out[k * 4 + 1] = clamp(127.5 + 127.5 * dy, 0, 255); out[k * 4 + 2] = clamp(h[k] * 225, 0, 255); out[k * 4 + 3] = clamp(tone[k] * 255, 0, 255); } if (j % 8 === 7) yield; }
  return picture(out, n, n, true, sharp);
}

/** All of it: rg how its large folds slope (along it and round it), b how pale it is there, a: less than a half in a crease, more in a crust. */
export function* paintHide(sharp: number): Generator<undefined, DataTexture> {
  const w = WIDE, n = HIGH, h = new Float32Array(w * n), pale = new Float32Array(w * n), crust = new Float32Array(w * n), dx0 = LONG / w, da0 = 2 * HALF / n, some = dice(4242);
  for (let j = 0; j < n; j++) {
    const a = (j + 0.5) * da0 - HALF, m = abs(a), side = a < 0 ? 31 : 0;
    for (let i = 0; i < w; i++) {
      const s = (i + 0.5) * dx0, k = j * w + i, wide = wideAt(s), turn = m / max(1.5, wide); let y = 0, p = 0.42;
      const bx = noise(s / 9, a / 7, 1131 + side), by = noise(s / 5, a / 5, 1132 + side);
      // Long folds along its flanks, that part and meet again; short ones across, behind its head, at its fins and where its tail begins to work.
      const flank = smooth(0.5, 1.0, turn) * smooth(2.7, 2.0, turn), r1 = 1 - abs(noise(s / 21 + 0.25 * bx, a / 1.7 + 0.8 * bx, 1133)), neck = bell((s - 31.5) / 5.5) + 0.8 * bell((s - 40) / 6) * bell((turn - 1.9) / 0.7) + 0.55 * smooth(74, 92, s), r2 = 1 - abs(noise(s / 1.25 + 0.7 * by, a / 9 + 0.3 * bx, 1134));
      y -= 0.42 * flank * smooth(0.80, 0.985, r1) * (0.55 + 0.45 * by) + 0.36 * min(1, neck) * smooth(0.78, 0.98, r2);
      const deep = flank * smooth(0.88, 0.99, r1) * 0.7 + min(1, neck) * smooth(0.88, 0.99, r2) * 0.75;
      // It is old and lean: its ribs show, and the knuckles of its spine.
      y += 0.16 * smooth(33, 38, s) * smooth(66, 56, s) * bell((turn - 1.05) / 0.45) * sin(2 * PI * (s + 1.6 * turn) / 2.7) * (0.6 + 0.4 * bx);
      y += 0.22 * noise(s / 3.4, a / 2.8, 1135) + 0.10 * noise(s / 1.3, a / 1.1, 1136);
      // Bleached on its back by a hundred years of sun; dark round its eye and at its lips; stained in clouds.
      p += 0.20 * smooth(1.1, 0.2, turn) + 0.24 * bx + 0.16 * by + 0.10 * noise(s / 1.6, a / 1.4, 1137) - 0.20 * bell(hypot(s - 28.6, m - 13.5) / 3.5); const c = noise(s / 4.2, a / 3.6, 1138 + side) + 0.5 * noise(s / 1.4, a / 1.3, 1139);
      h[k] = y; pale[k] = p - 0.25 * deep; crust[k] = 0.5 - 0.5 * clamp(deep, 0, 1) + 0.42 * smooth(0.62, 1.0, c);
    }
    yield;
  }
  // --- Scars. A line that is drawn over it: so wide, so deep, and pale.
  function* groove(s0: number, a0: number, way: number, long: number, wide: number, deep: number, light: number, bend: number): Generator<undefined, void> {
    const steps = Math.ceil(long / 0.09); let s = s0, a = a0, d = way; const R = Math.ceil(wide * 2.4 / dx0), Q = Math.ceil(wide * 2.4 / da0);
    for (let q = 0; q < steps; q++) {
      const t = q / steps, thick = wide * (0.35 + 0.65 * sin(PI * min(1, t * 1.15)) ** 0.6), i0 = floor(s / dx0), j0 = floor((a + HALF) / da0); if (i0 < 2 || i0 > w - 3 || j0 < 2 || j0 > n - 3) return;
      for (let b = -Q; b <= Q; b++) for (let c = -R; c <= R; c++) { const i = i0 + c, j = j0 + b; if (i < 0 || i >= w || j < 0 || j >= n) continue; const e = hypot((i + 0.5) * dx0 - s, (j + 0.5) * da0 - HALF - a) / thick; if (e > 2.3) continue; const k = j * w + i, g = bell(e / 0.7), lip = bell((e - 1.35) / 0.4), f = 0.09 / thick * 0.62; h[k] += (-deep * g + deep * 0.45 * lip) * f; pale[k] += (light * bell(e / 0.95) - pale[k] * 0.0) * f * (pale[k] < 0.95 ? 1 : 0); }
      s += cos(d) * 0.09; a += sin(d) * 0.09; d += bend * 0.09; if (q % 24 === 23) yield;
    }
  }
  for (let k = 0; k < 74; k++) { const s = 6 + 96 * some(), a = (some() * 2 - 1) * min(26, wideAt(s) * 2.3), way = (some() < 0.7 ? 0 : PI / 2) + (some() - 0.5) * 1.5, long = 1.5 + 9 * some() ** 2, many = some() < 0.35 ? 3 + floor(some() * 2) : 1, bend = (some() - 0.5) * 0.16, wide = 0.10 + 0.22 * some() ** 2; for (let m = 0; m < many; m++) yield* groove(s + m * 0.55 * sin(way), a + m * 0.55 * cos(way), way, long * (0.8 + 0.3 * some()), wide, 0.22, 0.55, bend); yield; }
  // Three that everybody remembers: across its back, over its left eye, and one that has torn its flank.
  yield* groove(47, -15, 1.05, 24, 0.75, 0.6, 0.62, -0.012); yield; yield* groove(21, -9.5, 0.62, 17, 0.42, 0.42, 0.66, 0.03); yield; yield* groove(69, 6, 2.5, 19, 0.62, 0.55, 0.60, 0.02); yield;
  // Round ones, where something has let go of it that had sucked itself fast; and pits.
  for (let k = 0; k < 190; k++) { const s = 4 + 100 * some(), a = (some() * 2 - 1) * min(28, wideAt(s) * 2.6), r = 0.18 + 0.55 * some() ** 2, ring = some() < 0.55, i0 = floor(s / dx0), j0 = floor((a + HALF) / da0), R = Math.ceil(r * 1.8 / dx0), Q = Math.ceil(r * 1.8 / da0); for (let b = -Q; b <= Q; b++) for (let c = -R; c <= R; c++) { const i = i0 + c, j = j0 + b; if (i < 0 || i >= w || j < 0 || j >= n) continue; const e = hypot((i + 0.5) * dx0 - s, (j + 0.5) * da0 - HALF - a) / r, g = ring ? bell((e - 0.9) / 0.28) : bell(e / 0.6); h[j * w + i] += ring ? 0.10 * g : -0.16 * g; pale[j * w + i] += 0.34 * g; } if (k % 12 === 11) yield; }
  // Where barnacles have sat and gone: crusts.
  for (const [s, a, r] of [[29, 19, 3.4], [29, -20, 2.8], [46, 4.6, 3.8], [40, -6.6, 2.6], [58, -2.9, 4.2], [72, 5.2, 3.0], [84, -1.9, 2.6], [50, 16, 3.8], [62, -12.5, 3.4], [96, 0.8, 2.2]] as const) { const i0 = floor((s - r * 1.5) / dx0), i1 = floor((s + r * 1.5) / dx0), j0 = floor((a - r * 1.3 + HALF) / da0), j1 = floor((a + r * 1.3 + HALF) / da0); for (let j = max(0, j0); j <= min(n - 1, j1); j++) { if (j % 12 === 0) yield; for (let i = max(0, i0); i <= min(w - 1, i1); i++) { const x = (i + 0.5) * dx0, y = (j + 0.5) * da0 - HALF, e = hypot((x - s) / 1.3, y - a) / r + 0.35 * noise(x / 1.1, y / 1.1, 1141), g = smooth(1.0, 0.55, e); if (g > 0) { const k = j * w + i; crust[k] = max(crust[k], 0.5 + 0.5 * g); h[k] += g * (0.12 + 0.16 * noise(x / 0.45, y / 0.45, 1142)); } } } yield; }
  const out = new Uint8Array(w * n * 4);
  for (let j = 0; j < n; j++) { for (let i = 0; i < w; i++) { const k = j * w + i, ds = (h[j * w + min(w - 1, i + 1)] - h[j * w + max(0, i - 1)]) / (2 * dx0), da = (h[min(n - 1, j + 1) * w + i] - h[max(0, j - 1) * w + i]) / (2 * da0); out[k * 4] = clamp(127.5 + 98 * ds, 0, 255); out[k * 4 + 1] = clamp(127.5 + 98 * da, 0, 255); out[k * 4 + 2] = clamp(pale[k] * 255, 0, 255); out[k * 4 + 3] = clamp(crust[k] * 255, 0, 255); } if (j % 4 === 3) yield; }
  return picture(out, w, n, false, sharp);
}

// The skin of the whale, painted from numbers a little at a time: one picture of all of it, with its large folds, its ribs, scars and crusts; and a small one that repeats, with the wrinkles that cross each other in old leather, a crack here and there, and its pores.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { hash2, noise } from "../../world/noise";
import { HINGE, LONG, MOUTH, wideAt } from "../../world/whale-form";
import { crusts } from "./crusts";
import { arc } from "./parts";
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
      const x = i / n, y = j / n, slow = wrap(x, y, 4, 1121), other = wrap(x, y, 5, 1122), quick = wrap(x, y, 13, 1130), wx = x + 0.030 * slow + 0.012 * quick, wy = y + 0.030 * other - 0.012 * quick;
      // Wrinkles run across it in four ways, wander, and come and go: no two meet at the same angle. (Whole numbers, so that the picture goes on at its edge.)
      let lines = 0; for (const [u, v, w, much] of [[7, 4, 1.7, 1.0], [5, -8, 1.5, 0.9], [17, 9, 2.6, 0.55], [12, -19, 2.4, 0.5]] as const) { const p = 1 - abs(sin(PI * (u * x + v * y) + w * (much > 0.7 ? 2.3 * slow + other : 2.6 * other - slow) + 0.9 * quick)), here = smooth(-0.25, 0.45, sin(5 * slow * u + 4 * other * v)); lines += much * here * (p > 0.62 ? ((p - 0.62) / 0.38) ** 2 : 0); }
      // And only here and there has it cracked.
      const old = smooth(0.12, 0.55, slow + 0.4 * quick), crack = old > 0.01 ? old * smooth(0.11, 0, net(wx, wy, 13, 1123, 1)) : 0, grain = net(x + 0.01 * quick, y, 76, 1125, 1);
      h[j * n + i] = 0.72 - 0.44 * min(1.2, lines) - 0.40 * crack + 0.13 * smooth(0, 0.34, grain) + 0.15 * wrap(x, y, 24, 1127) + 0.10 * quick; tone[j * n + i] = 0.5 + 0.42 * wrap(x, y, 14, 1128) + 0.26 * wrap(x, y, 48, 1129);
    }
    yield;
  }
  // Pores and little warts.
  const some = dice(5); for (let k = 0; k < 3200; k++) { const x = some() * n, y = some() * n, r = 1.0 + 1.9 * some() ** 2.4, up = some() < 0.76 ? -0.32 : 0.18, R = Math.ceil(r * 2); for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) h[((floor(y) + b) & (n - 1)) * n + ((floor(x) + a) & (n - 1))] += up * bell(hypot(a, b) / r); if (k % 400 === 399) yield; }
  const out = new Uint8Array(n * n * 4), steep = 1.35;
  for (let j = 0; j < n; j++) { for (let i = 0; i < n; i++) { const k = j * n + i, dx = (h[j * n + (i + 1 & n - 1)] - h[j * n + (i - 1 & n - 1)]) * steep, dy = (h[(j + 1 & n - 1) * n + i] - h[(j - 1 & n - 1) * n + i]) * steep; out[k * 4] = clamp(127.5 + 127.5 * dx, 0, 255); out[k * 4 + 1] = clamp(127.5 + 127.5 * dy, 0, 255); out[k * 4 + 2] = clamp(h[k] * 225, 0, 255); out[k * 4 + 3] = clamp(tone[k] * 255, 0, 255); } if (j % 8 === 7) yield; }
  return picture(out, n, n, true, sharp);
}

/** All of it: rg how its large folds slope (along it and round it), b how pale it is there, a: less than a half in a crease, more in a crust. */
export function* paintHide(sharp: number): Generator<undefined, DataTexture> {
  const w = WIDE, n = HIGH, h = new Float32Array(w * n), pale = new Float32Array(w * n), crust = new Float32Array(w * n), dx0 = LONG / w, da0 = 2 * HALF / n, some = dice(4242);
  for (let j = 0; j < n; j++) {
    const a = (j + 0.5) * da0 - HALF, m = abs(a);
    for (let i = 0; i < w; i++) {
      const s = (i + 0.5) * dx0, k = j * w + i, wide = wideAt(s), turn = m / max(1.5, wide); let y = 0, p = 0.42;
      const bx = noise(s / 9, a / 7, 1131), by = noise(s / 5, a / 5, 1132);
      // Long folds along its flanks, that part and meet again; short ones across, behind its head, at its fins and where its tail begins to work.
      const above = smooth(2.05, 1.55, turn), flank = smooth(0.5, 1.0, turn) * smooth(2.7, 2.0, turn), r1 = 1 - abs(noise(s / 13 + 0.35 * bx, a / 2.3 + 1.5 * bx + 0.7 * by + s / 34, 1133)), some_ = smooth(-0.35, 0.45, noise(s / 7.5, a / 4.2, 1145)), neck = (bell((s - 31.5) / 5.5) + 0.6 * bell((s - 40) / 6) * bell((turn - 1.6) / 0.6)) * (0.10 + 0.90 * above) + 0.55 * smooth(74, 92, s), r2 = 1 - abs(noise(s / 1.25 + 0.7 * by, a / 9 + 0.3 * bx, 1134));
      y -= 0.50 * flank * smooth(0.80, 0.985, r1) * (0.15 + 0.85 * some_) + 0.50 * min(1, neck) * smooth(0.76, 0.98, r2);
      const deep = flank * (0.1 + 0.9 * some_) * smooth(0.88, 0.99, r1) * 0.7 + min(1, neck) * smooth(0.88, 0.99, r2) * 0.75;
      // It is old and lean: its ribs show, and the knuckles of its spine.
      y += 0.16 * smooth(33, 38, s) * smooth(66, 56, s) * bell((turn - 1.05) / 0.45) * sin(2 * PI * (s + 1.6 * turn) / 2.7) * (0.6 + 0.4 * bx);
      y += 0.32 * noise(s / 3.4, a / 2.8, 1135) + 0.12 * noise(s / 1.3, a / 1.1, 1136);
      // Loose skin hangs in shallow folds that cross each other, everywhere a little.
      const g1 = 1 - abs(noise(s / 5.5 + a / 7.5, (a - s * 0.55) / 2.1 + 0.6 * by, 1143)), g2 = 1 - abs(noise(s / 6.5 - a / 6.0, (a + s * 0.7) / 2.6 + 0.6 * bx, 1144)), loose = (0.35 + 0.65 * smooth(-0.2, 0.5, bx + 0.5 * by)) * (s < 62 ? 0.15 + 0.85 * above : 1); y -= loose * (0.20 * smooth(0.80, 0.99, g1) + 0.17 * smooth(0.82, 0.99, g2));
      // Bleached on its back by a hundred years of sun; dark round its eye and at its lips; stained in clouds.
      p += 0.20 * smooth(1.1, 0.2, turn) + 0.24 * bx + 0.16 * by + 0.10 * noise(s / 1.6, a / 1.4, 1137) - 0.20 * bell(hypot(s - 28.6, m - 13.5) / 3.5); const c = noise(s / 4.2, a / 3.6, 1138) + 0.5 * noise(s / 1.4, a / 1.3, 1139);
      const fine = loose * 0.45 * max(smooth(0.92, 1, g1), smooth(0.93, 1, g2)); h[k] = y; pale[k] = p - 0.25 * deep - 0.10 * fine; crust[k] = 0.5 - 0.5 * clamp(deep + fine, 0, 1) + 0.42 * smooth(0.62, 1.0, c);
    }
    yield;
  }
  // --- Scars. A line that is drawn over it: so wide, so deep, and pale.
  function* groove(s0: number, a0: number, way: number, long: number, wide: number, deep: number, light: number, bend: number): Generator<undefined, void> {
    const steps = Math.ceil(long / 0.09); let s = s0, a = a0, d = way; const R = Math.ceil(wide * 2.4 / dx0), Q = Math.ceil(wide * 2.4 / da0);
    for (let q = 0; q < steps; q++) {
      const t = q / steps, thick = wide * (0.35 + 0.65 * sin(PI * min(1, t * 1.15)) ** 0.6), i0 = floor(s / dx0), j0 = floor((a + HALF) / da0); if (i0 < 2 || i0 > w - 3 || j0 < 2 || j0 > n - 3) return;
      for (let b = -Q; b <= Q; b++) for (let c = -R; c <= R; c++) { const i = i0 + c, j = j0 + b; if (i < 0 || i >= w || j < 0 || j >= n) continue; const e = hypot((i + 0.5) * dx0 - s, (j + 0.5) * da0 - HALF - a) / thick; if (e > 2.3) continue; const k = j * w + i, g = bell(e / 0.7), lip = bell((e - 1.35) / 0.4), f = 0.09 / thick * 0.62; h[k] += (-deep * g + deep * 0.45 * lip) * f; pale[k] += light * bell(e / 0.95) * f * (pale[k] < 1.2 ? 1 : 0); if (light < 0) crust[k] -= 0.45 * bell(e / 0.7) * f; }
      s += cos(d) * 0.09; a += sin(d) * 0.09; d += bend * 0.09; if (q % 24 === 23) yield;
    }
  }
  // Everything it has met has written on it: long pale lines that cross each other whichever way, some straight as a rope that has cut, some in fours and fives from teeth that slid off; and many short ones.
  const anywhere = (): [number, number] => { const s = 7 + 92 * some(); return [s, (some() * 2 - 1) * min(26, wideAt(s) * 2.3)]; };
  for (let k = 0; k < 62; k++) { const [s, a] = anywhere(); yield* groove(s, a, PI * 2 * some(), 7 + 17 * some() ** 1.5, 0.11 + 0.12 * some() ** 2, 0.15 + 0.10 * some(), 0.62 + 0.35 * some(), (some() - 0.5) * 0.09); yield; }
  for (let k = 0; k < 21; k++) { const [s, a] = anywhere(), way = PI * 2 * some(), many = 4 + floor(some() * 3), apart = 0.36 + 0.30 * some(), long = 3 + 6 * some(), bend = (some() - 0.5) * 0.14; for (let m = 0; m < many; m++) { const on = (some() - 0.5) * 1.2; yield* groove(s - m * apart * sin(way) + on * cos(way), a + m * apart * cos(way) + on * sin(way), way + 0.05 * (some() - 0.5), long * (0.6 + 0.5 * some()), 0.11 + 0.05 * some(), 0.14, 0.70, bend); } yield; }
  for (let k = 0; k < 190; k++) { const [s, a] = anywhere(); yield* groove(s, a, PI * 2 * some(), 0.8 + 3.2 * some() ** 2, 0.09 + 0.12 * some() ** 2, 0.14, 0.45 + 0.4 * some(), (some() - 0.5) * 0.5); if (k % 4 === 3) yield; }
  // Behind the corner of its mouth its cheek has fallen into folds: the first goes on where its lips end, the others round that.
  const corner = arc(HINGE, MOUTH); for (const side of [1, -1]) for (const [s, a, way, long, wide, deep, bend] of [[26.6, 0.1, 0.10, 6.6, 0.46, 1.05, 0.13], [27.6, -0.75, 0.02, 4.6, 0.30, 0.62, 0.19], [27.4, 0.95, 0.55, 4.8, 0.32, 0.66, 0.10], [28.6, 1.95, 0.75, 3.8, 0.26, 0.44, 0.06], [29.6, 0.55, 0.95, 2.6, 0.22, 0.34, 0.10]] as const) { yield* groove(s, side * (corner + a), side * way, long, wide, deep, -0.22, side * bend); yield; }
  // Three that everybody remembers: across its back, over its left eye, and one that has torn its flank.
  yield* groove(47, -15, 1.05, 24, 0.75, 0.6, 0.62, -0.012); yield; yield* groove(21, -9.5, 0.62, 17, 0.42, 0.42, 0.66, 0.03); yield; yield* groove(69, 6, 2.5, 19, 0.62, 0.55, 0.60, 0.02); yield;
  // Round ones, where something has let go of it that had sucked itself fast; and pits.
  for (let k = 0; k < 190; k++) { const s = 4 + 100 * some(), a = (some() * 2 - 1) * min(28, wideAt(s) * 2.6), r = 0.18 + 0.55 * some() ** 2, ring = some() < 0.55, i0 = floor(s / dx0), j0 = floor((a + HALF) / da0), R = Math.ceil(r * 1.8 / dx0), Q = Math.ceil(r * 1.8 / da0); for (let b = -Q; b <= Q; b++) for (let c = -R; c <= R; c++) { const i = i0 + c, j = j0 + b; if (i < 0 || i >= w || j < 0 || j >= n) continue; const e = hypot((i + 0.5) * dx0 - s, (j + 0.5) * da0 - HALF - a) / r, g = ring ? bell((e - 0.9) / 0.28) : bell(e / 0.6); h[j * w + i] += ring ? 0.10 * g : -0.16 * g; pale[j * w + i] += 0.34 * g; } if (k % 12 === 11) yield; }
  // Where barnacles have sat and gone: crusts.
  for (const [s, a, r] of [[33, 13.5, 2.2], [31.5, -10.5, 1.9], [46, 4.6, 3.0], [40, -6.6, 2.2], [58, -2.9, 3.2], [66, 0.7, 1.8], [73, 5.0, 2.2], [84, -1.9, 2.0], [52, 15, 2.4], [96, 0.6, 1.6], [12.5, -4.2, 2.0], [18.5, 6.4, 2.0], [23.4, -3.2, 1.7]] as const) { const i0 = floor((s - r * 1.5) / dx0), i1 = floor((s + r * 1.5) / dx0), j0 = floor((a - r * 1.3 + HALF) / da0), j1 = floor((a + r * 1.3 + HALF) / da0); for (let j = max(0, j0); j <= min(n - 1, j1); j++) { if (j % 12 === 0) yield; for (let i = max(0, i0); i <= min(w - 1, i1); i++) { const x = (i + 0.5) * dx0, y = (j + 0.5) * da0 - HALF, e = hypot((x - s) / 1.3, y - a) / r + 0.35 * noise(x / 1.1, y / 1.1, 1141), g = smooth(1.0, 0.55, e); if (g > 0) { const k = j * w + i; crust[k] = max(crust[k], 0.5 + 0.5 * g); h[k] += g * (0.12 + 0.16 * noise(x / 0.45, y / 0.45, 1142)); } } } yield; }
  // Round the foot of every large one that is there still the skin has swollen, and there is a dark rim with sand in it.
  { let q = 0; for (const c of crusts(4)) { if (!c.painted || c.size < 0.09) continue; const r = c.size, i0 = floor(c.s / dx0), j0 = floor((c.round + HALF) / da0), R = Math.ceil(r * 2.6 / dx0), Q = Math.ceil(r * 2.6 / da0); for (let b = -Q; b <= Q; b++) for (let a = -R; a <= R; a++) { const i = i0 + a, j = j0 + b; if (i < 0 || i >= w || j < 0 || j >= n) continue; const k = j * w + i, e = hypot((i + 0.5) * dx0 - c.s, (j + 0.5) * da0 - HALF - c.round) / r, rim = bell((e - 1.15) / 0.38); h[k] += 0.10 * r * bell(e / 1.9); pale[k] -= 0.16 * rim * min(1, r / 0.2); crust[k] = min(crust[k], 0.5) - 0.34 * rim * min(1, r / 0.2); } if (++q % 10 === 0) yield; } }
  const out = new Uint8Array(w * n * 4);
  for (let j = 0; j < n; j++) { for (let i = 0; i < w; i++) { const k = j * w + i, ds = (h[j * w + min(w - 1, i + 1)] - h[j * w + max(0, i - 1)]) / (2 * dx0), da = (h[min(n - 1, j + 1) * w + i] - h[max(0, j - 1) * w + i]) / (2 * da0); out[k * 4] = clamp(127.5 + 98 * ds, 0, 255); out[k * 4 + 1] = clamp(127.5 + 98 * da, 0, 255); out[k * 4 + 2] = clamp(pale[k] * 204, 0, 255); out[k * 4 + 3] = clamp(crust[k] * 255, 0, 255); } if (j % 4 === 3) yield; }
  return picture(out, w, n, false, sharp);
}

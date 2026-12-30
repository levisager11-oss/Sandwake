// The body of the whale at rest, stretched out straight, as numbers: how wide, how high and how deep it is at every place along it, how its two jaws are cut, where its fins grow and where its eye sits. The picture is
// made of this (src/render/whale/build.ts), and so is what one lands, stands and runs into (whale-body.ts). Metres: `s` from the tip of its nose towards its tail, `b` to its right, `h` up from the middle of it.

const { abs, cos, max, min, PI, sin, sign } = Math;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k, bell = (x: number): number => Math.exp(-x * x);

/** Its length; where its jaws are hinged, and how high; where its eye sits, how high, and how large it is across; where its fins grow and how long they are; where its fluke begins, how wide that is. */
export const LONG = 112, HINGE = 27, CORNER = -1.2, EYE = { s: 28.6, h: 1.0, r: 1.12 }, FIN = { s: 38, h: -3.6, long: 31 }, FLUKE = { s: 103.5, wide: 17.5 };
/** Its skull does not bend: up to here it is one piece. */
export const SKULL = 30;

/** A smooth line through points that never swings past them. */
export function line(at: readonly (readonly [number, number])[]): (x: number) => number {
  const n = at.length, m = new Float64Array(n), d = (i: number): number => (at[i + 1][1] - at[i][1]) / (at[i + 1][0] - at[i][0]);
  for (let i = 1; i < n - 1; i++) { const a = d(i - 1), b = d(i); m[i] = a * b <= 0 ? 0 : 2 * a * b / (a + b); } m[0] = d(0); m[n - 1] = d(n - 2);
  return (x) => {
    if (x <= at[0][0]) return at[0][1]; if (x >= at[n - 1][0]) return at[n - 1][1];
    let i = 0; while (x > at[i + 1][0]) i++; const w = at[i + 1][0] - at[i][0], t = (x - at[i][0]) / w, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * at[i][1] + (t3 - 2 * t2 + t) * w * m[i] + (3 * t2 - 2 * t3) * at[i + 1][1] + (t3 - t2) * w * m[i + 1];
  };
}
/** Half its width, with the lower jaw round the upper one; how high its back stands and how deep its belly hangs. */
export const wideAt = line([[-1.6, 0.4], [0, 2.7], [3, 5.1], [8, 7.3], [15, 8.7], [22, 9.3], [28, 9.7], [36, 10.0], [46, 9.8], [58, 8.7], [70, 6.9], [82, 4.7], [92, 2.9], [100, 1.65], [105, 1.15], [110, 0.7]]);
export const topAt = line([[-1.6, 0], [0, 0.5], [3, 1.55], [8, 2.6], [15, 3.9], [21, 5.2], [24.5, 6.5], [27, 6.8], [34, 7.5], [44, 7.9], [56, 7.5], [68, 6.3], [80, 4.8], [91, 3.4], [100, 2.35], [105, 1.6], [110, 0.7]]);
export const deepAt = line([[-1.6, 0.9], [0, 2.0], [3, 3.6], [8, 5.6], [15, 7.4], [22, 8.4], [30, 8.9], [40, 8.9], [52, 8.1], [64, 6.8], [78, 5.0], [90, 3.5], [100, 2.3], [105, 1.5], [110, 0.6]]);
/** The upper jaw alone: half as wide as this, and its rim, from which the baleen hangs, so high. The lower lip closes over that, but for one place behind its chin, where it sinks. */
export const jawAt = line([[-0.4, 0.1], [0, 1.0], [1.2, 2.5], [4, 4.3], [9, 6.1], [16, 7.6], [22, 8.6], [27, 9.62]]);
export const rimAt = line([[0, -1.5], [3, -0.9], [9, -0.1], [16, 0.35], [22, 0.0], [27, CORNER]]);
export const lipAt = line([[-1.6, -1.6], [0, -1.25], [2.6, -0.50], [6.2, -0.30], [9.6, -0.38], [13, 0.30], [17.5, 1.05], [21.5, 0.80], [24.8, -0.35], [27, CORNER]]);
/** So thick is the lower lip (m). */
export const LIP = 1.0;
/** How boxy its cut is: 2 is an oval; its tail stock is a keel above and below. */
const cutAt = line([[0, 2.0], [15, 2.25], [34, 2.3], [70, 2.05], [92, 1.6], [105, 1.5]]);
/** The hump of its back, and the knuckles that follow it along its ridge: how much higher the ridge is there (m), and how wide that is as a share of its half width. */
const ridge = (s: number): number => { const hump = s < 66 ? bell((s - 66) / 5.6) : bell((s - 66) / 3.0); let y = 2.5 * hump; for (let k = 0; k < 9; k++) y += (0.75 - 0.05 * k) * bell((s - 72.5 - 3.3 * k) / 1.15); return y; };
const RIDGE = 0.2;
/** From the blowholes a keel runs to the tip of its nose; round the blowholes the skin stands up like a wall. */
const keel = (s: number, q: number): number => 0.42 * bell(q / 0.10) * smooth(1, 5, s) * (1 - smooth(18.5, 22, s)) + 0.75 * smooth(19.5, 23, s) * (1 - smooth(25.2, 27.6, s)) * bell((q * 9 - 0) / 2.6) - 0.5 * bell((s - 24.9) / 1.0) * (bell((q * 9 - 0.75) / 0.34) + bell((q * 9 + 0.75) / 0.34));

/** Where the skin of the trunk is, `a` round it (0 its back, PI its belly, to its right first). */
export function trunk(s: number, a: number, out: { b: number; h: number }): void {
  const n = 2 / cutAt(s), c = cos(a), q = sin(a), w = wideAt(s), up = c > 0; const b = sign(q) * abs(q) ** n;
  out.b = w * b; out.h = (up ? topAt(s) : -deepAt(s)) * abs(c) ** n; if (up) out.h += (ridge(s) * bell(b / RIDGE) + keel(s, b)) * c;
}
/** Round the trunk the corner of its mouth lies here, to each side. */
export const MOUTH = ((): number => PI / 2 + Math.asin((-CORNER / deepAt(HINGE)) ** (cutAt(HINGE) / 2)))();
/** The outside of the upper jaw: `j` from -1, its left rim, over its back to 1. At the hinge it is the trunk. */
export function upper(s: number, j: number, out: { b: number; h: number }): void {
  const k = smooth(HINGE, HINGE - 5, s); trunk(s, j * MOUTH, out); if (k <= 0) return;
  const r = rimAt(s), t = topAt(s), q = sin(j * PI / 2), c = cos(j * PI / 2), b = jawAt(s) * sign(q) * abs(q) ** 0.82, h = r + (t - r) * c ** 0.72 + keel(s, q) * c;
  out.b = mix(out.b, b, k); out.h = mix(out.h, h, k);
}
/** The outside of the lower jaw: `j` from -1, its left lip, under its throat to 1. */
export function lower(s: number, j: number, out: { b: number; h: number }): void {
  const k = smooth(HINGE, HINGE - 5, s), a = j < 0 ? -MOUTH - (PI - MOUTH) * (1 + j) : MOUTH + (PI - MOUTH) * (1 - j); trunk(s, a, out); if (k <= 0) return;
  const l = lipAt(s), d = deepAt(s), q = sin(j * PI / 2), c = cos(j * PI / 2), b = wideAt(s) * sign(q) * abs(q) ** 0.62, h = l - (d + l) * c ** 0.85;
  out.b = mix(out.b, b, k); out.h = mix(out.h, h, k);
}
const p = { b: 0, h: 0 };

/** Heights of its back: for every half metre along it, and so many shares of its half width to each side. The skin is drawn as straight pieces between points, and here they are straight pieces, too. */
const EACH = 0.5, ACROSS = 48, ROUND = 220;
const rows = new Map<number, Float32Array>();
function row(i: number): Float32Array {
  let r = rows.get(i); if (r) return r; r = new Float32Array(ACROSS + 1).fill(-99); const s = i * EACH, w = wideAt(s);
  const lay = (each: (j: number) => void, from: number, to: number): void => { let b0 = 0, h0 = 0; for (let k = 0; k <= ROUND; k++) { each(from + (to - from) * k / ROUND); const { b, h } = p; if (k) { const lo = min(b0, b), hi = max(b0, b); for (let m = Math.ceil(lo / w * ACROSS); m <= hi / w * ACROSS && m <= ACROSS; m++) if (m >= 0) r![m] = max(r![m], hi - lo < 1e-9 ? max(h0, h) : h0 + (h - h0) * (m / ACROSS * w - b0) / (b - b0)); } b0 = b; h0 = h; } };
  if (s < HINGE) { lay((j) => upper(s, j, p), 0, 1); const l = lipAt(s); for (let m = Math.ceil((1 - LIP / w) * ACROSS); m <= ACROSS; m++) if (m > 0) r[m] = max(r[m], l); } else lay((a) => trunk(s, a, p), 0, PI * 0.75);
  // (At its widest there is only one point, and rounding may miss it. And between the upper jaw and the lip that closes over it there is a gap no foot falls into.)
  if (r[ACROSS] < -90) r[ACROSS] = r[ACROSS - 1] < -90 ? 0 : 2 * r[ACROSS - 1] - r[ACROSS - 2];
  for (let m = 1; m < ACROSS; m++) if (r[m] < -90) { let k = m; while (r[k] < -90) k++; for (let q = m; q < k; q++) r[q] = mix(r[m - 1], r[k], (q - m + 1) / (k - m + 1)); m = k; }
  rows.set(i, r); return r;
}
/** How high its skin lies over the middle of it, `s` along and `b` aside; -Infinity beside it. */
export function skinAt(s: number, b: number): number {
  if (s < -1 || s > 109) return -Infinity; const w = wideAt(s), q = abs(b) / w * ACROSS; if (q > ACROSS) return -Infinity;
  const x = s / EACH, i = Math.floor(x), t = x - i, m = min(ACROSS - 1, Math.floor(q)), u = q - m, one = row(i), two = row(i + 1);
  return mix(mix(one[m], one[m + 1], u), mix(two[m], two[m + 1], u), t);
}
/** So thick it is there, taken as a rod: for whatever only wants to know whether it runs into it. */
export const thickAt = (s: number): number => (wideAt(s) * 2 + topAt(s) + deepAt(s)) / 4;

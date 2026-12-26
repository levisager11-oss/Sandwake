// What the clothes of the people inside are like, in one picture of five squares. Three hold folds, laid stroke by stroke the way cloth
// falls: gathered under a sash, fanned out from a shoulder, pressed together in the crook of an arm, wound round a head. Two are the cloth
// itself from close by (threads, some thicker, some paler) and leather. Red and green: how a surface leans; blue: how high it is; the last: tone.
// The folds are used twice: they bend the nets the clothes are made of (sew.ts, folk.glsl.ts), and they turn them in the light.
import { DataArrayTexture, LinearFilter, LinearMipmapLinearFilter, NoColorSpace, RepeatWrapping, RGBAFormat, UnsignedByteType } from "three";
import { dice, noiseLayers, stretch, TILE } from "../../craft/paint";
import { bell, clamp, ease, mix } from "../../pilot/form";

export const SIDE_OF_WEAVE = 512;
const N = SIDE_OF_WEAVE;
/** The squares. The first two hold two things each, one above the other. */
export const FALLS = 0, BODICE = 1, WOUND = 2, CLOTH = 3, HIDE = 4, SQUARES = 5;
/** So many metres of folds a half of a square shows, round about and down: skirts, cloaks, the upper part of a robe, a sleeve; and the whole square of what is wound. */
export const SKIRT_OF = [2.3, 0.98], CLOAK_OF = [1.5, 1.2], TRUNK_OF = [1.26, 0.50], SLEEVE_OF = [0.58, 0.58], WOUND_OF = [0.9, 0.30] as const;
/** Metres that a square of cloth and one of leather shows. */
export const THREADS = 0.26, GRAIN = 0.30;
/** The steepest a fold leans, for each half of a width (height 0 to 1, per width of the square). */
export const STEEP = 72;

/** A place of the picture where folds lie: its own metres, and the rows it has. */
interface Field { layer: number; wide: number; high: number; from: number; rows: number; /** Whether it begins anew at its lower edge. */ round: boolean }
const HALF = N / 2, FIELDS = {
  skirt: { layer: FALLS, wide: SKIRT_OF[0], high: SKIRT_OF[1], from: 0, rows: HALF, round: false }, cloak: { layer: FALLS, wide: CLOAK_OF[0], high: CLOAK_OF[1], from: HALF, rows: HALF, round: false },
  trunk: { layer: BODICE, wide: TRUNK_OF[0], high: TRUNK_OF[1], from: 0, rows: HALF, round: false }, sleeve: { layer: BODICE, wide: SLEEVE_OF[0], high: SLEEVE_OF[1], from: HALF, rows: HALF, round: false },
  wound: { layer: WOUND, wide: WOUND_OF[0], high: WOUND_OF[1], from: 0, rows: N, round: true },
} satisfies Record<string, Field>;
export type FieldName = keyof typeof FIELDS;
/** Where a place of a field (0 to 1 both ways) lies in its square. (A little inside, so that no field sees its neighbour.) */
export const placed = (name: FieldName, v: number): number => { const f = FIELDS[name]; return f.round ? v : (f.from + 3 + clamp(v, 0, 1) * (f.rows - 7)) / N; };

export interface Folds { high: Float32Array[]; }
/** How high the folds are at a place, 0 to 1. */
export function foldAt(f: Folds, layer: number, u: number, v: number): number {
  const h = f.high[layer], x = (u - Math.floor(u)) * N - 0.5, y = (v - Math.floor(v)) * N - 0.5, i = Math.floor(x), j = Math.floor(y), a = x - i, b = y - j, M = N - 1, r0 = (j & M) * N, r1 = ((j + 1) & M) * N, c0 = i & M, c1 = (i + 1) & M;
  const top = h[r0 + c0] + (h[r0 + c1] - h[r0 + c0]) * a, low = h[r1 + c0] + (h[r1 + c1] - h[r1 + c0]) * a; return top + (low - top) * b;
}

/** Two folds that meet run into one. */
const JOINS = 0.12, join = (a: number, b: number): number => { const h = Math.max(JOINS - Math.abs(a - b), 0) / JOINS; return Math.max(a, b) + h * h * JOINS * 0.25; };
/**
 * One fold: from here to there (m), bent to one side by so much, so wide at both ends, so high, leaning over to one side (-1 to 1), and how far from its ends it has its full height (shares of its length).
 */
function* fold(h: Float32Array, f: Field, x0: number, y0: number, x1: number, y1: number, bend: number, w0: number, w1: number, deep: number, lean = 0, grows = 0.3, ends = 0.3): Generator<void> {
  const dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy, l = Math.sqrt(l2), px = N / f.wide, py = f.rows / f.high, w = Math.max(w0, w1) + Math.abs(bend), nx = -dy / l, ny = dx / l;
  const i0 = Math.floor((Math.min(x0, x1) - w) * px), i1 = Math.ceil((Math.max(x0, x1) + w) * px), j0 = Math.floor((Math.min(y0, y1) - w) * py), j1 = Math.ceil((Math.max(y0, y1) + w) * py), M = N - 1;
  for (let j = f.round ? j0 : Math.max(0, j0); j <= (f.round ? j1 : Math.min(f.rows - 1, j1)); j++) {
    const row = (f.from + (f.round ? j & M : j)) * N, y = (j + 0.5) / py - y0;
    for (let i = i0; i <= i1; i++) {
      const x = (i + 0.5) / px - x0, t = (x * dx + y * dy) / l2; if (t <= 0 || t >= 1) continue;
      let q = (x * nx + y * ny - bend * 4 * t * (1 - t)) / (w0 + (w1 - w0) * t); if (q <= -1 || q >= 1) continue;
      // (Cloth leans over: one side of a fold is steeper than the other.)
      q += lean * (1 - q * q) * 0.45; const c = 1 - q * q, up = t < grows ? t / grows : 1, down = 1 - t < ends ? (1 - t) / ends : 1, k = row + (i & M);
      h[k] = join(h[k], deep * c * c * (up * up * (3 - 2 * up)) * (down * down * (3 - 2 * down)));
    }
    if ((j & 63) === 63) yield;
  }
}

function* skirts(h: Float32Array): Generator<void> {
  // Many small gathers under the sash; they run together into fewer, deeper ones on the way down.
  const f = FIELDS.skirt, [W, H] = SKIRT_OF, roll = dice(4101), n = 17;
  for (let k = 0; k < n; k++) {
    const x = (k + 0.5 + 0.62 * (roll() - 0.5)) * W / n, late = k % 3 === 1 ? 0.10 + 0.34 * roll() : -0.12, w = W / n * mix(0.46, 0.82, roll());
    yield* fold(h, f, x + 0.05 * (roll() - 0.5), late, x + 0.09 * (roll() - 0.5), H * 1.3, 0.05 * (roll() - 0.5), 0.026, w, mix(0.58, 1, roll()), 1.3 * (roll() - 0.5), 0.34, 0.01); yield;
  }
  for (let k = 0; k < 38; k++) { const x = (k + 0.7 * roll()) * W / 38, l = mix(0.10, 0.36, roll() ** 1.6); yield* fold(h, f, x, -0.03, x + 0.04 * (roll() - 0.5), l, 0.012 * (roll() - 0.5), 0.016, 0.022, mix(0.35, 0.62, roll()), roll() - 0.5, 0.05, 0.6); }
  yield;
  // A few that were pulled aside, and small ones where the hem has been trodden on.
  for (let k = 0; k < 9; k++) { const x = roll() * W, y = mix(0.15, 0.6, roll()); yield* fold(h, f, x, y, x + 0.22 * (roll() - 0.5), y + mix(0.18, 0.4, roll()), 0.03 * (roll() - 0.5), 0.018, 0.026, 0.42, roll() - 0.5, 0.4, 0.4); if (k % 3 === 2) yield; }
}
function* cloaks(h: Float32Array): Generator<void> {
  // It hangs from two shoulders (at a quarter and at three): folds fan out from there, and between them it sags.
  const f = FIELDS.cloak, [W, H] = CLOAK_OF, roll = dice(4207);
  for (const side of [0.21, 0.79]) for (let k = 0; k < 7; k++) {
    const a = (k - 3) / 3, x = side * W + 0.025 * a; yield* fold(h, f, x, 0.02 + 0.05 * Math.abs(a) + 0.04 * roll(), side * W + a * 0.27 + 0.04 * (roll() - 0.5), H * 1.25, 0.05 * a * roll(), 0.018, mix(0.050, 0.080, roll()), mix(0.55, 1, roll()), 0.9 * Math.sign(a || 1) * roll(), 0.35, 0.01); yield;
  }
  for (let k = 0; k < 5; k++) { const x = W * mix(0.36, 0.64, (k + 0.5) / 5) + 0.02 * (roll() - 0.5); yield* fold(h, f, x, 0.10 + 0.22 * roll(), x + 0.06 * (roll() - 0.5), H * 1.25, 0.03 * (roll() - 0.5), 0.022, mix(0.045, 0.07, roll()), mix(0.45, 0.85, roll()), roll() - 0.5, 0.4, 0.01); yield; }
  for (let k = 0; k < 4; k++) { const y = 0.12 + k * 0.085 + 0.03 * roll(); yield* fold(h, f, W * 0.30, y, W * 0.70, y + 0.02 * (roll() - 0.5), 0.05 + 0.02 * k, 0.012, 0.012, 0.34, 0.6, 0.45, 0.45); yield; }
}
function* trunks(h: Float32Array): Generator<void> {
  // Round about: 0 in front, a quarter at the right side, a half behind. The sash below gathers it; it hangs from the shoulders and pulls at the armpits.
  const f = FIELDS.trunk, [W, H] = TRUNK_OF, roll = dice(4303);
  for (let k = 0; k < 34; k++) { const x = (k + 0.7 * roll()) * W / 34, l = mix(0.08, 0.34, roll() ** 1.7); yield* fold(h, f, x, H + 0.03, x + 0.05 * (roll() - 0.5), H - l, 0.012 * (roll() - 0.5), 0.015, mix(0.014, 0.026, roll()), mix(0.45, 0.95, roll()), roll() - 0.5, 0.04, 0.55); }
  yield;
  for (const back of [0, 1]) for (const s of [1, -1]) {
    const mid = back * 0.5, x = (u: number): number => (mid + (back ? -s : s) * u) * W;
    for (let k = 0; k < 5; k++) { const to = 0.015 + 0.038 * k + 0.012 * roll(); yield* fold(h, f, x(0.115 + 0.018 * k), 0.09 + 0.012 * k, x(to + 0.02), H * mix(0.80, 1.05, roll()), (back ? -s : s) * 0.028 * (roll() - 0.2), 0.014, mix(0.026, 0.040, roll()), mix(0.5, 0.95, roll()), s * 0.7 * roll(), 0.3, 0.35); }
    // From the armpit, forward and down.
    for (let k = 0; k < 4; k++) yield* fold(h, f, x(0.215 - 0.004 * k), 0.17 + 0.028 * k, x(0.10 + 0.022 * k), 0.22 + 0.075 * k + 0.03 * roll(), -s * 0.02, 0.013, 0.020, mix(0.45, 0.8, roll()), s * 0.5, 0.25, 0.5);
    yield;
  }
  // Down the breast it falls straight, from the edge of what is round the neck.
  for (let k = 0; k < 9; k++) { const x0 = mix(-0.15, 0.15, (k + 0.5) / 9) + 0.02 * (roll() - 0.5), back = k % 3 === 2 ? W / 2 : 0; yield* fold(h, f, back + x0, 0.10 + 0.05 * roll(), back + x0 * 0.72 + 0.03 * (roll() - 0.5), H * mix(0.75, 1.05, roll()), 0.02 * (roll() - 0.5), 0.012, mix(0.018, 0.032, roll()), mix(0.35, 0.8, roll()), roll() - 0.5, 0.35, 0.3); }
}
function* sleeves(h: Float32Array): Generator<void> {
  // Round about: 0 to the front, where an elbow has its crook; a quarter outside. Down: from the shoulder to the open end.
  const f = FIELDS.sleeve, [W, H] = SLEEVE_OF, roll = dice(4409), crook = 0.288;
  for (let k = 0; k < 6; k++) { const s = k % 2 ? 1 : -1; yield* fold(h, f, (0.25 + s * 0.035 * k * 0.5) * W, 0.01 + 0.015 * k, (0.25 + s * (0.10 + 0.05 * k)) * W, crook + 0.02 * (k - 2), s * 0.025 * roll(), 0.012, 0.022, mix(0.45, 0.85, roll()), s * 0.6, 0.3, 0.4); if (k & 1) yield; }
  for (let k = 0; k < 9; k++) { const s = k % 2 ? 1 : -1, y = crook + (k - 4) * 0.021; yield* fold(h, f, -s * 0.02 * W, y, s * W * mix(0.26, 0.40, roll()), y + (k - 4) * 0.016 + 0.02 * (roll() - 0.5), 0.012 * (roll() - 0.5), 0.013, 0.012, mix(0.55, 1, roll()), 0.5 * Math.sign(k - 4), 0.12, 0.6); if (k % 3 === 2) yield; }
  for (let k = 0; k < 9; k++) { const x = (k + 0.6 * roll()) * W / 9; yield* fold(h, f, x, crook + 0.05 + 0.09 * roll(), x + 0.05 * (roll() - 0.5), H * 1.3, 0.02 * (roll() - 0.5), 0.012, mix(0.024, 0.036, roll()), mix(0.5, 0.95, roll()), roll() - 0.5, 0.4, 0.01); if (k % 3 === 2) yield; }
}
function* wounds(h: Float32Array): Generator<void> {
  // Long creases, nearly all one way: thin cloth that was twisted a little before it was wound.
  const f = FIELDS.wound, [W, H] = WOUND_OF, roll = dice(4513);
  for (let k = 0; k < 44; k++) { const x = roll() * W, y = (k + 0.8 * roll()) * H / 44, l = mix(0.22, 0.85, roll()); yield* fold(h, f, x, y, x + l, y + mix(-0.035, 0.05, roll()), 0.012 * (roll() - 0.5), mix(0.005, 0.009, roll()), mix(0.005, 0.012, roll()), mix(0.4, 1, roll() ** 0.7), 1.2 * (roll() - 0.5), 0.35, 0.35); if (k % 3 === 2) yield; }
}

/** In small steps: the picture, and the heights of the folds for whoever cuts clothes. */
export function* weave(): Generator<void, { texture: DataArrayTexture; folds: Folds }> {
  const data = new Uint8Array(N * N * 4 * SQUARES); yield; const high = Array.from({ length: SQUARES }, () => new Float32Array(N * N)); yield;
  for (const lay of [skirts(high[FALLS]), cloaks(high[FALLS]), trunks(high[BODICE]), sleeves(high[BODICE]), wounds(high[WOUND])]) yield* lay;
  const soft = yield* noiseLayers(3, 24, 0.55, 81), fine = yield* noiseLayers(16, 128, 0.7, 82), grit = yield* noiseLayers(64, 128, 0.9, 83), a = new Float32Array(N), b = new Float32Array(N), c = new Float32Array(N), d = new Float32Array(N), tone = new Float32Array(N * N), read = TILE / N;
  // Nothing falls quite evenly.
  for (let layer = 0; layer <= WOUND; layer++) for (let y = 0; y < N; y++) {
    stretch(soft, a, y * read * (layer === WOUND ? 3 : 1), 31 * layer, read * 2); stretch(fine, b, y * read, 77 * layer, read); const h = high[layer], r = y * N;
    for (let x = 0; x < N; x++) h[r + x] = clamp(h[r + x] * (0.80 + 0.32 * a[x]) + 0.10 * (a[x] - 0.4) + 0.035 * (b[x] - 0.5) + 0.04, 0, 1);
    if (y % 8 === 7) yield;
  }
  // Threads over and under one another: some thicker, some of another tone. So one sees that it was woven by hand.
  const PER = 128, across = new Float32Array(PER).map(dice(61)), along = new Float32Array(PER).map(dice(62)), cloth = high[CLOTH], hide = high[HIDE];
  for (let y = 0; y < N; y++) {
    stretch(soft, a, y * read, 9, read); stretch(fine, b, y * read, 140, read); stretch(grit, c, y * read, 60, read * 2); stretch(fine, d, y * read * 0.25, 33, read * 2);
    const ty = y * PER / N, j = Math.floor(ty), fy = ty - j - 0.5;
    for (let x = 0; x < N; x++) {
      const tx = x * PER / N, i = Math.floor(tx), fx = tx - i - 0.5, over = (i + j) & 1, w = 0.72 + 0.5 * across[i], v = 0.72 + 0.5 * along[j], p = Math.max(0, 1 - (fx / (0.55 * w)) ** 2) * (over ? 1 : 0.42), q = Math.max(0, 1 - (fy / (0.55 * v)) ** 2) * (over ? 0.42 : 1), top = p > q, k = y * N + x;
      cloth[k] = clamp(0.62 * Math.max(p, q) + 0.22 * a[x] + 0.12 * d[x], 0, 1);
      tone[k] = clamp(0.5 + 0.26 * ((top ? across[i] : along[j]) - 0.5) + 0.12 * (c[x] - 0.5) + 0.30 * (a[x] - 0.5) + 0.16 * (d[x] - 0.5) - 0.18 * (1 - Math.max(p, q)), 0, 1);
    }
    if (y % 4 === 3) yield;
  }
  yield* write(data, CLOTH, cloth, tone, 1.5);
  const crack = (v: number): number => (1 - Math.abs(2 * v - 1)) ** 10;
  for (let y = 0; y < N; y++) {
    stretch(soft, a, y * read, 88, read); stretch(fine, b, y * read, 12, read); stretch(grit, c, y * read, 5, read * 2); stretch(soft, d, y * read * 3, 200, read * 3);
    for (let x = 0; x < N; x++) { const k = y * N + x, line = Math.max(crack(a[x]), 0.7 * crack(d[x])), pore = Math.max(0, 0.55 - c[x]) * 2; hide[k] = clamp(0.5 + 0.35 * (a[x] - 0.5) - 0.12 * line - 0.09 * pore + 0.10 * (b[x] - 0.5), 0, 1); tone[k] = clamp(0.5 + 0.22 * (a[x] - 0.5) + 0.30 * (b[x] - 0.5) - 0.14 * line + 0.5 * Math.max(0, b[x] - 0.66), 0, 1); }
    if (y % 6 === 5) yield;
  }
  yield* write(data, HIDE, hide, tone, 3.2);
  for (let layer = 0; layer <= WOUND; layer++) yield* write(data, layer, high[layer], null, 0);
  const t = new DataArrayTexture(data, N, N, SQUARES);
  t.format = RGBAFormat; t.type = UnsignedByteType; t.colorSpace = NoColorSpace; t.wrapS = t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true;
  return { texture: t, folds: { high } };
}
/** How it leans, from its heights. Folds (`steep` 0) keep their true slope, cloth and leather a normal's two numbers. */
function* write(data: Uint8Array, layer: number, high: Float32Array, tone: Float32Array | null, steep: number): Generator<void> {
  const base = layer * N * N * 4, M = N - 1;
  for (let y = 0; y < N; y++) {
    const up = ((y + M) & M) * N, low = ((y + 1) & M) * N, at = y * N;
    for (let x = 0; x < N; x++) {
      const dx = high[at + ((x + 1) & M)] - high[at + ((x + M) & M)], dy = high[low + x] - high[up + x], i = base + (at + x) * 4, h = high[at + x];
      if (steep) { data[i] = 127.5 - 127 * clamp(dx * steep, -1, 1); data[i + 1] = 127.5 - 127 * clamp(dy * steep, -1, 1); data[i + 3] = 255 * tone![at + x]; }
      else {
        data[i] = 127.5 + 127 * clamp(dx * N / 2 / STEEP, -1, 1); data[i + 1] = 127.5 + 127 * clamp(dy * N / 2 / STEEP, -1, 1);
        // (How much deeper it lies than what is round about: light finds its way there less easily.)
        const r = 7, round = (high[at + ((x + r) & M)] + high[at + ((x + N - r) & M)] + high[((y + r) & M) * N + x] + high[((y + N - r) & M) * N + x]) / 4; data[i + 3] = 255 * clamp(0.75 + 1.3 * (h - round), 0, 1);
      }
      data[i + 2] = 255 * h;
    }
    if (y % 8 === 7) yield;
  }
}
export { bell, ease };

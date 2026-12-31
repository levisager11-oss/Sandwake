// What the kid and its basket are painted with: one small sheet, colour and relief, worked out point by point. Its coat: sand on the back, cream below, a few pale spots along the flank, pale rings round
// the eyes and a dark line from each to the corner of its mouth, as with all gazelles.
import { deep, noiseLayers, textures, type Painted } from "../craft/paint";
import { clamp, mix, smooth } from "./form";

export const SIZE = 512;
/** A piece of the sheet in pixels. The body, the neck, the head: along it runs x (from the tail, from the breast, from the crown), round it y, beginning and ending below. */
export interface Piece { x: number; y: number; w: number; h: number }
export const PIECES = { body: { x: 0, y: 0, w: 512, h: 188 }, neck: { x: 0, y: 190, w: 110, h: 158 }, head: { x: 112, y: 190, w: 204, h: 158 }, out: { x: 318, y: 190, w: 94, h: 158 }, in: { x: 414, y: 190, w: 96, h: 158 }, leg: { x: 0, y: 350, w: 256, h: 82 }, hoof: { x: 258, y: 350, w: 60, h: 82 }, eye: { x: 320, y: 350, w: 82, h: 82 }, tail: { x: 404, y: 350, w: 46, h: 82 }, lid: { x: 452, y: 350, w: 58, h: 82 }, wall: { x: 0, y: 434, w: 384, h: 78 }, straw: { x: 386, y: 434, w: 62, h: 78 }, plait: { x: 450, y: 434, w: 62, h: 78 } } satisfies Record<string, Piece>;
export type PieceName = keyof typeof PIECES;
/** Texture coordinates of a place in a piece, both 0 to 1, a hair's breadth inside of it. */
export const on = (name: PieceName, u: number, v: number): [number, number] => { const { x, y, w, h } = PIECES[name]; return [(x + 1.5 + (w - 3) * u) / SIZE, (y + 1.5 + (h - 3) * v) / SIZE]; };

type Rgb = readonly [number, number, number];
const BACK: Rgb = [134, 101, 68], SAND: Rgb = [176, 143, 104], CREAM: Rgb = [232, 221, 202], LINE: Rgb = [84, 60, 44], HORN: Rgb = [46, 37, 33], NOSE: Rgb = [40, 31, 31], PINK: Rgb = [214, 170, 148], WICKER: Rgb = [146, 118, 82], HAY: Rgb = [196, 170, 116], HIDE: Rgb = [92, 64, 46];
/** Rows of spots along the flank: how far along, how high up (0 the belly, 1 the back), how large (in lengths of the body). */
const SPOTS: readonly (readonly [number, number, number])[] = [[0.09, 0.70, 0.017], [0.17, 0.83, 0.021], [0.205, 0.64, 0.020], [0.30, 0.79, 0.018], [0.335, 0.60, 0.022], [0.40, 0.85, 0.019], [0.465, 0.69, 0.022], [0.53, 0.55, 0.015], [0.565, 0.82, 0.018], [0.63, 0.66, 0.018], [0.70, 0.80, 0.015], [0.255, 0.50, 0.014]];

/** In small steps, as all that is painted while somebody flies. */
export function* paintCoat(smoothness: number): Generator<void, Painted> {
  const fine = yield* noiseLayers(32, 128, 0.7, 911), soft = yield* noiseLayers(4, 32, 0.55, 912), colour = new Uint8ClampedArray(SIZE * SIZE * 4), height = new Float32Array(SIZE * SIZE), rough = new Uint8Array(SIZE * SIZE * 4), c = [0, 0, 0];
  const read = (tile: Float32Array, x: number, y: number): number => { const i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, at = (a: number, b: number): number => tile[(b & 255) * 256 + (a & 255)]; return mix(mix(at(i, j), at(i + 1, j), u), mix(at(i, j + 1), at(i + 1, j + 1), u), v); };
  const to = (q: Rgb, k: number): void => { if (k <= 0) return; if (k > 1) k = 1; for (let i = 0; i < 3; i++) c[i] += (q[i] - c[i]) * k; }, set = (q: Rgb): void => { c[0] = q[0]; c[1] = q[1]; c[2] = q[2]; };
  let steps = 0;
  for (const [name, p] of Object.entries(PIECES) as [PieceName, Piece][]) for (let j = 0; j < p.h; j++) {
    if (++steps % 24 === 0) yield;
    for (let i = 0; i < p.w; i++) {
      const u = clamp((i - 1.5) / (p.w - 3), 0, 1), v = clamp((j - 1.5) / (p.h - 3), 0, 1), x = p.x + i, y = p.y + j, k = y * SIZE + x, cloud = read(soft, x * 0.5 + 7, y * 0.5) - 0.5;
      // Hair lies along the body, towards the tail: long streaks, a little wavy.
      const hair = read(fine, x * 0.28 + 6 * read(soft, x * 0.35, y * 0.35), y * 1.35 + 3 * cloud) - 0.5; let shine = 0.86, high = hair * 0.7, tone = 1 + 0.34 * hair + 0.10 * cloud;
      /** How high up on it: 0 below, 1 on top. */
      const up = 1 - Math.abs(v - 0.5) * 2, edge = up + 0.10 * hair + 0.12 * cloud;
      if (name === "body") {
        set(SAND); to(BACK, 0.85 * smooth(0.62, 0.96, edge)); to(LINE, 0.55 * smooth(0.965, 1.0, up + 0.02 * hair)); to(BACK, 0.45 * smooth(0.10, 0.0, Math.abs(edge - 0.43)) * smooth(0.12, 0.3, u)); to(CREAM, smooth(0.40, 0.31, edge)); to(CREAM, smooth(0.07, 0.01, u) * smooth(0.95, 0.75, up));
        for (const [a, b, r] of SPOTS) { const d = Math.hypot(u - a - 0.012 * (v > 0.5 ? 1 : -1) * Math.sin(a * 40), (up - b - 0.02 * (v > 0.5 ? 1 : -1) * Math.cos(a * 31)) * 0.30) + 0.010 * cloud + 0.009 * hair; to(CREAM, 0.62 * smooth(r, r * 0.35, d)); }
      } else if (name === "neck") { set(SAND); to(BACK, 0.7 * smooth(0.66, 0.97, edge)); to(CREAM, smooth(0.36, 0.22, edge)); }
      else if (name === "head") {
        // The brow is darker, the cheeks are pale; a pale ring round each eye, the dark line, and a cream muzzle round a black nose. (The eye is at 0.36, 0.72.)
        set(SAND); to(BACK, 0.75 * smooth(0.74, 0.95, edge) * smooth(0.62, 0.3, u)); to(CREAM, smooth(0.42, 0.24, edge)); const ex = (u - 0.375) * 1.55, ey = (up - 0.66) * 0.62, d = Math.hypot(ex, ey) + 0.012 * hair; to(CREAM, 0.92 * smooth(0.215, 0.15, d));
        const line = (up - mix(0.60, 0.40, smooth(0.42, 0.86, u))) * 0.62; to(LINE, 0.82 * smooth(0.040, 0.014, Math.abs(line) + 0.008 * hair) * smooth(0.44, 0.50, u) * smooth(0.88, 0.80, u)); to(LINE, 0.9 * smooth(0.118, 0.094, d)); to(CREAM, 0.8 * smooth(0.80, 0.88, u) * smooth(0.80, 0.55, up)); to(NOSE, smooth(0.905, 0.935, u + 0.05 * (up - 0.6)) * smooth(0.34, 0.46, up)); to(LINE, 0.7 * smooth(0.020, 0.006, Math.abs(up - 0.30)) * smooth(0.80, 0.86, u));
        if (u > 0.92 && up > 0.42) { shine = 0.34; high *= 0.3; } if (u > 0.94) to([14, 11, 11], smooth(0.05, 0.02, Math.hypot(u - 0.965, (up - 0.66) * 0.5)));
      } else if (name === "out" || name === "in") {
        // An ear: v from the root to the tip, u across. Inside it is rosy, with pale hair from the rim.
        const side = Math.abs(u - 0.5) * 2, ray = read(fine, x * 1.1 + 5 * cloud, y * 0.22) - 0.5; tone = 1 + 0.3 * ray; high = ray * 0.6;
        if (name === "out") { set(SAND); to(BACK, 0.5 * smooth(0.35, 0.95, v + 0.3 * ray)); to(LINE, 0.75 * smooth(0.86, 0.98, Math.max(side, v * 1.02) + 0.1 * ray)); } else { set(PINK); to(CREAM, 0.9 * smooth(0.42, 0.75, side + 0.35 * ray)); to(LINE, 0.35 * smooth(0.35, 0.0, side) * smooth(0.5, 0.1, v)); to(LINE, 0.7 * smooth(0.90, 1.0, Math.max(side, v * 1.02) + 0.1 * ray)); }
      } else if (name === "leg") { set(SAND); to(CREAM, smooth(0.34, 0.16, edge) * smooth(0.10, 0.30, u)); to(BACK, 0.35 * smooth(0.30, 0.0, u) * smooth(0.6, 0.9, up)); to(BACK, 0.7 * smooth(0.08, 0.0, Math.abs(u - 0.47)) * smooth(0.2, 0.5, up)); to(LINE, 0.55 * smooth(0.86, 1.0, u)); }
      else if (name === "hoof") { set(HORN); tone = 1 + 0.25 * hair; shine = 0.42; to([96, 82, 70], 0.5 * smooth(0.25, 0, u)); to([10, 8, 8], 0.9 * smooth(0.05, 0.02, Math.abs(v - 0.5)) * smooth(0.2, 0.4, u)); }
      else if (name === "eye") {
        // Nearly black, brown where the light falls through it, and wet: a window and a glimmer lie on it.
        const a = (u - 0.5) * 2, b = (v - 0.5) * 2, d = Math.hypot(a, b); set([52, 30, 18]); to([12, 8, 8], smooth(0.46, 0.34, Math.hypot(a * 0.62, b))); to([16, 11, 10], smooth(0.62, 0.86, d)); to([232, 236, 240], smooth(0.17, 0.11, Math.hypot(a - 0.24, b + 0.34))); to([150, 140, 130], 0.6 * smooth(0.10, 0.05, Math.hypot(a + 0.26, b - 0.30))); tone = 1; shine = 0.10; high = 0;
      } else if (name === "lid") { set(SAND); to(BACK, 0.35 * smooth(0.5, 0.1, v)); to(CREAM, 0.7 * smooth(0.72, 0.80, v)); to(LINE, 1 - smooth(0.02, 0.07, Math.abs(v - 0.70 + 0.10 * (2 * u - 1) ** 2))); }
      else if (name === "tail") { set(SAND); to(CREAM, smooth(0.4, 0.2, edge)); to(LINE, 0.95 * smooth(0.50, 0.68, u + 0.25 * hair)); tone = 1 + 0.5 * hair; }
      else if (name === "wall") {
        // Woven: rods that stand, and others that run before one and behind the next; 38 to the round, 12 rows.
        const a = u * 38, b = v * 12, col = Math.floor(a), row = Math.floor(b), before = (col + row) % 2 === 0, s = Math.sin((b - row) * Math.PI), q = before ? Math.sin((a - col) * Math.PI) ** 0.5 : 0; set(WICKER); high = before ? 0.35 + 2.6 * s * q : s * 0.7 - 1.0; tone = (before ? 0.78 + 0.30 * s * q : 0.50) * (1 + 0.35 * (read(fine, x * 0.2, y * 1.6 + row * 17) - 0.5)) * (0.9 + 0.25 * read(soft, row * 23 + col * 3, row * 31)); if (!before && Math.abs(a - col - 0.5) < 0.22) { tone = 0.60; high = 0.4; } shine = 0.86;
      } else if (name === "straw") { const s = read(fine, x * 2.2 + y * 0.7, y * 0.25 - x * 0.1), r = read(fine, y * 1.9 - x * 0.8, x * 0.3); set(HAY); tone = 0.55 + 0.75 * Math.max(s, r); high = 1.6 * Math.max(s, r); }
      else { const a = u * 7 + v * 1.2, f = a - Math.floor(a); set(HIDE); high = 1.8 * Math.sin(f * Math.PI); tone = 0.6 + 0.5 * Math.sin(f * Math.PI) + 0.2 * hair; shine = 0.62; }
      const o = k * 4; for (let n = 0; n < 3; n++) colour[o + n] = deep(c[n] * tone); colour[o + 3] = 128; height[k] = high; rough[o + 2] = 255 * shine; rough[o + 3] = 0;
    }
  }
  return yield* textures(SIZE, colour, height, rough, 0.55, smoothness);
}

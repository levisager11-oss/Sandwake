// What feet leave in dry sand, as shapes: no sole can be read in it, only a heel and a ball where the sand has slid back
// in from the sides, a low rim that was pushed up, and crumbs on it. Painted once from numbers, before anybody walks.
import { ClampToEdgeWrapping, DataTexture, LinearFilter, RepeatWrapping, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType } from "three";
import { noise } from "../world/noise";

/** Points along and across one shape, and how many there are side by side: two of a walk, one of a run, one of a slide. */
export const TALL = 256, WIDE = 128, SHAPES = 4;
/** Size of a shape (m): across and along. That of the slide goes on where it began, so it can be laid as long as it is needed. */
export const ACROSS = 0.44, ALONG = 0.70;
/** Heights are kept as shares of this (m), slopes of this (rise over run). */
export const HIGH = 0.075, LEAN = 1.25;

/** After this time (s) the wind has filled a print. */
export const LASTS = 420;

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** Metres to a limb that grows from one thickness to another, less than zero in it. */
function round(u: number, v: number, a: number, b: number, c: number, d: number, r0: number, r1: number): number {
  const x = c - a, y = d - b, t = Math.min(1, Math.max(0, ((u - a) * x + (v - b) * y) / (x * x + y * y)));
  return Math.hypot(u - a - x * t, v - b - y * t) - r0 - (r1 - r0) * t;
}
/** Of two, softly joined. */
const nearer = (a: number, b: number, k: number): number => { const h = Math.max(0, k - Math.abs(a - b)) / k; return Math.min(a, b) - h * h * k / 4; };

/** Height of the sand (m) in a shape: `u` to the right, `v` ahead, from its middle (m). Of a foot, the left one. */
export function printAt(shape: number, u: number, v: number): number {
  const run = shape === 2 ? 1 : 0, other = shape === 1 ? 1 : 0;
  // The sole: heel, the narrow waist, the ball, and the toes a little inwards.
  const heel = round(u, v, -0.004, -0.112, 0.000, -0.080, 0.034, 0.036), ball = round(u, v, -0.004, 0.030, 0.010, 0.105, 0.044, 0.036), waist = round(u, v, 0.000, -0.08, -0.004, 0.04, 0.030, 0.036);
  const sole = nearer(nearer(heel, waist, 0.04), ball, 0.045);
  if (shape < 3 && sole > 0.13 && !(run && v < -0.1)) return 0;
  const grain = noise(u * 34 + shape * 9, v * 34, 301) * 0.5 + noise(u * 90, v * 90 + shape * 5, 302) * 0.28, lumps = noise(u * 15 + shape * 4, v * 15, 303);
  if (shape === 3) {
    // Two heels have ploughed down here: a shallow bed whose walls keep falling in, and lines along it.
    const turn = v / ALONG * 2 * Math.PI, wavy = u + 0.010 * Math.sin(turn + 1) + 0.007 * Math.sin(turn * 2 + u * 9), a = Math.abs(wavy) + 0.015 * lumps + 0.005 * grain, lines = noise(wavy * 34, v * 2.2, 305) + 0.6 * lumps;
    const bed = 1 - smooth(0.050, 0.116, a), wall = Math.exp(-(((a - 0.126) / 0.025) ** 2)) * (0.45 + 0.55 * smooth(-0.35, 0.35, noise(v * 6 + (u > 0 ? 9 : 0), 2, 306)));
    return -0.040 * bed * (1 + 0.25 * lumps) + 0.015 * wall + 0.005 * lines * bed + 0.0034 * grain * (0.5 + wall) * (1 - smooth(0.15, 0.18, a));
  }
  const d = sole + 0.010 * lumps + 0.004 * grain;
  // How deep: the heel comes down first, the toes push off, and running they dig.
  const deep = 0.032 * (1 - 0.30 * smooth(-0.075, -0.025, v) * (1 - smooth(-0.015, 0.035, v)) + 0.14 * other * smooth(0.03, 0.1, v)) + run * 0.018 * smooth(-0.02, 0.10, v);
  // Its walls stand as steep as dry sand does; the toe's front wall is the steepest, for the sand is pressed there.
  const wide = deep * (1.35 - 0.35 * smooth(0.08, 0.14, v)), pit = 1 - smooth(0, 1, (d + 0.004) / wide);
  const out = (d - wide - 0.006) / 0.017, behind = smooth(0.02, -0.16, v), rim = Math.exp(-out * out) * (0.0062 + 0.0045 * lumps + 0.003 * behind + 0.004 * run);
  // What the push has moved back: a low step between ball and heel, and in a run a fan behind it all.
  const step = 0.0085 * (1 + run) * Math.exp(-(((v + 0.012) / 0.020) ** 2)) * pit, a = (v + 0.225) / 0.075, b = u / (0.05 + 0.25 * Math.max(0, -0.16 - v));
  const fan = run * 0.013 * Math.exp(-a * a - b * b) * (1 + 0.8 * lumps);
  const crumbs = Math.max(0, grain - 0.12) * 0.010 * smooth(0.075, 0.012, d) * smooth(-0.004, 0.02, d);
  return -deep * pit + rim + step + fan + crumbs + 0.0022 * grain * pit;
}

/** Six places round a point, 14 mm away. */
const NEAR = Array.from({ length: 6 }, (_, k) => [Math.round(Math.cos(k * Math.PI / 3) * 0.014 * WIDE / ACROSS), Math.round(Math.sin(k * Math.PI / 3) * 0.014 * TALL / ALONG)] as const);
/** All shapes in one picture: height, how open to the sky a place is, slope across and along. */
export function paintPrints(): Uint8Array {
  const out = new Uint8Array(SHAPES * WIDE * TALL * 4), h = new Float32Array(WIDE * TALL), du = ACROSS / WIDE, dv = ALONG / TALL;
  const get = (i: number, j: number): number => h[Math.min(TALL - 1, Math.max(0, j)) * WIDE + Math.min(WIDE - 1, Math.max(0, i))];
  const byte = (x: number): number => Math.round(Math.min(1, Math.max(0, x)) * 255);
  for (let s = 0; s < SHAPES; s++) {
    for (let j = 0; j < TALL; j++) for (let i = 0; i < WIDE; i++) {
      const u = (i + 0.5) * du - ACROSS / 2, v = (j + 0.5) * dv - ALONG / 2;
      // Nothing is left of it at its edge. The end of a slide turns into its beginning.
      const edge = smooth(ACROSS / 2 - 0.004, ACROSS / 2 - 0.05, Math.abs(u)) * (s === 3 ? 1 : smooth(ALONG / 2 - 0.004, ALONG / 2 - 0.05, Math.abs(v))), on = s === 3 ? smooth(0.15, 0.35, v) : 0;
      h[j * WIDE + i] = (printAt(s, u, v) * (1 - on) + (on > 0 ? printAt(s, u, v - ALONG) * on : 0)) * edge;
    }
    for (let j = 0; j < TALL; j++) for (let i = 0; i < WIDE; i++) {
      const here = h[j * WIDE + i], o = (j * SHAPES * WIDE + s * WIDE + i) * 4;
      let shut = 0;
      for (let k = 0; k < 6; k++) shut += Math.min(0.75, Math.max(0, get(i + NEAR[k][0], j + NEAR[k][1]) - here, (get(i + NEAR[k][0] * 3, j + NEAR[k][1] * 3) - here) / 3) / 0.014) / 6;
      out[o] = byte(here / HIGH * 0.5 + 0.5); out[o + 1] = byte(1 - shut);
      out[o + 2] = byte((get(i + 1, j) - get(i - 1, j)) / (2 * du) / LEAN * 0.5 + 0.5); out[o + 3] = byte((get(i, j + 1) - get(i, j - 1)) / (2 * dv) / LEAN * 0.5 + 0.5);
    }
  }
  return out;
}

export function printPicture(): DataTexture {
  const t = new DataTexture(paintPrints(), SHAPES * WIDE, TALL, RGBAFormat, UnsignedByteType);
  t.wrapS = ClampToEdgeWrapping; t.wrapT = RepeatWrapping; t.magFilter = LinearFilter; t.minFilter = LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 4;
  t.needsUpdate = true;
  return t;
}

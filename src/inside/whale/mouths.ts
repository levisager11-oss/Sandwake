// Where the belly of the whale ends: before its throat (+z) and before its gut (-z) the skin draws together like the mouth of a sack. A dozen heavy folds, no two of them as wide as each other, come in from all round, wind a little on their way, crowd together,
// and close far back in the dark.
import { mix, smooth, type P3 } from "../form";
import { BELLY, floorAt, skinAt } from "./shape";

/** So many folds each of them has; how wide and how long one of them lies on the picture of the skin (m): its shader (render/inside/whale.glsl.ts) knows by that where in a fold a place is. */
export const FOLDS = 12, FOLD = 2.4, LAID = 4.8;
const { abs, cos, hypot, max, min, PI, sin, sign } = Math, E = BELLY.half, A = BELLY.round;
/** Where they close: aside and how high (m). */
const CLOSES = { throat: [-0.25, 1.95], gut: [0.30, 2.75] } as const;
/** How far it has drawn back into the dark there, behind the backs of its folds (m). */
const DEEP = { throat: 3.2, gut: 3.9 } as const;

/** Its rim, `t` from the spine (0) down one side (1: where the floor begins) and over the floor to its middle (2). `out`: so far beyond the skin of the last bay, behind which it begins. */
function rimAt(e: 1 | -1, t: number, hangs: (a: number, z: number) => number): P3 {
  const z = e * (E - 0.22), side = sign(t) || 1, on = min(1, abs(t)), a = e * side * A * on, [x, y] = skinAt(a, z, hangs(a, z) + 0.10);
  if (abs(t) <= 1) return [x, y, z];
  const over = abs(t) - 1, px = x * (1 - over); return [px, mix(y, floorAt(px, z) - 0.10, smooth(0, 0.3, over)), z];
}
/** How long the way is down one side of the rim, measured once (as shares of all of it, from the spine to the middle of the floor). */
const WAY = ((): number[] => { const l = [0], n = 48, at = (i: number): P3 => rimAt(1, i / n * 2, () => 0.3); for (let i = 1; i <= n; i++) { const p = at(i), q = at(i - 1); l.push(l[i - 1] + hypot(p[0] - q[0], p[1] - q[1])); } return l.map((v) => v / l[n]); })();
/** Folds are not all as wide: where one of them begins, as `rimAt` counts it. (0 stays the spine, and both ends meet under the floor.) */
const falls = (f: number): number => { const s = f / (FOLDS / 2), w = min(1, abs(s + 0.048 * sin(s * PI * 3 + 0.8 * sin(s * PI)) + 0.018 * sin(s * PI * 5))); let i = 1; while (i < 48 && WAY[i] < w) i++; return sign(s) * (i - 1 + (w - WAY[i - 1]) / (WAY[i] - WAY[i - 1])) / 24; };
/** How heavy each is; and where across it its back lies (0 to 1): most lean over to one side, and lie on their neighbour. (The shader has the same words: `BACK_GLSL`.) */
const heavy = (f: number): number => 0.92 + 0.36 * sin(Math.floor(f) * 2.4 + 1), backAt = (f: number): number => 0.5 + 0.20 * sin(Math.floor(f) * 4.1 + 0.6);
export const BACK_GLSL = /* glsl */`float hill_(float f) { float t = fract(f), b = 0.5 + 0.20 * sin(floor(f) * 4.1 + 0.6); return sin(3.14159 * (t < b ? 0.5 * t / b : 0.5 + 0.5 * (t - b) / (1.0 - b))); }
`;
/** Where the last bay ends its skin already leans in like a funnel, by so much (radians): there it goes on. So far on its way (as a share) it has come round to face the hall, and from there on it goes back, deeper and deeper; so much of its width is left there. */
const LEANS = 0.75, TURNS = 0.50, FACES = 0.62;

/** A place in it: `f` counts its folds, from under the floor (-FOLDS / 2) over the spine (0) and round; `v` goes from the rim (0) to where it closes (1). */
export function mouthAt(e: 1 | -1, f: number, v: number, hangs: (a: number, z: number) => number): P3 {
  const throat = e > 0, [mx, my] = throat ? CLOSES.throat : CLOSES.gut, q = mix(LEANS, PI / 2, min(1, v / TURNS)), in_ = max(0, (v - TURNS) / (1 - TURNS)), wide = v < TURNS ? 1 - (1 - FACES) * (1 - cos(q) / cos(LEANS)) : FACES + (0.002 - FACES) * (1 - (1 - in_) ** 1.15), far = 1.9 * (sin(q) - sin(LEANS)) + (throat ? DEEP.throat : DEEP.gut) * in_ ** 1.5;
  // They wind a little, and none goes straight.
  let g = f + v * ((throat ? 0.55 : -0.8) * v + 0.20 * sin(5.4 * v + f * 1.7) * smooth(FOLDS / 2, FOLDS / 2 - 0.9, abs(f))); const half = FOLDS / 2; // (Where the first meets the last, under the floor, they go as one.)
  if (g > half) g -= FOLDS; else if (g < -half) g += FOLDS;
  const [rx, ry, rz] = rimAt(e, falls(g), hangs), x0 = rx - mx, y0 = ry - my, r = max(0.01, hypot(x0, y0));
  // Between two folds the skin is drawn back; what bulges between them stands out into the hall, and crowds towards the middle.
  const t = f - Math.floor(f), b = backAt(f), swells = smooth(0, 0.24, v) * max(0, sin(PI * (t < b ? 0.5 * t / b : 0.5 + 0.5 * (t - b) / (1 - b)))) ** 0.8 * heavy(f), stands = min(0.80, 0.12 + 0.36 * r * wide) * swells, k = wide * (1 - 0.36 * swells * smooth(0.45, 0.95, v)) - stands * cos(q) / r;
  return [mx + x0 * k, my + y0 * k, rz + e * (far - stands * sin(q))];
}

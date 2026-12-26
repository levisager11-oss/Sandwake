// The salt that has grown round the ship in terraces, like the rims of a hot spring: how far each of them stands out from the
// hull all the way round it, and how high one stands on them.
import { BREACH, BREACH_AT, BAY, clamp, CLIMB, deckAt, half, smooth, stemAt, sternAt, SUNK } from "./ship-form";
import { hull, lies, type Half } from "./giant-ground";
import { noise } from "./noise";
import { late, rest } from "./steps";

const { abs, hypot, max, min, PI, sin } = Math;
/** One terrace over the other (m), how many at most, and metres along the hull from one place to the next. */
export const STEP = 0.31, MOST = 20, APART = 0.7;
/** Nothing of it lies farther from the hull (m). */
export const WIDEST = 15;

export interface Crust {
  /** All round the hull, at the height of the salt, in the space of the place: x, z, and the way out from it. */
  readonly many: number;
  readonly at: Float32Array;
  /** How high it stands against the hull at each place (m). */
  readonly high: Float32Array;
  /** How far the hull itself stands out there at a height over the salt (m): it leans out over it, most at the bow. */
  hullAt(i: number, high: number): number;
  /** How far out the rim of each terrace lies, the lowest first; less than 0 where it is not there. MOST for each place. */
  readonly rims: Float32Array;
  /** How high one stands on it there, over the salt; 0 past it. `X`, `Z` in the space of the place, outside of the hull. */
  up(X: number, Z: number): number;
}

/** In small steps. */
export function* crustOf(h: Half, seed: number, level: number): Generator<undefined, Crust> {
  // The line the hull draws on the salt: from the stem back along its right side, round the stern and forward again.
  const line: [number, number, number][] = [], low = (s: number, x: number): number => hull(h, ...plan(s, x))[2];
  function plan(s: number, x: number): [number, number, number] { const [X, , Z] = lies(h, s, x, -SUNK); return [X, level, Z]; }
  const edge = (s: number, side: number): [number, number, number] => { let x = side * half(s, -SUNK); for (let k = 0; k < 3; k++) x = side * half(s, low(s, x)); const [X, , Z] = plan(s, x); return [X, Z, s * side]; };
  const first = 5.1, last = sternAt(-SUNK) + 0.1;
  for (let s = first; s < last; s += 0.35) line.push(edge(s, 1));
  for (let s = last; s > first; s -= 0.35) line.push(edge(s, -1));
  yield;
  let long = 0; const far = [0];
  for (let k = 1; k <= line.length; k++) { const a = line[k - 1], b = line[k % line.length]; far.push(long += hypot(b[0] - a[0], b[1] - a[1])); }
  const many = Math.round(long / APART), at = new Float32Array(many * 4), high = new Float32Array(many), rims = new Float32Array(many * MOST).fill(-1), own = new Float32Array(many);
  const spot = (q: number): [number, number, number] => { const d = ((q % 1) + 1) % 1 * long; let lo = 0, hi = far.length - 1; while (hi - lo > 1) { const m = (lo + hi) >> 1; if (far[m] <= d) lo = m; else hi = m; } const a = line[lo], b = line[hi % line.length], t = (d - far[lo]) / max(1e-6, far[hi] - far[lo]); return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, abs(a[2] - b[2]) > 5 ? a[2] : a[2] + (b[2] - a[2]) * t]; };
  for (let i = 0; i < many; i++) {
    const [x, z, s] = spot(i / many); own[i] = s;
    // (The way out is taken from some metres round about: so it turns slowly round both ends.)
    let nx = 0, nz = 0; for (const e of [0.6, 1.4, 2.4]) { const a = spot(i / many - e / long), b = spot(i / many + e / long), l = hypot(b[0] - a[0], b[1] - a[1]) || 1; nx += -(b[1] - a[1]) / l; nz += (b[0] - a[0]) / l; }
    const l = hypot(nx, nz) || 1, side = nx * x + nz * (z - (32 - h.s0)) * 0.1 < 0 ? -1 : 1;
    at.set([x, z, nx / l * side, nz / l * side], i * 4);
    if (late()) yield* rest();
  }
  const hullAt = (i: number, up: number): number => {
    const s = abs(own[i]), foot = -SUNK, y = foot + up, nx = abs(at[i * 4 + 2]), nz = at[i * 4 + 3];
    return (half(s, y) - half(s, foot)) * nx + (nz < 0 ? stemAt(foot) - stemAt(y) : sternAt(y) - sternAt(foot)) * nz * nz;
  };
  const wave = (a: number, b: number): number => noise(a + seed * 41, b, 641);
  for (let i = 0; i < many; i++) {
    const s = abs(own[i]), left = own[i] < 0, q = i * APART, ends = smooth(12, 5, s) + smooth(54, 60, s);
    // Low where the wind never came, a man's height and more on the other side, and once up to the rail.
    let up = left ? 2.6 + 0.9 * wave(q / 9, 1) - 0.9 * ends : 1.15 + 0.45 * wave(q / 7, 2) + 0.5 * ends, wide = up * (left ? 1.75 : 1.5) * (1 + 0.35 * wave(q / 6, 3));
    if (left) {
      const top = lies(h, CLIMB, -half(CLIMB, deckAt(CLIMB)) + 0.2, deckAt(CLIMB, 5.9))[1] - level + 0.06, on = smooth(6.8, 1.7, abs(s - CLIMB));
      up += (top - up) * on; wide += (12.6 - wide) * smooth(7.5, 2.4, abs(s - CLIMB));
    } else {
      // Nothing of it where one walks in; beside that it ends like a broken wall.
      const free = smooth(BREACH.many * BAY / 2 - 0.1, BREACH.many * BAY / 2 + 1.5, abs(s - BREACH_AT)); up *= free;
    }
    high[i] = up;
    let past = wide + 1;
    for (let n = 0; n < MOST; n++) {
      const share = STEP * (n + 0.55) / max(0.05, up);
      if (share >= 1) break;
      // Each rim is a row of bows, blown out where the water stood longest.
      const bows = 1 - abs(sin(PI * (q / (4.2 + 1.2 * wave(n * 3.1, 4)) + 0.37 * n + 0.8 * wave(q / 6, n + 7)))) ** 1.4, calm = left ? 1 - 0.65 * smooth(3.5, 1.5, abs(s - CLIMB)) : 1;
      const d = wide * (1 - share ** (1 / 1.35)) + (0.30 - 0.62 * bows + 0.42 * wave(q / 3.4, n * 1.3 + 20) + 1.15 * wave(q / 8.5, n * 0.62 + 40)) * min(1, wide / 4) * calm;
      past = rims[i * MOST + n] = clamp(d, 0.02, past - 0.11);
      if (past < 0.05) break;
    }
    // (All that is measured from the hull as it stands at that height, and none of it may reach out over the one below.)
    for (let n = 0; n < MOST; n++) {
      const k = i * MOST + n; if (rims[k] < 0) break;
      rims[k] = n ? min(rims[k] + max(0, hullAt(i, STEP * (n + 1))), rims[k - 1] - 0.10) : rims[k] + max(0, hullAt(i, STEP));
      if (rims[k] < hullAt(i, STEP * (n + 1)) + 0.06) { rims.fill(-1, k, (i + 1) * MOST); break; }
    }
    if (late()) yield* rest();
  }
  const rim = (i: number, n: number): number => rims[i * MOST + n];
  return {
    many, at, high, rims, hullAt,
    up(X, Z) {
      let best = 1e9, i = 0, t = 0, about = 0;
      for (let k = 0; k < many; k += 4) { const d = (X - at[k * 4]) ** 2 + (Z - at[k * 4 + 1]) ** 2; if (d < best) { best = d; about = k; } }
      if (best > (WIDEST + 2) ** 2) return 0;
      best = 1e9;
      for (let e = -5; e <= 5; e++) {
        const k = (about + e + many) % many, a = k * 4, b = (k + 1) % many * 4, ex = at[b] - at[a], ez = at[b + 1] - at[a + 1], u = clamp(((X - at[a]) * ex + (Z - at[a + 1]) * ez) / (ex * ex + ez * ez), 0, 1), d = (X - at[a] - ex * u) ** 2 + (Z - at[a + 1] - ez * u) ** 2;
        if (d < best) { best = d; i = k; t = u; }
      }
      const d = Math.sqrt(best), j = (i + 1) % many, of = (n: number): number => { const a = rim(i, n), b = rim(j, n); return a < 0 && b < 0 ? -1 : max(a, 0) * (1 - t) + max(b, 0) * t; };
      let n = 0;
      while (n < MOST && of(n) > d) n++;
      // (Before the lowest one begins one steps up as well.)
      if (!n) return (STEP - 0.03) * smooth(of(0) + 0.42, of(0), d) * (of(0) > 0 ? 1 : 0);
      // On a terrace; before the next rim one steps up.
      const next = n < MOST ? of(n) : -1, last = of(n - 1), room = last - max(0, next), on = STEP * n - 0.03, step = min(0.42, room);
      return next > 0 ? on + (STEP + 0.02) * smooth(next + step, next, d) : on;
    },
  };
}

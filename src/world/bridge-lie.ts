// The gorge round a bridge or a pillar, measured once: where its walls stand at every height, and how high its floor lies. All in the space
// of what stands there: u along the gorge, v across it (towards the wall it stands on, if that is one alone), y up from the sea.
import { backAt, BED, BOW, cutAt, FLOOR, footAt, GORGES, ledges, ofWide, rimAt, throughBoth } from "./lands";
import { fanAt, freeOf, profileAt } from "./shelves";
import type { Spot } from "./bridge-spots";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
/** Between two places where the walls are measured (m). */
const STEP = 6;

export interface Lie {
  /** Metres to the rock of the gorge from a place, less than 0 inside it. Its floor does not count. */
  wall(u: number, y: number, v: number): number;
  /** How high the ground is, walls and all. */
  ground(u: number, v: number): number;
  /** Where the wall on a side (1 or -1) stands at a height (v), as seen from the middle. */
  face(side: 1 | -1, u: number, y: number): number;
  /** The foot of the walls, on the whole, and their rim: heights. */
  foot: number; top: number;
}

/** In small steps. It is known so far to all sides (m): along, and across. */
export function* measureGorge(s: Spot, along: number, across: number): Generator<undefined, Lie> {
  const nu = Math.ceil(along / STEP), nv = Math.ceil(across / STEP), U = nu * 2 + 1, V = nv * 2 + 1, tx = -s.az, tz = s.ax, top = rimAt(s.x, s.z);
  const into = [9, 9], sides = [1, 1], widths = [0, 0];
  // For both kinds of gorge: metres past the foot of the wall, how thick the wall is, how high its foot lies.
  const past = [new Float32Array(U * V), new Float32Array(U * V)], thick = [new Float32Array(U * V), new Float32Array(U * V)], feet = [new Float32Array(U * V), new Float32Array(U * V)], wide = new Float32Array(U * V), shapes = Array.from({ length: 6 }, () => new Float32Array(U * V)), fans = new Float32Array(U * V);
  for (let b = 0; b < V; b++) {
    for (let a = 0; a < U; a++) {
      const u = (a - nu) * STEP, v = (b - nv) * STEP, x = s.x + tx * u + s.ax * v, z = s.z + tz * u + s.az * v, o = b * U + a;
      for (const k of [0, 1] as const) { const c = cutAt(x, z, k), real = Math.min(c.real, 6); past[k][o] = Math.min(400, (c.off - c.wide) * real); thick[k][o] = GORGES[k].wall * real; feet[k][o] = footAt(x, z, k); if (!k) wide[o] = c.wide * real; into[k] = (c.off - c.wide) / GORGES[k].wall; sides[k] = c.side; widths[k] = c.wide; }
      // How the wall is shaped there, and the rubble at its foot: as `canyon` has it.
      const much = ofWide(into[0], into[1]), one = GORGES[1].wall + (GORGES[0].wall - GORGES[1].wall) * much, t = throughBoth(into[0], into[1]), shape = profileAt(x, z, sides[0], sides[1], one, freeOf(x, z)), floor = widths[1] + (widths[0] - widths[1]) * much, low = feet[1][o] + (feet[0][o] - feet[1][o]) * much;
      for (let n = 0; n < 6; n++) shapes[n][o] = shape[n]!;
      fans[o] = t < shape[0] ? fanAt(t < 0 ? t * one / floor : t, floor, one, (top - low) * shape[2]) : 0;
    }
    if (b % 2) yield;
  }
  let o = 0, fu = 0, fv = 0; const here: [number, number, number, number, number, number] = [0, 0, 0, 0, 0, 1], shape = (): typeof here => { for (let n = 0; n < 6; n++) here[n] = read(shapes[n]); return here; };
  const seek = (u: number, v: number): void => { const a = clamp(u / STEP + nu, 0, U - 1.001), b = clamp(v / STEP + nv, 0, V - 1.001), i = Math.floor(a), j = Math.floor(b); o = j * U + i; fu = a - i; fv = b - j; };
  const read = (n: Float32Array): number => { const p = n[o] + (n[o + 1] - n[o]) * fu, q = n[o + U] + (n[o + U + 1] - n[o + U]) * fu; return p + (q - p) * fv; };
  // Where two gorges meet the wall goes round the spur between them in a bow, see `throughBoth` in lands.ts: how far through each of the two a place is, where it is in both.
  const corner = (): boolean => { for (let k = 0; k < 2; k++) into[k] = read(past[k]) / Math.max(1, read(thick[k])); return into[0] < BOW && into[1] < BOW; };
  const wall = (u: number, y: number, v: number): number => {
    seek(u, v);
    if (corner()) {
      const p = BOW - into[0], q = BOW - into[1], r = Math.max(1e-6, Math.hypot(p, q)), low = read(feet[1]) + (read(feet[0]) - read(feet[1])) * ofWide(into[0], into[1]);
      return Math.max((r - BOW + backAt((y - low) / (top - low), shape())) * r / Math.hypot(p / read(thick[0]), q / read(thick[1])) * 0.965, y - top);
    }
    let best = -Infinity; shape();
    for (let k = 0; k < 2; k++) {
      if (k === 1 && y < FLOOR + GORGES[1].up - 2) continue; // (its mouth lies higher than this)
      const p = read(past[k]); if (p > 300) continue;
      const foot = read(feet[k]), d = (backAt((y - foot) / (top - foot), here) * read(thick[k]) - p) * 0.965; if (d > best) best = d;
    }
    // (Over the rim there is only the plateau.)
    return Math.max(best, y - top);
  };
  return {
    top, foot: footAt(s.x + s.ax * s.wide, s.z + s.az * s.wide, s.k), wall,
    ground(u, v) {
      seek(u, v);
      let low = top; const floors = [0, 0], both = corner(), fan = read(fans); shape();
      for (let k = 0; k < 2; k++) {
        const p = read(past[k]); if (p > 300) continue;
        const foot = read(feet[k]), w = k ? s.wide : read(wide), t = 1 + p / w, floor = k ? FLOOR + 14 + (foot - FLOOR - 14) * clamp(t, 0, 1) ** 4 : FLOOR + 1.5 * smooth(BED, 1, t) + (foot - FLOOR - 1.5) * smooth(BED, 1, t) ** 5;
        floors[k] = floor; low = Math.min(low, floor + Math.max(fan, (top - floor) * ledges(p / read(thick[k]), here)));
      }
      if (both) { const f = floors[1] + (floors[0] - floors[1]) * ofWide(into[0], into[1]); low = f + Math.max(fan, (top - f) * ledges(throughBoth(into[0], into[1]), here)); }
      return low;
    },
    face(side, u, y) { let lo = 0, hi = across; for (let n = 0; n < 12; n++) { const m = (lo + hi) / 2; if (wall(u, y, m * side) > 0) lo = m; else hi = m; } return hi * side; },
  };
}

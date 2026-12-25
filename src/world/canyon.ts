// The canyon as something one flies through: its walls as rock that stops an aircraft, and the wind that is pressed through its gorges
// like water. Both follow from the same numbers from which the ground is made (lands.ts).
import { BEHIND, ENDS, FALLS, fallIn, ownOf, worldOf, type Fall } from "./falls-site";
import { cutAt, FLOOR, GORGES, height, landAt, ledges, rimAt, WALL } from "./lands";
import { noise } from "./noise";
import type { Near } from "./rocks";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** How far back a wall stands at a share of its height, as a share of its thickness: the edge of the lowest ledge that is as high. */
const STEPS = 128, BACK = new Float32Array(STEPS + 1);
for (let i = 0, u = 0; i <= STEPS; i++) { while (u < 1 && ledges(u) < i / STEPS) u += 0.002; BACK[i] = Math.min(1, u); }
const backAt = (h: number): number => { const v = clamp(h, 0, 1) * STEPS, i = Math.min(STEPS - 1, Math.floor(v)); return BACK[i] + (BACK[i + 1] - BACK[i]) * (v - i); };

/** The slope of a wall, taken as a whole: how much of a sideways metre is a metre away from it, and how much it looks up. */
const ASIDE = 0.965, UP = Math.sqrt(1 - ASIDE * ASIDE);

/** Where the wall over which a waterfall comes stands at a height: there it is not cut like the rest (z in the space of the fall). */
export function steepAt(f: Fall, x: number, y: number): number {
  let lo = -75, hi = BEHIND;
  for (let k = 0; k < 9; k++) { const mid = (lo + hi) / 2, w = worldOf(f, x, mid); if (height("canyon", w[0], w[1]) < y) lo = mid; else hi = mid; }
  return (lo + hi) / 2;
}
/** The nearest wall of the gorge one is in: metres to it (less than 0 inside the rock) and the way out of it. False where there is none: on the plateau, over the rim, in another land. */
export function wallNear(x: number, y: number, z: number, out: Near): boolean {
  const l = landAt(x, z);
  if (l.land !== "canyon" || l.share < 0.98) return false;
  const top = rimAt(x, z);
  if (y > top - 1) return false;
  let best = -Infinity, nx = 0, nz = 0;
  const fall = fallIn(Math.floor(x / FALLS), Math.floor(z / FALLS)), [fx, fz] = fall ? ownOf(fall, x, z) : [1e9, 0], steep = fall && Math.abs(fx) < ENDS + 6 && fz > -90 && fz < BEHIND;
  if (steep) {
    const at = steepAt(fall, fx, y), lean = clamp((steepAt(fall, fx + 8, y) - steepAt(fall, fx - 8, y)) / 16, -0.7, 0.7), l = Math.hypot(1, lean), ox = lean / l, oz = -1 / l;
    best = (at - fz) / l; nx = fall.c * ox * fall.side - fall.s * oz; nz = fall.s * ox * fall.side + fall.c * oz;
  }
  for (const k of [0, 1] as const) {
    // (It has filled whatever else is cut there.)
    if (steep && (k === 0 || Math.abs(fx) < 60)) continue;
    const floor = FLOOR + GORGES[k].up;
    if (k === 1 && y < floor - 2) continue; // (its mouth lies higher than this)
    const c = cutAt(x, z, k), d = (c.wide + backAt((y - floor) / (top - floor)) * WALL - c.off) * c.real * ASIDE;
    // Where two gorges meet there is room as soon as one of them has it.
    if (d > best) { best = d; nx = -c.ax; nz = -c.az; }
  }
  out.d = best; out.nx = nx * ASIDE; out.nz = nz * ASIDE; out.ny = UP; out.rock = null;
  return true;
}

/** How deep below the rim one flies in a gorge, 0 (on the plateau or over it) to 1 (near the floor). */
export function deepAt(x: number, y: number, z: number): number {
  const l = landAt(x, z);
  if (l.land !== "canyon" || l.share < 0.98) return 0;
  const top = rimAt(x, z);
  return clamp((top - y) / (top - FLOOR - 12), 0, 1);
}

/** The strongest the wind blows in a wide gorge and in a narrow one (m/s). */
const BLOWS = [13, 20] as const;
/** The wind of the gorges at a place: how much of it there is instead of the open wind (0 to 1), and what it is (m/s). */
export interface Draught { much: number; x: number; z: number }
const draught: Draught = { much: 0, x: 0, z: 0 };
/** The answer is overwritten by the next question. */
export function draughtAt(x: number, y: number, z: number): Draught {
  draught.much = draught.x = draught.z = 0;
  const l = landAt(x, z);
  if (l.land !== "canyon" || l.share < 0.98) return draught;
  const top = rimAt(x, z), below = smooth(-6, 48, top - y);
  if (below <= 0) return draught;
  let all = 0, wx = 0, wz = 0;
  for (const k of [0, 1] as const) {
    const c = cutAt(x, z, k), inside = 1 - smooth(0.60, 1.05, c.off / (c.wide + WALL * 0.6));
    if (inside <= 0) continue;
    // Along the gorge; and which way it goes changes behind bends and where gorges meet.
    const turns = clamp(noise(x / 2300, z / 2300, 438 + k) * 5, -1, 1), v = BLOWS[k] * turns * inside;
    // (Both sides of the middle have to agree which way "along" is: the way across changes its sign there.)
    wx += -c.az * c.side * v; wz += c.ax * c.side * v; all = Math.max(all, inside);
  }
  draught.much = all * below; draught.x = wx; draught.z = wz;
  return draught;
}

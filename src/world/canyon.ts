// The canyon as something one flies through: its walls as rock that stops an aircraft, and the wind that is pressed through its gorges
// like water. Both follow from the same numbers from which the ground is made (lands.ts).
import { blockAt, FALLS, fallIn, ownOf, roughAt } from "./falls-site";
import { backAt, BOW, cutAt, FLOOR, footAt, GORGES, landAt, ofWide, rimAt, SHELF, throughBoth } from "./lands";
import { noise } from "./noise";
import type { Near } from "./rocks";

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** The slope of a wall, taken as a whole: how much of a sideways metre is a metre away from it, and how much it looks up. */
const ASIDE = 0.965, UP = Math.sqrt(1 - ASIDE * ASIDE);

/** The nearest wall of the gorge one is in: metres to it (less than 0 inside the rock) and the way out of it. False where there is none: on the plateau, over the rim, in another land.
 * (`sharp`: as in `canyon`.) */
export function wallNear(x: number, y: number, z: number, out: Near, sharp = false): boolean {
  const l = landAt(x, z);
  if (l.land !== "canyon" || l.share < 0.98) return false;
  const top = rimAt(x, z);
  if (y > top - 1) return false;
  const fall = fallIn(Math.floor(x / FALLS), Math.floor(z / FALLS)), block = fall && blockAt(fall, x, y, z, top), gone = block ? block.gone : 0;
  let best = -Infinity, nx = 0, nz = 0; const into = [1, 1], ax = [0, 0], az = [0, 0];
  for (const k of [0, 1] as const) {
    const foot = footAt(x, z, k), c = cutAt(x, z, k), back = gone > 0.95 ? 1 : backAt((y - foot) / (top - foot) / (1 - gone), SHELF), d = (c.wide + back * GORGES[k].wall - c.off) * c.real * ASIDE, one = 1 / (GORGES[k].wall * c.real);
    into[k] = (c.off - c.wide) / GORGES[k].wall; ax[k] = c.ax * one; az[k] = c.az * one;
    // Where two gorges meet there is room as soon as one of them has it.
    if (d > best && !(k === 1 && y < FLOOR + GORGES[k].up - 2)) { best = d; nx = -c.ax; nz = -c.az; } // (the mouth of the narrow one lies higher than this)
  }
  if (into[0] < BOW && into[1] < BOW && !sharp) {
    // On the spur between them the wall goes round in a bow, see `throughBoth`.
    const p = BOW - into[0], q = BOW - into[1], r = Math.max(1e-6, Math.hypot(p, q)), much = fall ? roughAt(...ownOf(fall, x, z)) : 1, k = into[0] < into[1] ? 0 : 1, low = footAt(x, z, 1) + (footAt(x, z, 0) - footAt(x, z, 1)) * ofWide(into[0], into[1]), back = backAt((y - low) / (top - low), SHELF);
    const gx = ax[k] + ((p * ax[0] + q * ax[1]) / r - ax[k]) * much, gz = az[k] + ((p * az[0] + q * az[1]) / r - az[k]) * much, g = Math.max(1e-4, Math.hypot(gx, gz)); nx = -gx / g; nz = -gz / g;
    // (On a narrow neck the two lean against each other and it hardly rises at all along its top: but nowhere is there more room than the walls themselves leave.)
    best = (back - throughBoth(into[0], into[1], much)) / Math.max(g, 0.8 * Math.max(Math.hypot(ax[0], az[0]), Math.hypot(ax[1], az[1]))) * ASIDE;
  }
  // (By a waterfall another rock stands out from the wall, and before that some of the wall is gone.)
  if (block && block.d < best) { best = block.d; nx = block.nx; nz = block.nz; }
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
    const c = cutAt(x, z, k), inside = 1 - smooth(0.60, 1.05, c.off / (c.wide + GORGES[k].wall * 0.5));
    if (inside <= 0) continue;
    // Along the gorge; and which way it goes changes behind bends and where gorges meet.
    const turns = clamp(noise(x / 2300, z / 2300, 438 + k) * 5, -1, 1), v = BLOWS[k] * turns * inside;
    // (Both sides of the middle have to agree which way "along" is: the way across changes its sign there.)
    wx += -c.az * c.side * v; wz += c.ax * c.side * v; all = Math.max(all, inside);
  }
  draught.much = all * below; draught.x = wx; draught.z = wz;
  return draught;
}

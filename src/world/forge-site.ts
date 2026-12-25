// Where an iron works can stand in the black land: on old lava that is firm and nearly level, near enough to a glowing crack
// that one sees where the heat comes from, but never so near that it could reach the houses, far from the vents, and with
// free air on all sides.
import { height } from "./dunes";
import { ventsNear } from "./embers";
import { crackAt, depthOf, landAt, LOOKOUT } from "./lands";
import { rand2 } from "./noise";

/** So far inside the black land one stands at least (m). */
export const INSIDE = 2700;
/** No part of a works lies nearer than this to a crack that glows or to a vent, and one crack at least is as near as the last of these (m). */
export const FROM_CRACK = 160, FROM_VENT = 400, TO_CRACK = 500;
/** And so far from the observatory (m). */
const FROM_LOOKOUT = 1900;
/** From the table to the middle of the works, and what both need around them (m). */
const AWAY = 96, TABLE = 44, WORKS = 62;
/** From here on a crack counts as glowing. */
const GLOWS = 0.22;

export interface Ground { x: number; z: number; /** From the table to the works. */ wall: number; /** The highest ground under the table (m). */ high: number }

/** The highest and the lowest ground round a place. */
function relief(x: number, z: number, r: number, out: { low: number; high: number }): void {
  out.low = Infinity; out.high = -Infinity;
  for (let ring = 0; ring < 3; ring++) for (let q = 0; q < (ring ? 10 : 1); q++) { const a = (q + ring * 0.5) / 10 * Math.PI * 2, d = r * ring / 2, h = height(x + Math.cos(a) * d, z + Math.sin(a) * d); out.low = Math.min(out.low, h); out.high = Math.max(out.high, h); }
}
const table = { low: 0, high: 0 }, works = { low: 0, high: 0 };

/** Looks for one in the square of the net whose middle is given, `side` metres wide. In small steps. */
export function* inBlack(i: number, j: number, side: number): Generator<undefined, Ground | null> {
  for (let k = 0; k < 110; k++) {
    // From the middle of the square outwards.
    const a = rand2(i * 71 + k, j, 131) * Math.PI * 2, r = side * 0.33 * Math.sqrt((k + rand2(i, j * 71 + k, 132)) / 110), x = Math.round((i + 0.5) * side + Math.cos(a) * r), z = Math.round((j + 0.5) * side + Math.sin(a) * r);
    yield;
    if (landAt(x, z).land !== "black" || depthOf("black", x, z) < INSIDE || Math.hypot(x - LOOKOUT.x, z - LOOKOUT.z) < FROM_LOOKOUT) continue;
    relief(x, z, TABLE, table);
    if (table.high - table.low > 7) continue;
    if (ventsNear(x, z, FROM_VENT + AWAY + WORKS).length) continue;
    // Most come from the dunes: they find the table before the works. Of some directions the one where these stand a little higher.
    let wall = NaN, least = 1.35;
    const base = Math.atan2(x, -z) + (rand2(i, j, 133) - 0.5) * 1.2;
    for (let q = 0; q < 9; q++) {
      const w = base + (q - 4) * 0.27, mx = x + Math.sin(w) * AWAY, mz = z - Math.cos(w) * AWAY;
      relief(mx, mz, WORKS, works);
      const rough = works.high - works.low, up = (works.high + works.low) / 2 - table.high, bad = Math.abs(q - 4) * 0.05 + rough / 11 + (up < 0 ? -up / 8 : Math.max(0, up - 7) / 6);
      if (works.high < table.high + 14 && landAt(mx, mz).share > 0.99 && bad < least) { least = bad; wall = w; }
    }
    yield;
    if (Number.isNaN(wall)) continue;
    // Nothing stands higher near by.
    let shut = false;
    for (let q = 0; q < 16 && !shut; q++) for (const far of [170, 300, 480, 760]) if (height(x + Math.cos(q * Math.PI / 8) * far, z + Math.sin(q * Math.PI / 8) * far) > table.high + 12 + far * 0.05) shut = true;
    yield;
    if (!shut && (yield* warmed(x, z, wall))) return { x, z, wall, high: table.high };
  }
  return null;
}

/** Whether a crack glows near by, but not too near to anything that stands there. */
function* warmed(x: number, z: number, wall: number): Generator<undefined, boolean> {
  const s = Math.sin(wall), c = Math.cos(wall), step = 24, mx = x + s * AWAY / 2, mz = z - c * AWAY / 2, far = TO_CRACK + 20;
  let near = false, n = 0;
  for (let u = -far; u <= far; u += step) for (let v = -far; v <= far; v += step) {
    if (u * u + v * v > far * far) continue;
    if (++n % 90 === 0) yield;
    const px = mx + u, pz = mz + v, q = crackAt(px, pz);
    if (q.hot < GLOWS || q.far > step) continue;
    // (From the line between the middle of the table and that of the works.)
    const along = Math.min(AWAY, Math.max(0, (px - x) * s - (pz - z) * c)), d = Math.hypot(px - x - s * along, pz - z + c * along) - q.far;
    if (d < FROM_CRACK + WORKS) return false;
    if (d < TO_CRACK - 40) near = true;
  }
  return near;
}

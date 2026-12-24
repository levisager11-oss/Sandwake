// The dark that lies on the sand of the desert where a cave hides the sky from it: all round its foot, and in through its mouths
// until the floor begins that is drawn with the stone. Worked out with the rest of the cave, long before anybody sees it.
import { between, CELL, HALF, SIDE } from "../../world/cave-ground";
import type { CavePlace } from "../../world/caves";
import { kept } from "./cave-stone.glsl";
import { late, rest } from "../../world/steps";

/** From so deep in on the floor has a mesh of its own; before that it is the sand of the desert (m). */
export const INSIDE = 4.4;
/** Points of a sheet at most, and how many points of the net of the ground lie between two of them. */
export const SHEET = 2600;
const STEP = 3;

export interface Sheet {
  /** Where each point lies, round the zero of the cave's mesh; its normal, and 0. */
  at: Float32Array; how: Float32Array;
  /** How much daylight there is, how much of the sand is the cave's own already, how rippled it is, and how far the stone is (m, less than 0 in it). */
  on: Float32Array;
  points: number; index: number[];
}

/** In small steps. `zero`: height in the world of the mesh's own zero. */
export function* sheetOf(p: CavePlace, zero: number): Generator<void, Sheet> {
  const { form, base } = p.cave, { rock } = form, g = p.cave.ground(), ids = new Int32Array(SIDE * SIDE).fill(-1), dim = new Float32Array(SIDE * SIDE).fill(-1), cs = Math.cos(p.turn), sn = Math.sin(p.turn), side = p.mirror ? -1 : 1;
  const sheet: Sheet = { at: new Float32Array(SHEET * 3), on: new Float32Array(SHEET * 4), how: new Float32Array(SHEET * 4), points: 0, index: [] };
  const X = (o: number): number => o % SIDE * CELL - HALF, Z = (o: number): number => Math.floor(o / SIDE) * CELL - HALF, up = (a: number, b: number): number => between(g.on, a, b) + base(a, b);
  /** Daylight on the sand. (Under the foot of a wall it is that of the sand before it, or a black line would run along there.) */
  const day = (o: number): number => {
    if (dim[o] >= 0) return dim[o];
    const x = X(o), z = Z(o), y = g.on[o] + 0.3, near = rock(x, y, z);
    if (near > 9) return dim[o] = 1;
    const gx = rock(x + 0.1, y, z) - rock(x - 0.1, y, z), gz = rock(x, y, z + 0.1) - rock(x, y, z - 0.1), off = near < 0.4 ? (0.4 - near) / (Math.hypot(gx, gz) || 1) : 0;
    return dim[o] = g.light.at(x + gx * off, y - 0.25, z + gz * off, 0, 1, 0);
  };
  const hides = (o: number): boolean => g.depth[o] < INSIDE + 0.6 && (g.out[o] < 0.4 || rock(X(o), g.on[o] + 0.1, Z(o)) > -0.3) && (g.depth[o] > 0 || day(o) < 0.94);
  const spot = (o: number): number => {
    if (ids[o] >= 0) return ids[o];
    const m = sheet.points++, x = X(o), z = Z(o), e = CELL * STEP, nx = (up(x - e, z) - up(x + e, z)) / (2 * e), nz = (up(x, z - e) - up(x, z + e)) / (2 * e), d = g.depth[o] < 1e5 ? g.depth[o] : 0, own = Math.min(1, Math.max(0, (d - 1.2) / (INSIDE - 2.2)));
    sheet.at.set([cs * x * side - sn * z, g.on[o] + base(x, z) - zero, sn * x * side + cs * z], m * 3);
    // (Outside, where much light comes from the bright sand all round, the foot must not look drawn with a pencil.)
    const light = day(o), soft = light + (1 - light) * 0.25 * (1 - own);
    sheet.on.set([kept(soft), own * own * (3 - 2 * own), 1 - Math.min(1, Math.max(0, (d - 4) / 7)), rock(x, g.on[o] + 0.05, z)], m * 4);
    sheet.how.set([cs * nx * side - sn * nz, 1, sn * nx * side + cs * nz, 0], m * 4);
    return ids[o] = m;
  };
  for (let j = STEP; j < SIDE - STEP; j += STEP) {
    for (let i = STEP; i < SIDE - STEP; i += STEP) {
      if (late()) yield* rest();
      const a = j * SIDE + i, b = a + STEP, c = a + STEP * SIDE, d = c + STEP;
      if (Math.hypot(X(a), Z(a)) > form.r + 5 || sheet.points > SHEET - 4 || !(hides(a) || hides(b) || hides(c) || hides(d))) continue;
      const q = [spot(a), spot(b), spot(c), spot(d)];
      sheet.index.push(q[0], q[2], q[1], q[1], q[2], q[3]);
    }
  }
  return sheet;
}

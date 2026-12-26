// The slip on which the observatory is built: how much light gets to a spot of it, the sky's and the fire's, and the few shapes that
// round walls are made of. Everything is given in its own space (x to the right, y up from the levelled ground, z back towards the
// crater), only the house has one of its own.
import { HIGH, INNER, LAKE, lightAt, outer, roomAt, smooth, type Home, type Room } from "../../world/observatory-form";
import type { Half } from "../../world/giant-ground";
import { BIRD, kept, MIRROR, PANE, SHAFT, WITHIN, type Mould } from "./mould";
import { ShopSlip } from "./shop-slip";
import type { Detail, Spot } from "./slip";

export type { At } from "./shop-slip";
export type { Detail, Spot } from "./slip";
const { max, sqrt } = Math;
/** What even the darkest corner of a room has of the light that has come in, the sky's and the fire's. */
const LEAST: Record<Room, readonly [number, number]> = { hall: [0.030, 0.014], dome: [0.07, 0.05], house: [0.06, 0.03] };

export class WorkSlip extends ShopSlip {
  constructor(m: Mould, readonly home: Home, detail: Detail, zero: number, half: Half = home.tower) { super(m, half, detail, zero); }
  /** Out in the open: less where it stands close to the ground and looks down. (What is indoors is told by `light`.) */
  day(x: number, y: number, s: number, n: Spot): number { return 0.45 + 0.55 * smooth(-0.2, 2.0, this.above(x, y, s) + 1.4 * max(0, this.way(...n)[1])); }
  /** In small steps: gives all points from `from` on that are marked as lying indoors the light they have where they lie. */
  override *light(from: number): Generator<void> {
    const { m, home } = this;
    for (let k = from; k < m.points; k++) {
      const what = m.how[k * 4] & 15;
      if (!(m.how[k * 4] >> 4 & WITHIN) || what === PANE || what === BIRD || what === MIRROR || what === SHAFT) continue;
      const [x, y, z] = m.own(k), [a, b, c] = m.look(k), room = roomAt(home, x + a * 0.12, y + b * 0.12, z + c * 0.12) ?? roomAt(home, x + a * 0.6, y + b * 0.6, z + c * 0.6) ?? roomAt(home, x * 0.93, y, z * 0.93);
      const told = room ? lightAt(home.holes, room, z, x, y, [c, a, b]) : null, own = m.how[k * 4 + 1] / 255; let [sky, fire] = room ? LEAST[room] : [0.6, 0];
      sky += told?.sky ?? 0; fire += told?.fire ?? 0;
      // In the thickness of the wall it is as light as it is far out, and red on the side of the crater.
      const r = Math.hypot(x, z); if (y < HIGH - 0.4 && r > INNER + 0.03 && r < outer(y) + 0.1) { const t = smooth(INNER, outer(y), r), q = Math.hypot(LAKE.x - x, LAKE.y - y, LAKE.z - z); sky = max(sky, 0.10 + 0.62 * t); fire = max(fire, (0.12 + 0.88 * t) * smooth(0.1, 0.8, z / r) * (0.18 + 0.82 * max(0, (a * (LAKE.x - x) + b * (LAKE.y - y) + c * (LAKE.z - z)) / q + 0.25)) * (0.3 + 0.7 * smooth(1, 5, y))); }
      m.how[k * 4 + 1] = 255 * kept(Math.min(1, sky) * own * own * own);
      m.on[k * 4 + 3] = 10 + 10 * sqrt(Math.min(1, fire * own));
      if (k % 12 === 11) yield;
    }
  }
}
/** The metals and leather of the painted sheet: see CELLS in craft/cells.ts. */
export const BRASS = [0.125, 0.625] as const, STEEL = [0.375, 0.625] as const, LEATHER = [0.625, 0.625] as const, DARK = [0.625, 0.875] as const, ENAMEL = [0.875, 0.875] as const, CANVAS = [0.375, 0.875] as const;
/** The grain of one whole board, whatever its width: where it begins on the painted wood. */
export const grain = (dice: number): number => Math.floor(dice * 40) * 0.225 + 0.008;

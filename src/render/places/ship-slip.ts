// The slip on which the ship in the salt is built: how light it is at a spot of it, and how far the salt has grown up its sides.
import { daylight, roomAt, smooth, topAt } from "../../world/ship-form";
import type { Ship } from "../../world/ship-ground";
import { SALTY, SAND, WHOLE, WITHIN, WOOD, type Mould } from "./mould";
import { Slip, type Detail, type Spot } from "./slip";

export type { Detail, Spot } from "./slip";
const { max, min, sin } = Math;
/** The sheet of its wood out in the weather, and indoors. */
export const OLD = SALTY, INDOORS = SALTY + WITHIN;

export class ShipSlip extends Slip {
  constructor(m: Mould, readonly ship: Ship, detail: Detail, zero: number) { super(m, ship.h, detail, zero); }
  /** (Only wood and salt have the sheets of what has stood in the salt.) */
  override put(what: number, x: number, y: number, s: number, n: Spot, u: number, v: number, left = WHOLE, shade = 1, worn = 0, sway = 0): number {
    const { m } = this, was = m.sheet;
    if (what !== WOOD && what !== SAND) m.sheet &= WITHIN;
    const k = super.put(what, x, y, s, n, u, v, left, shade, worn, sway); m.sheet = was;
    return k;
  }
  /** What comes through its holes, or outside what the salt and the ship itself leave of the sky. */
  day(x: number, y: number, s: number, n: Spot): number {
    // (What lies right on the edge of a room belongs to it.)
    const room = roomAt(s, x, y) ?? roomAt(s, x * 0.96, y - 0.3) ?? roomAt(s, x * 0.96, y + 0.2);
    return room ? daylight(this.ship.holes, room, s, x, y, [n[2], n[0], n[1]]) : this.open(x, y, s, n);
  }
  /** The same out in the open. */
  open(x: number, y: number, s: number, n: Spot): number { return 0.45 + 0.55 * smooth(-0.2, 2.0, this.above(x, y, s) + 1.4 * max(0, this.way(...n)[1])); }
  /** How much salt covers it at a spot of its side, seen from outside: up to the old water line, and higher where the wind comes from. */
  salt(s: number, y: number, side: number): number {
    const top = side < 0 ? 2.3 + 1.2 * smooth(48, 60, s) : 0.35 + 0.5 * sin(s * 0.31);
    return min(1, 0.92 * smooth(top + 1.5, top - 0.7, y) + (side < 0 ? 0.30 : 0.15) * smooth(topAt(s) + 1, top, y));
  }
}
/** The grain of one whole board, whatever its width: where it begins on the painted wood. */
export const grain = (dice: number): number => Math.floor(dice * 40) * 0.225 + 0.008;

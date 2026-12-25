// The slip on which the ship in the salt is built: how light it is at a spot of it, how far the salt has grown up its sides,
// and the few shapes everything on it is made of besides beams: round spars, ropes, planks.
import { daylight, deckAt, FRONT, poopAt, roomAt, smooth, topAt } from "../../world/ship-form";
import type { Ship } from "../../world/ship-ground";
import { SALTY, SAND, WHOLE, WITHIN, WOOD, type Mould } from "./mould";
import { cross, Slip, unit, type Detail, type Spot } from "./slip";

export type { Detail, Spot } from "./slip";
const { cos, max, min, PI, sin } = Math;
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
  /** A round spar along some spots; `left`: how far it is from where it is broken, for each. */
  round(what: number, path: readonly Spot[], r: (k: number) => number, sides: number, left: (k: number) => number = () => WHOLE, u0 = 0, worn: (k: number, a: number) => number = () => 0): void {
    const { m } = this, n = path.length;
    let last: number[] = [], along = u0;
    for (let k = 0; k < n; k++) {
      const p = path[k], a = path[max(0, k - 1)], b = path[min(n - 1, k + 1)], t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), f = cross(e, t), row: number[] = [], q = r(k);
      if (k) along += Math.hypot(p[0] - path[k - 1][0], p[1] - path[k - 1][1], p[2] - path[k - 1][2]);
      for (let j = 0; j <= sides; j++) { const w = j / sides * 2 * PI, c = cos(w), d = sin(w), nn: Spot = [e[0] * c + f[0] * d, e[1] * c + f[1] * d, e[2] * c + f[2] * d]; row.push(this.put(what, p[0] + nn[0] * q, p[1] + nn[1] * q, p[2] + nn[2] * q, nn, along, j / sides * max(0.22, 2 * PI * q), left(k), 1, worn(k, w))); }
      if (k) for (let j = 0; j < sides; j++) { m.face(last[j], last[j + 1], row[j]); m.face(row[j], last[j + 1], row[j + 1]); }
      last = row;
    }
  }
  /** A rope, three-sided, that sags so far (m) between its ends and swings in the wind as much as `sway` (m) in its middle. */
  rope(a: Spot, b: Spot, sag: number, thick: number, sway = 0.10, parts = 0, from = 0): void {
    const { m } = this, n = parts || (sag > 0.05 ? this.detail === 2 ? 6 : 3 : this.detail === 2 ? 2 : 1), t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), f = cross(e, t), g = this.down;
    let last: number[] = [];
    for (let k = 0; k <= n; k++) {
      const q = k / n, fall = sag * 4 * q * (1 - q), row: number[] = [];
      for (let j = 0; j < 3; j++) { const w = j / 3 * 2 * PI, nn: Spot = [e[0] * cos(w) + f[0] * sin(w), e[1] * cos(w) + f[1] * sin(w), e[2] * cos(w) + f[2] * sin(w)]; row.push(this.put(WOOD, a[0] + (b[0] - a[0]) * q + g[0] * fall + nn[0] * thick, a[1] + (b[1] - a[1]) * q + g[1] * fall + nn[1] * thick, a[2] + (b[2] - a[2]) * q + g[2] * fall + nn[2] * thick, nn, q * 7 + from, j * 0.05, WHOLE, 1, 0, sway * 4 * q * (1 - q) + (from ? sway * from : 0))); }
      if (k) for (let j = 0; j < 3; j++) { const i = (j + 1) % 3; m.face(last[j], last[i], row[j]); m.face(row[j], last[i], row[i]); }
      last = row;
    }
  }
  /** Straight down, in the space of the ship. */
  get down(): Spot { const { f } = this; return [-f[1], -f[4], -f[7]]; }
  /** One board with all of its visible sides, from spot to spot: `wide` across, `thick` along `up`. Its grain runs along it. */
  board(a: Spot, b: Spot, up: Spot, wide: number, thick: number, dice: number, worn = 0, ends = true): void {
    const { m } = this, t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), side = unit(cross(t, up)), top = cross(side, t), l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), w = wide / 2, d = thick / 2, v0 = Math.floor(dice * 40) * 0.225 + 0.008, u0 = dice * 9;
    const c = (p: Spot, i: number, j: number): Spot => [p[0] + side[0] * i * w + top[0] * j * d, p[1] + side[1] * i * w + top[1] * j * d, p[2] + side[2] * i * w + top[2] * j * d];
    const face = (p: Spot, q: Spot, r: Spot, o: Spot, n: Spot, v: number): void => { const i = this.put(WOOD, ...p, n, u0, v0, WHOLE, 1, worn), j = this.put(WOOD, ...q, n, u0 + l, v0, WHOLE, 1, worn), k = this.put(WOOD, ...r, n, u0 + l, v0 + v, WHOLE, 1, worn), h = this.put(WOOD, ...o, n, u0, v0 + v, WHOLE, 1, worn); m.face(i, j, k); m.face(i, k, h); };
    const down: Spot = [-top[0], -top[1], -top[2]], left: Spot = [-side[0], -side[1], -side[2]], wv = min(0.208, wide * 0.7), dv = min(0.1, thick);
    face(c(a, -1, 1), c(b, -1, 1), c(b, 1, 1), c(a, 1, 1), top, wv); face(c(a, -1, -1), c(b, -1, -1), c(b, 1, -1), c(a, 1, -1), down, wv);
    face(c(a, 1, -1), c(b, 1, -1), c(b, 1, 1), c(a, 1, 1), side, dv); face(c(a, -1, -1), c(b, -1, -1), c(b, -1, 1), c(a, -1, 1), left, dv);
    if (!ends || this.detail < 2) return;
    face(c(a, -1, -1), c(a, 1, -1), c(a, 1, 1), c(a, -1, 1), [-t[0], -t[1], -t[2]], dv); face(c(b, -1, -1), c(b, 1, -1), c(b, 1, 1), c(b, -1, 1), t, dv);
  }
  /** Whether a spot lies indoors: which sheet its wood has. */
  sheetAt(s: number, y: number): number { return y < deckAt(s) - 0.05 || (s > FRONT && y < poopAt(s)) ? INDOORS : OLD; }
}
/** The grain of one whole board, whatever its width: where it begins on the painted wood. */
export const grain = (dice: number): number => Math.floor(dice * 40) * 0.225 + 0.008;

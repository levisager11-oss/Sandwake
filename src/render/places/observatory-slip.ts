// The slip on which the observatory is built: how much light gets to a spot of it, the sky's and the fire's, and the few shapes that
// round walls are made of. Everything is given in its own space (x to the right, y up from the levelled ground, z back towards the
// crater), only the house has one of its own.
import { HIGH, INNER, LAKE, lightAt, outer, roomAt, smooth, type Home, type Room } from "../../world/observatory-form";
import type { Half } from "../../world/giant-ground";
import { BIRD, HARD, kept, MIRROR, PANE, SHAFT, WHOLE, WITHIN, type Mould } from "./mould";
import { cross, Slip, unit, type Detail, type Spot } from "./slip";

export type { Detail, Spot } from "./slip";
const { cos, max, PI, sin, sqrt } = Math;
/** What even the darkest corner of a room has of the light that has come in, the sky's and the fire's. */
const LEAST: Record<Room, readonly [number, number]> = { hall: [0.030, 0.035], dome: [0.07, 0.05], house: [0.06, 0.03] };

/** One point of a patch: where, which way it looks, metres along and up, how worn, how far from where it is torn, and how light. */
export interface At { p: Spot; n: Spot; u: number; v: number; worn?: number; left?: number; shade?: number }

export class WorkSlip extends Slip {
  constructor(m: Mould, readonly home: Home, detail: Detail, zero: number, half: Half = home.tower) { super(m, half, detail, zero); }
  /** Out in the open: less where it stands close to the ground and looks down. (What is indoors is told by `light`.) */
  day(x: number, y: number, s: number, n: Spot): number { return 0.45 + 0.55 * smooth(-0.2, 2.0, this.above(x, y, s) + 1.4 * max(0, this.way(...n)[1])); }
  /** A net of points, `nu` pieces one way and `nv` the other; pieces that are `gone` are left out, and so are points that no piece needs. */
  patch(what: number, nu: number, nv: number, at: (i: number, j: number) => At, gone: (i: number, j: number) => boolean = () => false): void {
    const { m } = this, ids = new Int32Array((nu + 1) * (nv + 1)).fill(-1);
    const id = (i: number, j: number): number => { const o = j * (nu + 1) + i; if (ids[o] < 0) { const { p, n, u, v, worn = 0, left = WHOLE, shade = 1 } = at(i, j); ids[o] = this.put(what, p[0], p[1], p[2], n, u, v, left, shade, worn); } return ids[o]; };
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { if (gone(i, j)) continue; const a = id(i, j), b = id(i + 1, j), c = id(i, j + 1), d = id(i + 1, j + 1); m.face(a, b, c); m.face(c, b, d); }
  }
  /** A ring that lies flat or stands: round a middle, along two ways. `r`, how wide it is across, how thick along the axis. */
  hoop(what: number, c: Spot, e: Spot, f: Spot, r: number, wide: number, thick: number, many: number, from = 0, to = 2 * PI, faces: readonly [boolean, boolean, boolean] = [true, true, true]): void {
    const path: Spot[] = [], up: Spot[] = [];
    for (let k = 0; k <= many; k++) { const a = from + (to - from) * k / many, x = cos(a), y = sin(a), d: Spot = [e[0] * x + f[0] * y, e[1] * x + f[1] * y, e[2] * x + f[2] * y]; up.push(d); path.push([c[0] + d[0] * r, c[1] + d[1] * r, c[2] + d[2] * r]); }
    this.beam(what, path, (k) => up[k], thick, wide, faces);
  }
  /** Something turned on a lathe: how far along its axis from `a` towards `b` (m), how thick there. `shut`: with a lid at each end. */
  turned(what: number, a: Spot, b: Spot, form: readonly (readonly [number, number])[], sides: number, worn = 0, u0 = 0): void {
    const t = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(t, Math.abs(t[1]) > 0.8 ? [0, 0, 1] : [0, 1, 0])), f = cross(e, t), n = form.length - 1;
    this.patch(what, sides, n, (i, j) => {
      const w = i / sides * 2 * PI, c = cos(w), s = sin(w), d: Spot = [e[0] * c + f[0] * s, e[1] * c + f[1] * s, e[2] * c + f[2] * s], [l, r] = form[j], [l0, r0] = form[max(0, j - 1)], [l1, r1] = form[Math.min(n, j + 1)], dl = l1 - l0, dr = r1 - r0, q = sqrt(dl * dl + dr * dr) || 1;
      return { p: [a[0] + t[0] * l + d[0] * r, a[1] + t[1] * l + d[1] * r, a[2] + t[2] * l + d[2] * r], n: [(d[0] * dl - t[0] * dr) / q, (d[1] * dl - t[1] * dr) / q, (d[2] * dl - t[2] * dr) / q], u: u0 + l, v: i / sides * max(0.22, 2 * PI * r), worn };
    });
  }
  /** A ball. */
  ball(what: number, c: Spot, r: number, sides: number, worn = 0): void { const n = Math.ceil(sides / 2); this.turned(what, [c[0], c[1] - r, c[2]], [c[0], c[1] + r, c[2]], Array.from({ length: n + 1 }, (_, k): [number, number] => [r - r * cos(k / n * PI), r * sin(k / n * PI) + 1e-4]), sides, worn); }
  /** Lets everything drawn with HARD from a point on be of one metal or leather: the middle of its square on the painted sheet. */
  metal(from: number, of: readonly [number, number]): void { const { m } = this; for (let k = from; k < m.points; k++) if ((m.how[k * 4] & 15) === HARD) { m.on[k * 4] = of[0] + 0.05 * sin(m.on[k * 4] * 9); m.on[k * 4 + 1] = of[1] + 0.05 * cos(m.on[k * 4 + 1] * 9); } }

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

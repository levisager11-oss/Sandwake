// The shapes that masons and turners need on every slip: nets of points, rings, whatever is turned on a lathe.
import { HARD, WHOLE } from "./mould";
import { cross, Slip, unit, type Spot } from "./slip";

const { cos, max, PI, sin, sqrt } = Math;
/** One point of a patch: where, which way it looks, metres along and up, how worn, how far from where it is torn, and how light. */
export interface At { p: Spot; n: Spot; u: number; v: number; worn?: number; left?: number; shade?: number }

export abstract class ShopSlip extends Slip {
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
}

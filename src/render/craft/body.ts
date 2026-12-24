// The form of a body: a table of cross-sections, smoothly joined, and what lies on such a surface.
import type { Solid } from "./solid";

/** One cross-section: half width, height of the widest place, top, bottom, and how square each half is. */
export interface Section { w: number; belt: number; top: number; bot: number; nt: number; nb: number }
/** z, half width, belt, top, bottom, squareness above and below (2 is an ellipse). From nose to tail. */
export type Lines = readonly (readonly number[])[];

const TAU = Math.PI * 2;

export interface Body {
  section(z: number): Section;
  onHull(z: number, angle: number, off: number, out: number[], s?: Section): number[];
  /** Places on the painted sheet: length across, girth down, the back in the middle. */
  hullU(z: number): number; hullV(angle: number): number;
  patch(s: Solid, z0: number, z1: number, mid: (u: number) => number, half: (u: number) => number, from: number, more: number, nu: number, nv: number, ridge?: number, own?: boolean): void;
  hoop(s: Solid, z: number, wide: number, high: number, around: number): void;
}

/** A line along a body in `n` places, from one (z, angle) to another. It sags a little on the way. */
export function along(body: Body, from: readonly [number, number], to: readonly [number, number], off: number, n: number): (readonly [number, number, number])[] {
  return Array.from({ length: n }, (_, i) => { const t = i / (n - 1), [x, y, z] = body.onHull(from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + 0.12 * Math.sin(Math.PI * t), off, [0, 0, 0]); return [x, y, z] as const; });
}

/** `from` and `to` (m) are the ends of the painted sheet. */
export function createBody(LINES: Lines, from: number, to: number): Body {
  const hullU = (z: number): number => (z - from) / (to - from);
  const hullV = (angle: number): number => 0.004 + 0.492 * (0.5 + angle / (2 * Math.PI));

  /** Smooth line through the table, column `c`, at `z`. */
  function line(z: number, c: number): number {
    const n = LINES.length;
    let i = 0;
    while (i < n - 2 && z > LINES[i + 1][0]) i++;
    const a = LINES[i], b = LINES[i + 1], p = LINES[Math.max(0, i - 1)], q = LINES[Math.min(n - 1, i + 2)];
    const h = b[0] - a[0], t = Math.min(1, Math.max(0, (z - a[0]) / h));
    const slope = (l: readonly number[], r: readonly number[]): number => (r[c] - l[c]) / (r[0] - l[0] || 1);
    const ma = (i > 0 ? slope(p, b) : slope(a, b)) * h, mb = (i < n - 2 ? slope(a, q) : slope(a, b)) * h;
    const t2 = t * t, t3 = t2 * t;
    return a[c] * (2 * t3 - 3 * t2 + 1) + ma * (t3 - 2 * t2 + t) + b[c] * (3 * t2 - 2 * t3) + mb * (t3 - t2);
  }

  function section(z: number): Section {
    return { w: line(z, 1), belt: line(z, 2), top: line(z, 3), bot: line(z, 4), nt: line(z, 5), nb: line(z, 6) };
  }

  /**
   * A place on the hull. `angle` goes round from the top (0) over the right side (a quarter turn) to
   * the keel (half a turn); negative is left. `off` stands it off the surface.
   */
  function onHull(z: number, angle: number, off: number, out: number[], s = section(z)): number[] {
    const sin = Math.sin(angle), cos = Math.cos(angle), up = cos > 0;
    const n = up ? s.nt : s.nb, h = up ? s.top - s.belt : s.belt - s.bot;
    const px = Math.sign(sin) * Math.abs(sin) ** (2 / n), py = Math.sign(cos) * Math.abs(cos) ** (2 / n);
    // Good enough as the outward direction for standing things off by a few centimetres.
    const nx = sin / s.w, ny = cos / h, l = Math.hypot(nx, ny);
    out[0] = px * s.w + (nx / l) * off;
    out[1] = s.belt + py * h + (ny / l) * off;
    out[2] = z;
    return out;
  }


  /**
   * A plate that hugs the hull: from z0 to z1, centred on the angle `mid`, `half` radians wide, both
   * following u from 0 to 1 along it. Stands `stand` off the hull in front and `stand + more` behind, and
   * `ridge` higher along its middle. `own` cuts it from the current plain material instead of the hull's paint.
   */
  function patch(
    s: Solid, z0: number, z1: number, mid: (u: number) => number, half: (u: number) => number,
    stand: number, more: number, nu: number, nv: number, ridge = 0, own = false,
  ): void {
    s.home();
    const plain = own ? s.spread(nu + 4, nv + 4, z1 - z0, 0.4) : null;
    // An extra ring on every side turns the edge down into the hull.
    s.sheet(nu + 4, nv + 4, (i, j, out) => {
      const e = i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 2 : i === 1 || j === 1 || i === nu + 3 || j === nv + 3 ? 1 : 0;
      const v = Math.min(1, Math.max(0, (j - 2) / nv)), u = Math.min(1, Math.max(0, (i - 2) / nu)) * 2 - 1;
      const z = z0 + (z1 - z0) * v;
      const sec = section(z), round = 0.011;
      const wide = half(v) + (e >= 1 ? round / Math.max(0.16, sec.w) : 0) * (i < 2 || i > nu + 2 ? 1 : 0);
      const off = stand + more * v * v + ridge * (1 - u * u);
      onHull(z + (e >= 1 ? (j < 2 ? -round : j > nv + 2 ? round : 0) : 0), mid(v) + u * wide, e === 2 ? -0.02 : e === 1 ? off - round * 0.8 : off, out, sec);
    }, plain ?? ((i, j) => {
      const v = Math.min(1, Math.max(0, (j - 2) / nv)), u = Math.min(1, Math.max(0, (i - 2) / nu)) * 2 - 1;
      return [hullU(z0 + (z1 - z0) * v), hullV(mid(v) + u * half(v))];
    }), true, (i, j) => (i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 0.35 : 1),
      (i, j) => (i === 0 || j === 0 || i === nu + 4 || j === nv + 4 ? 0.3 : i === 1 || j === 1 || i === nu + 3 || j === nv + 3 ? 0.95 : i === 2 || j === 2 || i === nu + 2 || j === nv + 2 ? 0.35 : 0));
  }

  /** A raised band round the hull. */
  function hoop(s: Solid, z: number, wide: number, high: number, around: number): void {
    s.home();
    const shape = [[-0.5, -0.4], [-0.5, 0.75], [-0.32, 1], [0.32, 1], [0.5, 0.75], [0.5, -0.4]];
    const uv = s.spread(around, shape.length - 1, wide * 2, 3);
    s.sheet(around, shape.length - 1, (i, j, out) => {
      const [a, b] = shape[j];
      onHull(z + a * wide, (i / around - 0.5) * TAU, b * high, out, section(z));
      out[2] = z + a * wide;
    }, uv, true, (_, j) => (j === 0 || j === 5 ? 0.4 : 1), (_, j) => [0, 1, 0.75, 0.75, 1, 0][j]);
  }

  return { section, onHull, hullU, hullV, patch, hoop };
}

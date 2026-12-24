// Small hard parts that every aircraft is put together from.
import { aim, frame } from "./frame";
import type { Cell, Solid } from "./solid";

const f = frame(), g = frame();

/** A square bar between two points. */
export function bar(s: Solid, a: readonly number[], b: readonly number[], wide: number, high = wide, up: readonly number[] = [0, 1, 0]): void {
  const d = aim(f, a[0], a[1], a[2], b[0], b[1], b[2], up[0], up[1], up[2]);
  s.place(f).turned([{ x: 0, r: high * 0.707, q: wide * 0.707 }, { x: d, r: high * 0.707, q: wide * 0.707 }], 4, false);
}

/** A pin standing upright through a joint: axis along y. */
export function pin(s: Solid, x: number, y: number, z: number, r: number, high: number, cell: Cell, sides = 14): void {
  s.cell = cell;
  aim(g, x, y - high / 2, z, x, y + high / 2, z, 1, 0, 0);
  const c = Math.min(0.015, r * 0.3);
  s.place(g).turned([{ x: 0, r: r - c }, { x: c, r }, { x: high - c, r }, { x: high, r: r - c }], sides);
}

/** A ring of bolt heads round an upright pin. */
export function bolts(s: Solid, x: number, y: number, z: number, ring: number, n: number, r: number): void {
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    aim(g, x + Math.cos(a) * ring, y, z + Math.sin(a) * ring, x + Math.cos(a) * ring, y + 1, z + Math.sin(a) * ring, 1, 0, 0);
    s.place(g).turned([{ x: -0.01, r }, { x: r * 0.7, r }, { x: r, r: r * 0.7 }], 5);
  }
}

/** A plate round at x = 0 and drawn out towards -x: the cheek of a hinge. */
export function teardrop(r: number, tail: number, n: number): [number, number][] {
  const out: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / (n - 1) - 0.5) * Math.PI * 1.15;
    out.push([Math.cos(a) * r, Math.sin(a) * r]);
  }
  out.push([-tail, r * 0.55], [-tail - 0.03, 0], [-tail, -r * 0.55]);
  return out;
}

/** A round tube through points, for parts that do not move. */
export function tubeThrough(s: Solid, pts: readonly (readonly number[])[], radius: (t: number) => number, sides: number): void {
  const n = pts.length - 1, uv = s.home().spread(sides, n, 1.5, 0.3);
  s.sheet(sides, n, (i, k, out) => {
    const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)];
    aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], 0, 1, 0);
    const t = (i / sides) * Math.PI * 2, r = radius(k / n), c = Math.cos(t) * r, d = Math.sin(t) * r;
    for (let q = 0; q < 3; q++) out[q] = p[q] + g[3 + q] * c + g[6 + q] * d;
  }, uv, true);
}

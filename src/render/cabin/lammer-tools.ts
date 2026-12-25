// Shipwright's tools for the Lammer's cabin: squared timber, laid rope, rings, nails, whatever is turned.
import { aim, frame, type Frame } from "../craft/frame";
import { bar } from "../craft/parts";
import { CAST, type Solid, type Stop } from "../craft/solid";
import { OWN } from "./lammer-faces";
import { on, round, skin, type Point } from "./parts";

const g = frame(), h = frame();
export const local = (f: Frame, x: number, y: number, z = 0): Point => { on(g, f, x, y, z); return [g[9], g[10], g[11]]; };
/** Stands upright where `base` does, for what is turned round a vertical line. */
export function upright(out: Frame, base: Frame): Frame { for (let i = 0; i < 3; i++) { out[i] = base[3 + i]; out[3 + i] = base[6 + i]; out[6 + i] = base[i]; out[9 + i] = base[9 + i]; } return out; }
export const spun = (s: Solid, base: Frame, stops: readonly Stop[], sides = 16, caps = true): Solid => s.place(upright(h, base)).turned(stops, sides, caps);
/** A ring in the plane of `base`, `thick` round. */
export const ring = (s: Solid, base: Frame, r: number, thick: number, sides = 32, n = 6): Solid => round(s, base, Array.from({ length: n + 1 }, (_, i) => { const a = (i / n * 1.5 - 0.5) * Math.PI; return { x: Math.sin(a) * thick, r: r + Math.cos(a) * thick }; }), sides, false);
/** The head of a nail. */
export const nail = (s: Solid, base: Frame, x: number, y: number, r: number): Solid => round(s, on(g, base, x, y), [{ x: 0, r }, { x: r * 0.5, r: r * 0.6 }], 6);
/** A squared timber with broken edges along a line: `high` towards `up`, `wide` across it. */
export function timber(s: Solid, pts: readonly Point[], high: number, wide: number, up: Point, c = Math.min(high, wide) * 0.16): void {
  const n = pts.length - 1;
  if (s.detail === CAST) { for (let k = 0; k < n; k++) bar(s, pts[k], pts[k + 1], wide, high, up); return; }
  const y = high / 2, z = wide / 2, o = [[y, z - c], [y - c, z], [c - y, z], [-y, z - c], [-y, c - z], [c - y, -z], [y - c, -z], [y, c - z]];
  let long = 0; const far = pts.map((p, k) => { if (k) long += Math.hypot(p[0] - pts[k - 1][0], p[1] - pts[k - 1][1], p[2] - pts[k - 1][2]); return long; });
  const uv = s.home().spread(1, 1, long, 2 * (high + wide));
  o.forEach((p, k) => {
    const q = o[(k + 1) % 8], l = Math.hypot(q[1] - p[1], p[0] - q[0]), ny = (q[1] - p[1]) / l, nz = (p[0] - q[0]) / l, worn = k % 2 ? 0 : 1;
    let was: readonly number[] = [];
    pts.forEach((at, i) => {
      const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n, i + 1)];
      aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], up[0], up[1], up[2]);
      const pair = [p, q].map((e, m) => { const [u, v] = uv((k + m) / 8, far[i] / long); return s.point(at[0] + g[3] * e[0] + g[6] * e[1], at[1] + g[4] * e[0] + g[7] * e[1], at[2] + g[5] * e[0] + g[8] * e[1], g[3] * ny + g[6] * nz, g[4] * ny + g[7] * nz, g[5] * ny + g[8] * nz, u, v, 1, worn); });
      if (i) s.quad(was[0], was[1], pair[1], pair[0]);
      was = pair;
    });
  });
}
/** A sheet of whatever, turned so that the eye sees its face. */
export function sheet(s: Solid, grid: readonly (readonly Point[])[], long: number, wide: number, shade?: (i: number, j: number) => number): void {
  const j = grid.length >> 1, i = grid[0].length >> 1, o = grid[j][i], a = grid[j][i - 1] ?? grid[j][i], b = grid[j - 1][i], u = [0, 1, 2].map((k) => o[k] - a[k]), v = [0, 1, 2].map((k) => o[k] - b[k]);
  skin(s, grid, long, wide, (u[1] * v[2] - u[2] * v[1]) * o[0] + (u[2] * v[0] - u[0] * v[2]) * o[1] + (u[0] * v[1] - u[1] * v[0]) * o[2] > 0, shade);
}
const LAY = OWN.rope.metres;
/** Laid rope: its strands are painted, and begin anew every `LAY` metres. */
export function rope(s: Solid, pts: readonly Point[], r: number, sides = 8): void {
  if (s.detail === CAST) return;
  s.home(); s.cell = OWN.rope;
  const c = OWN.rope, n = pts.length - 1, circle = (p: readonly number[], k: number, u: number): number => {
    const a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)];
    aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], 0.12, 0.2, 1);
    let first = 0;
    for (let i = 0; i <= sides; i++) { const t = i / sides * Math.PI * 2, y = Math.cos(t), z = Math.sin(t), nx = g[3] * y + g[6] * z, ny = g[4] * y + g[7] * z, nz = g[5] * y + g[8] * z, id = s.point(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, c.u + c.w * u, c.v + c.h * i / sides); if (!i) first = id; }
    return first;
  };
  let u = 0, was = circle(pts[0], 0, 0);
  const join = (a: number, b: number): void => { for (let i = 0; i < sides; i++) s.quad(a + i, a + i + 1, b + i + 1, b + i); };
  for (let k = 1; k <= n; k++) {
    const p = pts[k - 1], q = pts[k], d = Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]) / LAY;
    let gone = 0;
    while (u + d - gone > 1) { gone += 1 - u; const m = [0, 1, 2].map((i) => p[i] + (q[i] - p[i]) * gone / d); join(was, circle(m, k, 1)); was = circle(m, k, 0); u = 0; }
    u += d - gone; const next = circle(q, k, u); join(was, next); was = next;
  }
}

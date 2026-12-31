// Parts of a cabin, built with the same tools as the aircraft. The eye is at (0, 0, 0) and looks along -z.
import { aim, copy, frame, place, walk, type Frame } from "../craft/frame";
import { CAST, type Cell, type Solid, type Stop } from "../craft/solid";
import { SHEET_SIZE, type Cells } from "../craft/cells";

export type Point = readonly [number, number, number];
/** A piece of the painted sheet in pixels, from its upper left corner. */
export interface Rect { x: number; y: number; w: number; h: number }

const g = frame(), h = frame();

/** A place whose z axis points at the eye, y up: for whatever is there to be read. `up` and `side` lean it away from that (radians). */
export function facing(out: Frame, at: Point, up = 0, side = 0): Frame {
  const l = Math.hypot(at[0], at[1], at[2]);
  let x = -at[0] / l, y = -at[1] / l, z = -at[2] / l;
  if (up) { const f = Math.hypot(x, z), a = Math.atan2(y, f) + up; x *= Math.cos(a) / f; z *= Math.cos(a) / f; y = Math.sin(a); }
  if (side) { const c = Math.cos(side), s = Math.sin(side), q = x * c + z * s; z = z * c - x * s; x = q; }
  const n = Math.hypot(z, x);
  out[0] = z / n; out[1] = 0; out[2] = -x / n;
  out[6] = x; out[7] = y; out[8] = z;
  out[3] = y * out[2] - z * out[1]; out[4] = z * out[0] - x * out[2]; out[5] = x * out[1] - y * out[0];
  out[9] = at[0]; out[10] = at[1]; out[11] = at[2];
  return out;
}
/** Another place, given in this one's own directions. */
export const on = (out: Frame, base: Frame, x: number, y: number, z = 0): Frame => walk(copy(out, base), x, y, z);
/** Turned like the hand of a clock. */
export function clock(out: Frame, base: Frame, a: number): Frame {
  const c = Math.cos(a), s = Math.sin(a);
  copy(out, base);
  for (let i = 0; i < 3; i++) { out[i] = base[i] * c - base[3 + i] * s; out[3 + i] = base[3 + i] * c + base[i] * s; }
  return out;
}
/** For `turned`: its axis comes out of the plane towards the eye. */
function axle(out: Frame, base: Frame): Frame {
  for (let i = 0; i < 3; i++) { out[i] = base[6 + i]; out[3 + i] = base[3 + i]; out[6 + i] = -base[i]; out[9 + i] = base[9 + i]; }
  return out;
}
/** For `plate`: it lies in the plane that is read. */
function flat(out: Frame, base: Frame): Frame {
  for (let i = 0; i < 3; i++) { out[i] = base[i]; out[3 + i] = base[6 + i]; out[6 + i] = -base[3 + i]; out[9 + i] = base[9 + i]; }
  return out;
}

/** Something round standing out of a plane: a knob, a ring, a screw. */
export const round = (s: Solid, base: Frame, stops: readonly Stop[], sides = 20, caps = true): Solid => s.place(axle(h, base)).turned(stops, sides, caps);

/** A sheet cut out along an outline (to the right, up), `thick`, its middle lifted out of the plane by `high`. */
export function cut(s: Solid, base: Frame, outline: readonly (readonly [number, number])[], thick: number, bevel = 0.002, high = 0): void {
  let area = 0;
  outline.forEach((p, i) => { const q = outline[(i + 1) % outline.length]; area += p[0] * q[1] - q[0] * p[1]; });
  const line = outline.map(([x, y]): [number, number] => [x, -y]);
  s.place(flat(h, base)).plate(area > 0 ? line.reverse() : line, thick, Math.min(bevel, thick * 0.4), high);
}

/** A painted disc, or part of a ring, from the sheet: `piece` shows a square of 2 `r`. */
export function face(s: Solid, base: Frame, piece: Rect, r: number, sides = 40, inner = 0, from = 0, to = Math.PI * 2, high = 0): void {
  if (s.detail === CAST) return;
  s.place(base);
  const put = (a: number, q: number): number => {
    const x = Math.sin(a) * q, y = Math.cos(a) * q;
    return s.point(x, y, high, 0, 0, 1, (piece.x + piece.w * (0.5 + 0.5 * x / r)) / SHEET_SIZE, (piece.y + piece.h * (0.5 - 0.5 * y / r)) / SHEET_SIZE);
  };
  const rings = inner > 0 ? [r, inner] : [r, r * 0.5];
  const rows = rings.map((q) => Array.from({ length: sides + 1 }, (_, i) => put(from + (to - from) * i / sides, q)));
  for (let i = 0; i < sides; i++) s.quad(rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]);
  if (!inner) { const mid = put(0, 0); for (let i = 0; i < sides; i++) s.tri(rows[1][i], mid, rows[1][i + 1]); }
}
/** A painted plate, `w` by `h` metres. */
export function label(s: Solid, base: Frame, piece: Rect, w: number, h0: number, high = 0): void {
  if (s.detail === CAST) return;
  s.place(base);
  const p = ([[-1, 1], [-1, -1], [1, -1], [1, 1]] as const).map(([x, y]) => s.point(x * w / 2, y * h0 / 2, high, 0, 0, 1, (piece.x + piece.w * (0.5 + 0.5 * x)) / SHEET_SIZE, (piece.y + piece.h * (0.5 - 0.5 * y)) / SHEET_SIZE));
  s.quad(p[0], p[1], p[2], p[3]);
}

/** A round instrument let into a board: a bezel with a broken edge, a well, the painted face. Its glass comes from `glasses`. */
export function dial(s: Solid, base: Frame, r: number, piece: Rect, o: { rim: Cell; well: Cell; screws?: Cell; wide?: number; high?: number; glow?: number }): void {
  if (s.detail === CAST) return;
  const wide = o.wide ?? r * 0.13, high = o.high ?? r * 0.16, deep = deepOf(r);
  s.cell = o.rim;
  round(s, base, [{ x: -0.002, r: r + wide * 1.25 }, { x: high * 0.25, r: r + wide * 1.25 }, { x: high * 0.45, r: r + wide }, { x: high * 0.9, r: r + wide * 0.8 }, { x: high, r: r + wide * 0.45 }, { x: high * 0.92, r: r + wide * 0.06 }], 44, false);
  // The inside of the ring, seen from the eye: turned the other way round.
  s.cell = o.well; s.shade = 0.55;
  s.place(base);
  const n = 44, rows = [high * 0.92, -deep].map((z, k) => Array.from({ length: n + 1 }, (_, i) => { const a = i / n * Math.PI * 2, q = r + (k ? 0 : wide * 0.06); return s.point(Math.sin(a) * q, Math.cos(a) * q, z, -Math.sin(a), -Math.cos(a), 0.2, o.well.u + o.well.w * (0.1 + 0.8 * (i % 12) / 12), o.well.v + o.well.h * (0.1 + 0.1 * k), k ? 0.6 : 1); }));
  for (let i = 0; i < n; i++) s.quad(rows[0][i], rows[1][i], rows[1][i + 1], rows[0][i + 1]);
  s.shade = 1;
  s.glow = o.glow ?? 0.5; face(s, base, piece, r, n, 0, 0, Math.PI * 2, -deep); s.glow = 0;
  if (o.screws) { s.cell = o.screws; for (let k = 0; k < 4; k++) { const a = Math.PI / 4 + k * Math.PI / 2, q = r + wide * 1.9; screw(s, on(g, base, Math.sin(a) * q, Math.cos(a) * q), r * 0.055, k * 1.3 + r * 40); } }
}
/** How deep the face lies below the plane of the board: hands turn above it. */
export const deepOf = (r: number): number => r * 0.03;

/** The head of a screw with its slot. */
export function screw(s: Solid, base: Frame, r: number, turn = 0): void {
  round(s, base, [{ x: -0.001, r }, { x: r * 0.35, r }, { x: r * 0.6, r: r * 0.6 }], 10);
  const c = Math.cos(turn), d = Math.sin(turn), w = r * 0.13, l = r * 0.8, was = s.shade;
  s.shade = 0.2;
  cut(s, base, [[c * l - d * w, d * l + c * w], [-c * l - d * w, -d * l + c * w], [-c * l + d * w, -d * l - c * w], [c * l + d * w, d * l - c * w]], r * 0.05, 0, r * 0.61);
  s.shade = was;
}

/** The hand of a dial, in its joint's own space: it points up, and turns about z. `tail` is its counterweight. */
export function hand(s: Solid, long: number, wide: number, tail: number, hub: number, high: number): void {
  const base = place(frame(), 0, 0, 0);
  cut(s, base, [[-wide * 0.5, 0], [-wide * 0.36, long * 0.7], [0, long], [wide * 0.36, long * 0.7], [wide * 0.5, 0], [wide * 0.8, -tail * 0.7], [0, -tail], [-wide * 0.8, -tail * 0.7]], 0.0014, 0.0005, high);
  round(s, base, [{ x: 0, r: hub }, { x: high + 0.002, r: hub }, { x: high + 0.0035, r: hub * 0.6 }], 14);
}

/** A round tube through points; `radius` along it from 0 to 1. Finer than the one of the hulls, for what one sees from close by. */
export function tube(s: Solid, pts: readonly Point[], radius: number | ((t: number) => number), sides = 10, long = 0.5): void {
  const n = pts.length - 1, r = typeof radius === "number" ? (): number => radius : radius, uv = s.home().spread(sides, n, long, 0.2);
  s.sheet(sides, n, (i, k, out) => {
    const p = pts[k], a = pts[Math.max(0, k - 1)], b = pts[Math.min(n, k + 1)];
    aim(g, 0, 0, 0, b[0] - a[0], b[1] - a[1], b[2] - a[2], 0.02, 1, 0.03);
    const t = (i / sides) * Math.PI * 2, q = r(k / n), c = Math.cos(t) * q, d = Math.sin(t) * q;
    for (let q2 = 0; q2 < 3; q2++) out[q2] = p[q2] + g[3 + q2] * c + g[6 + q2] * d;
  }, uv);
}
/** Points along a smooth line through a few (Catmull and Rom), `per` between two of them. */
export function smooth(pts: readonly Point[], per = 6): Point[] {
  const out: Point[] = [], n = pts.length - 1, at = (i: number): Point => pts[Math.min(n, Math.max(0, i))];
  for (let i = 0; i < n; i++) for (let k = 0; k < per; k++) {
    const t = k / per, a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    out.push([0, 1, 2].map((q) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3)) as unknown as Point);
  }
  out.push(pts[n]);
  return out;
}
/** A curved sheet over a grid of points, seen from the side its normals (across x along) point to; `flip` turns it over. */
export function skin(s: Solid, grid: readonly (readonly Point[])[], long: number, wide: number, flip = false, shade?: (i: number, j: number) => number): void {
  const nv = grid.length - 1, nu = grid[0].length - 1;
  s.home().sheet(nu, nv, (i, j, out) => { const p = grid[j][i]; out[0] = p[0]; out[1] = p[1]; out[2] = p[2]; }, s.spread(nu, nv, long, wide), flip, shade);
}
/** A cord wound round a bar between two points: `turns` rings side by side. */
export function whip(s: Solid, a: Point, b: Point, r: number, turns: number): void {
  const d = aim(h, a[0], a[1], a[2], b[0], b[1], b[2], 0.03, 1, 0.02), stops: Stop[] = [], w = d / turns;
  for (let k = 0; k < turns; k++) stops.push({ x: k * w, r: r * 0.86 }, { x: (k + 0.5) * w, r });
  stops.push({ x: d, r: r * 0.86 });
  s.place(h).turned(stops, 10);
}

/** A round bar with closed ends, their edges broken. */
export function strut(s: Solid, a: Point, b: Point, r: number, sides = 12): void {
  const d = aim(h, a[0], a[1], a[2], b[0], b[1], b[2], 0.03, 1, 0.02), c = Math.min(r * 0.3, d * 0.2);
  s.place(h).turned([{ x: 0, r: r - c }, { x: c, r }, { x: d - c, r }, { x: d, r: r - c }], sides);
}
/** The two bearings a wing turns in, seen from within, and what holds them to the cage: `from` are places on it, right side. `at`: the shoulder in the cabin's space, `k`: how stout, `b`: half as long. */
export function bearings(s: Solid, c: Cells, at: Point, k: number, b: number, from: readonly Point[]): void {
  const way = at[0] > 0 ? 1 : -1, [x, y, z] = at;
  s.bone = 0;
  for (const [end, out] of [[z + b, 1], [z - b + 0.155 * k, -1]] as const) {
    // Its near end is a cast lid with a ring of bolts.
    s.cell = c.bronze;
    const f = place(frame(), x, y, end);
    round(s, f, [{ x: -0.155 * k, r: 0.17 * k }, { x: -0.14 * k, r: 0.195 * k }, { x: -0.03 * k, r: 0.195 * k }, { x: -0.012 * k, r: 0.18 * k }, { x: 0, r: 0.172 * k }, { x: 0.004 * k, r: 0.12 * k }, { x: 0.02 * k, r: 0.1 * k }, { x: 0.028 * k, r: 0.06 * k }], 32);
    if (out < 0) continue;
    s.cell = c.rod; round(s, f, [{ x: 0.02 * k, r: 0.045 * k }, { x: 0.05 * k, r: 0.045 * k }, { x: 0.058 * k, r: 0.036 * k }], 18);
    for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + 0.2; s.cell = c.steel; round(s, on(g2, f, Math.sin(a) * 0.146 * k, Math.cos(a) * 0.146 * k), [{ x: -0.002, r: 0.0145 * k }, { x: 0.011 * k, r: 0.0145 * k }, { x: 0.015 * k, r: 0.01 * k }], 6); }
  }
  s.cell = c.bronze;
  from.forEach(([a, h0, q], i) => {
    const end: Point = [x - way * 0.13 * k, y + (i % 2 ? -0.1 : 0.1) * k, z + b - 0.08 * k + (i > 1 ? -b : 0)], start: Point = [a * way, h0, q];
    strut(s, start, end, 0.016 * k + 0.004);
    const d = Math.hypot(end[0] - start[0], end[1] - start[1], end[2] - start[2]), m = (t: number): Point => [start[0] + (end[0] - start[0]) * t / d, start[1] + (end[1] - start[1]) * t / d, start[2] + (end[2] - start[2]) * t / d];
    strut(s, m(d - 0.12 * k), m(d), 0.026 * k + 0.004); strut(s, m(-0.012), m(0.05 * k + 0.01), 0.023 * k + 0.003);
  });
}
const g2 = frame();
/** Hangs a frame at a place, its y axis pointing away from where the pull goes. */
export function hang(f: Frame, x: number, y: number, z: number, d: { x: number; y: number; z: number }): Frame {
  aim(f, x, y, z, x - d.x, y - d.y, z - d.z, 0, 0, 1);
  for (let i = 0; i < 3; i++) { const up = f[i]; f[i] = -f[3 + i]; f[3 + i] = up; }
  return f;
}

/** What lies behind the seat, for whoever looks back over their shoulder as far as a head can turn: the wall goes on round behind the pilot, its rim with it, and from the rim a deck runs down to where the aircraft's own hull begins again (`behind` of its kit) or its tail does.
 * `edge`: the wall on the right where it ended so far, from the rim down; if its last place lies in the middle (x 0), that closes the bottom. `deep`: how far back it goes from there; `dips`: how much lower the rim lies behind. `over`: the rim before that, if it stops sooner than the wall. `to`: how high and how far back that hull begins, and how thick it is there. */
export function stern(s: Solid, o: { edge: readonly Point[]; deep: number; dips?: number; over?: readonly Point[]; to: readonly [y: number, z: number, r: number]; wall: Cell; rim: Cell; deck: Cell; r: number; round?: number; down?: number; sides?: number }): void {
  const n = o.round ?? 16, top = o.edge[0], [y, z, r] = o.to, rows = o.down ?? 4;
  /** Round the seat from the right (0) over the back to the left (1), as wide apart everywhere: how far aside, how far back. */
  const line = Array.from({ length: 97 }, (_, i) => { const a = i / 96 * Math.PI, c = Math.cos(a); return [Math.sign(c) * Math.abs(c) ** 0.62, Math.sin(a) ** 0.72] as const; }), far = [0];
  for (let i = 1; i <= 96; i++) far.push(far[i - 1] + Math.hypot((line[i][0] - line[i - 1][0]) * top[0], (line[i][1] - line[i - 1][1]) * o.deep));
  const ways = Array.from({ length: n + 1 }, (_, i) => { const q = i / n * far[96]; let k = 1; while (k < 96 && far[k] < q) k++; const t = (q - far[k - 1]) / (far[k] - far[k - 1]); return [line[k - 1][0] + (line[k][0] - line[k - 1][0]) * t, line[k - 1][1] + (line[k][1] - line[k - 1][1]) * t] as const; });
  const at = (p: Point, [c, d]: readonly [number, number], out = 0): Point => [(p[0] + out) * c, p[1] - (o.dips ?? 0) * d * Math.max(0, 1 - (top[1] - p[1]) / 0.6), p[2] + (o.deep * (0.5 + 0.5 * p[0] / Math.max(1e-3, top[0])) + out) * d];
  s.cell = o.wall; skin(s, ways.map((w) => o.edge.map((p) => at(p, w))), far[96], 0.9, false, (i) => 1 - 0.4 * i / (o.edge.length - 1));
  s.cell = o.deck; skin(s, Array.from({ length: rows + 1 }, (_, j) => ways.map((w): Point => { const t = j / rows, a = Math.atan2(w[1], w[0]), p = at(top, w, 0.4 * o.r), e = t * t * (3 - 2 * t); return [p[0] + (r * Math.cos(a) - p[0]) * e, p[1] + (y + r * Math.sin(a) - p[1]) * e, p[2] + (z - p[2]) * t]; })), z - top[2], far[96] * 0.7);
  s.cell = o.rim; tube(s, [...(o.over ?? []), ...ways.map((w) => at(top, w)), ...(o.over ?? []).map(([x, h0, q]): Point => [-x, h0, q]).reverse()], o.r, o.sides ?? 8, 1.4);
}

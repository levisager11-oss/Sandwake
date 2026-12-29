// What the hanging village is put together from: rock in its beds, boards, trunks, wicker, mud. Much of it comes by the dozen (treads, joists, skeins), and lies in one surface each: a room may have some hundred of them, but not a thousand.
import { arch, ASHLAR, clamp, COURSES, holed, LIMED, mix, PAINTED, TAU, through, WORN, WOVEN, type Lamp, type P3, type Stuff, type Surface } from "../form";
import { of, type Make } from "../things";
import { noise } from "../../world/noise";
import { heave, rowsOf, standsOut } from "./rock";

/** The rock of the wall (its colour comes from its bed: canyon.glsl.ts), smoothed by hand where people live in it; mud and straw; boards; timber, old and pale; rope. */
export const ROCK = of(ASHLAR, [0.64, 0.475, 0.365], 0.9, 0.03), HEWN = of(WORN, [0.64, 0.475, 0.365], 1.4, 0.031), MUD = of(LIMED, [0.72, 0.575, 0.43], 0.9, 0.02), BOARDS = of(COURSES, [0.50, 0.385, 0.275], 0.55, 0.06), DARK_BOARDS = of(COURSES, [0.30, 0.215, 0.15], 0.55, 0.06);
export const TRUNK: Stuff = { skin: 2, size: 1.7, tint: [0.33, 0.235, 0.155], shine: 0.07, rough: 0.9 }, POLE: Stuff = { skin: 2, size: 1.4, tint: [0.44, 0.33, 0.22], shine: 0.07, rough: 0.8 }, DARK: Stuff = { skin: 2, size: 1.6, tint: [0.19, 0.13, 0.088], shine: 0.09, rough: 0.8 };
export const ROPE: Stuff = { skin: WOVEN, size: 0, tint: [0.46, 0.35, 0.215], shine: 0.05, rough: 1 };
/** Wicker: withies over and under. (Drawn by the shader, that knows it by how much it shines.) `size`: how wide its strands are (m). */
export const wicker = (tint: P3 = [0.42, 0.29, 0.165], size = 0.022): Stuff => ({ skin: WOVEN, size, tint, shine: 0.07, rough: 1 });
/** A picture that is woven, not painted: `n` its number, 0 to 3 the great cloth from below upwards. */
export const tapestry = (n: number): Stuff => ({ skin: PAINTED, size: n, tint: [1, 1, 1], shine: 0.0, rough: 1 });
/** The dyes of the village. */
export const TERRA: P3 = [0.44, 0.165, 0.10], RUST: P3 = [0.29, 0.10, 0.065], SAFFRON: P3 = [0.58, 0.355, 0.115], ROSE: P3 = [0.53, 0.29, 0.23], CREAM: P3 = [0.72, 0.63, 0.49], WOAD: P3 = [0.125, 0.195, 0.285], NIGHT: P3 = [0.055, 0.075, 0.135], TEAL: P3 = [0.135, 0.235, 0.225], MOSS: P3 = [0.255, 0.265, 0.135], PLUM: P3 = [0.195, 0.085, 0.115];
export const DYES: readonly P3[] = [TERRA, SAFFRON, WOAD, ROSE, CREAM, RUST, TEAL, MOSS, NIGHT, PLUM];
export const wool = (tint: P3, size = 0): Stuff => ({ skin: WOVEN, size, tint, shine: 0, rough: 1 }), /** Wound on something: its thread runs round and round. */ wound = (tint: P3): Stuff => ({ skin: WOVEN, size: 0, tint, shine: 0.11, rough: 1 });

const len = (p: P3): number => Math.hypot(p[0], p[1], p[2]), cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (p: P3): P3 => { const l = len(p) || 1; return [p[0] / l, p[1] / l, p[2] / l]; };
/** A box anywhere: its middle, and from there to the middles of three of its sides: along its grain, up, and across. */
export interface Box { o: P3; x: P3; y: P3; z: P3 }
/** One that stands upright: the middle of its foot, half its width and depth, its height, how it is turned. */
export const upright = (x: number, y: number, z: number, hx: number, h: number, hz: number, turn = 0): Box => { const c = Math.cos(turn), s = Math.sin(turn); return { o: [x, y + h / 2, z], x: [hx * c, 0, -hx * s], y: [0, h / 2, 0], z: [hz * s, 0, hz * c] }; };
/** A beam from one place to another, so high and so wide. */
export const beam = (a: P3, b: P3, high: number, wide: number): Box => { const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], w = unit(d), side = unit(cross(w, [0, 1, 0])), up = cross(side, w); return { o: [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2, (a[2] + b[2]) / 2], x: [d[0] / 2, d[1] / 2, d[2] / 2], y: [up[0] * high / 2, up[1] * high / 2, up[2] * high / 2], z: [side[0] * wide / 2, side[1] * wide / 2, side[2] * wide / 2] }; };
/** Three rows on the map for each row of points: enough for the shade between two treads. */
const FINE = 0.11;

type Row = (u: number) => P3;
/** Many things in one surface: every one is a list of rows; from one to the next leads a thread without any width, that nobody sees. */
function strung(things: readonly (readonly Row[])[]): { nv: number; at(u: number, v: number): P3; which(v: number): [thing: number, row: number] } {
  const rows: Row[] = [], of: [number, number][] = []; things.forEach((t, k) => { if (k) { const a = things[k - 1][things[k - 1].length - 1](0), b = t[0](0); rows.push(() => a, () => b); of.push([k - 1, -1], [k, -1]); } t.forEach((r, i) => { rows.push(r); of.push([k, i]); }); });
  const n = rows.length - 1, row = (v: number): [number, number] => { const j = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(j + 1e-7)); return [i, j - i]; };
  return { nv: n, at(u, v) { const [i, f] = row(v), a = rows[i](u); if (f < 1e-6) return a; const b = rows[i + 1](u); return [mix(a[0], b[0], f), mix(a[1], b[1], f), mix(a[2], b[2], f)]; }, which(v) { return of[Math.round(clamp(v, 0, 1) * n)]; } };
}
export interface Kit {
  /** Boxes with worn edges, all of one stuff. `ends`: their ends are seen, too. */
  boxes(name: string, stuff: Stuff, list: readonly Box[], more?: { ends?: boolean; worn?: number; nu?: number }): void;
  /** Round timber, straight or crooked: the points it goes through, how thick it is at both ends. */
  logs(name: string, stuff: Stuff, list: readonly (readonly [points: readonly P3[], r0: number, r1?: number])[], more?: { round?: number; step?: number }): void;
  /** Turned things, all of one outline (radius, height): where each stands, how large it is. */
  pots(name: string, stuff: Stuff, outline: readonly (readonly [number, number])[], list: readonly (readonly [x: number, y: number, z: number, size?: number, turn?: number])[], more?: { round?: number; squash?: number; inner?: boolean }): void;
  /** A cushion, a mattress, a folded blanket: four-cornered and soft, with its seam. */
  pad(name: string, stuff: Stuff, x: number, y: number, z: number, hx: number, h: number, hz: number, turn?: number, fat?: number): void;
  /** Lamps as they have them here: a bowl of burnt clay with a rim; what of it hangs, hangs on three cords. */
  lamps(list: Lamp[], all: readonly (readonly [at: P3, bright: number, hangs?: number])[]): void;
  /** Skeins of wool that hang from a pole: the middle of each at the pole, how long, how wide, which way the pole runs. */
  skeins(name: string, dye: P3, list: readonly (readonly [x: number, top: number, z: number, long: number, wide: number, turn: number])[]): void;
  /** Rock, seen from inside the room: `place(x, y, out)` puts x (to the right), y and how far it stands out where they belong; from x0 to x1, y0 to y1, with openings in it (`x`, `y` their foot). `out`: how far its hardest beds stand out; `shape`: how it bends besides. */
  rock(name: string, place: Place, x0: number, x1: number, y0: number, y1: number, more?: { out?: number; shape?(x: number, y: number): number; doors?: readonly Way[]; step?: number; rows?: number; stuff?: Stuff }): void;
  /** Boards that lie on beams: from corner to corner, `along`: which way they run. Seen from above, from below, and its edges, as far as somebody may see them. */
  deck(name: string, x0: number, x1: number, z0: number, z1: number, y: number, along: "x" | "z", more?: { edges?: string; under?: boolean; stuff?: Stuff; step?: number }): void;
}
export type Place = (x: number, y: number, out: number) => P3;
/** What is small takes the light of the place it is at: a bobbin needs no piece of the light map. */
export const tiny = (surfaces: readonly Surface[], which: RegExp): void => { for (const s of surfaces) if (which.test(s.name)) s.loose = true; };
/** An opening in a wall: the middle of its foot, half its width, its height, how pointed it is, how deep the way through; `wide`, `high`: the plain piece round it. `frame`: timber round it. */
export interface Way { x: number; y: number; half: number; tall: number; tip: number; deep: number; wide: number; high: number; way?: Stuff; /** Its edge is as round as that (m); in so many pieces round it. */ lip?: number; round?: number }

export function kit(surfaces: Surface[], m: Make): Kit {
  const push = (name: string, stuff: Stuff, nu: number, nv: number, at: Surface["at"], lay: Surface["lay"], spans: [number, number]): void => { surfaces.push({ name, stuff, nu, nv, at, lay, spans }); };
  const k: Kit = {
    boxes(name, stuff, list, { ends = false, worn = 0.012, nu = 1 } = {}) {
      const lens = list.map((b) => len(b.x) * 2), things = list.flatMap((b): Row[][] => {
        const hy = len(b.y), hz = len(b.z), e = Math.min(worn, hy * 0.45, hz * 0.45), P = (x: number, y: number, z: number): P3 => { const p = y / hy, q = z / hz; return [b.o[0] + b.x[0] * x + b.y[0] * p + b.z[0] * q, b.o[1] + b.x[1] * x + b.y[1] * p + b.z[1] * q, b.o[2] + b.x[2] * x + b.y[2] * p + b.z[2] * q]; };
        const loop: Row[] = ([[-hy + e, hz], [hy - e, hz], [hy, hz - e], [hy, -hz + e], [hy - e, -hz], [-hy + e, -hz], [-hy, -hz + e], [-hy, hz - e], [-hy + e, hz]] as const).map(([y, z]) => (u) => P(2 * u - 1, y, z)); if (!ends) return [loop];
        return [loop, ...([1, -1] as const).map((w): Row[] => [-1, 1].map((y) => (u) => P(w, y * (hy - e), w * hz * (1 - 2 * u))))];
      }), s = strung(things), each = ends ? 3 : 1, across = [0, 1, 2, 3, 4, 5, 6, 7, 8];
      push(name, stuff, nu, s.nv, s.at, (_, u, v) => { const [t, r] = s.which(v), i = Math.floor(t / each), b = list[i]; if (t % each) return [u * len(b.z) * 2 + i * 1.7, (r > 0 ? 1 : 0) * len(b.y) * 2 + 0.31]; const j = across[Math.max(0, r)], hy = len(b.y) * 2, hz = len(b.z) * 2; return [u * lens[i] + i * 0.777, [0, hy, hy, hy + hz, hy + hz, 2 * hy + hz, 2 * hy + hz, 2 * (hy + hz), 2 * (hy + hz)][j] + i * 0.313]; }, [Math.max(0.4, ...lens), s.nv * FINE]);
    },
    logs(name, stuff, list, { round = 8, step = 0.9 } = {}) {
      let longest = 0; const made = list.map(([pts, r0, r1 = r0], i) => {
        // (Through all its points, a little rounded: a trunk has no corners.)
        const dist = [0]; for (let q = 1; q < pts.length; q++) dist.push(dist[q - 1] + Math.hypot(pts[q][0] - pts[q - 1][0], pts[q][1] - pts[q - 1][1], pts[q][2] - pts[q - 1][2])); const L = dist[dist.length - 1]; longest = Math.max(longest, r0 * TAU);
        const on = (t: number): P3 => { const d = clamp(t, 0, 1) * L; let q = 0; while (q < pts.length - 2 && dist[q + 1] < d) q++; const f = (d - dist[q]) / (dist[q + 1] - dist[q] || 1), a = pts[Math.max(0, q - 1)], b = pts[q], c = pts[q + 1], e = pts[Math.min(pts.length - 1, q + 2)]; if (pts.length < 3) return [mix(b[0], c[0], f), mix(b[1], c[1], f), mix(b[2], c[2], f)]; return [0, 1, 2].map((w) => { const m0 = (c[w] - a[w]) / 2, m1 = (e[w] - b[w]) / 2, f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * b[w] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * c[w] + (f3 - f2) * m1; }) as unknown as P3; };
        const n = Math.max(1, Math.round(L / step)), ring = (t: number, k: number): Row => { const p = on(t), a = on(t - 0.02), b = on(t + 0.02), w = unit([b[0] - a[0], b[1] - a[1], b[2] - a[2]]), e = unit(cross(Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], w)), g = cross(w, e), r = mix(r0, r1, t) * k * (1 + 0.05 * Math.sin(t * L * 2.3 + i)); return (u) => { const c = Math.cos(TAU * u) * r, q = Math.sin(TAU * u) * r; return [p[0] + e[0] * c + g[0] * q, p[1] + e[1] * c + g[1] * q, p[2] + e[2] * c + g[2] * q]; }; };
        // (The thread that leads on to the next one closes its end.)
        const rows: Row[] = [], ts: number[] = []; for (let q = 0; q <= n; q++) { rows.push(ring(q / n, 1)); ts.push(q / n); } return { rows, ts, L, r0, r1, i };
      }), s = strung(made.map((q) => q.rows));
      push(name, stuff, round, s.nv, s.at, (_, u, v) => { const [t, r] = s.which(v), q = made[t]; return [q.ts[Math.max(0, r)] * q.L + t * 0.777, u * TAU * q.r0 + t * 0.291]; }, [Math.max(round * 0.09, longest), s.nv * FINE]);
    },
    pots(name, stuff, outline, list, { round = 12, squash = 1, inner = false } = {}) {
      const wide = Math.max(...outline.map((q) => q[0])), way = inner ? -1 : 1, D = [0]; for (let i = 1; i < outline.length; i++) D.push(D[i - 1] + Math.hypot(outline[i][0] - outline[i - 1][0], outline[i][1] - outline[i - 1][1]));
      const s = strung(list.map(([x, y, z, size = 1, turn = 0]) => outline.map(([r, h]): Row => (u) => { const a = way * TAU * u, px = Math.sin(a) * r * size, pz = Math.cos(a) * r * size * squash, c = Math.cos(turn), q = Math.sin(turn); return [x + c * px + q * pz, y + h * size, z - q * px + c * pz]; }))), big = Math.max(...list.map((q) => q[3] ?? 1));
      push(name, stuff, round, s.nv, s.at, (_, u, v) => { const [t, r] = s.which(v); return [u * TAU * wide * (list[t][3] ?? 1) + t * 0.77, D[Math.max(0, r)] * (list[t][3] ?? 1) + t * 0.37]; }, [TAU * wide * big, s.nv * Math.max(0.09, Math.min(0.2, D[D.length - 1] / outline.length))]);
    },
    pad(name, stuff, x, y, z, hx, h, hz, turn = 0, fat = 0.55) {
      const c = Math.cos(turn), s = Math.sin(turn), pow = (q: number, e: number): number => Math.sign(q) * Math.abs(q) ** e, rows = [[0.50, 0.0], [0.90, 0.10], [1.0, 0.36], [1.035, 0.40], [1.035, 0.45], [1.0, 0.49], [0.86, 0.49 + 0.33 * (1.3 - fat)], [0.45, 0.94], [0, 1]] as const;
      m.add(name, stuff, 20, rows.length - 1, (u, v) => { const j = clamp(v, 0, 1) * (rows.length - 1), i = Math.min(rows.length - 2, Math.floor(j)), q = j - i, k_ = mix(rows[i][0], rows[i + 1][0], q), a = TAU * u, px = pow(Math.sin(a), 0.42) * hx * k_, pz = pow(Math.cos(a), 0.42) * hz * k_; return [x + c * px + s * pz, y + Math.max(0.002, h * mix(rows[i][1], rows[i + 1][1], q)), z - s * px + c * pz]; }, (p) => [c * (p[0] - x) - s * (p[2] - z), s * (p[0] - x) + c * (p[2] - z) + p[1] * 0.7]);
    },
    lamps(list, all) {
      all.forEach(([at, bright], i) => { const w = bright * (0.92 + 0.16 * ((i * 0.618) % 1)); list.push({ at, size: 0.05, light: [w, 0.63 * w, 0.32 * w] }); });
      k.pots("lamp bowls", { ...of(WORN, [0.30, 0.165, 0.105], 0.4, 0.12) }, [[0.030, -0.165], [0.100, -0.115], [0.122, -0.045], [0.108, -0.038], [0.0, -0.085]], all.map(([p], i) => [p[0], p[1], p[2], 1, i]), { round: 11 });
      const cords = all.filter((q) => q[2]); if (cords.length) k.logs("lamp cords", ROPE, cords.flatMap(([p, , up]) => [0, 1, 2].map((j) => { const a = j * TAU / 3; return [[[p[0] + Math.sin(a) * 0.112, p[1] - 0.045, p[2] + Math.cos(a) * 0.112], [p[0], p[1] + 0.38, p[2]]], 0.005] as const; }).concat([[[[p[0], p[1] + 0.38, p[2]], [p[0], p[1] + up!, p[2]]], 0.005] as const])), { round: 4, step: 5 });
    },
    skeins(name, dye, list) {
      // (A loop of many threads, thrown over the pole: flat, two strands with a fold between them, wider below, and no two of them hang alike.)
      const F = [[0.00, 0.50, 1.05], [0.10, 0.64, 0.84], [0.45, 0.86, 0.88], [0.80, 1.00, 1.02], [0.95, 0.84, 0.86], [1.00, 0.44, 0.40]] as const, last = F.length - 1;
      const s = strung(list.map(([x, top, z, long, wide, turn], i) => F.slice().reverse().map(([d, w, t]): Row => { const c = Math.cos(turn), q = Math.sin(turn), dice = Math.sin(i * 12.9) * 0.5 + 0.5, twist = 0.55 * (dice - 0.5) * d, sway = 0.03 * Math.sin(i * 2.7 + d * 2) * d, hem = 0.05 * Math.sin(i * 5.1); return (u) => { const a = TAU * u, sx = Math.sin(a), cz = Math.cos(a), waist = 1 - 0.42 * Math.exp(-((sx / 0.34) ** 2)) * (0.35 + 0.65 * d), px0 = sx * wide * 0.74 * w * (0.86 + 0.28 * dice), pz0 = cz * 0.036 * t * waist, px = px0 * Math.cos(twist) + pz0 * Math.sin(twist) + sway, pz = -px0 * Math.sin(twist) + pz0 * Math.cos(twist); return [x + c * px + q * pz, top + 0.022 - long * d * (1 + hem * sx * d), z - q * px + c * pz]; }; })));
      push(name, { skin: WOVEN, size: 0, tint: dye, shine: 0.09, rough: 1 }, 8, s.nv, s.at, (_, u, v) => { const [t, r] = s.which(v); return [u * 0.5 + t * 0.37, (1 - F[last - Math.max(0, r)][0]) * list[t][3]]; }, [0.75, s.nv * 0.13]);
    },
    rock(name, place, x0, x1, y0, y1, { out = 0.30, shape, doors = [], step = 0.62, rows = 0.62, stuff = ROCK } = {}) {
      // Round every opening it is plain, so that the pieces fit together; from there on it becomes itself again.
      const calm = (x: number, y: number): number => { let k = 1; for (const d of doors) { const dx = Math.max(0, Math.abs(x - d.x) - d.wide), dy = Math.max(0, d.y - 0.02 - y, y - d.y - d.high), q = clamp(Math.hypot(dx, dy) / 0.8, 0, 1); k = Math.min(k, q * q * (3 - 2 * q)); } return k; };
      const flat = (d: Way): number => shape ? shape(d.x, d.y + d.high / 2) : 0, W = (x: number, y: number): P3 => { const k = calm(x, y), p = place(x, y, 0), up = k * heave(p[0], p[2]), rough = noise(x * 0.55 + 3, y * 0.42, 401) * 0.55 + 0.35 * noise(x * 1.5, y * 1.2 + 9, 402); let bend = shape ? shape(x, y) : 0; if (k < 1) { let best = 9, near = 0; for (const d of doors) { const e = Math.hypot(Math.max(0, Math.abs(x - d.x) - d.wide), Math.max(0, d.y - y, y - d.y - d.high)); if (e < best) { best = e; near = flat(d); } } bend = mix(near, bend, k); } return place(x, y - up, k * (out * standsOut(y) + out * 0.75 * rough) + bend); };
      const lay: Surface["lay"] = (p) => { return [p[0] * 0.97 + p[2] * 1.03, p[1]]; };
      // (All pieces of a wall have their points at the same heights: no crack between them.)
      const all = rowsOf(y0, y1, rows).filter((y) => !doors.some((d) => Math.abs(y - d.y) < 0.10 && y !== d.y || Math.abs(y - d.y - d.high) < 0.10) || y === y0 || y === y1); for (const d of doors) for (const y of [d.y, d.y + d.high]) if (!all.some((q) => Math.abs(q - y) < 1e-6)) all.push(y); all.sort((a, b) => a - b);
      const piece = (what: string, a: number, b: number, c: number, d: number): void => { if (b - a < 0.02 || d - c < 0.02) return; const R = all.filter((y) => y > c - 1e-6 && y < d + 1e-6), n = R.length - 1; if (n < 1) return; surfaces.push({ name: name + what, stuff, nu: Math.max(1, Math.ceil((b - a) / step)), nv: n, at: (u, v) => { const j = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(j + 1e-9)); return W(mix(a, b, u), mix(R[i], R[i + 1], j - i)); }, lay }); };
      // In columns: the walls between the openings, and what lies above and below each.
      const list = [...doors].sort((a, b) => a.x - b.x || a.y - b.y), cols: Way[][] = []; for (const d of list) { const c = cols[cols.length - 1]; if (c && Math.abs(c[0].x - d.x) < 0.01) c.push(d); else cols.push([d]); }
      let at = x0; cols.forEach((c, i) => {
        const w = c[0].wide, a = c[0].x - w, b = c[0].x + w; piece(` ${i}`, at, a, y0, y1); let y = y0; c.forEach((d, j) => {
          /* (What would lie under a floor nobody builds.) */ if (y !== y0 || d.y - y > 0.25) piece(` ${i} ${j}`, a, b, y, d.y); const lip = d.lip ?? 0, shape_ = arch(d.half, d.tall, d.tip), outer = lip ? arch(d.half + lip, d.tall + lip, d.tip) : shape_, nu = d.round ?? 24, P = (x: number, v: number, q = 0): P3 => { return place(d.x + x, d.y + v, flat(d) - q); };
          surfaces.push({ name: `${name} round ${i} ${j}`, stuff, nu, nv: lip ? 3 : 4, at: holed((x, v) => P(x, v), -w, w, d.high, outer, nu), lay }); /* (The wall has its points elsewhere on that edge than what begins there: so the lip, or the way, goes on a hair's breadth under it, or one would see through between them.) */ const under = 0.005, tucked = arch(d.half + lip + 2 * under, d.tall + lip + 2 * under, d.tip), inside = lip ? shape_ : arch(d.half + under, d.tall + under, d.tip); if (lip) surfaces.push({ name: `${name} lip ${i} ${j}`, stuff, nu, nv: 3, at: (u, v) => { const w = Math.min(1, v * 1.5), k = Math.max(0, v * 3 - 2), t = w * Math.PI / 2, a = shape_(u), b = outer(u), c = tucked(u), q = 1 - Math.cos(t); return P(mix(mix(a[0], b[0], q), c[0], k), mix(mix(a[1], b[1], q), c[1], k), lip * (1 - Math.sin(t)) - 0.03 * Math.sin(2 * t) + k * under); }, lay: (p, u, v) => [u * (2 * d.tall + d.half), v * lip * 2.4 + p[1] * 0] }); if (d.deep > 0) surfaces.push({ name: `${name} way ${i} ${j}`, stuff: d.way ?? stuff, nu, nv: lip ? 1 : 3, at: through((x, v, q) => P(x, v, q + lip), inside, d.deep), lay: (_, u, v) => [v * d.deep + 0.4, u * (2 * d.tall + d.half)] }); y = d.y + d.high;
        }); piece(` ${i} over`, a, b, y, y1); at = b;
      }); piece(" last", at, x1, y0, y1);
    },
    deck(name, x0, x1, z0, z1, y, along, { edges = "", under = true, stuff = BOARDS, step = 0.95 } = {}) {
      const lay: Surface["lay"] = along === "x" ? (p) => [p[0] + z0, -p[2]] : (p) => [p[2] + x0, p[0]]; m.add(name, stuff, Math.max(1, Math.ceil((x1 - x0) / step)), Math.max(1, Math.ceil((z1 - z0) / step)), (u, v) => [mix(x0, x1, u), y, mix(z1, z0, v)], lay);
      if (under) m.add(name + " under", DARK_BOARDS, Math.max(1, Math.ceil((x1 - x0) / step)), Math.max(1, Math.ceil((z1 - z0) / step)), (u, v) => [mix(x0, x1, u), y - 0.05, mix(z0, z1, v)], lay);
      const E: Record<string, [P3, P3]> = { n: [[x1, 0, z0], [x0, 0, z0]], s: [[x0, 0, z1], [x1, 0, z1]], w: [[x0, 0, z0], [x0, 0, z1]], e: [[x1, 0, z1], [x1, 0, z0]] };
      for (const e of edges) { const [a, b] = E[e], long = Math.hypot(b[0] - a[0], b[2] - a[2]); m.add(`${name} edge ${e}`, DARK, Math.max(1, Math.ceil(long / 1.2)), 2, (u, v) => { const q = 0.014 * Math.sin(Math.PI * v); return [mix(a[0], b[0], u) + (e === "e" ? q : e === "w" ? -q : 0), y - 0.055 + 0.058 * v, mix(a[2], b[2], u) + (e === "s" ? q : e === "n" ? -q : 0)]; }, (_, u, v) => [u * long, v * 0.06]); }
    },
  };
  return k;
}

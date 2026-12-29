// The gate on the table once more, for whoever stands before it: seen from here on it is no longer a part of the haven but a small thing of its own, with every stone of its
// arch, boards with nails in them, and a cloth that hangs in folds. It is the same for all havens and built once; two of it there are, one that is lived behind, and
// one that nobody has looked after for a long time. In its own space: u to the right as one stands before it, y up from the table, n towards whoever stands there.
import { BufferAttribute, BufferGeometry, Mesh, type IUniform, type ShaderMaterial } from "three";
import { rand2 } from "../../world/noise";
import { GATE } from "../../inside/table";
import { arch, holed } from "../../inside/form";
import { BOARD, clamp, CLOTH, DRESSED, IRON, Kit, LAMP, mix, ROOM, SAND, smooth, TAU, WASH, WOOD } from "./kit";
import type { P3 } from "./pieces";
import { doorwayMaterial } from "./doorway.glsl";

const { wide: W, deep: D } = GATE;
/** Half the way in, how high its sides stand before they bend, how deep the arch is, and how high the house. */
export const HALF = 0.86, BOW = 1.72, THICK = 0.30, TALL = 3.05, SILL = 0.105;
/** Behind the arch: half as wide, as high, and as far back the first step down. The cloth hangs there from a rod. */
export const ROOMY = { half: 0.95, high: 2.66, end: D - 1.25 } as const, ROD = { y: 2.60, n: D - 0.42 } as const;
/** The lamps: how far to the side, how high, how far before the wall. */
export const LAMPS = { u: 1.40, y: 2.36, n: D + 0.34 } as const;
/** Nearer than this one sees it (m), and over what way it takes the place of the plain one. */
export const NEAR = { from: 34, over: 5 } as const;

/** So high the cord is that holds the cloth. */
const TIED = 1.18;
/** The left edge of the cloth and its right one, at a height: drawn aside and held by a cord. Of one that nobody has tied up for years only rags are left. */
export function clothAt(y: number, old = false): [number, number] {
  if (old) return [0.30, 0.90];
  if (y > TIED) { const s = 1 - (y - TIED) / (ROD.y - TIED); return [mix(0.02, 0.70, s ** 2.1), mix(0.93, 0.90, s)]; }
  const s = (TIED - y) / (TIED - 0.14); return [0.70 - 0.20 * smooth(0, 1, s) ** 0.8, 0.90 + 0.02 * s];
}

/** Everything there is of it. */
export function* doorway(k: Kit, old: boolean): Generator<void> {
  let n = 0; const dice = (): number => rand2(n++, old ? 1 : 0, 779), between = (a: number, b: number): number => a + (b - a) * dice(), uneven = (a: number, b: number): number => Math.sin(a * 5.1 + 1.3 * Math.sin(b * 3.7)) * Math.sin(b * 4.3 + 0.9 * Math.sin(a * 2.9));
  const put = (p: { x: number; y: number; z: number }, [u, y, m]: P3): void => { p.x = u; p.y = y; p.z = m; };

  // --- The house: walls under many coats of lime, their corners rubbed round. `a`, `b`: along the wall and up (m); `c`: how far it is to the next edge.
  const Q = 0.055, H = TALL - 0.02; k.use(WASH, 0, 0.5);
  { const open = arch(HALF + 0.13, BOW + HALF + 0.13, 1), front = holed((x, y) => [x, y, D], -W + Q, W - Q, H, open, 40); k.sheet(40, 3, (u, v, p) => { put(p, front(u, v)); p.a = p.x; p.b = p.y; p.c = Math.max(0, W - Math.abs(p.x)); p.open = 0.96 - 0.30 * smooth(TALL - 0.5, TALL, p.y); }); }
  for (const e of [-1, 1]) {
    k.sheet(4, 6, (u, v, p) => { const a = (e < 0 ? 1 - u : u) * Math.PI / 2, y = v * H; put(p, [e * (W - Q + Q * Math.sin(a)), y, D - Q + Q * Math.cos(a)]); p.a = e * (W - Q + Q * a); p.b = y; p.c = 0.01; p.open = 0.96 - 0.30 * smooth(TALL - 0.5, TALL, y); });
    k.sheet(2, 6, (u, v, p) => { const m = mix(D - Q, -D, e < 0 ? 1 - u : u), y = v * H; put(p, [e * W, y, m]); p.a = e * (W + D - m); p.b = y; p.c = D - m; p.open = 0.96 - 0.30 * smooth(TALL - 0.5, TALL, y); });
  }
  k.sheet(2, 4, (u, v, p) => { put(p, [mix(W, -W, u), v * H, -D]); p.a = p.x + 9; p.b = p.y; p.c = 1; p.open = 0.96 - 0.30 * smooth(TALL - 0.5, TALL, p.y); }); yield;
  // A moulding of stone under its roof, and over that a low wall and the dome.
  const round4 = (nu: number, outline: readonly (readonly [number, number])[], open: number): void => {
    for (let s = 0; s < 4; s++) k.sheet(nu, outline.length - 1, (u, v, p) => {
      const [o, y] = outline[Math.round(v * (outline.length - 1))], q = u * 2 - 1, wear = o > 0.09 ? 0.006 * uneven(q * 7 + s * 3, y * 9) : 0, a = W + o - wear, b = D + o - wear, at: [number, number] = s === 0 ? [q * a, b] : s === 1 ? [a, -q * b] : s === 2 ? [-q * a, -b] : [-a, q * b];
      put(p, [at[0], y + wear, at[1]]); p.a = q * (s % 2 ? D : W) + s * 5.3; p.b = y + o * 0.7; p.c = o > 0.10 ? 0.0 : 0.06; p.open = open * (o > 0.12 || y > 3.2 ? 1 : 0.62);
    });
  };
  k.use(DRESSED, 0, 0.42); round4(14, [[-0.02, 2.985], [0.022, 2.995], [0.030, 3.028], [0.062, 3.045], [0.085, 3.082], [0.138, 3.100], [0.150, 3.114], [0.151, 3.222], [0.142, 3.240], [-0.10, 3.256]], 1);
  k.use(WASH, 0, 0.5); round4(4, [[-0.045, 3.24], [-0.045, 3.385], [-0.056, 3.418], [-0.086, 3.434], [-0.40, 3.436]], 1); yield;
  k.sheet(36, 10, (u, v, p) => { const a = -u * TAU, t = v * Math.PI / 2, base = v < 1e-6 ? 0.02 : 0, r = Math.max(0.001, 1.42 * Math.cos(t) ** 0.92) + base, y = 3.42 + 1.20 * Math.sin(t) ** 1.02; put(p, [Math.cos(a) * r, y, Math.sin(a) * r]); p.a = u * TAU * 1.2; p.b = 3.4 + v * 1.9; p.c = 1; p.open = 0.80 + 0.2 * v; }, true);
  k.use(IRON, 1); k.turned(0, 4.60, 0, [[0.055, 0], [0.050, 0.02], [0.020, 0.05], [0.016, 0.16], [0.030, 0.19], [0.082, 0.25], [0.094, 0.30], [0.080, 0.355], [0.026, 0.41], [0.014, 0.44], [0.030, 0.48], [0.012, 0.53], [0.002, 0.68]], 14); yield;

  // --- The arch: each of its stones cut for its place, laid without much mortar. ------------------------------------------------------------------------------------------------
  /** Along the edge of the way in, from its left foot over the top to its right one: where, and which way is out. */
  const edge = (s: number): [number, number, number, number] => { const side = BOW - SILL, bend = Math.PI * HALF; if (s < side) return [-HALF, SILL + s, -1, 0]; if (s > side + bend) return [HALF, SILL + side - (s - side - bend), 1, 0]; const a = Math.PI - (s - side) / HALF; return [Math.cos(a) * HALF, BOW + Math.sin(a) * HALF, Math.cos(a), Math.sin(a)]; };
  const block = (s0: number, s1: number, wide: number, out: number, mids: number): void => {
    const long = s1 - s0, cols: [number, number][] = [[0, 0.013], [0.0035, 0.003], [0.011, 0]]; for (let i = 1; i <= mids; i++) cols.push([long * i / (mids + 1), 0]); cols.push([long - 0.011, 0], [long - 0.0035, 0.003], [long, 0.013]);
    // From deep inside of the way in round the edge to where the stone goes into the lime: how far from the way in, and how far before the wall.
    const rows: [number, number][] = [[0, -THICK], [0, -0.040], [0, -0.012 + out], [0.003, -0.004 + out], [0.009, out], [0.022, out], [wide * 0.55, out + 0.002], [wide - 0.022, out], [wide - 0.008, out - 0.001], [wide - 0.002, out - 0.008], [wide, -0.03]], chip = [dice(), dice(), dice(), dice()].map((d, i) => (i < 2 ? 1 : 0.25) * (d < 0.30 ? 0.006 + 0.020 * d / 0.30 : 0)), my = dice();
    k.use(DRESSED, 0, my); k.sheet(cols.length - 1, rows.length - 1, (u, v, p) => {
      const [c, sink] = cols[Math.round(u * (cols.length - 1))], [r, m] = rows[Math.round(v * (rows.length - 1))], [x, y, ox, oy] = edge(clamp(s0 + c, 0, 2 * (BOW - SILL) + Math.PI * HALF));
      // Here and there a corner is gone.
      const near = (a: number, b: number): number => Math.max(0, 1 - Math.hypot(a, b) / 0.06), gone = m > -0.05 ? chip[0] * near(c, r) + chip[1] * near(long - c, r) + chip[2] * near(c, wide - r) + chip[3] * near(long - c, wide - r) : 0, q = r + (r < 0.02 ? sink * 0.7 + gone * 0.7 : 0);
      put(p, [x + ox * q, y + oy * q, D + m - (m > -0.03 ? sink + gone : 0)]);
      p.a = c + my * 3; p.b = (m < out - 0.02 && r < 0.01 ? m - out : r) + my * 5; p.c = Math.min(c, long - c, wide - r, 0.06) - gone; p.open = r < 0.01 ? mix(0.62, 0.86, clamp(1 + m / THICK, 0, 1)) : 0.95 - 0.5 * smooth(0.012, 0.0, wide - r);
    });
  };
  for (const e of [0, 1]) { const high = e ? [0.29, 0.34, 0.27, 0.38] : [0.37, 0.28, 0.35, 0.30], side = BOW - SILL; let y = 0; for (let i = 0; i < 5; i++) { const h = i < 4 ? high[i] : side - y, a = e ? 2 * side + Math.PI * HALF - y - h : y; block(a, a + h, (i + e) % 2 ? between(0.23, 0.26) : between(0.38, 0.43), between(0.014, 0.026), 1); y += h; } yield; }
  { const many = 13, each = Math.PI * HALF / many; for (let i = 0; i < many; i++) { const key = i === 6, s = BOW - SILL + i * each; block(s, s + each, key ? 0.375 : between(0.285, 0.315), key ? 0.040 : between(0.014, 0.026), 2); if (i % 4 === 3) yield; } }

  // --- The step before it, one long stone, hollow where everybody treads. ----------------------------------------------------------------------------------------------------------
  { const X = HALF + 0.34, F = D + 0.50, top = 0.122, hollow = (u: number, m: number): number => 0.030 * Math.exp(-((u / 0.40) ** 2)) * mix(0.55, 1, smooth(D - 0.35, D + 0.2, m)) + 0.004 * uneven(u * 1.7, m * 3), lip = (d: number): number => 0.022 * (1 - Math.min(1, d / 0.035)) ** 2, yAt = (u: number, m: number): number => top - hollow(u, m) - lip(Math.min(X - Math.abs(u), F - m));
    const us = [-X, -X + 0.008, -X + 0.035, -0.95, -0.75, -0.55, -0.38, -0.22, -0.08, 0.08, 0.22, 0.38, 0.55, 0.75, 0.95, X - 0.035, X - 0.008, X], ms = [F, F - 0.008, F - 0.035, F - 0.13, D + 0.18, D, D - 0.15, D - 0.32];
    k.use(DRESSED, 1, 0.61); k.sheet(us.length - 1, ms.length - 1, (u, v, p) => { const x = us[Math.round(u * (us.length - 1))], m = ms[Math.round(v * (ms.length - 1))]; put(p, [x, yAt(x, m), m]); p.a = x; p.b = m; p.c = Math.min(X - Math.abs(x), F - m, 0.06); p.open = m < D ? 0.7 : 0.95; });
    k.sheet(us.length - 1, 2, (u, v, p) => { const x = us[Math.round(u * (us.length - 1))]; put(p, [x, mix(-0.03, yAt(x, F), v), F]); p.a = x; p.b = p.y + 4; p.c = v > 0.9 ? 0 : 0.05; p.open = 0.5 + 0.35 * v; });
    for (const e of [-1, 1]) k.sheet(3, 1, (u, v, p) => { const m = mix(F, D - 0.02, e > 0 ? u : 1 - u); put(p, [e * X, mix(-0.03, yAt(X, m), v), m]); p.a = m; p.b = p.y + 4; p.c = v > 0.9 ? 0 : 0.05; p.open = 0.5 + 0.35 * v; });
    k.use(DRESSED, 1, 0.83); k.sheet(4, 4, (u, v, p) => { const x = mix(-ROOMY.half, ROOMY.half, u), m = mix(D - 0.31, ROOMY.end, v); put(p, [x, 0.100 - 0.018 * Math.exp(-((x / 0.40) ** 2)), m]); p.a = x + 2.2; p.b = m; p.c = 0.06; p.open = 0.55; }); yield; }

  // --- Behind the arch: a little room under beams, from which the stair goes down. ----------------------------------------------------------------------------------------------------------
  { const { half: R, high: T, end: E } = ROOMY, F = D - THICK + 0.02; k.use(WASH, 1, 0.3);
    for (const e of [-1, 1]) k.sheet(3, 4, (u, v, p) => { const m = mix(F, E, e < 0 ? u : 1 - u); put(p, [e * R, mix(0.05, T, v), m]); p.a = m + e * 4; p.b = p.y; p.c = 1; p.open = 0.60; });
    k.sheet(1, 2, (u, v, p) => { put(p, [mix(-R, R, u), T, mix(E, F, v)]); p.a = p.x; p.b = p.z + 7; p.c = 1; p.open = 0.35; });
    for (const m of [D - 0.62, D - 1.02]) { k.use(BOARD, 0, dice()); k.sheet(1, 5, (u, v, p) => { const q = [[-0.075, T], [-0.072, T - 0.115], [-0.055, T - 0.13], [0.055, T - 0.13], [0.072, T - 0.115], [0.075, T]][Math.round(v * 5)]; put(p, [mix(-R, R, u), q[1], m - q[0]]); p.a = p.x; p.b = q[0] + q[1]; p.c = 0.05; p.open = 0.45; }); }
    k.use(ROOM, old ? 1 : 0, 0.3); { const f = k.points; for (const [u, y] of [[-R, 0.03], [R, 0.03], [R, T], [-R, T]]) k.point(u, y, E, 0, 0, 1, u, y, 0, 0, 1); k.quad(f, f + 1, f + 2, f + 3); } }

  // --- Its two leaves, thrown back against the walls of that room: old boards, nailed from this side onto others behind them. ---------------------------------------------------------------
  const topOf = (s: number): number => BOW + 0.02 + Math.sqrt(Math.max(0, 0.89 ** 2 - (0.89 - s) ** 2)) - 0.02, BOARDS = 4, LEAF = 0.80, HINGE = D - 0.36;
  for (const e of old ? [-1] : [-1, 1]) {
    // (`ajar`: it does not quite lie against the wall. The one that is left at the place nobody lives in has come off its upper hinge.)
    const ajar = old ? 0.30 : e < 0 ? 0.075 : 0.05, sag = old ? 0.085 : 0, c = Math.cos(ajar), q = Math.sin(ajar);
    /** From its hinge inwards, up, and out of the wall. */
    const leaf = (s: number, y: number, o: number): P3 => { const s1 = s * Math.cos(sag) + (y - 0.12) * Math.sin(sag), y1 = 0.12 + (y - 0.12) * Math.cos(sag) - s * Math.sin(sag) + (old ? 0.03 : 0), w = ROOMY.half - 0.045 - (s1 * q + o * c); return [e * w, y1, HINGE - s1 * c + o * q]; };
    for (let i = 0; i < BOARDS; i++) {
      if (old && i === 2) continue;
      const w = LEAF / BOARDS, s0 = i * w + 0.0015, s1 = (i + 1) * w - 0.0015, low = 0.125 + 0.014 * dice() + (old && i === 3 ? 0.16 : 0), lies = 0.004 * (dice() - 0.5), bend = 0.006 * (dice() - 0.5), my = dice();
      const cols: [number, number][] = [[s0, -0.034], [s0 + 0.0008, -0.006], [s0 + 0.006, 0], [s0 + 0.03, 0.001], [(s0 + s1) / 2, 0.002], [s1 - 0.03, 0.001], [s1 - 0.006, 0], [s1 - 0.0008, -0.006], [s1, -0.034]], N = 9;
      k.use(BOARD, 0, my); k.sheet(cols.length - 1, N, (u, v, p) => { const [s, o] = cols[Math.round((e < 0 ? u : 1 - u) * (cols.length - 1))], t = clamp((v * N - 0.35) / (N - 0.7), 0, 1), y = mix(low, topOf(s), v < 1e-6 ? 0 : v > 1 - 1e-6 ? 1 : t), lip = v < 1e-6 || v > 1 - 1e-6 ? -0.012 : 0; put(p, leaf(s, y, o + lies + bend * Math.sin(y * 1.7) + lip)); p.a = y; p.b = s - i * w - w / 2; p.c = Math.min(s - s0, s1 - s, 0.05); p.d = 1; p.open = 0.66 - (o < -0.02 ? 0.4 : 0); });
    }
    yield;
    // Bands of iron from the hinges, and a ring to pull it shut.
    for (const y of [0.52, 1.50]) { k.use(IRON, 0, dice()); const cols: [number, number][] = [[-0.02, 0.028], [0.0, 0.030], [0.10, 0.027], [0.22, 0.024], [0.34, 0.021], [0.46, 0.018], [0.52, 0.017], [0.56, 0.030], [0.595, 0.024], [0.64, 0.002]], rows: [number, number][] = [[-1, 0.0005], [-0.94, 0.006], [-0.75, 0.0075], [0.75, 0.0075], [0.94, 0.006], [1, 0.0005]]; k.sheet(cols.length - 1, rows.length - 1, (u, v, p) => { const [s, h] = cols[Math.round((e < 0 ? u : 1 - u) * (cols.length - 1))], [a, o] = rows[Math.round(v * (rows.length - 1))]; put(p, leaf(s, y + a * h, o + 0.003)); p.a = s; p.b = a * h; p.c = (1 - Math.abs(a)) * h; p.d = 1; p.open = 0.66; }); }
    k.use(IRON, 0, 0.7); { const S = 0.70, Y = 1.06, R = 0.062; k.sheet(14, 2, (u, v, p) => { const a = -e * u * TAU, r = [0.052, 0.040, 0.001][Math.round(v * 2)], o = [0.001, 0.009, 0.013][Math.round(v * 2)]; put(p, leaf(S + Math.cos(a) * r * -1, Y + Math.sin(a) * r, o)); p.a = u * 0.3; p.b = r; p.c = 0.05; p.open = 0.66; }, true); k.pole(Array.from({ length: 19 }, (_, i) => { const a = i / 18 * TAU; return leaf(S + Math.sin(a) * R, Y - R + 0.004 + Math.cos(a) * R, 0.020 + 0.012 * (1 - Math.cos(a)) / 2); }), 0.0072, 7); }
    for (const y of [0.52, 1.50]) k.pole([[e * (ROOMY.half - 0.02), y - 0.06, HINGE + 0.012], [e * (ROOMY.half - 0.02), y + 0.06, HINGE + 0.012]], 0.017, 8);
    yield;
  }

  // --- The cloth, on rings of wood from a rod; drawn aside, and held by a cord. --------------------------------------------------------------------------------------------------------------
  { k.use(WOOD, 0, 0.35); const R = ROOMY.half - 0.01, slant = (u: number): number => old ? 0.055 * u : 0; k.pole([[-R, ROD.y + slant(-R), ROD.n], [0, ROD.y + slant(0) - 0.006, ROD.n], [R, ROD.y + slant(R), ROD.n]], [0.019, 0.017, 0.018], 9);
    const PLEATS = old ? 3.2 : 8.5, wave = (f: number): number => Math.sin(f) + 0.22 * Math.sin(2 * f + 0.6), long = old ? 1.0 : PLEATS * 0.21;
    const hang = (from: number, to: number, a0: number, foot: (u: number) => number, nu: number, nv: number): void => { k.use(CLOTH, old ? 1 : 0, 0.5); k.sheet(nu, nv, (u, v, p) => {
      const low = foot(u), y = mix(low, ROD.y - 0.035 + slant(0.5), v), [l, r] = clothAt(y, old), f = (u * PLEATS + 0.25 + 0.10 * Math.sin(y * 2.3 + u * 5)) * TAU, tied = old ? 0 : Math.exp(-(((y - TIED) / 0.13) ** 2)), above = clamp((y - TIED) / (ROD.y - TIED), 0, 1);
      const deep = old ? mix(0.050, 0.020, v) : y > TIED ? mix(0.050, 0.026, above ** 0.7) * (1 - 0.62 * tied) : mix(0.060, 0.018, smooth(TIED - 0.55, TIED, y)), g = clamp(mix(from, to, u) + 0.030 * Math.sin(2 * f) / PLEATS, 0, 1), x = mix(l, r, old ? g : g ** mix(1, 0.86, tied));
      // (Where it is gathered it stands out round, and the folds of what hangs free are drawn towards the cord.)
      put(p, [x, y - (old ? 0 : 0.10 * (1 - g) ** 1.5 * above * (1 - above) * 4 * 0.6), ROD.n + 0.012 + deep * wave(f + (old ? 0 : 1.2 * (1 - above) * (1 - u))) + 0.055 * tied * Math.sin(Math.PI * g)]);
      p.a = a0 + u * long; p.b = y - 0.14; p.c = old ? (1 - v) ** 1.3 : y > TIED ? 0.30 * Math.sin(Math.PI * above) * (1 - g) : 0.75 * smooth(0, 1, 1 - y / TIED); p.d = wave(f + (old ? 0 : 1.2 * (1 - above) * (1 - u))) * 0.4; p.open = 0.72; }); };
    if (old) { hang(0.0, 0.58, 0, (u) => 0.62 + 0.25 * Math.sin(u * 7) + 0.16 * Math.sin(u * 23), 30, 18); hang(0.70, 1.0, 1.4, (u) => 1.45 + 0.22 * Math.sin(u * 9 + 1), 14, 10); } else hang(0, 1, 0, (u) => 0.135 + 0.10 * (1 - u) ** 2, 64, 18);
    yield; k.use(WOOD, 0, 0.6); const rings = old ? [-0.80, -0.52, 0.34, 0.47, 0.62, 0.80] : Array.from({ length: 9 }, (_, i) => mix(0.05, 0.90, (i + 0.5) / 9) + 0.012 * Math.sin(i * 5)); for (const x of rings) k.pole(Array.from({ length: 10 }, (_, i) => { const a = i / 9 * TAU + 0.3; return [x + 0.006 * Math.sin(a), ROD.y + slant(x) - 0.012 + Math.cos(a) * 0.030, ROD.n + Math.sin(a) * 0.030]; }), 0.0042, 4);
    // The cord: twice round it, and to a hook in the stone.
    if (!old) { k.use(CLOTH, 2, 0.4); for (const dy of [-0.012, 0.014]) k.pole(Array.from({ length: 15 }, (_, i) => { const t = i / 14, a = Math.PI * (1.08 - 1.2 * t); return [0.80 + Math.cos(a) * 0.125, TIED + dy + 0.035 * t + 0.010 * Math.sin(t * 9), ROD.n + 0.020 + Math.sin(a) * 0.105]; }), 0.0085, 6); k.pole([[0.875, TIED + 0.02, ROD.n + 0.09], [0.90, TIED - 0.07, ROD.n + 0.105], [0.885, TIED - 0.19, ROD.n + 0.10]], [0.0085, 0.0085, 0.007], 6); k.turned(0.885, TIED - 0.29, ROD.n + 0.10, [[0.010, 0], [0.022, 0.012], [0.020, 0.055], [0.012, 0.085], [0.014, 0.100], [0.004, 0.115]], 10); }
    yield; }

  // --- A lamp on either side, on an arm of iron. -------------------------------------------------------------------------------------------------------------------------------------
  for (const e of [-1, 1]) {
    const x = e * LAMPS.u, y = LAMPS.y + 0.44, m = LAMPS.n; k.use(IRON, 0, 0.3); k.box(x, y - 0.02, D + 0.006, 0.026, 0.115, 0.010);
    k.pole(Array.from({ length: 13 }, (_, i) => { const t = i / 12; return [x, y - 0.10 + 0.155 * Math.sin(t * Math.PI * 0.62), D + 0.012 + t * (m - D - 0.012)]; }), Array.from({ length: 13 }, (_, i) => mix(0.011, 0.007, i / 12)), 7);
    k.pole(Array.from({ length: 9 }, (_, i) => { const a = -0.6 + i / 8 * 4.6; return [x, y + 0.066 + 0.030 * Math.cos(a), m + 0.010 + 0.030 * Math.sin(a)]; }), 0.006, 6);
    if (old && e > 0) continue; // (of that one only the arm is left)
    const lean = old ? 0.05 : 0; for (let i = 0; i < 3; i++) k.pole(Array.from({ length: 9 }, (_, j) => { const a = j / 8 * TAU, r = 0.016; return i % 2 ? [x + Math.cos(a) * r * 0.7, y + 0.018 - i * 0.034 + Math.sin(a) * r * 1.4, m] : [x, y + 0.018 - i * 0.034 + Math.sin(a) * r * 1.4, m + Math.cos(a) * r * 0.7]; }), 0.0035, 5);
    // Oiled skin over ribs, a cap and a foot of brass.
    const Y = LAMPS.y - 0.20; k.use(LAMP, old ? 1 : 0, dice()); k.sheet(24, 10, (u, v, p) => { const a = -u * TAU, r = 0.034 + 0.078 * Math.sin(Math.PI * clamp(0.10 + 0.86 * v, 0, 1)) ** 0.8 * (1.06 - 0.24 * v), rib = 1 - 0.028 * Math.abs(Math.cos(a * 4)) ** 6 * -1 - 0.020 * Math.sin(a * 4) ** 2; put(p, [x + Math.cos(a) * r * rib + lean * (0.44 - v * 0.46), Y + v * 0.46, m + Math.sin(a) * r * rib]); p.a = u * 8; p.b = v; p.c = r; p.open = 0.95; }, true);
    k.use(IRON, 1, 0.5); k.turned(x - lean * 0.02, Y + 0.45, m, [[0.052, 0], [0.056, 0.008], [0.044, 0.030], [0.020, 0.046], [0.012, 0.060], [0.006, 0.066]], 16); k.turned(x + lean * 0.44, Y - 0.036, m, [[0.002, 0], [0.014, 0.004], [0.018, 0.016], [0.040, 0.030], [0.045, 0.040], [0.043, 0.048]], 16);
    yield;
  }
  // --- Sand has come in, and nobody has swept it out. ----------------------------------------------------------------------------------------------------------------------------------
  if (old) { const heap = (u: number, m: number): number => { const side = Math.exp(-(((u + 0.95) / 0.75) ** 2)) * 0.34 + Math.exp(-(((u - 0.95) / 0.42) ** 2)) * 0.15, back = smooth(D + 0.85, D + 0.10, m) * smooth(ROOMY.end - 0.6, D - 0.5, m); return 0.075 + side * back + 0.012 * uneven(u * 2.2, m * 2.2) - 0.22 * smooth(D + 0.30, D + 0.95, m) ** 1.4; };
    k.use(SAND, 0, 0.5); k.sheet(26, 22, (u, v, p) => { const q = u * 2 - 1, m = mix(D + 0.98, ROOMY.end, v), x = m > D - 0.02 ? q * mix(1.30, 0.90, smooth(D + 0.98, D, m)) : q * mix(0.86, 0.945, smooth(D - 0.28, D - 0.34, m)); put(p, [x, m > D + 0.93 ? -0.03 : heap(x, m) - (m > D && Math.abs(q) > 0.97 ? 0.1 : 0), m]); p.a = x; p.b = m; p.c = 1; p.open = m > D ? 0.95 : 0.6; }); }
}

/** How many of them there are, for whoever counts. */
export const ROOM_FOR = { points: 13000, corners: 66000 } as const;

export interface Doorway {
  /** One before the gate of a haven, not seen yet. `own` says where it stands (`uDoor`: x, the top of the table, z in the haven's own space, and how it is turned), how much of it is there (`uNear`), whether somebody lives behind it (`uOld`), and of what stone it is (`uStone`). */
  put(shared: Record<string, IUniform>, own: Record<string, IUniform>): Mesh<BufferGeometry, ShaderMaterial>;
  /** Goes on building until a time (ms); true when both are there. */
  build(until: number): boolean; readonly ready: boolean;
  /** Which of the two stands before a haven. */
  readonly shapes: readonly [BufferGeometry, BufferGeometry];
  dispose(): void;
}
export function createDoorway(): Doorway {
  const shapes = [new BufferGeometry(), new BufferGeometry()] as const; for (const g of shapes) { for (const [name, n] of [["aAt", 3], ["aOn", 4], ["aNormal", 4], ["aHow", 4]] as const) g.setAttribute(name, new BufferAttribute(name === "aNormal" ? new Int8Array(n * 3) : name === "aHow" ? new Uint8Array(n * 3) : new Float32Array(n * 3), n, name === "aNormal" || name === "aHow")); g.setIndex([0, 1, 2]); }
  function* work(): Generator<void> {
    for (const old of [false, true]) {
      const k = new Kit(7, ROOM_FOR.points, ROOM_FOR.corners), g = shapes[old ? 1 : 0]; yield; yield* doorway(k, old); const n = k.points;
      g.setAttribute("aAt", new BufferAttribute(k.places.slice(0, n * 3), 3)); g.setAttribute("aOn", new BufferAttribute(k.on.slice(0, n * 4), 4)); g.setAttribute("aNormal", new BufferAttribute(k.faces.slice(0, n * 4), 4, true)); g.setAttribute("aHow", new BufferAttribute(k.how.slice(0, n * 4), 4, true)); g.setIndex(new BufferAttribute(k.index.slice(0, k.big), 1)); yield;
    }
  }
  let run: Generator<void> | null = work();
  return {
    shapes,
    put(shared, own) { const m = new Mesh<BufferGeometry, ShaderMaterial>(shapes[0], doorwayMaterial(shared, own, { half: HALF, bow: BOW, thick: THICK, end: ROOMY.end, lamps: LAMPS })); m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; return m; },
    get ready() { return !run; },
    build(until) { while (run) { if (run.next().done) { run = null; break; } if (performance.now() >= until) return false; } return true; },
    dispose() { for (const g of shapes) g.dispose(); },
  };
}

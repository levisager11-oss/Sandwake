// What the rooms of the ironworks are made of: the stuffs of the black land, and ways of making many thin things (bars, links, ingots) in one piece.
import { ASHLAR, clamp, COURSES, LIMED, mix, sizeOf, TAU, WORN, type Lamp, type P3, type Stuff, type Surface } from "../form";
import { CARVED, maker, of, VAULTED, type Make } from "../things";

/** Large blocks of black lava; bricks, sooty; the trodden floor of ash and slag; riveted plates (tools/stone/iron.py). */
export const LAVA = of(ASHLAR, [0.150, 0.152, 0.168], 1.2, 0.10), BRICKS = of(COURSES, [0.262, 0.190, 0.154], 1.0, 0.05), SLAG = of(WORN, [0.300, 0.268, 0.238], 1.1, 0.06), /** The same black blocks under old limewash; `soiled` says how much of it is left (the shader knows it by its size; the tint is what light finds there on the whole). */ WASHED: Stuff = { ...of(ASHLAR, [0.400, 0.338, 0.262], 1.2, 0.10), size: -1 }, PLATES = of(LIMED, [0.185, 0.158, 0.140], 1.1, 0.40);
/** Copings and capitals of the same lava, rubbed smooth; bars and chains of iron; what hands and ropes keep bright; old timber black with smoke; coal; dark hide. */
export const EDGE: Stuff = { skin: 1, size: 1.6, tint: [0.150, 0.150, 0.162], shine: 0.12, rough: 1.3 }, BAR: Stuff = { skin: 3, size: 0.7, tint: [0.150, 0.122, 0.106], shine: 0.35, rough: 0.7 }, BRIGHT: Stuff = { skin: 3, size: 0.9, tint: [0.260, 0.240, 0.225], shine: 0.8, rough: 0.35 }, TIMBER: Stuff = { skin: 2, size: 0.95, tint: [0.165, 0.122, 0.090], shine: 0.08, rough: 1.7 }, COAL: Stuff = { skin: 1, size: 0.5, tint: [0.032, 0.030, 0.032], shine: 0.35, rough: 2.0 }, HIDE: Stuff = { skin: 1, size: 0.55, tint: [0.140, 0.082, 0.052], shine: 0.14, rough: 0.8 };
/** Sand in which one casts, burnt black and brown. */
export const SAND: Stuff = { skin: 1, size: 0.7, tint: [0.250, 0.190, 0.142], shine: 0.03, rough: 1.3 };
/** What glows by itself has no relief: `rough` tells the shader (render/inside/iron.glsl.ts) what it is. MELT: it flows; CAST: it lies in its mould and cools; EMBERS: bricks behind the fire; COALS: a bed of them. CRUST: no glow at all, but iron that has lain in the sea. CRACK: light from the other side of something. */
export const MELT = 21, CAST = 22, EMBERS = 23, LINKS = 24, COALS = 25, CRUST = 26, CRACK = 27;
export const glowing = (what: number): Stuff => ({ skin: 1, size: 1, tint: [0.10, 0.06, 0.045], shine: 0.1, rough: what });

/** A bar, a rope, the link of a chain: its places in a row, how thick it is (half), round if nothing else is said; `flat`: four-cornered, half its height, and which way that is up. `shut`: it runs back into itself; `sawn`: its ends have sharp edges, as those of a box. */
export interface Bar { at: readonly P3[]; r: number | readonly number[]; flat?: number; up?: P3; shut?: boolean; sawn?: boolean }
export interface Kit extends Make {
  readonly surfaces: Surface[]; readonly lamps: Lamp[];
  /** A piece out of its points, row by row from below, each from left to right as one sees it. */
  net(name: string, stuff: Stuff, rows: readonly (readonly P3[])[], lay?: Surface["lay"], more?: Partial<Surface>): Surface;
  /** Many bars in one piece. `round`: so many sides has each (8 for four-cornered ones). */
  bars(name: string, stuff: Stuff, list: readonly Bar[], round?: number, more?: Partial<Surface>): Surface;
  /** Something with four sides and cut corners that grows and shrinks on its way up: half its width and its height, from below. The same at many places (x, z) is one piece. */
  pier(name: string, stuff: Stuff, places: readonly (readonly [number, number])[], rows: readonly (readonly [number, number])[], cut?: number, more?: Partial<Surface>): Surface;
  /** A gear, cast in one piece: its middle, the way its axle points, how large, how many teeth, how thick, how broad its rim is. */
  gear(name: string, stuff: Stuff, at: P3, axle: P3, r: number, teeth: number, thick: number, rim: number, more?: Partial<Surface>): void;
  /** Chains that one only sees from afar: from here to there; two bands across each other, on which the shader draws the links. */
  chains(name: string, list: readonly (readonly [P3, P3])[], wide: number): void;
  /** The frame of an opening (`shape` as in `arch`, form.ts): a band `wide` metres broad round it, that stands out by `proud`. `place` puts x (to the right), y (up) and how far it stands out where they belong. */
  frame(name: string, stuff: Stuff, place: (x: number, y: number, out: number) => P3, shape: (t: number) => [number, number], wide: number, proud: number): Surface;
  /** Something laid out along a way: `way` tells where it is (x, z), which way it goes there, and how far it has come; `profile` how far each of its edges lies to the right and how high, from the right-hand foot over its top to the left. */
  along(name: string, stuff: Stuff, way: Way, n: number, profile: readonly (readonly [number, number])[], more?: Partial<Surface> & { high?: (t: number) => number }): Surface;
}
export type Way = (t: number) => { x: number; z: number; dx: number; dz: number; s: number };
const sub = (a: P3, b: P3): P3 => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cross = (a: P3, b: P3): P3 => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = (a: P3): P3 => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; }, far = (a: P3, b: P3): number => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);

export function kit(): Kit {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], m = maker(surfaces, lamps);
  const add = (s: Surface, more: Partial<Surface> = {}): Surface => { surfaces.push(Object.assign(s, more)); return s; };
  const net: Kit["net"] = (name, stuff, rows, lay, more) => {
    const nv = rows.length - 1, nu = rows[0].length - 1; return add({ name, stuff, nu, nv, lay, at(u, v) { const a = clamp(u, 0, 1) * nu, b = clamp(v, 0, 1) * nv, i = Math.min(nu - 1, Math.floor(a)), j = Math.min(nv - 1, Math.floor(b)), f = a - i, g = b - j, p = rows[j][i], q = rows[j][i + 1], r = rows[j + 1][i], s = rows[j + 1][i + 1], k = (c: 0 | 1 | 2): number => (p[c] * (1 - f) + q[c] * f) * (1 - g) + (r[c] * (1 - f) + s[c] * f) * g; return [k(0), k(1), k(2)]; } }, more);
  };
  return Object.assign(m, {
    surfaces, lamps, net,
    bars(name, stuff, list, round = 6, more) {
      const rows: P3[][] = [], long: number[] = []; let s = 0, wide = 0;
      for (const { at, r, flat, up = [0, 1, 0] as P3, shut, sawn } of list) {
        const n = at.length, R = (i: number): number => typeof r === "number" ? r : r[i], outline = (h: number, k = 1): [number, number][] => { if (flat === undefined) return Array.from({ length: round + 1 }, (_, k) => { const a = TAU * k / round; return [Math.cos(a) * h, Math.sin(a) * h]; }); const w = flat * k; if (round === 4) return [[h, -w], [h, w], [-h, w], [-h, -w], [h, -w]]; const c = Math.min(Math.min(h, w) * 0.22, 0.03); return [[h, -w + c], [h, w - c], [h - c, w], [-h + c, w], [-h, w - c], [-h, -w + c], [-h + c, -w], [h - c, -w], [h, -w + c]]; };
        const cap = (p: P3): void => { rows.push(Array(round + 1).fill(p) as P3[]); long.push(s); }; cap(at[0]);
        for (let i = 0; i < n; i++) {
          const a = at[i > 0 ? i - 1 : shut ? n - 2 : 0], b = at[i < n - 1 ? i + 1 : shut ? 1 : n - 1], w = unit(sub(b, a)); let e = cross(up, w); if (Math.hypot(e[0], e[1], e[2]) < 0.05) e = cross([w[1], w[2], w[0]], w); e = unit(e); const f = cross(w, e), o = outline(R(i)); if (i) s += far(at[i - 1], at[i]); wide = Math.max(wide, flat === undefined ? TAU * R(i) : 4 * (R(i) + flat));
          const put = (o: [number, number][]): void => { rows.push(o.map(([p, q]): P3 => [at[i][0] + e[0] * p + f[0] * q, at[i][1] + e[1] * p + f[1] * q, at[i][2] + e[2] * p + f[2] * q])); long.push(s); }; if (sawn && !i) put(outline(R(i) * 0.96, 0.96)); put(o); if (sawn && i === n - 1) put(outline(R(i) * 0.96, 0.96));
        }
        cap(at[n - 1]); s += 0.31;
      }
      const nv = rows.length - 1; return net(name, stuff, rows, (_, u, v) => { const b = v * nv, j = Math.min(nv - 1, Math.floor(b)); return [mix(long[j], long[j + 1], b - j), u * wide]; }, { spread: [Math.max(0.35, wide * 1.4), Math.min(28, Math.max(0.5, rows.length * 0.09))], ...more });
    },
    pier(name, stuff, places, rows, cut = 0.05, more) {
      const P = (h: number): [number, number][] => { const e = Math.min(cut, h * 0.4); return [[-h + e, h], [h - e, h], [h, h - e], [h, -h + e], [h - e, -h], [-h + e, -h], [-h, -h + e], [-h, h - e], [-h + e, h]]; }, D = [0], p0 = P(Math.max(...rows.map((r) => r[0]))); for (let i = 1; i < 9; i++) D.push(D[i - 1] + Math.hypot(p0[i][0] - p0[i - 1][0], p0[i][1] - p0[i - 1][1]));
      const all: P3[][] = []; for (const [x, z] of places) { const at = (y: number): P3[] => Array(9).fill([x, y, z]) as P3[]; if (places.length > 1) all.push(at(rows[0][1])); for (const [h, y] of rows) all.push(P(h).map(([a, b]): P3 => [x + a, y, z + b])); if (places.length > 1) all.push(at(rows[rows.length - 1][1])); }
      const [x0, z0] = places[0], each = places.length > 1 ? rows.length + 2 : 0, long = [rows[0][1]]; for (let j = 1; j < rows.length; j++) long.push(long[j - 1] + Math.hypot(rows[j][0] - rows[j - 1][0], rows[j][1] - rows[j - 1][1])); if (each) { long.unshift(long[0]); long.push(long[long.length - 1]); }
      return net(name, stuff, all, (_, u, v) => { const k = clamp(u, 0, 1) * 8, i = Math.min(7, Math.floor(k)), b = v * (all.length - 1), n = each ? Math.floor(b / each + 1e-6) : 0, q = Math.max(0, b - n * each), j = Math.min(long.length - 1, Math.floor(q + 1e-6)), t = Math.max(0, q - j); return [mix(D[i], D[i + 1], k - i) + x0 * 1.7 + z0 * 0.9 + n * 1.37, mix(long[j], long[Math.min(long.length - 1, j + 1)], t)]; }, more);
    },
    frame(name, stuff, place, shape, wide, proud) {
      const n = 24, long = [0], on = Array.from({ length: n + 1 }, (_, i) => { const e = 0.004, t = i / n, [x, y] = shape(t), a = shape(Math.max(0, t - e)), b = shape(Math.min(1, t + e)), dx = b[0] - a[0], dy = b[1] - a[1], l = Math.hypot(dx, dy) || 1; if (i) { const [px, py] = shape((i - 1) / n); long.push(long[i - 1] + Math.hypot(x - px, y - py)); } return [x, y, -dy / l, dx / l] as const; });
      // (The stones lie across: their joints point to the middle of the arch.)
      return net(name, stuff, [[0, 0], [0, proud], [wide, proud], [wide, 0]].map(([k, o]) => on.map(([x, y, nx, ny]) => place(x + nx * k, y + ny * k, o))), (_, u, v) => { const a = u * n, i = Math.min(n - 1, Math.floor(a)), b = clamp(v, 0, 1) * 3; return [b < 1 ? (b - 1) * proud : b < 2 ? (b - 1) * wide : wide + (b - 2) * proud, mix(long[i], long[i + 1], a - i)]; }, { spread: [long[n], wide * 3] });
    },
    gear(name, stuff, at, axle, r, teeth, thick, rim, more) {
      const w = unit(axle), e = unit(cross(Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], w)), f = cross(w, e), on = (a: number, q: number, o: number): P3 => [0, 1, 2].map((c) => at[c] + (e[c] * Math.cos(a) + f[c] * Math.sin(a)) * q + w[c] * o) as unknown as P3, n = teeth * 4, tooth = r * 0.085, h = thick / 2;
      const ring = (q: (i: number) => number, o: number): P3[] => Array.from({ length: n + 1 }, (_, i) => on(TAU * (i + (i % 4 === 1 ? -0.12 : i % 4 === 2 ? 0.12 : 0)) / n, q(i), o)), out = (i: number): number => i % 4 === 1 || i % 4 === 2 ? r : r - tooth, in_ = (): number => r - rim;
      net(name, stuff, [ring(in_, -h), ring(out, -h), ring(out, h), ring(in_, h), ring(in_, -h)], (_, u, v) => [u * TAU * r, v * (2 * rim + 2 * thick)], { spread: [Math.min(6, TAU * r * 0.8), 1.2], ...more });
      const N = r > 0.8 ? 6 : 4; (this as unknown as Kit).bars(name + " spokes", stuff, [...Array.from({ length: N }, (_, i): Bar => ({ at: [on(TAU * i / N, r * 0.12, 0), on(TAU * i / N, r - rim * 0.8, 0)], r: [r * 0.075, r * 0.05], flat: h * 0.62, up: w })), { at: [on(0, 0, -h * 1.3), on(0, 0, h * 1.3)], r: r * 0.17 }], 8, more);
    },
    chains(name, list, wide) {
      const rows: P3[][] = [], long: number[] = []; for (const [a, b] of list) { const w = unit(sub(b, a)), e = unit(cross(Math.abs(w[1]) < 0.9 ? [0, 1, 0] : [0.7, 0, 0.71], w)), f = cross(w, e), l = far(a, b); for (const d of [e, f]) { const at = (p: P3, s: number): P3 => [p[0] + d[0] * s, p[1] + d[1] * s, p[2] + d[2] * s]; rows.push([a, a], [at(a, -wide / 2), at(a, wide / 2)], [at(b, -wide / 2), at(b, wide / 2)], [b, b]); long.push(0, 0, l, l); } }
      const nv = rows.length - 1; net(name, { ...BAR, rough: LINKS }, rows, (_, u, v) => { const b = v * nv, j = Math.min(nv - 1, Math.floor(b)); return [mix(long[j], long[j + 1], b - j) / wide, u + (j % 8 < 4 ? 0 : 2)]; }, { spread: [0.2, list.length * 1.2] });
    },
    along(name, stuff, way, n, profile, more = {}) {
      const { high = () => 0, ...rest } = more, across = [0]; for (let i = 1; i < profile.length; i++) across.push(across[i - 1] + Math.hypot(profile[i][0] - profile[i - 1][0], profile[i][1] - profile[i - 1][1])); const m_ = profile.length - 1;
      return add({ name, stuff, nu: n, nv: m_, at(u, v) { const w = way(clamp(u, 0, 1)), b = clamp(v, 0, 1) * m_, j = Math.min(m_ - 1, Math.floor(b)), f = b - j, off = mix(profile[j][0], profile[j + 1][0], f), y = mix(profile[j][1], profile[j + 1][1], f); return [w.x - w.dz * off, y + high(clamp(u, 0, 1)), w.z + w.dx * off]; }, lay(_, u, v) { const b = clamp(v, 0, 1) * m_, j = Math.min(m_ - 1, Math.floor(b)); return [way(clamp(u, 0, 1)).s, mix(across[j], across[j + 1], b - j)]; } }, rest);
    },
  } satisfies Partial<Kit>) as Kit;
}
/** What the common kit builds of pale stone is black here; and plates and slag lie on their surfaces as large as they were made (the shader has other sizes for their places). */
export function finish(surfaces: Surface[]): void {
  for (const s of surfaces) {
    if (s.stuff === VAULTED) s.stuff = BRICKS; else if (s.stuff === CARVED) s.stuff = EDGE;
    const k = s.stuff.skin === LIMED ? 2 : s.stuff === SLAG ? 0.5 : 0; if (!k) continue; const lay = s.lay, own = lay ? null : sizeOf(s); s.lay = lay ? (p, u, v) => { const [x, y] = lay(p, u, v); return [x * k, y * k]; } : (_, u, v) => [u * own![0] * k, v * own![1] * k];
  }
}
/** The links of a chain along a line: each stands across to the one before it. `long`: how long one is outside (m), `r`: how thick (half). */
export function links(line: readonly P3[], long: number, r: number, wide = long * 0.32, fine = 12): Bar[] {
  const at: number[] = [0]; for (let i = 1; i < line.length; i++) at.push(at[i - 1] + far(line[i - 1], line[i])); const all = at[at.length - 1], on = (s: number): P3 => { let i = 0; while (i < line.length - 2 && at[i + 1] < s) i++; const f = clamp((s - at[i]) / Math.max(1e-6, at[i + 1] - at[i]), 0, 1); return [0, 1, 2].map((k) => mix(line[i][k], line[i + 1][k], f)) as unknown as P3; };
  const step = long - 3.0 * r, n = Math.max(1, Math.round(all / step)), out: Bar[] = [];
  for (let k = 0; k < n; k++) {
    const s = (k + 0.5) / n * all, c = on(s), w = unit(sub(on(Math.min(all, s + 0.1)), on(Math.max(0, s - 0.1)))); let e = cross([0, 1, 0], w); if (Math.hypot(...e) < 0.1) e = [1, 0, 0]; e = unit(e); const f = cross(w, e), d: P3 = k % 2 ? e : f, h = long / 2 - wide; const pts: P3[] = [];
    for (let i = 0; i <= fine; i++) { const a = TAU * i / fine + Math.PI / fine, ca = Math.cos(a), sa = Math.sin(a), q = ca * (wide - r) + Math.sign(ca) * Math.max(0, h), p = sa * (wide - r); pts.push([c[0] + w[0] * q + d[0] * p, c[1] + w[1] * q + d[1] * p, c[2] + w[2] * q + d[2] * p]); }
    out.push({ at: pts, r, shut: true, up: k % 2 ? f : e });
  }
  return out;
}
/** How a heavy chain hangs between two places, `sag` metres lower in its middle. */
export const sagging = (a: P3, b: P3, sag: number, n = 14): P3[] => Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)] as P3; });

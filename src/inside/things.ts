// What rooms are furnished with, and how plain walls are put up: everything as surfaces, so that the light that is worked out beforehand lies on a loaf of bread as it does on the wall behind it.
import { arch, ASHLAR, clamp, COURSES, holed, LIMED, mix, onFloor, PAINTED, TAU, through, WORN, WOVEN, type Lamp, type P3, type Stuff, type Surface } from "./form";

export const of = (skin: Stuff["skin"], tint: P3, rough = 1, shine = 0.03, size = 0): Stuff => ({ skin, size, tint, shine, rough });
export const BLOCKS = of(ASHLAR, [0.83, 0.775, 0.68]), VAULTED = of(COURSES, [0.82, 0.765, 0.67], 0.8), PLASTER = of(LIMED, [0.89, 0.85, 0.775]), CARVED = of(WORN, [0.87, 0.82, 0.73], 1.3, 0.06, 1.24), SLABS = of(WORN, [0.74, 0.685, 0.595], 0.8, 0.12);
export const WOOD: Stuff = { skin: 2, size: 1.7, tint: [0.200, 0.146, 0.104], shine: 0.10, rough: 0.8 }, PALE_WOOD: Stuff = { skin: 2, size: 1.5, tint: [0.395, 0.305, 0.215], shine: 0.08, rough: 0.8 }, CHAR: Stuff = { skin: 2, size: 0.7, tint: [0.035, 0.028, 0.024], shine: 0.05, rough: 1.4 };
export const CLAY = of(WORN, [0.42, 0.295, 0.222], 0.5, 0.10), GLAZED = of(WORN, [0.10, 0.21, 0.25], 0.15, 0.6), IRON: Stuff = { skin: 3, size: 0.6, tint: [0.10, 0.085, 0.075], shine: 0.25, rough: 0.6 }, BRASS: Stuff = { skin: 1, size: 0.4, tint: [0.42, 0.25, 0.10], shine: 0.5, rough: 0.2 }, BREAD = of(WORN, [0.56, 0.36, 0.18], 1.1, 0.03), SOOT = of(LIMED, [0.10, 0.085, 0.075], 1);
export const woven = (tint: P3, stripes = 0): Stuff => ({ skin: WOVEN, size: stripes, tint, shine: 0, rough: 1 });
export const picture = (n: number, rough = 1): Stuff => ({ skin: PAINTED, size: n, tint: n > 2 ? [0.93, 1.0, 1.12] : [1, 1, 1], shine: 0.02, rough });
/** The pot of a lamp: brass gone brown. (Its own flame shines on it from so near that anything lighter would only be a yellow patch.) */
export const POT: Stuff = { skin: 1, size: 0.4, tint: [0.150, 0.102, 0.058], shine: 0.7, rough: 0.25 };
export const LINEN: P3 = [0.74, 0.665, 0.54], INDIGO: P3 = [0.055, 0.085, 0.21], MADDER: P3 = [0.27, 0.070, 0.050], OCHRE: P3 = [0.42, 0.25, 0.085], SAGE: P3 = [0.205, 0.235, 0.155], UMBER: P3 = [0.19, 0.115, 0.07];

type At = Surface["at"]; type Lay = Surface["lay"];
/** Smoothly through all points of a list. */
function along(list: readonly (readonly number[])[], t: number): number[] {
  const n = list.length - 1, k = clamp(t, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, a = list[Math.max(0, i - 1)], b = list[i], c = list[i + 1], d = list[Math.min(n, i + 2)];
  return b.map((_, q) => { const m0 = (c[q] - a[q]) / 2, m1 = (d[q] - b[q]) / 2, f2 = f * f, f3 = f2 * f; return (2 * f3 - 3 * f2 + 1) * b[q] + (f3 - 2 * f2 + f) * m0 + (-2 * f3 + 3 * f2) * c[q] + (f3 - f2) * m1; });
}
export interface Make {
  add(name: string, stuff: Stuff, nu: number, nv: number, at: At, lay?: Lay, hangs?: number): void;
  /** Many small things in one piece, that take their light from where they are (`loose`). */
  loose(name: string, stuff: Stuff, nu: number, nv: number, at: At, lay?: Lay): void;
  /** A piece of wall that stands upright: from its lower left corner to its lower right one as one sees it, and how high it is. `opening`: an arch in its middle (or `aside` metres to the right), half its width and its height; behind it the way through, `deep` metres. */
  wall(name: string, stuff: Stuff, a: P3, b: P3, high: number, opening?: { half: number; high: number; tip?: number; aside?: number; deep?: number; band?: number }): void;
  /** A level piece: seen from above (`up`) or from below. */
  level(name: string, stuff: Stuff, x0: number, x1: number, z0: number, z1: number, y: number, up: boolean, step?: number): void;
  /** A box with worn edges: the middle of its foot, half its width and depth, its height, how it is turned. */
  box(name: string, stuff: Stuff, x: number, y: number, z: number, hx: number, h: number, hz: number, turn?: number, more?: { top?: Stuff | null; below?: boolean; worn?: number }): void;
  /** Turned on a wheel: its outline as radius and height from below upwards. `inner`: one looks into it. */
  turned(name: string, stuff: Stuff, x: number, y: number, z: number, outline: readonly (readonly [number, number])[], more?: { round?: number; fine?: number; inner?: boolean; squash?: number; turn?: number; /** Its outline has no corners. Clay, glaze and bread are so anyway. */ soft?: boolean }): void;
  /** A stool: a round seat on three legs that stand apart. */
  stool(name: string, stuff: Stuff, x: number, z: number, r: number, h: number, turn?: number): void;
  /** Herbs, tied together and hung up to dry with their heads down; or onions on a string. */
  bunch(name: string, dye: P3, x: number, top: number, z: number, long: number, wide: number): void; onions(name: string, x: number, top: number, z: number, many: number): void;
  /** A flat round thing that hangs on a wall or a pole: its middle, how large it is, which way it faces, how deep it is. */
  dish(name: string, stuff: Stuff, x: number, y: number, z: number, r: number, turn: number, deep: number): void;
  /** A round piece of wood or rope from one place to another. */
  log(name: string, stuff: Stuff, a: P3, b: P3, r0: number, r1?: number, round?: number): void;
  /** The same as `turned`, along any way: from a place on, `way` (straight up if nothing is said: along x). */
  turnedAlong(name: string, stuff: Stuff, from: P3, outline: readonly (readonly [number, number])[], way?: P3): void;
  /** Something soft and four-cornered: a cushion, a mattress, a folded blanket. */
  soft(name: string, stuff: Stuff, x: number, y: number, z: number, hx: number, h: number, hz: number, turn?: number, fat?: number): void;
  /** A cloth that hangs from a line: its upper edge from the left to the right as one sees it, and how long it is; seen from both sides. */
  hung(name: string, stuff: Stuff, a: P3, b: P3, long: number, hangs: number, folds?: number, back?: Stuff | null): void;
  rug(name: string, stuff: Stuff, x: number, z: number, wide: number, long: number, turn: number, y?: number): void;
  lamp(at: P3, bright: number, hangs?: number, stand?: boolean): void;
}
/** The same as `along`, but round: smoothly through all points, and never beyond them. */
function curved(outline: readonly (readonly [number, number])[], v: number): [number, number] {
  const n = outline.length - 1, k = clamp(v, 0, 1) * n, i = Math.min(n - 1, Math.floor(k)), f = k - i, P = (j: number): readonly [number, number] => outline[clamp(j, 0, n)], one = (c: 0 | 1): number => {
    const a = P(i - 1)[c], b = P(i)[c], d = P(i + 1)[c], e = P(i + 2)[c], slope = (x: number, y: number, z: number): number => (y - x) * (z - y) <= 0 ? 0 : (z - x) / 2, m0 = i === 0 ? d - b : slope(a, b, d), m1 = i === n - 1 ? d - b : slope(b, d, e);
    return (2 * f ** 3 - 3 * f * f + 1) * b + (f ** 3 - 2 * f * f + f) * m0 + (3 * f * f - 2 * f ** 3) * d + (f ** 3 - f * f) * m1; };
  return [one(0), one(1)];
}
export function maker(surfaces: Surface[], lamps: Lamp[]): Make {
  const add: Make["add"] = (name, stuff, nu, nv, at, lay, hangs) => { surfaces.push({ name, stuff, nu, nv, at, lay, hangs }); };
  const make: Make = {
    add, loose(name, stuff, nu, nv, at, lay) { surfaces.push({ name, stuff, nu, nv, at, lay, loose: true }); },
    wall(name, stuff, a, b, high, o) {
      const long = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / long, dz = (b[2] - a[2]) / long, at = (x: number, y: number, out = 0): P3 => [a[0] + dx * x - dz * out, a[1] + y, a[2] + dz * x + dx * out], lay: Lay = (p) => [p[0] * dx + p[2] * dz + 7.3 * (dx + 2 * dz), p[1]];
      if (!o) { add(name, stuff, Math.max(1, Math.ceil(long / 0.6)), Math.max(1, Math.ceil(high / 0.6)), (u, v) => at(u * long, v * high), lay); return; }
      const mid = long / 2 + (o.aside ?? 0), shape = arch(o.half, o.high, o.tip ?? 1.05), nu = 22; add(name, stuff, nu, 5, holed((x, y) => at(mid + x, y), -mid, long - mid, high, shape, nu), lay);
      // (`out` points at whoever looks: into the wall is the other way.)
      if (o.deep) { const d = o.deep; add(name + " way", VAULTED, nu, 2, through((x, y, q) => at(mid + x, y, -q), shape, d), (_, u, v) => [v * d, u * (2 * o.high + o.half)]); }
      if (o.band) { const w = o.band, line = (t: number): [number, number, number, number] => { const e = 0.004, [x, y] = shape(t), p = shape(Math.max(0, t - e)), q = shape(Math.min(1, t + e)), l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [x, y, -(q[1] - p[1]) / l, (q[0] - p[0]) / l]; }, on = (t: number, k: number, out: number): P3 => { const [x, y, nx, ny] = line(t); return at(mid + x + nx * k, y + ny * k, out); }; add(name + " frame", VAULTED, nu, 1, (u, v) => on(u, w * v, 0.05), (_, u, v) => [v * w + 0.7, u * (2 * o.high + o.half)]); add(name + " frame edge", CARVED, nu, 1, (u, v) => on(u, w, 0.05 * (1 - v))); add(name + " frame lip", CARVED, nu, 1, (u, v) => on(u, 0, 0.05 * v)); }
    },
    level(name, stuff, x0, x1, z0, z1, y, up, step = 0.6) { add(name, stuff, Math.max(1, Math.ceil((x1 - x0) / step)), Math.max(1, Math.ceil((z1 - z0) / step)), (u, v) => [mix(x0, x1, u), y, up ? mix(z1, z0, v) : mix(z0, z1, v)], onFloor); },
    box(name, stuff, x, y, z, hx, h, hz, turn = 0, more = {}) {
      const c = Math.cos(turn), s = Math.sin(turn), at = (px: number, py: number, pz: number): P3 => [x + c * px + s * pz, y + py, z - s * px + c * pz], e = Math.min(more.worn ?? 0.012, hx * 0.4, hz * 0.4), top = more.top === undefined ? stuff : more.top;
      // Round it once, its corners taken off: from the front to the right, seen from outside.
      const P: [number, number][] = [[-hx + e, hz], [hx - e, hz], [hx, hz - e], [hx, -hz + e], [hx - e, -hz], [-hx + e, -hz], [-hx, -hz + e], [-hx, hz - e], [-hx + e, hz]], D = [0]; for (let i = 1; i < P.length; i++) D.push(D[i - 1] + Math.hypot(P[i][0] - P[i - 1][0], P[i][1] - P[i - 1][1]));
      add(name, stuff, 8, 1, (u, v) => { const k = clamp(u, 0, 1) * 8, i = Math.min(7, Math.floor(k)), f = k - i; return at(mix(P[i][0], P[i + 1][0], f), h * v, mix(P[i][1], P[i + 1][1], f)); }, (_, u, v) => { const k = u * 8, i = Math.min(7, Math.floor(k)); return [mix(D[i], D[i + 1], k - i), h * v]; });
      if (top) add(name + " top", top, 1, 1, (u, v) => at(mix(-hx, hx, u), h, mix(hz, -hz, v)), (_, u, v) => hx >= hz ? [u * 2 * hx, v * 2 * hz] : [v * 2 * hz, u * 2 * hx]);
      if (more.below) add(name + " below", stuff, 1, 1, (u, v) => at(mix(-hx, hx, u), 0, mix(-hz, hz, v)));
    },
    turned(name, stuff, x, y, z, outline, more = {}) {
      // (What a potter or a baker has made has no corners: its outline is a curve through the points given, and the larger it is the more pieces it has.)
      const clay = more.soft ?? (outline.length > 3 && (stuff === CLAY || stuff === GLAZED || stuff === BREAD)), wide = Math.max(...outline.map(([r]) => r)), n = Math.max(more.round ?? 14, clay ? Math.min(28, Math.round(13 + wide * 46)) : 0), m = (outline.length - 1) * (clay ? 3 : more.fine ?? 2), way = more.inner ? -1 : 1, squash = more.squash ?? 1, turn = more.turn ?? 0, c = Math.cos(turn), s = Math.sin(turn);
      add(name, stuff, n, m, (u, v) => { const [r, h] = clay ? curved(outline, v) : along(outline, v), a = way * TAU * u, px = Math.sin(a) * Math.max(0, r), pz = Math.cos(a) * Math.max(0, r) * squash; return [x + c * px + s * pz, y + h, z - s * px + c * pz]; });
    },
    stool(name, stuff, x, z, r, h, turn = 0) { make.turned(name, stuff, x, h - 0.045, z, [[r * 0.90, 0], [r, 0.012], [r, 0.036], [r * 0.93, 0.045]], { round: 16, fine: 1 }); add(name + " top", stuff, 16, 2, (u, v) => { const a = TAU * u, q = r * 0.93 * (1 - v); return [x + Math.sin(a) * q, h - 0.006 * v, z + Math.cos(a) * q]; }, (p) => [p[0], p[2]]); for (let k = 0; k < 3; k++) { const a = turn + TAU * k / 3; make.log(name + " leg " + k, stuff, [x + Math.sin(a) * r * 1.05, 0, z + Math.cos(a) * r * 1.05], [x + Math.sin(a) * r * 0.55, h - 0.04, z + Math.cos(a) * r * 0.55], 0.017, 0.022, 7); } },
    bunch(name, dye, x, top, z, long, wide) { for (let k = 0; k < 5; k++) { const a = k * 1.257 + x * 7, d = k ? wide * 0.42 : 0, l = long * (0.80 + 0.2 * Math.sin(k * 3 + x * 9)); make.turned(name + " " + k, of(WORN, [dye[0] * (0.8 + 0.09 * k), dye[1] * (0.8 + 0.08 * k), dye[2] * 0.9], 1.8), x + Math.sin(a) * d, top - l, z + Math.cos(a) * d * 0.8, [[0.012, 0], [wide * 0.30, l * 0.10], [wide * 0.36, l * 0.34], [wide * 0.13, l * 0.68], [0.008, l]], { round: 11, soft: true, turn: k }); } },
    onions(name, x, top, z, many) { make.log(name + " string", woven([0.40, 0.30, 0.175]), [x, top - many * 0.055 - 0.02, z], [x, top, z], 0.006, 0.006, 4); for (let i = 0; i < many; i++) { const a = i * 2.1; make.turned(name + " " + i, of(WORN, i % 3 ? [0.52, 0.31, 0.13] : [0.62, 0.50, 0.33], 0.35, 0.22), x + Math.sin(a) * 0.036, top - 0.13 - i * 0.055, z + Math.cos(a) * 0.036, [[0.006, 0], [0.034, 0.014], [0.040, 0.036], [0.024, 0.062], [0.005, 0.088]], { round: 14, fine: 2, soft: true }); } },
    dish(name, stuff, x, y, z, r, turn, deep) { const c = Math.cos(turn), s = Math.sin(turn); for (const e of [1, -1]) add(name + (e > 0 ? "" : " back"), stuff, 22, 4, (u, v) => { const a = -e * TAU * u, q = r * (1 - v), px = Math.cos(a) * q, py = Math.sin(a) * q, d = deep * (1 - (q / r) ** 4) * -1 - e * -0.004; return [x + c * px + s * d, y + py, z - s * px + c * d]; }, (_, u, v) => [u * 2, v * r]); },
    log(name, stuff, a, b, r0, r1 = r0, round = 8) {
      const d: P3 = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], l = Math.hypot(...d), w: P3 = [d[0] / l, d[1] / l, d[2] / l], k: P3 = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0]; let e: P3 = [k[1] * w[2] - k[2] * w[1], k[2] * w[0] - k[0] * w[2], k[0] * w[1] - k[1] * w[0]]; const q = Math.hypot(...e); e = [e[0] / q, e[1] / q, e[2] / q]; const f: P3 = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]];
      add(name, stuff, round, Math.max(1, Math.ceil(l / 0.8)), (u, v) => { const t = TAU * u, r = mix(r0, r1, v), p = Math.cos(t) * r, o = Math.sin(t) * r; return [a[0] + d[0] * v + e[0] * p + f[0] * o, a[1] + d[1] * v + e[1] * p + f[1] * o, a[2] + d[2] * v + e[2] * p + f[2] * o]; }, (_, u, v) => [v * l, u * TAU * r0 + name.length * 0.31]);
    },
    turnedAlong(name, stuff, p, outline, w = [1, 0, 0]) {
      const k: P3 = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], e0: P3 = [k[1] * w[2] - k[2] * w[1], k[2] * w[0] - k[0] * w[2], k[0] * w[1] - k[1] * w[0]], q = Math.hypot(...e0), e: P3 = [e0[0] / q, e0[1] / q, e0[2] / q], f: P3 = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]];
      add(name, stuff, 14, (outline.length - 1) * 2, (u, v) => { const [r, h] = along(outline, v), t = TAU * u, a = Math.cos(t) * Math.max(0, r), b = Math.sin(t) * Math.max(0, r); return [p[0] + w[0] * h + e[0] * a + f[0] * b, p[1] + w[1] * h + e[1] * a + f[1] * b, p[2] + w[2] * h + e[2] * a + f[2] * b]; });
    },
    soft(name, stuff, x, y, z, hx, h, hz, turn = 0, fat = 0.55) {
      const c = Math.cos(turn), s = Math.sin(turn), pow = (q: number, e: number): number => Math.sign(q) * Math.abs(q) ** e;
      // (Four-cornered with round corners; fat in the middle, thin at its seam.)
      if (stuff.skin === WOVEN && h > 0.07) { const seam: Stuff = { ...stuff, size: 0, tint: [stuff.tint[0] * 0.45 + 0.10, stuff.tint[1] * 0.45 + 0.075, stuff.tint[2] * 0.45 + 0.045] }, at = (a: number): [number, number] => [pow(Math.sin(a), 0.42) * hx, pow(Math.cos(a), 0.42) * hz]; add(name + " seam", seam, 32, 4, (u, v) => { const [px, pz] = at(TAU * u), l = Math.hypot(px, pz) || 1, b = TAU * v, q = 0.009, ox = px + px / l * q * Math.cos(b), oz = pz + pz / l * q * Math.cos(b); return [x + c * ox + s * oz, y + h * 0.42 - q * Math.sin(b) * -1, z - s * ox + c * oz]; }, (_, u, v) => [u * 3, v * 0.05]); }
      add(name, stuff, 28, 8, (u, v) => { const a = TAU * u, w = mix(-0.5, 1, v) * Math.PI / 2, k = Math.cos(w) ** 0.45, px = pow(Math.sin(a), 0.42) * hx * k, pz = pow(Math.cos(a), 0.42) * hz * k, py = h * (0.42 + 0.58 * pow(Math.sin(w), fat + 0.25)); return [x + c * px + s * pz, y + Math.max(0.002, py), z - s * px + c * pz]; }, (p) => [c * (p[0] - x) - s * (p[2] - z), s * (p[0] - x) + c * (p[2] - z) + p[1] * 0.7]);
    },
    hung(name, stuff, a, b, long, hangs, folds = 5, back = stuff) {
      const w = Math.hypot(b[0] - a[0], b[2] - a[2]), dx = (b[0] - a[0]) / w, dz = (b[2] - a[2]) / w, nu = Math.min(64, Math.max(8, Math.ceil(folds * 8))), nv = Math.max(4, Math.ceil(long / 0.32)), dice = name.length * 1.7;
      // (It sags between the places it is tied to, and its folds open towards its foot.)
      const at = (t: number, v: number, off: number): P3 => { const x = t * w, q = 0.045 * Math.sin(t * TAU * folds + dice) * (1.25 - 0.5 * v) + 0.03 * Math.sin(t * TAU * folds * 0.37 + dice * 2) + off, sag = 0.05 * Math.sin(Math.PI * ((t * Math.max(1, Math.round(w / 0.7))) % 1)); return [a[0] + dx * x - dz * q, mix(a[1], b[1], t) - long * (1 - v) - sag * v, a[2] + dz * x + dx * q]; }, lay = (t: number, v: number): [number, number] => [t * w, v * long];
      add(name, stuff, nu, nv, (u, v) => at(u, v, 0.012), (_, u, v) => lay(u, v), hangs); if (back) add(name + " back", back, nu, nv, (u, v) => at(1 - u, v, -0.012), (_, u, v) => lay(1 - u, v), hangs), surfaces[surfaces.length - 1].behind = true;
    },
    rug(name, stuff, x, z, wide, long, turn, y = 0.014) {
      const c = Math.cos(turn), s = Math.sin(turn); add(name, stuff, 8, 10, (u, v) => { const px = (u - 0.5) * wide, pz = (0.5 - v) * long; return [x + c * px + s * pz, y + 0.006 * Math.sin(px * 5 + long) * Math.sin(pz * 3.1), z - s * px + c * pz]; }, (_, u, v) => stuff.skin === PAINTED ? [u, v] : [(u - 0.5) * wide, v * long]);
    },
    lamp(at, bright, hangs = 0, stand = false) {
      const k = lamps.length, warm = bright * (0.92 + 0.16 * ((k * 0.618) % 1)); lamps.push({ at, size: 0.05, light: [warm, 0.63 * warm, 0.32 * warm] });
      make.turned("lamp " + k, POT, at[0], at[1] - 0.17, at[2], stand ? [[0.09, 0], [0.085, 0.008], [0.04, 0.02], [0.026, 0.04], [0.03, 0.06], [0.055, 0.085], [0.078, 0.11], [0.085, 0.13], [0.078, 0.144], [0.062, 0.15]] : [[0.004, 0], [0.018, 0.008], [0.014, 0.02], [0.055, 0.034], [0.092, 0.06], [0.108, 0.09], [0.102, 0.118], [0.080, 0.138], [0.074, 0.146], [0.084, 0.155]], { round: 16, fine: 1 });
      if (hangs > 0) for (const e of [0, 1]) add("chain " + k + e, { skin: 3, size: 0.5, tint: [0.09, 0.07, 0.055], shine: 0.2, rough: 0.3 }, 1, Math.max(1, Math.round(hangs / 2)), (u, v) => { const w = (u - 0.5) * 0.016; return [at[0] + (e ? 0 : w), at[1] - 0.05 + hangs * v, at[2] + (e ? w : 0)]; });
    },
  };
  return make;
}

/** For whoever walks: rectangles one may be in (from x0, z0 to x1, z1), and what stands in them (round: x, z, r; four-cornered: x, z, hx, hz, turn). `B` metres one keeps away from all of it. */
export interface Plan { free: readonly (readonly [number, number, number, number])[]; round?: readonly (readonly [number, number, number])[]; boxes?: readonly (readonly [number, number, number, number, number?])[] }
export function keepIn({ free, round = [], boxes = [] }: Plan, B = 0.3): (at: { x: number; z: number }) => void {
  return (at) => {
    for (let n = 0; n < 2; n++) {
      for (const [x, z, r] of round) { const dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6; if (d < r + B) { at.x = x + dx / d * (r + B); at.z = z + dz / d * (r + B); } }
      for (const [x, z, hx, hz, turn = 0] of boxes) { const c = Math.cos(turn), s = Math.sin(turn), dx = at.x - x, dz = at.z - z; let p = c * dx - s * dz, q = s * dx + c * dz; const w = hx + B, d = hz + B; if (Math.abs(p) < w && Math.abs(q) < d) { if (w - Math.abs(p) < d - Math.abs(q)) p = Math.sign(p || 1) * w; else q = Math.sign(q || 1) * d; at.x = x + c * p + s * q; at.z = z - s * p + c * q; } }
      // Into the nearest of the places one may be in.
      let best = Infinity, bx = at.x, bz = at.z; for (const [x0, z0, x1, z1] of free) { const x = clamp(at.x, x0 + B, Math.max(x0 + B, x1 - B)), z = clamp(at.z, z0 + B, Math.max(z0 + B, z1 - B)), d = Math.hypot(x - at.x, z - at.z); if (d < best) { best = d; bx = x; bz = z; } } at.x = bx; at.z = bz;
    }
  };
}

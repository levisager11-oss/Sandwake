// A haven built by somebody with a plan: one tall front, cut into the rock as if with a knife, a gate, a
// straight way to the table, lamps in a line. No cloth, no colour, and hardly anybody.
import { BEARS_LANCE, DRESSED, IRON, type Kit, mix, ROOM, STARES, TURN } from "./kit";
import { person } from "./life";
import { lantern, type P3 } from "./pieces";
import type { Site } from "./site";
import { onFire } from "./warm";

/** One field of a front: how deep it lies behind its plane, what it is of, how much light is behind it. */
interface Field { d: number; stuff?: number; lit?: number; room?: readonly [number, number, number, number] }

/** A front of flat fields at different depths, with sharp edges between them. xs and ys: its lines. The outer
 * lines follow `edge`. Everything lies before or behind the plane z(y). */
function relief(k: Kit, xs: readonly number[], ys: readonly number[], edge: (y: number) => readonly [number, number], z: (y: number) => number, field: (i: number, j: number) => Field, most = 4.2): void {
  const nx = xs.length - 1, ny = ys.length - 1, X = (i: number, y: number): number => { const [a, b] = edge(y); return i === 0 ? a : i === nx ? b : Math.min(b - 0.01 * (nx - i), Math.max(a + 0.01 * i, xs[i])); }, G = k.fine > 1 ? most * 0.6 : most;
  const F: Field[] = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) F.push(field(i, j));
  /** A flat piece between four places, in parts small enough for lamplight. */
  const face = (p: (u: number, v: number) => P3, wide: number, high: number, n: P3, open: (u: number, v: number) => number, f: Field, room = false): void => {
    const nu = Math.max(1, Math.ceil(wide / G)), nv = Math.max(1, Math.ceil(high / G)), first = k.points;
    for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) {
      const u = a / nu, v = b / nv, [x, y, q] = p(u, v);
      if (room && f.room) k.point(x, y, q, n[0], n[1], n[2], x - f.room[0], y - f.room[1], f.room[2], f.room[3], f.lit ?? 0); else k.point(x, y, q, n[0], n[1], n[2], 9, 3, 0, 0, open(u, v));
    }
    for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const o = first + b * (nu + 1) + a; k.quad(o, o + 1, o + nu + 2, o + nu + 1); }
  };
  const sky = (d: number): number => 1 - Math.min(0.72, Math.max(0, d) / 9);
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const f = F[j * nx + i], y0 = ys[j], y1 = ys[j + 1], wide = xs[i + 1] - xs[i], high = y1 - y0, stuff = f.stuff ?? DRESSED;
    k.use(stuff, 0, stuff === ROOM ? Math.abs(Math.sin((f.room?.[0] ?? 0) * 12.9 + (f.room?.[1] ?? 0) * 7.7)) : 0.5);
    // Darker towards a neighbour that stands far before it.
    const near = (q: Field | undefined): number => q && q.stuff !== ROOM ? Math.min(0.42, Math.max(0, f.d - q.d) * 0.16) : 0, l = i > 0 ? near(F[j * nx + i - 1]) : 0, r = i < nx - 1 ? near(F[j * nx + i + 1]) : 0, b = j > 0 ? near(F[(j - 1) * nx + i]) * 0.5 : 0, t = j < ny - 1 ? near(F[(j + 1) * nx + i]) * 1.5 : 0;
    // Between two higher neighbours lies a groove: the narrower and deeper, the darker.
    const over = Math.min(i > 0 ? f.d - F[j * nx + i - 1].d : 0, i < nx - 1 ? f.d - F[j * nx + i + 1].d : 0), groove = over > 0.3 ? wide / (wide + 1.5 * over) : 1;
    face((u, v) => { const y = mix(y0, y1, v); return [mix(X(i, y), X(i + 1, y), u), y, z(y) - f.d]; }, wide, high, [0, 0.03, 1], (u, v) => groove * sky(f.d) * (1 - Math.max(l * (1 - u), r * u, b * (1 - v), t * v)), f, stuff === ROOM);
    // The step to the field on its right, and to the one above it.
    for (const [q, up] of [[i < nx - 1 ? F[j * nx + i + 1] : undefined, false], [j < ny - 1 ? F[(j + 1) * nx + i] : undefined, true]] as const) {
      if (!q || Math.abs(q.d - f.d) < 0.02) continue;
      const deep = Math.abs(q.d - f.d), way = q.d < f.d ? -1 : 1, lead = q.d < f.d ? q : f, S = lead.stuff === IRON || lead.stuff === ROOM ? IRON : DRESSED, far = Math.max(q.d, f.d), nearer = Math.min(q.d, f.d);
      k.use(S, 0, 0.5);
      const open = (a: number): number => sky(mix(nearer, far, a)) * mix(0.92, 0.40, a);
      if (up) { const xa = X(i, y1), xb = X(i + 1, y1); face((u, v) => [mix(xa, xb, u), y1, z(y1) - (way > 0 ? mix(nearer, far, v) : mix(far, nearer, v))], wide, deep, [0, way, 0], (_, v) => open(way > 0 ? v : 1 - v) * (way > 0 ? 1 : 0.6), f); }
      else face((u, v) => { const y = mix(y0, y1, v); return [X(i + 1, y), y, z(y) - (way > 0 ? mix(nearer, far, u) : mix(far, nearer, u))]; }, deep, high, [way, 0, 0], (u) => open(way > 0 ? u : 1 - u), f);
    }
  }
}

/** Straight lines at even distances, with others put between them. */
const lines = (...all: number[]): number[] => [...new Set(all.map((v) => Math.round(v * 100) / 100))].sort((a, b) => a - b).filter((v, i, l) => i === 0 || v - l[i - 1] > 0.05);

/** A slab of dressed stone with all its sides, in pieces small enough for lamplight. */
export function slab(k: Kit, x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, spread = 0, stuff = DRESSED): void {
  const G = k.fine > 1 ? 3 : 4.5, side = (a: P3, b: P3, c: P3, d: P3, n: P3, w: number, h: number, low: number): void => {
    const nu = Math.max(1, Math.ceil(w / G)), nv = Math.max(1, Math.ceil(h / G / 1.6)), first = k.points;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = i / nu, v = j / nv, p = [0, 1, 2].map((q) => mix(mix(a[q], b[q], u), mix(d[q], c[q], u), v)); k.point(p[0], p[1], p[2], n[0], n[1], n[2], 9, 3, 0, 0, mix(low, 0.95, v)); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = first + j * (nu + 1) + i; k.quad(o, o + 1, o + nu + 2, o + nu + 1); }
  };
  k.use(stuff, 0, 0.5);
  const p = spread, X0 = x0 - p, X1 = x1 + p, Z0 = z0 - p, Z1 = z1 + p;
  side([X0, y0, Z1], [X1, y0, Z1], [x1, y1, z1], [x0, y1, z1], [0, 0, 1], x1 - x0, y1 - y0, 0.6); side([X1, y0, Z0], [X0, y0, Z0], [x0, y1, z0], [x1, y1, z0], [0, 0, -1], x1 - x0, y1 - y0, 0.6);
  side([X1, y0, Z1], [X1, y0, Z0], [x1, y1, z0], [x1, y1, z1], [1, 0, 0], z1 - z0, y1 - y0, 0.6); side([X0, y0, Z0], [X0, y0, Z1], [x0, y1, z1], [x0, y1, z0], [-1, 0, 0], z1 - z0, y1 - y0, 0.6);
  side([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0], [0, 1, 0], x1 - x0, z1 - z0, 0.95);
}
/** A thin iron mast with a small steady lamp at its head. */
function needle(k: Kit, x: number, foot: number, z: number, top: number, thick = 0.11): void {
  k.use(IRON, 0, 0.4); k.pole([[x, foot, z], [x, mix(foot, top, 0.6), z], [x, top, z]], [thick * 1.5, thick, thick * 0.55], 6);
  const tiny = k.tiny; k.tiny = true; k.use(IRON, 0, 0.4); k.pole([[x - 0.5, top - 0.6, z], [x + 0.5, top - 0.6, z]], 0.035, 3); k.tiny = tiny;
  lantern(k, x, top + 0.16, z, 0.7, 7, 1.2);
}
/** A mill for the wind that never hurries: thin bows of metal round a mast, like the ribs of a lantern. */
function mill(k: Kit, x: number, foot: number, z: number, top: number, high: number, wide: number, bows: number): void {
  k.use(IRON, 0, 0.4); k.pole([[x, foot, z], [x, top - high, z], [x, top + 0.6, z]], [0.42, 0.26, 0.14], 7);
  const speed = 0.32 + 0.16 * k.roll(), phase = k.roll(), n = k.fine > 1 ? 16 : 11;
  for (const [y0, h, w] of [[top - high, high * 0.60, wide], [top - high * 0.36, high * 0.36, wide * 0.62]]) for (let b = 0; b < bows; b++) {
    const a = b / bows * Math.PI * 2 + (w < wide ? 0.5 : 0), c = Math.cos(a), s = Math.sin(a), first = k.points; k.use(TURN, 0, 0.4);
    // Each blade is a ribbon that bends out and back again, turned a little into the wind.
    for (let i = 0; i <= n; i++) { const t = i / n, r = 0.16 + w * Math.sin(t * Math.PI) ** 0.8, y = y0 + h * t, half = 0.20 + 0.34 * Math.sin(t * Math.PI), lead = 0.35 * Math.sin(t * Math.PI); for (const e of [-1, 1]) k.point(x + c * r - s * (e * half + lead), y, z + s * r + c * (e * half + lead), c, 0.15, s, x, z, speed, phase, 0.95); if (i < n) { const o = first + i * 2; k.quad(o, o + 2, o + 3, o + 1); } }
    if (w === wide) { k.use(TURN, 0, 0.4); const o = k.points, y = y0 + h * 0.5; for (const [r, q] of [[0.1, -0.06], [0.1, 0.06], [w, 0.04], [w, -0.04]]) k.point(x + c * r, y + q, z + s * r, -s, 0, c, x, z, speed, phase, 0.9); k.quad(o, o + 1, o + 2, o + 3); }
  }
}

/** FRAMES round a tall gate; ORGAN: fins and grooves; LINE: one line of light in a bare plane; EYE: rings round a
 * dark disc; TWIN: two towers and a split between them; NICHES: a wall of shelves, a lamp in some of them. */
const FRAMES = 0, ORGAN = 1, LINE = 2, EYE = 3, TWIN = 4, NICHES = 5;

export function* cold(k: Kit, s: Site): Generator<void> {
  const near = onFire(s), room = s.right - s.left, { i: hi, j: hj } = s.haven, narrow = room < 34;
  // Six kinds of front, so that no two neighbours have the same.
  let scheme = (((hi * 2 + hj + 2 + Math.floor(hi / 6) * 3) % 6) + 6) % 6; if (narrow && (scheme === ORGAN || scheme === EYE)) scheme = scheme === ORGAN ? LINE : TWIN;
  const half = Math.min(narrow ? k.between(9, 11) : scheme === ORGAN ? k.between(19, 25) : scheme === NICHES ? k.between(16, 22) : scheme === EYE ? k.between(17, 22) : k.between(14, 21), room / 2 - 2), top = scheme === ORGAN ? k.between(27, 36) : scheme === EYE ? half * 2 + k.between(5, 9) : scheme === NICHES ? k.between(28, 42) : k.between(36, 50), taper = scheme === ORGAN || scheme === NICHES ? 0.02 : scheme === EYE ? 0 : k.between(0.035, 0.075), y0 = -0.5;
  const mid = Math.min(s.right - half - 1, Math.max(s.left + half + 1, k.between(-7, -1)));
  const hw = (y: number): number => half - taper * (y - y0), edge = (y: number): readonly [number, number] => [mid - hw(y), mid + hw(y)];
  // The plane of its front: well inside the rock where that is possible.
  let deep = 0, n = 0; for (let y = 2; y < top * 0.75; y += 4) for (const u of [-0.8, -0.3, 0.3, 0.8]) { deep += Math.max(s.wall(mid + u * hw(y), y), -24); n++; }
  const lean = k.between(0.03, 0.06), plane = deep / n - k.between(2.5, 5) + lean * top * 0.4, z = (y: number): number => plane - lean * (y - y0), cut = (x: number, y: number): boolean => s.wall(x, y) > z(y);
  yield;

  // --- The front.
  const gate = scheme === FRAMES ? { w: k.between(3.1, 4.3), h: k.between(17, 24), x: mid } : scheme === ORGAN ? { w: Math.min(half * 0.42, k.between(5.5, 8)), h: k.between(5.2, 7), x: mid }
    : scheme === EYE ? { w: k.between(1.8, 2.4), h: k.between(5, 6.5), x: mid } : scheme === TWIN ? { w: k.between(1.5, 2.3), h: k.between(9, 13), x: mid + (k.roll() - 0.5) * half * 0.35 } : scheme === NICHES ? { w: k.between(2.2, 3), h: k.between(6, 8), x: mid + (k.roll() - 0.5) * half * 0.6 } : { w: k.between(1.9, 2.6), h: k.between(8, 11), x: mid + (k.chance(0.5) ? 1 : -1) * half * k.between(0.18, 0.38) };
  const slit = (x: number, floor: number, half_: number, high: number, lit: number): Field => ({ d: 0, stuff: ROOM, lit, room: [x, floor, half_, high] });
  if (scheme === FRAMES) {
    // Frames within frames round one tall gate; to both sides rows of slits between ribs.
    const frames = Math.round(k.between(3, 5)), step = k.between(0.9, 1.3), sink = k.between(1.0, 1.6), out = gate.w + frames * step, crown = gate.h + frames * step * 1.15, ribs = Math.max(2, Math.round((hw(top) - out - 1.2) / k.between(2.2, 3.0))), r0 = out + 0.9, r1 = hw(top) - 0.9, pitch = (r1 - r0) / ribs;
    const tiers = Math.round(k.between(2, 4)), th = (top - 5.5 - 3) / tiers, xs = [mid - half, mid + half, gate.x - 0.17, gate.x + 0.17], ys = [y0, top, gate.h, top - 2.6, top - 2.1];
    for (let f = 0; f <= frames; f++) { xs.push(gate.x - gate.w - f * step, gate.x + gate.w + f * step); ys.push(gate.h + f * step * 1.15); }
    for (let r = 0; r < ribs; r++) for (const e of [-1, 1]) { const c = mid + e * (r0 + (r + 0.5) * pitch); xs.push(c - 0.22, c + 0.22, c - pitch * 0.30, c + pitch * 0.30); }
    for (let t = 0; t < tiers; t++) ys.push(3 + t * th, 3 + t * th + th * 0.80, 3 + t * th + th * 0.80 + 0.28, 3 + t * th + 0.9, 3 + (t + 0.8) * th - 0.9);
    const X = lines(...xs), Y = lines(...ys), lit = k.between(0.25, 0.5);
    relief(k, X, Y, edge, z, (i, j) => {
      const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, a = Math.abs(x - gate.x);
      if (a < out && y < crown) {
        const f = Math.max(Math.ceil((a - gate.w) / step), Math.ceil((y - gate.h) / (step * 1.15)));
        // The gate itself: two leaves of iron, not quite shut.
        if (f <= 0) return a < 0.17 && y < gate.h * 0.93 ? { ...slit(gate.x, y0, 3, gate.h, 1), d: sink * (frames + 1) + 5.4 } : { d: sink * (frames + 1) + 5, stuff: IRON };
        return { d: sink * (frames - f + 1) };
      }
      if (y > top - 2.6 && y < top - 2.1) return { d: -0.22, stuff: IRON };
      const e = Math.abs(x - mid), r = Math.floor((e - r0) / pitch), c = r0 + (r + 0.5) * pitch, t = Math.floor((y - 3) / th), v = (y - 3) / th - t;
      if (e < r0 || r >= ribs || t < 0 || t >= tiers) return { d: 0 };
      if (v > 0.80 && v < 0.80 + 0.29 / th) return { d: -0.16, stuff: IRON };
      if (v > 0.80 || Math.abs(e - c) > pitch * 0.30) return { d: 0 };
      if (Math.abs(e - c) < 0.22 && y > 3 + t * th + 0.9 && y < 3 + (t + 0.8) * th - 0.9) return { ...slit(mid + Math.sign(x - mid) * c, 3 + t * th, 1.6, th * 0.8, (r * 7 + t * 3 + Math.floor(lit * 50)) % 5 < 2 ? lit : 0.03), d: 1.15 };
      return { d: 0.75 };
    });
  } else if (scheme === ORGAN) {
    // Tall fins side by side, the grooves between them ending in one long curve; below them a low, wide gate.
    const m = Math.round(k.between(9, 14)) * 2 + 1, pitch = 2 * (hw(top) - 1) / m, fin = pitch * k.between(0.52, 0.66), sink = k.between(1.4, 2.3), low = gate.h + 3.2, bow = k.chance(0.5) ? 1 : -1, xs = [mid - half, mid + half, gate.x - gate.w, gate.x + gate.w], ys = [y0, top, gate.h, low, gate.h + 0.9, gate.h + 1.5];
    const head = (e: number): number => { const t = Math.abs(e - (m - 1) / 2) / ((m - 1) / 2), q = bow > 0 ? 1 - t * t : t * t; return Math.round((low + 6 + (top - low - 9) * (0.25 + 0.75 * q)) / 1.1) * 1.1; };
    for (let i = 0; i < m; i++) { const c = mid + (i - (m - 1) / 2) * pitch, w = (pitch - fin) / 2; xs.push(c - w, c + w); ys.push(head(i)); }
    const X = lines(...xs), Y = lines(...ys), lit = k.between(0.2, 0.4);
    relief(k, X, Y, edge, z, (i, j) => {
      const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, n = Math.round((x - mid) / pitch + (m - 1) / 2), c = mid + (n - (m - 1) / 2) * pitch;
      if (Math.abs(x - gate.x) < gate.w && y < gate.h) return { d: 9, stuff: IRON };
      if (y > gate.h + 0.9 && y < gate.h + 1.5) return { d: -0.3, stuff: IRON };
      if (y > low && n >= 0 && n < m && Math.abs(x - c) < (pitch - fin) / 2 && y < head(n)) return (n * 5) % 3 === 0 ? { ...slit(c, low, 1.4, top - low, lit), d: sink } : { d: sink + 0.4 };
      return { d: y < low ? 0.6 : 0 };
    });
  } else if (scheme === LINE) {
    // A bare plane with one line of light in it from the ground to the top, and a small gate at its foot.
    const line = k.between(0.45, 0.7), side = Math.sign(mid - gate.x) || 1, bandY = k.between(top * 0.45, top * 0.62), rows = Math.round(k.between(3, 6)), xs = [mid - half, mid + half, gate.x - gate.w, gate.x + gate.w, gate.x - line, gate.x + line, gate.x - gate.w - 1.5, gate.x + gate.w + 1.5], ys = [y0, top, gate.h, gate.h + 1.5, top - 3.5], bx0 = gate.x + side * (gate.w + 3.4), bx1 = mid + side * (hw(top) - 2.2);
    xs.push(bx0, bx1); for (let r = 0; r < rows; r++) ys.push(bandY + r * 2.3, bandY + r * 2.3 + 0.75);
    const X = lines(...xs), Y = lines(...ys), lo = Math.min(bx0, bx1), hi = Math.max(bx0, bx1);
    relief(k, X, Y, edge, z, (i, j) => {
      const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, a = Math.abs(x - gate.x);
      if (y < gate.h && a < gate.w) return a < line * 0.5 ? { d: 7.6, stuff: IRON } : { d: 7.2, stuff: IRON };
      if (y < gate.h + 1.5 && a < gate.w + 1.5) return { d: 1.4 };
      if (a < line && y < top - 3.5) return { ...slit(gate.x, gate.h + 1.5, 2.4, top, 0.85), d: 2.2 };
      if (x > lo && x < hi) for (let r = 0; r < rows; r++) if (y > bandY + r * 2.3 && y < bandY + r * 2.3 + 0.75) return { ...slit((lo + hi) / 2, bandY + r * 2.3 - 1.2, (hi - lo) / 2 + 0.5, 2.6, r % 3 === 1 ? 0.30 : 0.03), d: 1.3 };
      return { d: 0 };
    });
  } else if (scheme === TWIN) {
    // Two towers of unequal height, and a split between them that goes far into the mountain. Beams hold them apart.
    const w = gate.w, first = Math.round(top * k.between(0.68, 0.86)), way = k.chance(0.5) ? 1 : -1, beams = Array.from({ length: 5 }, (_, n) => gate.h + 4 + n * (first - gate.h - 7) / 4), xs = [mid - half, mid + half, gate.x - w, gate.x + w, gate.x - w * 0.16, gate.x + w * 0.16, gate.x + way * (w + 1.8), gate.x - way * (w + 1.8)], ys = [y0, top, first, gate.h, gate.h + 1.4, first - 1.2, ...beams, ...beams.map((b) => b + 0.8)];
    const cols = Math.round(k.between(2, 4)), rows = Math.round(k.between(4, 7)), outer = gate.x - way * (w + 1.8), rim_ = mid - way * (hw(top) - 1.8), cw = (rim_ - outer) / cols; for (let c = 0; c < cols; c++) xs.push(outer + (c + 0.38) * cw, outer + (c + 0.62) * cw); for (let r = 0; r < rows; r++) ys.push(8 + r * (top - 14) / rows, 8 + (r + 0.42) * (top - 14) / rows);
    const X = lines(...xs), Y = lines(...ys);
    relief(k, X, Y, edge, z, (i, j) => {
      const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, e = (x - gate.x) * way;
      if (Math.abs(e) < w) {
        if (y > first) return { d: 13 };
        if (beams.some((b) => y > b && y < b + 0.8)) return { d: 1.6, stuff: IRON };
        return Math.abs(e) < w * 0.16 ? { ...slit(gate.x, y0, w, top, 0.7), d: 13.5 } : { d: 13 };
      }
      if (e > 0 && y > first) return { d: 5.2 }; // the lower one ends here
      if (e > 0 && y > first - 1.2) return { d: -0.3, stuff: IRON };
      const q = (x - outer) / cw, r = (y - 8) / ((top - 14) / rows);
      if (e < 0 && q > 0 && q < cols && r > 0 && r < rows && Math.abs(q - Math.floor(q) - 0.5) < 0.12 && r - Math.floor(r) < 0.42) return { ...slit(outer + (Math.floor(q) + 0.5) * cw, 8 + Math.floor(r) * (top - 14) / rows - 1, 1.4, 4, (Math.floor(q) * 3 + Math.floor(r) * 5) % 4 === 0 ? 0.35 : 0.02), d: 1.4 };
      return { d: e > 0 ? 0 : 1.1 };
    });
  } else if (scheme === NICHES) {
    // Shelves and shelves of square niches. In some stands a lamp. Nobody has ever said for whom.
    const n = Math.round((hw(top) * 2 - 2.4) / k.between(3.0, 3.7)), pitch = (hw(top) * 2 - 2.4) / n, rows = Math.floor((top - 5) / pitch), wall = pitch * k.between(0.15, 0.24), xs = [mid - half, mid + half, gate.x - gate.w, gate.x + gate.w, gate.x - gate.w - 0.9, gate.x + gate.w + 0.9], ys = [y0, top, gate.h, gate.h + 0.9], left_ = mid - n / 2 * pitch, low = 2.4;
    for (let i = 0; i < n; i++) xs.push(left_ + i * pitch + wall, left_ + (i + 1) * pitch - wall); for (let r = 0; r < rows; r++) ys.push(low + r * pitch + wall, low + (r + 1) * pitch - wall);
    const X = lines(...xs), Y = lines(...ys), share = k.between(0.10, 0.2), lit = Array.from({ length: n * rows }, () => k.roll() < share);
    relief(k, X, Y, edge, z, (i, j) => {
      const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, a = Math.abs(x - gate.x);
      if (a < gate.w && y < gate.h) return { d: 6.5, stuff: IRON };
      if (a < gate.w + 0.9 && y < gate.h + 0.9) return { d: -0.35, stuff: IRON };
      const u = (x - left_) / pitch, v = (y - low) / pitch, c = Math.floor(u), r = Math.floor(v);
      if (c < 0 || c >= n || r < 0 || r >= rows || Math.abs(u - c - 0.5) * pitch > pitch / 2 - wall || Math.abs(v - r - 0.5) * pitch > pitch / 2 - wall || (Math.abs(left_ + (c + 0.5) * pitch - gate.x) < gate.w + 0.9 + pitch / 2 && low + r * pitch < gate.h + 1)) return { d: 0 };
      return { d: pitch * 0.62 };
    });
    for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) { const x = left_ + (c + 0.5) * pitch, y = low + r * pitch + wall; if (lit[r * n + c] && !(Math.abs(x - gate.x) < gate.w + 0.9 + pitch / 2 && y < gate.h + 1.5)) lantern(k, x, y + 0.5, z(y) - pitch * 0.34, 0.75, 3.2, 1.7); }
  } else {
    // A dark sun: rings that step back towards a black disc, and round its rim a thin line of light.
    const R = Math.min(half - 2.2, (top - gate.h - 5) / 2), cy = top - R - 2.6, rings = Math.round(k.between(4, 7)), core = R * k.between(0.26, 0.38), step = k.between(0.9, 1.5), S = k.fine > 1 ? 72 : 44;
    const xs = [mid - half, mid + half, mid - R, mid + R, gate.x - gate.w, gate.x + gate.w, gate.x - gate.w - 0.8, gate.x + gate.w + 0.8], ys = [y0, top, gate.h, gate.h + 0.8, cy - R, cy + R], X = lines(...xs), Y = lines(...ys);
    relief(k, X, Y, edge, z, (i, j) => { const x = (X[i] + X[i + 1]) / 2, y = (Y[j] + Y[j + 1]) / 2, a = Math.abs(x - gate.x); return a < gate.w && y < gate.h ? { d: 7, stuff: IRON } : a < gate.w + 0.8 && y < gate.h + 0.8 ? { d: -0.3, stuff: IRON } : { d: Math.abs(x - mid) < R && Math.abs(y - cy) < R ? 30 : 0 }; });
    /** A place at an angle and a distance from the middle of the disc, so and so deep behind the front. */
    const at = (g: number, r: number, d: number, p: { x: number; y: number; z: number }): void => { p.x = mid + Math.sin(g) * r; p.y = cy + Math.cos(g) * r; p.z = z(p.y) - d; };
    k.use(DRESSED, 0, 0.5);
    // From the square to the first circle.
    k.sheet(S, 1, (u, v, p) => { const g = (u - 0.5) * Math.PI * 2 * 0.99999, c = Math.max(Math.abs(Math.sin(g)), Math.abs(Math.cos(g))); at(g, v > 0.5 ? R / c : R * 0.97, 0, p); p.a = 9; p.b = 3; p.open = 1; });
    let r0 = R * 0.97, d = 0; const wide = (r0 - core) / rings;
    for (let q = 0; q < rings; q++) {
      const r1 = r0 - wide, a = d, b = d + step; k.use(q % 3 === 1 ? IRON : DRESSED, 0, 0.5);
      // Down into it, then inwards on the next ring.
      k.sheet(S, 1, (u, v, p) => { at((u - 0.5) * Math.PI * 2, r0, v > 0.5 ? a : b, p); p.a = 9; p.b = 3; p.open = mix(0.42, 0.85, v) * (1 - 0.08 * q); });
      k.use(DRESSED, 0, 0.5); const base = r0; k.sheet(S, 1, (u, v, p) => { at((u - 0.5) * Math.PI * 2, v > 0.5 ? base : r1, b, p); p.a = 9; p.b = 3; p.open = mix(0.9, 0.5, v) * (1 - 0.08 * q); });
      r0 = r1; d = b;
    }
    // The disc itself lies far behind the last ring.
    const deep_ = d + 5; k.use(DRESSED, 0, 0.5); k.sheet(S, 2, (u, v, p) => { at((u - 0.5) * Math.PI * 2, core, mix(deep_, d, v), p); p.a = 9; p.b = 3; p.open = mix(0.12, 0.5, v); });
    k.use(IRON, 0, 0.5); k.sheet(S >> 1, 1, (u, v, p) => { at((u - 0.5) * Math.PI * 2, v > 0.5 ? core : 0.01, deep_, p); p.a = 9; p.b = 3; p.open = 0.22; });
    k.use(ROOM, 0, 0.5); {
      const o = k.points;
      for (let i = 0; i <= S; i++) for (const r of [core * 0.885, core * 0.955]) { const g = i / S * Math.PI * 2, x = Math.sin(g) * r, y = Math.cos(g) * r; k.point(mid + x, cy + y, z(cy + y) - deep_ + 0.14, 0, 0.03, 1, 0, 10, 2.2, 20, 1); }
      for (let i = 0; i < S; i++) { const q = o + i * 2; k.corner(q, q + 2, q + 1); k.corner(q + 2, q + 3, q + 1); }
    }
    k.lamp(mid, cy, z(cy) - deep_ + 2.0, 0.55, core * 1.5, 0);
    for (let q = 0; q < rings; q++) for (const g of [-0.75, 0.75]) { const r = R * 0.97 - wide * (q + 0.5), p = { x: 0, y: 0, z: 0 }; at(Math.PI + g, r, step * (q + 1) - 0.25, p); if (q % 2 === 0) lantern(k, p.x, p.y + 0.35, p.z, 0.5, 4, 1.1); }
  }
  yield;
  // --- Its edges: walls of the cut where the rock stands before it, its own sides where it stands out.
  const rim = (x: number, y: number): number => cut(x, y) ? s.wall(x, y) + 0.34 : s.wall(x, y) - 1.2, nv = Math.round(top / 2.2);
  for (const e of [0, 1]) { k.use(DRESSED, 0, 0.5); k.sheet(3, nv, (u, v, p) => { const y = mix(y0 - 0.3, top, v), x = edge(y)[e], t = e ? u : 1 - u; p.x = x; p.y = y; p.z = mix(z(y), rim(x, y), t); p.a = 9; p.b = 3; p.open = cut(x, y) ? 0.45 + 0.4 * t : 0.85 - 0.3 * t; }); }
  k.use(DRESSED, 0, 0.5); k.sheet(Math.round(half), 3, (u, v, p) => { const [a, b] = edge(top), x = mix(a, b, u); p.x = x; p.y = top; p.z = mix(z(top), rim(x, top), v); p.a = 9; p.b = 3; p.open = cut(x, top) ? 0.35 + 0.3 * v : 0.95; });
  k.hole(Math.round(half * 1.3), nv, (u, v, p) => { const y = mix(y0 - 0.4, top, v), [a, b] = edge(y); p.x = mix(a, b, u); p.y = y; p.z = s.lid(p.x, y, Math.min(u * (b - a), (1 - u) * (b - a), top - y)); });
  k.cut.push((x, y) => y > y0 - 2 && y < top + 0.5 && Math.abs(x - mid) < hw(y) + 0.5);
  yield;

  // --- The court before it, and the way to the table.
  let front = -1e9, low = 0; const wide = half + k.between(2.5, 6);
  for (let x = mid - wide; x <= mid + wide; x += 3) front = Math.max(front, s.wall(x, y0));
  const court = Math.min(front + k.between(9, 14), s.far - 62);
  for (let x = mid - wide; x <= mid + wide; x += 4) low = Math.min(low, s.ground(x, court + 1));
  slab(k, mid - wide, mid + wide, low - 2.5, y0, z(0) - 1, court, 0.7);
  k.built.push((x, y, q) => Math.abs(x - mid) < wide + 0.4 && q < court + 0.4 && y < 1);
  // (Inside the cut the court runs on to the front.)
  k.hole(Math.round(half), 1, (u, v, p) => { p.x = mix(mid - half, mid + half, u); p.y = y0 - 0.5 * (1 - v); p.z = s.lid(p.x, y0, Math.min(u, 1 - u) * half * 2); });
  const wx = 2.4, tz = s.far - 30.2, cx = gate.x, long = tz - court, piers = Math.max(2, Math.round(long / k.between(13, 18)));
  // It runs from the gate to the table without a bend, whatever stands in between.
  const at = (q: number): number => cx * (1 - (q - court) / long);
  const down = (q: number): number => s.deck * (q - court) / long, bend = Math.atan2(-cx, long), tip = Math.atan2(-s.deck, long), G = Math.ceil(long / 3.5);
  k.use(DRESSED, 0, 0.5);
  for (const [xa, xb, ya, yb] of [[-wx, wx, 0, 0], [wx, wx, 0, -1.5], [-wx, -wx, -1.5, 0]] as const) k.sheet(ya === yb ? 2 : 1, G, (u, v, p) => { const q = mix(tz, court - 0.2, v), y = mix(ya, yb, ya === yb ? 0 : u); p.x = at(q) + mix(xa, xb, u); p.y = -0.12 + y + down(q); p.z = q; p.a = 9; p.b = 3; p.open = 0.92; });
  for (const e of [-1, 1]) { k.use(DRESSED, 0, 0.5); k.box(at((court + tz) / 2) + e * (wx - 0.17), 0.06 + s.deck / 2, (court + tz) / 2, 0.17, 0.20, long / 2 / Math.cos(bend) / Math.cos(tip), bend, tip); }
  for (let i = 1; i < piers; i++) { const q = court + long * i / piers, x = at(q), foot = Math.min(s.ground(x, q), s.ground(x - 3, q), s.ground(x + 3, q)) - 2; slab(k, x - wx * 0.86, x + wx * 0.86, foot, down(q) - 1.3, q - 0.9, q + 0.9, (down(q) - 1.3 - foot) * 0.035); }
  yield;
  for (let i = 0; i <= piers; i++) { const q = Math.min(court + long * i / piers, tz - 1), x = at(q); for (const e of [-1, 1]) { k.use(IRON, 0, 0.4); k.pole([[x + e * (wx - 0.17), down(q) + 0.1, q], [x + e * (wx - 0.17), down(q) + 1.25, q]], 0.06, 5); lantern(k, x + e * (wx - 0.17), down(q) + 1.4, q, 0.8, 6, 1.1); } }

  // Light that grazes the front from below, so that at night one sees how high it is.
  for (const e of [-0.86, -0.5, 0.5, 0.86]) k.lamp(mid + e * half, y0 + 1.2, z(1) + 2.4, 0.8, 14, 0);
  k.lamp(gate.x, y0 + 2.5, z(2) + 0.9, 0.9, 10, 0); if (scheme === FRAMES) k.lamp(gate.x, y0 + gate.h * 0.55, z(8) - 0.8, 1.2, 9, 0);

  // --- Masts in one line, all of one height; it opens towards the wall. And mills.
  const side = k.chance(0.5) ? 1 : -1, masts = Math.round(k.between(5, 9)), height = k.between(11, 17), off = k.between(9, 13), spread_ = k.between(12, 22);
  for (let i = 0; i < masts; i++) { const q = court + 4 + (s.far - 44 - court) * i / (masts - 1), t = i / (masts - 1), x = cx * (1 - (q - court) / long) + side * (off + spread_ * (1 - t)); needle(k, x, s.ground(x, q) - 1, q, height); }
  const mills = Math.round(k.between(2, 4));
  for (let i = 0; i < mills; i++) { const e = i % 2 ? 1 : -1, x = mid + e * (wide + k.between(4, 7) + (i >> 1) * 9), q = Math.max(s.wall(x, 4), s.wall(x, 16), s.most(x, 20, 4, 8)) + k.between(5, 8); if (Math.abs(x) < 54 && q < s.far - 50) mill(k, x, s.ground(x, q) - 1.5, q, k.between(22, 30), k.between(13, 17), k.between(2.6, 3.6), k.chance(0.5) ? 3 : 4); }
  yield;
  // Struts of iron from the court up to the front.
  if (!narrow) for (const e of [-1, 1]) for (const t of [0.72, 0.94]) { const x = mid + e * hw(12) * t, y = k.between(10, 14); k.use(IRON, 0, 0.4); k.pole([[x, y0 - 0.2, z(0) + 5.5], [x, y, z(y) - 0.2]], 0.16, 6); }
  // Two stones at the end of the way, and lamps where one steps down.
  for (const e of [-1, 1]) if (!near(e * (wx + 1), tz + 1.4)) { slab(k, e * (wx + 1) - 0.45, e * (wx + 1) + 0.45, s.deck - 1, s.deck + 4.6, tz + 0.7, tz + 2.1, 0.12); lantern(k, e * (wx + 0.4), s.deck + 3.6, tz + 1.4, 0.9, 8, 1.2); }
  // Somebody stands there. They do not move.
  person(k, k.between(-1, 1), s.deck, tz + 3.4, STARES, 0); k.people[k.people.length - 1].dye = 4; k.people[k.people.length - 1].size = 1.12;
  if (k.chance(0.6)) { const q = court - 3; person(k, cx + k.between(3, 5), y0, q, STARES, 0); k.people[k.people.length - 1].dye = 4; k.people[k.people.length - 1].size = 1.1; }
  // Two guards before the stones, a lance with a white light in the hand. Two more stand at the gate.
  k.aside(() => {
    const foot = Math.max(z(0) + 1.6, s.most(gate.x, 2, 4, 4) + 1.2);
    for (const [x, y, q] of [[wx + 1.7, s.deck, tz + 2.6], [-wx - 1.7, s.deck, tz + 2.6], [gate.x - gate.w - 1.3, y0, foot], [gate.x + gate.w + 1.3, y0, foot]] as const) {
      if (y === s.deck && near(x, q)) continue;
      person(k, x, y, q, STARES, 0); Object.assign(k.people[k.people.length - 1], { dye: 4, size: 1.12, bears: BEARS_LANCE });
    }
  });
}

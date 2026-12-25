// The pieces havens are put together from: walls with openings, stairs, parapets, ropes and masts, and
// all the things people keep on their terraces.
import { CLAY, CLOTH, clamp, Kit, LAMP, LINEN, mix, ROOM, SACK, smooth, TAU, WOOD } from "./kit";

export type P3 = readonly [number, number, number];
/** How far a wall stands out at a place. */
export type Depth = (x: number, y: number) => number;
export interface Opening {
  /** Middle, sill (as high as the floor: a door), width and height. */
  x: number; y: number; w: number; h: number;
  kind: "arch" | "round" | "square";
  /** Thickness of the wall there, and how bright the room behind it is (0 to 1). */
  deep: number; lit: number;
  /** Nothing closes it at the back: something else is built there. */
  empty?: boolean;
  /** The room is this much wider than the opening on both sides, and so high. */
  room?: number; high?: number;
  /** How black the wall over it is, 0 to 1; otherwise the dice tell. */
  soot?: number;
}
export interface Look { floor: number; paint: number; soot?: number; sky?: number }

/** The outline of an opening: from its lower left up and over to the lower right, or all round against the clock. */
function outline(k: Kit, o: Opening, n: number): { at: [number, number][]; closed: boolean } {
  const at: [number, number][] = [], a = o.w / 2, wob = k.roll() * 20;
  if (o.kind === "arch") {
    const spring = Math.max(0.15 * o.h, o.h - a * 1.02), side = Math.max(1, Math.round(n * 0.18)), arc = n - side * 2;
    for (let i = 0; i < side; i++) at.push([-a * (1 + 0.03 * Math.sin(i * 3 + wob)), spring * i / side]);
    for (let i = 0; i <= arc; i++) { const g = Math.PI * (1 - i / arc); at.push([Math.cos(g) * a * (1 + 0.025 * Math.sin(g * 3 + wob)), spring + Math.sin(g) * (o.h - spring) * (1 + 0.03 * Math.sin(g * 5 + wob))]); }
    for (let i = side - 1; i >= 0; i--) at.push([a * (1 + 0.03 * Math.sin(i * 2.6 + wob)), spring * i / side]);
    return { at, closed: false };
  }
  const p = o.kind === "round" ? 1 : 0.42;
  for (let i = 0; i < n; i++) {
    const g = -Math.PI / 2 - i / n * TAU + (o.kind === "square" ? Math.PI / n : 0), c = Math.cos(g), s = Math.sin(g), w = 1 + 0.035 * Math.sin(g * 2 + wob) + 0.02 * Math.sin(g * 5 + wob);
    at.push([Math.sign(c) * Math.abs(c) ** p * a * w, o.h / 2 + Math.sign(s) * Math.abs(s) ** p * o.h / 2 * w]);
  }
  at.push(at[0]);
  return { at, closed: true };
}

const openAt = (l: Look, y: number): number => (l.sky ?? 1) * (0.60 + 0.40 * smooth(0, 2.4, y - l.floor));

/** A point on a wall that faces z, tilted by the wall's own shape. */
function onWall(k: Kit, F: Depth, x: number, y: number, rim: number, l: Look, tx = 0, ty = 0, soot = 0, out = 0): number {
  const e = 0.3, gx = (F(x + e, y) - F(x - e, y)) / (2 * e), gy = (F(x, y + e) - F(x, y - e)) / (2 * e);
  return k.point(x, y, F(x, y) + out, -gx + tx, -gy + ty, 1, rim, y - l.floor, clamp((l.soot ?? 0) + soot, 0, 1), l.paint, openAt(l, y));
}

/** A piece of wall between x0 and x1, y0 and y1, with an opening in it or without. */
export function cell(k: Kit, F: Depth, x0: number, x1: number, y0: number, y1: number, o: Opening | null, l: Look): void {
  if (!o) {
    const nu = Math.max(1, Math.round((x1 - x0) / (k.fine > 1 ? 1 : 1.6))), nv = Math.max(1, Math.round((y1 - y0) / (k.fine > 1 ? 1.2 : 2))), first = k.points;
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) onWall(k, F, mix(x0, x1, i / nu), mix(y0, y1, j / nv), 9, l);
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i; k.quad(a, a + 1, a + nu + 2, a + nu + 1); }
    return;
  }
  const n = Math.max(8, Math.round((k.fine > 1 ? 20 : k.fine > 0 ? 13 : 9) * (o.w > 2.6 ? 1.35 : 1))), { at, closed } = outline(k, o, n), m = at.length, cx = o.x, cy = closed ? o.h / 2 : o.h * 0.45;
  // Where the wall round the opening ends: straight outwards, and the corners at whatever comes nearest to them.
  const rim = at.map(([px, py]): [number, number] => {
    const dx = px, dy = py - cy, wx = dx > 0 ? x1 - cx : x0 - cx, wy = dy > 0 ? y1 - o.y - cy : y0 - o.y - cy, t = Math.min(Math.abs(dx) < 1e-5 ? 1e9 : wx / dx, Math.abs(dy) < 1e-5 ? 1e9 : wy / dy);
    return [cx + dx * t, o.y + cy + dy * t];
  });
  if (!closed) { rim[0] = [x0, y0]; rim[m - 1] = [x1, y0]; }
  for (const [qx, qy] of closed ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]] : [[x0, y1], [x1, y1]]) {
    let best = 1, least = Infinity;
    for (let i = closed ? 0 : 1; i < m - 1; i++) { const d = Math.hypot(rim[i][0] - qx, rim[i][1] - qy); if (d < least) { least = d; best = i; } }
    rim[best] = [qx, qy]; if (closed && best === 0) rim[m - 1] = [qx, qy];
  }
  const first = k.points, stuff = k.stuff, dye = k.dye, d = k.dice, sooty = o.soot ?? (!closed || o.lit > 0.5 ? 1 : 0.4) * (0.08 + 0.42 * k.roll() ** 2);
  // Four rows: the edge of the opening, a hand's breadth out, half way, and the rim of the piece.
  const rows = [0, 1, 2, 3];
  for (const r of rows) for (let i = 0; i < m; i++) {
    const px = cx + at[i][0], py = o.y + at[i][1], [qx, qy] = rim[i], far = Math.hypot(qx - px, qy - py) || 1e-3, t = r === 0 ? 0 : r === 1 ? Math.min(0.3, 0.34 / far) : r === 2 ? Math.max(0.4, Math.min(0.72, 0.9 / far)) : 1;
    const x = mix(px, qx, t), y = mix(py, qy, t), tilt = r === 0 ? -0.75 : 0, ox = (px - cx) / (o.w / 2), oy = (at[i][1] - cy) / (o.h / 2);
    // Smoke has blackened the wall over the opening.
    const above = smooth(0.35, 1, oy) * [1, 0.9, 0.5, 0.12][r];
    onWall(k, F, x, y, far * t, l, ox * tilt, oy * tilt, above * sooty, r === 0 ? -0.05 : 0);
  }
  for (let r = 0; r < 3; r++) for (let i = 0; i < m - 1; i++) { const a = first + r * m + i; k.quad(a, a + 1, a + m + 1, a + m); }
  // The wall under a sill that lies higher than the piece begins.
  if (!closed && o.y > y0 + 0.02) { const a = onWall(k, F, x0, y0, 2, l); onWall(k, F, x1, y0, 2, l); onWall(k, F, cx + o.w / 2, o.y, 0.6, l); onWall(k, F, cx - o.w / 2, o.y, 0.6, l); k.quad(a, a + 1, a + 2, a + 3); }
  // The thickness of the wall.
  const inside = k.points;
  for (let r = 0; r < 2; r++) for (let i = 0; i < m; i++) {
    const [ax, ay] = at[Math.max(0, i - 1)], [bx, by] = at[Math.min(m - 1, i + 1)], x = cx + at[i][0] * (r ? 0.97 : 1), y = o.y + (closed ? cy + (at[i][1] - cy) * (r ? 0.97 : 1) : at[i][1]);
    k.point(x, y, F(x, y) - 0.05 - r * o.deep, by - ay, ax - bx, 0.2, 9, y - l.floor, sooty * 0.5 * r, l.paint, r ? 0.22 : 0.65);
  }
  for (let i = 0; i < m - 1; i++) { const a = inside + i; k.quad(a, a + m, a + m + 1, a + 1); }
  if (!closed || o.y < l.floor + 0.05) {
    // The worn sill.
    const a = k.points, w = o.w / 2;
    for (const [x, r] of [[-w, 0], [w, 0], [w, 1], [-w, 1]]) k.point(cx + x, o.y + 0.03 - 0.02 * r, F(cx + x, o.y) + 0.05 - r * o.deep, 0, 1, 0, 9, 0.2, 0, l.paint, 0.5 - 0.3 * r);
    k.quad(a, a + 1, a + 2, a + 3);
  }
  if (!o.empty) {
    // The room behind it.
    k.use(ROOM, 0);
    const c = k.points, half = o.w / 2 + (o.room ?? 0.5 + k.roll()), high = o.high ?? Math.max(o.y - l.floor + o.h + 0.5, 3), z = F(cx, o.y + cy) - 0.05 - o.deep;
    // (All of it faces the same way: the room is one box.)
    const gx = F(cx + 0.4, o.y + cy) - F(cx - 0.4, o.y + cy), nx = -gx / 0.8;
    k.point(cx, o.y + cy, z, nx, 0, 1, 0, o.y + cy - l.floor, half, high, o.lit);
    for (let i = 0; i < m; i++) { const x = cx + at[i][0] * 0.985, y = o.y + at[i][1]; k.point(x, y, F(x, y) - 0.05 - o.deep, nx, 0, 1, at[i][0], y - l.floor, half, high, o.lit); }
    for (let i = 0; i < m - 1; i++) k.corner(c, c + 2 + i, c + 1 + i);
    if (!closed) k.corner(c, c + 1, c + m);
    if (o.lit > 0.25) k.lamp(cx, o.y + o.h * 0.55, z + o.deep + 0.7, 0.75 * o.lit * Math.min(2, Math.sqrt(o.w * o.h) * 0.62), 3.2 + o.w * 0.8, 0.45 * Math.min(1.6, o.w * o.h * 0.4));
  }
  k.stuff = stuff; k.dye = dye; k.dice = d;
}

/** Steps from one place up to another; they are `wide` (measured to the left and right of that line), and
 * solid down to `floor`. `miss`: those that have broken off. */
export function flight(k: Kit, a: P3, b: P3, wide: number, floor: (x: number, z: number) => number, l: Look, miss: (t: number) => boolean = () => false): void {
  const high = b[1] - a[1], n = Math.max(2, Math.round(high / (k.fine > 1 ? 0.21 : k.fine > 0 ? 0.27 : 0.4))), dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 1, ux = dx / run, uz = dz / run, sx = -uz * wide / 2, sz = ux * wide / 2;
  for (let i = 0; i < n; i++) {
    if (miss(i / n)) continue;
    const t0 = i / n, t1 = (i + 1) / n, y = a[1] + high * t1 + (k.shake() - 0.5) * 0.05, y0 = a[1] + high * t0 - 0.1, worn = 0.05 * k.shake(), x0 = a[0] + dx * t0, z0 = a[2] + dz * t0, x1 = a[0] + dx * t1, z1 = a[2] + dz * t1, sky = l.sky ?? 1;
    const put = (x: number, yy: number, z: number, nx: number, ny: number, nz: number, up: number, open: number): number => k.point(x, yy, z, nx, ny, nz, 9, up, l.soot ?? 0, l.paint * 0.4, open * sky);
    // The step one stands on, the one before one's feet, and both sides.
    let o = put(x0 - sx, y - worn, z0 - sz, -ux * 0.1, 1, -uz * 0.1, 1.2, 0.95); put(x0 + sx, y - worn, z0 + sz, -ux * 0.1, 1, -uz * 0.1, 1.2, 0.95); put(x1 + sx, y, z1 + sz, 0, 1, 0, 0.4, 0.75); put(x1 - sx, y, z1 - sz, 0, 1, 0, 0.4, 0.75);
    k.quad(o, o + 1, o + 2, o + 3);
    o = put(x0 - sx, y0, z0 - sz, -ux, 0, -uz, 0.3, 0.6); put(x0 + sx, y0, z0 + sz, -ux, 0, -uz, 0.3, 0.6); put(x0 + sx, y - worn, z0 + sz, -ux, 0, -uz, 1, 0.9); put(x0 - sx, y - worn, z0 - sz, -ux, 0, -uz, 1, 0.9);
    k.quad(o, o + 1, o + 2, o + 3);
    for (const e of [-1, 1]) {
      const ex = sx * e, ez = sz * e, f0 = Math.min(y0, floor(x0 + ex, z0 + ez)) - 0.2, f1 = Math.min(y0, floor(x1 + ex, z1 + ez)) - 0.2, m = Math.hypot(ex, ez), nx = ex / m, nz = ez / m;
      o = put(x0 + ex, f0, z0 + ez, nx, 0, nz, 0, 0.55); put(x1 + ex, f1, z1 + ez, nx, 0, nz, 0, 0.55); put(x1 + ex, y, z1 + ez, nx, 0, nz, y - f1, 0.95); put(x0 + ex, y - worn, z0 + ez, nx, 0, nz, y - f0, 0.95);
      if (e > 0) k.quad(o, o + 1, o + 2, o + 3); else k.quad(o, o + 3, o + 2, o + 1);
    }
  }
}

// --- Cloth --------------------------------------------------------------------------------------
/** A cloth between four places: a and b its upper corners as seen from its front, d and c the lower ones.
 * It sags in the middle by `sag` along the way it faces and down; `loose`: how far the wind moves it (m), at
 * its upper and at its lower edge. */
export function cloth(k: Kit, a: P3, b: P3, c: P3, d: P3, dye: number, sag: number, loose: readonly [number, number], nu = 6, nv = 6): void {
  k.use(CLOTH, dye);
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), long = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), phase = k.roll();
  k.sheet(nu, nv, (u, v, p) => {
    const w = 1 - v, hang = 4 * u * (1 - u) * 4 * w * (1 - w), side = 4 * u * (1 - u);
    p.x = mix(mix(a[0], b[0], u), mix(d[0], c[0], u), w); p.z = mix(mix(a[2], b[2], u), mix(d[2], c[2], u), w);
    p.y = mix(mix(a[1], b[1], u), mix(d[1], c[1], u), w) - sag * (hang * 0.7 + 0.18 * side) + 0.05 * Math.sin(u * 19 + phase * 9) * (1 - w);
    p.a = u * wide; p.b = v * long; p.c = mix(loose[0], loose[1], w * w) * (0.5 + 0.5 * side + (w > 0.5 ? 0.3 : 0)); p.d = phase + (loose[1] < 0.3 ? 2 : 0); p.open = 0.95;
  });
}
/** A long cloth that hangs down a wall and lies against it where the wall stands out. */
export function banner(k: Kit, x: number, y: number, z: number, wide: number, long: number, dye: number, wall: (x: number, y: number) => number, loose = 0.8): void {
  k.use(CLOTH, dye);
  const phase = k.roll(), nv = Math.max(6, Math.round(long / (k.fine > 1 ? 1 : 1.7))), nu = k.fine > 1 ? 6 : 4, out = new Float32Array(nv + 1);
  // It hangs straight down from its beam until the wall pushes it out.
  let at = z; for (let j = 0; j <= nv; j++) { at = Math.max(at - 0.35 * long / nv, wall(x, y - j / nv * long) + 0.35, j ? -1e9 : z); out[j] = at; }
  k.sheet(nu, nv, (u, v, p) => {
    const w = 1 - v, j = Math.round(w * nv), narrow = 1 - 0.13 * Math.sin(Math.min(1, w * 1.3) * Math.PI) * (0.7 + 0.3 * Math.sin(phase * 40));
    p.x = x + (u - 0.5) * wide * narrow; p.y = y - w * long - 0.10 * Math.abs(Math.sin(u * Math.PI * 3)) * (1 - w) + w * (0.22 * Math.sin(u * 7 + phase * 30) + (phase - 0.5) * (u - 0.5) * 1.2); p.z = out[j] + 0.16 * Math.sin(u * 9 + phase * 20) * (0.4 + 0.6 * w);
    p.a = u * wide; p.b = v * long; p.c = loose * w * (0.35 + 0.65 * w); p.d = phase; p.open = 0.9;
  });
}

/** Notes a place where a bird may sit. */
export function perch(k: Kit, x: number, y: number, z: number): void { k.aside(() => { k.perches.push({ x, y, z, size: k.between(1.25, 1.75), dice: k.roll() }); }); }
/** Chooses those who are at home: as many as there may be, some of them side by side. */
export function settle(k: Kit, most: number): void {
  k.aside(() => {
    const all = k.perches, kept: typeof all[number][] = [];
    while (all.length && kept.length < most) { const i = Math.floor(k.roll() * all.length); kept.push(...all.splice(i, 1 + Math.floor(k.roll() * 3))); }
    all.length = 0; all.push(...kept.slice(0, most));
  });
}

/** A line with small flags, and lamps between them if there are any. */
export function flags(k: Kit, a: P3, b: P3, sag: number, every: number, dyes: readonly number[], lamps = 0): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), line = k.hang(a, b, sag, Math.max(6, Math.round(long / 6)));
  k.use(WOOD, 0); k.rope(line, 0.022, long * 0.004);
  for (let i = 1; i < 14; i++) { const t = (i + 0.4) / 15; perch(k, mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t) + 0.03, mix(a[2], b[2], t)); }
  const n = Math.floor(long / every), dx = (b[0] - a[0]) / long, dz = (b[2] - a[2]) / long, tiny = k.tiny;
  k.tiny = true;
  for (let i = 1; i < n; i++) {
    const t = (i + 0.3 * (k.roll() - 0.5)) / n, x = mix(a[0], b[0], t), y = mix(a[1], b[1], t) - sag * 4 * t * (1 - t), z = mix(a[2], b[2], t);
    if (lamps && i % lamps === 0) { lantern(k, x, y - 0.22, z, 0.55, 6, 0.95); continue; }
    if (k.chance(0.08)) continue;
    const w = 0.26 + 0.14 * k.roll(), h = 0.7 + 0.5 * k.roll(), ph = k.roll(); k.use(CLOTH, k.pick(dyes));
    const f = k.points, nx = -dz, nz = dx;
    for (const [e, q] of [[-w, 0], [w, 0], [0.5 * w, 0.6], [-0.5 * w, 0.6], [0, 1]]) k.point(x + dx * e, y - q * h, z + dz * e, nx, 0, nz, e, q * h, q * 0.75, ph, 1);
    k.quad(f, f + 3, f + 2, f + 1); k.corner(f + 3, f + 4, f + 2);
  }
  k.tiny = tiny;
}

// --- Things --------------------------------------------------------------------------------------
/** A small lamp: oiled skin over ribs, a lid of iron, and its light. The smallest are only a spark on a line. */
export function lantern(k: Kit, x: number, y: number, z: number, power = 1, reach = 6, size = 1): void {
  k.use(LAMP, 0);
  if (size < 0.99) {
    const r = 0.10 * size, h = 0.17 * size, f = k.points;
    k.point(x, y + h, z, 0, 1, 0);
    for (let i = 0; i < 4; i++) { const a = -i / 4 * TAU; k.point(x + Math.cos(a) * r, y, z + Math.sin(a) * r, Math.cos(a), 0, Math.sin(a)); }
    k.point(x, y - h, z, 0, -1, 0);
    for (let i = 0; i < 4; i++) { const a = f + 1 + i, b = f + 1 + (i + 1) % 4; k.corner(f, a, b); k.corner(f + 5, b, a); }
  } else {
    // A long pod of skin, drawn together at both ends.
    k.turned(x, y - 0.24 * size, z, ([[0.012, 0], [0.066, 0.06], [0.088, 0.17], [0.072, 0.31], [0.028, 0.43]] as const).map(([r, h]) => [r * size, h * size] as const), k.fine > 1 ? 8 : 5, 1);
    if (k.fine > 1) { k.use(WOOD, 0); k.turned(x, y + 0.17 * size, z, ([[0.040, 0], [0.036, 0.04], [0.008, 0.05], [0.006, 0.16]] as const).map(([r, h]) => [r * size, h * size] as const), 6, 0.9); }
  }
  k.lamp(x, y - 0.1, z, power, reach, power);
}
const JARS: readonly (readonly (readonly [number, number])[])[] = [
  [[0.14, 0], [0.30, 0.22], [0.36, 0.48], [0.29, 0.76], [0.14, 0.90], [0.19, 0.99], [0.02, 0.96]],
  [[0.17, 0], [0.25, 0.30], [0.27, 0.72], [0.19, 1.05], [0.11, 1.20], [0.15, 1.30], [0.02, 1.27]],
  [[0.24, 0], [0.42, 0.20], [0.46, 0.42], [0.38, 0.60], [0.28, 0.66], [0.02, 0.62]],
];
export function jar(k: Kit, x: number, y: number, z: number, size = 1): void { k.use(CLAY, 0); const form = JARS[Math.floor(k.roll() * 3)]; k.turned(x, y - 0.03, z, (k.fine > 1 ? form : form.slice(0, -1)).map(([r, h]) => [r * size, h * size] as const), k.fine > 1 ? 9 : 6); }
/** Jars, sacks and boxes, as they stand about. */
export function heap(k: Kit, x: number, y: number, z: number, n: number, wide = 1.4): void {
  const tiny = k.tiny; k.tiny = true;
  for (let i = 0; i < n; i++) {
    const px = x + (k.roll() - 0.5) * wide * 2, pz = z + (k.roll() - 0.5) * wide * 0.8, what = k.roll();
    if (what < 0.55) jar(k, px, y, pz, 0.7 + 0.6 * k.roll());
    else if (what < 0.8) { k.use(SACK, k.pick([LINEN, 2, 7])); const r = 0.28 + 0.14 * k.roll(); k.turned(px, y - 0.04, pz, [[r * 0.8, 0], [r * 1.15, r * 0.7], [r, r * 1.5], [r * 0.45, r * 1.9], [0.02, r * 1.85]], 7, 0.8, 0.8, k.roll() * 3); }
    else { k.use(WOOD, 0); const s = 0.26 + 0.22 * k.roll(); k.box(px, y + s * 0.8, pz, s * 1.25, s * 0.8, s, k.roll() * 3); }
  }
  k.tiny = tiny;
}
export function ladder(k: Kit, a: P3, b: P3, wide = 0.5): void {
  k.use(WOOD, 0);
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.floor(long / 0.42);
  for (const e of [-wide / 2, wide / 2]) k.pole([[a[0] + e, a[1] - 0.1, a[2]], [b[0] + e * 0.85, b[1] + 0.7, b[2] + (b[2] - a[2]) / long * 0.7]], 0.05, 4);
  const tiny = k.tiny; k.tiny = true;
  for (let i = 1; i <= n; i++) { const t = i / (n + 1), x = mix(a[0], b[0], t), y = mix(a[1], b[1], t), z = mix(a[2], b[2], t) + 0.02; k.pole([[x - wide / 2 - 0.05, y, z], [x + wide / 2 + 0.05, y + 0.03 * (k.shake() - 0.5), z]], 0.03, 3); }
  k.tiny = tiny;
}
/** A mast, thinner towards its top, held by ropes. Gives its top. */
export function mast(k: Kit, x: number, y: number, z: number, tall: number, thick = 0.16, lean: readonly [number, number] = [0, 0], stays: readonly P3[] = []): [number, number, number] {
  k.use(WOOD, 0);
  const at = (t: number): [number, number, number] => [x + lean[0] * tall * t * t, y + tall * t * Math.sqrt(1 - 0.5 * (lean[0] ** 2 + lean[1] ** 2)), z + lean[1] * tall * t * t];
  k.pole([at(0), at(0.35), at(0.7), at(1)], [thick, thick * 0.92, thick * 0.72, thick * 0.4], 6, 0.05);
  const top = at(1); perch(k, top[0], top[1] + 0.02, top[2]);
  for (const s of stays) { k.use(WOOD, 0); k.rope(k.hang(at(0.86), s, 0.25, 4), 0.02, 0.05); }
  return top;
}

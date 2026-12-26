// What grows in a haven where there is water: bushes, vines that hang down from a rail or an edge, rows of vegetables, small
// trees that bear fruit. A few crossing pieces each; the leaves on them are cut out by the shader (see LEAF in solid.ts).
import { type Kit, LEAF, mix, TAU, WOOD } from "./kit";
import type { P3 } from "./pieces";

/** Colours of leaves: grey like an olive's, green, dry, and with flowers in them. */
export const GREY = 0, GREEN = 1, DRY = 2, BLOOM = 3;

/** A piece with leaves on it: a, b below, c, d above, against the clock. How dense it is at its foot and at its top, and how far the wind moves its top (m). */
function piece(k: Kit, a: P3, b: P3, c: P3, d: P3, low: number, high: number, sway: number, open = 0.9, nv = 2): void {
  const wide = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), tall = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), nu = 2, first = k.points;
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2], nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx, l = Math.hypot(nx, ny, nz) || 1;
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const u = i / nu, v = j / nv, q = (n: 0 | 1 | 2): number => mix(mix(a[n], b[n], u), mix(d[n], c[n], u), v);
    // (They look a little upwards, as leaves do: or one would see the single pieces in the light.)
    k.point(q(0), q(1), q(2), nx / l, ny / l + 0.9, nz / l, u * wide, v * tall, mix(low, high, v) * (i === 1 ? 1 : 0.35), sway * v, open);
  }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const o = first + j * (nu + 1) + i; k.quad(o, o + 1, o + nu + 2, o + nu + 1); }
}
/** A bush: pieces that cross each other, `r` wide and `high`. */
export function bush(k: Kit, x: number, y: number, z: number, r: number, high: number, dye: number, dense = 1): void {
  const turn = k.shake() * TAU, n = 3; k.use(LEAF, dye);
  for (let i = 0; i < n; i++) { const a = turn + i / n * Math.PI, c = Math.cos(a) * r, s = Math.sin(a) * r, lx = (k.shake() - 0.5) * r * 0.5, lz = (k.shake() - 0.5) * r * 0.5; piece(k, [x - c, y - 0.05, z - s], [x + c, y - 0.05, z + s], [x + c * 0.9 + lx, y + high, z + s * 0.9 + lz], [x - c * 0.9 + lx, y + high, z - s * 0.9 + lz], 0.95 * dense, 0.62 * dense, 0.05 * high); }
}
/** What hangs down over an edge from a to b, `long` at most. */
export function hang(k: Kit, a: P3, b: P3, out: P3, long: number, dye: number): void {
  const wide = Math.hypot(b[0] - a[0], b[2] - a[2]), n = Math.max(1, Math.round(wide / 1.5));
  for (let i = 0; i < n; i++) {
    const p = (t: number, d: number, y: number): P3 => [mix(a[0], b[0], t) + out[0] * d, mix(a[1], b[1], t) + y, mix(a[2], b[2], t) + out[2] * d], l = long * (0.55 + 0.45 * k.shake()), t0 = (i - 0.12) / n, t1 = (i + 1.12) / n; k.use(LEAF, dye);
    // (Its top bulges out over the edge, the rest falls.)
    piece(k, p(t0, 0.10, -l), p(t1, 0.10, -l), p(t1, 0.24, 0.16), p(t0, 0.24, 0.16), 0.30, 1.0, 0); piece(k, p(t0, 0.30, 0.05), p(t1, 0.30, 0.05), p(t1, -0.18, 0.30), p(t0, -0.18, 0.30), 0.9, 0.8, 0.02, 0.9, 1);
  }
}
/** A box or a pot on a sill, with something in it. */
export function pot(k: Kit, x: number, y: number, z: number, turn: number, half: number, dye: number): void {
  const tiny = k.tiny; k.tiny = true; k.use(WOOD, 0); k.box(x, y + 0.09, z, half, 0.10, 0.10, turn); k.tiny = tiny;
  k.use(LEAF, dye); const c = Math.cos(turn) * half * 1.1, s = -Math.sin(turn) * half * 1.1, ox = Math.sin(turn), oz = Math.cos(turn);
  piece(k, [x - c + ox * 0.16, y - 0.28, z - s + oz * 0.16], [x + c + ox * 0.16, y - 0.28, z + s + oz * 0.16], [x + c, y + 0.48, z + s], [x - c, y + 0.48, z - s], 0.35, 0.8, 0.02);
}
/** A small tree with a crooked trunk; what it bears hides in its leaves. */
export function tree(k: Kit, x: number, y: number, z: number, high: number, dye: number): void {
  const lx = (k.shake() - 0.5) * 0.9, lz = (k.shake() - 0.5) * 0.9, r = high * 0.34, crown = high * 0.62; k.use(WOOD, 0); k.pole([[x, y - 0.2, z], [x + lx * 0.5, y + high * 0.28, z + lz * 0.2], [x + lx, y + high * 0.55, z + lz]], [0.13, 0.10, 0.06], 5);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + k.shake(), bx = x + lx + Math.cos(a) * r * 0.75, bz = z + lz + Math.sin(a) * r * 0.75, by = y + crown + (k.shake() - 0.3) * r * 0.5; k.use(WOOD, 0); k.pole([[x + lx * 0.7, y + high * 0.38, z + lz * 0.6], [bx, by, bz]], 0.045, 3); bush(k, bx, by - r * 0.55, bz, r * 0.85, r * 1.15, dye); }
  bush(k, x + lx, y + crown, z + lz, r, r * 1.25, dye);
}
/** A bed of rows, between four corners given by its middle, half its size and its turn. */
export function bed(k: Kit, at: (a: number, b: number) => P3, hx: number, hz: number, kind: number): void {
  const rows = Math.max(1, Math.round(hz * 2 / (kind === 1 ? 1.0 : 0.75))), high = [0.42, 1.05, 0.7][kind % 3], dye = k.pick([GREEN, GREEN, GREY, DRY]);
  // (Each row leans to both sides, so that one sees it from above as well.)
  for (let r = 0; r < rows; r++) { const b = ((r + 0.5) / rows - 0.5) * 2 * hz; if (k.shake() < 0.1) continue; const p = at(-hx, b), q = at(hx, b), n = Math.max(1, Math.round(hx * 2 / 4.5)); for (let i = 0; i < n; i++) { const h = high * (0.75 + 0.5 * k.shake()); for (const e of [-0.32, 0.32]) { const g = at(0, b + e), o = at(0, b), m = (t: number, u: number): P3 => { const s = u > 0 ? 1 : 0; return [mix(p[0], q[0], t) + (g[0] - o[0]) * s, mix(p[1], q[1], t) + u, mix(p[2], q[2], t) + (g[2] - o[2]) * s]; }; k.use(LEAF, dye); piece(k, m(i / n, -0.04), m((i + 1) / n, -0.04), m((i + 1) / n, h), m(i / n, h), 1.1, 0.75, 0.04 * h, 0.9, 1); } } }
  if (kind === 1) for (let r = 0; r < rows; r += 2) { const b = ((r + 0.5) / rows - 0.5) * 2 * hz; for (const e of [-0.9, 0, 0.9]) { const p = at(e * hx, b); k.use(WOOD, 0); k.pole([[p[0], p[1], p[2]], [p[0], p[1] + 1.5, p[2]]], 0.03, 3); } }
}

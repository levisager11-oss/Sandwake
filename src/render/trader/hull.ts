// The trader's ship from below upwards: two bags of gas under old sails, the slings that hold them, seven hulls lashed side by side, beams across them, the deck, and the fin behind. Written into one list of points (see havens/kit.ts); where everything is
// stands in world/trader-form.ts, so that what one sees is what one runs into.
import { DECK } from "../../world/ship-way";
import { BAG, FIN, HULLS, swell, WING, type Hull } from "../../world/trader-form";
import { BOARD, clamp, IRON, Kit, LAMP, mix, smooth, TAU, WOOD } from "../havens/kit";
import { lantern, type P3 } from "../havens/pieces";
import { beam } from "../havens/timber";
import { BAGCLOTH, DECKING, PLANKS, SAIL } from "./look.glsl";

/** A place on a bag: `g` round it, 0 on top. */
const onBag = (e: number, z: number, g: number, more = 0): P3 => { const r = BAG.r * swell(z), full = 1 + 0.035 * Math.cos(2 * g); return [e * BAG.aside + Math.sin(g) * (r * full + more), -BAG.down + Math.cos(g) * (r / full + more), z]; };
/** Where the slings go round it. */
export const SLINGS = Array.from({ length: BAG.swells - 1 }, (_, i) => BAG.from + (BAG.to - BAG.from) * (i + 1) / BAG.swells);

export function* bags(k: Kit): Generator<void> {
  const fine = k.fine > 0, nz = fine ? 84 : 54, nr = fine ? 30 : 22, long = BAG.to - BAG.from;
  for (const e of [-1, 1]) {
    k.use(BAGCLOTH, 0, e < 0 ? 0.31 : 0.74);
    // (Closer together where it is drawn in, at the slings and at both ends.)
    const zs = Array.from({ length: nz + 1 }, (_, i) => { const u = i / nz, n = u * BAG.swells, q = n - Math.floor(n), near = q < 0.5 ? 2 * q * q * 0.9 + 0.1 * q : 1 - (2 * (1 - q) ** 2 * 0.9 + 0.1 * (1 - q)); return BAG.from + long * clamp((Math.floor(n) + near) / BAG.swells, 0.0015, 0.9985); });
    k.sheet(nz, nr, (u, v, p) => {
      const z = zs[Math.round(u * nz)], g = -v * TAU, lump = 0.16 * k.uneven(z, g * 5 + e * 40, 6, 3) * swell(z), [x, y] = onBag(e, z, g, lump), n = (z - BAG.from) / long * BAG.swells, f = Math.abs(n - Math.round(n));
      p.x = x; p.y = y; p.z = z; p.a = z - BAG.from; p.b = v * TAU * BAG.r; p.c = smooth(0, 0.17, f); p.d = 0; p.open = 1;
    }, true);
    yield;
    // Slings: a thick rope round it at every waist, laced to the deck, and a thinner one to each side of it.
    for (const z of SLINGS) for (const [dz, r] of [[0, 0.115], [-0.55, 0.05], [0.55, 0.05]] as const) {
      k.use(WOOD, 0, 0.35); const path: P3[] = [], out = e * (DECK.wide / 2 - 0.5), in_ = e * 1.1; path.push([out, -0.7, z + dz * 2.4]);
      for (let i = 0; i <= 22; i++) { const g = e * mix(0.62, TAU - 0.55, i / 22); path.push(onBag(e, z + dz, g, 0.02)); } path.push([in_, -6.6, z + dz * 2]);
      k.pole(path, r, r > 0.1 ? 5 : 3);
    }
    yield;
    // A net over all of it.
    const lines = fine ? 14 : 9; for (let i = 0; i < lines; i++) { const g = (i + 0.5) / lines * TAU, path: P3[] = []; for (let j = 0; j <= (fine ? 60 : 36); j++) path.push(onBag(e, mix(BAG.from + 0.5, BAG.to - 0.5, j / (fine ? 60 : 36)), g + 0.05 * Math.sin(j * 1.7 + i), 0.06)); k.use(WOOD, 0); k.rope(path, 0.022); if (i % 4 === 3) yield; }
    const tiny = k.tiny; k.tiny = true; for (let j = 0; j < 40; j++) { const z = mix(BAG.from + 2, BAG.to - 2, (j + 0.5) / 40), path: P3[] = []; for (let i = 0; i <= 18; i++) path.push(onBag(e, z + 0.12 * Math.sin(i * 2.1 + j), i / 18 * TAU, 0.05)); k.use(WOOD, 0); k.rope(path, 0.016); if (j % 10 === 9) yield; } k.tiny = tiny;
    // Both ends are tied off like a sack, and a rosette of cloth stands out behind the knot.
    for (const [z, way] of [[BAG.from, -1], [BAG.to, 1]] as const) {
      k.use(BAGCLOTH, 0, 0.12); k.sheet(16, 3, (u, v, p) => { const g = -u * TAU * -way, r = [0.62, 0.30, 0.62, 1.15][Math.round(v * 3)] * (1 + (v > 0.5 ? 0.16 * Math.sin(u * TAU * 5) : 0)), d = [-0.1, 0.35, 0.9, 1.35][Math.round(v * 3)]; p.x = e * BAG.aside + Math.cos(g) * r; p.y = -BAG.down + Math.sin(g) * r; p.z = z + way * d; p.a = u * 5; p.b = v * 1.6; p.c = 0.1; p.d = 0; p.open = 0.9; }, true);
      k.use(WOOD, 0, 0.3); const knot: P3[] = []; for (let i = 0; i <= 14; i++) knot.push([e * BAG.aside + Math.cos(i / 14 * TAU) * 0.38, -BAG.down + Math.sin(i / 14 * TAU) * 0.38, z + way * 0.36]); k.pole(knot, 0.07, 4); k.pole([[e * BAG.aside, -BAG.down + 0.3, z + way * 0.4], [e * (BAG.aside - 1.5), -8.6, z - way * 4.5], [e * (BAG.aside - 2), -1.2, z - way * 6.5]], 0.055, 3);
    }
    yield;
  }
}

/** Half as wide as a hull is there, as a share of half its width, and how deep, as a share of its depth: `u` from stern (-1) to bow (1). */
const plan = (h: Hull, u: number): number => h.sand ? Math.max(0, 1 - Math.abs(u) ** 3.4) ** 0.62 : Math.max(0, 1 - Math.abs(u) ** 2.5) ** 0.72;
const sheer = (h: Hull, u: number): number => h.sand ? (u > 0.72 ? 3.1 * ((u - 0.72) / 0.28) ** 2 : 0) + (u < -0.86 ? 1.0 * ((-u - 0.86) / 0.14) ** 2 : 0) : 0.10 * Math.max(0, Math.abs(u) - 0.7) / 0.3;
const keel = (h: Hull, u: number): number => h.sand ? 1 - 0.62 * Math.max(0, (Math.abs(u) - 0.5) / 0.5) ** 2.2 : 1 - 0.72 * Math.max(0, (Math.abs(u) - 0.42) / 0.58) ** 2;
/** What each was painted, as a boat. */
const PAINTS = [0, 1, 2, 5, 3, 6, 8];
export function hull(k: Kit, h: Hull, paint: number): void {
  const nu = h.sand ? 44 : 22, nv = k.fine > 0 ? 14 : 10, half = h.long / 2, c = Math.cos(h.turn), s = Math.sin(h.turn);
  const at = (u: number, v: number): [number, number, number, number] => {
    // Round from the left rim under the keel to the right one: full in the middle, sharp at both ends.
    const g = (v - 0.5) * 2, side = Math.sign(g), w = Math.abs(g), full = 2.1 + 1.5 * plan(h, u), x = (h.wide / 2) * plan(h, u) * (1 - (1 - w) ** full) * (w > 0.02 ? 1 : w / 0.02) + (w > 0 ? 0.09 : 0), deep = h.deep * keel(h, u), y = h.y + sheer(h, u) - (deep + sheer(h, u)) * (1 - w ** (1.55 + 0.5 * plan(h, u)));
    const a = u * half * (1 + 0.03 * (y - h.y) / h.deep); return [h.x + c * side * x - s * a, y, h.z - c * a * 1 - s * side * x, clamp((y - (h.y - deep)) / deep, 0, 1.4)];
  };
  k.use(PLANKS, PAINTS[paint], 0.1 + 0.13 * paint); let girth = 0; { let p = at(0, 0); for (let i = 1; i <= 12; i++) { const q = at(0, i / 24); girth += Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]); p = q; } }
  k.sheet(nu, nv, (u, v, p) => { const t = 1 - 2 * u, q = at(t * 0.999, v); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = u * h.long; p.b = Math.min(v, 1 - v) * 2 * girth; p.c = q[3]; p.d = (1 - t) * half; p.open = 0.9; });
  // Stem, stern and keel, one timber after the other, and a rail along the rim.
  k.use(WOOD, 7); const spine: P3[] = []; for (let i = 0; i <= 18; i++) { const u = 1 - i / 9, q = at(u, 0.5), rim = at(u, 0); spine.push(i === 0 || i === 18 ? [q[0], rim[1] + (h.sand ? 0.7 : 0.25), q[2]] : [q[0], q[1] - 0.08, q[2]]); }
  k.pole(spine, h.sand ? 0.26 : 0.14, 5, 0, true);
  if (h.sand) for (const v of [0, 1]) { const rail: P3[] = []; for (let i = 0; i <= 8; i++) { const q = at(1 - i / 8 * 0.30, v); rail.push([q[0], q[1] + 0.04, q[2]]); } k.use(WOOD, 0); k.pole(rail, 0.13, 5); }
  for (const [v, r] of [[0.16, 0.09], [0.84, 0.09]] as const) { const run: P3[] = []; for (let i = 0; i <= 14; i++) { const q = at(0.96 - i / 14 * 1.92, v); run.push([q[0] + (v < 0.5 ? -0.04 : 0.04), q[1], q[2]]); } k.use(WOOD, 7); k.pole(run, r, 4); }
}
/** The runners on which the sand ship once slid, still under it, shod with iron. */
function runners(k: Kit): void {
  const h = HULLS[0]; for (const e of [-1, 1]) {
    const y = (z: number): number => h.y - h.deep - 0.55 + (z < -26 ? 0.028 * (z + 26) ** 2 : 0); const path: P3[] = []; for (let i = 0; i <= 16; i++) { const z = mix(-36, 26, i / 16); path.push([e * 2.5, y(z), z]); } k.use(WOOD, 0, 0.2); k.pole(path, 0.24, 5, 0, true); k.use(IRON, 0); k.pole(path.map(([x, q, z]) => [x, q - 0.21, z] as const), 0.10, 4);
    for (let z = -22; z <= 24; z += 6.5) { k.use(WOOD, 0); beam(k, [e * 2.5, y(z), z], [e * 1.7, h.y - h.deep * 0.82, z + 0.4], 0.12, 0.14); }
  }
}

/** Beams across all the hulls, of which the ends stand out, with lamps hung from some of them; what lashes them to the hulls; and the shoulders of the great wings. */
function* beams(k: Kit): Generator<void> {
  const half = DECK.wide / 2;
  for (let i = 0; i < 17; i++) {
    const z = -38.6 + i * 4.83, r = (): number => 0.35 + 0.5 * k.roll(); k.use(WOOD, 0); beam(k, [-half - r(), -0.36, z], [half + r(), -0.36, z + 0.2 * (k.roll() - 0.5)], 0.17, 0.21);
    const tiny = k.tiny; k.tiny = true; for (const h of HULLS) if (!h.sand && Math.abs(z - h.z) < h.long / 2 - 1.5) for (const e of [-1, 1]) { const x = h.x + e * h.wide / 2 * 0.95; k.use(WOOD, 0, 0.35); k.pole([[x, -0.05, z - 0.2], [x + e * 0.1, -0.75, z - 0.05], [x, -1.35, z], [x - e * 0.1, -0.75, z + 0.1], [x, -0.05, z + 0.2]], 0.05, 3); } k.tiny = tiny;
    if (i % 4 === 3) yield;
  }
  for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, [e * (half - 0.35), -0.62, -DECK.long / 2 + 0.4], [e * (half - 0.35), -0.62, 0], 0.13, 0.17); k.use(WOOD, 0); beam(k, [e * (half - 0.35), -0.60, 0], [e * (half - 0.35), -0.62, DECK.long / 2 - 0.4], 0.13, 0.17); }
  // Along both sides a lamp hangs from every second beam's end: so one sees the rim at night.
  for (const e of [-1, 1]) for (let i = 0; i < 9; i++) { const z = -38.6 + i * 9.66, x = e * (half + 0.32); k.use(WOOD, 0); k.rope([[x, -0.5, z], [x + 0.02, -0.95, z]], 0.012); lantern(k, x, -1.15, z, 0.8, 5, 1.15); }
  yield;
  // Shoulders: two cheeks of timber, bound with iron, and between them the pin on which the spar turns; struts go down to the keel.
  for (const e of [-1, 1]) for (const z of [-WING.z, WING.z]) {
    const x = e * WING.x, y = WING.y; for (const d of [-0.75, 0.75]) { k.use(WOOD, 0, 0.3); k.box(x - e * 0.5, y + 0.55, z - 0.3 + d, 1.25, 1.35, 0.17, 0, 0, e * 0.12, true); k.use(IRON, 0); k.box(x - e * 0.5, y + 1.05, z - 0.3 + d * 1.14, 1.32, 0.08, 0.06, 0, 0, e * 0.12, true); k.box(x - e * 0.5, y - 0.2, z - 0.3 + d * 1.14, 1.22, 0.08, 0.06, 0, 0, e * 0.12, true); }
    k.use(IRON, 0); k.pole([[x, y, z - 1.6], [x, y, z + 1.1]], 0.24, 9, 0, true); k.use(WOOD, 0); for (const d of [-3.2, 0, 3.0]) beam(k, [x - e * 0.8, y + 0.1, z - 0.3 + d * 0.4], [e * 5.2, -5.6, z + d], 0.15, 0.17); beam(k, [x - e * 1.4, y + 1.5, z - 1.05], [x - e * 1.4, -0.4, z - 4.2], 0.12, 0.14); beam(k, [x - e * 1.4, y + 1.5, z + 0.45], [x - e * 1.4, -0.4, z + 3.6], 0.12, 0.14);
    // The wheel that winds its sinews.
    k.use(WOOD, 0, 0.45); const wx = e * (half - 1.7), wy = -4.3, wz = z + 4.6; for (let i = 0; i < 8; i++) { const g = i / 8 * TAU; k.pole([[wx, wy, wz], [wx, wy + Math.cos(g) * 1.25, wz + Math.sin(g) * 1.25]], 0.055, 3); } const rim: P3[] = []; for (let i = 0; i <= 20; i++) rim.push([wx, wy + Math.cos(i / 20 * TAU) * 1.25, wz + Math.sin(i / 20 * TAU) * 1.25]); k.pole(rim, 0.09, 4); k.use(WOOD, 0); beam(k, [wx, wy, wz], [wx, -0.5, wz + 0.9], 0.09, 0.1);
    yield;
  }
}

/** The deck: boards from bow to stern in uneven lengths, a few laid across where it has been mended; at both ends and along the rims no two are cut alike. */
function* deck(k: Kit): Generator<void> {
  const half = DECK.wide / 2, end = DECK.long / 2, rows = 23, wide = DECK.wide / rows, t = 0.07;
  const piece = (x0: number, x1: number, z0: number, z1: number, up: number, across = false, last = 0): void => {
    k.use(DECKING, 0, k.shake()); const n = Math.max(1, Math.round((z1 - z0) / 2.6)), from = k.shake() * 9, first = k.points;
    for (let j = 0; j <= n; j++) for (const x of [x0, x1]) { const z = mix(z0, z1, j / n); k.point(x, up, z, 0, 1, 0, across ? x - x0 + from : z - z0 + from, across ? z - z0 : x - x0 + 0.283 * Math.floor(from * 3), x, z, 1); }
    for (let j = 0; j < n; j++) { const o = first + j * 2; k.quad(o, o + 2, o + 3, o + 1); }
    const rim = (ax: number, az: number, bx: number, bz: number, nx: number, nz: number): void => { const o = k.points; k.point(ax, up - t, az, nx, 0, nz, 0, 0.02, ax, az, 0.7); k.point(bx, up - t, bz, nx, 0, nz, Math.hypot(bx - ax, bz - az), 0.02, bx, bz, 0.7); k.point(bx, up, bz, nx, 0, nz, Math.hypot(bx - ax, bz - az), 0.09, bx, bz, 0.9); k.point(ax, up, az, nx, 0, nz, 0, 0.09, ax, az, 0.9); k.quad(o, o + 1, o + 2, o + 3); };
    if (z0 < -end + 0.6) rim(x1, z0, x0, z0, 0, -1); if (z1 > end - 0.6) rim(x0, z1, x1, z1, 0, 1); if (last) { if (last < 0) rim(x0, z0, x0, z1, -1, 0); else rim(x1, z1, x1, z0, 1, 0); }
  };
  for (let i = 0; i < rows; i++) {
    const x0 = -half + i * wide + 0.004, x1 = x0 + wide - 0.008, last = i === 0 ? -1 : i === rows - 1 ? 1 : 0; let z = -end - 0.55 * k.roll();
    while (z < end - 0.2) { let to = z + k.between(4.5, 9.5); if (to > end - 2.5) to = end + 0.55 * k.roll(); piece(x0 - (last < 0 ? 0.22 * k.roll() : 0), x1 + (last > 0 ? 0.22 * k.roll() : 0), z + 0.005, to - 0.005, (k.shake() - 0.5) * 0.018, false, last); z = to; }
    if (i % 5 === 4) yield;
  }
  // Mended: short boards nailed over the old ones.
  for (const [x, z, w, l] of [[4.2, -8.6, 1.3, 0.85], [-5.6, 9.4, 1.7, 0.85], [7.7, 6.2, 0.85, 1.7], [-1.9, 27.4, 1.5, 0.85], [2.6, -30.6, 1.2, 0.85]] as const) piece(x - w, x + w, z - l, z + l, 0.022, w > l, 0);
  // What one sees of it from below.
  k.use(BOARD, 0, 0.4); const first = k.points; for (let j = 0; j <= 12; j++) for (let i = 0; i <= 4; i++) k.point(-half + i * half / 2, -0.12, -end + j * end / 6, 0, -1, 0, j * end / 6, i * half / 2, 0, 0, 0.35); for (let j = 0; j < 12; j++) for (let i = 0; i < 4; i++) { const o = first + j * 5 + i; k.quad(o, o + 1, o + 6, o + 5); }
}

/** The fin behind it: a mast that leans back from the stern post, five long fingers, and the cloth between them. (It turns with the tiller: look.glsl.ts.) */
function fin(k: Kit): void {
  const { z0, z1, top, low } = FIN, root = (v: number): P3 => [0, mix(top, low + 3.5, v), z0 + 0.3 + 1.2 * v], tip = (v: number): P3 => { const g = mix(-0.30, 1.02, v); return [0, mix(top - 0.5, low, v) + 1.4 * Math.sin(v * Math.PI), z0 + 1.5 + (z1 - z0) * Math.cos(g * 0.86) * (0.72 + 0.36 * Math.sin(v * 2.6))]; };
  const at = (u: number, v: number): P3 => { const a = root(v), b = tip(v), q = v * 5, notch = 0.10 * Math.sin(Math.PI * (q - Math.floor(q))) ** 2, w = u * (1 - notch); return [0.35 * Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 5) * 0.5, mix(a[1], b[1], w), mix(a[2], b[2], w)]; };
  k.use(SAIL, 0, 0.55); k.sheet(12, 20, (u, v, p) => { const q = at(u, v); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = u * 16; p.b = v * 17; p.c = 1; p.d = (1 - u) * 14; p.open = 0.95; });
  for (let i = 0; i <= 5; i++) { const v = i / 5; k.use(WOOD, 0, 0.3); k.pole([at(0, v), at(0.4, v), at(0.75, v), at(1, v)].map(([x, y, z]) => [x + 0.09, y, z] as const), [0.17, 0.15, 0.10, 0.05], 5, 0, true); }
  k.use(WOOD, 0, 0.3); k.pole([[0, -1.3, z0 + 0.2], root(0), root(0.5), root(1), [0, low + 2.9, z0 + 1.7]], 0.22, 6, 0, true); for (const y of [-2.2, -6.4]) { k.use(IRON, 0); k.pole([[0, y - 0.25, z0 + 0.35], [0, y + 0.25, z0 + 0.35]], 0.30, 8, 0, true); }
}
/** Stays from the fin to the ends of the hull, and what holds the post to the ship. */
function sternpost(k: Kit): void { for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, [e * 3.6, -0.7, 37.2], [e * 0.3, -2.2, FIN.z0 + 0.05], 0.13, 0.15); beam(k, [e * 1.9, -4.9, 33.2], [e * 0.3, -6.4, FIN.z0 + 0.05], 0.12, 0.14); } }

/** The bow: the stem of the sand ship stands up before the deck, with the skull of something large bound to it, and a spar with a net under it. */
function bow(k: Kit): void {
  const z = -43.0, y = 1.8; k.use(WOOD, 0, 0.35); k.pole([[0, -0.4, -36.5], [0, 1.3, -44], [0.05, 2.6, -53.5]], [0.24, 0.20, 0.09], 6, 0, true);
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.rope(k.hang([0.05, 2.5, -53], [e * 5.4, -0.2, -40.2], 0.9, 8), 0.024, 0.05); k.rope(k.hang([0.02, 1.5, -46], [e * 3.0, -0.2, -40.2], 0.5, 6), 0.020, 0.04); k.rope(k.hang([0.05, 2.4, -52.5], [e * 0.4, -5.2, -39], 0.6, 8), 0.022, 0.05); }
  // (Pale bone, two long horns that sweep back.)
  k.use(SKULL, 8, 0.8); k.sheet(8, 6, (u, v, p) => { const g = -u * TAU, r = [0.05, 0.20, 0.27, 0.36, 0.48, 0.40, 0.10][Math.round(v * 6)], l = [0, 0.25, 0.6, 1.0, 1.4, 1.75, 1.95][Math.round(v * 6)]; p.x = Math.cos(g) * r * 0.85; p.y = y - 0.55 + Math.sin(g) * r + l * 0.42; p.z = z - 2.35 + l * 0.9; p.a = u; p.b = l; p.open = 0.95; }, true);
  for (const e of [-1, 1]) { k.use(SKULL, 8, 0.7); k.pole([[e * 0.30, y + 0.12, z - 0.95], [e * 0.95, y + 0.55, z - 0.7], [e * 1.55, y + 1.15, z + 0.1], [e * 1.60, y + 1.75, z + 1.1]], [0.15, 0.13, 0.08, 0.02], 6, 0, true); }
  k.use(WOOD, 0); k.rope([[0.02, 1.9, -48.5], [0.03, 1.25, -48.5]], 0.014); lantern(k, 0.03, 1.0, -48.5, 1.1, 6, 1.5);
}
const SKULL = 4; // (clay, bleached)

export function* ship(k: Kit): Generator<void> {
  yield* bags(k); for (const [i, h] of HULLS.entries()) { hull(k, h, i); yield; } runners(k); yield; yield* beams(k); yield* deck(k); fin(k); sternpost(k); yield; bow(k); yield; void LAMP;
}

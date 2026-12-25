// What belongs to boats that live a hundred metres over the sea: the cranes at the edge that let them down, cradles on the grass,
// poles with nets, walls of loose stones, and the long way of boards down to the water.
import { TAU, type Descent, type Lie, type Rack, type Wall, type Winch } from "../../world/lighthouse";
import { outX, outZ, type Boat } from "../../world/stilts";
import { BOARD, IRON, type Kit, mix, PALE, RAW_BOARD, WOOD } from "./kit";
import { block } from "./masonry";
import { net } from "./pans";
import { perch, type P3 } from "./pieces";
import { beam, boards, floor } from "./timber";

/** A mast of timber in a foot of stone, an arm that reaches out over the edge, and a drum on which two people wind the rope. */
export function winch(k: Kit, w: Winch, boat: Boat | undefined, left: boolean): void {
  const s = Math.sin(w.turn), c = Math.cos(w.turn), at = (a: number, up: number, o = 0): P3 => [w.x + s * a + c * o, w.y + up, w.z + c * a - s * o], high = w.tip - w.y;
  block(k, w.x, w.z, w.y - 1.2, w.y + 0.8, 1.7, 1.7, w.turn, { lime: 0.35, foot: 1, top: 0 });
  k.use(WOOD, 0); k.pole([at(0, 0.5), at(0, high + 1.2)], [0.36, 0.24], 7, 0, true);
  for (const o of [-1, 1]) { k.use(WOOD, 0); k.pole([at(-1.1, 0.7, o * 1.2), at(0, high * 0.6)], 0.13, 4); }
  // The arm: two beams side by side, held by iron from the top of the mast.
  for (const o of [-1, 1]) { k.use(WOOD, 0); beam(k, at(-2.4, 2.1, o * 0.42), at(w.long, high, o * 0.12), 0.12, 0.2); }
  for (let i = 1; i < 7; i++) { const t = i / 7, a = mix(-2.4, w.long, t), y = mix(2.1, high, t), o = mix(0.42, 0.12, t); k.use(WOOD, 0); k.pole([at(a, y, -o), at(a, y, o)], 0.06, 3); }
  k.use(IRON, 0); for (const t of [0.45, 0.98]) k.rope([at(0, high + 1.1), at(mix(-2.4, w.long, t), mix(2.1, high, t) + 0.15)], 0.03);
  k.use(IRON, 0); k.rope([at(0, high + 1.1), at(-2.4, 2.2)], 0.03);
  // Its drum with four spokes to walk round, and stones in a crate that hold its other end down.
  k.use(WOOD, 0); k.pole([at(-1.3, 1.55, -0.75), at(-1.3, 1.55, 0.75)], 0.26, 8, 0, true); for (let i = 0; i < 4; i++) { const g = i / 4 * TAU + 0.3; for (const o of [-0.85, 0.85]) { k.use(WOOD, 0); k.pole([at(-1.3, 1.55, o), at(-1.3 + Math.cos(g) * 0.8, 1.55 + Math.sin(g) * 0.8, o)], 0.035, 3); } }
  k.use(BOARD, RAW_BOARD); { const [x, y, z] = at(-2.6, 1.35); k.box(x, y, z, 0.7, 0.6, 0.6, w.turn, 0, 0, true); }
  if (!left) k.rope([at(-1.3, 1.8), at(0.2, high - 0.5), at(w.long, high - 0.05)], 0.025, 0.03);
  // The boat hangs from a yoke as long as itself, and that from the end of the arm.
  if (boat) { const y = boat.hung!, l = boat.long * 0.36, q = (e: number): P3 => [outX(boat, 0, e * l), y, outZ(boat, 0, e * l)], tip = at(w.long, high - 0.1); k.use(WOOD, 0); k.pole([q(-1), q(1)], 0.09, 5, 0, true); for (const e of [-0.85, 0.85]) { k.use(IRON, 0); k.rope([tip, q(e)], 0.035); } k.use(IRON, 0); k.pole([[tip[0], tip[1] + 0.1, tip[2]], [tip[0], tip[1] - 0.45, tip[2]]], 0.12, 5); }
  const p = at(w.long * 0.92, mix(2.1, high, 0.93) + 0.25); perch(k, ...p); perch(k, ...at(0, high + 1.23));
}
/** Two bearers and four props under a boat that has been drawn up. */
export function cradle(k: Kit, b: Boat): void {
  for (const l of [-0.28, 0.28]) { const z = l * b.long, c: P3 = [outX(b, -b.long * 0.17, z), b.y + 0.02, outZ(b, -b.long * 0.17, z)], d: P3 = [outX(b, b.long * 0.17, z), b.y + 0.02, outZ(b, b.long * 0.17, z)]; k.use(WOOD, 0); beam(k, c, d, 0.11, 0.1); if (!b.over) for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([[outX(b, e * b.long * 0.21, z), b.y - 0.1, outZ(b, e * b.long * 0.21, z)], [outX(b, e * b.long * 0.13, z), b.y + 0.55, outZ(b, e * b.long * 0.13, z)]], 0.05, 3); } }
}
/** Nets on a line of poles. One sees through them. */
export function rack(k: Kit, r: Rack, lie: Lie, left: boolean): void {
  const n = Math.max(2, Math.round(r.half / 1.4)), high = 2.7, at = (i: number, up: number): P3 => { const a = (i / n - 0.5) * 2 * r.half, x = outX(r, a, 0), z = outZ(r, a, 0); return [x, lie.ground(x, z) + up, z]; };
  for (let i = 0; i <= n; i++) { const p = at(i, high + 0.2); k.use(WOOD, 0); k.pole([at(i, -0.3), [p[0] + (k.shake() - 0.5) * (left ? 0.9 : 0.15), p[1], p[2] + (k.shake() - 0.5) * 0.15]], 0.06, 4); perch(k, ...at(i, high + 0.22)); }
  k.use(WOOD, 0); k.rope([0, 1, 2, 3, 4].map((i) => at(i / 4 * n, high)), 0.03, 0.02);
  for (let i = 0; i < n; i++) if (!left || k.shake() < 0.5) net(k, at(i + 0.05, high), at(i + 0.95, high), k.between(1.6, 2.5), 4, 3);
}
/** Stones laid one on the other without mortar: uneven on top, and not quite straight. */
export function loose(k: Kit, w: Wall, lie: Lie): void {
  const n = Math.max(2, Math.round(w.half / 0.8)), y = (a: number): number => lie.ground(outX(w, a, 0), outZ(w, a, 0)), top = (i: number): number => { const a = (i / n - 0.5) * 2 * w.half; return y(a) + w.high * (0.88 + 0.24 * k.uneven(a + w.x, w.z, 1.1, 80)); };
  const at = (i: number, b: number, up: number): P3 => { const a = (i / n - 0.5) * 2 * w.half, wob = 0.12 * k.uneven(i * 1.3 + w.x, w.z, 1.7, 81); return [outX(w, a, b + wob), up, outZ(w, a, b + wob)]; };
  const strip = (b0: number, b1: number, h0: (i: number) => number, h1: (i: number) => number, flip: boolean, open: number): void => { k.use(PALE, 0); k.sheet(n, 1, (u, v, p) => { const i = (flip ? 1 - u : u) * n, q = at(i, mix(b0, b1, v), mix(h0(i), h1(i), v)); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = i * 1.6; p.b = q[1] + v; p.c = 0.8 * (1 - v); p.d = 0.02; p.open = open * (0.7 + 0.3 * v); }); };
  const foot = (i: number): number => y((i / n - 0.5) * 2 * w.half) - 0.3;
  strip(0.36, 0.26, foot, top, false, 0.95); strip(0.26, -0.26, top, top, false, 1); strip(-0.36, -0.26, foot, top, true, 0.95);
  for (const i of [0, n]) { const a = at(i, 0.36, foot(i)), b = at(i, -0.36, foot(i)), c = at(i, -0.26, top(i)), d = at(i, 0.26, top(i)), f = k.points, e = i ? 1 : -1, nx = Math.cos(w.turn) * e, nz = -Math.sin(w.turn) * e; k.use(PALE, 0); for (const [j, p] of [a, b, c, d].entries()) k.point(p[0], p[1], p[2], nx, 0, nz, j % 3 ? 0.6 : 0, p[1], 0.4, 0.02, 0.85); if (i) k.quad(f, f + 1, f + 2, f + 3); else k.quad(f + 1, f, f + 3, f + 2); }
}
/** Flights of boards to and fro down the wall of rock, held off it by struts, with a railing on the side of the sea. */
export function* down(k: Kit, d: Descent, lie: Lie, sea: number, left: boolean): Generator<void> {
  for (const [n, f] of d.flights.entries()) {
    const { a, b } = f, dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, dz) || 1, ux = dx / long, uz = dz / long, W = 0.75, at = (t: number, e: number, up: number): P3 => [mix(a[0], b[0], t) - uz * e * W, mix(a[1], b[1], t) + up, mix(a[2], b[2], t) + ux * e * W];
    k.use(BOARD, RAW_BOARD); boards(k, at(0, 1, 0), at(0, -1, 0), at(1, -1, 0), at(1, 1, 0), [0, 0], 1, 3, 0.95);
    for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, at(0, e, -0.12), at(1, e, -0.12), 0.06, 0.14); }
    // Treads, so that from close by it is a stair.
    const tiny = k.tiny; k.tiny = true; for (let i = 0, m = Math.round(long / 0.7); i < m; i++) { k.use(WOOD, 0); beam(k, at((i + 0.5) / m, -0.95, 0.04), at((i + 0.5) / m, 0.95, 0.04), 0.05, 0.035); } k.tiny = tiny;
    const m = Math.max(2, Math.round(long / 3)); for (const e of [-1, 1]) { for (let i = 0; i <= m; i++) { if (left && k.shake() < 0.3) continue; k.use(WOOD, 0); k.pole([at(i / m, e, -0.2), at(i / m, e, 1.0)], 0.05, 3); } if (!left || k.chance(0.5)) { k.use(WOOD, 0); k.pole([at(0, e, 0.98), at(1, e, 0.98)], 0.045, 3); } }
    // The landing at its lower end, on struts that go back into the rock.
    if (n + 1 < d.flights.length) { const [x, y, z] = b; k.use(BOARD, RAW_BOARD); k.box(x + ux * 0.6, y - 0.05, z + uz * 0.6, 1.5, 0.06, 1.25, Math.atan2(ux, uz), 0, 0, true); const h = 0.8, gx = lie.ground(x + h, z) - lie.ground(x - h, z), gz = lie.ground(x, z + h) - lie.ground(x, z - h), l = Math.hypot(gx, gz) || 1; for (const e of [-1, 1]) { const px = x + ux * (0.6 + e * 0.9), pz = z + uz * (0.6 + e * 0.9); k.use(WOOD, 0); k.pole([[px, y - 0.1, pz], [px + gx / l * 5, y - 3.6, pz + gz / l * 5]], 0.11, 4); k.use(WOOD, 0); k.pole([[px, y - 0.1, pz], [px + gx / l * 5, y - 0.1, pz + gz / l * 5]], 0.09, 4); } }
    yield;
  }
  // The stage where the boats lie: on posts with weed up to the height of the tide.
  const s = d.stage; floor(k, s);
  for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const x = outX(s, e * (s.hx - 0.3), (i / 3 - 0.5) * 2 * (s.hz - 0.5)), z = outZ(s, e * (s.hx - 0.3), (i / 3 - 0.5) * 2 * (s.hz - 0.5)); k.use(WOOD, 0); k.pole([[x, Math.min(sea - 1, lie.ground(x, z) - 0.5), z], [x, s.y + 1.1, z]], [0.2, 0.17], 5, 0, true); perch(k, x, s.y + 1.13, z); }
  yield;
}

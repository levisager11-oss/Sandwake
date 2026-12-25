// A house by the sea: thick walls of stone under many coats of lime, small windows with shutters that somebody has painted with
// what was left over from the boat, a roof of slates between raised gables. Some have a hull turned over instead of a roof.
import type { House } from "../../world/lighthouse";
import { sideOf, type Side } from "./hut";
import { BOARD, CLAY, clamp, DRESSED, GRANITE, IRON, type Kit, mix, PALE, PAVED, RAW_BOARD, ROOM, SLATE, TARRED, WOOD } from "./kit";
import { block, face, type Look } from "./masonry";
import { lantern, perch, type P3 } from "./pieces";
import { boards, Frame } from "./timber";

export interface HouseLook { lit: number; dyes: readonly number[]; strict: boolean; left: boolean; smoke: boolean }
/** Where its door is: a place before it, and the way out. */
export interface Door { x: number; y: number; z: number; ox: number; oz: number }
interface Hole { u: number; w: number; y: number; h: number; lit: number; door: boolean }
type S = ReturnType<typeof sideOf>;
/** How thick the walls are where one sees it (m), and how high a floor. */
const DEEP = 0.34, FLOOR = 2.45;

export function* cottage(k: Kit, h: House, o: HouseLook): Generator<void, Door> {
  if (h.cover === "hull") return hull(k, h, o);
  if (h.cover === "vault") return vault(k, h, o);
  const f = new Frame(h.x, h.y, h.z, h.turn), old = h.ruin > 0.3, front = h.gable ? 1 : 0, floors = Math.max(1, h.floors), paint = k.pick(o.dyes), l: Look = { lime: o.left ? k.between(0.3, 0.6) : k.between(0.82, 1), foot: 0.8, top: old ? 0.7 : 0.3, dye: k.chance(0.22) ? k.pick([2, 5, 5, 6]) : 0 }, shift = k.shake() * 9;
  const base = (n: number): number => 0.2 + n * FLOOR;
  let door: Door = { x: h.x, y: h.y, z: h.z, ox: 0, oz: 1 };
  for (let n = 0; n < 4; n++) {
    const s = sideOf(f, h.hx, h.hz, n), wide = s.half * 2, holes: Hole[][] = [];
    for (let q = 0; q < floors; q++) {
      const list: Hole[] = [], y = base(q), win = (u: number, w: number): void => { list.push({ u, w, y: y + 0.85, h: k.between(0.95, 1.2), lit: k.chance(o.lit) ? k.between(0.45, 1) : 0.05 * Math.sign(o.lit), door: false }); };
      if (n === front) {
        // Below the door and a window or two, above them windows in the same places.
        const du = wide > 4.6 ? k.between(-0.5, 0.5) * (wide - 3.4) * 0.6 : k.between(-0.2, 0.2);
        if (q === 0) { const w = k.between(0.95, 1.15); list.push({ u: du, w, y: 0.06, h: k.between(2.0, 2.15), lit: k.chance(o.lit * 0.6) ? k.between(0.5, 1) : 0, door: true }); const [x, , z] = s.at(du, 0, 0.8); door = { x, y: h.y, z, ox: s.way[0], oz: s.way[2] }; for (const e of [-1, 1]) { const room = s.half - 0.4 - (e * du + w / 2 + 0.3); if (room > 1.15) win(du + e * (w / 2 + 0.3 + room / 2), k.between(0.75, 0.95)); } }
        else { const m = Math.max(1, Math.round((wide - 1) / 2.1)); for (let i = 0; i < m; i++) win(((i + 0.5) / m - 0.5) * (wide - 1), k.between(0.7, 0.9)); }
      } else if (k.chance(n === (front + 2) % 4 ? 0.25 : 0.42)) win(k.between(-0.25, 0.25) * wide, k.between(0.6, 0.8));
      holes.push(list);
    }
    walls(k, h, s, holes, base, l, shift + n * 7);
    for (const list of holes) for (const q of list) opening(k, s, q, paint, o, old);
    if (s.gable && h.cover === "slate") gable(k, h, s, l, shift, floors, n === front && !old, o);
    if (n === 1) yield;
  }
  if (h.cover === "flat") flat(k, h, f, l); else if (h.ruin > 0.35) rafters(k, h, f); else slates(k, h, f, l, o, k.chance(0.2));
  // A lamp of iron beside the door.
  if (o.lit > 0 && k.chance(0.7)) { const s = sideOf(f, h.hx, h.hz, front), u = holesDoor(door, s) + 0.85, [x, y, z] = s.at(clamp(u, -s.half + 0.2, s.half - 0.2), 2.35, 0.34), [px, py, pz] = s.at(clamp(u, -s.half + 0.2, s.half - 0.2), 2.6, 0); k.use(IRON, 0); k.pole([[px, py, pz], [x, y + 0.22, z]], 0.025, 3); lantern(k, x, y, z, 1.0, 6.5, 1.15); }
  if (h.cover === "slate" && h.ruin < 0.3) for (const e of [-0.85, -0.2, 0.5]) { const [x, y, z] = f.at(e * h.hx, h.wall + h.peak + 0.22, 0); perch(k, x, y, z); }
  yield;
  return door;
}
/** Where along a side the door is. */
const holesDoor = (d: Door, s: S): number => { const [ax, , az] = s.at(0, 0), [bx, , bz] = s.at(1, 0); return (d.x - ax) * (bx - ax) + (d.z - az) * (bz - az); };

/** One side with its openings, floor by floor: between them the wall runs up whole. */
function walls(k: Kit, h: House, s: S, holes: Hole[][], base: (n: number) => number, l: Look, shift: number): void {
  const crest = (u: number): number => h.ruin > 0.55 ? h.wall * (1 - 0.7 * (h.ruin - 0.45) * (0.6 + 0.6 * k.uneven(u + shift, h.z, 1.7, 72))) : h.wall;
  const strip = (u0: number, u1: number, y0: number, y1: number, ragged = false): void => {
    if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return;
    const n = ragged && h.ruin > 0.55 ? Math.max(1, Math.round((u1 - u0) / 0.6)) : 1, rough: Look = { ...l, open: 0.95 };
    for (let i = 0; i < n; i++) { const a = mix(u0, u1, i / n), b = mix(u0, u1, (i + 1) / n), t = ragged ? Math.max(y0 + 0.05, Math.min(y1, crest((a + b) / 2))) : y1; piece(k, s.at, a, b, y0, t, h, rough, shift); }
  };
  holes.forEach((list, q) => {
    const top = q === holes.length - 1, y0 = q ? base(q) : -0.4, y1 = top ? h.wall : base(q + 1), sorted = [...list].sort((a, b) => a.u - b.u); let u = -s.half;
    for (const g of sorted) { const a = g.u - g.w / 2, b = g.u + g.w / 2, up = Math.min(g.y + g.h, y1 - 0.12); g.h = up - g.y; strip(u, a, y0, y1, top); strip(a, b, y0, g.y); strip(a, b, up, y1, top); u = b; }
    strip(u, s.half, y0, y1, top);
  });
}
/** A piece of its wall; what goes with each point hangs on where on the whole wall it is, so that no seam shows. */
function piece(k: Kit, at: Side, u0: number, u1: number, y0: number, y1: number, h: House, l: Look, shift: number, top?: (u: number) => number): void {
  k.use(PALE, l.dye ?? 0, h.dice); const first = k.points, nu = Math.max(1, Math.round((u1 - u0) / 3)), nv = Math.max(1, Math.round((y1 - y0) / 2.6)), [ox, oy, oz] = at(0, 0), [px, py, pz] = at(0, 0, 1);
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const u = mix(u0, u1, i / nu), y = mix(y0, top ? top(u) : y1, j / nv), [x, py_, z] = at(u, y); k.point(x, py_, z, px - ox, py - oy, pz - oz, u + shift, y, clamp((l.foot ?? 0) * clamp(1 - y / 1.5, 0, 1) + (l.top ?? 0) * clamp((y - h.wall + 1.6) / 1.6, 0, 1), 0, 1), l.lime, (l.open ?? 1) * (0.62 + 0.38 * clamp(y / 2.6, 0, 1))); }
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = first + j * (nu + 1) + i; k.quad(a, a + 1, a + nu + 2, a + nu + 1); }
}

/** An opening: the thickness of the wall round it, the room behind, or a door of boards; a sill, and shutters that stand open. */
function opening(k: Kit, s: S, q: Hole, dye: number, o: HouseLook, old: boolean): void {
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, y1 = q.y + q.h, [nx, , nz] = s.way, white: Look = { lime: 1, foot: 0, top: 0 };
  for (const [a, b] of [[[u0, q.y], [u1, q.y]], [[u1, q.y], [u1, y1]], [[u1, y1], [u0, y1]], [[u0, y1], [u0, q.y]]] as const) face(k, s.at(b[0], b[1]), s.at(a[0], a[1]), s.at(a[0], a[1], -DEEP), s.at(b[0], b[1], -DEEP), white, 1, 1, 0.6);
  const shut = q.door && q.lit < 0.25 && !(old && k.chance(0.5));
  if (shut) { k.use(BOARD, dye); boards(k, s.at(u0, q.y, -DEEP * 0.7), s.at(u1, q.y, -DEEP * 0.7), s.at(u1, y1, -DEEP * 0.7), s.at(u0, y1, -DEEP * 0.7), [0, u0], 1, 1, 0.7); }
  else {
    k.use(ROOM, 0); const half = q.w / 2 + 0.6 + k.shake(), floor = q.door ? q.y : q.y - 0.85, first = k.points;
    for (const [u, y] of [[u0, q.y], [u1, q.y], [u1, y1], [u0, y1]] as const) { const [x, py, z] = s.at(u, y, -DEEP); k.point(x, py, z, nx, 0, nz, u - q.u, y - floor, half, 2.4, q.lit); }
    k.quad(first, first + 1, first + 2, first + 3);
  }
  const tiny = k.tiny; k.tiny = true;
  if (!q.door) {
    // Bars across the panes, a sill of slate.
    if (!old) for (const [a0, a1, b0, b1] of [[-0.03, 0.03, 0, q.h], [-q.w / 2, q.w / 2, q.h * 0.55 - 0.03, q.h * 0.55 + 0.03]]) { k.use(BOARD, 8); boards(k, s.at(q.u + a0, q.y + b0, -DEEP + 0.05), s.at(q.u + a1, q.y + b0, -DEEP + 0.05), s.at(q.u + a1, q.y + b1, -DEEP + 0.05), s.at(q.u + a0, q.y + b1, -DEEP + 0.05), [0, 0], 1, 1, 0.7); }
    k.use(BOARD, SLATE); boards(k, s.at(u0 - 0.1, q.y - 0.07, 0.12), s.at(u1 + 0.1, q.y - 0.07, 0.12), s.at(u1 + 0.1, q.y, 0.12), s.at(u0 - 0.1, q.y, 0.12), [0, 0], 1, 1, 0.8); k.use(BOARD, SLATE); boards(k, s.at(u0 - 0.1, q.y, 0.12), s.at(u1 + 0.1, q.y, 0.12), s.at(u1 + 0.1, q.y + 0.02, -0.02), s.at(u0 - 0.1, q.y + 0.02, -0.02), [0, 0], 1, 1, 1);
  } else { k.use(PALE, 0); const [x, y, z] = s.at(q.u, -0.05, 0.36); k.box(x, y, z, q.w / 2 + 0.2, 0.13, 0.36, Math.atan2(nx, nz)); }
  k.tiny = tiny;
  if (q.lit > 0.25) { const [x, y, z] = s.at(q.u, q.y + q.h * 0.55, 0.6); k.lamp(x, y, z, 0.85 * q.lit * Math.sqrt(q.w * q.h), 3.6, 0.55 * Math.min(1.3, q.w * q.h * 0.7)); }
  // Leaves of boards on both sides, flat against the wall; in an old house they hang.
  if (!q.door && k.chance(old ? 0.6 : 0.78)) for (const e of [-1, 1]) { if (old && k.chance(0.4)) continue; const w = q.w * 0.52, sag = old ? 0.3 * k.shake() : 0, a = e < 0 ? u0 - w - 0.02 : u1 + 0.02, b = a + w, x = e < 0 ? 0.10 : 0.05, z = e < 0 ? 0.05 : 0.10; k.use(BOARD, dye); boards(k, s.at(a, q.y - (e < 0 ? sag : 0), x), s.at(b, q.y - (e > 0 ? sag : 0), z), s.at(b, y1 - (e > 0 ? sag : 0), z), s.at(a, y1 - (e < 0 ? sag : 0), x), [0, a], 1, 1, 0.95); }
}

/** The wall under the ridge, raised a little over the slates, with a small window for whoever sleeps there; and often a chimney. */
function gable(k: Kit, h: House, s: S, l: Look, shift: number, floors: number, window: boolean, o: HouseLook): void {
  const W = s.half, up = 0.24, slope = (u: number): number => h.wall + h.peak * (1 - Math.abs(u) / W), top = (u: number): number => h.wall + up + h.peak * (1 - Math.abs(u) / W);
  if (h.ruin > 0.7) return;
  for (const [a, b] of [[-W, 0], [0, W]]) { piece(k, s.at, a, b, h.wall, h.wall, h, { ...l, foot: 0, top: 0 }, shift, top);
    // Its top, limewashed like the wall, and the side of it that looks to the roof.
    const p = (u: number, out: number, y = top(u)): P3 => s.at(u, y, out), c: Look = { lime: Math.min(1, l.lime + 0.1), foot: 0, top: 0, dye: l.dye }; face(k, p(a, 0.04), p(b, 0.04), p(b, -0.36), p(a, -0.36), c); face(k, p(b, -0.36, slope(b) - 0.05), p(a, -0.36, slope(a) - 0.05), p(a, -0.36), p(b, -0.36), c, 1, 1, 0.8); }
  if (window && h.peak > 2) { const y = h.wall + h.peak * 0.22, w = 0.3; k.use(ROOM, 0); const q = k.points, [nx, , nz] = s.way, lit = k.chance(o.lit) ? 0.7 : 0.04 * Math.sign(o.lit); for (const [a, b] of [[-w, 0], [w, 0], [w, 0.8], [-w, 0.8]]) { const [x, py, z] = s.at(a, y + b, 0.02); k.point(x, py, z, nx, 0, nz, a, b + 0.6, 0.9, 1.7, lit); } k.quad(q, q + 1, q + 2, q + 3); if (lit > 0.2) { const p = s.at(0, y + 0.4, 0.5); k.lamp(p[0], p[1], p[2], 0.5, 3, 0.4); } }
  if (floors > 0 && h.ruin < 0.55 && k.chance(0.55)) {
    const [x, , z] = s.at(0, 0, -0.42), y = h.y + h.wall + h.peak, turn = Math.atan2(s.way[0], s.way[2]); block(k, x, z, y - 1.0, y + 0.95, 0.55, 0.36, turn, { lime: l.lime, foot: 0, top: 1 }); block(k, x, z, y + 0.95, y + 1.1, 0.63, 0.44, turn, { lime: l.lime * 0.6, foot: 0, top: 0 });
    for (const e of [-0.26, 0.26]) { k.use(CLAY, 0); k.turned(x + Math.cos(turn) * e, y + 1.08, z - Math.sin(turn) * e, [[0.13, 0], [0.11, 0.35], [0.14, 0.42], [0.02, 0.41]], 6, 1); }
    if (o.smoke && k.smokes.length < 4 && k.chance(0.5)) k.smokes.push({ x, y: y + 1.5, z, strong: k.between(0.4, 0.8) });
    perch(k, x, y + 1.5, z);
  }
}

/** Slates on both slopes, a little hollow with age, a row of light stones along the ridge, and gutters nobody has. `patch`: somebody had to mend it. */
function slates(k: Kit, h: House, f: Frame, l: Look, o: HouseLook, patch: boolean): void {
  const X = h.hx - 0.3, S = h.hz + 0.30, slope = h.peak / h.hz, eave = h.wall - 0.30 * slope + 0.10, ridge = h.wall + h.peak + 0.10, sag = 0.05 + 0.07 * k.shake(), nu = Math.max(2, Math.round(X / 1.3)), dice = k.shake();
  for (const e of [-1, 1]) {
    k.use(BOARD, SLATE, dice);
    k.sheet(nu, 3, (u, v, p) => { const a = (e > 0 ? u - 0.5 : 0.5 - u) * 2 * X, q = f.at(a, mix(eave, ridge, v) - sag * 4 * v * (1 - v) * (1 - (a / X) ** 2) + 0.02 * k.uneven(a + h.x, v * 4, 1.4, 79), e * S * (1 - v)); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = v * Math.hypot(S, h.peak); p.b = a + 20; p.open = 1; });
    k.use(BOARD, SLATE, dice); const a = f.at(-X * e, eave - 0.1, e * S), b = f.at(X * e, eave - 0.1, e * S), c = f.at(X * e, eave, e * S), d = f.at(-X * e, eave, e * S); boards(k, a, b, c, d, [0, 0], 1, 1, 0.7);
    const r = (x: number, z: number, y: number): P3 => f.at(x, ridge + y, z), w = 0.2; face(k, r(-X * e, e * w, -w * slope + 0.05), r(X * e, e * w, -w * slope + 0.05), r(X * e, 0, 0.09), r(-X * e, 0, 0.09), { lime: l.lime * 0.75, foot: 0, top: 0 }, 1, 1, 1);
    if (patch && k.chance(0.6)) { const x = k.between(-0.5, 0.5) * X, w2 = k.between(0.7, 1.2), v0 = k.between(0.15, 0.4), v1 = v0 + 0.32, t = (a: number, v: number): P3 => f.at(a, mix(eave, ridge, v) + 0.04, e * S * (1 - v)); k.use(BOARD, k.chance(0.5) ? RAW_BOARD : k.pick(o.dyes)); if (e > 0) boards(k, t(x - w2, v0), t(x + w2, v0), t(x + w2, v1), t(x - w2, v1)); else boards(k, t(x + w2, v0), t(x - w2, v0), t(x - w2, v1), t(x + w2, v1)); }
  }
}
/** What wind and years leave: the ridge, some rafters, and slates where the battens still hold. */
function rafters(k: Kit, h: House, f: Frame): void {
  const X = h.hx - 0.35, S = h.hz + 0.05, ridge = h.wall + h.peak, eave = h.wall, n = Math.max(3, Math.round(X * 2 / 1.0)), whole = h.ruin < 0.75;
  if (whole) { k.use(WOOD, 0); k.pole([f.at(-X, ridge, 0), f.at(0, ridge - 0.2, 0), f.at(X, ridge - 0.05, 0)], 0.09, 4); }
  for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { if (k.shake() < h.ruin * 0.55) continue; const x = mix(-X, X, i / n), q = whole ? 1 : k.between(0.3, 0.8); k.use(WOOD, 0); k.pole([f.at(x, eave, e * S), f.at(x, mix(eave, ridge, q) - 0.06, e * S * (1 - q))], 0.055, 3); }
  for (let i = 0; i < (h.ruin < 0.85 ? 2 : 1); i++) {
    const e = i ? 1 : -1, w = k.between(0.8, 1.5) * (h.ruin < 0.6 ? 1.5 : 1), x = k.between(-X + w, X - w), q0 = k.between(0, 0.1), q1 = k.between(0.55, 0.95); k.use(BOARD, SLATE);
    k.sheet(6, 3, (u, v, p) => { const a = e > 0 ? u : 1 - u, side = 0.35 * k.uneven(v * 9 + i, h.x + a * 3, 1, 77), q = mix(q0, q1, v) + (v > 0.9 || v < 0.1 ? 0.12 * k.uneven(u * 6, i * 7 + h.x, 1, 78) : 0), [px, y, z] = f.at(x + (a - 0.5) * 2 * w + (a < 0.1 || a > 0.9 ? side : 0), mix(eave, ridge, q) + 0.10, e * S * (1 - q)); p.x = px; p.y = y; p.z = z; p.a = v * 2.4; p.b = a * w * 2; p.open = 0.95; });
  }
}
/** A flat roof with a low wall round it, where one dries fish and looks out for sails. */
function flat(k: Kit, h: House, f: Frame, l: Look): void {
  const X = h.hx, S = h.hz, y = h.wall - 0.55, c = (a: number, b: number, u: number): P3 => f.at(a * X, u, b * S), q: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]], white: Look = { lime: 1, foot: 0, top: 0, dye: l.dye };
  k.use(BOARD, PAVED); k.sheet(1, 1, (u, v, p) => { const [x, py, z] = c((u - 0.5) * 2, (0.5 - v) * 2, y); p.x = x; p.y = py; p.z = z; p.a = u * X * 2; p.b = v * S * 2; p.c = 60; p.open = 0.8; });
  for (let n = 0; n < 4; n++) { const [a, b] = q[n], [a1, b1] = q[(n + 1) % 4], w = 1 - 0.3 / Math.min(X, S); face(k, c(a, b, h.wall), c(a1, b1, h.wall), c(a1 * w, b1 * w, h.wall), c(a * w, b * w, h.wall), white); face(k, c(a1 * w, b1 * w, y), c(a * w, b * w, y), c(a * w, b * w, h.wall), c(a1 * w, b1 * w, h.wall), white, 1, 1, 0.8); }
}

/** Half of an old boat, turned over: its bow looks away from the village, and where it was sawn through there is a door. */
function hull(k: Kit, h: House, o: HouseLook): Door {
  const f = new Frame(h.x, h.y, h.z, h.turn), L = h.hx, W = h.hz + 0.15, T = h.wall + h.peak, old = h.ruin > 0.45, dye = k.chance(0.6) ? TARRED : k.pick([1, 3, 6]), nu = 10, nv = k.fine > 0 ? 7 : 5;
  /** Along it (0 the door, 1 the stem), round it (-1 to 1). */
  const at = (l: number, a: number, out = 0): [number, number, number] => { const w = W * (1 - l ** 2.6 * 0.97), high = T * (1 - 0.10 * l - 0.12 * l ** 4), g = a * Math.PI / 2, s = Math.sin(g), c = Math.cos(g), y = high * Math.max(0, c) ** 0.72; return f.at(L - l * L * 2 + 0.35 * (1 - l) * (y / high), y + out * c - 0.15, (w + out) * Math.sign(s) * Math.abs(s) ** 0.8); };
  k.use(BOARD, dye); k.sheet(nu, nv, (u, v, p) => { const q = at(v, (u - 0.5) * 2); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = v * L * 2; p.b = u * T * 2.4; p.open = 0.6 + 0.4 * Math.sin(u * Math.PI); });
  // Its keel, and rails along the planks.
  k.use(WOOD, 0); k.pole([0, 0.3, 0.6, 0.85, 1].map((l) => at(l, 0, 0.07)), 0.09, 4); for (const a of [-0.55, 0.55]) { k.use(WOOD, 0); k.pole([0, 0.4, 0.75, 1].map((l) => at(l, a, 0.04)), 0.05, 3); }
  // The wall of boards where it was sawn through.
  const s = sideOf(f, L - 0.05, W, 1), n = 8, dw = 0.55, high = Math.min(1.95, T - 0.45), rim = (u: number): number => { const g = Math.asin(clamp(Math.abs(u) / W, 0, 1) ** 1.25); return T * Math.max(0, Math.cos(g)) ** 0.72 - 0.15; }, front = k.chance(0.5) ? RAW_BOARD : 8;
  for (let i = 0; i < n; i++) { let a = mix(-W, W, i / n), b = mix(-W, W, (i + 1) / n); const cut = Math.abs((a + b) / 2) < dw; if (cut) { a = clamp(a, -dw, dw); b = clamp(b, -dw, dw); } k.use(BOARD, front); boards(k, s.at(a, cut ? high : -0.15), s.at(b, cut ? high : -0.15), s.at(b, rim(b)), s.at(a, rim(a)), [0, a], 1, 1, 0.85); }
  const lit = k.chance(o.lit) ? 0.8 : 0.04 * Math.sign(o.lit), [nx, , nz] = s.way; k.use(ROOM, 0); const q = k.points; for (const [u, y] of [[-dw, 0], [dw, 0], [dw, high], [-dw, high]]) { const [x, py, z] = s.at(u, y, -0.12); k.point(x, py, z, nx, 0, nz, u, y, W - 0.2, 2.5, lit); } k.quad(q, q + 1, q + 2, q + 3);
  if (!old || k.chance(0.4)) { const open = k.between(1.7, 2.6), c = Math.cos(open) * dw * 2, out = Math.sin(open) * dw * 2; k.use(BOARD, k.pick(o.dyes)); boards(k, s.at(-dw, 0.02, 0.03), s.at(-dw + c, 0.02, out), s.at(-dw + c, high - 0.05, out), s.at(-dw, high - 0.05, 0.03), [0, 0], 1, 1, 0.9); }
  if (lit > 0.2) { const p = s.at(0, 1.2, 0.6); k.lamp(p[0], p[1], p[2], 0.9, 4, 0.7); }
  { const p = at(0.15, 0, 0.18); perch(k, ...p); const r = at(0.6, 0, 0.18); perch(k, ...r); }
  const [x, , z] = s.at(0, 0, 0.8); return { x, y: h.y, z, ox: nx, oz: nz };
}

/** One of the sheds of those who measure everything: grey blocks, a vault, a door as narrow as a slit, and one white light. */
function vault(k: Kit, h: House, o: HouseLook): Door {
  const f = new Frame(h.x, h.y, h.z, h.turn), l: Look = { lime: 0, strict: true, foot: 0 }, X = h.hx, S = h.hz, n = 8, cut = 0.4, up = h.wall + h.peak * 0.45;
  for (const e of [-1, 1]) { const p = (a: number, y: number): P3 => f.at(a * X * e, y, e * S); face(k, p(-1, -0.4), p(1, -0.4), p(1, h.wall), p(-1, h.wall), l, 2, 1, 0.85); }
  k.use(DRESSED, GRANITE); k.sheet(2, n, (u, v, p) => { const g = v * Math.PI, q = f.at((u - 0.5) * 2 * (X + 0.25), h.wall + Math.sin(g) * h.peak, Math.cos(g) * (S + 0.12)); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = 9; p.b = 9; p.open = 1; });
  for (const e of [1, -1]) {
    const s = sideOf(f, X, S, e > 0 ? 1 : 3), rim = (u: number): number => h.wall + h.peak * Math.sqrt(Math.max(0, 1 - (u / S) ** 2));
    for (let i = 0; i < n; i++) { let a = mix(-S, S, i / n), b = mix(-S, S, (i + 1) / n); const mid = Math.abs(a + b) < 1e-6; if (e > 0) { if (b <= 1e-6) b = Math.min(b, -cut); else if (a >= -1e-6) a = Math.max(a, cut); } if (mid || b - a < 0.01) continue; face(k, s.at(a, -0.4), s.at(b, -0.4), s.at(b, rim(b)), s.at(a, rim(a)), l, 1, 2, 0.85); }
    if (e < 0) continue;
    face(k, s.at(-cut, up), s.at(cut, up), s.at(cut, rim(cut)), s.at(-cut, rim(cut)), l, 1, 1, 0.85);
    const [nx, , nz] = s.way, deep = 0.5; for (const q of [-1, 1]) { const a = s.at(q * cut, 0), b = s.at(q * cut, up), c = s.at(q * cut, up, -deep), d = s.at(q * cut, 0, -deep); if (q < 0) face(k, a, d, c, b, l, 1, 1, 0.45); else face(k, d, a, b, c, l, 1, 1, 0.45); }
    k.use(ROOM, 0); const q = k.points; for (const [u, y] of [[-cut, 0], [cut, 0], [cut, up], [-cut, up]]) { const [x, py, z] = s.at(u, y, -deep); k.point(x, py, z, nx, 0, nz, u, y, cut + 0.8, up + 0.6, o.lit > 0 ? 0.8 : 0.3); } k.quad(q, q + 1, q + 2, q + 3);
    { const p = s.at(0, up * 0.6, 0.6); k.lamp(p[0], p[1], p[2], 1.1, 6, 1.0); }
  }
  const s = sideOf(f, X, S, 1), [x, , z] = s.at(0, 0, 0.8); return { x, y: h.y, z, ox: s.way[0], oz: s.way[2] };
}

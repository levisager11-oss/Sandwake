// A house on the wall of a gorge: a frame of timber filled with wattle and pale plaster, or boards, or stone laid in clay; each
// floor a little farther out than the one below, balconies over nothing, and roofs of split boards with stones on them against
// the wind. Its back is the rock, so nobody has built it one.
import type { Lie } from "../../world/hanging-lie";
import { wallOf, type Home } from "../../world/hanging";
import { sideOf, type Side } from "./hut";
import { BARE, BOARD, clamp, DRESSED, GRANITE, INDIGO, type Kit, LINEN, MADDER, mix, OCHRE, PALE, RAW_BOARD, REDDISH, ROOM, ROSE, SAGE, TARRED, WOOD } from "./kit";
import { cloth, lantern, perch, type P3 } from "./pieces";
import { hang, pot } from "./greens";
import { boards, Frame } from "./timber";

export interface HomeLook { lit: number; dyes: readonly number[]; left: boolean; lie: Lie; far: number; /** Somebody lives there: cloths, plants. */ lived: boolean; smoke: boolean; /** One of the many that stand farther back: nobody will miss what is left out on it. */ plain: boolean }
export interface Door { x: number; y: number; z: number; ox: number; oz: number }
interface Hole { u: number; w: number; y: number; h: number; lit: number; door: boolean; tee?: boolean }
type S = { at: Side; half: number; way: P3 };

export function* cliffhouse(k: Kit, h: Home, o: HomeLook): Generator<void, Door> {
  if (h.make === "black") { cell(k, h); return { x: h.x, y: h.y, z: h.z + h.hz, ox: 0, oz: 1 }; }
  if (h.make === "blocks") { yield* bastion(k, h); return { x: h.x, y: h.y, z: h.z + h.hz, ox: 0, oz: 1 }; }
  // (Those near the table have walls that are really as thick as they look; on the others windows are only laid on.)
  const old = h.ruin > 0.3, near = !o.plain, cut = near && Math.hypot(h.x, h.z + h.hz - o.far) < 50 || h.ruin > 0.5, stone = h.make === "stone", tilt = new Frame(h.x, h.y, h.z, h.turn, h.lx, h.lz);
  const lime = stone ? k.between(0.10, 0.62) : k.between(0.86, 1) - (o.left ? 0.4 : 0), tint = stone ? k.pick([0, 0, OCHRE, ROSE]) : k.pick([0, 0, 0, OCHRE, OCHRE, ROSE, INDIGO]), paint = k.pick(o.dyes), shift = k.shake() * 9, dice = k.shake();
  // (In a plain one the first lit window gives the light of all of them.)
  let door: Door = { x: h.x, y: h.y, z: h.z, ox: 0, oz: 1 }, shines = 0;
  // On which floor its back meets the ground, if it has one: there is another door.
  const behind = ((): number => { if (!h.back) return -1; const [bx, , bz] = tilt.at(0, 0, -h.hz - 0.8), g = o.lie.ground(bx, bz) - h.y; return clamp(Math.round(g / h.high), 0, h.floors - 1); })();
  /** The box of one floor. */
  const level = (q: number): { f: Frame; hz: number } => { const out = h.jut * q; return { f: new Frame(...tilt.at(0, q * h.high, out / 2), h.turn, h.lx, h.lz), hz: h.hz + out / 2 }; };
  for (let q = 0; q < h.floors; q++) {
    const { f, hz } = level(q), top = q === h.floors - 1, boarded = h.make === "boards" || (h.make === "mixed" && top), front = h.balconies.includes(q);
    for (const n of h.back ? [0, 1, 3, 2] : [0, 1, 3]) {
      const s = sideOf(f, h.hx, hz, n), wide = s.half * 2, holes: Hole[] = [], sill = stone ? k.between(0.9, 1.25) : 0.85;
      if (n === 2 && q < behind) continue; // (that side is in the ground)
      const lit = (p: number): number => k.chance(o.lit * p) ? k.between(0.45, 1) : 0.05 * Math.sign(o.lit), win = (u: number, w: number, tall = 1): void => { holes.push({ u, w, y: sill, h: Math.min(h.high - sill - 0.22, stone ? k.between(0.55, 0.8) : k.between(0.95, 1.25) * tall), lit: lit(1), door: false }); };
      const enter = (n === 0 && ((q === 0 && h.deck >= 0) || (q === 0 && stone))) || (n === 2 && q === behind);
      if (enter || (n === 0 && front)) {
        const w = k.between(0.85, 1.05), u = k.between(-0.45, 0.45) * Math.max(0, wide - 3); holes.push({ u, w, y: 0.05, h: Math.min(h.high - 0.35, k.between(1.85, 2.05)), lit: lit(0.8), door: true, tee: stone && k.chance(0.45) });
        if (enter) { const [x, , z] = s.at(u, 0, 0.7); door = { x, y: h.y + q * h.high, z, ox: s.way[0], oz: s.way[2] }; }
        for (const e of [-1, 1]) { const room = s.half - 0.35 - (e * u + w / 2 + 0.25); if (room > 0.95) win(u + e * (w / 2 + 0.25 + room / 2), Math.min(room - 0.15, k.between(0.6, 0.95))); }
      } else if (n === 0) { const m = Math.max(1, Math.round((wide - 0.6) / k.between(1.8, 2.7))); for (let i = 0; i < m; i++) if (!stone || k.chance(0.7)) win(((i + 0.5) / m - 0.5) * (wide - 0.5), k.between(0.55, 0.9)); }
      else if (n !== 2 && near && k.chance(0.34)) win(s.half * (n === 1 ? -1 : 1) * k.between(0.2, 0.62), k.between(0.5, 0.75), 0.9);
      panel(k, h, s, cut ? holes : [], q, { boarded, lime, tint, paint, shift: shift + n * 7, dice, stone });
      for (const g of holes) if (cut) opening(k, s, g, paint, o, old, stone, near); else { pane(k, s, g, h, paint, stone, near ? 1 : shines ? 0 : 1.7); if (g.lit > 0.25) shines++; }
      if (near && !stone && !boarded && n !== 2 && h.cover !== "flat") timbers(k, h, s, holes, near);
      if (n === 0 && front) balcony(k, h, s, q, holes, o, paint, near);
    }
    // Where a floor stands out over the one below, the ends of its beams show.
    if (q && h.jut > 0.1 && near) { const s = sideOf(f, h.hx, hz, 0), m = Math.round(h.hx * 2 / 1.1), tiny = k.tiny; k.tiny = true; for (let i = 0; i <= m; i++) { const u = (i / m - 0.5) * 2 * (h.hx - 0.12); k.use(WOOD, 0); k.pole([s.at(u, -0.10, -h.jut - 0.1), s.at(u, -0.10, 0.14)], 0.085, 3); } k.tiny = tiny; }
    if (q === 0 && !stone) { const a = f.at(-h.hx, -0.06, hz), b = f.at(h.hx, -0.06, hz), c = f.at(h.hx, -0.06, -hz), d = f.at(-h.hx, -0.06, -hz); k.use(BOARD, RAW_BOARD); boards(k, d, c, b, a, [0, 0], 1, 1, 0.35); }
  }
  yield;
  const { f, hz } = level(h.floors - 1), roof = new Frame(...f.at(0, h.high, 0), h.turn, h.lx, h.lz);
  if (h.ruin > 0.5 && h.cover !== "none") bones(k, h, roof, hz); else if (h.cover === "gable") gable(k, h, roof, hz, o, near, lime, tint); else if (h.cover === "shed") shed(k, h, roof, hz, near); else flat(k, h, roof, hz, lime, tint, near);
  if (h.ruin < 0.3 && h.cover !== "none") { const p = h.cover === "gable" ? roof.at(0, h.peak + 0.2, hz * 0.6) : h.cover === "shed" ? roof.at(h.hx * 0.5, 0.25, hz + 0.6) : roof.at(-h.hx * 0.6, 0.5, hz - 0.1); perch(k, ...p); }
  if (o.smoke && h.ruin < 0.3 && k.smokes.length < 5 && k.chance(0.35)) chimney(k, h, roof, hz);
  yield;
  return door;
}

/** What one side of a floor is made of; between its openings it runs from the floor to the next. */
interface Skin { boarded: boolean; lime: number; tint: number; paint: number; shift: number; dice: number; stone: boolean }
function panel(k: Kit, h: Home, s: S, holes: Hole[], q: number, w: Skin): void {
  const low = q ? -0.02 : -0.10, high = h.high + 0.02, broken = h.ruin > 0.55, crest = (u: number): number => broken && q === h.floors - 1 ? high * clamp(1.35 - (h.ruin - 0.3) * (0.9 + 0.8 * k.uneven(u + w.shift, h.x, 1.7, 72)), 0.12, 1) : high;
  const strip = (u0: number, u1: number, y0: number, y1: number, top = false): void => {
    if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return;
    const n = top && broken && q === h.floors - 1 ? Math.max(1, Math.round((u1 - u0) / 1.1)) : 1;
    for (let i = 0; i < n; i++) {
      const a = mix(u0, u1, i / n), b = mix(u0, u1, (i + 1) / n), t = top ? Math.max(y0 + 0.05, Math.min(y1, crest((a + b) / 2))) : y1;
      if (w.boarded) { k.use(BOARD, RAW_BOARD, w.dice); boards(k, s.at(a, y0), s.at(b, y0), s.at(b, t), s.at(a, t), [y0 + q * h.high, a + w.shift], Math.max(1, Math.round((b - a) / 3)), 1, 0.9); continue; }
      // (Rain runs down from the eaves, and at the foot of a house it splashes up.)
      k.use(PALE, w.tint + REDDISH, w.dice); const first = k.points, nu = Math.max(1, Math.round((b - a) / 3)), [ox, oy, oz] = s.at(0, 0), [px, py, pz] = s.at(0, 0, 1);
      for (let j = 0; j < 2; j++) for (let c = 0; c <= nu; c++) { const u = mix(a, b, c / nu), y = j ? t : y0, [x, yy, z] = s.at(u, y), up = y + q * h.high; k.point(x, yy, z, px - ox, py - oy, pz - oz, u + w.shift, up, clamp((q ? 0.10 : 0.62 * clamp(1 - y / 1.6, 0, 1)) + (j ? 0.30 : 0.06), 0, 1), w.lime, 0.95); }
      for (let c = 0; c < nu; c++) k.quad(first + c, first + c + 1, first + c + nu + 2, first + c + nu + 1);
    }
  };
  let u = -s.half;
  for (const g of [...holes].sort((a, b) => a.u - b.u)) { const a = g.u - g.w / 2, b = g.u + g.w / 2, up = Math.min(g.y + g.h, high - 0.12); g.h = up - g.y; strip(u, a, low, high, true); strip(a, b, low, g.y); strip(a, b, up, high, true); u = b; }
  strip(u, s.half, low, high, true);
}
/** A flat timber on a wall, from one place on it to another. */
function batten(k: Kit, s: S, u0: number, y0: number, u1: number, y1: number, half: number, out = 0.06): void {
  const du = u1 - u0, dy = y1 - y0, l = Math.hypot(du, dy) || 1, nu = -dy / l * half, ny = du / l * half, p = (e: number, t: number, d: number): P3 => s.at(mix(u0, u1, t) + nu * e, mix(y0, y1, t) + ny * e, d);
  // (Nobody comes nearer than a stone's throw: what is behind its front is left out.)
  k.use(BOARD, RAW_BOARD); boards(k, p(-1, 1, out), p(1, 1, out), p(1, 0, out), p(-1, 0, out), [0, 0], 1, 1, 0.95);
}
/** The frame that shows in a plastered wall: posts at the corners and between the windows, a rail, and here and there a brace. */
function timbers(k: Kit, h: Home, s: S, holes: readonly Hole[], near: boolean): void {
  const H = h.high, W = s.half; if (h.ruin > 0.85) return;
  for (const e of [-1, 1]) batten(k, s, e * (W - 0.09), -0.05, e * (W - 0.09), H, 0.10);
  batten(k, s, -W, 0.02, W, 0.02, 0.10, 0.07); if (!near) return;
  const free = (u: number): boolean => Math.abs(u) < W - 0.6 && holes.every((g) => Math.abs(g.u - u) > g.w / 2 + 0.16), posts: number[] = [-W + 0.09, W - 0.09];
  for (const g of holes) for (const e of [-1, 1]) { const u = g.u + e * (g.w / 2 + 0.12); if (Math.abs(u) < W - 0.5 && posts.every((p) => Math.abs(p - u) > 0.45) && holes.every((q) => q === g || Math.abs(q.u - u) > q.w / 2 + 0.05)) { posts.push(u); batten(k, s, u, 0.1, u, H, 0.07); } }
  posts.sort((a, b) => a - b); for (let i = 0; i + 1 < posts.length; i++) { const a = posts[i], b = posts[i + 1]; if (b - a > 0.8 && b - a < 2.3 && free((a + b) / 2) && k.shake() < 0.55) { const e = k.shake() < 0.5; batten(k, s, e ? a : b, 0.15, e ? b : a, H - 0.05, 0.06); } }
}

/** An opening: how thick the wall is, the room behind it, or a door; a lintel, a sill, bars, and leaves of boards that stand open. */
function opening(k: Kit, s: S, q: Hole, dye: number, o: HomeLook, old: boolean, stone: boolean, near: boolean): void {
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, y1 = q.y + q.h, deep = stone ? 0.32 : 0.16, [nx, , nz] = s.way, shut = q.door && q.lit < 0.25 && !old && !stone;
  k.use(stone ? PALE : WOOD, stone ? REDDISH : 0);
  if (near) for (const [a, b] of [[[u1, q.y], [u1, y1]], [[u1, y1], [u0, y1]], [[u0, y1], [u0, q.y]]] as const) { if (stone) { const f = k.points; for (const p of [s.at(b[0], b[1]), s.at(a[0], a[1]), s.at(a[0], a[1], -deep), s.at(b[0], b[1], -deep)]) k.point(p[0], p[1], p[2], -(a[1] - b[1]) * nz, a[0] - b[0], (a[1] - b[1]) * nx, 0, 0, 0, 0.7, 0.45); k.quad(f, f + 1, f + 2, f + 3); } else boards(k, s.at(b[0], b[1]), s.at(a[0], a[1]), s.at(a[0], a[1], -deep), s.at(b[0], b[1], -deep), [0, 0], 1, 1, 0.5); }
  if (shut) { k.use(BOARD, dye); boards(k, s.at(u0, q.y, -deep * 0.6), s.at(u1, q.y, -deep * 0.6), s.at(u1, y1, -deep * 0.6), s.at(u0, y1, -deep * 0.6), [0, u0], 1, 1, 0.75); }
  else { k.use(ROOM, 0); const half = q.w / 2 + 0.6 + k.shake(), first = k.points, floor = q.door ? q.y : q.y - 0.85; for (const [u, y] of [[u0, q.y], [u1, q.y], [u1, y1], [u0, y1]] as const) { const [x, py, z] = s.at(u, y, -deep); k.point(x, py, z, nx, 0, nz, u - q.u, y - floor, half, 2.45, q.lit); } k.quad(first, first + 1, first + 2, first + 3); }
  if (q.tee) { // Doors as wide as a load above and as narrow as two feet below.
    k.use(PALE, REDDISH); for (const e of [-1, 1]) { const a = e < 0 ? u0 : u1 - q.w * 0.27, b = a + q.w * 0.27, f = k.points; for (const [u, y] of [[a, q.y], [b, q.y], [b, q.y + q.h * 0.46], [a, q.y + q.h * 0.46]]) { const [x, py, z] = s.at(u, y, -0.02); k.point(x, py, z, nx, 0, nz, u, y, 0.4, 0.5, 0.8); } k.quad(f, f + 1, f + 2, f + 3); }
  }
  const tiny = k.tiny; k.tiny = near;
  if (near) {
    batten(k, s, u0 - 0.16, y1 + 0.06, u1 + 0.16, y1 + 0.06, 0.075, 0.09); if (!q.door) batten(k, s, u0 - 0.13, q.y - 0.05, u1 + 0.13, q.y - 0.05, 0.05, stone ? 0.05 : 0.14);
    if (!q.door && !old && !stone) batten(k, s, q.u, q.y, q.u, y1, 0.03, -deep + 0.06);
  }
  k.tiny = tiny;
  if (q.lit > 0.25) { const [x, y, z] = s.at(q.u, q.y + q.h * 0.55, 0.6); k.lamp(x, y, z, 0.85 * q.lit * Math.sqrt(q.w * q.h), 3.6, 0.55 * Math.min(1.3, q.w * q.h * 0.75)); }
  if (!q.door && !stone && k.chance(old ? 0.5 : 0.8)) for (const e of [-1, 1]) {
    // (Flat against the wall, or half open; those of an old house hang by one hinge.)
    if (old && k.chance(0.4)) continue; const w = q.w * 0.5, open = k.chance(0.6) ? 2.95 : k.between(1.7, 2.6), c = Math.cos(open) * w * -e, d = Math.sin(open) * w + 0.05, hinge = e < 0 ? u0 : u1, sag = old ? 0.3 * k.shake() : 0; k.use(BOARD, dye);
    const p: [P3, P3, P3, P3] = [s.at(hinge, q.y, 0.05), s.at(hinge + c, q.y - sag, d), s.at(hinge + c, y1 - sag, d), s.at(hinge, y1, 0.05)]; if (e < 0) boards(k, p[1], p[0], p[3], p[2], [0, u0], 1, 1, 0.95); else boards(k, ...p, [0, u0], 1, 1, 0.95);
  }
  if (near && o.lived && !q.door && !stone && k.chance(0.3)) { const [x, y, z] = s.at(q.u, q.y - 0.02, 0.22); pot(k, x, y, z, Math.atan2(nx, nz), q.w * 0.42, k.pick([0, 1, 3])); }
  if (q.door && stone && o.lived && near && k.chance(0.5)) { const w = q.w * 0.5; cloth(k, s.at(q.u - w, y1 - 0.02, 0.03), s.at(q.u + w * 0.5, y1, 0.04), s.at(q.u + w * 0.4, q.y + 0.25, 0.09), s.at(q.u - w, q.y + 0.2, 0.09), k.pick(o.dyes), 0.03, [0.03, 0.2], 3, 3); }
  if (q.door && o.lit > 0 && k.chance(0.5)) { const e = k.chance(0.5) ? 1 : -1, [x, y, z] = s.at(clamp(q.u + e * (q.w / 2 + 0.3), -s.half + 0.2, s.half - 0.2), y1 - 0.05, 0.28); lantern(k, x, y, z, 1.0, 6.5, 1.15); }
}

/** The same as one sees it from a stone's throw on: a dark surround, the room in it, and leaves of boards. */
function pane(k: Kit, s: S, q: Hole, h: Home, dye: number, stone: boolean, power: number): void {
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, top = Math.min(q.y + q.h, h.high - 0.1), [nx, , nz] = s.way, e = stone ? 0.10 : 0.14, w = stone ? 0.05 : 0;
  // (Narrower above than below, as those who build with clay like it.)
  k.use(WOOD, 0); { const f = k.points; for (const [u, y] of [[u0 - e - w, q.y - (q.door ? 0 : e)], [u1 + e + w, q.y - (q.door ? 0 : e)], [u1 + e, top + e], [u0 - e, top + e]] as const) { const [x, py, z] = s.at(u, y, 0.03); k.point(x, py, z, nx, 0, nz, u, y, 0, 0, 0.75); } k.quad(f, f + 1, f + 2, f + 3); }
  const half = q.w / 2 + 0.6 + k.shake(), floor = q.door ? q.y : q.y - 0.85, f = k.points; k.use(ROOM, 0); for (const [u, y] of [[u0, q.y], [u1, q.y], [u1, top], [u0, top]] as const) { const [x, py, z] = s.at(u, y, 0.05); k.point(x, py, z, nx, 0, nz, u - q.u, y - floor, half, 2.45, q.lit); } k.quad(f, f + 1, f + 2, f + 3);
  if (q.lit > 0.25) { const [x, y, z] = s.at(q.u, q.y + q.h * 0.55, 0.6); k.lamp(x, y, z, 0.85 * power * q.lit * Math.sqrt(q.w * q.h), 3.6 * Math.max(1, power * 0.8), 0.55 * Math.min(1.3, q.w * q.h * 0.75)); }
  if (stone || q.door || h.dice > 0.96 || !k.chance(0.5)) return;
  for (const g of [-1, 1]) { const a = g < 0 ? u0 - q.w * 0.5 - 0.04 : u1 + 0.04, b = a + q.w * 0.5; k.use(BOARD, dye); boards(k, s.at(a, q.y, 0.07), s.at(b, q.y, 0.07), s.at(b, top, 0.07), s.at(a, top, 0.07), [0, a], 1, 1, 0.95); }
}

/** A balcony over nothing: a floor on brackets, a parapet of boards, posts up to the eaves, and what hangs over it. */
function balcony(k: Kit, h: Home, s: S, q: number, holes: readonly Hole[], o: HomeLook, paint: number, near: boolean): void {
  const door = holes.find((g) => g.door), half = k.chance(0.5) || h.hx < 2.4 ? s.half : s.half * k.between(0.6, 0.8), mid = clamp(door?.u ?? 0, -s.half + half, s.half - half), d = k.between(1.0, 1.45), u0 = mid - half, u1 = mid + half, y = -0.06, rail = 0.95, old = h.ruin > 0.3;
  k.use(BOARD, RAW_BOARD); boards(k, s.at(u0, y, d), s.at(u1, y, d), s.at(u1, y, 0), s.at(u0, y, 0), [0, u0], 1, 1, 0.9); if (near) batten(k, s, u0 - 0.05, y - 0.08, u1 + 0.05, y - 0.08, 0.09, d + 0.05);
  const n = near ? Math.max(1, Math.round(half * 2 / 1.9)) : 0;
  if (n) for (let i = 0; i <= n; i++) { const u = mix(u0 + 0.08, u1 - 0.08, i / n); k.use(WOOD, 0); k.pole([s.at(u, y - 0.15, d - 0.12), s.at(u, y - 0.15 - d * 0.95, 0)], 0.055, 3); if (!old || k.chance(0.6)) { k.use(WOOD, 0); k.pole([s.at(u, y, d - 0.05), s.at(u, q === h.floors - 1 && near ? h.high - 0.1 : rail + 0.12, d - 0.05)], 0.05, 3); } }
  if (old && k.chance(0.5)) return;
  // Boards stand upright in the parapet, some of them painted once.
  const dye = k.chance(0.35) ? paint : RAW_BOARD; k.use(BOARD, dye); boards(k, s.at(u0, 0.12, d), s.at(u1, 0.12, d), s.at(u1, rail, d), s.at(u0, rail, d), [0, u0], 1, 1, 0.95);
  for (const e of near ? [-1, 1] : []) { const u = e < 0 ? u0 : u1; k.use(BOARD, dye); if (e < 0) boards(k, s.at(u, 0.12, 0), s.at(u, 0.12, d), s.at(u, rail, d), s.at(u, rail, 0), [0, 0], 1, 1, 0.9); else boards(k, s.at(u, 0.12, d), s.at(u, 0.12, 0), s.at(u, rail, 0), s.at(u, rail, d), [0, 0], 1, 1, 0.9); }
  if (near) k.use(WOOD, 0); if (near) k.pole([s.at(u0, rail + 0.03, 0), s.at(u0, rail + 0.03, d), s.at(u1, rail + 0.03, d), s.at(u1, rail + 0.03, 0)], 0.045, 3);
  if (!o.lived) return;
  const what = k.roll();
  if (what < 0.42) { const w = Math.min(half * 0.8, k.between(0.6, 1.2)), u = k.between(u0 + w, u1 - w), dyed = k.pick([...o.dyes, LINEN]), long = k.between(0.8, 1.5); cloth(k, s.at(u - w, rail + 0.1, d + 0.05), s.at(u + w, rail + 0.1, d + 0.05), s.at(u + w, rail + 0.1 - long, d + 0.07), s.at(u - w, rail + 0.1 - long, d + 0.07), dyed, 0.02, [0.01, 0.10], 3, 3); }
  else if (what < 0.75) { const w = half * k.between(0.4, 0.9), u = k.between(u0 + w, Math.max(u0 + w, u1 - w)), a = s.at(u - w, rail + 0.06, d + 0.04), b = s.at(u + w, rail + 0.06, d + 0.04); hang(k, a, b, s.way, k.between(0.7, near ? 2.2 : 1.6), k.pick([0, 1, 1, 3])); }
}

/** One of a long row of cells: boards black with tar, a steep lid of the same, and one slit from the floor to the eaves. */
function cell(k: Kit, h: Home): void {
  const f = new Frame(h.x, h.y, h.z, h.turn), H = h.high, cut = 0.3, out = 0.9, tar = (a: P3, b: P3, c: P3, d: P3, open: number): void => { k.use(BOARD, TARRED, 0.4); boards(k, a, b, c, d, [0, 0], 1, 1, open); };
  for (const n of [0, 1, 3]) {
    const s = sideOf(f, h.hx, h.hz, n), W = s.half; if (n) { tar(s.at(-W, 0), s.at(W, 0), s.at(W, H), s.at(-W, H), 0.8); continue; }
    tar(s.at(-W, 0), s.at(-cut, 0), s.at(-cut, H), s.at(-W, H), 0.9); tar(s.at(cut, 0), s.at(W, 0), s.at(W, H), s.at(cut, H), 0.9);
    const [nx, , nz] = s.way, top = H - 0.25; tar(s.at(-cut, top), s.at(cut, top), s.at(cut, H), s.at(-cut, H), 0.8); k.use(ROOM, 0); const q = k.points; for (const [u, y] of [[-cut, 0], [cut, 0], [cut, top], [-cut, top]]) { const p = s.at(u, y, -0.25); k.point(p[0], p[1], p[2], nx, 0, nz, u, y, 1.6, H, 0.75); } k.quad(q, q + 1, q + 2, q + 3);
    const p = s.at(0, 1.5, 0.7); k.lamp(p[0], p[1], p[2], 1.0, 5, 0.8);
  }
  const X = h.hx + 0.06, low = H - 0.35, z = h.hz + out; tar(f.at(-X, low, z), f.at(X, low, z), f.at(X, H + h.peak, -h.hz), f.at(-X, H + h.peak, -h.hz), 1); tar(f.at(-X, low - 0.18, z), f.at(X, low - 0.18, z), f.at(X, low, z), f.at(-X, low, z), 0.8);
}
/** A block of grey stone, seven or eleven floors high, by somebody who has measured everything: slits in ranks, and in the middle one (its dice tell) a line of light from its foot to its top. */
function* bastion(k: Kit, h: Home): Generator<void> {
  const f = new Frame(h.x, h.y, h.z, h.turn), wall = wallOf(h), slit = h.dice > 0.9, cut = slit ? 0.62 : 0, stone = (a: P3, b: P3, c: P3, d: P3, nu: number, nv: number, open: number): void => { k.use(DRESSED, GRANITE, 0.5); k.sheet(nu, nv, (u, v, p) => { p.x = mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v); p.y = mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v); p.z = mix(mix(a[2], b[2], u), mix(d[2], c[2], u), v); p.a = 9; p.b = 3; p.c = 0; p.d = 0; p.open = open * mix(0.75, 1, v); }); };
  for (const n of h.back ? [0, 1, 2, 3] : [0, 1, 3]) {
    const s = sideOf(f, h.hx, h.hz, n), W = s.half, [nx, , nz] = s.way, nv = Math.max(2, Math.round(wall / 6)), mid = n === 0 && slit;
    // (Its walls lean in a little, as those of dams do.)
    const lean = 0.022, at = (u: number, y: number, out = 0): P3 => s.at(u * (1 - lean * y / W), y, out - lean * y * 1.2);
    if (mid) { stone(at(-W, 0), at(-cut, 0), at(-cut, wall), at(-W, wall), 2, nv, 0.95); stone(at(cut, 0), at(W, 0), at(W, wall), at(cut, wall), 2, nv, 0.95); } else stone(at(-W, 0), at(W, 0), at(W, wall), at(-W, wall), Math.max(1, Math.round(W / 5)), nv, 0.95);
    if (mid) {
      const deep = 0.9, up = wall - 1.8; stone(at(-cut, up), at(cut, up), at(cut, wall), at(-cut, wall), 1, 1, 0.95); for (const e of [-1, 1]) { const a = at(e * cut, 0), b = at(e * cut, 0, -deep), c = at(e * cut, up, -deep), d = at(e * cut, up); if (e > 0) stone(a, b, c, d, 1, 3, 0.4); else stone(b, a, d, c, 1, 3, 0.4); }
      k.use(ROOM, 0); const q = k.points; for (const [u, y] of [[-cut, 0], [cut, 0], [cut, up], [-cut, up]]) { const p = at(u, y, -deep); k.point(p[0], p[1], p[2], nx, 0, nz, u, y, cut + 0.5, up + 0.5, 1); } k.quad(q, q + 1, q + 2, q + 3);
      for (let y = 1.6, i = 0; y < up; y += 4.2, i++) { const p = at(0, y, 0.9); k.lamp(p[0], p[1], p[2], 1.5, 8, 0); if (i % 3 === 1) { const l = at(0, y, -0.2); k.lamps.push({ x: l[0], y: l[1], z: l[2], power: 0, reach: 1, star: 2.2, dice: 0.5 }); } }
    }
    const m = Math.max(1, Math.round(W * 2 / 3.1)), bright = h.side > 0 ? 0.5 : 0.35; if (n === 0 || n === 2) for (let i = 0; i < m; i++) { const u = ((i + 0.5) / m - 0.5) * 2 * (W - 0.8); if (mid && Math.abs(u) < 1.6) continue; for (let q = 0; q < h.floors; q++) { if (n === 2 && q < 2 || (i * 7 + q * 11 + Math.round(h.x)) % 6 !== 0) continue; /* (few and tall, far apart: a wall that shuts people out, no house with many rooms) */ const y0 = q * h.high + 0.7, on = (i * 5 + q * 3) % 7 < 2; k.use(ROOM, 0); const g = k.points; for (const [a, b] of [[-0.17, 0], [0.17, 0], [0.17, 3.1], [-0.17, 3.1]]) { const p = at(u + a, y0 + b, 0.04); k.point(p[0], p[1], p[2], nx, 0, nz, a, b + 0.5, 0.9, 2.8, on ? bright : 0.02); } k.quad(g, g + 1, g + 2, g + 3); if (on) { const p = at(u, y0 + 0.9, 0.4); k.lamp(p[0], p[1], p[2], 0.5, 3, 0.5); } } }
    // One course that stands out, high up, and the edge of the roof.
    for (const [y, w, d] of [[wall - 1.2, 0.35, 0.28], [wall + 0.35, 0.36, 0.12]]) { stone(at(-W - d, y - w, d), at(W + d, y - w, d), at(W + d, y + w, d), at(-W - d, y + w, d), 1, 1, 1); stone(at(-W - d, y + w, d), at(W + d, y + w, d), at(W + d, y + w, -0.6), at(-W - d, y + w, -0.6), 1, 1, 1); stone(at(-W - d, y - w, 0), at(W + d, y - w, 0), at(W + d, y - w, d), at(-W - d, y - w, d), 1, 1, 0.4); }
    yield;
  }
  const c = (a: number, b: number, y: number): P3 => f.at(a * h.hx * 0.97, y, b * h.hz * 0.97); stone(c(-1, 1, wall - 0.1), c(1, 1, wall - 0.1), c(1, -1, wall - 0.1), c(-1, -1, wall - 0.1), 1, 1, 0.9); stone(c(-1, -1, 0), c(1, -1, 0), c(1, 1, 0), c(-1, 1, 0), 1, 1, 0.3);
}

// --- Roofs ----------------------------------------------------------------------------------------------------------
/** Split boards in courses, each lapped over the next one down: between two edges, `a` to `b` at the eaves and `d` to `c` at the top. Stones and poles hold them down. */
function courses(k: Kit, a: P3, b: P3, c: P3, d: P3, near: boolean): void {
  const at = (u: number, v: number, up = 0): P3 => [mix(mix(a[0], b[0], u), mix(d[0], c[0], u), v), mix(mix(a[1], b[1], u), mix(d[1], c[1], u), v) + up, mix(mix(a[2], b[2], u), mix(d[2], c[2], u), v)], wide = Math.hypot(b[0] - a[0], b[2] - a[2]), long = Math.hypot(d[0] - a[0], d[1] - a[1], d[2] - a[2]), rows = near ? Math.max(2, Math.round(long / 2.1)) : 1, m = near ? Math.max(1, Math.round(wide / 2.6)) : 1;
  for (let r = 0; r < rows; r++) for (let i = 0; i < m; i++) {
    const u0 = i / m, u1 = (i + 1) / m, v0 = r / rows - (r ? 0.10 : 0) / rows - 0.05 * k.shake() / rows, v1 = (r + 1) / rows, lift = 0.05 + 0.05 * k.shake(); k.use(BOARD, RAW_BOARD);
    boards(k, at(u0, v0, lift + 0.05), at(u1, v0, lift + 0.05), at(u1, v1, 0.02), at(u0, v1, 0.02), [r * 1.7 + k.shake(), u0 * wide], 1, 1, 0.98); if (near || !r) { k.use(BOARD, RAW_BOARD); boards(k, at(u0, v0, lift - 0.05), at(u1, v0, lift - 0.05), at(u1, v0, lift + 0.05), at(u0, v0, lift + 0.05), [0, u0 * wide], 1, 1, 0.7); }
  }
  for (const e of [0, 1]) { const p = at(e, 0, -0.10), q = at(e, 1, -0.10), r = at(e, 1, 0.08), t = at(e, 0, 0.12); k.use(BOARD, RAW_BOARD); if (e) boards(k, p, q, r, t, [0, 0], 1, 1, 0.8); else boards(k, q, p, t, r, [0, 0], 1, 1, 0.8); }
  if (!near) return;
  const tiny = k.tiny; k.tiny = true;
  for (let r = 1; r < rows; r++) { const v = r / rows + 0.02; k.use(WOOD, 0); k.pole([at(-0.01, v, 0.13), at(1.01, v, 0.13)], 0.04, 3); const n = Math.max(2, Math.round(wide / 1.4)); for (let i = 0; i < n; i++) { if (k.shake() < 0.3) continue; stone(k, at((i + 0.3 + 0.4 * k.shake()) / n, v + 0.05, 0.08), 0.15 + 0.13 * k.shake()); } }
  k.tiny = tiny;
}
/** A stone that somebody has put there: it has a top and five sides. */
function stone(k: Kit, [x, y, z]: P3, r: number): void { k.use(PALE, REDDISH); const f = k.points, turn = k.shake() * 6; k.point(x, y + r * 1.05, z, 0, 1, 0, x, y, 0, 0.3, 1); for (let i = 0; i < 5; i++) { const a = turn - i / 5 * 6.283, w = r * (0.85 + 0.4 * k.shake()); k.point(x + Math.cos(a) * w * 1.2, y, z + Math.sin(a) * w, Math.cos(a), 0.35, Math.sin(a), x + i, y, 0.2, 0.2, 0.75); } for (let i = 0; i < 5; i++) k.corner(f, f + 1 + i, f + 1 + (i + 1) % 5); }
/** One slope, down from the rock to over the balcony. */
function shed(k: Kit, h: Home, f: Frame, hz: number, near: boolean): void {
  const X = h.hx + 0.45, out = 0.95, slope = h.peak / (hz * 2), low = 0.12 - out * slope;
  courses(k, f.at(-X, low, hz + out), f.at(X, low, hz + out), f.at(X, h.peak + 0.12, -hz), f.at(-X, h.peak + 0.12, -hz), near);
  // The wall under it at both sides, and its rafters.
  for (const e of [-1, 1]) { const p = [f.at(e * h.hx, 0, hz), f.at(e * h.hx, 0, -hz), f.at(e * h.hx, h.peak, -hz)]; k.use(BOARD, RAW_BOARD); const [nx, ny, nz] = f.way(e, 0, 0), q = k.points; p.forEach(([x, y, z], i) => k.point(x, y, z, nx, ny, nz, y, i ? hz * 2 : 0, 0, 0, 0.7)); if (e > 0) k.corner(q, q + 1, q + 2); else k.corner(q, q + 2, q + 1); }
  const tiny = k.tiny; k.tiny = true; const n = near ? Math.round(X * 2 / 1.3) : 0; for (let i = 0; i <= n && n; i++) { const x = mix(-X + 0.1, X - 0.1, i / n); k.use(WOOD, 0); k.pole([f.at(x, low - 0.09, hz + out - 0.05), f.at(x, -0.05, hz - 0.1)], 0.07, 3); } k.tiny = tiny;
}
/** Two slopes, the ridge pointing out over the gorge, and under it a wall of boards with a small window. */
function gable(k: Kit, h: Home, f: Frame, hz: number, o: HomeLook, near: boolean, lime: number, tint: number): void {
  const X = h.hx + 0.6, out = 1.0, slope = h.peak / h.hx, low = -0.6 * slope + 0.12, top = h.peak + 0.12;
  courses(k, f.at(X, low, hz + out), f.at(X, low, -hz), f.at(0, top, -hz), f.at(0, top, hz + out), near); courses(k, f.at(-X, low, -hz), f.at(-X, low, hz + out), f.at(0, top, hz + out), f.at(0, top, -hz), near);
  k.use(WOOD, 0); k.pole([f.at(0, top + 0.14, hz + out + 0.1), f.at(0, top + 0.14, -hz)], 0.10, 4);
  const [nx, ny, nz] = f.way(0, 0, 1), first = k.points; if (h.make === "plaster" && k.chance(0.5)) k.use(PALE, tint + REDDISH); else k.use(BOARD, RAW_BOARD);
  for (const [u, y] of [[-h.hx, 0], [h.hx, 0], [0, h.peak]]) { const [x, py, z] = f.at(u, y, hz); if (k.stuff === PALE) k.point(x, py, z, nx, ny, nz, u, y, 0.2, lime, 0.8); else k.point(x, py, z, nx, ny, nz, y, u, 0, 0, 0.8); } k.corner(first, first + 1, first + 2);
  // Boards along its edge, crossed at the tip; a purlin on each side carries what stands out.
  for (const e of [-1, 1]) { const a = f.at(e * X, low - 0.05, hz + out), b = f.at(-e * 0.12, top + 0.1 * slope, hz + out); k.use(BOARD, RAW_BOARD); const c = 0.13, lo: P3 = [a[0], a[1] - c, a[2]], hi: P3 = [b[0], b[1] - c, b[2]], a1: P3 = [a[0], a[1] + c, a[2]], b1: P3 = [b[0], b[1] + c, b[2]]; if (e > 0) boards(k, lo, a1, b1, hi, [0, 0], 1, 1, 0.95); else boards(k, a1, lo, hi, b1, [0, 0], 1, 1, 0.95); if (near) { k.use(WOOD, 0); k.pole([f.at(e * h.hx * 0.96, -0.02, hz - 0.2), f.at(e * h.hx * 0.96, -0.02, hz + out - 0.1)], 0.085, 4); } }
  if (h.peak > 0.9 && near) { const w = 0.24, y = h.peak * 0.22; k.use(ROOM, 0); const lit = k.chance(o.lit) ? 0.8 : 0.04 * Math.sign(o.lit), q = k.points; for (const [a, b] of [[-w, 0], [w, 0], [w, 0.55], [-w, 0.55]]) { const [x, py, z] = f.at(a, y + b, hz + 0.02); k.point(x, py, z, nx, 0, nz, a, b + 0.6, 0.9, 1.7, lit); } k.quad(q, q + 1, q + 2, q + 3); if (lit > 0.2) { const p = f.at(0, y + 0.3, hz + 0.5); k.lamp(p[0], p[1], p[2], 0.5, 3, 0.4); } }
}
/** Beams, sticks and trodden clay, with a low wall round it: where one sits in the evening, and dries whatever has to be dried. The beams stick out in front. */
function flat(k: Kit, h: Home, f: Frame, hz: number, lime: number, tint: number, near: boolean): void {
  const X = h.hx, up = h.make === "black" ? 0.9 : 0.42, w = 0.22, look = h.make === "black" ? DRESSED : PALE, dye = look === DRESSED ? GRANITE : (h.dice > 0.96 ? MADDER : tint) + REDDISH;
  const face = (a: P3, b: P3, c: P3, d: P3, open: number): void => { k.use(look, dye); const q = k.points, ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - a[0], vy = d[1] - a[1], vz = d[2] - a[2]; for (const [p, u, v] of [[a, 0, 0], [b, 1, 0], [c, 1, 1], [d, 0, 1]] as const) k.point(p[0], p[1], p[2], uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, look === DRESSED ? 9 : u * Math.hypot(ux, uy, uz), look === DRESSED ? 3 : v * Math.hypot(vx, vy, vz) + h.high, look === DRESSED ? 0 : 0.2, look === DRESSED ? 0 : lime, open); k.quad(q, q + 1, q + 2, q + 3); };
  const c = (a: number, b: number, y: number, i = 0): P3 => f.at(a * (X - i), y, b * (hz - i)), q: [number, number][] = [[-1, 1], [1, 1], [1, -1], [-1, -1]];
  for (let n = 0; n < 4; n++) { const [a, b] = q[n], [a1, b1] = q[(n + 1) % 4]; if (n === 2 && h.side > 0 && !h.back) continue; face(c(a, b, 0), c(a1, b1, 0), c(a1, b1, up), c(a, b, up), 0.95); face(c(a, b, up), c(a1, b1, up), c(a1, b1, up, w), c(a, b, up, w), 1); if (n === 2) face(c(a1, b1, 0.05, w), c(a, b, 0.05, w), c(a, b, up, w), c(a1, b1, up, w), 0.75); }
  face(c(-1, 1, 0.06, w), c(1, 1, 0.06, w), c(1, -1, 0.06, w), c(-1, -1, 0.06, w), 0.9);
  if (h.make === "black") return;
  if (!near) return; const m = Math.max(2, Math.round(X * 2 / 1.5)); for (let i = 0; i < m; i++) { const x = mix(-X + 0.35, X - 0.35, i / (m - 1)), y = -0.16 + 0.05 * (k.shake() - 0.5), l = 0.28 + 0.3 * k.shake(); k.use(WOOD, 0); k.pole([f.at(x, y, hz - 0.1), f.at(x, y, hz + l)], 0.085, 3, 0, true); }
}
/** What is left when the boards have gone: the ridge, some rafters. */
function bones(k: Kit, h: Home, f: Frame, hz: number): void {
  const n = Math.max(3, Math.round(h.hx * 2 / 1.0)), whole = h.ruin < 0.8;
  for (let i = 0; i <= n; i++) { if (k.shake() < h.ruin * 0.6) continue; const x = mix(-h.hx, h.hx, i / n), q = whole ? 0 : 0.5 * k.shake(); k.use(WOOD, 0); k.pole([f.at(x, h.cover === "flat" ? 0.05 : -0.1, hz + 0.6), f.at(x + 0.2 * (k.shake() - 0.5), mix(h.cover === "flat" ? 0.05 : Math.max(h.peak, 0.4), 0, q), mix(-hz, hz, q))], 0.065, 3); }
  if (whole && h.cover !== "flat") { const x = k.between(-0.4, 0.2) * h.hx, w = h.hx * 0.7, y = (z: number): number => (hz - z) / (hz * 2) * h.peak; courses(k, f.at(x - w / 2, y(hz * 0.5) + 0.05, hz * 0.5), f.at(x + w / 2, y(hz * 0.5) - 0.05, hz * 0.5), f.at(x + w / 2, y(-hz) + 0.05, -hz), f.at(x - w / 2, y(-hz) + 0.1, -hz), false); }
}
function chimney(k: Kit, h: Home, f: Frame, hz: number): void {
  const x = k.between(-0.5, 0.5) * h.hx, z = -hz * 0.2, base = h.cover === "shed" ? h.peak * 0.55 : h.cover === "gable" ? h.peak * (1 - Math.abs(x) / h.hx) - 0.2 : 0, p = f.at(x, base + 0.6, z); k.use(PALE, REDDISH); k.box(p[0], p[1], p[2], 0.3, 0.75, 0.3, h.turn); k.use(BOARD, TARRED); k.box(p[0], p[1] + 0.86, p[2], 0.38, 0.05, 0.38, h.turn);
  k.smokes.push({ x: p[0], y: p[1] + 0.9, z: p[2], strong: k.between(0.35, 0.75) });
}
export const CLIFF_DYES: Record<"warm" | "left", readonly (readonly number[])[]> = { warm: [[INDIGO, MADDER, OCHRE], [MADDER, OCHRE, SAGE], [INDIGO, SAGE, LINEN], [ROSE, INDIGO, OCHRE]], left: [[INDIGO, BARE], [MADDER, LINEN], [SAGE, LINEN]] };

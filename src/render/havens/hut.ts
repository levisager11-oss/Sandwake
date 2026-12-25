// A house of boards on a floor of boards: walls a little out of plumb, windows somebody has sawn where they were needed,
// and a roof of reed, of old sheets of iron, or of a sail that has seen better days. Black ones stand straight.
import type { Hut } from "../../world/stilts";
import { BOARD, CLOTH, IRON, type Kit, LINEN, mix, RAW_BOARD, REED, ROOM, SHEET, TARRED, WOOD } from "./kit";
import { cloth, lantern, perch, type P3 } from "./pieces";
import { beam, boards, Frame } from "./timber";

export interface HutLook { lit: number; dyes: readonly number[]; paint: number; awnings: number }
/** Where its door is: a place before it on the floor, and the way out. */
export interface Door { x: number; y: number; z: number; ox: number; oz: number }
interface Hole { u: number; w: number; y: number; h: number; lit: number; door: boolean }

/** The four sides of a house, as seen from outside: a place on it (to the right, up, out of it). */
type Side = (u: number, y: number, out?: number) => P3;
const sideOf = (f: Frame, hx: number, hz: number, n: number): { at: Side; half: number; gable: boolean; way: P3 } => [
  { at: (u: number, y: number, out = 0) => f.at(u, y, hz + out), half: hx, gable: false, way: f.way(0, 0, 1) }, { at: (u: number, y: number, out = 0) => f.at(hx + out, y, -u), half: hz, gable: true, way: f.way(1, 0, 0) },
  { at: (u: number, y: number, out = 0) => f.at(-u, y, -hz - out), half: hx, gable: false, way: f.way(0, 0, -1) }, { at: (u: number, y: number, out = 0) => f.at(-hx - out, y, u), half: hz, gable: true, way: f.way(-1, 0, 0) },
][n];

export function* hut(k: Kit, h: Hut, o: HutLook): Generator<void, Door> {
  const f = new Frame(h.x, h.y, h.z, h.turn, h.lx, h.lz), old = h.ruin > 0.3, dice = k.shake();
  // Boards are bare, or somebody had some paint left; that is mostly gone again.
  const dye = k.chance(o.paint) ? k.pick(o.dyes) : RAW_BOARD, floorY = 0.06;
  let door: Door = { x: h.x, y: h.y, z: h.z, ox: 0, oz: 1 };
  const front = h.gable ? 3 : 0;
  for (let n = 0; n < 4; n++) {
    const s = sideOf(f, h.hx, h.hz, n), holes: Hole[] = [], wide = s.half * 2;
    if (n === front) {
      const w = k.between(0.95, 1.25), u = k.between(-0.45, 0.45) * (wide - w - 1.2);
      holes.push({ u, w, y: floorY, h: k.between(1.95, 2.2), lit: k.chance(o.lit) ? k.between(0.5, 1) : 0.05 * Math.sign(o.lit), door: true });
      const [x, , z] = s.at(u, 0, 0.7); door = { x, y: h.y, z, ox: s.way[0], oz: s.way[2] };
      for (const e of [-1, 1]) { const room = s.half - 0.35 - (e * u + w / 2 + 0.3); if (room < 0.8) continue; const ww = Math.min(room - 0.1, k.between(0.6, 1.25)); holes.push({ u: u + e * (w / 2 + 0.3 + room / 2), w: ww, y: k.between(0.85, 1.05), h: k.between(0.75, 1.1), lit: k.chance(o.lit) ? k.between(0.4, 1) : 0.08 * Math.sign(o.lit), door: false }); }
    } else if (k.chance(s.gable ? 0.75 : 0.6)) holes.push({ u: k.between(-0.3, 0.3) * wide * 0.6, w: k.between(0.6, 1.1), y: k.between(0.85, 1.1), h: k.between(0.7, 1.1), lit: k.chance(o.lit * 0.85) ? k.between(0.4, 1) : 0.06 * Math.sign(o.lit), door: false });
    wallOf(k, h, s, holes, dye, dice, o, old);
    if (s.gable && h.peak > 0) gable(k, h, s, dye, dice, old);
  }
  yield;
  // The posts at its corners stand out a little.
  for (const a of [-1, 1]) for (const b of [-1, 1]) { const x = a * (h.hx + 0.02), z = b * (h.hz + 0.02); k.use(WOOD, 0); beam(k, f.at(x, -0.1, z), f.at(x, h.wall + 0.05, z), 0.085, 0.085); }
  if (h.under) { flat(k, h, f); return door; }
  if (h.ruin > 0.45) rafters(k, h, f); else if (h.roof === "reed") reed(k, h, f); else if (h.roof === "sheet") sheets(k, h, f); else if (h.roof === "sail") sail(k, h, f, o); else flat(k, h, f);
  if (h.peak > 0 && h.ruin < 0.3) for (const e of [-0.8, 0, 0.8]) { const [x, y, z] = f.at(e * h.hx, h.wall + h.peak + (h.roof === "reed" ? 0.36 : 0.1), 0); perch(k, x, y, z); }
  yield;
  return door;
}

/** One wall with its openings: between them the boards run from the floor to the eaves. */
function wallOf(k: Kit, h: Hut, s: ReturnType<typeof sideOf>, holes: Hole[], dye: number, dice: number, o: HutLook, old: boolean): void {
  const list = [...holes].sort((a, b) => a.u - b.u), low = -0.08;
  /** Up to where the wall still stands at a place. */
  const crest = (u: number): number => h.ruin > 0.5 ? h.wall * (1 - 0.75 * Math.max(0, h.ruin - 0.4) * (0.5 + 0.5 * k.uneven(u + dice * 40, h.x, 1.6, 72)) * 1.4) : h.wall;
  const strip = (u0: number, u1: number, y0: number, y1: number, ragged = false): void => {
    if (u1 - u0 < 0.02 || y1 - y0 < 0.02) return;
    const n = ragged && h.ruin > 0.5 ? Math.max(1, Math.round((u1 - u0) / 0.57)) : 1;
    for (let i = 0; i < n; i++) { const a = mix(u0, u1, i / n), b = mix(u0, u1, (i + 1) / n), t = ragged ? Math.max(y0 + 0.1, Math.min(y1, crest((a + b) / 2))) : y1; k.use(BOARD, dye, dice); boards(k, s.at(a, y0), s.at(b, y0), s.at(b, t), s.at(a, t), [y0, a], Math.max(1, Math.round((b - a) / 2.4)), t - y0 > 1.8 ? 2 : 1, 0.88); }
  };
  let u = -s.half;
  for (const q of list) {
    const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, top = Math.min(q.y + q.h, h.wall - 0.12);
    strip(u, u0, low, h.wall, true); strip(u0, u1, low, q.y); strip(u0, u1, top, h.wall, true);
    opening(k, s, { ...q, h: top - q.y }, dye, o, old);
    u = u1;
  }
  strip(u, s.half, low, h.wall, true);
}

/** An opening: the room behind it, the thickness of the wall, a frame, a shutter or a door. */
function opening(k: Kit, s: ReturnType<typeof sideOf>, q: Hole, dye: number, o: HutLook, old: boolean): void {
  const u0 = q.u - q.w / 2, u1 = q.u + q.w / 2, y1 = q.y + q.h, deep = 0.13, half = q.w / 2 + 0.6 + k.shake(), [nx, , nz] = s.way;
  k.use(ROOM, 0);
  const first = k.points; for (const [u, y] of [[u0, q.y], [u1, q.y], [u1, y1], [u0, y1]] as const) { const [x, py, z] = s.at(u, y, -deep); k.point(x, py, z, nx, 0, nz, u - q.u, y, half, 2.7, q.lit); }
  k.quad(first, first + 1, first + 2, first + 3);
  k.use(WOOD, 0);
  for (const [a, b] of [[[u0, q.y], [u1, q.y]], [[u1, q.y], [u1, y1]], [[u1, y1], [u0, y1]], [[u0, y1], [u0, q.y]]] as const) boards(k, s.at(b[0], b[1]), s.at(a[0], a[1]), s.at(a[0], a[1], -deep), s.at(b[0], b[1], -deep), [0, 0], 1, 1, 0.5);
  const tiny = k.tiny; k.tiny = true;
  for (const [a, b] of [[[u0 - 0.14, y1 + 0.05], [u1 + 0.14, y1 + 0.05]], ...(q.door ? [] : [[[u0 - 0.12, q.y - 0.05], [u1 + 0.12, q.y - 0.05]]])] as [number, number][][]) { k.use(BOARD, RAW_BOARD); const e = 0.07, w = 0.10; boards(k, s.at(a[0], a[1] - e, w), s.at(b[0], b[1] - e, w), s.at(b[0], b[1] + e, w), s.at(a[0], a[1] + e, w), [0, 0], 1, 1, 0.9); boards(k, s.at(a[0], a[1] + e, w), s.at(b[0], b[1] + e, w), s.at(b[0], b[1] + e, 0), s.at(a[0], a[1] + e, 0), [0, 0], 1, 1, 1); boards(k, s.at(a[0], a[1] - e, 0), s.at(b[0], b[1] - e, 0), s.at(b[0], b[1] - e, w), s.at(a[0], a[1] - e, w), [0, 0], 1, 1, 0.5); }
  k.tiny = tiny;
  if (q.lit > 0.25) { const [x, y, z] = s.at(q.u, q.y + q.h * 0.55, 0.6); k.lamp(x, y, z, 0.85 * q.lit * Math.min(1.6, Math.sqrt(q.w * q.h)), 3.6, 0.5 * Math.min(1.4, q.w * q.h * 0.6)); }
  // A leaf of boards, half open; in an old house it hangs by one hinge.
  const paint = !old && k.chance(0.5) ? k.pick(o.dyes) : dye, leaf = (e: number, w: number, open: number): void => {
    const hinge = e < 0 ? u0 : u1, c = Math.cos(open) * w * -e, out = Math.sin(open) * w + 0.03, sag = old ? 0.25 * k.shake() : 0; k.use(BOARD, paint);
    const p: [P3, P3, P3, P3] = [s.at(hinge, q.y, 0.03), s.at(hinge + c, q.y - sag, out), s.at(hinge + c, y1 - sag, out), s.at(hinge, y1, 0.03)]; if (e < 0) boards(k, ...p); else boards(k, p[1], p[0], p[3], p[2]);
  };
  if (q.door) { if (k.chance(0.6)) leaf(k.chance(0.5) ? -1 : 1, q.w, k.between(1.5, 2.7)); else if (!old) { const w = q.w * 0.5; cloth(k, s.at(q.u - w, y1 - 0.04, 0.04), s.at(q.u + w * 0.4, y1 - 0.02, 0.05), s.at(q.u + w * 0.3, q.y + 0.2, 0.1), s.at(q.u - w, q.y + 0.15, 0.1), k.pick(o.dyes), 0.03, [0.03, 0.22], 3, 3); } }
  else if (k.chance(0.72)) for (const e of [-1, 1]) if (!old || k.chance(0.6)) leaf(e, q.w / 2, k.between(1.9, 2.9));
  // A cloth over the door for shade.
  if (q.door && k.chance(o.awnings)) {
    const w = q.w / 2 + k.between(0.5, 0.9), y = y1 + 0.22, d = k.between(1.3, 1.9), low = y - d * k.between(0.18, 0.34), dyed = k.pick([LINEN, ...o.dyes]);
    cloth(k, s.at(q.u - w, y, 0.05), s.at(q.u + w, y, 0.05), s.at(q.u + w, low, d), s.at(q.u - w, low, d), dyed, 0.18, [0.02, 0.10], 4, 3);
    cloth(k, s.at(q.u - w, low, d), s.at(q.u + w, low, d), s.at(q.u + w, low - 0.26, d + 0.02), s.at(q.u - w, low - 0.26, d + 0.02), dyed, 0.02, [0.03, 0.12], 4, 1);
    for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([s.at(q.u + e * w, 0, d - 0.03), s.at(q.u + e * w, low + 0.05, d - 0.03)], 0.04, 3); }
  }
  if (q.door && o.lit > 0 && k.chance(0.75)) { const e = k.chance(0.5) ? 1 : -1, [x, y, z] = s.at(q.u + e * (q.w / 2 + 0.28), y1 - 0.1, 0.24); lantern(k, x, y, z, 1.0, 6.5, 1.15); }
}
/** The boards under the ridge. */
function gable(k: Kit, h: Hut, s: ReturnType<typeof sideOf>, dye: number, dice: number, old: boolean): void {
  if (old && h.ruin > 0.6) return;
  const top = h.wall + h.peak - 0.08; k.use(BOARD, dye, dice);
  const first = k.points, [nx, ny, nz] = s.way; for (const [u, y] of [[-s.half, h.wall], [s.half, h.wall], [0, top]] as const) { const [x, py, z] = s.at(u, y); k.point(x, py, z, nx, ny, nz, y, u, 0, 0, 0.8); }
  k.corner(first, first + 1, first + 2);
  if (h.peak > 1.7 && k.chance(0.5)) { const y = h.wall + h.peak * 0.3, w = 0.28; k.use(ROOM, 0); const q = k.points; for (const [a, b] of [[-w, 0], [w, 0], [w, w * 2], [-w, w * 2]]) { const [x, py, z] = s.at(a, y + b, 0.02); k.point(x, py, z, nx, 0, nz, a, b + 0.5, 0.9, 1.6, old ? 0 : k.shake() < 0.4 ? 0.7 : 0.05); } k.quad(q, q + 1, q + 2, q + 3); }
}

// --- Roofs ---------------------------------------------------------------------------------------------------------
/** Reed, as thick as a forearm is long: it hangs over the walls, sags at the ridge, and its eaves are frayed. */
function reed(k: Kit, h: Hut, f: Frame): void {
  const id = h.dice * 50, X = h.hx + 0.5, S = h.hz + 0.62, slope = h.peak / h.hz, eave = h.wall - 0.62 * slope, ridge = h.wall + h.peak, nu = Math.max(4, Math.round(X * 2 / (k.fine > 0 ? 0.95 : 1.6))), thick = 0.36, sag = 0.10 + 0.16 * k.shake();
  // Out, and up over the slope.
  const line: readonly (readonly [number, number])[] = [[0.93, -0.10], [1.0, -0.06], [1.03, 0.9], [0.70, 1.12], [0.34, 1.06], [0.10, 1.3], [0, 1.45]], n = line.length, rows = n * 2 - 1;
  const at = (x: number, j: number): [number, number, number] => {
    const e = j < n ? 1 : -1, [q, t] = line[j < n ? j : rows - 1 - j], low = 1 - q, wob = 0.055 * k.uneven(x + id, j * 3.1, 1.1, 73), dip = sag * (1 - (x / X) ** 2) * low;
    return [x, eave + (ridge - eave) * low + thick * t - dip + wob + (q > 0.9 ? 0.09 * k.uneven(x * 1.7 + id, e * 5, 0.5, 74) : 0), e * (S * q + (q > 0.9 ? 0.07 * k.uneven(x + id, e * 9, 0.6, 75) : 0))];
  };
  k.use(BOARD, REED);
  k.sheet(nu, rows - 1, (u, v, p) => { const j = Math.round(v * (rows - 1)), x = mix(-X, X, u), [a, y, b] = at(x + 0.09 * k.uneven(j * 2, id + u * 9, 1, 76), j), q = f.at(a, y, b); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = line[j < n ? j : rows - 1 - j][0] * Math.hypot(S, ridge - eave); p.b = x; p.open = j < 2 || j > rows - 3 ? 0.5 : 0.98; });
  // Its thickness at both gables.
  for (const e of [-1, 1]) {
    k.use(BOARD, REED); const first = k.points, [nx, ny, nz] = f.way(e, 0, 0);
    for (let j = 1; j < rows - 1; j++) { const [, y, b] = at(e * X, j), t = line[j < n ? j : rows - 1 - j][1], o = f.at(e * X, y, b), i = f.at(e * (X - 0.05), y - thick * Math.max(0.12, t), b * 0.97); k.point(o[0], o[1], o[2], nx, ny, nz, 0.2, b, 0, 0, 0.8); k.point(i[0], i[1], i[2], nx, ny, nz, 0, b, 0, 0, 0.45); }
    for (let j = 0; j < rows - 3; j++) { const o = first + j * 2; if (e > 0) k.quad(o, o + 1, o + 3, o + 2); else k.quad(o, o + 2, o + 3, o + 1); }
  }
  // Poles crossed over the ridge hold it down.
  const tiny = k.tiny, m = Math.max(2, Math.round(X / 0.85));
  for (let i = 0; i <= m; i++) { const x = mix(-X + 0.35, X - 0.35, i / m), y = ridge + thick * 1.42 - sag * (1 - (x / X) ** 2), l = 0.9; k.tiny = i % 2 > 0; for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([f.at(x + e * 0.05, y - l * slope * 0.9 + 0.12, e * l), f.at(x + e * 0.05, y + 0.34, -e * 0.3)], 0.045, 3); } }
  k.tiny = tiny;
}

/** Sheets of iron, one lapped over the other, none quite flat, stones and poles on them against the wind. */
function sheets(k: Kit, h: Hut, f: Frame): void {
  const X = h.hx + 0.42, S = h.hz + 0.5, slope = h.peak / h.hz, eave = h.wall - 0.5 * slope + 0.1, ridge = h.wall + h.peak + 0.1, rows = S > 2.3 ? 2 : 1;
  for (const e of [-1, 1]) for (let r = 0; r < rows; r++) for (let x = -X; x < X - 0.2;) {
    const w = Math.min(X - x, k.between(0.9, 1.5)), q0 = r / rows, q1 = (r + 1) / rows + (r + 1 < rows ? 0.05 : -0.01), lift = 0.03 * r + 0.045 * k.shake(), askew = (k.shake() - 0.5) * 0.07, out = r ? 0 : 0.14 * k.shake(), at = (a: number, q: number, up: number): P3 => f.at(a, mix(eave, ridge, q) + lift + up, e * S * (1 - q) + (q < 0.05 ? e * out : 0));
    k.use(BOARD, SHEET); const a = at(x, q0, askew), b = at(x + w + 0.06, q0, -askew), c = at(x + w + 0.06, q1, 0), d = at(x, q1, 0);
    if (e > 0) boards(k, a, b, c, d, [0, 0], 1, 1, 0.98); else boards(k, b, a, d, c, [0, 0], 1, 1, 0.98);
    x += w;
  }
  k.use(BOARD, SHEET);
  for (const e of [-1, 1]) { const p = (x: number, z: number, y: number): P3 => f.at(x, ridge + y, z); if (e > 0) boards(k, p(-X, 0.26, -0.26 * slope + 0.07), p(X, 0.26, -0.26 * slope + 0.07), p(X, 0, 0.10), p(-X, 0, 0.10), [0, 0], 1, 1, 1); else boards(k, p(X, -0.26, -0.26 * slope + 0.07), p(-X, -0.26, -0.26 * slope + 0.07), p(-X, 0, 0.10), p(X, 0, 0.10), [0, 0], 1, 1, 1); }
  const tiny = k.tiny; k.tiny = true;
  for (const e of [-1, 1]) { const q = k.between(0.3, 0.6), y = mix(eave, ridge, q) + 0.13; k.use(WOOD, 0); k.pole([f.at(-X * 0.95, y, e * S * (1 - q)), f.at(X * 0.95, y + 0.05, e * S * (1 - q))], 0.045, 3); }
  k.tiny = tiny;
  // Many have a stove, and a pipe that leaks.
  if (h.ruin < 0.3 && k.chance(0.5)) { const x = k.between(-0.6, 0.6) * h.hx, z = -h.hz * 0.45, y = h.wall + h.peak * 0.55, top = ridge + 0.75; k.use(IRON, 0); k.pole([f.at(x, y, z), f.at(x + 0.03, top, z)], 0.11, 6); k.use(IRON, 0); k.pole([f.at(x + 0.03, top + 0.05, z), f.at(x + 0.03, top + 0.22, z)], [0.2, 0.02], 6); const p = f.at(x, top + 0.2, z); if (k.smokes.length < 4) k.smokes.push({ x: p[0], y: p[1], z: p[2], strong: k.between(0.45, 0.9) }); }
}

/** An old sail over a ridge pole, tied down on both sides. */
function sail(k: Kit, h: Hut, f: Frame, o: HutLook): void {
  const X = h.hx + 0.25, S = h.hz + 0.9, up = h.wall + h.peak + 0.15, low = h.wall - 0.3, dye = k.chance(0.65) ? LINEN : k.pick(o.dyes);
  k.use(WOOD, 0); k.pole([f.at(-X - 0.7, up - 0.05, 0), f.at(0, up - 0.02, 0), f.at(X + 0.7, up + 0.05, 0)], 0.08, 5);
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([f.at(e * (h.hx + 0.1), 0, 0), f.at(e * (h.hx + 0.1), up + 0.45, 0)], 0.09, 5); }
  for (const e of [-1, 1]) {
    k.torn = h.ruin > 0.12 ? 1 : 0;
    cloth(k, f.at(-e * X, up + 0.08, e * 0.02), f.at(e * X, up + 0.08, e * 0.02), f.at(e * (X + 0.2), low, e * S), f.at(-e * (X + 0.2), low + 0.12, e * S), dye, 0.34, [0.0, 0.10], 6, 5);
    k.torn = 0;
    for (const q of [-1, 0, 1]) { k.use(WOOD, 0); k.rope([f.at(q * X, low + 0.04, e * S), f.at(q * (X + 0.25), low - 1.1, e * (S + 0.35))], 0.022, 0.02); }
  }
}
/** Boards laid flat: for a house on which another one stands, or one has dried something. */
function flat(k: Kit, h: Hut, f: Frame): void {
  const X = h.hx + 0.28, S = h.hz + 0.28, y = h.wall + 0.16; k.use(BOARD, RAW_BOARD);
  boards(k, f.at(-X, y, S), f.at(X, y, S), f.at(X, y, -S), f.at(-X, y, -S), [0, 0], 3, 2, 1);
  for (const e of [-1, 1]) { k.use(WOOD, 0); beam(k, f.at(-X, y - 0.09, e * S), f.at(X, y - 0.09, e * S), 0.05, 0.10); k.use(WOOD, 0); beam(k, f.at(e * X, y - 0.09, -S), f.at(e * X, y - 0.09, S), 0.05, 0.10); }
}
/** What is left when the reed has rotted: the ridge, some rafters, and rags of what lay on them. */
function rafters(k: Kit, h: Hut, f: Frame): void {
  const X = h.hx + 0.3, S = h.hz + 0.4, ridge = h.wall + h.peak, eave = h.wall - 0.25, n = Math.max(3, Math.round(X * 2 / 1.1)), whole = h.ruin < 0.8;
  if (whole) { k.use(WOOD, 0); k.pole([f.at(-X, ridge, 0), f.at(0, ridge - 0.25, 0), f.at(X, ridge - 0.1, 0)], 0.09, 5); }
  for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { if (k.shake() < h.ruin * 0.6) continue; const x = mix(-X, X, i / n), q = whole ? 1 : k.between(0.3, 0.8); k.use(WOOD, 0); k.pole([f.at(x, eave, e * S), f.at(x + 0.1 * (k.shake() - 0.5), mix(eave, ridge, q) - 0.08, e * S * (1 - q))], 0.055, 3); }
  const patches = h.ruin < 0.85 ? 2 : 1;
  for (let i = 0; i < patches; i++) {
    const e = k.chance(0.5) ? 1 : -1, w = k.between(1.1, 2.2), x = k.between(-X + w * 0.5, X - w * 0.5), stuff = h.roof === "sheet" ? SHEET : REED, q0 = k.between(0, 0.2), q1 = k.between(0.6, 0.95), nu = 5;
    k.use(BOARD, stuff);
    k.sheet(nu, 3, (u, v, p) => { const a = e > 0 ? u : 1 - u, q = mix(q0, q1, v) + (v < 0.1 || v > 0.9 ? 0.12 * k.uneven(u * 6, i * 7 + h.x, 1, 77) : 0), [px, y, z] = f.at(x + (a - 0.5) * w, mix(eave, ridge, q) + 0.13 - 0.12 * Math.sin(u * 3.1), e * S * (1 - q)); p.x = px; p.y = y; p.z = z; p.a = v * 2.4; p.b = u * w; p.open = 0.9; });
  }
}

// --- The black ones --------------------------------------------------------------------------------------------------
/** A tall house of tarred boards: hall or tower, without a window but one slit of light from the floor to under its ridge. */
export function black(k: Kit, h: Hut, slit: boolean): void {
  const f = new Frame(h.x, h.y, h.z, h.turn), dice = 0.4, steep = Math.abs(h.hx - h.hz) < 0.5, top = h.wall + h.peak;
  // Its front is the gable that looks to the table: for a hall the end of its own x, for a tower its z.
  for (let n = 0; n < 4; n++) {
    const s = sideOf(f, h.hx, h.hz, n), front = steep ? n === 0 : n === 3, W = s.half, cut = front && slit ? (steep ? 0.34 : 0.55) : 0, high = !steep && s.gable ? 0 : h.wall, nv = Math.max(1, Math.round(h.wall / 3));
    const wall = (u0: number, u1: number, y0: number, y1: number): void => { k.use(BOARD, TARRED, dice); boards(k, s.at(u0, y0), s.at(u1, y0), s.at(u1, y1), s.at(u0, y1), [y0, u0], Math.max(1, Math.round((u1 - u0) / 3)), nv, 0.9); };
    if (cut) { wall(-W, -cut, -0.1, h.wall); wall(cut, W, -0.1, h.wall); } else wall(-W, W, -0.1, h.wall);
    void high;
    const up = steep ? h.wall - 0.9 : top - 2.6;
    if (!steep && s.gable) {
      // The boards of the gable: in uprights, each as high as the roof lets it be.
      const m = 10, ridge = (u: number): number => h.wall + h.peak * (1 - Math.abs(u) / W);
      for (let i = 0; i < m; i++) { let a = mix(-W, W, i / m), b = mix(-W, W, (i + 1) / m); if (cut) { if (b <= 0) b = Math.min(b, -cut); else a = Math.max(a, cut); } k.use(BOARD, TARRED, dice); boards(k, s.at(a, h.wall), s.at(b, h.wall), s.at(b, ridge(b)), s.at(a, ridge(a)), [h.wall, a], 1, 3, 0.9); }
      if (cut) { k.use(BOARD, TARRED, dice); boards(k, s.at(-cut, up), s.at(cut, up), s.at(cut, ridge(cut)), s.at(-cut, ridge(cut)), [up, 0], 1, 1, 0.8); }
    } else if (cut) wall(-cut, cut, up, h.wall);
    if (cut) {
      // One slit from the floor to the ridge, and behind it white light all the way up.
      const [nx, , nz] = s.way, deep = 0.7; k.use(ROOM, 0); const q = k.points; for (const [u, y] of [[-cut, 0], [cut, 0], [cut, up], [-cut, up]]) { const p = s.at(u, y, -deep); k.point(p[0], p[1], p[2], nx, 0, nz, u, y, cut + 0.5, up + 0.5, 1); } k.quad(q, q + 1, q + 2, q + 3);
      for (const e of [-1, 1]) { k.use(BOARD, TARRED, dice); const a = s.at(e * cut, 0), b = s.at(e * cut, up), c = s.at(e * cut, up, -deep), d = s.at(e * cut, 0, -deep); if (e > 0) boards(k, a, d, c, b, [0, 0], 1, 3, 0.5); else boards(k, d, a, b, c, [0, 0], 1, 3, 0.5); }
      for (let y = 1.6, i = 0; y < up; y += 3.4, i++) { const p = s.at(0, y, 0.9); k.lamp(p[0], p[1], p[2], 1.5, 7, 0); if (i === 1) { const q = s.at(0, y, -0.1); k.lamps.push({ x: q[0], y: q[1], z: q[2], power: 0, reach: 1, star: 2.2, dice: 0.5 }); } }
    }
  }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { k.use(BOARD, TARRED, dice); k.use(WOOD, 0, 0.05); beam(k, f.at(a * h.hx, -0.1, b * h.hz), f.at(a * h.hx, h.wall, b * h.hz), 0.13, 0.13); }
  // The roof: iron or shingles, black too, a little concave and longer at the eaves.
  const out = 0.7, line = (q: number): [number, number] => [q, (1 - q) ** 1.18];
  if (steep) {
    for (let n = 0; n < 4; n++) { const s = sideOf(f, h.hx + out, h.hz + out, n); k.use(BOARD, TARRED, dice); k.sheet(2, 4, (u, v, p) => { const [q, y] = line(1 - v), g = s.at((u - 0.5) * 2 * s.half * q, h.wall - 0.35 + (h.peak + 0.35) * y, -s.half * (1 - q)); p.x = g[0]; p.y = g[1]; p.z = g[2]; p.a = v * h.peak; p.b = (u - 0.5) * 2 * s.half; p.open = 1; }); }
    const p = f.at(0, top, 0); k.use(IRON, 0); k.pole([[p[0], p[1] - 0.3, p[2]], [p[0], p[1] + 1.6, p[2]]], [0.09, 0.03], 5); lantern(k, p[0], p[1] + 1.75, p[2], 1.3, 9, 1.6);
  } else {
    const X = h.hx + 0.55, slope = h.peak / h.hz, tiers = 14;
    for (const e of [-1, 1]) { k.use(BOARD, TARRED, dice); k.sheet(6, tiers, (u, v, p) => { const j = Math.round(v * tiers), q = 1 - (j >> 1) / (tiers / 2), step = j % 2 ? 0.0 : 0.34, z = (h.hz + out) * q + (j < tiers ? step : 0), g = f.at((e > 0 ? u - 0.5 : 0.5 - u) * 2 * X, h.wall + h.peak - (h.hz + out) * q * slope + 0.12 + (j % 2 ? 0.16 : 0), e * z); p.x = g[0]; p.y = g[1]; p.z = g[2]; p.a = v * 9; p.b = u * X * 2; p.open = j % 2 ? 0.6 : 1; }); }
    k.use(WOOD, 0, 0.05); beam(k, f.at(-X - 0.7, top + 0.25, 0), f.at(X + 0.7, top + 0.25, 0), 0.16, 0.2);
    void CLOTH;
  }
}

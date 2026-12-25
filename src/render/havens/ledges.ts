// What holds a village on the wall of a gorge: beams let into the rock, decks of boards on them, terraces of loose stone on the shelf,
// the stands from which the long bridge hangs and that bridge itself, channels in which water runs along the cliff, and lifts.
import { spanAt, type Boulder, type Channel, type Deck, type Drop, type Hanging, type Lift, type Pier, type Strut } from "../../world/hanging";
import { outX, outZ } from "../../world/stilts";
import { BOARD, GRANITE, IRON, type Kit, LINEN, mix, PALE, PAVED, PAVED_RED, RAW_BOARD, RED, REDDISH, ROCK, SACK, SAND, TARRED, WOOD } from "./kit";
import { block } from "./masonry";
import { flags, heap, type P3 } from "./pieces";
import { beam, boards, floor, Frame, railing } from "./timber";

/** A timber that holds something up: thick ones are bound together out of several, with bands of iron. */
export function strut(k: Kit, s: Strut, strict: boolean): void {
  const long = Math.hypot(s.b[0] - s.a[0], s.b[1] - s.a[1], s.b[2] - s.a[2]), thick = s.r > 0.27, at = (t: number): P3 => [mix(s.a[0], s.b[0], t), mix(s.a[1], s.b[1], t), mix(s.a[2], s.b[2], t)], bend = strict ? 0 : (k.shake() - 0.5) * s.r * 1.6, m = at(0.5);
  k.use(WOOD, 0); k.pole(thick ? [at(0), [m[0] + bend, m[1], m[2] + bend * 0.5], at(1)] : [s.a, s.b], thick ? [s.r, s.r, s.r * 0.85] : [s.r * 1.05, s.r * 0.9], thick ? 5 : 4);
  if (thick) for (let d = 6; d < long - 5; d += 14) { k.use(IRON, 0); k.pole([at((d - 0.2) / long), at((d + 0.2) / long)], s.r * 1.14, 5); }
}
/** The ties between the long timbers under the table, storey by storey. */
export function* ties(k: Kit, v: Hanging): Generator<void> {
  const long = v.struts.filter((s) => s.r > 0.27), rows = [0, 1, 2].map((n) => long.filter((_, i) => i % 3 === n)), at = (s: Strut, y: number): P3 => { const t = (y - s.a[1]) / (s.b[1] - s.a[1]); return [mix(s.a[0], s.b[0], t), y, mix(s.a[2], s.b[2], t)]; };
  for (const [n, row] of rows.entries()) for (const y of [[-42, -28, -14], [-32, -20, -9], [-21, -10]][n]) {
    for (let i = 0; i + 1 < row.length; i++) { if (v.left && k.shake() < 0.3) continue; const a = at(row[i], y), b = at(row[i + 1], y); k.use(WOOD, 0); k.pole([a, b], 0.15, 4); if (n < 2) { const up = at(row[i + (i % 2)], y + 12), lo = i % 2 ? a : b; if (up[1] < -2) { k.use(WOOD, 0); k.pole([lo, up], 0.11, 4); } } }
  }
  yield;
  // And from the outer row to the inner ones, square to the wall.
  for (let i = 0; i < rows[0].length; i++) for (const y of [-30, -16]) { if (v.left && k.shake() < 0.3) continue; const a = at(rows[0][i], y), b = at(rows[1][i], y), c = at(rows[2][i], Math.max(y, -31)); k.use(WOOD, 0); k.pole([a, b, ...(y > -30 ? [c] : [])], 0.14, 4); }
}

/** A deck on the wall. What a house stands on nobody sees: there only its walk is laid with boards. */
export function ledge(k: Kit, v: Hanging, p: Deck, n: number, ropes: boolean): void {
  const homes = v.homes.filter((h) => h.deck === n), f = new Frame(p.x, p.y, p.z, p.turn), whole = v.left || !homes.length, back = whole ? 0 : 1.75, strict = v.strict;
  // (Where the rock came down only stumps are left.)
  if (p.gone >= 1) { const m = Math.max(1, Math.round(p.hx * 2 / 2.7)); for (let i = 0; i <= m; i++) { const a = (i / m - 0.5) * 2 * (p.hx - 0.25), l = 0.5 + 2.2 * k.shake(); k.use(WOOD, 0); k.pole([f.at(a, -0.30, -p.hz * 0.6), f.at(a + 0.2 * (k.shake() - 0.5), -0.30 - 0.3 * l * k.shake(), -p.hz + 1.3 + l)], [0.15, 0.09], 4, 0, true); } return; }
  if (whole) floor(k, p, { beams: false });
  else {
    // The walk before the houses, and what is left free between them.
    for (const [b0, b1, up] of [[p.hz - back, p.hz - back / 2, 0], [p.hz - back / 2 + 0.02, p.hz + 0.06, 0.015]]) { const e0 = 0.05 + 0.3 * k.shake(), e1 = 0.05 + 0.3 * k.shake(); k.use(BOARD, strict ? TARRED : RAW_BOARD); boards(k, f.at(-p.hx - e0, up, b0), f.at(-p.hx - e0, up, b1), f.at(p.hx + e1, up, b1), f.at(p.hx + e1, up, b0), [0, b0], 1, 1, 1); }
    k.use(BOARD, strict ? TARRED : RAW_BOARD); boards(k, f.at(-p.hx, -0.1, p.hz + 0.06), f.at(p.hx, -0.1, p.hz + 0.06), f.at(p.hx, 0.015, p.hz + 0.06), f.at(-p.hx, 0.015, p.hz + 0.06), [0, 0], 1, 1, 0.85);
    k.use(BOARD, strict ? TARRED : RAW_BOARD); boards(k, f.at(-p.hx, -0.02, p.hz - back), f.at(p.hx, -0.02, p.hz - back), f.at(p.hx, -0.02, -p.hz), f.at(-p.hx, -0.02, -p.hz), [0, 0], 1, 1, 0.8);
    k.use(BOARD, strict ? TARRED : RAW_BOARD); boards(k, f.at(-p.hx, -0.14, -p.hz), f.at(p.hx, -0.14, -p.hz), f.at(p.hx, -0.14, p.hz), f.at(-p.hx, -0.14, p.hz), [0, 0], 1, 1, 0.35);
  }
  // Beams out of the rock, their ends sticking out in front.
  const m = Math.max(1, Math.round(p.hx * 2 / 2.7)), at = (a: number, u: number, b: number): P3 => f.at(a, u + p.sx * a + p.sz * b, b);
  for (let i = 0; i <= m; i++) { const a = (i / m - 0.5) * 2 * (p.hx - 0.25), e = strict ? 0.35 : 0.2 + 0.4 * k.shake(); k.use(WOOD, 0); k.pole([at(a, -0.30, -p.hz * 0.6), at(a, -0.30, p.hz + e)], 0.15, 4, 0, true); }
  k.use(WOOD, 0); k.pole([at(-p.hx - 0.2, -0.54, p.hz - 0.55), at(p.hx + 0.2, -0.54, p.hz - 0.55)], 0.13, 4);
  // (Not along the rock.)
  const side = whole ? -p.hz + 1.6 : p.hz - back; if (p.rail) railing(k, p, { ropes, edges: [[-p.hx, side, -p.hx, p.hz], [-p.hx, p.hz, p.hx, p.hz], [p.hx, p.hz, p.hx, side]] });
}

/** A terrace on the shelf: walls of loose stone, slabs on top, or earth. */
export function terrace(k: Kit, v: Hanging, p: Deck): void {
  const l = { lime: v.strict ? 0 : 0.02 + 0.12 * k.shake(), foot: 0.4, top: 0.2, strict: v.strict, dye: v.strict ? GRANITE : REDDISH }; block(k, p.x, p.z, p.low, p.y, p.hx, p.hz, p.turn, l, false);
  const f = new Frame(p.x, p.y, p.z, p.turn), nu = Math.max(1, Math.round(p.hx / 2.4)), nv = Math.max(1, Math.round(p.hz / 2));
  if (p.kind === "soil") {
    k.use(SAND, RED); k.sheet(nu, nv, (u, w, q) => { const a = (u - 0.5) * 2, b = (0.5 - w) * 2, [x, y, z] = f.at(a * (p.hx - 0.3), 0.10 + 0.07 * k.uneven(a * p.hx, b * p.hz + p.x, 1.7, 91), b * (p.hz - 0.3)); q.x = x; q.y = y; q.z = z; q.a = 9; q.b = 2; q.open = 0.95; });
    // A low rim of stones keeps it in.
    for (const [a0, b0, a1, b1] of [[-1, 1, 1, 1], [1, 1, 1, -1], [-1, -1, -1, 1]]) { const c = f.at(a0 * (p.hx - 0.16), 0, b0 * (p.hz - 0.16)), d = f.at(a1 * (p.hx - 0.16), 0, b1 * (p.hz - 0.16)), dx = d[0] - c[0], dz = d[2] - c[2]; k.use(PALE, REDDISH); k.box((c[0] + d[0]) / 2, p.y + 0.12, (c[2] + d[2]) / 2, 0.17, 0.17, Math.hypot(dx, dz) / 2, Math.atan2(dx, dz)); }
  } else { k.use(BOARD, v.strict ? PAVED : PAVED_RED); k.sheet(nu, nv, (u, w, q) => { const a = (u - 0.5) * 2 * p.hx, b = (0.5 - w) * 2 * p.hz, [x, y, z] = f.at(a, 0, b); q.x = x; q.y = y; q.z = z; q.a = a; q.b = b; q.c = 60; q.open = 0.92; }); if (p.rail) railing(k, p, { ropes: false, high: 0.95 }); }
}

/** The gangway to the table: a floor of heavy boards on two trunks, and something to hold on to. */
export function gangboard(k: Kit, a: P3, b: P3, wide: number, strict: boolean): void {
  const dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz), p: Deck = { side: 1, kind: "beams", low: 0, x: (a[0] + b[0]) / 2, z: (a[2] + b[2]) / 2, y: (a[1] + b[1]) / 2 + 0.05, hx: wide / 2, hz: run / 2 + 0.3, turn: Math.atan2(dx, dz), sx: 0, sz: (b[1] - a[1]) / Math.max(run, 0.1), cross: true, gone: 0, rail: true, gates: [], first: 0, last: 0 };
  floor(k, p, { beams: false });
  for (const e of [-1, 1]) { const f = new Frame(p.x, p.y, p.z, p.turn), at = (u: number, l: number): P3 => f.at(e * (p.hx - 0.25), u + p.sz * l, l); k.use(WOOD, 0); k.pole([at(-0.3, -p.hz), at(-0.3, p.hz)], 0.2, 6); }
  railing(k, { ...p, gates: [{ x: a[0], z: a[2], wide: wide + 1 }, { x: b[0], z: b[2], wide: wide + 1 }] }, { ropes: !strict });
}

/** A ladder: two poles that were trees once, and rungs bound on with rope. */
export function climbing(k: Kit, a: P3, b: P3, wide: number, gone: number): void {
  if (a[1] > b[1]) [a, b] = [b, a];
  const dx = b[0] - a[0], dz = b[2] - a[2], long = Math.hypot(dx, b[1] - a[1], dz), n = Math.floor(long / 0.45), at = (t: number, e: number): P3 => [mix(a[0], b[0], t) + e * wide / 2, mix(a[1], b[1], t), mix(a[2], b[2], t)];
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([at(-0.01, e), at(1 + 0.9 / long, e * 0.92)], 0.055, 3); }
  for (let i = 1; i < n; i++) { if (k.shake() < gone) continue; k.use(WOOD, 0); k.rope([at(i / n, -1.12), at(i / n, 1.12)], 0.032); }
}

// --- The long bridge ------------------------------------------------------------------------------------------------
/** Four ropes as thick as an arm, boards on two of them, and guys that hold it in the wind. */
export function* longBridge(k: Kit, v: Hanging, dyes: readonly number[]): Generator<void> {
  const s = v.span, dx = s.b[0] - s.a[0], dz = s.b[2] - s.a[2], long = Math.hypot(dx, dz), ux = dx / long, uz = dz / long, W = s.wide - 0.12, lost = (t: number): boolean => !!s.lost && t > s.lost[0] && t < s.lost[1];
  const at = (t: number, side: number, up: number): [number, number, number] => { const [x, y, z] = spanAt(s, t); return [x - uz * side, y + up, z + ux * side]; };
  // Boards, some of them new, some gone.
  const n = Math.round(long / 0.72); for (let i = 0; i < n; i++) {
    const t = (i + 0.5) / n; if (lost(t) || k.shake() < (s.lost ? 0.3 : 0.025)) continue; const h = 0.30 / long, w = W + 0.10 + 0.12 * k.shake(), y = 0.05 + 0.03 * k.shake(), a = (k.shake() - 0.5) * 0.05 / long * 20 * 0.1;
    k.use(BOARD, v.strict ? TARRED : RAW_BOARD); const p = at(t + h, -w, y), q = at(t - h - a, -w, y), r = at(t - h + a, w, y), u = at(t + h, w, y); boards(k, q, p, u, r, [0, i * 0.37], 1, 1, 0.98);
    if (i % 24 === 23) yield;
  }
  const m = Math.round(long / 3), pieces = (up: number, side: number, half: number): void => { let run: [number, number, number][] = []; const flush = (): void => { if (run.length > 1) { k.use(WOOD, 0); k.rope(run, half, 0.05); } run = []; }; for (let i = 0; i <= m; i++) { if (lost(i / m)) { flush(); continue; } run.push(at(i / m, side, up)); } flush(); };
  for (const e of [-1, 1]) { pieces(0, e * W, 0.06); pieces(1.18, e * (W + 0.14), 0.05); pieces(0.6, e * (W + 0.05), 0.025); }
  yield;
  for (let i = 1; i < m * 2; i++) for (const e of [-1, 1]) { const t = i / m / 2; if (lost(t)) continue; k.use(WOOD, 0); k.rope([at(t, e * W, 0), at(t, e * (W + 0.14), 1.18)], 0.02); }
  yield;
  // Where it has parted the ends hang down.
  if (s.lost) for (const [t, way] of [[s.lost[0], -1], [s.lost[1], 1]] as const) for (const e of [-1, 1]) {
    const p = at(t, e * W, 0), l = 16 + 8 * k.shake(), path = Array.from({ length: 9 }, (_, i) => { const q = i / 8; return [p[0] - ux * way * -1 * l * 0.10 * Math.sin(q * 2.2), p[1] - l * q, p[2] - uz * way * -1 * l * 0.10 * Math.sin(q * 2.2)] as const; }); k.use(WOOD, 0); k.rope(path, 0.06, 0.5);
    if (e > 0) for (let i = 1; i < 8; i++) if (k.shake() < 0.8) { const [x, y, z] = path[i]; k.use(BOARD, RAW_BOARD); k.box(x + uz * W * (0.5 + 0.5 * k.shake()), y, z - ux * W * 0.6, W * 0.95, 0.03, 0.3, Math.atan2(ux, uz), 1.3 + 0.3 * k.shake(), (k.shake() - 0.5) * 0.9, true); }
  }
  // Guys down to the cliffs, against the wind.
  if (!s.lost) for (const [t, e, side] of [[0.2, 1, 1], [0.2, -1, 1], [0.8, 1, -1], [0.8, -1, -1]] as const) { const p = at(t, e * W, 0), x = p[0] + e * 24, y = p[1] - 26, z = v.lie.face(side, x, y); k.use(WOOD, 0); k.rope(k.hang(p, [x, y, z], 1.2, 5), 0.035, 0.04); }
  // The stands at both ends: two heavy posts, a beam across, stays into the rock.
  for (const [p, side] of [[s.a, 1], [s.b, -1]] as const) {
    const o = (e: number, back: number, up: number): P3 => [p[0] - uz * e - ux * back * side, p[1] + up, p[2] + ux * e - uz * back * side];
    for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([o(e * 1.45, 0.5, -0.6), o(e * 1.35, 0.5, 4.3)], [0.24, 0.19], 6, 0, true); const g = o(e * 2.6, 6.5, 0), y = v.lie.ground(g[0], g[2]); for (const q of [4.0, 1.2]) { k.use(WOOD, 0); k.rope([o(e * 1.35, 0.5, q), [g[0], y + 0.1, g[2]]], 0.05); } }
    k.use(WOOD, 0); k.pole([o(-2.0, 0.5, 3.75), o(2.0, 0.5, 3.85)], 0.17, 6, 0, true); if (!v.strict) { k.use(WOOD, 0); k.pole([o(-1.75, 0.5, 3.15), o(1.75, 0.5, 3.1)], 0.10, 5); }
  }
  // Lines with flags along it: somebody ties a new one on for everybody who has come over well.
  if (!v.strict && !v.left) for (const [a, b, e] of [[0.02, 0.34, 1], [0.66, 0.98, -1]] as const) { const p = at(a, e * (W + 0.14), a < 0.1 ? 3.4 : 1.3), q = at(b, e * (W + 0.14), b > 0.9 ? 3.4 : 1.3); flags(k, p, q, long * 0.018, 1.5, [...dyes, LINEN]); }
}

// --- Water ----------------------------------------------------------------------------------------------------------
/** Hollowed trunks on pegs in the rock, one emptying into the next; wet and dark inside, and moss under every joint. */
export function channel(k: Kit, c: Channel, dry: boolean): void {
  for (let i = 1; i < c.path.length; i++) {
    const a = c.path[i - 1], b = c.path[i], dx = b[0] - a[0], dz = b[2] - a[2], run = Math.hypot(dx, dz) || 1, sx = -dz / run, sz = dx / run, at = (t: number, e: number, u: number): P3 => [mix(a[0], b[0], t) + sx * e, mix(a[1], b[1], t) + u + (1 - t) * 0.06, mix(a[2], b[2], t) + sz * e];
    if (dry && k.shake() < 0.3) continue;
    k.use(BOARD, RAW_BOARD); const W = 0.34, H = 0.34, t1 = 1.03;
    for (const e of [-1, 1]) { const p: [P3, P3, P3, P3] = [at(0, e * W * 0.8, 0), at(t1, e * W * 0.8, 0), at(t1, e * W, H), at(0, e * W, H)]; k.use(BOARD, RAW_BOARD); if (e > 0) boards(k, ...p, [0, 0], 1, 1, 0.9); else boards(k, p[1], p[0], p[3], p[2], [0, 0], 1, 1, 0.9); }
    k.use(BOARD, RAW_BOARD); boards(k, at(0, -W * 0.8, 0), at(t1, -W * 0.8, 0), at(t1, W * 0.8, 0), at(0, W * 0.8, 0), [0, 0], 1, 1, 0.4);
    k.use(BOARD, dry ? RAW_BOARD : TARRED); boards(k, at(0, W * 0.9, 0.2), at(t1, W * 0.9, 0.2), at(t1, -W * 0.9, 0.2), at(0, -W * 0.9, 0.2), [0, 0], 1, 1, 1);
    // The peg it lies on, and its strut.
    const wall = Math.sign(sz) || 1, q = at(0.5, 0, -0.08); k.use(WOOD, 0); k.pole([[q[0] - sx * wall * 1.5, q[1], q[2] - Math.abs(sz) * 1.5], [q[0] + sx * wall * 0.5, q[1], q[2] + Math.abs(sz) * 0.5]], 0.09, 4); k.use(WOOD, 0); k.pole([[q[0], q[1] - 1.1, q[2] - 0.75], [q[0], q[1], q[2] + 0.3]], 0.06, 3);
  }
}
/** Where water falls: a trough that catches it, or nothing but the gorge. */
export function drop(k: Kit, d: Drop, basin: boolean): void {
  k.falls.push({ x: d.x, y: d.y + 0.05, z: d.z, wide: 0.75, deep: d.deep, wet: true });
  if (basin) { k.use(BOARD, RAW_BOARD); k.turned(d.x, d.y - d.deep - 0.35, d.z + 0.45, [[0.95, 0], [1.1, 0.75], [1.0, 0.74], [0.96, 0.6], [0.02, 0.58]], 9, 0.8); }
}

// --- Lifts ----------------------------------------------------------------------------------------------------------
/** A platform that runs on two rails of timber up the leaning cliff, and beside it a net full of stones that goes down while it goes up. `face`: where the wall is at a height. `dead`: nobody has wound it for years; it hangs where it was, and the net has torn. */
export function lift(k: Kit, l: Lift, face: (y: number) => number, dead: boolean): void {
  const z0 = face(l.foot) + 2.0, z1 = face(l.beam) + 2.0, up = l.beam - l.foot, at = (x: number, y: number, out: number): P3 => [l.x + x, y, mix(z0, z1, (y - l.foot) / up) + out], W = 1.3, phase = k.roll(), way = up - 4.2;
  for (const x of [-W * 0.8, W * 0.8, l.aside]) { const n = Math.max(2, Math.round(up / 9)); k.use(WOOD, 0); k.pole(Array.from({ length: n + 1 }, (_, i) => at(x, mix(l.foot - 0.6, l.beam, i / n), -0.75)), 0.13, 4); }
  for (let y = l.foot + 1; y < l.beam; y += 6.4) { const p = at(0, y, -0.9); k.use(WOOD, 0); k.pole([[p[0] - W * 1.2, y, p[2]], [l.x + l.aside + Math.sign(l.aside) * 0.5, y, p[2]]], 0.09, 4); for (const x of [-W * 0.8, W * 0.8]) { k.use(WOOD, 0); k.pole([at(x, y, -0.9), [l.x + x, y - 0.3, face(y) - 0.4]], 0.07, 3); } }
  // The stand over it, with the drum the ropes run over.
  const h = l.beam + 1.4, t = at(0, l.beam, 0); for (const x of [-W * 1.15, W * 1.15]) { k.use(WOOD, 0); k.pole([[l.x + x, h, t[2] - 4.2], [l.x + x, h + 0.1, t[2] + 1.0]], [0.16, 0.13], 5, 0, true); k.use(WOOD, 0); k.pole([[l.x + x, h - 3, face(h - 3) - 0.3], [l.x + x, h, t[2] + 0.3]], 0.10, 4); }
  k.use(WOOD, 0); k.pole([[l.x - W * 1.3, h + 0.35, t[2]], [l.x + Math.max(W * 1.3, l.aside + 0.4), h + 0.35, t[2]]], 0.24, 8, 0, true);
  const lean = (z1 - z0) / up, tiny = k.tiny; if (dead) return;
  k.hoist = { low: l.foot + 2.0, high: h + 0.2, way, phase, out: way * lean };
  const D = 0.95, fy = l.foot, fz = z0; k.use(WOOD, 0); k.box(l.x, fy + 0.12, fz, W, 0.07, D, 0, 0, 0, true);
  for (const e of [-1, 1]) { k.box(l.x + e * W * 0.96, fy + 0.6, fz, 0.05, 0.05, D); for (const f of [-1, 1]) { k.box(l.x + e * W * 0.95, fy + 0.55, fz + f * D * 0.95, 0.045, 0.45, 0.045); k.pole([[l.x + e * W * 0.95, fy + 0.95, fz + f * D * 0.95], [l.x + e * W * 0.55, fy + 1.95, fz], [l.x + e * W * 0.55, h + 0.2, t[2] + 0.1]], 0.03, 3); } }
  k.tiny = true; heap(k, l.x, fy + 0.18, fz, 3, 0.45); k.tiny = tiny;
  // (What hangs on the other end of the rope goes the other way.)
  const top = l.foot + way, tz = z0 + way * lean; k.hoist = { low: top + 1.9, high: h + 0.2, way: -way, phase, out: -way * lean };
  k.use(SACK, LINEN); k.turned(l.x + l.aside, top, tz, [[0.15, 0], [0.62, 0.3], [0.68, 0.85], [0.35, 1.5], [0.05, 1.85]], 7, 0.85); k.use(WOOD, 0); k.pole([[l.x + l.aside, top + 1.8, tz], [l.x + l.aside, h + 0.2, t[2] + 0.1]], 0.03, 3);
  k.hoist = null;
}
/** A pier under what strict people have built, and a block that has come down from the cliff. */
export function pier(k: Kit, p: Pier): void { block(k, p.x, p.z, p.low, p.high, p.hx, p.hz, 0, { lime: 0, strict: true }, false); }
export function boulder(k: Kit, r: Boulder): void {
  // A block whose corners have all been knocked off differently, some of its sides split once more, and what has crumbled from it.
  const lump = (x: number, y: number, z: number, hx: number, hy: number, hz: number, turn: number, tip: number): void => {
    const f = new Frame(x, y, z, turn, tip * 0.5, tip * 0.3), big = hx > 2, N = big ? 7 : 5, rings: P3[][] = [], fresh = 0.35 + 0.65 * k.shake();
    for (const [h, w] of big ? [[-1, 0.92], [-0.25, 1.06], [0.45, 0.98], [0.86, 0.70]] : [[-1, 1], [0.2, 1.02], [0.85, 0.72]]) rings.push(Array.from({ length: N }, (_, i) => { const a = -(i + 0.35 * k.shake()) / N * 6.283, c = Math.cos(a), s = Math.sin(a), m = 1 / Math.max(Math.abs(c), Math.abs(s)) ** 0.75, q = w * m * (0.80 + 0.26 * k.shake()); return f.at(c * hx * q, h * hy * (0.9 + 0.2 * k.shake()), s * hz * q); }));
    // (Every face for itself: rock breaks in planes.)
    const side = (p: P3, q: P3, t: P3): void => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = t[0] - p[0], vy = t[1] - p[1], vz = t[2] - p[2]; k.use(ROCK, RED, 0.5); const n = k.points; for (const e of [p, q, t]) k.point(e[0], e[1], e[2], uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx, 9, 1 + e[1] - y + hy, 0, fresh, 0.6 + 0.4 * Math.min(1, (e[1] - y + hy) / hy)); k.corner(n, n + 1, n + 2); };
    for (let j = 0; j + 1 < rings.length; j++) for (let i = 0; i < N; i++) { const a = rings[j][i], b = rings[j][(i + 1) % N], c = rings[j + 1][(i + 1) % N], d = rings[j + 1][i]; if ((i + j) % 2) { side(a, b, c); side(a, c, d); } else { side(a, b, d); side(b, c, d); } }
    const top = rings[rings.length - 1], m: P3 = [top.reduce((n, p) => n + p[0], 0) / N, top.reduce((n, p) => n + p[1], 0) / N + hy * 0.06, top.reduce((n, p) => n + p[2], 0) / N]; for (let i = 0; i < N; i++) side(top[i], top[(i + 1) % N], m);
  };
  lump(r.x, r.y, r.z, r.hx, r.hy, r.hz, r.turn, r.tip);
}

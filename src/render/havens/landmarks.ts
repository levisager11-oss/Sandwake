// The one tall thing by which one knows a village in the salt from afar: the mill whose sails go round an upright axle,
// the lookout with its lamp, the crane, and for those with a ruler thin masts with white lights.
import { UNDER, type Mark, type P3 } from "../../world/stilts";
import { craneAt, LAMP_HOUSE, millAt, MILL_FOOT, NECK, WHEEL } from "../../world/stilts-solid";
import { BOARD, CLOTH, INDIGO, IRON, type Kit, LINEN, MADDER, mix, OCHRE, RAW_BOARD, REED, ROOM, SACK, TAU, WOOD } from "./kit";
import { banner, lantern, perch } from "./pieces";
import { beam, boards, floor, Frame, rungs } from "./timber";

export interface MarkLook { dyes: readonly number[]; left: boolean; cold: boolean }

export function* landmark(k: Kit, m: Mark, o: MarkLook): Generator<void> {
  if (m.kind === "mill") yield* mill(k, m, o); else if (m.kind === "lookout") yield* lookout(k, m, o); else if (m.kind === "crane") yield* crane(k, m, o); else mast(k, m, o);
}

/** Eight sails like those of a junk, hung in a turning cage: whichever way the wind blows, some of them pull. It lifts the brine. */
function* mill(k: Kit, m: Mark, o: MarkLook): Generator<void> {
  // (Dyed with bark, as sails are that have to last: one sees them against the pale sky from far away.)
  const { low, high } = millAt(m.top), bark = k.pick([MADDER, MADDER, OCHRE, INDIGO]), arms = 8, tall = high - low, foot = low - 0.6;
  const leg = (n: number, y: number): P3 => { const a = (n + 0.5) * TAU / 4, r = mix(MILL_FOOT, 0.9, (y - m.y) / (foot - m.y)); return [m.x + Math.cos(a) * r, y, m.z + Math.sin(a) * r]; };
  const rings = Math.max(1, Math.round((foot - m.y) / 4.2));
  for (let n = 0; n < 4; n++) {
    k.use(WOOD, 0); k.pole([leg(n, m.y - 0.3), leg(n, foot)], [0.3, 0.22], 6);
    for (let r = 0; r < rings; r++) { const y0 = mix(m.y, foot, r / rings) + 0.3, y1 = mix(m.y, foot, (r + 1) / rings); k.use(WOOD, 0); k.pole([leg(n, y1), leg(n + 1, y1)], 0.09, 4); k.use(WOOD, 0); k.pole([leg(n + (r % 2), y0), leg(n + 1 - (r % 2), y1 - 0.2)], 0.07, 3); }
  }
  k.use(WOOD, 0); k.pole([[m.x, m.y - 0.3, m.z], [m.x, foot + 0.4, m.z]], 0.34, 7);
  // A round bearing of stone, greased since for ever.
  k.use(IRON, 0); k.turned(m.x, foot - 0.1, m.z, [[0.3, 0], [1.0, 0.1], [1.05, 0.4], [0.5, 0.5]], 9);
  yield;
  // From here on everything goes round. (In one that has been left it has stood still for years, and most of its sails are gone.)
  if (!o.left) k.spin = { x: m.x, z: m.z, speed: 0.34, phase: k.roll() }; else k.roll();
  k.use(WOOD, 0); k.pole([[m.x, foot + 0.3, m.z], [m.x, mix(foot, m.top, 0.6), m.z], [m.x, m.top, m.z]], [0.44, 0.34, 0.14], 7, 0, true);
  const at = (n: number, r: number, y: number): P3 => { const a = n / arms * TAU; return [m.x + Math.cos(a) * r, y, m.z + Math.sin(a) * r]; }, R = m.r - 1.0;
  for (let n = 0; n < arms; n++) {
    for (const [y, r] of [[low + 0.4, 0.1], [high - 0.3, 0.09]] as const) { k.use(WOOD, 0); k.pole([at(n, 0.2, y), at(n, R, y)], [r, r * 0.8], 4); k.use(WOOD, 0); k.pole([at(n, R, y), at(n + 1, R, y)], 0.06, 3); }
    k.use(WOOD, 0); k.pole([at(n, 0.2, m.top - 0.4), at(n, R * 0.98, high - 0.2)], 0.035, 3);
    k.use(WOOD, 0); k.pole([at(n, R, low), at(n, R, high)], 0.085, 5);
    if (o.left && k.shake() < 0.62) continue;
    // The sail stands across its upright, a third of it before that, and is drawn a little to one side. Battens keep it flat.
    const a = n / arms * TAU, turn = a + 0.62, c = Math.cos(turn), s = Math.sin(turn), [x, , z] = at(n, R, 0), W = 4.3, y0 = low + 0.9, y1 = high - 0.8, H = tall - 1.7, dye = k.chance(0.8) ? bark : LINEN, across = (u: number): number => (u - 0.32) * W, round = (u: number, v: number): number => 0.46 * Math.sin(Math.PI * u) * (0.7 + 0.3 * Math.sin(v * 15));
    k.use(CLOTH, dye); if (o.left) k.torn = 1;
    k.sheet(3, 8, (u, v, p) => { const w = across(u) * (1 - 0.22 * v * u), b = round(u, v); p.x = x + c * w - s * b; p.z = z + s * w + c * b; p.y = mix(y0, Math.min(y1, y0 + H), v) + 0.5 * u * v; p.a = u * W; p.b = v * H; p.c = o.left ? 0.4 : 0.02; p.d = 2.3; p.open = 0.95; });
    k.torn = 0;
    for (let i = 0; i <= 6; i++) { const v = i / 6, y = mix(y0, Math.min(y1, y0 + H), v), p = (u: number): P3 => { const w = across(u) * (1 - 0.22 * v * u), b = round(u, v) + 0.03; return [x + c * w - s * b, y + 0.5 * u * v, z + s * w + c * b]; }; k.use(WOOD, 0); k.pole([p(-0.03), p(0.5), p(1.04)], 0.055, 3); }
    if (n % 3 === 2) yield;
  }
  k.spin = null;
  perch(k, m.x, m.top + 0.03, m.z);
}

/** A stand of four legs, and in the house on top of it a lamp that burns the whole night. */
function* lookout(k: Kit, m: Mark, o: MarkLook): Generator<void> {
  const y = m.top - LAMP_HOUSE, legs = (n: number, h: number): P3 => { const a = m.turn + (n + 0.5) * TAU / 4, r = mix(m.r, NECK, (h - m.y) / (y - m.y)); return [m.x + Math.cos(a) * r, h, m.z + Math.sin(a) * r]; }, tiers = Math.max(2, Math.round((y - m.y) / 4.6));
  for (let n = 0; n < 4; n++) {
    k.use(WOOD, 0); k.pole([legs(n, m.y - 0.3), legs(n, mix(m.y, y, 0.5)), legs(n, y)], [0.28, 0.24, 0.2], 6);
    for (let t = 0; t < tiers; t++) { const a = mix(m.y, y, t / tiers) + 0.2, b = mix(m.y, y, (t + 1) / tiers) - 0.1; k.use(WOOD, 0); k.pole([legs(n, b), legs(n + 1, b)], 0.09, 4); for (const e of [0, 1]) { if (o.left && k.shake() < 0.4) continue; k.use(WOOD, 0); k.pole([legs(n + e, a), legs(n + 1 - e, b)], 0.06, 3); } }
  }
  rungs(k, [m.x + 0.5, m.y, m.z + m.r * 0.5], [m.x + 0.3, y, m.z + 0.9], 0.6, o.left ? 0.4 : 0);
  yield;
  const N = 8, f = new Frame(m.x, y, m.z, m.turn), R = 2.0, H = 2.7, ring = (n: number, r: number, h: number): P3 => { const a = (n + 0.5) / N * TAU; return f.at(Math.cos(a) * r, h, Math.sin(a) * r); };
  floor(k, { x: m.x, z: m.z, y, hx: 3.0, hz: 3.0, turn: m.turn, sx: 0, sz: 0, cross: false, gone: o.left ? 0.2 : 0, rail: true, gates: [], first: 0, last: 0 });
  for (let n = 0; n < N; n++) {
    k.use(WOOD, 0); k.pole([ring(n, R, 0), ring(n, R, H)], 0.08, 4);
    k.use(WOOD, 0); k.pole([ring(n, 2.95, -0.2), ring(n, 2.95, 0.95)], 0.05, 3); k.use(WOOD, 0); k.pole([ring(n, 2.95, 0.93), ring(n + 1, 2.95, 0.93)], 0.045, 3);
    // Below boards, above panes. (`ring` runs with the clock as seen from above.)
    k.use(BOARD, RAW_BOARD); boards(k, ring(n + 1, R, 0), ring(n, R, 0), ring(n, R, 0.6), ring(n + 1, R, 0.6), [0, n], 1, 1, 0.8);
    const a = (n + 1) / N * TAU, [nx, , nz] = f.way(Math.cos(a), 0, Math.sin(a)), w = R * Math.sin(TAU / N / 2); k.use(ROOM, 0, 0.5); const q = k.points;
    for (const [e, h] of [[-1, 0.6], [1, 0.6], [1, H - 0.1], [-1, H - 0.1]] as const) { const p = ring(e < 0 ? n + 1 : n, R - 0.04, h); k.point(p[0], p[1], p[2], nx, 0, nz, e * w, h, 1.6, 2.8, o.left ? 0 : 1); }
    k.quad(q, q + 1, q + 2, q + 3);
  }
  // Its roof, and a long pennant.
  k.use(BOARD, REED); const top = m.top - 1.2 - y; k.sheet(10, 4, (u, v, p) => { const a = -u * TAU, r = [2.6, 3.35, 2.4, 1.1, 0.05][Math.round(v * 4)], h = [H - 0.35, H - 0.24, H + 0.95, H + 2.4, top][Math.round(v * 4)], q = f.at(Math.cos(a) * r, h + 0.05 * Math.sin(u * 40), Math.sin(a) * r); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = v * 3; p.b = u * 8; p.open = v < 0.2 ? 0.45 : 1; }, true);
  k.use(WOOD, 0); k.pole([[m.x, y + top - 0.2, m.z], [m.x, m.top + 1.6, m.z]], [0.07, 0.035], 4); perch(k, m.x, m.top + 1.63, m.z);
  // Long cloths hang down between its legs: by day they are what one sees of it from far away.
  const tall = y - m.y; for (const [n, e] of [[0, -1], [1, 1]] as const) { const x = m.x + e * 0.95, top_ = y - 0.7 - n * 1.6, z = m.z + mix(m.r, NECK, 0.9) * 0.75 + 0.35; k.use(WOOD, 0); k.pole([[x - 1.0, top_ + 0.06, z], [x + 1.0, top_ + 0.06, z]], 0.07, 4); k.torn = o.left ? 1 : 0; banner(k, x, top_, z, 1.7, tall * (o.left ? 0.4 : 0.62 - 0.14 * n), n ? LINEN : k.pick([MADDER, MADDER, INDIGO, OCHRE]), () => -1e9, 1.0); k.torn = 0; }
  if (!o.left) { k.lamp(m.x, y + 1.6, m.z, 5, 17, 0); for (const e of [-1, 1]) { const p = f.at(e * 2.3, 1.6, 2.3 * e); k.lamps.push({ x: p[0], y: p[1], z: p[2], power: 0, reach: 1, star: 5, dice: 0.5 }); } }
}

/** A beam as long as a ship on a mast, weighed down with stones at its near end; from the far one a net full of salt goes up and down. */
function* crane(k: Kit, m: Mark, o: MarkLook): Generator<void> {
  const { mast: high, butt, tip, hub } = craneAt(m), s = Math.sin(m.turn), c = Math.cos(m.turn), side = (p: P3, e: number): P3 => [p[0] + c * e, p[1], p[2] - s * e], on = (t: number, e = 0, u = 0): P3 => [mix(butt[0], tip[0], t) + c * e, mix(butt[1], tip[1], t) + u, mix(butt[2], tip[2], t) - s * e];
  k.use(WOOD, 0); k.pole([[m.x, m.y - 0.3, m.z], [m.x, high + 2.6, m.z]], [0.5, 0.28], 8, 0, true);
  for (const e of [-1, 1]) for (const b of [-1, 1]) { k.use(WOOD, 0); k.pole([[m.x + (c * e + s * b) * 2.9, m.y - 0.2, m.z + (-s * e + c * b) * 2.9], [m.x, m.y + (high - m.y) * 0.62, m.z]], 0.16, 5); }
  // The beam: two trunks side by side that meet at its end, and laced together.
  const n = 9, w = (t: number): number => 0.62 * (1 - t) + 0.06;
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([on(0, e * w(0)), on(0.5, e * w(0.5), 0.25), on(1, e * w(1))], [0.32, 0.26, 0.15], 6, 0, true); }
  for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, e = i % 2 ? 1 : -1, bow = (t: number): number => t * (1 - t); k.use(WOOD, 0); k.pole([on(t0, e * w(t0), bow(t0)), on(t1, -e * w(t1), bow(t1))], 0.055, 3); }
  // Stones in a cage, ropes that hold the beam, and the wheel in which two people walk.
  k.use(WOOD, 0); const cage = on(0.02, 0, -1.5); k.box(cage[0], cage[1], cage[2], 1.0, 0.85, 0.9, m.turn, 0, 0, true);
  const head: P3 = [m.x, high + 2.5, m.z]; for (const t of [0.03, 0.55, 0.98]) for (const e of [-0.25, 0.25]) { k.use(WOOD, 0); k.rope([side(head, e * 0.4), on(t, e, t * (1 - t))], 0.04); }
  yield;
  { const R = WHEEL, M = 12, rim = (i: number, e: number): P3 => { const a = i / M * TAU; return [hub[0] + s * Math.cos(a) * R + c * e, hub[1] + Math.sin(a) * R, hub[2] + c * Math.cos(a) * R - s * e]; };
    for (let i = 0; i < M; i++) { for (const e of [-0.6, 0.6]) { k.use(WOOD, 0); k.pole([rim(i, e), rim(i + 1, e)], 0.07, 3); if (i % 2 === 0) { k.use(WOOD, 0); k.pole([side(hub, e), rim(i, e)], 0.05, 3); } } k.use(BOARD, RAW_BOARD); boards(k, rim(i, -0.6), rim(i + 1, -0.6), rim(i + 1, 0.6), rim(i, 0.6), [0, i], 1, 1, 0.8); }
    k.use(WOOD, 0); k.pole([side(hub, -1.1), side(hub, 1.1)], 0.12, 6, 0, true); for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([side(hub, e), [hub[0] + c * e, m.y - 0.1, hub[2] - s * e]], 0.12, 5); } }
  // What hangs from it.
  const low = UNDER + 6.2;
  if (o.left) { k.use(WOOD, 0); k.rope([tip, [tip[0], low + 6, tip[2]], [tip[0] + 0.3, low + 4, tip[2]]], 0.045, 0.6); return; }
  k.hoist = { low: low + 1.9, high: tip[1], way: 14, phase: k.roll() };
  k.use(SACK, LINEN); k.turned(tip[0], low - 0.3, tip[2], [[0.1, 0], [0.8, 0.35], [0.95, 0.95], [0.6, 1.6], [0.08, 2.15]], 9);
  k.use(WOOD, 0); k.pole([[tip[0], low + 1.8, tip[2]], [tip[0], low + 2.1, tip[2]], [tip[0], tip[1], tip[2]]], 0.045, 4);
  k.hoist = null;
}

/** A thin mast of iron with white lights, held by wires. */
function mast(k: Kit, m: Mark, o: MarkLook): void {
  k.use(IRON, 0); k.pole([[m.x, m.y - 0.4, m.z], [m.x, mix(m.y, m.top, 0.5), m.z], [m.x, m.top, m.z]], [m.r, m.r * 0.75, m.r * 0.35], 6);
  const tall = m.top - m.y, n = tall > 30 ? 5 : 1;
  for (let i = 0; i < n; i++) lantern(k, m.x, m.top - 0.4 - i * tall * 0.12, m.z, i ? 1 : 1.5, 7, i ? 1.3 : 2.2);
  if (tall > 30) for (let i = 0; i < 3; i++) { const a = (i + 0.25) / 3 * TAU; k.use(IRON, 0); k.rope([[m.x, m.top - 2, m.z], [m.x + Math.cos(a) * 15, UNDER, m.z + Math.sin(a) * 15]], 0.03); }
  void o;
}

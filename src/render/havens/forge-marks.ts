// The one tall thing by which one knows an iron works from afar: the wheel in the wind that works the bellows, the great crane,
// the tower with the bell. (The great chimney is built like all the others, see furnace.ts.)
import { craneAt, TOWER, wheelAt, type Mark, type P3, type Works } from "../../world/forge";
import { BOARD, DRESSED, IRON, type Kit, LINEN, MADDER, INDIGO, OCHRE, mix, SHEET, TAU, WOOD } from "./kit";
import { chain } from "./ironwork";
import { leaf, wall, within } from "./basalt";
import { hoop, round } from "./furnace";
import { banner, lantern, type Opening, perch } from "./pieces";
import { beam } from "./timber";

export function* landmark(k: Kit, m: Mark, w: Works): Generator<void> {
  if (m.kind === "wheel") yield* wheel(k, m, w.left); else if (m.kind === "crane") yield* crane(k, m, w.left); else if (m.kind === "bell") yield* bell(k, m, w.left);
}
/** A square tower that gets narrower towards its top, `holes`: its openings on each side. */
function tower(k: Kit, m: { x: number; z: number; y: number; turn: number }, r0: number, r1: number, tall: number, holes: (side: number) => readonly Opening[], paint = 0.2): void {
  for (let q = 0; q < 4; q++) { const a = m.turn + q * Math.PI / 2; within(k, { x: m.x, y: m.y, z: m.z, turn: a }, () => { k.use(DRESSED, 0, 0.45); wall(k, -r0, r0, -1, tall, holes(q), { floor: 0, paint, soot: 0.06 }); }, (P, i) => { const r = mix(r0, r1, Math.max(0, P[i + 1]) / tall); P[i] *= r / r0; P[i + 2] += r; }); }
}
/** Four legs of iron with crossed bars that lean towards each other. */
function* lattice(k: Kit, x: number, z: number, turn: number, y0: number, y1: number, r0: number, r1: number, thick: number, gone = 0): Generator<void> {
  const n = Math.max(2, Math.round((y1 - y0) / (r0 + r1) / 1.1)), leg = (q: number, t: number): P3 => { const a = turn + (q + 0.5) * TAU / 4, r = mix(r0, r1, t) * Math.SQRT2; return [x + Math.sin(a) * r, mix(y0, y1, t), z + Math.cos(a) * r]; };
  for (let q = 0; q < 4; q++) {
    k.use(IRON, 0); k.pole([leg(q, 0), leg(q, 0.5), leg(q, 1)], [thick, thick * 0.9, thick * 0.75], 4);
    for (let i = 0; i < n; i++) { const a = i / n, b = (i + 1) / n; k.use(IRON, 0); k.pole([leg(q, b), leg(q + 1, b)], thick * 0.6, 3); for (const e of [0, 1]) { if (k.shake() < gone) continue; k.use(IRON, 0); k.pole([leg(q + e, a), leg(q + 1 - e, b)], thick * 0.38, 3); } }
    yield;
  }
}

/** Eighteen blades of sheet iron on a wheel as wide as a house is long, and a tail that turns it into the wind. */
function* wheel(k: Kit, m: Mark, dead: boolean): Generator<void> {
  const { neck, hub } = wheelAt(m), s = Math.sin(m.turn), c = Math.cos(m.turn), low = 11, slot = (x: number, y: number, h = 1.7, lit = 0.8) => ({ x, y, w: 0.8, h, kind: "arch" as const, deep: 0.9, lit: dead ? 0 : lit });
  tower(k, m, 4.4, 3.3, low, (q) => q === 0 ? [{ x: 0, y: 0, w: 1.5, h: 2.4, kind: "arch", deep: 1, lit: dead ? 0 : 1 }, slot(-1.4, 6.4)] : q === 2 ? [slot(1, 3.4), slot(-1, 7)] : [slot(q === 1 ? 1.2 : -1, 4.6, 1.5, 0.5), slot(0, 7.6, 1.2, 0.9)]);
  yield;
  const Y = m.y + low; for (let q = 0; q < 4; q++) within(k, { x: m.x, y: Y, z: m.z, turn: m.turn + q * Math.PI / 2 }, () => { k.use(DRESSED, 0, 0.5); k.box(0, 0.12, 3.35, 3.75, 0.24, 0.35, 0, 0, 0, true); });
  k.use(DRESSED, 0, 0.5); { const f = k.points; for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) k.point(m.x + (c * a + s * b) * 3.3, Y + 0.1, m.z + (-s * a + c * b) * 3.3, 0, 1, 0, 9, 2, 0, 0, 0.9); k.quad(f, f + 1, f + 2, f + 3); }
  yield* lattice(k, m.x, m.z, m.turn, Y, neck, 2.5, 0.75, 0.17, dead ? 0.25 : 0);
  // The head: a box of iron on a ring, the axle, the tail.
  const on = (a: number, u: number, b: number): P3 => [m.x + c * a + s * b, hub[1] + u, m.z - s * a + c * b];
  k.use(IRON, 0); k.turned(m.x, neck - 0.1, m.z, [[0.5, 0], [1.25, 0.1], [1.3, 0.5], [0.8, 0.6]], 12); k.use(IRON, 0, 0.3); { const p = on(0, 0.05, 0.3); k.box(p[0], p[1], p[2], 0.75, 0.85, 1.9, m.turn, 0, 0, true); }
  k.use(IRON, 0); k.pole([on(0, 0, 0), on(0, 0, 4)], 0.26, 8, 0, true); k.use(IRON, 0); k.pole([on(0, 0.2, -1), on(0, 0.35, -8.6)], [0.2, 0.09], 5); k.use(IRON, 0); k.pole([on(0, 1.9, 0), on(0, 0.4, -7.6)], 0.04, 3); k.use(IRON, 0); k.pole([on(0, 0.8, 0), on(0, 1.95, 0)], 0.1, 4);
  { const v = (b: number, u: number): P3 => on(0.02, u, b); k.use(BOARD, SHEET, 0.8); const o = k.points; for (const [b, u] of [[-5.6, -1.0], [-9.4, -1.9], [-9.4, 2.3], [-5.6, 1.4]]) { const p = v(b, u); k.point(p[0], p[1], p[2], c, 0, -s, b, u, 0, 0, 1); } k.quad(o, o + 1, o + 2, o + 3); }
  // The shaft that brings the turning down into the tower.
  k.use(IRON, 0); k.pole([[m.x, Y, m.z], [m.x, neck + 0.4, m.z]], 0.13, 6);
  yield;
  const R = m.r, r0 = R * 0.34, N = 18, z = (a: number, r: number, out: number): P3 => { const x = Math.cos(a) * r, y = Math.sin(a) * r; return [hub[0] + c * x + s * out, hub[1] + y, hub[2] - s * x + c * out]; };
  if (!dead) k.wheel = { x: hub[0], y: hub[1], z: hub[2], turn: m.turn, speed: -0.55 };
  k.use(IRON, 0); k.pole([on(0, 0, 3.0), on(0, 0, 4.1)], [0.62, 0.5], 9, 0, true);
  for (const [r, thick] of [[r0, 0.08], [R * 0.72, 0.07], [R * 0.985, 0.10]] as const) { k.use(IRON, 0); k.pole(Array.from({ length: N + 1 }, (_, i) => z(i / N * TAU, r, 0.05)), thick, 4); }
  for (let i = 0; i < N; i++) {
    const a = i / N * TAU, wide = TAU / N * 0.78;
    if (i % 3 === 0) { k.use(IRON, 0); k.pole([z(a - wide * 0.62, 0.3, 0.3), z(a - wide * 0.62, R * 0.985, 0.05)], [0.11, 0.07], 4); k.use(IRON, 0); k.pole([z(a - wide * 0.62, 0.2, 1.1), z(a - wide * 0.62, R * 0.72, 0.1)], 0.035, 3); }
    if (dead && k.shake() < 0.45) continue;
    // Each blade is bent a little and stands aslant.
    k.use(IRON, 0, k.shake()); k.sheet(2, 3, (u, v, p) => { const r = mix(r0, R * 0.985, v), t = (u - 0.5) * wide, bow = 0.10 * r * wide * (1 - 4 * (u - 0.5) ** 2), q = z(a + t, r, (0.5 - u) * wide * r * 0.62 + bow); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.open = 1; });
    if (i % 5 === 4) yield;
  }
  k.wheel = null; perch(k, m.x - s * 6, hub[1] + 0.35, m.z - c * 6);
}

/** A mast and an arm of lattice, held by chains, with a box of stones at its back; from its tip something heavy goes up and down. */
function* crane(k: Kit, m: Mark, dead: boolean): Generator<void> {
  const { head, heel, tip, back } = craneAt(m), s = Math.sin(m.turn), c = Math.cos(m.turn), base = 1.9;
  k.use(DRESSED, 0, 0.5); round(k, m.x, m.y - 0.6, m.z, [[3.3, 0], [3.1, 1.6], [3.1, 2.3], [3.35, 2.35], [3.35, 2.6], [0.05, 2.62]], 16, () => 0.1); hoop(k, m.x, m.y + base + 0.25, m.z, 2.9, 16, 0.16);
  yield* lattice(k, m.x, m.z, m.turn, m.y + base, head[1], 1.35, 0.55, 0.17); k.use(IRON, 0); k.turned(m.x, head[1] - 0.1, m.z, [[0.7, 0], [0.8, 0.3], [0.4, 0.6], [0.02, 0.65]], 8);
  // The arm: three girders laced together. (In a dead one it has come down and leans on the edge.)
  const t0: P3 = heel, t1: P3 = dead ? [m.x + s * m.r * 0.8, m.y - 7, m.z + c * m.r * 0.8] : tip, n = 13, rise = (t: number): number => 1.05 * Math.sin(Math.PI * Math.min(1, t * 1.02)) ** 0.7 + 0.12, on = (t: number, q: number): P3 => { const a = [Math.PI / 2, Math.PI * 7 / 6, -Math.PI / 6][q % 3], r = rise(t), x = Math.cos(a) * r, y = Math.sin(a) * r; return [mix(t0[0], t1[0], t) + c * x, mix(t0[1], t1[1], t) + y, mix(t0[2], t1[2], t) - s * x]; };
  for (let q = 0; q < 3; q++) { k.use(IRON, 0); k.pole([0, 0.12, 0.3, 0.5, 0.7, 0.88, 1].map((t) => on(t, q)), 0.10, 4); for (let i = 0; i < n; i++) { k.use(IRON, 0); k.pole([on(i / n, q + (i % 2)), on((i + 1) / n, q + 1 - (i % 2))], 0.05, 3); } yield; }
  { const p: P3 = [back[0], back[1], back[2]]; for (const e of [-0.7, 0.7]) { k.use(IRON, 0); beam(k, [m.x + c * e, m.y + 3.0, m.z - s * e], [p[0] + c * e, p[1] - 1.2, p[2] - s * e], 0.13, 0.17); } k.use(BOARD, SHEET, 0.7); k.box(p[0], p[1], p[2], 1.6, 1.35, 1.5, m.turn, 0, 0, true); k.use(DRESSED, 0, 0.5); k.box(p[0], p[1] + 1.5, p[2], 1.3, 0.35, 1.2, m.turn + 0.1); }
  const side = (p: P3, e: number): P3 => [p[0] + c * e, p[1], p[2] - s * e]; for (const e of [-0.4, 0.4]) { chain(k, side(head, e * 0.5), side(back, e * 2.4), 0.3, 0.075); if (!dead) { chain(k, side(head, e * 0.5), on(0.6, 0), 0.4, 0.075); chain(k, side(head, e * 0.5), on(0.985, 0), 0.7, 0.075); } }
  yield;
  if (dead) { chain(k, [t1[0], t1[1], t1[2]], [t1[0] + 0.3, t1[1] - 6, t1[2] + 0.2], 0, 0.08); return; }
  // Its hook, and in its chains a wheel of iron as high as two people.
  const low = tip[1] - 38 > m.y - 24 ? tip[1] - 38 : m.y - 17, x = tip[0], z = tip[2]; k.use(IRON, 0); k.pole([side(tip, -0.35), side(tip, 0.35)], 0.5, 10, 0, true);
  k.hoist = { low: low + 5.4, high: tip[1], way: 11, phase: k.roll() };
  k.use(IRON, 0, 0.7); for (const q of [-0.22, 0.22]) k.pole(Array.from({ length: 15 }, (_, i) => { const a = i / 14 * TAU; return [x + c * Math.cos(a) * 1.75 + s * q, low + 1.8 + Math.sin(a) * 1.75, z - s * Math.cos(a) * 1.75 + c * q] as const; }), 0.15, 5);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; k.use(IRON, 0, 0.7); k.pole([[x, low + 1.8, z], [x + c * Math.cos(a) * 1.7, low + 1.8 + Math.sin(a) * 1.7, z - s * Math.cos(a) * 1.7]], 0.09, 4); }
  for (const e of [-1.3, 1.3]) { k.use(IRON, 0); k.pole([[x + c * e, low + 3.0, z - s * e], [x, low + 5.0, z]], 0.06, 4); }
  k.use(IRON, 0); k.turned(x, low + 4.8, z, [[0.05, 0], [0.32, 0.12], [0.34, 0.55], [0.1, 0.7]], 8); k.use(IRON, 0); k.pole([[x, low + 5.3, z], [x, low + 5.5, z], [x, mix(low, tip[1], 0.5), z], [x, tip[1], z]], 0.09, 4);
  k.hoist = null; perch(k, on(0.5, 0)[0], on(0.5, 0)[1] + 0.12, on(0.5, 0)[2]); perch(k, on(0.8, 0)[0], on(0.8, 0)[1] + 0.12, on(0.8, 0)[2]);
}

/** A tower of basalt, and on it a frame of iron under a roof of sheets, in which the bell hangs that tells the shifts. */
function* bell(k: Kit, m: Mark, dead: boolean): Generator<void> {
  const tall = m.top - m.y - TOWER.roof, floor = tall - TOWER.open, r = (h: number): number => mix(TOWER.low, TOWER.high, Math.min(1, h / floor)), hang = floor + TOWER.open - 1.3;
  tower(k, m, TOWER.low, TOWER.high, floor, (q) => {
    const small = (y: number, x = 0): Opening => ({ x, y, w: 0.6, h: 1.4, kind: "arch", deep: 0.8, lit: dead ? 0 : 0.8 });
    return q === 0 ? [{ x: 0.4, y: 0, w: 1.3, h: 2.3, kind: "arch", deep: 0.9, lit: dead ? 0 : 0.9 }, small(7.5, -0.4), small(floor - 4.5, 0.4)] : [small(5 + q * 2.6, 0.3), small(floor - 7 + q, -0.3)];
  });
  yield;
  for (const h of [4.2, 9.5, floor - 2.4]) for (let q = 0; q < 4; q++) within(k, { x: m.x, y: m.y + h, z: m.z, turn: m.turn + q * Math.PI / 2 }, () => { k.use(IRON, 0); k.box(0, 0, r(h) + 0.03, r(h) + 0.09, 0.12, 0.06, 0, 0, 0, true); });
  // Four posts that lean in a little, crossed bars, a gallery with a rail, and over it a hipped roof.
  yield* lattice(k, m.x, m.z, m.turn, m.y + floor, m.y + tall, TOWER.high - 0.25, TOWER.high - 0.75, 0.16, dead ? 0.5 : 0.3);
  within(k, { x: m.x, y: m.y, z: m.z, turn: m.turn }, () => {
    const G = TOWER.high + 0.95, R = TOWER.high + 0.55;
    k.use(IRON, 0); k.box(0, floor + 0.08, 0, G, 0.09, G, 0, 0, 0, true);
    for (let q = 0; q < 4; q++) within(k, { x: 0, y: 0, z: 0, turn: q * Math.PI / 2 }, () => {
      for (const u of [1.1, 0.6]) { k.use(IRON, 0); k.pole([[-G, floor + u, G - 0.06], [G, floor + u, G - 0.06]], 0.04, 3); } for (const t of [-1, -0.33, 0.33, 1]) { k.use(IRON, 0); k.pole([[t * G, floor, G - 0.06], [t * G, floor + 1.12, G - 0.06]], 0.045, 3); }
      for (const t of [-0.8, 0.8]) { k.use(IRON, 0); k.pole([[t * TOWER.high, floor - 1.5, r(floor - 1.5)], [t * G, floor, G - 0.1]], 0.07, 4); }
      if (dead && q === 1) return;
      k.use(BOARD, SHEET, 0.2 + 0.2 * q); k.sheet(4, 3, (u, v, p) => { const w = R * (1 - v) + 0.04; p.x = (u - 0.5) * 2 * w; p.z = w; p.y = tall - 0.1 + TOWER.roof * v * (0.85 + 0.15 * v); p.a = v * 3.4; p.b = p.x; p.open = 0.95; });
    });
    // The bell, on a yoke of wood, and the rope that comes down from it.
    if (!dead) { k.use(WOOD, 0, 0.2); beam(k, [-TOWER.high + 0.3, hang, 0], [TOWER.high - 0.3, hang, 0], 0.17, 0.22); k.use(IRON, 0, 0.8); k.turned(0, hang - 3.2, 0, [[0.02, 0.5], [1.05, 0.02], [1.42, 0], [1.28, 0.16], [0.98, 0.9], [0.82, 1.8], [0.68, 2.4], [0.28, 2.72], [0.12, 3.1]], 16, 0.9); k.use(IRON, 0); k.pole([[0, hang - 1, 0], [0.1, hang - 3.5, 0]], [0.05, 0.16], 5); k.use(WOOD, 0); k.rope([[1.7, hang + 0.1, 0.2], [1.75, floor + 1, 0.3]], 0.03, 0.1); k.lamp(1.4, floor + 1.7, 1.4, 2.4, 6.5, 2.6); lantern(k, 1.9, floor + 2.3, 1.9, 0.9, 5, 1.3); }
    else { k.use(IRON, 0, 0.8); k.pole([[-1.2, floor + 1.4, 0.3], [0.9, floor + 1.7, 0]], [1.3, 0.75], 12); }
    k.use(IRON, 0); k.pole([[0, tall + TOWER.roof - 0.4, 0], [0, tall + TOWER.roof + 1.4, 0]], [0.09, 0.03], 5); perch(k, 0, tall + TOWER.roof + 1.42, 0);
    if (!dead) for (const e of [-1, 1]) lantern(k, e * 1.15 + 0.4, 2.7, TOWER.low + 0.35, 1.1, 7, 1.3);
    for (const e of [-1, 1]) leaf(k, 0.4 + e * 0.65, e, 0, 2.1, 0.62, dead ? 0.6 : 2.4);
  });
  yield;
  // A long cloth hangs down on the side of the table.
  within(k, { x: m.x, y: m.y, z: m.z, turn: m.turn }, () => { k.torn = dead ? 1 : 0; const y = floor - 2.8, z = r(y) + 0.45; k.use(IRON, 0); k.pole([[-1.25, y + 0.05, z], [1.25, y + 0.05, z]], 0.06, 4); banner(k, 0, y, z, 2.0, floor * (dead ? 0.3 : 0.42), dead ? LINEN : k.pick([MADDER, MADDER, OCHRE, INDIGO]), (_x, h) => r(Math.max(0, h)) + 0.05, 0.7); k.torn = 0; });
}

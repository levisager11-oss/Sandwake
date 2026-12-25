// The houses of an iron works: low, with thick walls, under vaults, slabs or old sheets of iron, a smithy in every third; the halls
// in which iron is cast; and what is left of them when their roofs have come down.
import type { House } from "../../world/forge";
import { outX, outZ } from "../../world/stilts";
import { glint, leaf, wall, within, type Lie } from "./basalt";
import { BOARD, DRESSED, HOT, IRON, type Kit, LINEN, mix, SHEET, STEADY, WASH, WOOD } from "./kit";
import { cloth, lantern, perch, type Opening, type P3 } from "./pieces";

export interface HouseLook { dyes: readonly number[]; shut: boolean; cloth: number }
export interface Door { x: number; y: number; z: number; ox: number; oz: number }
const LEAN = 0.055, THICK = 0.85;

/** A low house with walls as thick as an arm is long. Gives the place before its door. */
export function* house(k: Kit, h: House, o: HouseLook): Generator<void, Door | null> {
  const duct = h.hz < 2, hall = h.cover === "hall" || h.bays > 0, dice = 0.2 + 0.6 * h.dice, washed = !hall && !duct && k.chance(0.3), sunk = 1.4, slab = h.cover === "slab", old = h.ruin > 0.3, open = h.ruin > 0.5;
  const brow = slab ? 0.55 : 0; let door: Door | null = null;
  /** How high the end wall reaches at a place on it. */
  const arch = (u: number): number => h.cover === "vault" ? h.peak * Math.sqrt(Math.max(0, 1 - (u / (h.hz + 0.05)) ** 2)) : slab ? 0 : h.peak * Math.max(0, 1 - Math.abs(u) / (h.hz + 0.05));
  const crest = (x: number, y: number): number => h.wall * (1 - 0.95 * Math.max(0, h.ruin - 0.42) * (0.6 + 0.6 * k.uneven(x * 1.7 + dice * 40, y, 2.1, 72)));
  for (let n = 0; n < 4; n++) {
    const gable = n % 2 === 1, half = gable ? h.hz : h.hx, deep = gable ? h.hx : h.hz, a = n * Math.PI / 2, holes: Opening[] = [], lit = (p: number): number => h.lit > 0 && k.chance(p) ? h.lit * k.between(0.6, 1) : 0.05 * Math.sign(h.lit);
    const at: Lie = { x: outX(h, Math.sin(a) * deep, Math.cos(a) * deep), y: h.y, z: outZ(h, Math.sin(a) * deep, Math.cos(a) * deep), turn: h.turn + a };
    if (hall && !gable) {
      // Bays between buttresses: tall arches in which one sees it glow, or blind slits.
      const m = h.bays, step = half * 2 / m; for (let i = 0; i < m; i++) { const u = (i + 0.5) * step - half; if (slab) { const mid = n === 0 && Math.abs(u) < step && m % 2 === 0; if (!mid) holes.push({ x: u, y: h.wall * 0.30, w: 0.55, h: h.wall * 0.5, kind: "square", deep: 0.7, lit: h.lit }); } else holes.push({ x: u, y: i % 3 === 1 && n === 0 ? 0 : 1.0, w: step * 0.56, h: Math.min(h.wall - 1.5, 3.4) - (i % 3 === 1 && n === 0 ? 0 : 0.4), kind: "arch", deep: 0.7, lit: lit(0.9), room: 1.2, high: h.wall - 0.2 }); }
      if (slab && n === 0) { holes.push({ x: 0, y: 0, w: 2.2, h: h.wall * 0.72, kind: "square", deep: 0.9, lit: 0, empty: true }); door = { x: outX(h, 0, deep + 1), y: h.y, z: outZ(h, 0, deep + 1), ox: Math.sin(h.turn), oz: Math.cos(h.turn) }; }
    } else if (!duct && n === 0) {
      const w = h.smithy ? k.between(2.0, 2.6) : k.between(1.05, 1.35), u = k.between(-0.5, 0.5) * (half * 2 - w - 1.8), tall = Math.min(h.wall - 0.55, h.smithy ? 2.6 : 2.1);
      holes.push({ x: u, y: 0, w, h: tall, kind: "arch", deep: THICK, lit: h.smithy && h.lit > 0 ? 1 : lit(0.8), room: 0.8, high: h.wall }); door = { x: outX(h, u, deep + 0.9), y: h.y, z: outZ(h, u, deep + 0.9), ox: Math.sin(h.turn), oz: Math.cos(h.turn) };
      for (const e of [-1, 1]) { const room = half - 0.7 - (e * u + w / 2); if (room > 1.5) holes.push({ x: u + e * (w / 2 + 0.35 + room / 2), y: k.between(0.95, 1.2), w: Math.min(room * 0.5, k.between(0.45, 0.85)), h: k.between(0.7, 1.0), kind: k.chance(0.6) ? "arch" : "square", deep: THICK, lit: lit(0.75) }); }
    } else if (!duct && (gable ? k.chance(0.7) : k.chance(0.5))) holes.push({ x: k.between(-0.4, 0.4) * half, y: k.between(0.95, 1.3), w: k.between(0.45, 0.8), h: k.between(0.65, 1), kind: "arch", deep: THICK, lit: lit(0.65) });
    if (open) for (const q of holes) q.empty = true;
    const up = open ? 0 : gable ? (slab ? brow : h.peak) : brow, stuff = washed && n === 0 ? WASH : DRESSED, dye = washed ? 8 : 0;
    within(k, at, () => {
      k.use(stuff, dye, dice); wall(k, -half, half, -sunk, h.wall + up, holes, { floor: 0, paint: washed ? 0.55 : 0.2, soot: h.smithy ? 0.28 : 0.1 });
      if (!open) { for (const q of holes) if (q.lit < 0.2 && q.kind !== "square" && !q.empty || (o.shut && !q.empty && q.w < 2.4)) { const ajar = k.shake(); for (const e of [-1, 1]) leaf(k, q.x + e * q.w / 2, e, q.y, q.y + q.h * 0.95, q.w / 2, o.shut ? 0.05 : 0.1 + ajar * (h.lit > 0 ? 2.2 : 0.5)); if (o.shut && h.lit > 0.3) glint(k, q.x - 0.05, q.x + 0.05, q.y, q.y + q.h * 0.9, 0.085, 0.5); }
        if (slab && hall && n === 0) gate(k, 2.2, h.wall * 0.72, h.lit > 0); }
    }, (P, i) => {
      const y = P[i + 1]; let top = open ? crest(P[i] + at.x, at.z) : gable ? h.wall + (slab ? brow : arch(P[i])) : 1e9; if (y > top) P[i + 1] = top; else top = y;
      const v = P[i + 1]; P[i] *= 1 - LEAN * v / half; P[i + 2] -= LEAN * v;
    });
    if (open) inner(k, h, at, half, dice, crest);
    if (hall && !gable && !open) for (let i = 0; i <= h.bays; i++) { const u = (i / h.bays - 0.5) * 2 * (half - 0.35), t = slab ? h.wall * 0.86 : h.wall - 0.7; within(k, at, () => { k.use(DRESSED, 0, dice); k.box(u, t / 2 - 1, 0.24, 0.42, t / 2 + 1, 0.5, 0, -0.035); }); }
    yield;
  }
  const f: Lie = { x: h.x, y: h.y, z: h.z, turn: h.turn };
  if (open) { fallenIn(k, h, f, dice); yield; return door; }
  if (h.cover === "vault") within(k, f, () => vault(k, h, dice)); else if (slab) within(k, f, () => slabs(k, h, dice)); else yield* iron(k, h, f, old);
  yield;
  if (!duct && door && !hall) {
    if (k.chance(o.cloth)) awning(k, h, door, k.pick([LINEN, ...o.dyes]));
    if (h.lit > 0.2 && !o.shut && k.chance(0.7)) lantern(k, door.x + door.oz * 0.95 - door.ox * 0.45, h.y + 2.2, door.z - door.ox * 0.95 - door.oz * 0.45, 1.0, 6.5, 1.15);
  }
  return door;
}
/** Two leaves of iron as high as a house, and light where they do not quite meet. */
function gate(k: Kit, w: number, h: number, lit: boolean): void {
  for (const e of [-1, 1]) { k.use(IRON, 0, 0.2); k.box(e * (w / 4 + 0.05), h / 2, -0.45, w / 4 - 0.02, h / 2, 0.05, 0, 0, 0, true); for (let y = 0.7; y < h; y += 1.4) { k.use(IRON, 0, 0.3); k.box(e * (w / 4 + 0.05), y, -0.37, w / 4 - 0.05, 0.07, 0.03, 0, 0, 0, true); } }
  if (lit) { glint(k, -0.09, 0.09, 0, h, -0.5, 0.85); k.lamp(0, h * 0.35, 1.0, 1.7, 8, 0); }
}
/** The inner side of the walls of a house that has lost its roof, and their broken tops. */
function inner(k: Kit, h: House, at: Lie, half: number, dice: number, crest: (x: number, y: number) => number): void {
  const n = Math.max(3, Math.round(half * 1.2));
  within(k, at, () => {
    k.use(DRESSED, 0, dice);
    k.sheet(n, 1, (u, v, p) => { const x = (0.5 - u) * 2 * (half - THICK); p.x = x; p.y = v * h.wall; p.z = -THICK; p.a = 9; p.b = p.y; p.c = 0.35; p.open = 0.3 + 0.5 * v; });
    k.sheet(n, 1, (u, v, p) => { const x = (u - 0.5) * 2 * half; p.x = x * (v ? 1 - THICK / half : 1); p.y = h.wall + 0.01; p.z = -v * THICK; p.a = 9; p.b = 2; p.open = 1; });
  }, (P, i) => { const top = crest(P[i] * (P[i + 2] < -0.1 ? half / (half - THICK) : 1) + at.x, at.z); if (P[i + 1] > top) P[i + 1] = top; const v = P[i + 1]; P[i] *= 1 - LEAN * v / half; P[i + 2] -= LEAN * v * (P[i + 2] < -0.1 ? 0 : 1); });
}
/** What lies in such a house: its roof. */
function fallenIn(k: Kit, h: House, f: Lie, dice: number): void {
  const X = h.hx - THICK, Z = h.hz - THICK;
  within(k, f, () => {
    k.use(DRESSED, 0, dice); k.sheet(5, 4, (u, v, p) => { const e = Math.min(u, 1 - u, v, 1 - v) * 4; p.x = (u - 0.5) * 2 * X; p.z = (0.5 - v) * 2 * Z; p.y = 0.15 + 0.9 * Math.min(1, e) * (0.7 + 0.6 * k.uneven(p.x + h.x, p.z + h.z, 1.7, 61)); p.a = 9; p.b = 1; p.c = 0.3; p.open = 0.5; });
    for (let i = 0; i < 5; i++) { k.use(DRESSED, 0, k.shake()); k.box(k.between(-0.8, 0.8) * X, k.between(0.5, 1.2), k.between(-0.8, 0.8) * Z, k.between(0.4, 0.9), 0.12, k.between(0.3, 0.6), k.roll() * 3, k.between(-0.6, 0.6), k.between(-0.5, 0.5), true); }
    if (h.cover !== "vault") for (let i = 0; i < 4; i++) { const x = mix(-X, X, (i + 0.5) / 4), e = k.chance(0.5) ? 1 : -1; k.use(WOOD, 0, 0.1); k.pole([[x, h.wall * 0.8, e * (Z + 0.4)], [x + k.between(-0.8, 0.8), 0.6, -e * Z * k.between(0.1, 0.8)]], 0.10, 4); }
    if (h.cover === "iron" || h.cover === "hall") for (let i = 0; i < 4; i++) { k.use(BOARD, SHEET); const s = k.roll() * 3, tip = k.between(-0.7, 0.7); k.box(k.between(-0.7, 0.7) * X, k.between(0.9, 1.8), k.between(-0.7, 0.7) * Z, 0.6, 0.02, 1.1, s, tip, k.between(-0.5, 0.5), true); }
  });
}
const over = (y: number): number => 1 - LEAN * y;
/** A barrel of stone over the walls. */
function vault(k: Kit, h: House, dice: number): void {
  const X = h.hx - LEAN * h.wall + 0.12, Z = h.hz - LEAN * h.wall + 0.16, n = k.fine > 0 ? 10 : 7, m = Math.max(2, Math.round(X)), rise = h.peak + 0.22, dead = h.ruin > 0.12;
  const at = (g: number, up: number): [number, number] => [-Math.cos(g) * (Z - up), h.wall - 0.12 + Math.sin(g) * (rise - up)];
  k.use(DRESSED, 0, dice); k.sheet(m, n, (u, v, p) => { const g = Math.PI * (1 - v), [z, y] = at(g, 0); p.x = (u - 0.5) * 2 * X; p.z = z; p.y = y + 0.05 * k.uneven(p.x + h.x, z + h.z, 1.3, 62); p.a = 9; p.b = 2; p.c = 0.12 + 0.18 * Math.max(0, k.uneven(p.x, z, 2.2, 63)); p.open = 0.72 + 0.28 * Math.sin(g); });
  for (const e of [-1, 1]) { k.use(DRESSED, 0, dice); const first = k.points; for (let i = 0; i <= n; i++) { const g = Math.PI * (1 - i / n); for (const up of [0, 0.3]) { const [z, y] = at(g, up); k.point(e * X, y, z, e, 0, 0, 9, 2, 0.1, 0, 0.8); } if (i) { const o = first + i * 2; if (e < 0) k.quad(o - 2, o, o + 1, o - 1); else k.quad(o - 2, o - 1, o + 1, o); } } }
  if (!dead) for (const x of [-0.7, 0, 0.7]) perch(k, x * X, h.wall + rise + 0.06, 0);
}
/** Long slabs of basalt laid from wall to wall, behind a low brow; something is always stored up there. */
function slabs(k: Kit, h: House, dice: number): void {
  const X = h.hx * over(h.wall / h.hx), Z = h.hz * over(h.wall / h.hz), y = h.wall, T = 0.42, high = y + 0.55;
  k.use(DRESSED, 0, dice); k.sheet(Math.max(2, Math.round(X)), 3, (u, v, p) => { p.x = (u - 0.5) * 2 * (X - T); p.z = (0.5 - v) * 2 * (Z - T); p.y = y + 0.04 * k.uneven(p.x + h.x, p.z, 1.4, 64); p.a = 9; p.b = 0.3 + 2 * Math.min(u, 1 - u, v, 1 - v) * 4; p.open = 0.7; });
  for (const [x, z, hx, hz] of [[0, Z - T / 2, X, T / 2], [0, -Z + T / 2, X, T / 2], [X - T / 2, 0, T / 2, Z - T], [-X + T / 2, 0, T / 2, Z - T]]) { k.use(DRESSED, 0, dice); k.box(x, y + 0.24, z, hx + 0.03, 0.34, hz + 0.03, 0, 0, 0, true); }
  if (h.bays === 0 && h.ruin < 0.2) { for (const e of [-0.8, 0, 0.8]) perch(k, e * X, high + 0.04, Z - T / 2); }
}
/** Old sheets of iron on rafters, one lapped over the other; over a hall a second small roof on the ridge, with a gap all along through which it glows. */
function* iron(k: Kit, h: House, f: Lie, old: boolean): Generator<void> {
  const hall = h.cover === "hall", X = h.hx + 0.35, S = h.hz + 0.45, y0 = h.wall - 0.45 * h.peak / h.hz + 0.06, y1 = h.wall + h.peak + 0.08, gap = hall ? 1.1 : 0, long = Math.hypot(S, y1 - y0), rows = Math.max(1, Math.round(long * (1 - gap / S) / 2.5)), wide = 1.15;
  const sheet = (x: number, w: number, q0: number, q1: number, e: number, lift: number, sy0: number, sy1: number, s: number): void => {
    const at = (a: number, q: number, more: number): P3 => [a, mix(sy0, sy1, q) + lift + more, e * s * (1 - q)], askew = (k.shake() - 0.5) * 0.06, first = k.points; k.use(BOARD, SHEET, k.shake());
    const l = Math.hypot(s, sy1 - sy0) * (q1 - q0), ny = s, nz = e * (sy1 - sy0);
    for (const [a, q, m] of [[x, q0, askew], [x + w, q0, -askew], [x + w, q1, 0], [x, q1, 0]] as const) { const p = at(a, q, m); k.point(p[0], p[1], p[2], 0, ny, nz, (q - q0) / (q1 - q0) * l, a - x, 0, 0, 0.98); }
    if (e > 0) k.quad(first, first + 1, first + 2, first + 3); else k.quad(first, first + 3, first + 2, first + 1);
  };
  for (const e of [-1, 1]) for (let r = 0; r < rows; r++) {
    within(k, f, () => { for (let x = -X; x < X - 0.1;) { const w = Math.min(X - x, wide * k.between(0.85, 1.25)), top = 1 - gap / S, q0 = r / rows * top, q1 = Math.min(1, (r + 1) / rows * top + 0.02); if (!(old && k.chance(0.22))) sheet(x, w + 0.05, q0 - (r ? 0 : 0.03 * k.shake()), q1, e, 0.03 * r + 0.04 * k.shake(), y0, y1, S); x += w; } });
    yield;
  }
  within(k, f, () => {
    // Rafters that look out at both ends.
    for (const e of [-1, 1]) for (const g of [-1, 1]) { k.use(WOOD, 0, 0.15); k.pole([[e * (X - 0.12), y0 - 0.08, g * S * 0.98], [e * (X - 0.12), y1 - 0.08, 0]], 0.09, 4); }
    if (!hall) { k.use(BOARD, SHEET); for (const e of [-1, 1]) sheet(-X, X * 2, 0, 1, e, 0.06, y1 - 0.16, y1 + 0.04, 0.3); for (const q of [-0.7, 0.1, 0.8]) perch(k, q * X, y1 + 0.12, 0); return; }
    const W = X - 1.2, base = mix(y0, y1, 1 - gap / S), up = base + 0.95, lit = h.lit > 0 && !old;
    for (const e of [-1, 1]) {
      if (lit) { k.use(HOT, STEADY); const o = k.points; for (let i = 0; i <= 8; i++) { const x = mix(-W, W, i / 8); k.point(x, base, e * (gap - 0.12), 0, 0, e, x, 0, 0.62 * h.lit, 1); k.point(x, up, e * (gap - 0.12), 0, 0, e, x, 0.9, 0.42 * h.lit, 1); if (i) { const q = o + i * 2; if (e > 0) k.quad(q - 2, q, q + 1, q - 1); else k.quad(q - 2, q - 1, q + 1, q); } } }
      for (let x = -W; x <= W + 0.01; x += W / Math.round(W / 0.8)) { k.use(IRON, 0); k.box(x, (base + up) / 2, e * gap, 0.07, (up - base) / 2 + 0.05, 0.05); }
      for (let x = -W - 0.2; x < W + 0.1;) { const w = Math.min(W + 0.2 - x, wide * 1.2); sheet(x, w + 0.05, 0, 1, e, 0.03 * k.shake(), up - 0.12, up + 0.62, gap + 0.42); x += w; }
    }
    for (const e of [-1, 1]) { k.use(BOARD, SHEET, 0.6); k.box(e * W, (base + up) / 2 + 0.2, 0, 0.04, (up - base) / 2 + 0.2, gap, 0, 0, 0, true); }
    if (lit) for (let i = -1; i <= 1; i++) k.lamp(i * W * 0.62, up + 0.5, 0, 0.8 * h.lit, 5, 0.9);
    for (const q of [-0.7, 0.1, 0.8]) perch(k, q * X, up + 0.7, 0);
  });
}
/** A cloth over the door, against sparks as much as against the sun. */
function awning(k: Kit, h: House, d: Door, dye: number): void {
  const sx = d.oz, sz = -d.ox, w = k.between(1.3, 1.9), y = h.y + Math.min(h.wall - 0.1, 2.75), out = k.between(1.6, 2.3), low = y - k.between(0.35, 0.7), at = (a: number, u: number, b: number): P3 => [d.x + sx * a + d.ox * (b - 1), u, d.z + sz * a + d.oz * (b - 1)];
  cloth(k, at(-w, y, 0), at(w, y, 0), at(w * 1.04, low, out), at(-w * 1.04, low, out), dye, 0.22, [0.02, 0.10], 4, 3); cloth(k, at(-w * 1.04, low, out), at(w * 1.04, low, out), at(w * 1.04, low - 0.28, out + 0.02), at(-w * 1.04, low - 0.28, out + 0.02), dye, 0.02, [0.03, 0.12], 4, 1);
  for (const e of [-1, 1]) { k.use(WOOD, 0); k.pole([at(e * w, h.y - 0.2, out), at(e * w, low + 0.05, out)], 0.045, 3); }
}

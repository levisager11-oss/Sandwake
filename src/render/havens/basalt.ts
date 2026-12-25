// What masons make of basalt: walls as thick as an arm is long, with arches and little windows in them, great walls with
// hearths, houses under vaults, slabs or old iron, chimneys and furnaces with their iron bands. Everything is built facing
// forwards and then put where it belongs.
import type { Arch, Bank, Furnace, House, Stack, Works } from "../../world/forge";
import { parapetsOf } from "../../world/forge-solid";
import { outX, outZ } from "../../world/stilts";
import { BOARD, clamp, DRESSED, FIRE, HOT, IRON, type Kit, LINEN, mix, RUNNING, SHEET, smooth, STEADY, TAU, WASH, WOOD } from "./kit";
import { cell, cloth, lantern, perch, type Look, type Opening, type P3 } from "./pieces";

export interface Lie { x: number; y: number; z: number; turn: number }
/** Builds something in a space of its own, then turns it (as boxes are, see kit.ts) and puts it in its place. `bend`: moves each of its points before that. */
export function within(k: Kit, o: Lie, build: () => void, bend?: (p: Float32Array, i: number) => void): void {
  const n0 = k.points, lists = [k.lamps, k.hearths, k.people, k.beasts, k.perches, k.smokes, k.flames, k.sparks] as readonly { x: number; y: number; z: number }[][], from = lists.map((l) => l.length), c = Math.cos(o.turn), s = Math.sin(o.turn);
  build();
  const P = k.places, F = k.faces;
  for (let n = n0; n < k.points; n++) {
    const i = n * 3, q = n * 4; if (bend) bend(P, i);
    const x = P[i], z = P[i + 2], nx = F[q], nz = F[q + 2]; P[i] = o.x + c * x + s * z; P[i + 1] += o.y; P[i + 2] = o.z - s * x + c * z; F[q] = c * nx + s * nz; F[q + 2] = c * nz - s * nx;
  }
  lists.forEach((l, j) => { for (let i = from[j]; i < l.length; i++) { const p = l[i], x = p.x, z = p.z; p.x = o.x + c * x + s * z; p.y += o.y; p.z = o.z - s * x + c * z; } });
}

// --- Walls ----------------------------------------------------------------------------------------------------------
const flat = (): number => 0;
/** A wall between x0 and x1, y0 and y1 that faces z, with any number of openings: it is cut between them until each has a piece of its own. */
export function wall(k: Kit, x0: number, x1: number, y0: number, y1: number, holes: readonly Opening[], l: Look): void {
  if (x1 - x0 < 0.02 || y1 - y0 < 0.02) return;
  if (!holes.length) { cell(k, flat, x0, x1, y0, y1, null, l); return; }
  const M = 0.22, span = (o: Opening): [number, number] => [o.x - o.w / 2 - M, o.x + o.w / 2 + M], rise = (o: Opening): [number, number] => [o.y - (o.kind === "arch" && o.y < y0 + 0.3 ? 9 : M), o.y + o.h + M];
  /** A place where nothing is cut in two, as near to the middle as can be. */
  const cut = (of: (o: Opening) => [number, number], lo: number, hi: number): number => {
    let best = NaN, least = Infinity; const ends = holes.map(of);
    for (const [a, b] of ends) for (const at of [a, b]) if (at > lo + 0.05 && at < hi - 0.05 && ends.every(([p, q]) => at <= p + 1e-6 || at >= q - 1e-6)) { const left = ends.filter(([, q]) => q <= at + 1e-6).length, off = Math.abs(left - holes.length / 2) + (left === 0 || left === holes.length ? 0.4 : 0); if (off < least) { least = off; best = at; } }
    return best;
  };
  if (holes.length > 1) {
    const u = cut(span, x0, x1); if (u === u && holes.some((o) => o.x < u) && holes.some((o) => o.x > u)) { wall(k, x0, u, y0, y1, holes.filter((o) => o.x < u), l); wall(k, u, x1, y0, y1, holes.filter((o) => o.x > u), l); return; }
    const v = cut(rise, y0, y1); if (v === v && holes.some((o) => o.y < v) && holes.some((o) => o.y > v)) { wall(k, x0, x1, y0, v, holes.filter((o) => o.y < v), l); wall(k, x0, x1, v, y1, holes.filter((o) => o.y > v), l); return; }
    wall(k, x0, x1, y0, y1, [holes[0]], l); return; // (they stand in each other's way)
  }
  const o = holes[0], room = 0.75 + o.w * 0.16, a = Math.max(x0, o.x - o.w / 2 - room), b = Math.min(x1, o.x + o.w / 2 + room), top = Math.min(y1, o.y + o.h + room), low = o.y < y0 + 0.3 ? y0 : Math.max(y0, o.y - room);
  const plain = (p: number, q: number, r: number, s: number): void => { if (q - p > 0.02 && s - r > 0.02) cell(k, flat, p, q, r, s, null, l); };
  // (What is only a hand wide would be a crack: it goes to the piece with the opening.)
  const A = a - x0 < 0.5 ? x0 : a, B = x1 - b < 0.5 ? x1 : b, T = y1 - top < 0.5 ? y1 : top, L = low - y0 < 0.5 ? y0 : low;
  plain(x0, A, y0, y1); plain(B, x1, y0, y1); plain(A, B, T, y1); plain(A, B, y0, L);
  // (A little window needs no more corners than a coarse one.)
  const fine = k.fine; if (o.w < 1.5) k.fine = Math.min(fine, fine > 1 ? 1 : 0); cell(k, flat, A, B, L, T, o, l); k.fine = fine;
}

/** What burns at the back of an arch: `half` its width, `high`, `heat`. Its front lies at z. */
export function embers(k: Kit, u: number, y: number, z: number, half: number, high: number, heat: number): void {
  k.use(HOT, FIRE); const n = 8, first = k.points;
  for (let i = 0; i <= n; i++) { const g = Math.PI * (1 - i / n), x = Math.cos(g) * half, top = high * (0.55 + 0.45 * Math.sin(g)); k.point(u + x, y, z, 0, 0, 1, x, 0, heat, high); k.point(u + x, y + top, z, 0, 0, 1, x, top, heat, high); }
  for (let i = 0; i < n; i++) { const o = first + i * 2; k.quad(o, o + 2, o + 3, o + 1); }
}
/** A narrow strip of light between two places on a wall that faces z: a slit, or a door that stands ajar. */
export function glint(k: Kit, x0: number, x1: number, y0: number, y1: number, z: number, heat: number): void {
  k.use(HOT, STEADY); const o = k.point(x0, y0, z, 0, 0, 1, x0, y0, heat, 1); k.point(x1, y0, z, 0, 0, 1, x1, y0, heat, 1); k.point(x1, y1, z, 0, 0, 1, x1, y1, heat * 0.8, 1); k.point(x0, y1, z, 0, 0, 1, x0, y1, heat * 0.8, 1); k.quad(o, o + 1, o + 2, o + 3);
}
/** A leaf of iron on hinges, `open` (radians) out of the wall that faces z: before a window or a door. */
export function leaf(k: Kit, x: number, e: number, y0: number, y1: number, wide: number, open: number): void {
  const c = -Math.cos(open) * e, s = Math.sin(open), cx = x + c * wide / 2, cz = 0.05 + s * wide / 2; k.use(IRON, 0);
  k.box(cx, (y0 + y1) / 2, cz, wide / 2, (y1 - y0) / 2, 0.03, Math.atan2(-s, c), 0, 0, true);
  const tiny = k.tiny; k.tiny = true; for (const t of [0.2, 0.8]) { k.use(IRON, 0); k.box(cx, mix(y0, y1, t), cz, wide / 2 + 0.03, 0.05, 0.055, Math.atan2(-s, c)); } k.tiny = tiny;
}

// --- Great walls ----------------------------------------------------------------------------------------------------
export interface BankLook { shut: boolean; dead: boolean }
export function* bank(k: Kit, b: Bank, w: Works, o: BankLook): Generator<void> {
  const tall = b.top - b.foot, soot = o.dead ? 0.25 : 0.12;
  if (tall < 6 && !b.arches.length) { floor(k, b); return; }
  k.use(DRESSED, 0, 0.35 + 0.3 * k.shake()); const dice = k.dice;
  for (let n = 0; n < 4; n++) {
    const front = n === 0, half = n % 2 ? b.hz : b.hx, deep = n % 2 ? b.hx : b.hz, a = n * Math.PI / 2, holes: Opening[] = [];
    if (front) for (const q of b.arches) holes.push({ x: q.u, y: q.y - b.top, w: q.w, h: q.h, kind: q.kind === "slit" ? "square" : "arch", deep: q.deep, lit: o.shut && q.kind === "room" ? 0.05 : q.heat, empty: q.kind !== "room", high: q.kind === "room" ? q.h + 0.8 : undefined, soot: q.kind === "hearth" ? 0.85 : undefined });
    const at: Lie = { x: outX(b, Math.sin(a) * deep, Math.cos(a) * deep), y: b.top, z: outZ(b, Math.sin(a) * deep, Math.cos(a) * deep), turn: b.turn + a }, look: Look = { floor: front ? -tall + 1.2 : -tall, paint: 0.3, soot, sky: 0.95 };
    const lean = (P: Float32Array, i: number): void => { const down = -P[i + 1]; P[i] *= 1 + b.lean * down / half; P[i + 2] += b.lean * down; };
    // (A front with many holes in it takes a while: it is built in upright strips.)
    const cuts = [-half]; if (holes.length > 6) for (let u = -half + 7; u < half - 4; u += 0.5) if (u - cuts[cuts.length - 1] > 7 && holes.every((q) => Math.abs(q.x - u) > q.w / 2 + 0.3)) cuts.push(u); cuts.push(half);
    for (let i = 1; i < cuts.length; i++) { const u0 = cuts[i - 1], u1 = cuts[i]; within(k, at, () => { k.use(DRESSED, 0, dice); wall(k, u0, u1, -tall, 0, holes.filter((q) => q.x > u0 && q.x < u1), look); }, lean); if (cuts.length > 2) yield; }
    if (front) within(k, at, () => {
      buttresses(k, b, half, tall, dice);
      for (const q of b.arches) { if (q.kind === "hearth") hearth(k, q, q.y - b.top, o); else if (q.kind === "slit") { k.use(DRESSED, 0, dice); const y = q.y - b.top; k.box(q.u, y + q.h / 2, -q.deep - 0.1, q.w / 2 + 0.1, q.h / 2 + 0.2, 0.1); } else if (o.shut) for (const e of [-1, 1]) leaf(k, q.u + e * q.w / 2, e, q.y - b.top, q.y - b.top + q.h * 0.96, q.w / 2, 0.06); }
    }, lean);
    yield;
  }
  // Its top: flags, a string course under the edge, and a rail.
  within(k, { x: b.x, y: b.top, z: b.z, turn: b.turn }, () => {
    k.use(DRESSED, 0, dice); k.sheet(Math.max(2, Math.round(b.hx / 2)), Math.max(1, Math.round(b.hz / 2)), (u, v, p) => { p.x = (u - 0.5) * 2 * b.hx; p.z = (0.5 - v) * 2 * b.hz; p.y = 0; p.a = 9; p.b = 1.4; p.open = 1; });
    if (tall > 6) for (const [x, z, hx, hz] of [[0, b.hz + 0.12, b.hx + 0.3, 0.2], [b.hx + 0.12, 0, 0.2, b.hz + 0.3], [-b.hx - 0.12, 0, 0.2, b.hz + 0.3]]) { k.use(DRESSED, 0, dice); k.box(x, -0.22, z, hx, 0.2, hz, 0, 0, 0, true); }
  });
  for (const [p, q] of parapetsOf(b, w)) rail(k, p, q);
}
/** Two bars of iron on posts, to hold on to at an edge. */
function rail(k: Kit, p: P3, q: P3): void {
  const long = Math.hypot(q[0] - p[0], q[2] - p[2]), n = Math.max(1, Math.round(long / 2.4)), at = (t: number, u: number): P3 => [mix(p[0], q[0], t), p[1] + u, mix(p[2], q[2], t)];
  for (const [u, r] of [[1.08, 0.042], [0.56, 0.026]] as const) { k.use(IRON, 0); k.pole([at(0, u), at(1, u)], r, 4); }
  for (let i = 0; i <= n; i++) { k.use(IRON, 0); k.pole([at(i / n, -0.1), at(i / n, 1.1)], 0.045, 3); }
}
/** Between the great hearths the wall is propped up, and iron ties that go right through it end in plates. */
function buttresses(k: Kit, b: Bank, half: number, tall: number, dice: number): void {
  const big = b.arches.filter((a) => a.kind === "hearth").sort((p, q) => p.u - q.u), at = [-half + 0.7, ...big.slice(1).flatMap((a, i) => { const p = big[i], gap = a.u - a.w / 2 - p.u - p.w / 2; return gap > 9 ? [p.u + p.w / 2 + 1.3, a.u - a.w / 2 - 1.3] : gap > 2.2 ? [(p.u + p.w / 2 + a.u - a.w / 2) / 2] : []; }), half - 0.7];
  for (const u of at) {
    if (b.arches.some((a) => Math.abs(a.u - u) < a.w / 2 + 0.75)) continue;
    const up = tall * (Math.abs(u) > half - 1 ? 0.86 : 0.62); k.use(DRESSED, 0, dice); k.sheet(1, 5, (s, v, p) => { p.x = u + (s - 0.5) * 1.3; p.y = -tall + v * up; p.z = 0.95 - 0.35 * v; p.a = 9; p.b = p.y + tall; p.open = 0.9; });
    for (const e of [-1, 1]) { k.use(DRESSED, 0, dice); k.sheet(1, 5, (s, v, p) => { p.x = u + e * 0.65; p.y = -tall + v * up; p.z = (e > 0 ? 1 - s : s) * (0.95 - 0.35 * v); p.a = 9; p.b = p.y + tall; p.open = 0.7; }); }
    k.use(DRESSED, 0, dice); k.box(u, -tall + up - 0.05, 0.3, 0.78, 0.13, 0.42, 0, 0.35);
  }
  for (const a of big) for (const e of [-1, 1]) { const u = a.u + e * (a.w / 2 + 0.5), y = a.y - b.top + a.h * 1.02 + 0.9; if (Math.abs(u) > half - 0.6 || y > -1.2) continue; k.use(IRON, 0, 0.7); k.box(u, y, 0.05, 0.42, 0.07, 0.05, 0, 0, 0.78, true); k.use(IRON, 0, 0.7); k.box(u, y, 0.06, 0.42, 0.07, 0.05, 0, 0, -0.78, true); }
}
/** A paved floor on the lava. */
function floor(k: Kit, b: Bank): void {
  const nx = Math.round(b.hx / 1.6), nz = Math.round(b.hz / 1.6);
  k.use(DRESSED, 0, 0.5); k.sheet(nx, nz, (u, v, p) => { p.x = outX(b, (u - 0.5) * 2 * b.hx, (0.5 - v) * 2 * b.hz); p.z = outZ(b, (u - 0.5) * 2 * b.hx, (0.5 - v) * 2 * b.hz); p.y = b.top; p.a = 9; p.b = 1.2 + k.uneven(p.x, p.z, 7); p.c = 0.18 + 0.3 * Math.max(0, k.uneven(p.x, p.z, 9, 3)); p.open = 0.95; });
  for (let n = 0; n < 4; n++) { const half = n % 2 ? b.hz : b.hx, deep = n % 2 ? b.hx : b.hz, a = n * Math.PI / 2; within(k, { x: outX(b, Math.sin(a) * deep, Math.cos(a) * deep), y: b.top, z: outZ(b, Math.sin(a) * deep, Math.cos(a) * deep), turn: b.turn + a }, () => { k.use(DRESSED, 0, 0.5); k.sheet(Math.round(half / 3), 1, (u, v, p) => { p.x = (u - 0.5) * 2 * half; p.y = (v - 1) * (b.top - b.foot); p.z = 0; p.a = 9; p.b = 1; p.open = 0.5 + 0.4 * v; }); }); }
}

/** The hearth in an arch: far back a wall with the mouth in which it burns; from the great ones iron runs out over the floor. (y: its sill, in the space of the wall.) */
function hearth(k: Kit, a: Arch, y: number, o: BankLook): void {
  const back = -a.deep - 0.05, half = a.w / 2, big = a.w > 4.8, mouth = big ? half * 0.56 : half * 0.66, high = a.h * (big ? 0.40 : 0.5), look: Look = { floor: y, paint: 0.2, soot: 0.72, sky: 0.45 };
  k.use(DRESSED, 0, 0.3); cell(k, () => back, a.u - half * 0.985, a.u + half * 0.985, y, y + a.h + 0.1, { x: a.u, y, w: mouth * 2, h: high, kind: "arch", deep: 0.8, lit: 0, empty: true }, look);
  // The floor in it, black from years of fire.
  k.use(DRESSED, 0, 0.2); { const f = k.points; for (const [u, z] of [[-1, 0.2], [1, 0.2], [1, 1], [-1, 1]]) k.point(a.u + u * half, y + 0.02, back * z, 0, 1, 0, 9, 1, 0.6, 0, 0.5 - 0.3 * z); k.quad(f, f + 1, f + 2, f + 3); }
  if (a.heat <= 0) { k.use(DRESSED, 0, 0.1); embersOut(k, a.u, y, back - 0.75, mouth, high); return; }
  embers(k, a.u, y, back - 0.55, mouth, high, 0.62 + 0.5 * a.heat);
  if (o.shut) k.hearths.push({ x: a.u, y: y + high * 0.6, z: back + 1.4, power: 4 });
  else { k.lamp(a.u, y + high * 0.6, back + 1.5, 2.6 * a.heat * (big ? 1.5 : 1), big ? 9 : 6.5, big ? 2.0 : 1.2); k.lamp(a.u, y + a.h * 0.34, 1.4, 1.7 * a.heat * (big ? 1.7 : 1), big ? 13 : 8, 0); }
  if (!o.shut || big) k.sparks.push({ x: a.u, y: y + high * 0.5, z: back + 0.8, far: big ? 2.6 : 1.7, many: big ? 12 : 7 });
  // An iron lintel over the mouth, and pipes that bring the wind.
  k.use(IRON, 0); k.box(a.u, y + high + 0.22, back + 0.12, mouth + 0.35, 0.16, 0.14, 0, 0, 0, true);
  if (big) for (const e of [-1, 1]) { k.use(IRON, 0); k.pole([[a.u + e * half * 0.93, y + a.h * 0.62, back + 0.3], [a.u + e * half * 0.86, y + high * 0.9, back + 0.45], [a.u + e * mouth * 0.98, y + high * 0.35, back + 0.1]], 0.17, 6); }
}
/** Where a fire has gone out: a dark hole with cinders in it. */
function embersOut(k: Kit, u: number, y: number, z: number, half: number, high: number): void { const first = k.points; for (const [x, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) k.point(u + x * half, y + v * high, z, 0, 0, 1, 9, 1, 1, 0, 0.12); k.quad(first, first + 1, first + 2, first + 3); }

/** Iron that has just been let out: a channel over the floor from the hearth, and on both sides the short beds in which it turns to bars. z: from the foot of the wall forwards. */
export function casting(k: Kit, x: number, y: number, z: number, long: number, side: number, heat: number): void {
  const strip = (x0: number, z0: number, x1: number, z1: number, wide: number, h0: number, h1: number): void => {
    const dx = x1 - x0, dz = z1 - z0, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l, n = Math.max(1, Math.round(l / 1.6));
    k.use(HOT, RUNNING); const first = k.points;
    for (let i = 0; i <= n; i++) { const t = i / n; for (const e of [-1, 1]) k.point(x0 + dx * t - uz * e * wide, y + 0.05, z0 + dz * t + ux * e * wide, 0, 1, 0, e * wide, l * t, mix(h0, h1, t), 1); if (i) { const o = first + i * 2; k.quad(o - 2, o, o + 1, o - 1); } }
    // Its banks of sand and cinder.
    for (const e of [-1, 1]) { k.use(DRESSED, 0, 0.1); k.box((x0 + x1) / 2 - uz * e * (wide + 0.11), y + 0.05, (z0 + z1) / 2 + ux * e * (wide + 0.11), 0.10, 0.09, l / 2, Math.atan2(dx, dz)); }
  };
  strip(x, z, x, z + long, 0.20, heat, heat * 0.85);
  const n = Math.floor((long - 2.4) / 0.95);
  for (let i = 0; i < n; i++) for (const e of [-1, 1]) { if (e !== side && side !== 0) continue; const at = z + 2.6 + i * 0.95, cool = heat * (0.75 - 0.42 * k.shake()) * (i < 2 ? 0.55 : 1); strip(x + e * 0.35, at, x + e * 2.9, at, 0.17, cool, cool * 0.8); }
  if (!k.hearths.length) k.lamp(x, y + 0.9, z + long * 0.5, 1.5 * heat, 6.5, 0);
}

// --- Houses ---------------------------------------------------------------------------------------------------------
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

// --- Chimneys and furnaces -------------------------------------------------------------------------------------------
/** A round wall of blocks: its radius at some heights. The courses run round it. */
export function round(k: Kit, x: number, y: number, z: number, rings: readonly (readonly [number, number, number?])[], sides: number, soot: (h: number) => number, ragged = 0): void {
  const n = rings.length - 1, mean = rings.reduce((s, r) => s + r[0], 0) / rings.length;
  k.sheet(sides, n, (u, v, p) => {
    const j = Math.round(v * n), [r, h, light] = rings[j], a = -u * TAU - Math.PI / 2, rough = ragged && h > ragged ? 2.6 * k.uneven(Math.cos(a) * 0.7 + x, Math.sin(a) * 0.7 + z, 1, 65) - 0.8 + 0.5 * k.uneven(Math.cos(a) * 3 + x, Math.sin(a) * 3 + z, 1, 66) : 0;
    p.x = x + Math.cos(a) * r; p.z = z + Math.sin(a) * r; p.y = y + h + rough; p.a = 100 + u * Math.round(TAU * mean / 1.02) * 1.02; p.b = 2; p.c = soot(h); p.open = light ?? 0.95;
  }, true);
}
/** A band of iron round something. */
export function hoop(k: Kit, x: number, y: number, z: number, r: number, sides: number, half = 0.11): void { k.use(IRON, 0); k.turned(x, y - half, z, [[r, 0], [r + 0.07, 0.01], [r + 0.07, half * 2 - 0.01], [r, half * 2]], sides); }

export function* chimney(k: Kit, s: Stack): Generator<void> {
  const tall = s.top - s.y, R = (h: number): number => mix(s.r0, s.r1, clamp(h / tall, 0, 1)), soot = (h: number): number => 0.75 * smooth(tall * 0.62, tall, h) + 0.08;
  if (s.square) {
    // A little one: four sides, a slab on stones over its mouth or a pot of clay.
    k.use(DRESSED, 0, 0.4); const n = Math.max(2, Math.round(tall / 2.4));
    for (let q = 0; q < 4; q++) within(k, { x: s.x, y: s.y, z: s.z, turn: q * Math.PI / 2 }, () => { k.sheet(1, n, (u, v, p) => { const r = R(v * tall); p.x = (u - 0.5) * 2 * r; p.y = v * tall; p.z = r; p.a = 9; p.b = 2; p.c = soot(v * tall); p.open = 0.95; }); });
    k.use(DRESSED, 0, 0.3); if (!s.broken) k.box(s.x, s.top - 0.05, s.z, s.r1 + 0.14, 0.13, s.r1 + 0.14, 0, 0, 0, true);
    k.use(DRESSED, 0, 0.1); { const f = k.points; for (const [a, b] of [[-1, 1], [1, 1], [1, -1], [-1, -1]]) k.point(s.x + a * s.r1 * 0.72, s.top + (s.broken ? 0 : 0.09), s.z + b * s.r1 * 0.72, 0, 1, 0, 9, 2, 1, 0, 0.1); k.quad(f, f + 1, f + 2, f + 3); }
    if (s.smoke > 0) k.smokes.push({ x: s.x, y: s.top + 0.1, z: s.z, strong: s.smoke, great: s.r1 * 0.75 }); else if (!s.broken) perch(k, s.x, s.top + 0.1, s.z);
    return;
  }
  const sides = s.r0 > 3 ? 18 : 14, rows = Math.max(3, Math.round(tall / 3.4)), body: [number, number, number?][] = [];
  // A square foot first, then the round shaft.
  const foot = Math.min(5.2, tall * 0.13); within(k, { x: s.x, y: s.y, z: s.z, turn: 0 }, () => { for (let q = 0; q < 4; q++) within(k, { x: 0, y: 0, z: 0, turn: q * Math.PI / 2 }, () => { const r = s.r0 + 0.55; k.use(DRESSED, 0, 0.45); k.sheet(3, 2, (u, v, p) => { p.x = (u - 0.5) * 2 * r; p.y = -1 + v * (foot + 1); p.z = r; p.a = 9; p.b = p.y; p.open = 0.9; }); k.use(DRESSED, 0, 0.45); k.box(0, foot + 0.12, r - 0.15, r + 0.12, 0.2, 0.32, 0, 0, 0, true); }); k.use(DRESSED, 0, 0.45); k.sheet(1, 1, (u, v, p) => { const r = s.r0 + 0.5; p.x = (u - 0.5) * 2 * r; p.z = (0.5 - v) * 2 * r; p.y = foot + 0.3; p.a = 9; p.b = 2; }); });
  yield;
  for (let i = 0; i <= rows; i++) { const h = mix(foot * 0.8, s.broken ? tall : tall - 2.6, i / rows); body.push([R(h), h]); }
  if (!s.broken) { const r = s.r1; body.push([r + 0.12, tall - 2.4], [r + 0.42, tall - 1.7], [r + 0.46, tall - 0.75], [r + 0.2, tall - 0.62], [r + 0.2, tall - 0.02], [r + 0.1, tall], [r - 0.3, tall, 0.5], [r - 0.38, tall - 1.6, 0.06]); }
  else body.push([s.r1 - 0.45, tall, 0.8], [s.r1 - 0.5, tall - 3.5, 0.1]);
  k.use(DRESSED, 0, 0.35 + 0.3 * k.shake()); round(k, s.x, s.y, s.z, body, sides, soot, s.broken ? tall - 1 : 0);
  yield;
  const bands = Math.max(2, Math.round(tall / 5.2)); for (let i = 1; i < bands; i++) { const h = foot + (tall - foot - 3) * i / bands; hoop(k, s.x, s.y + h, s.z, R(h) + 0.02, sides); if (i % 4 === 3) yield; }
  // Iron rungs up one side, for whoever has to sweep it.
  const tiny = k.tiny; k.tiny = !s.great; for (const e of [-0.22, 0.22]) { k.use(IRON, 0); k.pole([0.02, 0.33, 0.66, 0.97].map((t): P3 => [s.x + e, s.y + foot + (tall - foot) * t, s.z + R(foot + (tall - foot) * t) + 0.22]), 0.035, 3); } k.tiny = tiny;
  if (s.smoke > 0) { k.smokes.push({ x: s.x, y: s.top - 0.2, z: s.z, strong: s.smoke, great: s.r1 }); if (s.great) k.lamps.push({ x: s.x, y: s.top + 0.6, z: s.z, power: 0, reach: 1, star: 2.4 * s.smoke, dice: k.shake() }); }
  else for (let i = 0; i < 2; i++) perch(k, s.x + (i - 0.5) * s.r1, s.top + 0.05, s.z + s.r1 * 0.8);
}

/** The upper part of a furnace: iron bands on a round wall, a gallery from which it is fed, and the fire in its mouth. */
export function* furnace(k: Kit, f: Furnace, dead: boolean): Generator<void> {
  const tall = f.top - f.y, R = (h: number): number => mix(f.r0, f.r1, smooth(0, 1, h / tall) * 0.5 + h / tall * 0.5), sides = 18, gallery = tall - 2.3, rows = 5, body: [number, number, number?][] = [];
  for (let i = 0; i <= rows; i++) { const h = mix(-0.6, tall - 0.5, i / rows); body.push([R(Math.max(0, h)), h]); }
  body.push([f.r1 + 0.28, tall - 0.42], [f.r1 + 0.28, tall], [f.r1 - 0.55, tall, 0.6], [f.r1 - 0.75, tall - 1.7, 0.15]);
  k.use(DRESSED, 0, 0.3 + 0.3 * k.shake()); round(k, f.x, f.y, f.z, body, sides, (h) => 0.2 + 0.6 * smooth(tall * 0.55, tall, h), dead ? tall - 0.6 : 0);
  yield;
  for (let h = 0.7; h < tall - 0.5; h += 1.25) if (Math.abs(h - gallery) > 0.5) hoop(k, f.x, f.y + h, f.z, R(h) + 0.02, sides, 0.13);
  for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU, at = (h: number, o: number): P3 => [f.x + Math.cos(a) * (R(h) + o), f.y + h, f.z + Math.sin(a) * (R(h) + o)]; k.use(IRON, 0); k.pole([at(0, 0.12), at(tall * 0.5, 0.12), at(tall - 0.6, 0.12)], 0.085, 4); }
  yield;
  // The gallery.
  const g = f.y + gallery, r0 = R(gallery) - 0.1, r1 = R(gallery) + 1.35;
  k.use(IRON, 0); k.sheet(sides, 1, (u, v, p) => { const a = -u * TAU, r = mix(r1, r0, v); p.x = f.x + Math.cos(a) * r; p.z = f.z + Math.sin(a) * r; p.y = g; p.open = 0.95; }, true); k.use(IRON, 0); k.sheet(sides, 2, (u, v, p) => { const a = -u * TAU, i = Math.round(v * 2), r = [r0, r1, r1][i]; p.x = f.x + Math.cos(a) * r; p.z = f.z + Math.sin(a) * r; p.y = g - [0.75, 0.16, 0][i]; p.open = 0.5; }, true);
  const ring = (u: number, i: number): P3 => { const a = i / sides * TAU; return [f.x + Math.cos(a) * (r1 - 0.08), g + u, f.z + Math.sin(a) * (r1 - 0.08)]; }; for (const u of [1.05, 0.55]) { k.use(IRON, 0); k.pole(Array.from({ length: sides + 1 }, (_, i) => ring(u, i)), u > 1 ? 0.045 : 0.025, 3); } for (let i = 0; i < sides; i += 2) { k.use(IRON, 0); k.pole([ring(-0.1, i), ring(1.05, i)], 0.035, 3); }
  // Its mouth.
  k.use(f.fire > 0 ? HOT : DRESSED, f.fire > 0 ? RUNNING : 0, 0.4); { const c = k.point(f.x, f.y + tall - 1.0, f.z, 0, 1, 0, 0, 0, f.fire > 0 ? 0.95 * f.fire : 0.9, 1, 0.2), n = 12, r = f.r1 - 0.6; for (let i = 0; i <= n; i++) { const a = -i / n * TAU, x = Math.cos(a) * r, z = Math.sin(a) * r; k.point(f.x + x, f.y + tall - 1.25, f.z + z, 0, 1, 0, x, z, f.fire > 0 ? 0.55 * f.fire : 0.9, 1, 0.15); if (i) k.corner(c, c + i, c + i + 1); } }
  if (f.fire > 0) { const y = f.top; k.lamp(f.x, y + 1.4, f.z, 3.4 * f.fire, 11, 2.6); k.flames.push({ x: f.x, y: y - 0.9, z: f.z, high: 5.2 * f.fire }, { x: f.x + 0.5, y: y - 0.9, z: f.z - 0.4, high: 3.6 * f.fire }); k.sparks.push({ x: f.x, y, z: f.z, far: 5.5, many: 14 }); k.smokes.push({ x: f.x, y: y + 1.2, z: f.z, strong: 0.55 * f.fire, great: f.r1 * 0.45 }); }
  else perch(k, f.x + f.r1, f.top + 0.05, f.z);
}

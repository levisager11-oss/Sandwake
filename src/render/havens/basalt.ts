// What masons make of basalt: walls as thick as an arm is long, with arches and little windows in them, and great walls with
// hearths in which it burns. Everything is built facing forwards and then put where it belongs.
import type { Arch, Bank, Works } from "../../world/forge";
import { parapetsOf } from "../../world/forge-solid";
import { outX, outZ } from "../../world/stilts";
import { DRESSED, FIRE, HOT, IRON, type Kit, mix, RUNNING, STEADY } from "./kit";
import { cell, type Look, type Opening, type P3 } from "./pieces";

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

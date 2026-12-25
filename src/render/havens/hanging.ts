// A haven of the canyon: a village that hangs on the walls of a gorge. Where everything hangs is worked out in
// src/world/hanging-plans.ts, because it also stops aircraft; here it is built, and people move in. What does not stand in
// anybody's way (cloth, lines with flags, nets, lamps, whatever grows) is thought up here.
import { archAt, spanAt, WIDE, wallOf, type Deck, type Hanging } from "../../world/hanging";
import { floorAt, inX, inZ, outX, outZ } from "../../world/stilts";
import { CLIFF_DYES, cliffhouse, type Door } from "./cliffhouse";
import { bed, BLOOM, bush, DRY, GREEN, GREY, hang, tree } from "./greens";
import { hollow, keep, pit } from "./hollow";
import { BEARS_BUNDLE, BEARS_LAMP, BEARS_LANCE, BEARS_WATER, clamp, CLOTH, IRON, KEEPS, type Kit, LINEN, mix, type Person, SITS, STANDS, STARES, WALKS, WAVES, WOOD } from "./kit";
import { deck } from "./landing";
import { boulder, channel, climbing, drop, gangboard, ledge, lift, longBridge, pier, strut, terrace, ties } from "./ledges";
import { beast, crossers, person, washing, welcome } from "./life";
import { barrel, bundle } from "./pans";
import { flags, heap, jar, lantern, mast, perch, settle, type P3 } from "./pieces";
import type { Site } from "./site";
import { fallen, gangway, steps } from "./timber";
import { mastTops, onFire } from "./warm";
import { bridge, pennon } from "./works";

const TAU = Math.PI * 2;
/** So many houses are built in every detail, the nearest to the table first: as many as there is room for in the kit (`POINTS`). What the rest of a village
 * takes is reckoned from what there is of it; the numbers have been measured on all of them (tests/hanging.test.ts watches over that). */
const fine = (v: Hanging): number => clamp(Math.floor((56500 - (v.hollow ? 12000 : 11200) - 325 * v.decks.length - 94 * v.homes.reduce((n, h) => n + h.floors, 0) - 64 * v.struts.length - 700 * Math.max(0, v.towers.length - 2)) / 365), 0, 44);
export function* hanging(k: Kit, s: Site, v: Hanging): Generator<void> {
  const warm = !v.strict && !v.left, dyes = v.strict ? [LINEN] : [...k.pick(v.left ? CLIFF_DYES.left : CLIFF_DYES.warm)], lit = v.strict ? 1 : warm ? k.between(0.62, 0.8) : 0;
  yield* deck(k, v.far);
  for (const [n, q] of v.struts.entries()) { strut(k, q, v.strict); if (n % 24 === 23) yield; }
  yield* ties(k, v);
  if (v.hollow) yield* hollow(k, v, v.left ? 0.35 : 0.6);
  for (const [n, p] of v.decks.entries()) { if (p.kind === "beams") ledge(k, v, p, n, warm && k.shake() < 0.4); else terrace(k, v, p); yield; }
  for (const w of v.ways) {
    if (w.lost) fallen(k, w.a, w.b, w.wide);
    else if (w.kind === "hung") bridge(k, w.a, w.b, [], () => -99, { lamps: warm && k.chance(0.6), dyes, posts: true });
    else if (w.kind === "walk") gangway(k, w.a, w.b, w.wide, v.left ? 0.25 : 0);
    else if (w.kind === "steps") steps(k, w.a, w.b, w.wide, v.left ? 0.2 : 0);
    else climbing(k, w.a, w.b, w.wide, v.left ? 0.3 : 0);
    yield;
  }
  gangboard(k, v.gangway.a, v.gangway.b, 3, v.strict); yield;
  yield* longBridge(k, v, dyes);
  // --- Houses.
  const doors: Door[] = [];
  // (The nearest to the table are built with everything that belongs to a house.)
  const near = new Set([...v.homes].filter((h) => h.side > 0).sort((p, q) => Math.hypot(p.x, p.z - v.far, p.y * 0.6) - Math.hypot(q.x, q.z - v.far, q.y * 0.6)).slice(0, fine(v)));
  for (const h of v.homes) doors.push(yield* cliffhouse(k, h, { lit, dyes, left: v.left, lie: v.lie, far: v.far, lived: warm, smoke: warm, plain: !near.has(h) }));
  for (const t of v.towers) { keep(k, t, lit); yield; }
  for (const p of v.piers) pier(k, p); for (const r of v.boulders) boulder(k, r); yield;
  for (const l of v.lifts) { lift(k, l, (y) => v.lie.face(1, l.x, y), v.left); yield; }
  for (const c of v.channels) channel(k, c, v.left); for (const [n, d] of v.drops.entries()) if (!v.left) drop(k, d, n < v.drops.length - 1 || d.deep < 40);
  yield;
  if (v.strict) ranks(k, s, v); else yield* grown(k, v);
  if (warm) yield* lived(k, s, v, dyes, doors); else if (v.left) lonely(k, s, v, doors);
  yield* shade(k, v);
}

/** Whether one can stand at a place of a deck. */
function open(v: Hanging, n: number, x: number, z: number, room: number): boolean {
  const p = v.decks[n]; if (Math.abs(inX(p, x, z)) > p.hx - 0.35 || Math.abs(inZ(p, x, z)) > p.hz - 0.35) return false; const y = floorAt(p, x, z);
  return v.homes.every((h) => y < h.y - 2.2 || y > h.y + wallOf(h) || Math.abs(inX(h, x, z)) > h.hx + room || Math.abs(inZ(h, x, z)) > h.hz + room) && v.ways.every((w) => Math.min(w.a[1], w.b[1]) > y + 1 || Math.max(w.a[1], w.b[1]) < y - 1 || [0, 0.25, 0.5, 0.75, 1].every((t) => Math.hypot(mix(w.a[0], w.b[0], t) - x, mix(w.a[2], w.b[2], t) - z) > room + w.wide * 0.4))
    && (p.kind !== "beams" || inZ(p, x, z) > p.hz - 1.6 || !v.homes.some((h) => h.deck === n));
}
/** Some free place on a deck, or none. */
function spot(k: Kit, v: Hanging, n: number, room: number): P3 | null { const p = v.decks[n]; for (let t = 0; t < 14; t++) { const a = k.between(-1, 1) * p.hx, b = p.kind === "beams" ? p.hz - k.between(0.5, 1.4) : k.between(-1, 1) * p.hz, x = outX(p, a, b), z = outZ(p, a, b); if (open(v, n, x, z, room)) return [x, floorAt(p, x, z) + 0.02, z]; } return null; }

/** Gardens on the terraces, vines over the edges, bushes where the water drips. */
function* grown(k: Kit, v: Hanging): Generator<void> {
  for (const [n, p] of v.decks.entries()) {
    if (p.kind === "beams") continue; const at = (a: number, b: number): P3 => [outX(p, a, b), p.y + 0.12, outZ(p, a, b)];
    if (p.kind === "soil") {
      // Beds, a tree or two, and something that has climbed over the wall.
      const beds = Math.max(1, Math.round(p.hx / 3.4)); for (let i = 0; i < beds; i++) { if (v.left && k.chance(0.45)) continue; const c = ((i + 0.5) / beds - 0.5) * 2 * (p.hx - 0.4), w = (p.hx - 0.4) / beds - 0.45, what = Math.floor(k.roll() * 3); if (k.chance(0.24)) { tree(k, ...at(c, k.between(-0.3, 0.3) * p.hz), k.between(3.2, 4.8), k.pick([GREY, GREEN, GREY])); continue; } bed(k, (a, b) => at(c + a, b), w, p.hz - 0.75, what); }
    } else if (k.chance(0.45) && !v.homes.some((h) => h.deck === n)) { const [x, y, z] = at(k.between(-0.7, 0.7) * p.hx, -p.hz * 0.4); if (open(v, n, x, z, 1.2)) tree(k, x, y - 0.1, z, k.between(3.6, 5), GREY); }
    for (let a = -p.hx; a < p.hx - 1.5;) { const w = k.between(1.4, 3.4); if (k.chance(v.left ? 0.3 : p.kind === "soil" ? 0.6 : 0.25)) hang(k, [outX(p, a, p.hz), p.y + 0.12, outZ(p, a, p.hz)], [outX(p, Math.min(a + w, p.hx), p.hz), p.y + 0.12, outZ(p, Math.min(a + w, p.hx), p.hz)], [Math.sin(p.turn), 0, Math.cos(p.turn)], Math.min(p.y - p.low, k.between(0.8, 2.6)), v.left ? DRY : k.pick([GREEN, GREEN, GREY, BLOOM])); a += w; }
    yield;
  }
  // Where water runs and drips the rock is green.
  for (const c of v.channels) for (const [x, y, z] of c.path) if (k.chance(0.4)) hang(k, [x - 0.9, y - 0.2, z - 0.3], [x + 0.9, y - 0.25, z - 0.3], [0, 0, 1], k.between(1, 3.4), k.pick([GREEN, GREEN, GREY]));
  for (const d of v.drops) { if (d.deep > 40) continue; const y = d.y - d.deep; for (let i = 0; i < 3; i++) { const x = d.x + k.between(-1.8, 1.8), z = v.lie.face(1, x, y) + 0.5; bush(k, x, y - 0.5, z, k.between(0.6, 1.1), k.between(0.8, 1.6), GREEN); } }
}

/** Everything that makes one of them lived in. */
function* lived(k: Kit, s: Site, v: Hanging, dyes: readonly number[], doors: readonly Door[]): Generator<void> {
  const near = onFire(s), { lie } = v, tx = v.gangway.b[0], decks = v.decks.map((_, n) => n), stone = decks.filter((n) => v.decks[n].kind === "stone"), wood = decks.filter((n) => v.decks[n].kind === "beams" && v.decks[n].side > 0), o = v.hollow;
  // At the doors: jars, baskets, whatever has just been put down.
  for (const [n, d] of doors.entries()) { const h = v.homes[n]; if (h.side < 0 || !k.chance(0.25)) continue; const e = k.chance(0.5) ? 1 : -1; heap(k, d.x + d.oz * e * 1.1 - d.ox * 0.25, d.y + 0.03, d.z - d.ox * e * 1.1 - d.oz * 0.25, 2, 0.35); if (n % 8 === 7) yield; }
  for (const n of stone) for (let i = 0; i < 2; i++) { const q = spot(k, v, n, 0.6); if (!q || !k.chance(0.6)) continue; if (k.chance(0.4)) barrel(k, ...q); else heap(k, ...q, 3, 0.7); }
  yield;
  // Under the decks: bundles on ropes, with what has to stay cool.
  for (const n of wood) { const p = v.decks[n]; if (k.chance(0.5)) bundle(k, outX(p, k.between(-0.8, 0.8) * p.hx, p.hz - 0.4), p.y - 0.5, outZ(p, 0, p.hz - 0.4), k.between(1.4, 4.5), k.pick(dyes)); }
  yield;
  // Washing: before the houses, and over the lanes.
  let lines = 0; for (const n of [...stone, ...wood]) { if (lines > 7 || !k.chance(0.55)) continue; const p = v.decks[n], a = spot(k, v, n, 0.25); if (!a) continue; const l = k.between(3, 5.5), b: P3 = [a[0] + Math.cos(p.turn) * l, a[1], a[2] - Math.sin(p.turn) * l]; if (!open(v, n, b[0], b[2], 0.2) || !open(v, n, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, 0.2)) continue; for (const q of [a, b]) { k.use(WOOD, 0); k.pole([[q[0], q[1] - 0.2, q[2]], [q[0], q[1] + 2.5, q[2]]], 0.045, 4); } washing(k, [a[0], a[1] + 2.4, a[2]], [b[0], b[1] + 2.4, b[2]], [LINEN, LINEN, ...dyes]); lines++; }
  yield;
  for (const [i, h] of v.homes.entries()) { if (lines > 13 || h.side < 0) continue; const g = v.homes.find((q, j) => j > i && q.side > 0 && Math.abs(q.y - h.y) < 4 && q.x - q.hx - h.x - h.hx > 2.2 && q.x - q.hx - h.x - h.hx < 9 && Math.abs(q.z - h.z) < 4); if (!g || !k.chance(0.7)) continue; const y = Math.max(h.y, g.y) + 2.2, a: P3 = [h.x + h.hx, y, h.z + h.hz * 0.7], b: P3 = [g.x - g.hx, y + 0.1, g.z + g.hz * 0.7]; washing(k, a, b, [LINEN, LINEN, ...dyes]); lines++; }
  yield;
  // Long cloths that hang down the bare rock from beams: they are what one sees of it from down the gorge.
  /** Whether something of the village is there on the wall: from x0 to x1, y0 to y1. */
  const taken = (x0: number, x1: number, y0: number, y1: number): boolean => { const over = (a: number, b: number, c: number, d: number): boolean => a < x1 && b > x0 && c < y1 && d > y0;
    return v.homes.some((h) => h.side > 0 && over(h.x - h.hx - 1, h.x + h.hx + 1, h.y - 2, h.y + wallOf(h) + 3)) || v.decks.some((p) => p.side > 0 && over(p.x - p.hx - 0.8, p.x + p.hx + 0.8, p.y - 4, p.y + 1)) || v.lifts.some((l) => over(l.x - 2.5, l.x + l.aside + 1.5, l.foot, l.beam + 3)) || v.drops.some((d) => over(d.x - 1, d.x + 1, d.y - d.deep, d.y))
      || v.channels.some((c) => c.path.some((p) => over(p[0] - 2.5, p[0] + 2.5, p[1] - 1, p[1] + 1))) || v.ways.some((w) => w.kind === "hung" && over(Math.min(w.a[0], w.b[0]), Math.max(w.a[0], w.b[0]), Math.min(w.a[1], w.b[1]) - 3, Math.max(w.a[1], w.b[1]) + 2)); };
  let hung = 0; for (let t = 0; t < 80 && hung < 4; t++) { const x = k.between(-62, 62), wide = k.between(4, 6.4) * (t < 50 ? 1 : 0.7), long = k.between(24, 38) * (t < 50 ? 1 : 0.6), top = k.between(o ? 62 : 52, 96); if (taken(x - wide / 2, x + wide / 2, top - long, top + 1) || (o && x > o.x0 - 2 && x < o.x1 + 2 && top - long < o.y + archAt(o, x) + 3)) continue; pennon(k, x, top, wide, long, dyes[hung % dyes.length], (a, b) => lie.face(1, a, b)); hung++; }
  yield;
  // From rim to rim, high over everything that flies there, two lines with cloths as large as sheets: whoever comes round the next bend sees them first.
  for (const e of [-1, 1]) { const x = e * k.between(40, 62), y = k.between(82, 98), a: P3 = [x, y, lie.face(1, x, y) - 0.4], x1 = x - e * k.between(-14, 26), y1 = y + k.between(-7, 7), b: P3 = [x1, y1, lie.face(-1, x1, y1) + 0.4]; bunting(k, a, b, k.between(13, 18), [...dyes, LINEN]); yield; }
  // Lamps along the edges.
  for (const n of [...stone, ...wood]) for (const e of [-1, 1]) { const p = v.decks[n]; if (!k.chance(p.kind === "stone" ? 0.7 : 0.4)) continue; const a = e * (p.hx - 0.2), x = outX(p, a, p.hz - 0.2), z = outZ(p, a, p.hz - 0.2), up = k.between(2.1, 2.6); if (p.gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.wide / 2 + 0.4)) continue; const y = p.y; k.use(WOOD, 0); k.pole([[x, y - 0.3, z], [x, y + up, z]], 0.05, 4); const ox = outX(p, a, p.hz + 0.25), oz = outZ(p, a, p.hz + 0.25); k.use(WOOD, 0); k.pole([[x, y + up - 0.05, z], [ox, y + up + 0.03, oz]], 0.03, 3); lantern(k, ox, y + up - 0.32, oz, 1.1, 7, 1.3); }
  // On the long bridge as well, and at its ends.
  const m = v.span; for (let i = 1; i < 8; i++) { const [x, y, z] = spanAt(m, i / 8); lantern(k, x + (i % 2 ? 1 : -1) * (m.wide + 0.05), y + 1.1, z, 0.7, 5, 1.2); } for (const [p, e] of [[m.a, 1], [m.b, -1]] as const) lantern(k, p[0] + 0.5, p[1] + 2.7, p[2] - e * 0.5, 1.5, 9, 1.6);
  yield;
  if (o) yield* town(k, v, dyes);
  // --- Lines with flags, from high up on the wall to the table and over the lanes.
  const high = [...v.decks].filter((p) => p.side > 0 && p.kind === "beams" && p.y > 24).sort((p, q) => q.y - p.y);
  for (const e of [-1, 1]) {
    const x = e * k.between(9, 12), z = v.far - Math.sqrt(29.5 ** 2 - x * x); if (near(x, z)) continue;
    const post = mast(k, x, 0, z, k.between(6.5, 8.5), 0.13), p = high.find((q) => q.x * e > 2 && q.y < 60); if (p) flags(k, [outX(p, 0, p.hz), p.y + 0.9, outZ(p, 0, p.hz)], post, k.between(5, 8), k.between(2, 2.7), [...dyes, LINEN], 6);
  }
  yield;
  // --- People: on the terraces and on the decks, at the rails, on the ladders' feet.
  let folk = 0; for (const n of [...stone, ...wood, ...stone]) {
    if (folk > 9) break; const q = spot(k, v, n, 0.35); if (!q || !k.chance(0.7)) continue; const what = k.roll(), edge = Math.atan2(-q[0], v.far - q[2]);
    if (what < 0.36) { const r = spot(k, v, n, 0.35); if (r && Math.hypot(r[0] - q[0], r[2] - q[2]) > 2.5 && [0.2, 0.4, 0.6, 0.8].every((t) => open(v, n, mix(q[0], r[0], t), mix(q[2], r[2], t), 0.25))) { person(k, ...q, WALKS, 0, [r[0], r[2]]); k.people[k.people.length - 1].run = [r[1], 0, 0, 0]; } else person(k, ...q, STANDS, edge); }
    else person(k, ...q, what < 0.5 ? SITS : what < 0.86 ? WAVES : STANDS, edge + k.between(-0.5, 0.5));
    folk++;
  }
  // Two who cross the gorge with water and with a load: the bridge gives under them as it does (see `sag` in people.ts).
  { const { a, b, sag } = m, long = Math.hypot(b[0] - a[0], b[2] - a[2]), ux = (b[0] - a[0]) / long, uz = (b[2] - a[2]) / long, l = (Math.sqrt(0.018 * 0.018 + 4 * 0.00055 * sag) - 0.018) / 0.0011; for (const [i, bears] of [BEARS_WATER, BEARS_BUNDLE].entries()) { const e = i ? 0.4 : -0.4; k.people.push({ x: a[0] - uz * e, y: a[1] + 0.06, z: a[2] + ux * e, turn: 0, size: 1, dice: k.roll(), dye: k.pick(dyes), does: WALKS, toX: b[0] - uz * e, toZ: b[2] + ux * e, bears, run: [b[1] + 0.06, 0, 0, l] }); } }
  welcome(k, s, tx, dyes, near);
  { const n = k.people.length; crossers(k, { a: [v.gangway.a[0], v.gangway.a[1] + 0.1, v.gangway.a[2]], b: [v.gangway.b[0], v.gangway.b[1] + 0.06, v.gangway.b[2]], props: [0, 0] }, 3); for (const p of k.people.slice(n)) p.run = [0.05, 0, 0, 0]; }
  yield;
  // Goats stand wherever nobody would think they could.
  k.aside(() => { for (let i = 0, t = 0; i < 2 && t < 40; t++) { const n = k.pick(stone), q = spot(k, v, n, 0.8); if (!q) continue; beast(k, q[0], q[1] - 0.02, q[2], k.chance(0.5) ? SITS : STANDS, k.between(-3, 3)); i++; } });
  birds(k, s, v);
}
/** Large cloths on a rope between two places. */
function bunting(k: Kit, a: P3, b: P3, sag: number, dyes: readonly number[]): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), n = Math.round(long / 6.2), at = (t: number): P3 => [mix(a[0], b[0], t), mix(a[1], b[1], t) - sag * 4 * t * (1 - t), mix(a[2], b[2], t)]; k.use(WOOD, 0); k.rope(k.hang(a, b, sag, 24), 0.045, 0.4);
  for (let i = 1; i < n; i++) { if (k.chance(0.12)) continue; const w = k.between(0.8, 1.35) / long, t = (i + k.between(-0.2, 0.2)) / n, p = at(t - w), q = at(t + w), h = k.between(1.8, 3.4), dye = k.pick(dyes); k.use(CLOTH, dye); const phase = k.roll(); k.sheet(2, 2, (u, v, s) => { const y = 1 - v; s.x = mix(p[0], q[0], u); s.z = mix(p[2], q[2], u); s.y = mix(p[1], q[1], u) - y * h; s.a = u * 2; s.b = v * h; s.c = 0.7 * y; s.d = phase; s.open = 1; }); }
}
/** The yard before the houses in the hollow: round rooms under it, people, ladders that lean on the walls, a fire that never goes out. */
function* town(k: Kit, v: Hanging, dyes: readonly number[]): Generator<void> {
  const o = v.hollow!, { lie } = v, z = (x: number): number => lie.face(1, x, o.y), Y = o.y + 0.04; let n = 0;
  for (let x = o.x0 + 11; x < o.x1 - 9; x += k.between(9, 15)) { const r = k.between(1.7, 2.3); pit(k, x, Y, z(x) - 1.9 - r * 0.4, r, k.chance(0.3)); n++; if (n % 2) lantern(k, x + r + 0.9, Y + 0.35, z(x) - 1.2, 1.3, 8, 1.3); }
  yield;
  for (const [i, h] of v.homes.entries()) if (h.make === "stone" && h.deck < 0 && h.side > 0 && k.chance(0.3) && h.y < o.y + 1) { const x = h.x + k.between(-0.5, 0.5) * h.hx, f = h.z + h.hz; void i; climbing(k, [x, Y, f + 1.5], [x, h.y + h.high * Math.min(2, h.floors) + 0.3, f + 0.12], 0.5, 0); }
  for (let i = 0; i < 5; i++) { const x = k.between(o.x0 + 9, o.x1 - 9), q = z(x) - k.between(0.2, 1.4); person(k, x, Y, q, k.pick([WAVES, STANDS, SITS, WAVES]), k.between(-0.6, 0.6)); }
  { const x = mix(o.x0, o.x1, 0.5) + k.between(-5, 5); k.smokes.push({ x, y: Y + 0.3, z: z(x) - 0.8, strong: 0.8 }); jar(k, x + 1, Y, z(x) - 0.9, 1); }
  // Cloths under the brow, against the evening sun.
  for (let i = 0; i < 3; i++) { const x = mix(o.x0, o.x1, 0.22 + 0.28 * i) + k.between(-3, 3), top = o.y + archAt(o, x) - 0.6, w = k.between(2.6, 3.8); pennon(k, x, top, w, k.between(6, 9), dyes[i % dyes.length], (a, b) => lie.face(1, a, b) - (b < o.y + archAt(o, a) ? 6 : 0)); }
}
/** Birds on roofs and rails, and round the table. */
function birds(k: Kit, s: Site, v: Hanging): void {
  for (let i = 0; i < 12; i++) { const h = k.pick(v.homes); if (h.side > 0 && h.ruin < 0.5) { const p = v.decks[h.deck]; if (p) perch(k, outX(p, k.between(-0.9, 0.9) * p.hx, p.hz - 0.1), p.y + 1.04, outZ(p, 0, p.hz - 0.1)); } }
  Object.assign(k.circle, { x: 0, y: 26, z: v.far * 0.6, r: 32 }); mastTops(k, s); settle(k, 28);
}

/** Where a ruler has been at work: lamps in pairs, and somebody with a lance who only turns their head. */
function ranks(k: Kit, s: Site, v: Hanging): void {
  const at = (x: number, y: number, z: number, up: number): void => { k.use(IRON, 0); k.pole([[x, y - 0.2, z], [x, y + up, z]], 0.06, 5); lantern(k, x, y + up + 0.15, z, 1.2, 8, 1.4); };
  for (const p of v.decks) { if (p.kind === "stone") for (const e of [-1, 1]) at(p.x + e * (p.hx - 0.5), p.y, p.z + p.hz - 0.5, 3.2); else if (p.side > 0 && p.hx > 5) at(outX(p, 0, p.hz - 0.3), p.y, outZ(p, 0, p.hz - 0.3), 2.4); }
  const rim = s.far - Math.sqrt(31 * 31 - 4), guard = (x: number, y: number, z: number, turn: number): void => { person(k, x, y, z, STARES, turn); Object.assign(k.people[k.people.length - 1], { bears: BEARS_LANCE, size: 1.06, dye: 0 }); }, g = v.decks[v.gate];
  for (const e of [-1, 1]) { k.use(WOOD, 0, 0.05); k.pole([[e * 2.9, -0.2, rim], [e * 2.9, 5.4, rim]], 0.11, 6); lantern(k, e * 2.9, 5.6, rim, 1.5, 9, 1.7); }
  guard(1.3, 0.02, s.far - 29.4, 0); guard(-2.6, g.y + 0.02, g.z + g.hz - 1.4, 0);
}

/** One lamp in a window, or did somebody only forget it? And everything else belongs to the birds. */
function lonely(k: Kit, s: Site, v: Hanging, doors: readonly Door[]): void {
  const list = doors.map((d, n) => ({ d, h: v.homes[n] })).filter((q) => q.h.side > 0 && q.h.ruin < 0.75 && q.h.deck >= 0 && Math.abs(v.decks[q.h.deck].sx) < 0.01 && Math.abs(q.d.y - q.h.y) < 1).sort((p, q) => q.d.y * 0.4 + q.d.z * 0.14 - Math.abs(q.d.x) * 0.2 - p.d.y * 0.4 - p.d.z * 0.14 + Math.abs(p.d.x) * 0.2), at = (list[0] ?? { d: doors[0] }).d, sx = at.oz, sz = -at.ox, x = at.x + sx * 1.0 - at.ox * 0.3, z = at.z + sz * 1.0 - at.oz * 0.3;
  k.use(WOOD, 0); k.pole([[x, at.y - 0.1, z], [x + 0.05, at.y + 2.6, z]], 0.05, 5); lantern(k, x + at.ox * 0.15, at.y + 2.3, z + at.oz * 0.35, 1.9, 12, 1.7);
  if (k.chance(0.68)) { person(k, at.x - sx * 0.2, at.y + 0.03, at.z - sz * 0.2, k.chance(0.5) ? SITS : STANDS, Math.atan2(at.ox, at.oz)); Object.assign(k.people[k.people.length - 1], { does: KEEPS, bears: BEARS_LAMP, size: 1 } satisfies Partial<Person>); }
  const near = onFire(s), tx = v.gangway.b[0], rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  if (!near(tx - 2.6, rim(tx - 2.6))) mast(k, tx - 2.6, 0, rim(tx - 2.6) + 0.4, 5, 0.13, [-0.35, 0.1]);
  if (!near(tx + 2.6, rim(tx + 2.6))) mast(k, tx + 2.6, 0, rim(tx + 2.6) + 0.4, 2.1, 0.13, [0.1, 0]);
  // What has come down lies on the terraces.
  for (const p of v.decks) { if (p.kind === "beams" || !k.chance(0.7)) continue; for (let i = 0; i < 5; i++) { const px = outX(p, k.between(-0.9, 0.9) * p.hx, k.between(-0.8, 0.8) * p.hz), pz = outZ(p, 0, k.between(-0.8, 0.8) * p.hz), l = k.between(0.8, 2.4), a = k.roll() * TAU; k.use(WOOD, 0); k.pole([[px, p.y + 0.12, pz], [px + Math.cos(a) * l, p.y + 0.12 + k.between(0, 0.8), pz + Math.sin(a) * l]], 0.08, 4); } }
  birds(k, s, v);
}

/** The last touch, for every point there is: how much of the light under the open sky is left in the gorge, below the decks and under the table. */
function* shade(k: Kit, v: Hanging): Generator<void> {
  const { places: P, faces: F } = k, all: Deck[] = v.decks.filter((p) => p.kind === "beams");
  for (let n = 0; n < k.points; n++) {
    if ((n & 255) === 255) yield;
    const x = P[n * 3], y = P[n * 3 + 1], z = P[n * 3 + 2];
    let left = mix(0.72, 1, clamp((y + 60) / 130, 0, 1));
    if (y < -0.02) { const out = Math.hypot(x, z - v.far) - WIDE; if (out < 4) left *= 1 - (1 - clamp((out + 9) / 13, 0, 1)) * 0.82 / (1 - y * 0.03); }
    for (const p of all) { const down = p.y - 0.05 - y; if (down < 0 || down > 14) continue; const out = Math.max(Math.abs(inX(p, x, z)) - p.hx, Math.abs(inZ(p, x, z)) - p.hz); if (out > 2) continue; left = Math.min(left, 1 - (1 - clamp((out + 1.5) / 3.5, 0, 1)) * 0.7 / (1 + down * 0.14)); }
    const o = n * 4 + 3, small = F[o] < 0; F[o] = small ? -1 - (-F[o] - 1) * left : F[o] * left;
  }
}

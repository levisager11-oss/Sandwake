// A haven in the salt: a village on tall stilts over a mirror of water. Where everything stands is worked out in
// src/world/stilts-plans.ts, because it also stops aircraft; here it is built, and people move in. What does not stand in
// anybody's way (cloth, lines with flags, nets, lamps) is thought up here.
import { floorAt, inX, inZ, outX, outZ, UNDER, WIDE, type Pad, type P3, type Village } from "../../world/stilts";
import { black, hut, type Door } from "./hut";
import { BEARS_LAMP, BEARS_LANCE, BEARS_STAFF, INDIGO, KEEPS, type Kit, LINEN, MADDER, mix, OCHRE, type Person, ROSE, SAGE, SITS, STANDS, STARES, WALKS, WAVES, WOOD } from "./kit";
import { landing } from "./landing";
import { landmark } from "./landmarks";
import { beast, crossers, person, washing, welcome } from "./life";
import { barrel, boat, bundle, cone, goods, net } from "./pans";
import { flags, heap, jar, lantern, mast, perch, settle } from "./pieces";
import type { Site } from "./site";
import { dim, fallen, floor, gangway, legs, railing, rungs, steps } from "./timber";
import { mastTops, onFire } from "./warm";
import { bridge, catcher } from "./works";

const TAU = Math.PI * 2;

export function* stilts(k: Kit, s: Site, v: Village): Generator<void> {
  const warm = !v.strict && !v.left;
  const dyes = v.strict ? [LINEN] : k.pick(v.left ? [[INDIGO, LINEN, ROSE], [LINEN, LINEN, MADDER], [SAGE, LINEN, OCHRE]] : [[INDIGO, OCHRE, MADDER], [INDIGO, INDIGO, SAGE, LINEN], [MADDER, OCHRE, ROSE], [SAGE, INDIGO, OCHRE], [ROSE, INDIGO, LINEN]]), lit = warm ? k.between(0.6, 0.8) : 0;
  yield* landing(k, v.far, v.grown, v.left);
  yield* legs(k, v);
  for (const p of v.pads) { floor(k, p); if (p.rail) railing(k, p, { ropes: warm && k.shake() < 0.5 }); yield; }
  for (const w of v.ways) {
    if (w.lost) fallen(k, w.a, w.b, w.wide);
    else if (w.kind === "hung") bridge(k, w.a, w.b, [], () => UNDER, { lamps: warm && k.chance(0.45), dyes });
    else if (w.kind === "walk") gangway(k, w.a, w.b, w.wide, v.left ? 0.25 : 0);
    else if (w.kind === "steps") steps(k, w.a, w.b, w.wide, v.left ? 0.25 : 0);
    else rungs(k, w.a, w.b, w.wide, v.left ? 0.3 : 0);
    yield;
  }
  // --- The way to the table.
  const { a, b, lost } = v.bridge;
  if (v.strict) { gangway(k, a, [b[0], 0, b[2] - 0.2], 3.2); }
  else bridge(k, a, b, [], () => UNDER, { lamps: warm, dyes, ...(lost ? { broken: k.between(0.3, 0.42) } : {}) });
  yield;
  // --- Houses.
  const doors: Door[] = [];
  for (const [n, h] of v.huts.entries()) {
    if (v.strict) black(k, h, v.plan === "hall" ? n === 0 : n < 5); else doors.push(yield* hut(k, h, { lit, dyes, paint: v.left ? 0.4 : 0.55, awnings: warm ? 0.42 : 0 }));
    yield;
  }
  for (const m of v.marks) yield* landmark(k, m, { dyes, left: v.left, cold: v.strict });
  // --- Below.
  for (const [n, c] of v.cones.entries()) { cone(k, c, v.strict); if (n % 8 === 7) yield; }
  for (const o of v.boats) boat(k, o, warm && k.chance(0.45) ? dyes : null);
  yield;
  if (v.strict) ranks(k, s, v); else yield* hung(k, v, dyes, warm);
  if (warm) yield* lived(k, s, v, dyes, doors); else if (v.left) lonely(k, s, v, doors);
  yield* dim(k, v);
}

/** Nets and sacks under the floors, and boards somebody has forgotten there. */
function* hung(k: Kit, v: Village, dyes: readonly number[], warm: boolean): Generator<void> {
  for (const p of v.pads) {
    if (p.hx < 4 || p.y < -14 || p.gone > 0.9) continue;
    const at = (a: number, b: number, u: number): P3 => { const x = outX(p, a * p.hx, b * p.hz), z = outZ(p, a * p.hx, b * p.hz); return [x, floorAt(p, x, z) + u, z]; };
    if (k.chance(warm ? 0.62 : 0.4)) { const e = k.chance(0.6) ? 0.96 : -0.96, m = k.between(-0.7, 0.2); net(k, at(m, e, -0.5), at(m + k.between(0.5, 0.8), e, -0.5), k.between(3, 6.5)); }
    if (k.chance(0.4)) { const e = k.chance(0.5) ? 0.97 : -0.97; net(k, at(e, -0.8, -0.5), at(e, 0.7, -0.5), k.between(2.5, 5)); }
    if (warm) for (let n = 0; n < 2; n++) if (k.chance(0.5)) { const [x, y, z] = at(k.between(-0.8, 0.8), k.between(0.2, 0.9), -0.4); bundle(k, x, y, z, k.between(1.2, 5), k.pick(dyes)); }
    yield;
  }
}

/** Everything that makes one of them lived in. */
function* lived(k: Kit, s: Site, v: Village, dyes: readonly number[], doors: readonly Door[]): Generator<void> {
  const near = onFire(s), gate = v.pads[v.gate], tx = v.bridge.b[0];
  const open = (p: Pad, x: number, z: number, room: number): boolean => Math.abs(inX(p, x, z)) < p.hx - 0.5 && Math.abs(inZ(p, x, z)) < p.hz - 0.5 && v.huts.every((h) => Math.abs(h.y - p.y) > 2.5 || Math.abs(inX(h, x, z)) > h.hx + room || Math.abs(inZ(h, x, z)) > h.hz + room) && v.marks.every((m) => Math.hypot(m.x - x, m.z - z) > 4.4);
  /** Some free place on a floor, or none. */
  const spot = (p: Pad, room: number): [number, number, number] | null => { for (let t = 0; t < 12; t++) { const x = outX(p, k.between(-1, 1) * p.hx, k.between(-1, 1) * p.hz), z = outZ(p, 0, k.between(-1, 1) * p.hz); if (open(p, x, z, room) && p.gates.every((g) => Math.hypot(g.x - x, g.z - z) > room + 0.8)) return [x, floorAt(p, x, z) + 0.02, z]; } return null; };
  const wide = v.pads.filter((p) => p.y > UNDER + 6 && p.hx > 3.5);
  // At the doors: jars, boxes, and somebody who has been waiting.
  for (const d of doors) {
    const sx = d.oz, sz = -d.ox, e = k.chance(0.5) ? 1 : -1; if (k.chance(0.5)) heap(k, d.x + sx * e * 1.35 - d.ox * 0.3, d.y + 0.03, d.z + sz * e * 1.35 - d.oz * 0.3, 2 + Math.floor(k.roll() * 2), 0.5);
  }
  // On the floors what people leave there: slabs of salt, sacks, barrels, and nets that dry on a rail.
  for (const p of wide) for (let n = 0; n < 3; n++) { if (!k.chance(p.hx * p.hz / 48)) continue; const q = spot(p, 0.55); if (!q) continue; if (k.chance(0.6)) goods(k, q[0], q[1] - 0.02, q[2], p.turn + k.between(-0.5, 0.5), k.pick(dyes)); else barrel(k, ...q); }
  yield;
  // Leaves of sailcloth that catch the wind for the rooms below, as the dunes have them.
  let sails = 0; for (const p of wide) { if (sails > 2 || !k.chance(0.4)) continue; const q = spot(p, 0.5); if (q) { catcher(k, q[0], q[1], q[2], k.between(8.5, 12), k.between(2.6, 3.4), k.between(-0.6, 0.6), k.pick([LINEN, LINEN, dyes[0]])); sails++; } }
  yield;
  // Washing between two poles, over the railing where the wind is.
  let lines = 0; for (const p of wide) { if (lines > 4 || p.hx < 4.5 || !k.chance(0.55)) continue; const e = k.chance(0.5) ? 1 : -1, x0 = -p.hx * 0.9, x1 = x0 + Math.min(p.hx * 1.2, 7), b = e * (p.hz - 0.25), up = 2.5, put = (a: number, u: number): P3 => { const x = outX(p, a, b), z = outZ(p, a, b); return [x, floorAt(p, x, z) + u, z]; }; for (const a of [x0, x1]) { k.use(WOOD, 0); k.pole([put(a, -0.2), put(a, up + 0.15)], 0.05, 4); } washing(k, put(x0, up), put(x1, up), [LINEN, ...dyes]); lines++; }
  yield;
  // Lamps on poles along the edges, so that the water has them as well.
  for (const p of wide) for (const e of [-1, 1]) { if (!k.chance(0.5)) continue; const a = e * (p.hx - 0.2), b = (k.chance(0.7) ? 1 : -1) * (p.hz - 0.2), x = outX(p, a, b), z = outZ(p, a, b), y = floorAt(p, x, z), up = k.between(2.2, 2.9), l = 0.5; k.use(WOOD, 0); k.pole([[x, y - 0.3, z], [x, y + up, z]], 0.05, 4); const ox = outX(p, a + e * l, b), oz = outZ(p, a + e * l, b); k.use(WOOD, 0); k.pole([[x, y + up - 0.05, z], [ox, y + up + 0.05, oz]], 0.03, 3); lantern(k, ox, y + up - 0.32, oz, 1.1, 7, 1.3); }
  for (const p of v.pads) if (p.y < UNDER + 5 && k.chance(0.8)) { const x = outX(p, p.hx - 0.2, p.hz - 0.2), z = outZ(p, p.hx - 0.2, p.hz - 0.2); k.use(WOOD, 0); k.pole([[x, p.y - 0.3, z], [x + 0.05, p.y + 2, z]], 0.05, 4); lantern(k, x + 0.05, p.y + 2.1, z, 1.1, 8, 1.4); }
  yield;
  // --- Lines with flags and lamps: from the tall thing to the floors round it, and to the table.
  const m = v.marks[0], top: P3 = m.kind === "mill" ? [m.x, m.y + 9, m.z] : m.kind === "crane" ? [m.x, m.y + (m.top - m.y) * 0.62 + 2.3, m.z] : [m.x, m.y + (m.top - m.y) * 0.62, m.z];
  const ends = wide.filter((p) => Math.hypot(p.x - m.x, p.z - m.z) > 13).sort((p, q) => q.z - p.z).slice(0, 7); let strung = 0;
  for (const p of ends) { if (strung > (m.kind === "lookout" ? 4 : 2) || !k.chance(0.7)) continue; const a = (p.x > m.x ? 1 : -1) * (p.hx - 0.3), x = outX(p, a, p.hz - 0.3), z = outZ(p, a, p.hz - 0.3), post = mast(k, x, floorAt(p, x, z), z, k.between(4.5, 6.5), 0.10); flags(k, top, post, k.between(1.6, 4), k.between(1.8, 2.5), dyes, 5); strung++; }
  for (const [e, x] of [[1, k.between(9, 12)], [-1, -k.between(9, 12)]] as const) {
    const z = v.far - Math.sqrt(29.5 ** 2 - x * x); if (near(x, z)) continue;
    const post = mast(k, x, 0, z, k.between(6.5, 8.5), 0.13), p = wide.filter((q) => (q.x - gate.x) * e > 4 && q.z > 4).sort((q, r) => q.y - r.y).pop(); if (!p) continue;
    const px = outX(p, 0, p.hz - 0.3), pz = outZ(p, 0, p.hz - 0.3), far = mast(k, px, floorAt(p, px, pz), pz, 6, 0.11); flags(k, far, post, k.between(3, 5), k.between(1.8, 2.5), dyes, 4);
  }
  yield;
  // --- People: on the floors, on the ways, and below in the water at their work.
  let folk = 0; for (const p of [...wide].sort((p, q) => q.z - p.z)) {
    if (folk > 4) break; const q = spot(p, 0.4); if (!q || !k.chance(0.75)) continue;
    const what = k.roll(), edge = Math.atan2(-q[0], v.far - q[2]);
    if (what < 0.3) { const r = spot(p, 0.4), mid = r && [(r[0] + q[0]) / 2, (r[2] + q[2]) / 2]; if (r && mid && Math.hypot(r[0] - q[0], r[2] - q[2]) > 2.5 && [0.25, 0.5, 0.75].every((t) => open(p, mix(q[0], r[0], t), mix(q[2], r[2], t), 0.35))) { person(k, q[0], q[1], q[2], WALKS, 0, [r[0], r[2]]); k.people[k.people.length - 1].run = [r[1], 0, 0, 0]; } else person(k, ...q, STANDS, edge); }
    else person(k, ...q, what < 0.45 ? SITS : what < 0.85 ? WAVES : STANDS, edge + k.between(-0.5, 0.5));
    folk++;
  }
  const work = v.cones.filter((c) => c.r < 4); for (let n = 0; n < 2 && work.length; n++) { const c = work[Math.floor(k.roll() * work.length)], a = k.roll() * TAU, x = c.x + Math.cos(a) * (c.r + 0.8), z = c.z + Math.sin(a) * (c.r + 0.8); if (v.cones.some((o) => Math.hypot(o.x - x, o.z - z) < o.r + 0.3)) continue; person(k, x, UNDER - 0.06, z, STANDS, Math.atan2(c.x - x, c.z - z)); const q = k.people[k.people.length - 1]; q.bears = BEARS_STAFF; q.size = 1; q.run = AFLOAT(UNDER - 0.06); }
  welcome(k, s, tx, dyes, near);
  crossers(k, { a: v.bridge.a, b: v.bridge.b, props: [0, 0] }, 3);
  yield;
  yield* wading(k, v, 2);
  // Birds: on every ridge, and in the water between the cones.
  for (let n = 0; n < 16; n++) { const x = k.between(-46, 46), z = k.between(-30, 58); if (v.cones.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 0.5)) { perch(k, x, UNDER + 0.01, z); if (k.chance(0.5)) perch(k, x + 0.8, UNDER + 0.01, z + 0.5); } }
  Object.assign(k.circle, { x: 0, y: 12, z: v.far * 0.5, r: 30 });
  mastTops(k, s); settle(k, 28);
}
/** (For somebody who stands on the salt, not on boards.) */
const AFLOAT = (y: number): Person["run"] => [y, 0, 0, -1e-3];

/** Animals with their loads on the way through the shallow water, somebody ahead of them with a staff. */
function* wading(k: Kit, v: Village, n: number): Generator<void> {
  for (let t = 0; t < 40; t++) {
    const e = t % 2 ? 1 : -1, z0 = k.between(24, 74), z1 = z0 + k.between(-16, 16), x0 = -e * k.between(38, 54), x1 = e * k.between(38, 54), long = Math.hypot(x1 - x0, z1 - z0), ux = (x1 - x0) / long, uz = (z1 - z0) / long;
    if (t % 8 === 7) yield;
    let clear = true; for (let i = 0; i <= 40 && clear; i++) { const x = mix(x0, x1, i / 40), z = mix(z0, z1, i / 40); clear = Math.hypot(x, z - v.far) > WIDE + 6 && v.cones.every((c) => Math.hypot(c.x - x, c.z - z) > c.r + 1.6) && v.posts.every((q) => q.y > UNDER + 1 || Math.hypot(q.x - x, q.z - z) > 1.7) && v.boats.every((o) => o.hung !== null || Math.hypot(o.x - x, o.z - z) > o.long * 0.5 + 1.2); }
    if (!clear) continue;
    const phase = 0.05 + 0.9 * k.roll(), Y = UNDER - 0.08, run: Person["run"] = [Y, Y, Y, -phase];
    for (let i = 0; i <= n; i++) { const off = (i ? 1.5 : 0) + i * 5.4, at = (q: number): [number, number] => { const l = mix(0, long - n * 5.4, q) + n * 5.4 - off + 1.5; return [x0 + ux * l, z0 + uz * l]; }, p = at(0), q = at(1); if (i) beast(k, p[0], Y, p[1], WALKS, 0, q, run); else { person(k, p[0], Y, p[1], WALKS, 0, q); Object.assign(k.people[k.people.length - 1], { size: 1.03, bears: BEARS_STAFF, run }); } }
    return;
  }
}

/** Where a ruler has been at work: lamps in pairs along the way, and somebody with a lance who only turns their head. */
function ranks(k: Kit, s: Site, v: Village): void {
  const way = v.pads[v.gate], n = Math.max(2, Math.round(way.hz * 2 / 7.5));
  for (let i = 0; i <= n; i++) for (const e of [-1, 1]) { const x = way.x + e * (way.hx + 0.35), z = way.z + (i / n - 0.5) * 2 * (way.hz - 0.4); k.use(WOOD, 0, 0.05); k.pole([[x, way.y - 0.6, z], [x, way.y + 3.1, z]], 0.07, 5); lantern(k, x, way.y + 3.3, z, 1.2, 7, 1.4); }
  for (const p of v.pads) if (p !== way && p.y > -2) for (const a of [-1, 1]) { const x = p.x + a * (p.hx - 0.3), z = p.z + p.hz - 0.3; k.use(WOOD, 0, 0.05); k.pole([[x, p.y - 0.3, z], [x, p.y + 2.6, z]], 0.07, 5); lantern(k, x, p.y + 2.8, z, 1.1, 7, 1.3); }
  const rim = s.far - Math.sqrt(31 * 31 - 4);
  for (const e of [-1, 1]) { k.use(WOOD, 0, 0.05); k.pole([[e * 2.4, -0.2, rim], [e * 2.4, 5.4, rim]], 0.11, 6); lantern(k, e * 2.4, 5.6, rim, 1.5, 9, 1.7); }
  const guard = (x: number, y: number, z: number, turn: number): void => { person(k, x, y, z, STARES, turn); Object.assign(k.people[k.people.length - 1], { bears: BEARS_LANCE, size: 1.06, dye: 0 }); };
  guard(1.3, 0.02, s.far - 29.4, 0); guard(-1.1, 0.04, way.z - way.hz * 0.4, 0);
}

/** One lamp, or did somebody only forget it? And what the birds have left of the rest. */
function lonely(k: Kit, s: Site, v: Village, doors: readonly Door[]): void {
  const list = doors.map((d, n) => ({ d, h: v.huts[n] })).filter((q) => q.h.ruin < 0.75 && Math.abs(v.pads[q.h.pad].sx) < 0.01 && !q.h.under && q.h.y < v.pads[q.h.pad].y + 1).sort((p, q) => q.d.y * 0.5 + q.d.z * 0.14 - p.d.y * 0.5 - p.d.z * 0.14), at = (list[0] ?? { d: doors[0] }).d;
  const sx = at.oz, sz = -at.ox, x = at.x + sx * 1.1, z = at.z + sz * 1.1;
  k.use(WOOD, 0); k.pole([[x, at.y - 0.1, z], [x + 0.05, at.y + 2.7, z]], 0.05, 5); k.use(WOOD, 0); k.pole([[x, at.y + 2.6, z], [x + at.ox * 0.5, at.y + 2.62, z + at.oz * 0.5]], 0.035, 4);
  lantern(k, x + at.ox * 0.5, at.y + 2.3, z + at.oz * 0.5, 1.9, 12, 1.7);
  if (k.chance(0.68)) { person(k, at.x - sx * 0.2, at.y + 0.03, at.z - sz * 0.2, k.chance(0.5) ? SITS : STANDS, Math.atan2(at.ox, at.oz)); Object.assign(k.people[k.people.length - 1], { does: KEEPS, bears: BEARS_LAMP, size: 1 }); } else jar(k, at.x, at.y + 0.02, at.z, 1);
  // At the table what is left of a gate.
  const near = onFire(s), tx = v.bridge.b[0], rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  if (!near(tx - 2, rim(tx - 2))) mast(k, tx - 2, 0, rim(tx - 2) + 0.4, 5, 0.13, [-0.35, 0.1]);
  if (!near(tx + 2, rim(tx + 2))) mast(k, tx + 2, 0, rim(tx + 2) + 0.4, 2.1, 0.13, [0.1, 0]);
  // Masts that nobody holds any more, and a line that hangs from one.
  for (let n = 0, t = 0; n < 4 && t < 14; t++) { const p = v.pads[Math.floor(k.roll() * v.pads.length)]; if (p.y < -14 || p.hx < 3.5) continue; const e = k.chance(0.5) ? 1 : -1, px = outX(p, e * (p.hx - 0.4), p.hz - 0.4), pz = outZ(p, e * (p.hx - 0.4), p.hz - 0.4), top = mast(k, px, floorAt(p, px, pz) - 0.3, pz, k.between(5, 9), 0.12, [e * k.between(0.2, 0.55), k.between(-0.2, 0.3)]); k.use(WOOD, 0); k.rope([top, [top[0] + 0.1, top[1] - 2, top[2]], [top[0] + e * 0.4, top[1] - k.between(3, 5), top[2] + 0.2]], 0.02, 0.3); n++; }
  for (let n = 0; n < 14; n++) perch(k, k.between(-46, 46), UNDER + 0.01, k.between(-30, 58));
  Object.assign(k.circle, { x: 0, y: 10, z: s.far * 0.5, r: 27 });
  mastTops(k, s); settle(k, 28);
}

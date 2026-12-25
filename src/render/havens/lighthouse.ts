// A haven of the coast: a lighthouse and the village at its feet. Where everything stands is worked out in
// src/world/lighthouse-plans.ts, because it also stops aircraft; here it is built, and people move in. What does not stand in
// anybody's way (cloth, lines with flags, nets, lamps) is thought up here.
import { beyond, angleTo, TAU, WIDE, type Lighthouse } from "../../world/lighthouse";
import { HIGH } from "../../world/lighthouse-solid";
import { inX, inZ, outX, outZ } from "../../world/stilts";
import { cottage, type Door } from "./cottage";
import { cradle, down, loose, rack, winch } from "./harbour";
import { BEARS_LAMP, BEARS_LANCE, clamp, INDIGO, IRON, KEEPS, type Kit, LINEN, MADDER, mix, OCHRE, type Person, ROSE, SAGE, SITS, STANDS, STARES, WALKS, WAVES, WOOD } from "./kit";
import { beast, crossers, person, washing, welcome } from "./life";
import { stack, stair, terrace } from "./masonry";
import { barrel, boat, bundle } from "./pans";
import { flags, heap, lantern, mast, perch, settle, type P3 } from "./pieces";
import { bridge, quay } from "./quay";
import type { Site } from "./site";
import { keep, tower } from "./tower";
import { mastTops, onFire } from "./warm";

export function* lighthouse(k: Kit, s: Site, v: Lighthouse): Generator<void> {
  const warm = !v.strict && !v.left;
  const dyes = v.strict ? [LINEN] : k.pick(v.left ? [[INDIGO, SAGE], [MADDER, INDIGO], [SAGE, OCHRE]] : [[INDIGO, INDIGO, SAGE], [INDIGO, MADDER, OCHRE], [SAGE, INDIGO, ROSE], [MADDER, INDIGO, SAGE]]), lit = warm ? k.between(0.62, 0.8) : 0;
  // What one sees from ten kilometres comes first: the tower, the quay, the terraces, the houses (see `core` in kit.ts).
  if (s.haven.sea) { yield* stack(k, v); k.under = k.big; }
  yield* tower(k, v, lit, k.between(-0.2, 0.2));
  yield* quay(k, v); yield* bridge(k, v);
  for (const t of v.terraces) yield* terrace(k, v, t);
  yield* keep(k, v, lit);
  const doors: Door[] = [];
  for (const h of v.houses) doors.push(yield* cottage(k, h, { lit: v.strict ? 1 : lit, dyes, strict: v.strict, left: v.left, smoke: warm }));
  k.core = k.big;
  for (const t of v.stairs) { stair(k, v, t); yield; }
  for (const w of v.winches) { winch(k, w, v.boats.find((b) => b.hung !== null && Math.hypot(b.x - w.x, b.z - w.z) < w.long + 1), v.left); yield; }
  for (const b of v.boats) { if (b.hung === null && b.y > -v.over - 8) cradle(k, b); boat(k, b, warm && k.chance(0.35) ? dyes : null); yield; }
  for (const r of v.racks) { rack(k, r, v.lie, v.left); yield; }
  for (const [n, w] of v.walls.entries()) { loose(k, w, v.lie); if (n % 4 === 3) yield; }
  if (v.descent) yield* down(k, v.descent, v.lie, -s.y, v.left);
  if (v.strict) ranks(k, s, v); else if (warm) yield* lived(k, s, v, dyes, doors); else lonely(k, s, v, doors);
  yield* shade(k, v);
}

/** Whether one can stand at a place of a terrace: nothing higher there, no house, not on the very edge. */
function open(v: Lighthouse, n: number, x: number, z: number, room: number): boolean {
  const t = v.terraces[n], y = t.y;
  return beyond(t, x, z) < -0.55 - room && v.terraces.every((o) => o === t || o.y <= y + 0.05 || o.low > y || beyond(o, x, z) > room + 0.1) && v.houses.every((h) => Math.abs(h.y - y) > 2 || Math.abs(inX(h, x, z)) > h.hx + room || Math.abs(inZ(h, x, z)) > h.hz + room)
    && v.stages.every((s) => s.high < y || s.low > y + 3 || Math.hypot(s.x - x, s.z - z) > s.r0 * 1.42 + room) && v.stairs.every((s) => { if (s.a[1] > y + 0.3 || s.b[1] < y - 0.3) return true; for (let i = 0; i <= 8; i++) { const q = i / 8, a = s.round ? mix(s.round.from, s.round.to, q) : 0, px = s.round ? s.round.x + Math.sin(a) * s.round.r : mix(s.a[0], s.b[0], q), pz = s.round ? s.round.z + Math.cos(a) * s.round.r : mix(s.a[2], s.b[2], q); if (Math.hypot(px - x, pz - z) < s.wide / 2 + room + 0.9) return false; } return true; });
}
/** Some free place on a terrace, or none. */
function spot(k: Kit, v: Lighthouse, n: number, room: number): P3 | null {
  const t = v.terraces[n];
  for (let i = 0; i < 24; i++) {
    let x: number, z: number;
    if (t.r > 0) { const a = k.between(-2.2, 2.2), r = t.r - k.between(0.8, 3.6); x = t.x + Math.sin(a) * r; z = t.z + Math.cos(a) * r; } else { const a = k.between(-0.95, 0.95) * t.hx, b = t.hz - k.between(0.8, 3.8); x = outX(t, a, b); z = outZ(t, a, b); }
    if (open(v, n, x, z, room)) return [x, t.y + 0.02, z];
  }
  return null;
}
/** (For somebody who stands on the rock, not on stones that have been laid.) */
const ABROAD = (y: number): Person["run"] => [y, 0, 0, -1e-3];

/** Everything that makes one of them lived in. */
function* lived(k: Kit, s: Site, v: Lighthouse, dyes: readonly number[], doors: readonly Door[]): Generator<void> {
  const near = onFire(s), tx = v.bridge.b[0], G = v.lie.ground, order = v.terraces.map((_, n) => n).sort((a, b) => v.terraces[b].z + v.terraces[b].hz - v.terraces[a].z - v.terraces[a].hz);
  // At the doors: jars, baskets, whatever has just been put down.
  for (const [n, d] of doors.entries()) { if (!k.chance(0.45)) continue; const e = k.chance(0.5) ? 1 : -1, x = d.x + d.oz * e * 1.3 - d.ox * 0.35, z = d.z - d.ox * e * 1.3 - d.oz * 0.35, h = v.houses[n]; heap(k, x, h.cover === "hull" ? G(x, z) : d.y + 0.02, z, 2 + Math.floor(k.roll() * 2), 0.5); if (n % 6 === 5) yield; }
  for (const n of order) for (let i = 0; i < (v.terraces.length > 6 ? 1 : 5); i++) { const q = k.chance(0.6) ? spot(k, v, n, 0.5) : null; if (q) { if (k.chance(0.6)) barrel(k, q[0], q[1], q[2]); else heap(k, q[0], q[1], q[2], 3, 0.7); } }
  yield;
  // Washing over the parapets, where the wind is; and from house to house over the street.
  let lines = 0; for (const n of [...order, ...order]) { if (lines > 6) break; const a = spot(k, v, n, 0.25); if (!a) continue; const t = v.terraces[n], w = t.r > 0 ? angleTo(t, a[0], a[2]) : t.turn, long = k.between(3.4, 6), b: P3 = [a[0] + Math.cos(w) * long, a[1], a[2] - Math.sin(w) * long]; if (!open(v, n, b[0], b[2], 0.2) || !open(v, n, (a[0] + b[0]) / 2, (a[2] + b[2]) / 2, 0.3)) continue; for (const p of [a, b]) { k.use(WOOD, 0); k.pole([[p[0], p[1] - 0.2, p[2]], [p[0], p[1] + 2.65, p[2]]], 0.05, 4); } washing(k, [a[0], a[1] + 2.5, a[2]], [b[0], b[1] + 2.5, b[2]], [LINEN, LINEN, ...dyes]); lines++; }
  yield;
  for (const [i, h] of v.houses.entries()) { if (lines > 9 || h.cover !== "slate" || h.wall < 3) continue; const o = v.houses.find((q, j) => j > i && q.cover === "slate" && q.wall > 3 && Math.abs(q.y - h.y) < 1 && Math.hypot(q.x - h.x, q.z - h.z) > 6 && Math.hypot(q.x - h.x, q.z - h.z) < 11); if (!o || !k.chance(0.5)) continue; const y = h.y + 4.6, a = angleTo(h, o.x, o.z), p = (q: typeof h, w: number): P3 => { const e = Math.min(q.hx / Math.max(1e-3, Math.abs(inX({ ...q, x: 0, z: 0 }, Math.sin(w), Math.cos(w)))), q.hz / Math.max(1e-3, Math.abs(inZ({ ...q, x: 0, z: 0 }, Math.sin(w), Math.cos(w))))); return [q.x + Math.sin(w) * e, y, q.z + Math.cos(w) * e]; }, c = p(h, a), d = p(o, a + Math.PI); if (Math.hypot(c[0] - d[0], c[2] - d[2]) > 2.4) { washing(k, c, d, [LINEN, ...dyes]); lines++; } }
  yield;
  // Lamps along the parapets.
  for (const t of v.terraces) { const n = t.r > 0 ? Math.round(t.r / 3.2) : t.hx > 6 ? 4 : 0; for (let i = 0; i < n; i++) { if (!k.chance(0.7)) continue; const a = (i + 0.5) / n, [x, z] = t.r > 0 ? [t.x + Math.sin(a * TAU) * (t.r * 0.985 - 0.25), t.z + Math.cos(a * TAU) * (t.r * 0.985 - 0.25)] : [outX(t, (a - 0.5) * 2 * t.hx, t.hz - 0.2), outZ(t, (a - 0.5) * 2 * t.hx, t.hz - 0.2)]; if (t.gates.some((g) => Math.hypot(g.x - x, g.z - z) < g.wide / 2 + 0.6) || v.terraces.some((o) => o !== t && o.y > t.y && beyond(o, x, z) < 0.3)) continue; const y = t.y + HIGH, up = k.between(1.3, 1.7); k.use(IRON, 0); k.pole([[x, y - 0.2, z], [x, y + up, z]], 0.04, 4); lantern(k, x, y + up + 0.1, z, 1.1, 7, 1.3); } }
  yield;
  // --- Lines with flags, from the gallery of the tower down to the roofs and to the quay: the day of the boats is every day.
  const l = v.light, top: P3 = [l.x, l.y - 3.2, l.z]; let strung = 0;
  for (const h of [...v.houses].sort((a, b) => b.z - a.z)) { if (strung > 2) break; if (h.cover !== "slate" || Math.hypot(h.x - l.x, h.z - l.z) < 14 || !k.chance(0.35)) continue; const end: P3 = [h.x, h.y + h.wall + h.peak + 0.2, h.z], a = angleTo(l, h.x, h.z); flags(k, [top[0] + Math.sin(a) * (l.r + 1.8), top[1] + 1, top[2] + Math.cos(a) * (l.r + 1.8)], end, k.between(3, 6), k.between(2.2, 2.9), [...dyes, LINEN], 0); strung++; }
  for (const e of [-1, 1]) {
    const x = e * k.between(9, 12), z = v.far - Math.sqrt(29.5 ** 2 - x * x); if (near(x, z)) continue;
    const post = mast(k, x, 0, z, k.between(6.5, 8.5), 0.13), h = v.houses.filter((q) => q.x * e > 3 && q.y > -3 && q.cover === "slate").sort((p, q) => q.z - p.z)[0]; if (h) flags(k, [h.x, h.y + h.wall + h.peak + 0.2, h.z], post, k.between(2.5, 4), k.between(1.8, 2.4), [...dyes, LINEN], 5);
  }
  yield;
  // --- People: on the terraces, on the stairs of their houses, at the boats.
  let folk = 0; for (const n of [...order, ...order]) {
    if (folk > 9) break; const q = spot(k, v, n, 0.35); if (!q || !k.chance(0.8)) continue;
    const what = k.roll(), edge = Math.atan2(-q[0], v.far - q[2]);
    if (what < 0.3) { const r = spot(k, v, n, 0.35); if (r && Math.hypot(r[0] - q[0], r[2] - q[2]) > 2.5 && Math.hypot(r[0] - q[0], r[2] - q[2]) < 14 && [0.2, 0.4, 0.6, 0.8].every((t) => open(v, n, mix(q[0], r[0], t), mix(q[2], r[2], t), 0.2))) { person(k, q[0], q[1], q[2], WALKS, 0, [r[0], r[2]]); k.people[k.people.length - 1].run = [r[1], 0, 0, 0]; } else person(k, ...q, STANDS, edge); }
    else person(k, ...q, what < 0.42 ? SITS : what < 0.85 ? WAVES : STANDS, edge + k.between(-0.5, 0.5));
    folk++;
  }
  for (const b of v.boats) { if (folk > 12 || b.hung !== null || b.y < -v.over - 8 || !k.chance(0.6)) continue; const e = k.chance(0.5) ? 1 : -1, x = outX(b, e * (b.long * 0.13 + 1.1), 0), z = outZ(b, e * (b.long * 0.13 + 1.1), 0), y = G(x, z); person(k, x, y, z, STANDS, Math.atan2(b.x - x, b.z - z)); k.people[k.people.length - 1].run = ABROAD(y); folk++; }
  for (const w of v.winches) { const x = w.x - Math.sin(w.turn) * 1.3 + Math.cos(w.turn) * 2.2, z = w.z - Math.cos(w.turn) * 1.3 - Math.sin(w.turn) * 2.2, y = G(x, z); person(k, x, y, z, STANDS, Math.atan2(w.x - x, w.z - z)); k.people[k.people.length - 1].run = ABROAD(y); }
  welcome(k, s, tx, dyes, near); cross(k, v);
  yield;
  // Goats keep the grass short, some of them in the small fields.
  k.aside(() => { for (let i = 0, t = 0; i < 3 && t < 30; t++) { const a = k.roll() * TAU, r = k.between(38, 58), x = Math.sin(a) * r, z = -2 + Math.cos(a) * r; if (v.lie.out(x, z) > -5 || Math.hypot(x, z - v.far) < WIDE + 3 || v.terraces.some((o) => beyond(o, x, z) < 2) || v.boats.some((b) => Math.hypot(b.x - x, b.z - z) < b.long * 0.6 + 1) || v.houses.some((h) => Math.hypot(h.x - x, h.z - z) < h.hx + 2) || v.walls.some((w) => Math.abs(inX(w, x, z)) < w.half + 1.4 && Math.abs(inZ(w, x, z)) < 1.6)) continue; const y = G(x, z); beast(k, x, y - 0.03, z, k.chance(0.5) ? SITS : STANDS, k.between(-3, 3), [x, z], ABROAD(y)); i++; } });
  gulls(k, s, v);
}
/** Whoever is on the bridge; it is of stone and does not hang down in the middle. */
function cross(k: Kit, v: Lighthouse): void { const n = k.people.length; crossers(k, { a: v.bridge.a, b: v.bridge.b, props: [0, 0] }, 3); for (const p of k.people.slice(n)) p.run = [v.bridge.b[1], 0, 0, 0]; }
/** Birds on every ridge, on the rocks, round the tower. */
function gulls(k: Kit, s: Site, v: Lighthouse): void {
  for (let n = 0; n < 14; n++) { const a = k.roll() * TAU, r = k.between(40, 66), x = Math.sin(a) * r, z = Math.cos(a) * r - 2; if (v.lie.out(x, z) < -1 && Math.hypot(x, z - v.far) > WIDE && v.terraces.every((t) => beyond(t, x, z) > 0.5) && v.houses.every((h) => Math.hypot(h.x - x, h.z - z) > h.hx + 1)) { const y = v.lie.ground(x, z) + 0.01; perch(k, x, y, z); if (k.chance(0.5)) perch(k, x + 0.9, y, z + 0.4); } }
  Object.assign(k.circle, { x: v.light.x * 0.6, y: v.light.y * 0.45, z: v.light.z + 8, r: 30 });
  mastTops(k, s); settle(k, 28);
}

/** Where a ruler has been at work: lamps in pairs, and somebody with a lance who only turns their head. */
function ranks(k: Kit, s: Site, v: Lighthouse): void {
  const great = v.terraces[0], rim = s.far - Math.sqrt(31 * 31 - 4), lampAt = (x: number, y: number, z: number, up: number): void => { k.use(IRON, 0); k.pole([[x, y - 0.2, z], [x, y + up, z]], 0.06, 5); lantern(k, x, y + up + 0.15, z, 1.2, 8, 1.4); };
  for (const e of [-1, 1]) for (let i = 0; i < 5; i++) lampAt(e * 14, great.y, great.z + great.hz - 3 - i * 11, 3.4);
  for (const e of [-1, 1]) for (const f of [-1, 1]) { const t = v.terraces[v.gate]; lampAt(t.x + e * (t.hx - 0.7), t.y, t.z + f * (t.hz - 0.7), 3.2); }
  for (const e of [-1, 1]) { k.use(WOOD, 0, 0.05); k.pole([[e * 2.9, -0.2, rim], [e * 2.9, 5.4, rim]], 0.11, 6); lantern(k, e * 2.9, 5.6, rim, 1.5, 9, 1.7); }
  const guard = (x: number, y: number, z: number, turn: number): void => { person(k, x, y, z, STARES, turn); Object.assign(k.people[k.people.length - 1], { bears: BEARS_LANCE, size: 1.06, dye: 0 }); }, t = v.terraces[v.gate];
  guard(1.3, 0.02, s.far - 29.4, 0); guard(-1.6, t.y + 0.02, t.z + t.hz - 1.2, 0);
}

/** One lamp in a window, or did somebody only forget it? And everything else belongs to the birds. */
function lonely(k: Kit, s: Site, v: Lighthouse, doors: readonly Door[]): void {
  const list = doors.map((d, n) => ({ d, h: v.houses[n] })).filter((q) => q.h.ruin < 0.75 && q.h.cover === "slate").sort((p, q) => q.d.y * 0.5 + q.d.z * 0.14 - p.d.y * 0.5 - p.d.z * 0.14), at = (list[0] ?? { d: doors[0] }).d, sx = at.oz, sz = -at.ox, x = at.x + sx * 1.1 - at.ox * 0.4, z = at.z + sz * 1.1 - at.oz * 0.4;
  k.use(WOOD, 0); k.pole([[x, at.y - 0.1, z], [x + 0.05, at.y + 2.7, z]], 0.05, 5); k.use(WOOD, 0); k.pole([[x, at.y + 2.6, z], [x + at.ox * 0.5, at.y + 2.62, z + at.oz * 0.5]], 0.035, 4); lantern(k, x + at.ox * 0.5, at.y + 2.3, z + at.oz * 0.5, 1.9, 12, 1.7);
  if (k.chance(0.68)) { person(k, at.x - sx * 0.2, at.y + 0.03, at.z - sz * 0.2, k.chance(0.5) ? SITS : STANDS, Math.atan2(at.ox, at.oz)); Object.assign(k.people[k.people.length - 1], { does: KEEPS, bears: BEARS_LAMP, size: 1 }); }
  const near = onFire(s), tx = v.bridge.b[0], rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  if (!near(tx - 2.6, rim(tx - 2.6))) mast(k, tx - 2.6, 0, rim(tx - 2.6) + 0.4, 5, 0.13, [-0.35, 0.1]);
  if (!near(tx + 2.6, rim(tx + 2.6))) mast(k, tx + 2.6, 0, rim(tx + 2.6) + 0.4, 2.1, 0.13, [0.1, 0]);
  // Barrels nobody has emptied, sacks that still hang from a crane.
  for (let n = 0; n < 6; n++) { const q = spot(k, v, Math.floor(k.roll() * v.terraces.length), 0.5); if (q) barrel(k, q[0], q[1], q[2]); }
  for (const w of v.winches) if (k.chance(0.5)) bundle(k, w.x + Math.sin(w.turn) * w.long * 0.6, mix(w.y + 2, w.tip, 0.68), w.z + Math.cos(w.turn) * w.long * 0.6, k.between(2, 4), LINEN);
  gulls(k, s, v);
}

/** The last touch, for every point there is: how much of the light under the open sky is left below the quay and under the bridge. */
function* shade(k: Kit, v: Lighthouse): Generator<void> {
  const { places: P, faces: F } = k, { a, b, wide } = v.bridge, dx = b[0] - a[0], dz = b[2] - a[2], l2 = dx * dx + dz * dz;
  for (let n = 0; n < k.points; n++) {
    if ((n & 255) === 255) yield;
    const x = P[n * 3], y = P[n * 3 + 1], z = P[n * 3 + 2];
    let left = 1;
    if (y < -1) { const out = Math.hypot(x, z - v.far) - WIDE; if (out < 3) left = 1 - (1 - clamp((out + 10) / 13, 0, 1)) * 0.82 / (1 - (y + 1) * 0.028); }
    const t = ((x - a[0]) * dx + (z - a[2]) * dz) / l2; if (t > 0 && t < 1) { const under = mix(a[1], b[1], t) - 1.6 - y; if (under > 0) { const off = Math.abs((x - a[0]) * dz - (z - a[2]) * dx) / Math.sqrt(l2) - wide / 2; if (off < 1.5) left = Math.min(left, 1 - (1 - clamp((off + 1.2) / 2.7, 0, 1)) * 0.6 / (1 + under * 0.12)); } }
    if (left < 1) { const o = n * 4 + 3, small = F[o] < 0; F[o] = small ? -1 - (-F[o] - 1) * left : F[o] * left; }
  }
}

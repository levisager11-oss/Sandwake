// A haven in the black land: an iron works dug into an old flow of lava. Here the metal of every aircraft was made. Where
// everything stands is worked out in src/world/forge-plans.ts, because it also stops aircraft; here it is built, and people move
// in. What does not stand in anybody's way (cloth, chains, lamps, anvils) is thought up here.
import { flowAt, type Bank, type Works } from "../../world/forge";
import { clamp, inX, inZ, outX, outZ } from "../../world/stilts";
import { landmark } from "./forge-marks";
import { anvil, bellows, bridge, pipe, store, table, way } from "./ironwork";
import { BEARS_LAMP, BEARS_LANCE, BEARS_STAFF, INDIGO, IRON, KEEPS, type Kit, LINEN, MADDER, mix, OCHRE, ROSE, SAGE, SITS, STANDS, STARES, WALKS, WAVES, WOOD } from "./kit";
import { flow, heap, tongue } from "./lava";
import { house, type Door } from "./smithy";
import { crossers, person, washing, welcome } from "./life";
import { bank, casting } from "./basalt";
import { chimney, furnace } from "./furnace";
import { flags, heap as things, jar, lantern, mast, perch, settle, type P3 } from "./pieces";
import type { Site } from "./site";
import { mastTops, onFire } from "./warm";

export function* forge(k: Kit, s: Site, w: Works): Generator<void> {
  const warm = !w.strict && !w.left, dyes = w.strict ? [LINEN] : k.pick(w.left ? [[MADDER, LINEN], [INDIGO, LINEN], [OCHRE, LINEN]] : [[MADDER, OCHRE, INDIGO], [MADDER, MADDER, LINEN], [OCHRE, MADDER, ROSE], [INDIGO, MADDER, OCHRE], [INDIGO, SAGE, OCHRE]]);
  k.built.push((x, y, z) => w.flows.some((f) => flowAt(f, x, z, w.lie) > y + 2.5));
  yield* table(k, w);
  for (const f of w.flows) yield* flow(k, f, w);
  for (const b of w.banks) yield* bank(k, b, w, { shut: w.strict, dead: w.left });
  yield* bridge(k, w);
  for (const v of w.ways) yield* way(k, v, w);
  const doors: Door[] = [];
  for (const h of w.houses) { const d = yield* house(k, h, { dyes, shut: w.strict, cloth: warm ? 0.4 : 0 }); if (d) doors.push(d); yield; }
  for (const c of w.stacks) { yield* chimney(k, c); yield; }
  for (const f of w.furnaces) yield* furnace(k, f, w.left);
  for (const b of w.bellows) yield* bellows(k, b);
  for (const p of w.pipes) { pipe(k, p, p.r > 0.3); yield; }
  yield* landmark(k, w.mark, w);
  for (const [n, h] of w.heaps.entries()) yield* heap(k, h, n * 7.3);
  for (const q of w.stores) yield* store(k, q, w.strict);
  for (const t of w.tongues) { tongue(k, t); yield; }
  if (!w.left) runs(k, w);
  yield;
  if (warm) yield* lived(k, s, w, dyes, doors); else if (w.strict) ranks(k, s, w); else lonely(k, s, w, doors);
}

/** From the great hearths iron runs out over the floor. */
function runs(k: Kit, w: Works): void {
  let n = 0; for (const b of w.banks) for (const a of b.arches) {
    if (a.kind !== "hearth" || a.heat < 0.95 || a.w < 4.8) continue;
    const x = outX(b, a.u, b.hz), z = outZ(b, a.u, b.hz) + 1.2, floor = floorOf(w, x, z + 2), room = floor ? floor.z + floor.hz - z - 1.5 : 0; if (room < 4) continue;
    // (Not where something stands.)
    let long = Math.min(w.strict ? 9 : 11, room); while (long > 3 && [0.3, 0.6, 1].some((t) => !clear(w, x, z + long * t, 1.4))) long -= 1;
    if (long > 3.5) casting(k, x, a.y, z, long, clear(w, x + 2, z + long * 0.7, 1.6) ? clear(w, x - 2, z + long * 0.7, 1.6) ? 0 : 1 : -1, n++ % 2 && !w.strict ? 0.62 : 1);
  }
}
const floorOf = (w: Works, x: number, z: number): Bank | undefined => w.banks.find((b) => b.top - b.foot < 7 && !b.arches.length && Math.abs(inX(b, x, z)) < b.hx && Math.abs(inZ(b, x, z)) < b.hz);
/** Whether nothing stands at a place on the same level. */
function clear(w: Works, x: number, z: number, room: number, y = -1e9): boolean {
  const off = (o: { x: number; z: number; turn: number; hx: number; hz: number }): number => Math.max(Math.abs(inX(o, x, z)) - o.hx, Math.abs(inZ(o, x, z)) - o.hz);
  return w.houses.every((h) => off(h) > room) && w.stores.every((q) => off(q) > room) && w.heaps.every((h) => Math.hypot(h.x - x, h.z - z) > h.r + room) && w.stacks.every((q) => Math.hypot(q.x - x, q.z - z) > q.r0 + 0.5 + room) && w.furnaces.every((f) => Math.hypot(f.x - x, f.z - z) > f.r0 + room || f.y > y + 5) && w.bellows.every((b) => Math.hypot(b.x - x, b.z - z) > b.r * 1.4 + room)
    && (w.mark.kind === "row" || Math.hypot(w.mark.x - x, w.mark.z - z) > 4.6 + room) && w.pipes.every((p) => p.path.every((q, i) => { if (!i) return true; const o = p.path[i - 1], dx = q[0] - o[0], dz = q[2] - o[2], t = clamp(((x - o[0]) * dx + (z - o[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1); return Math.hypot(x - o[0] - dx * t, z - o[2] - dz * t) > p.r + room || o[1] > y + 5; }))
    && w.ways.every((v) => { const dx = v.b[0] - v.a[0], dz = v.b[2] - v.a[2], t = clamp(((x - v.a[0]) * dx + (z - v.a[2]) * dz) / (dx * dx + dz * dz || 1), 0, 1), h = mix(v.a[1], v.b[1], t); return Math.hypot(x - v.a[0] - dx * t, z - v.a[2] - dz * t) > v.wide / 2 + room || (y > -1e8 && h > y + 4); });
}
/** How high one stands at a place: on a floor, a wall or the flow. */
function stood(w: Works, x: number, z: number): number {
  let y = w.lie(x, z); for (const f of w.flows) y = Math.max(y, flowAt(f, x, z, w.lie)); for (const b of w.banks) if (Math.abs(inX(b, x, z)) < b.hx - 0.4 && Math.abs(inZ(b, x, z)) < b.hz - 0.4) y = Math.max(y, b.top + 0.02); return y;
}

/** Everything that makes one of them lived in. */
function* lived(k: Kit, s: Site, w: Works, dyes: readonly number[], doors: readonly Door[]): Generator<void> {
  const near = onFire(s), { a, b } = w.bridge, front = w.banks.find((q) => q.arches.length > 0)!, floor = w.banks.find((q) => !q.arches.length && q.top < w.level - 4);
  /** Some free place on the yard above (or, `low`, on the floor before the hearths), or none. */
  const spot = (room: number, low = false): [number, number, number] | null => {
    for (let t = 0; t < 14; t++) {
      const x = low && floor ? k.between(-0.9, 0.9) * floor.hx : k.between(-36, 36), z = low && floor ? floor.z + k.between(-0.7, 0.9) * floor.hz : k.between(-24, a[2] - 2), y = stood(w, x, z);
      if (low ? !floor || y > floor.top + 0.5 : y < w.level - 7) continue;
      if (clear(w, x, z, room, y) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([p, q]) => Math.abs(stood(w, x + p, z + q) - y) < 0.3) && Math.abs(x - a[0]) + Math.max(0, a[2] - 3 - z) > 1.6 + room) return [x, y, z];
    }
    return null;
  };
  // At the doors: anvils before the smithies, jars, boxes, tools that lean on the wall.
  for (const d of doors) {
    const sx = d.oz, sz = -d.ox, e = k.chance(0.5) ? 1 : -1, x = d.x + sx * e * 1.5, z = d.z + sz * e * 1.5, y = stood(w, x, z); if (Math.abs(y - d.y - 0.15) > 0.4) continue;
    if (k.chance(0.45)) { anvil(k, d.x + d.ox * 1.4, stood(w, d.x + d.ox * 1.4, d.z + d.oz * 1.4), d.z + d.oz * 1.4, k.roll() * 3); if (k.chance(0.6)) k.sparks.push({ x: d.x + d.ox * 1.4, y: y + 0.95, z: d.z + d.oz * 1.4, far: 0.9, many: 4 }); }
    if (k.chance(0.6)) things(k, x, y, z, 2 + Math.floor(k.roll() * 2), 0.5);
    for (let n = 0; n < 2; n++) if (k.chance(0.5)) { const o = 1.0 + 0.35 * n; k.use(n ? IRON : WOOD, 0); k.pole([[d.x - sx * e * o, y, d.z - sz * e * o], [d.x - sx * e * (o + 0.1) - d.ox * 0.75, y + 1.9, d.z - sz * e * (o + 0.1) - d.oz * 0.75]], 0.03, 3); }
  }
  yield;
  // On the yard and below: heaps of things, barrels, timber for the roofs.
  for (let n = 0; n < 7; n++) { const q = spot(0.9, n > 3); if (!q) continue; if (k.chance(0.6)) things(k, ...q, 4, 1.0); else { const t = k.roll() * 3; for (let i = 0; i < 5; i++) { k.use(WOOD, 0); const o = (i % 3 - 1) * 0.24, u = i > 2 ? 0.34 : 0.13; k.pole([[q[0] + Math.cos(t) * o - Math.sin(t) * 1.7, q[1] + u, q[2] - Math.sin(t) * o - Math.cos(t) * 1.7], [q[0] + Math.cos(t) * o + Math.sin(t) * 1.7, q[1] + u + 0.02, q[2] - Math.sin(t) * o + Math.cos(t) * 1.7]], 0.12, 5, 0, true); } } }
  yield;
  // Lamps on posts of iron along the wall and on the floor.
  const post = (x: number, y: number, z: number, up: number, power = 1.1): void => { k.use(IRON, 0); k.pole([[x, y - 0.3, z], [x, y + up, z], [x + 0.35, y + up + 0.25, z + 0.1]], 0.05, 4); lantern(k, x + 0.35, y + up - 0.02, z + 0.1, power, 7.5, 1.4); };
  for (let x = -front.hx + 1; x < front.hx; x += k.between(7, 10)) if (Math.abs(x - a[0]) > 2.6 && clear(w, front.x + x, front.z + front.hz - 0.75, 0.3, front.top)) post(front.x + x, front.top, front.z + front.hz - 0.75, 2.5);
  if (floor) for (const e of [-1, 1]) for (const q of [-0.6, 0.85]) { const x = floor.x + e * floor.hx * 0.93, z = floor.z + floor.hz * q; if (clear(w, x, z, 0.4, floor.top)) post(x, floor.top, z, 3.0, 1.2); }
  for (let n = 0; n < 6; n++) { const q = spot(0.5); if (q) post(q[0], q[1], q[2], k.between(2.3, 2.9)); }
  yield;
  // Washing, where it gets as black as it was. And lines with flags from the tall thing to the wall and to the table.
  for (let n = 0, m = 0; n < 16 && m < 3; n++) { const h = k.pick(w.houses), g = k.pick(w.houses); if (h === g || h.hz < 2 || g.hz < 2 || Math.abs(h.y - g.y) > 1) continue; const l = Math.hypot(h.x - g.x, h.z - g.z), ux = (g.x - h.x) / l, uz = (g.z - h.z) / l, p: P3 = [h.x + ux * (h.hx + 0.2), h.y + h.wall * 0.9, h.z + uz * (h.hx + 0.2)], q: P3 = [g.x - ux * (g.hx + 0.2), g.y + g.wall * 0.9, g.z - uz * (g.hx + 0.2)], d = Math.hypot(q[0] - p[0], q[2] - p[2]); if (l < h.hx + g.hx + 3 || d > 12 || d < 3 || ![0.25, 0.5, 0.75].every((t) => clear(w, mix(p[0], q[0], t), mix(p[2], q[2], t), 0.2, h.y))) continue; washing(k, p, q, [LINEN, ...dyes]); m++; }
  const m = w.mark, top: P3 = m.kind === "chimney" ? [m.x, m.y + 17, m.z + 3.3] : m.kind === "wheel" ? [m.x, m.y + 11.4, m.z] : m.kind === "crane" ? [m.x, m.y + (m.top - m.y) * 0.6, m.z] : [m.x, m.y + (m.top - m.y) * 0.62, m.z + 3];
  for (const e of [-1, 1]) { const x = front.x + e * (front.hx - 0.8), z = front.z + front.hz - 0.8; if (Math.hypot(x - m.x, z - m.z) < 12 || !clear(w, x, z, 0.3, front.top)) continue; const q = mast(k, x, front.top, z, k.between(5, 6.5), 0.11); flags(k, top, q, k.between(2, 4), k.between(1.8, 2.5), dyes, 5); }
  for (const [e, x] of [[1, k.between(9, 12)], [-1, -k.between(9, 12)]] as const) { const z = w.far - Math.sqrt(29.5 ** 2 - x * x); if (near(x, z)) continue; const q = mast(k, x, 0, z, k.between(6.5, 8.5), 0.13), px = front.x + e * front.hx * 0.55, pz = front.z + front.hz - 0.8; if (!clear(w, px, pz, 0.3, front.top) || Math.abs(px - a[0]) < 2.5) continue; const p = mast(k, px, front.top, pz, 7, 0.12); flags(k, p, q, k.between(3, 5), k.between(1.8, 2.5), dyes, 4); }
  yield;
  // --- People: at the hearths and in the yard, on the walls, on their way with a load.
  let folk = 0; const edge = (x: number, z: number): number => Math.atan2(-x, w.far - z);
  for (const q of front.arches) { if (folk > 3 || q.kind !== "hearth" || q.heat <= 0) continue; const x = outX(front, q.u + (k.chance(0.5) ? 1 : -1) * k.between(0.9, 1.5), front.hz + 1.9), z = outZ(front, q.u, front.hz + k.between(1.6, 2.6)), y = stood(w, x, z); if (y > w.level - 3 || !clear(w, x, z, 0.4, y)) continue; person(k, x, y, z, STANDS, Math.atan2(outX(front, q.u, 0) - x, outZ(front, q.u, 0) - z)); Object.assign(k.people[k.people.length - 1], { bears: BEARS_STAFF, size: 1.03 }); folk++; if (k.chance(0.6)) anvil(k, x + 2.0, y, z + 0.8, k.roll() * 3); }
  for (let n = 0; n < 9 && folk < 11; n++) {
    const q = spot(0.6, n % 4 === 3); if (!q) continue; const what = k.roll();
    if (what < 0.42) { const r = spot(0.6, n % 4 === 3); if (r && Math.abs(r[1] - q[1]) < 0.05 && Math.hypot(r[0] - q[0], r[2] - q[2]) > 4 && [0.15, 0.3, 0.45, 0.6, 0.75, 0.9].every((t) => clear(w, mix(q[0], r[0], t), mix(q[2], r[2], t), 0.5, q[1]) && Math.abs(stood(w, mix(q[0], r[0], t), mix(q[2], r[2], t)) - q[1]) < 0.1)) { person(k, ...q, WALKS, 0, [r[0], r[2]]); k.people[k.people.length - 1].run = [r[1], 0, 0, 0]; } else person(k, ...q, STANDS, edge(q[0], q[2])); }
    else person(k, ...q, what < 0.55 ? SITS : what < 0.85 ? WAVES : STANDS, edge(q[0], q[2]) + k.between(-0.5, 0.5));
    folk++;
  }
  for (let n = 0; n < 2; n++) { const x = a[0] + (n ? 1 : -1) * k.between(3, 5), z = front.z + front.hz - 1.1; if (clear(w, x, z, 0.3, front.top)) person(k, x, front.top + 0.02, z, WAVES, k.between(-0.3, 0.3)); }
  welcome(k, s, b[0], dyes, near);
  { const n = k.people.length; crossers(k, { a, b, props: [0, 0] }, 3); for (const p of k.people.slice(n)) p.run = [p.run[0], 0, 0, 0]; } // (a bridge of iron does not sag)
  yield;
  Object.assign(k.circle, { x: 0, y: 14, z: w.far * 0.5, r: 30 });
  mastTops(k, s); settle(k, 18);
}

/** Where a ruler has been at work: white lamps in pairs, one gate, and two with lances who only turn their heads. */
function ranks(k: Kit, s: Site, w: Works): void {
  const front = w.banks.find((q) => q.arches.length > 0)!, floor = w.banks.find((q) => !q.arches.length), post = (x: number, y: number, z: number, up: number): void => { k.use(IRON, 0, 0.1); k.pole([[x, y - 0.3, z], [x, y + up, z]], 0.075, 5); lantern(k, x, y + up + 0.2, z, 1.15, 7, 1.4); };
  for (let i = 1; i <= 5; i++) for (const e of [-1, 1]) post(front.x + e * (i * 6 - 1.5), front.top, front.z + front.hz - 0.8, 2.8);
  if (floor) for (let i = 0; i < 3; i++) for (const e of [-1, 1]) post(e * (3.6 + i * 10.6), floor.top, floor.z + floor.hz - 0.9, 3.2);
  const rim = s.far - Math.sqrt(31 * 31 - 5); for (const e of [-1, 1]) { k.use(IRON, 0, 0.05); k.pole([[e * 2.2, -0.2, rim], [e * 2.2, 5.4, rim]], 0.11, 6); lantern(k, e * 2.2, 5.6, rim, 1.5, 9, 1.7); }
  const guard = (x: number, y: number, z: number, turn: number): void => { person(k, x, y, z, STARES, turn); Object.assign(k.people[k.people.length - 1], { bears: BEARS_LANCE, size: 1.06, dye: 0 }); };
  guard(1.2, 0.02, s.far - 29.4, 0); guard(-3.4, front.top + 0.02, front.z + front.hz - 1.3, 0);
  if (floor) { person(k, 3.3, floor.top + 0.02, front.z + front.hz + 2.2, STANDS, -2.4); Object.assign(k.people[k.people.length - 1], { bears: BEARS_STAFF, does: STARES, size: 1.02 }); }
}

/** One lamp, or did somebody only forget it? And what the birds have left of the rest. */
function lonely(k: Kit, s: Site, w: Works, doors: readonly Door[]): void {
  // (At the edge, beside the bridge that leads nowhere any more, where one sees it from the table; or before a door that is still free.)
  const front = w.banks.find((q) => q.arches.length > 0)!, top = w.banks.find((q) => Math.abs(q.top - w.bridge.a[1]) < 0.3 && q.rail) ?? front, over = (x: number, z: number): number => Math.max(...w.flows.filter((f) => f.young).map((f) => flowAt(f, x, z, w.lie))), free = (d: Door): boolean => over(d.x, d.z) < d.y && Math.abs(stood(w, d.x, d.z) - d.y) < 0.35;
  const edge = [3.4, -3.4, 5.5, -5.5, 8].map((e): Door => ({ x: w.bridge.a[0] + e, y: top.top, z: top.z + top.hz - 1.6, ox: 0, oz: 1 })).filter((d) => free(d) && clear(w, d.x, d.z, 0.8, d.y) && w.tongues.every((t) => t.path.every((q, i) => Math.hypot(q[0] - d.x, q[2] - d.z) > t.r[i] + 1.4))), at = [...edge, ...doors.filter(free).sort((p, q) => q.z - p.z)][0] ?? edge[0] ?? { x: w.bridge.a[0], y: w.level, z: w.bridge.a[2] - 2, ox: 0, oz: 1 };
  const sx = at.oz, sz = -at.ox, x = at.x + sx * 1.2, z = at.z + sz * 1.2, y = stood(w, x, z);
  k.use(IRON, 0); k.pole([[x, y - 0.1, z], [x + 0.05, y + 2.7, z], [x + at.ox * 0.5, y + 2.8, z + at.oz * 0.5]], 0.05, 5); lantern(k, x + at.ox * 0.5, y + 2.45, z + at.oz * 0.5, 1.9, 12, 1.7);
  if (k.chance(0.68)) { person(k, at.x - sx * 0.2, y + 0.02, at.z - sz * 0.2, k.chance(0.5) ? SITS : STANDS, Math.atan2(at.ox, at.oz)); Object.assign(k.people[k.people.length - 1], { does: KEEPS, bears: BEARS_LAMP, size: 1 }); } else jar(k, at.x, y + 0.02, at.z, 1);
  const near = onFire(s), tx = w.bridge.b[0], rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  if (!near(tx - 2, rim(tx - 2))) mast(k, tx - 2, 0, rim(tx - 2) + 0.4, 5, 0.13, [-0.35, 0.1]); if (!near(tx + 2, rim(tx + 2))) mast(k, tx + 2, 0, rim(tx + 2) + 0.4, 2.1, 0.13, [0.1, 0]);
  for (let n = 0; n < 9; n++) { const px = k.between(-34, 34), pz = k.between(-22, 18); perch(k, px, stood(w, px, pz) + 0.02, pz); }
  Object.assign(k.circle, { x: 0, y: 12, z: s.far * 0.5, r: 27 });
  mastTops(k, s); settle(k, 28);
}

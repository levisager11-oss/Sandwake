// A haven that used to be like the warm ones. The wind has torn its cloth, sand has run into its lower
// rooms, the bridge has fallen. One lamp still burns, or did somebody only forget it?
import { drift, type Floor } from "./caves";
import type { House } from "./house";
import { burrow, plug } from "./house";
import { BEARS_LAMP, BROWN, clamp, INDIGO, KEEPS, type Kit, LINEN, MADDER, mix, OCHRE, RAW, ROCK, ROSE, SITS, smooth, STANDS, WOOD } from "./kit";
import { GALLERY, layout } from "./layout";
import { freeOf, person } from "./life";
import { flight, heap, jar, ladder, lantern, mast, settle, type Look, type P3 } from "./pieces";
import type { Site } from "./site";
import { browOf, climb, holds, mastTops, onFire, row, type RowPlan } from "./warm";
import { bridge, catcher, curtain, pennon } from "./works";

/** Stones where something has come down. */
function rubble(k: Kit, x: number, z: number, ground: (x: number, z: number) => number, wide: number, n: number): void {
  for (let i = 0; i < n; i++) {
    const r = wide * k.roll() ** 0.7, a = k.roll() * 6.283, px = x + Math.cos(a) * r, pz = z + Math.sin(a) * r * 0.6, big = 0.18 + 0.75 * k.roll() ** 3 * (1 - 0.5 * r / wide), high = Math.max(0, 1 - r / wide) * wide * 0.22;
    k.tiny = big < 0.4; k.use(ROCK, k.chance(0.5) ? RAW : 0); k.box(px, ground(px, pz) + high + big * 0.2, pz, big * k.between(0.9, 1.5), big * k.between(0.5, 0.9), big, k.roll() * 6, (k.roll() - 0.5) * 1.1, (k.roll() - 0.5) * 1.1);
  }
  k.tiny = false;
}

export function* left(k: Kit, s: Site): Generator<void> {
  const near = onFire(s), plan = yield* layout(k, s), { floors, ground, first, wings, upper, main, scheme } = plan, y0 = ground.y, ruin = k.between(0.32, 0.6), dyes = k.pick([[INDIGO, LINEN, ROSE], [ROSE, LINEN, OCHRE], [LINEN, LINEN, MADDER], [INDIGO, LINEN, BROWN]]);
  const base: RowPlan = { lit: 0, paint: 0.42, dyes, tall: 0.8, awnings: 0, ruin, dense: 0.45 }, homes: House[] = [], look: Look = { floor: y0, paint: 0.2 }, foot = (f: Floor) => (x: number, z: number): number => f.height(x, z);

  // --- Stairs: some still lead up, one ends in the air.
  const keep: [number, number][] = [], low: [number, number][] = [];
  { const x = k.between(first.x0 + 7, first.x1 - 13), z = first.edge(x + 4) + 1.2, stop = k.between(0.45, 0.65); flight(k, [x + 9.6, y0, Math.max(z, first.edge(x + 9.6) + 1.2)], [x + 0.4, first.y, z - 0.3], 1.9, foot(ground), look, (t) => t > stop && t < stop + 0.3); low.push([x - 1, x + 10.6]); rubble(k, x + 4, z + 2, foot(ground), 3, 14); }
  for (const f of upper) {
    const below = floors.filter((g) => g !== f && g.y < f.y - 2 && g.x0 < f.x0 + 9 && g.x1 > f.x1 - 9).sort((a, b) => b.y - a.y)[0];
    if (!below || f.y - below.y > 9) { if (k.chance(0.45)) climb(k, floors, f); continue; }
    const x = k.between(f.x0 + 4, f.x1 - 4), z = f.edge(x), run = Math.min(below.edge(x) - z - 1.4, (f.y - below.y) * 1.25), stop = k.between(0.4, 0.8);
    if (run > 3.5 && k.chance(0.7)) { flight(k, [x - 0.6, below.y, z + run], [x, f.y, z - 0.5], 2.1, foot(below), { ...look, floor: below.y, sky: 0.8 }, (t) => t > stop); if (below === first) keep.push([x - 1.7, x + 1.6]); }
    else if (k.chance(0.5)) ladder(k, [x + 1.2, below.y, z + 2.6], [x, mix(below.y, f.y, 0.8), z + 0.6], 0.5);
  }
  // A flight that leads up the bare wall beside the cave, to nothing.
  { const e = k.chance(0.5) ? 1 : -1, x = e > 0 ? main.x1 + 2.5 : main.x0 - 2.5, f = [...wings, ground].find((g) => x > g.x0 + 2 && x < g.x1 - 2); if (f) { const n = 7.5, zz = Math.max(s.most(x + e * n / 2, f.y + 3, n / 2, 3), f.rear(x)) + 0.7; if (zz < f.edge(x + e * n * 0.5) - 1) flight(k, [x, f.y, zz], [x + e * n, f.y + 6.2, zz], 1.5, foot(f), { ...look, floor: f.y }); } }
  yield;

  // --- The bridge has fallen.
  const bx = k.between(-9, 2), bz = ground.edge(bx) - 0.4, long = s.far - 31.5 - bz, tx = k.between(-4, 4);
  bridge(k, [bx, 0.0, bz], [tx, s.deck + 0.08, s.far - 31], long > 62 ? [0.3, 0.72] : [0.3, 0.76], s.ground, { lamps: false, dyes, broken: k.between(0.24, 0.38) });
  { const w = first.edge(bx); if (bz - w > 5) { flight(k, [bx + 0.1, first.y - 0.02, w - 0.4], [bx + 0.05, 0.02, w + 2], 2.2, foot(ground), look); k.use(ROCK, 0, 0.5); k.box(bx, (y0 - 1) / 2, (w + bz) / 2 + 0.6, 1.25, (1 - y0) / 2 - 0.47, (bz - w) / 2 - 0.6); } }
  low.push([bx - 2.2, bx + 2.2]);
  yield;

  // --- Houses without anybody in them.
  for (const f of upper) yield* row(k, f, f.x0, f.x1, { ...base, front: 0.9 }, homes);
  yield* row(k, first, first.x0, first.x1, { ...base, keep }, homes);
  for (const f of wings) yield* row(k, f, f.x0 + 2, f.x1 - 2, { ...base, tall: 0.4, ruin: ruin + 0.15 }, homes);
  yield* row(k, ground, ground.x0 + 3, ground.x1 - 3, { ...base, tall: 0.15, keep: low, front: 0.8, ruin: ruin + 0.15, dense: 0.2 }, homes);
  for (const h of homes) if (k.chance(0.4 + ruin * 0.5)) { const f = floors.find((g) => Math.abs(g.y - h.y) < 0.5 && h.x0 > g.x0 - 2 && h.x1 < g.x1 + 2) ?? ground, x = k.between(h.x0, h.x1); rubble(k, x, h.front(x, h.y) + 0.8, foot(f), k.between(1.2, 2.6), 9); }
  yield;
  for (const f of [ground, ...wings]) for (let x = f.x0 + k.between(7, 11); f.wall && x < f.x1 - 7; x += k.between(6, 15)) { const y = f.y - k.between(3.4, 6.4); if (y > s.sand(x, f.edge(x) + 2) - 0.6) plug(k, f.wall, { x, y, w: k.between(0.7, 1.3), h: k.between(0.9, 1.7), kind: k.chance(0.7) ? "arch" : "round", deep: 0.35, lit: 0 }, { floor: y - 1, paint: 0.2 }); }
  for (let n = 0, t = 0; n < 5 && t < 50; t++) {
    const x = k.between(plan.left + 3, plan.right - 3), y = k.between(2, 33);
    if (k.cut.some((c) => c(x - 1.8, y - 1) || c(x + 1.8, y - 1) || c(x + 1.8, y + 2.6) || c(x - 1.8, y + 2.6)) || s.least(x, y, 4, 4) < -32 || s.most(x, y, 2, 2) - s.least(x, y, 2, 2) > 3.4) continue;
    burrow(k, s, { x, y, w: k.between(0.8, 1.6), h: k.between(1, 2), kind: k.chance(0.6) ? "arch" : "round", deep: 1, lit: 0 }, { floor: y - 0.6, paint: 0.2 }); n++; yield;
  }

  // --- Sand. It has come from one side and lies highest there.
  const side = k.chance(0.5) ? 1 : -1, sway = k.roll() * 9, much = k.between(0.75, 1.25), slope = 0.60;
  const heapOn = (f: Floor, x: number, z: number): number => {
    // As steep as sand can lie, from the wall behind outwards; low waves in its top.
    const t = clamp((x - f.x0) / (f.x1 - f.x0), 0, 1), u = side > 0 ? t : 1 - t, high = much * (f === ground || wings.includes(f) ? 5.2 : f === first ? 5.8 : 2.8) * (0.10 + 0.95 * u ** 1.7) * (0.75 + 0.5 * k.uneven(x, f.y + sway, 8, 61)) * smooth(0, 0.10, Math.min(t, 1 - t) + 0.02);
    // (It ends before the edge: nothing may hang over that.)
    return f.y - 0.35 + Math.max(-0.3, high - Math.max(0, z - f.rear(x) - 0.8) * slope * 0.72 + 0.12 * k.uneven(x, z, 2.6, 62)) * smooth(-0.1, 1.7, f.edge(x) - z);
  };
  for (const f of [ground, first, ...wings, ...upper]) { drift(k, f.x0 + 0.4, f.x1 - 0.4, (x) => f.rear(x) - 0.6, (x) => Math.max(f.rear(x) - 0.4, f.edge(x) - 0.15), (x, z) => Math.min(heapOn(f, x, z), f.roof(x, z) - 0.1)); yield; }
  // Where it runs over the edge it lies in banks against the wall below, and they run out into the open sand.
  for (const f of [ground, ...wings]) for (let n = 0; n < 2; n++) {
    const u = side > 0 ? k.between(0.45, 0.92) : k.between(0.08, 0.55), xc = mix(f.x0 + 3, f.x1 - 3, u), edge = f.edge(xc), foot_ = s.sand(xc, edge + 9), up = Math.min(f.y - (n ? k.between(2.5, 6) : k.between(0, 1.6)), foot_ + 18), wide = Math.max(8, (up - foot_) * 1.95);
    drift(k, Math.max(-56, xc - wide), Math.min(56, xc + wide), (x) => f.edge(x) - 1.6, (x) => f.edge(x) + wide * 1.1, (x, z) => {
      const open = s.ground(x, z), dx = (x - xc) * (1 + 0.25 * k.uneven(z, n, 9, 64)), heap_ = up - Math.sqrt((dx * 0.52) ** 2 + (Math.max(0, z - edge) * 0.56) ** 2 + 3) + 1.7 + 0.8 * k.uneven(x, z, 9, 63), over = heap_ - open;
      // Softly from one slope into the other.
      return open + (over > 6 ? over : 1.6 * Math.log1p(Math.exp(over / 1.6))) - 0.9 * smooth(2.4, 0, over);
    });
    if (n < 1) k.falls.push({ x: xc, y: f.y + 0.15, z: edge + 0.35, wide: k.between(1.6, 3.6), deep: Math.max(2, f.y - up + 1.2) });
    yield;
  }
  { const x = main.x0 + (main.x1 - main.x0) * (side > 0 ? k.between(0.6, 0.75) : k.between(0.25, 0.4)), y = browOf(s, floors.find((f) => f.cave === 0)!, x); k.falls.push({ x, y: y + 0.6, z: s.wall(x, y) + 0.6, wide: k.between(1.8, 3.2), deep: y - first.y - 0.5 }); }

  // --- Cloth nobody has taken in, masts nobody holds.
  const cave = floors.find((f) => f.cave === 0)!, rags = scheme === GALLERY ? 4 : 3;
  k.torn = 1;
  for (let n = 0; n < rags; n++) { const x = mix(main.x0, main.x1, 0.14 + 0.72 * (n + k.roll()) / rags), y = browOf(s, cave, x) - 0.5; if (y - cave.y > 7) curtain(k, x, y, s.wall(x, y) + 1.1, k.between(2.2, 4), Math.min(y - cave.y - 2.5, k.between(5, 13)), k.pick(dyes), s.wall, 1.5); }
  // One of the great cloths is still there, or what the wind has left of it, beside an empty beam.
  { const e = k.chance(0.5) ? 1 : -1, top = Math.min(58, browOf(s, cave, (main.x0 + main.x1) / 2) + k.between(12, 20)), x = holds(s, clamp(e < 0 ? main.x0 - k.between(1, 6) : main.x1 + k.between(1, 6), plan.left + 4, plan.right - 4), top, 5, e); pennon(k, x, top, k.between(3.6, 5), k.between(9, 20), k.pick(dyes), s.wall); const y = x - e * k.between(7, 9), z = s.wall(y, top - 2) + 0.9; k.use(WOOD, 0); k.pole([[y - 2.8, top - 2.6, z], [y + 2.8, top - 1.4, z]], 0.17, 6); k.pole([[y + 1.4, top - 1.6, z], [y + 1.4, top - 1.2, s.wall(y + 1.4, top - 1) - 0.8]], 0.12, 5); }
  yield;
  let sails = 0;
  for (const f of [ground, ...wings]) for (const x of [f.x0 + 5, f.x1 - 5]) { const z = f.edge(x) - 2.4; if (sails < 3 && z - f.rear(x) > 2 && freeOf(homes, x, z, 1.2)) { const bare = k.chance(0.45); catcher(k, x, f.y - 0.6, z, k.between(14, 21), k.between(3.6, 5), k.between(-0.6, 0.6), k.pick([LINEN, dyes[0]]), bare ? 1 : 0.7, k.between(0.16, 0.34) * (k.chance(0.5) ? 1 : -1)); sails++; } }
  for (let n = 0; n < 3; n++) { const f = k.pick([ground, ...wings]), x = k.between(f.x0 + 3, f.x1 - 3), z = f.edge(x) - 1.2, e = k.chance(0.5) ? 1 : -1, top = mast(k, x, f.y - 0.5, z, k.between(6, 11), 0.13, [e * k.between(0.25, 0.6), k.between(0, 0.3)]); k.use(WOOD, 0); k.rope([top, [top[0] + 0.1, top[1] - 2, top[2]], [top[0] + e * 0.4, top[1] - k.between(3, 5), top[2] + 0.2]], 0.02, 0.3); }
  // A line that has come off its post hangs down from the brow.
  { const x = mix(main.x0, main.x1, k.between(0.3, 0.7)), y = browOf(s, cave, x) + 1.2, z = s.wall(x, y), p = (t: number): P3 => [x + 1.6 * t * Math.sin(t * 3), y - 1.4 * t - t * (y - cave.y - 3), z + 0.5 + 1.2 * t]; k.use(WOOD, 0); k.rope([0, 0.2, 0.4, 0.6, 0.8, 1].map(p), 0.025, 0.4); for (const t of [0.3, 0.45, 0.72, 0.9]) { const [a, b, c] = p(t); k.use(5, k.pick(dyes)); const f = k.points; for (const [e, q] of [[0, 0], [0, 0.35], [0.9, 0.3]]) k.point(a + e, b - q, c, 0.2, 0, 1, e, q, e * 0.5, 0.3, 1); k.corner(f, f + 1, f + 2); } }
  k.torn = 0;
  yield;
  for (const f of [ground, first]) for (let n = 0; n < 4; n++) { const x = k.between(f.x0 + 2, f.x1 - 2), z = f.edge(x) - k.between(1, 2.4), y = Math.max(f.height(x, z), heapOn(f, x, z)) - 0.15; if (freeOf(homes, x, z, 0.4)) { if (k.chance(0.5)) jar(k, x, y, z, k.between(0.7, 1.2)); else heap(k, x, y, z, 2, 0.8); } }

  // --- The one lamp. It hangs where one sees it from the table: high up, away from the side of the sand.
  const spots = [...upper, first].flatMap((f) => { const list: { f: Floor; x: number; z: number; home: House | null; good: number }[] = homes.filter((h) => Math.abs(h.y - f.y) < 0.5 && h.doors.length).map((h) => ({ f, x: h.doors[0].x + 1.2, z: h.doors[0].z + 0.4, home: h, good: 0 })); const x = mix(f.x0, f.x1, side > 0 ? 0.3 : 0.7); if (!list.length) list.push({ f, x, z: f.edge(x) - 1.4, home: null, good: -3 }); return list; });
  for (const q of spots) q.good += (side > 0 ? -1 : 1) * (q.x - (main.x0 + main.x1) / 2) * 0.10 - Math.max(0, heapOn(q.f, q.x, q.z) - q.f.y) * 3 - (q.x > 14 ? 3 : 0) + Math.min(2, q.f.edge(q.x) - q.z > 0 ? 1 : -4) - Math.abs(q.f.y - 5) * 0.12;
  const at = spots.sort((a, b) => b.good - a.good)[0], y = at.f.height(at.x, at.z);
  k.use(WOOD, 0); k.pole([[at.x, y - 0.1, at.z], [at.x + 0.05, y + 2.7, at.z]], 0.05, 5); k.use(WOOD, 0); k.pole([[at.x, y + 2.6, at.z], [at.x - 0.55, y + 2.62, at.z + 0.25]], 0.035, 4);
  lantern(k, at.x - 0.5, y + 2.32, at.z + 0.24, 1.9, 11, 1.5);
  // Somebody sits under it, or nobody does.
  if (k.chance(0.68)) { person(k, at.x - 1.0, y, at.z + 0.65, k.chance(0.5) ? SITS : STANDS, 0.1); Object.assign(k.people[k.people.length - 1], { does: KEEPS, bears: BEARS_LAMP, size: 1 }); jar(k, at.x - 1.8, y, at.z + 0.4, 0.8); } else jar(k, at.x - 1.1, y, at.z + 0.5, 1);
  // --- At the table: what is left of a gate, and a stone somebody has put there.
  const rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  if (!near(tx - 2, rim(tx - 2))) mast(k, tx - 2, s.deck, rim(tx - 2) + 0.4, 5, 0.13, [-0.35, 0.1]);
  if (!near(tx + 2, rim(tx + 2))) mast(k, tx + 2, s.deck, rim(tx + 2) + 0.4, 2.1, 0.13, [0.1, 0]);
  { const x = tx + (k.chance(0.5) ? 7 : -7), z = rim(x) + 2; if (!near(x, z)) { k.use(ROCK, 0); k.box(x, s.deck + 0.35, z, 0.5, 0.42, 0.4, 0.6); k.use(ROCK, 0); k.box(x + 0.1, s.deck + 0.95, z, 0.32, 0.24, 0.3, 1.2); k.use(ROCK, 0); k.box(x, s.deck + 1.32, z + 0.02, 0.2, 0.16, 0.2, 0.2); jar(k, x + 1.1, s.deck + 0.02, z + 0.2, 0.9); } }
  // The birds have the place to themselves.
  Object.assign(k.circle, { x: tx * 0.5, y: Math.max(s.deck + 10, 9), z: s.far * 0.55, r: 26 });
  mastTops(k, s);
  settle(k, 28);
}

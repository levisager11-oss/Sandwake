// A haven where people have lived for generations: caves full of houses, cloth against the sun, lines
// with flags, and light in every other window.
import { WIND } from "../../world/dunes";
import { rand2 } from "../../world/noise";
import { roomOf } from "../../inside/table";
import type { CavePlan, Floor } from "./caves";
import { before } from "./gate";
import { burrow, house, plug, type House } from "./house";
import { INDIGO, type Kit, LINEN, MADDER, OCHRE, ROSE, SAGE, SITS, STANDS } from "./kit";
import { CLEFT, GALLERY, layout, STACK, STEPS } from "./layout";
import { beast, caravan, company, crossers, freeOf, stall, washing, welcome } from "./life";
import { flags, flight, heap, ladder, lantern, mast, perch, settle, type Look, type P3 } from "./pieces";
import type { Site } from "./site";
import { bridge, catcher, craft, crane, curtain, dyers, lift, pennon } from "./works";

/** A long ladder to a floor from the next one below that lies under a part of it. */
export function climb(k: Kit, floors: readonly Floor[], f: Floor): void {
  const from = floors.filter((g) => g.y < f.y - 2 && Math.min(g.x1, f.x1) - Math.max(g.x0, f.x0) > 2.5).sort((a, b) => b.y - a.y)[0];
  if (!from || f.y - from.y > 24) return;
  const x = k.between(Math.max(from.x0, f.x0) + 1, Math.min(from.x1, f.x1) - 1), z = f.edge(x) + 0.25;
  ladder(k, [x, from.y, Math.min(from.edge(x) - 0.5, z + (f.y - from.y) * 0.16)], [x, f.y, z], 0.6);
}
/** Houses side by side on a floor, with lanes between them. `keep`: places that have to stay free. */
export interface RowPlan { lit: number; paint: number; dyes: readonly number[]; tall: number; awnings: number; ruin: number; keep?: readonly (readonly [number, number])[]; dense?: number; front?: number }
export function* row(k: Kit, f: Floor, from: number, to: number, o: RowPlan, out: House[]): Generator<void> {
  let x = from + k.between(0, 0.8);
  while (x < to - 3.8) {
    let wide = Math.min(to - x, k.chance(0.35) ? k.between(4, 5.4) : k.between(5.4, 9));
    const stop = o.keep?.find((q) => q[1] > x - 0.3 && q[0] < x + wide + 0.3);
    if (stop) { if (stop[0] - x > 4.3) wide = stop[0] - x - 0.3; else { x = stop[1] + 0.35; continue; } }
    const mid = x + wide / 2, room = Math.min(f.edge(x), f.edge(mid), f.edge(x + wide)) - f.rear(mid);
    if (room < 3.9) { x += 1.2; continue; }
    const deep = Math.min(room - 1.7, k.between(3.2, 6) * (o.front ?? 1)), z = Math.min(f.edge(x), f.edge(mid), f.edge(x + wide)) - 1.6, zf = Math.min(z, Math.max(f.rear(x), f.rear(mid), f.rear(x + wide)) + Math.max(2.0, deep));
    const y = f.height(mid, zf) - 0.05, vault = Math.min(f.roof(x + 0.4, zf - 1), f.roof(mid, zf - 2), f.roof(x + wide - 0.4, zf - 1)) - 1.5;
    const storeys = k.chance(0.34 * o.tall) ? 3 : k.chance(0.35 + 0.3 * o.tall) ? 2 : 1, top = Math.min(vault, y + storeys * k.between(3.05, 3.7));
    if (top - y < 2.7) { x += 1.2; continue; }
    out.push(house(k, { x0: x, x1: x + wide, y, top, z: zf, turn: (k.roll() - 0.5) * 0.16, rear: f.rear, lit: o.lit, paint: o.paint, dyes: o.dyes, sky: f.cave >= 0 ? 0.80 : 1, awnings: o.awnings, ruin: o.ruin }));
    x += wide + (k.chance(o.dense ?? 0.6) ? k.between(-0.05, 0.4) : k.between(1.3, 3.2));
    yield;
  }
}
/** The masts and the fire that stand on every table on its lee side, and the gate: nothing may be put there. */
export function onFire(s: Site): (x: number, z: number) => boolean {
  const down = Math.atan2(WIND.z, WIND.x), c = Math.cos(s.face), q = Math.sin(s.face), list = [-1.25, -0.68, 0.16, 0.74, 1.32].map((o) => [28.6, down + o]).concat([[25.5, down]]).map(([r, a]) => { const wx = Math.cos(a) * r, wz = Math.sin(a) * r; return [c * wx + q * wz, s.far + c * wz - q * wx]; });
  const door = roomOf(s.haven) ? before(s) : null; // (nor before the gate)
  return (x, z) => list.some(([a, b]) => Math.hypot(a - x, b - z) < 4.2) || !!door && door(x, z, 1.6);
}
/** The tops of those masts: birds like them best (see rocks/marks.ts). */
export function mastTops(k: Kit, s: Site): void {
  const down = Math.atan2(WIND.z, WIND.x), c = Math.cos(s.face), q = Math.sin(s.face);
  [-1.25, -0.68, 0.16, 0.74, 1.32].forEach((o, i) => { const tall = i === 2 ? 25 : 13.5 + 4 * rand2(i, 1, 301), r = 28.6 + 0.05 * tall, wx = Math.cos(down + o) * r, wz = Math.sin(down + o) * r; perch(k, c * wx + q * wz, s.deck + tall + 0.02, s.far + c * wz - q * wx); });
}
/** The nearest place towards the middle where a broad cloth has rock behind it all the way. `e`: on which side it is. */
export function holds(s: Site, x: number, top: number, wide: number, e: number): number {
  for (let n = 0; n < 14; n++, x -= e * 1.5) if ([top, top * 0.62].every((y) => { const z = s.wall(x, y); return z > -26 && [-0.65, 0.65].every((q) => Math.abs(s.wall(x + q * wide, y) - z) < wide * 0.9); })) return x;
  return x;
}
/** Height of the brow over a place of a cave's floor. */
export const browOf = (s: Site, f: Floor, x: number): number => f.roof(x, s.wall(x, f.y + 12) + 40);

/** What is hung before a cave, over it and beside it. */
export function* hangings(k: Kit, s: Site, first: Floor, cave: CavePlan, dyes: readonly number[], n: number): Generator<void> {
  const w = cave.x1 - cave.x0;
  // In two groups, so that the middle stays open.
  for (let i = 0; i < n; i++) {
    const side = i % 2 ? 1 : -1, at = (cave.x0 + cave.x1) / 2 + side * w * (0.20 + 0.085 * (i >> 1) + 0.03 * k.roll()), wide = k.between(2.8, 5), y = browOf(s, first, at) - 0.5;
    if (y - first.y < 8) continue;
    curtain(k, at, y, s.wall(at, y) + 0.9 + 0.5 * k.roll(), wide, Math.min(y - first.y - 3.2, k.between(7, 17)), k.pick(dyes), s.wall);
    yield;
  }
}

export function* warm(k: Kit, s: Site): Generator<void> {
  const dyes = k.pick([[INDIGO, OCHRE, MADDER], [INDIGO, INDIGO, LINEN, ROSE], [MADDER, OCHRE, ROSE], [OCHRE, INDIGO, LINEN], [MADDER, INDIGO, SAGE], [ROSE, SAGE, OCHRE]]), lit = k.between(0.55, 0.75), near = onFire(s);
  const { left, right, floors, ground, first, wings, upper, main, scheme } = yield* layout(k, s), y0 = ground.y;
  const homes: House[] = [], base: RowPlan = { lit, paint: 0.9, dyes, tall: 1, awnings: 0.6, ruin: 0 }, look: Look = { floor: y0, paint: 0.4 }, foot = (f: Floor) => (x: number, z: number): number => f.height(x, z);

  // --- Stairs come first: houses stand round them.
  const keep: [number, number][] = [], low: [number, number][] = [];
  { const x = k.between(first.x0 + 7, first.x1 - 13), z = first.edge(x + 4) + 1.2, way = 9.6; flight(k, [x + way, ground.height(x + way, z), Math.max(z, first.edge(x + way) + 1.2)], [x + 0.4, first.y, z - 0.3], 1.9, foot(ground), look); low.push([x - 1, x + way + 1]); }
  for (const f of upper) {
    const below = floors.filter((g) => g !== f && g.y < f.y - 2 && g.x0 < f.x0 + 9 && g.x1 > f.x1 - 9).sort((a, b) => b.y - a.y)[0];
    if (!below || f.y - below.y > 9) { climb(k, floors, f); continue; }
    const x = k.between(f.x0 + 4, f.x1 - 4), z = f.edge(x), run = Math.min(below.edge(x) - z - 1.4, (f.y - below.y) * 1.25);
    if (run > 3.5) { flight(k, [x - 0.6, below.y, z + run], [x, f.y, z - 0.5], 2.1, foot(below), { ...look, floor: below.y, sky: 0.8 }); if (below === first) keep.push([x - 1.7, x + 1.6]); }
    else { ladder(k, [x, below.y, z + 1.5], [x, f.y, z + 0.1]); keep.push([x - 0.8, x + 0.8]); }
  }
  yield;
  // The bridge to the table arrives on the ledge before the cave, on steps that lead up into it.
  const bx = k.between(-9, 2), bz = ground.edge(bx) - 0.4, span_ = s.far - 31.5 - bz, props = span_ > 62 ? [0.3, 0.64] : [0.47], tx = k.between(-4, 4);
  bridge(k, [bx, 0.0, bz], [tx, s.deck + 0.08, s.far - 31], props, s.ground, { lamps: true, dyes });
  { const w = first.edge(bx); if (bz - w > 5) { flight(k, [bx + 0.1, first.y - 0.02, w - 0.4], [bx + 0.05, 0.02, w + 2], 2.2, foot(ground), look); k.use(0, 0, 0.5); k.box(bx, (y0 - 1) / 2, (w + bz) / 2 + 0.6, 1.25, (1 - y0) / 2 - 0.47, (bz - w) / 2 - 0.6); } }
  low.push([bx - 2.2, bx + 2.2]);
  yield;
  // --- Houses, the farthest back first.
  for (const f of upper) yield* row(k, f, f.x0, f.x1, { ...base, tall: f.y > 9 ? 0.9 : 1.2, front: 0.9 }, homes);
  yield* row(k, first, first.x0, first.x1, { ...base, tall: 0.9, keep }, homes);
  // An aircraft or two on the widest piece of ledge, covered against the sand.
  const yards = [...wings, ground].flatMap((f) => [0.3, 0.5, 0.75].map((t) => ({ f, x: f.x0 + (f.x1 - f.x0) * t }))).filter(({ f, x }) => f.edge(x) - f.rear(x) > 8 && !(f === ground && low.some((q) => x > q[0] - 5 && x < q[1] + 5))), yard = yards.length ? k.pick(yards) : null;
  if (yard) { craft(k, yard.x, yard.f.y + 0.05, yard.f.edge(yard.x) - 4.6, k.between(0.4, 1) * (k.chance(0.5) ? 1 : -1), k.pick([LINEN, LINEN, SAGE])); }
  const clear = (f: Floor): [number, number][] => [...(f === ground ? low : []), ...(yard?.f === f ? [[yard.x - 5, yard.x + 5] as [number, number]] : [])];
  for (const f of wings) yield* row(k, f, f.x0 + 2, f.x1 - 2, { ...base, tall: 0.6, keep: clear(f) }, homes);
  // Low houses before the cave, where there is room.
  yield* row(k, ground, ground.x0 + 3, ground.x1 - 3, { ...base, tall: 0.15, keep: clear(ground), dense: 0.3, front: 0.8 }, homes);
  yield;
  const hung: ((x: number) => boolean)[] = [];
  // --- The great cloths over it all: two or three beside each other, none as long as the next.
  { const e = main.x0 - left > right - main.x1 ? -1 : 1, n = 2 + Math.floor(k.roll() * 2.4), foot_ = browOf(s, floors.find((f) => f.cave === 0)!, (main.x0 + main.x1) / 2);
    let x = e < 0 ? Math.max(left + 5, main.x0 - k.between(2, 9)) : Math.min(right - 5, main.x1 + k.between(2, 9)); if (scheme === GALLERY || scheme === CLEFT) x = (main.x0 + main.x1) / 2 + e * (main.x1 - main.x0) * k.between(0.35, 0.6);
    for (let i = 0; i < n; i++) { const wide = k.between(4.2, 6.2), top = Math.min(59, foot_ + k.between(14, 27)); x = holds(s, x, top, wide, e); const low_ = Math.max(k.between(9, 20), k.cut.some((c) => c(x, 14)) ? foot_ + 3 : 0); if (top - low_ > 12 && s.wall(x, top) > -45 && Math.abs(x) < 53) { const at = x; hung.push((q) => Math.abs(q - at) < wide / 2 + 2); pennon(k, x, top, wide, Math.min(38, top - low_), dyes[i % dyes.length], s.wall); } x -= e * (wide + k.between(1.6, 4)); } }
  // --- Rooms in the wall of the ledge and up in the bare rock.
  for (const f of [ground, ...wings]) for (let g = 0, x = f.x0 + k.between(7, 11); f.wall && x < f.x1 - 7; g++, x += k.between(8, 17)) {
    // In little groups: somebody has dug one room beside the other.
    for (let r = 0, n = 2 + Math.floor(k.roll() * 3); r < n; r++) {
      const px = x + (r % 2) * k.between(2.1, 3) + (r > 1 ? 0.9 : 0), y = f.y - 3.4 - (r >> 1) * k.between(2.9, 3.6) + 0.5 * k.roll(), big = r === 0 && k.chance(0.25);
      if (px > f.x1 - 5 || y < s.sand(px, f.edge(px) + 2) + 0.6) continue;
      plug(k, f.wall, { x: px, y, w: big ? k.between(1.7, 2.5) : k.between(0.7, 1.2), h: big ? 2.3 : k.between(0.9, 1.6), kind: k.chance(0.7) ? "arch" : "round", deep: 0.35, lit: k.chance(lit) ? 0.4 + 0.6 * k.roll() : 0.05 }, { floor: y - 1, paint: 0.5 });
    }
    yield;
  }
  for (let n = 0, t = 0; n < 7 && t < 60; t++) {
    const x = k.between(left + 3, right - 3), y = k.between(2, 33);
    if (k.cut.some((c) => c(x - 1.8, y - 1) || c(x + 1.8, y - 1) || c(x + 1.8, y + 2.6) || c(x - 1.8, y + 2.6)) || hung.some((c) => c(x)) || s.least(x, y, 4, 4) < -32 || s.most(x, y, 2, 2) - s.least(x, y, 2, 2) > 3.4) continue;
    const w = k.between(0.8, 1.6), h = k.between(1, 2); const z = burrow(k, s, { x, y, w, h, kind: k.chance(0.6) ? "arch" : "round", deep: 1.0, lit: k.chance(0.75) ? 0.5 + 0.5 * k.roll() : 0.05 }, { floor: y - 0.6, paint: 0.8 });
    if (k.chance(0.5)) { k.use(2, 0); k.box(x, y - 0.3, z + 0.7, w / 2 + 0.7, 0.07, 0.75); k.pole([[x - w / 2 - 0.4, y - 0.3, z + 0.5], [x - w / 2 - 0.2, y - 1.7, z - 0.7]], 0.06, 4); k.pole([[x + w / 2 + 0.4, y - 0.3, z + 0.5], [x + w / 2 + 0.2, y - 1.7, z - 0.7]], 0.06, 4); }
    n++; yield;
  }
  // --- Cloth.
  yield* hangings(k, s, floors.find((f) => f.cave === 0)!, main, dyes, scheme === GALLERY ? 7 : scheme === CLEFT || scheme === STEPS ? 2 : scheme === STACK ? 1 : 4);
  const roofs = [...homes].filter((h) => h.x1 - h.x0 > 4.6 && !h.domed).sort((a, b) => b.front(0, 0) - a.front(0, 0));
  let sails = 0;
  for (const h of roofs) {
    const x = (h.x0 + h.x1) / 2, z = h.front(x, h.top) - 2.6, outside = z > s.wall(x, h.top + 9) - 1;
    if (sails < 4 && outside && !k.cut.some((c) => c(x, h.top + 13)) && homes.length) { catcher(k, x, h.top - 0.05, z, k.between(11, 17), k.between(3.2, 4.8), k.between(-0.5, 0.5), k.pick([LINEN, LINEN, LINEN, dyes[0]])); sails++; }
  }
  for (const f of [...wings, ground]) for (const x of [f.x0 + 5, f.x1 - 5]) { const z = f.edge(x) - 2.4; if (sails < 5 && z - f.rear(x) > 2 && freeOf(homes, x, z, 1.2) && !clear(f).some((q) => x > q[0] - 1.5 && x < q[1] + 1.5)) { catcher(k, x, f.height(x, z), z, k.between(17, 24), k.between(4, 5.4), k.between(-0.45, 0.45), k.pick([LINEN, LINEN, dyes[0]])); sails++; } }
  yield;
  for (let n = 0; n < homes.length - 1; n++) { const a = homes[n], b = homes[n + 1]; if (Math.abs(a.y - b.y) < 0.4 && b.x0 - a.x1 > 1.2 && b.x0 - a.x1 < 9 && k.chance(0.7)) { const h = Math.min(a.top, b.top) - 0.5; washing(k, [a.x1 - 0.1, h, a.front(a.x1, h) - 1.2], [b.x0 + 0.1, h + 0.2, b.front(b.x0, h) - 1.2], dyes); } }
  for (let n = 0, t = 0; n < 3 && t < 20; t++) { const f = k.pick([ground, first, ...wings]), x = k.between(f.x0 + 3, f.x1 - 3), z = f.edge(x) - 2.2; if (z - f.rear(x) < 2.5 || !freeOf(homes, x - 2, z - 1.4, 0.3) || !freeOf(homes, x + 2, z - 1.4, 0.3) || clear(f).some((q) => x > q[0] - 2.5 && x < q[1] + 2.5)) continue; stall(k, x, f.height(x, z), z, k.between(3, 4.4), 2.6, k.pick(dyes)); n++; }
  yield;
  // --- Work, things, people.
  { const x = k.between(ground.x0 + 9, ground.x0 + 14); if (!low.some((q) => x > q[0] - 1 && x < q[1] + 1)) crane(k, x, y0, ground.edge(x) - 0.9, k.between(-0.4, 0.4), k.between(4, 8)); }
  for (const h of homes) for (const d of h.doors) { const e = k.chance(0.5) ? 1.45 : -1.45; if (k.chance(0.7)) heap(k, d.x + e, d.y, d.z + 0.55, 2 + Math.floor(k.roll() * 3), 0.8); if (k.chance(0.4)) lantern(k, d.x - e * 0.65, d.y + 2.2, d.z + 0.3, 0.9, 6); }
  for (const f of [ground, first, ...wings, ...upper]) company(k, f, homes, f === first ? 3 : f === ground ? 3 : 1);
  welcome(k, s, tx, dyes, near);
  crossers(k, { a: [bx, 0, bz], b: [tx, s.deck + 0.08, s.far - 31], props }, 3);
  yield* caravan(k, s, 3, props.map((t) => [bx + (tx - bx) * t, bz + (s.far - 31 - bz) * t] as const));
  yield;
  // --- What moves and works: a lift from the ledge up to the brow, cloth on the dyers' frames, animals at rest.
  k.aside(() => {
    const cave = floors.find((f) => f.cave === 0)!, spots = [...wings, ground].flatMap((f) => [0.12, 0.3, 0.5, 0.7, 0.88].map((t) => ({ f, x: f.x0 + (f.x1 - f.x0) * t })));
    const free = (f: Floor, x: number, z: number, wide: number, deep: number): boolean => z < f.edge(x) - 0.4 && z - deep > f.rear(x) && [-wide, 0, wide].every((e) => freeOf(homes, x + e, z - deep, 0.4)) && !clear(f).some((q) => x > q[0] - wide && x < q[1] + wide);
    let lifts = 0, frames = 0, herd = 0;
    for (const { f, x } of spots) {
      if (lifts < 1 && x > f.x0 + 3 && x < f.x1 - 3) {
        const beam = f === ground && x > main.x0 + 2 && x < main.x1 - 2 ? browOf(s, cave, x) + 1.6 : f.y + k.between(17, 24), z = Math.max(s.most(x, beam - 4, 2, 6), f.rear(x)) + 2.0;
        if (beam - f.y > 10 && beam < 44 && s.wall(x, beam) > -30 && free(f, x, z + 1, 1.7, 2.2) && !hung.some((c) => c(x))) { lift(k, x, z, f.height(x, z), beam, s.wall); lifts++; continue; }
      }
      if (frames < 1 && f.x1 - f.x0 > 15) { const n = 6, z = (px: number): number => f.edge(px) - 2.2; if (x - 6 > f.x0 && x + 6 < f.x1 && [-5.5, -2.7, 0, 2.7, 5.5].every((e) => free(f, x + e, z(x + e), 0.6, 1.4))) { dyers(k, x, (px) => f.height(px, z(px)), z, n, dyes); frames++; continue; } }
      if (herd < 2) { const z = f.edge(x) - 2.6; if (free(f, x, z, 1.9, 1.2)) { beast(k, x, f.height(x, z), z, herd ? SITS : STANDS, k.between(-1.8, 1.8)); herd++; } }
    }
  });
  for (let n = 0; n < 3 && homes.length; n++) { const h = k.pick(homes); k.smokes.push({ x: k.between(h.x0 + 1, h.x1 - 1), y: h.top, z: h.front(h.x0, h.top) - 2, strong: k.between(0.5, 1) }); }
  yield;
  // --- Lines from the brow of the cave to the table.
  for (const [e, x] of [[1, k.between(8, 12)], [-1, -k.between(9, 13)]] as const) {
    const z = s.far - Math.sqrt(29.5 ** 2 - x * x); if (near(x, z)) continue;
    const post = mast(k, x, s.deck, z, k.between(7, 9.5), 0.13), at = (main.x0 + main.x1) / 2 + e * (main.x1 - main.x0) * k.between(0.12, 0.3), y = browOf(s, floors.find((f) => f.cave === 0)!, at) + 1.4, from: P3 = [at, y, s.wall(at, y) - 0.1];
    flags(k, from, post, k.between(7, 11), k.between(1.7, 2.4), dyes, 4);
  }
  Object.assign(k.circle, { x: (tx + bx) / 2, y: Math.max(s.deck + 11, 9), z: s.far * 0.55, r: 27 });
  mastTops(k, s);
  settle(k, 28);
}

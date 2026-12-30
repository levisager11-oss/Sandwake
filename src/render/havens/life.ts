// What makes a haven lived in: people, stalls under cloth, washing on lines, things at the doors, and
// the place on the landing table where whoever arrives is met.
import { BEARS_BUNDLE, BEARS_LAMP, BEARS_WATER, HOPS, INDIGO, type Kit, MADDER, mix, OCHRE, type Person, RUNS, SITS, STANDS, WALKS, WAVES, WOOD } from "./kit";
import { roomOf } from "../../inside/table";
import type { Floor } from "./caves";
import { placed } from "./gate";
import type { House } from "./house";
import { cloth, heap, jar, lantern, mast, type P3 } from "./pieces";
import type { Site } from "./site";

const DRESS = [0, 0, INDIGO, OCHRE, MADDER, 4, 5, 6, 7];

export function person(k: Kit, x: number, y: number, z: number, does: number, turn = (k.roll() - 0.5) * 2.4, to: readonly [number, number] = [x, z]): void {
  k.people.push({ x, y, z, turn, size: k.chance(0.16) ? k.between(0.66, 0.8) : k.between(0.94, 1.08), dice: k.roll(), dye: k.pick(DRESS), does, toX: to[0], toZ: to[1], bears: 0, run: [y, 0, 0, 0] });
  // Of those who are on their way somewhere, many carry something.
  if (does === WALKS) k.people[k.people.length - 1].bears = k.aside(() => k.pick([0, BEARS_WATER, BEARS_WATER, BEARS_BUNDLE]));
}
/** An animal with its load. */
export function beast(k: Kit, x: number, y: number, z: number, does: number, turn: number, to: readonly [number, number] = [x, z], run: Person["run"] = [y, 0, 0, 0]): void {
  k.beasts.push({ x, y, z, turn, size: k.between(0.92, 1.1), dice: k.roll(), dye: 0, does, toX: to[0], toZ: to[1], bears: 0, run });
}

/** The way over a bridge: from where to where, and where it is held up. */
export interface Crossing { a: P3; b: P3; props: readonly number[] }
const long = (c: Crossing): number => Math.hypot(c.b[0] - c.a[0], c.b[2] - c.a[2]);
/** Whoever is on the bridge: somebody who carries water to and fro, and those who come running when somebody
 * has landed, one with a lamp and a child or two behind. */
export function crossers(k: Kit, c: Crossing, runners: number): void {
  k.aside(() => {
    const l = long(c), ux = (c.b[0] - c.a[0]) / l, uz = (c.b[2] - c.a[2]) / l, run = (y: number): Person["run"] => [y, c.props[0], c.props[1] ?? c.props[0], l];
    const put = (does: number, bears: number, size: number, side: number, past: number, dye: number): void => {
      k.people.push({ x: c.a[0] - uz * side, y: c.a[1], z: c.a[2] + ux * side, turn: Math.atan2(ux, uz), size, dice: k.roll() * (does === RUNS ? 0.6 : 1), dye, does, toX: c.b[0] - uz * side * 2.2 + ux * past, toZ: c.b[2] + ux * side * 2.2 + uz * past, bears, run: run(c.b[1] - 0.05) });
    };
    put(WALKS, BEARS_WATER, 1, 0.42, 0, k.pick(DRESS));
    for (let i = 0; i < runners; i++) put(RUNS, i ? 0 : BEARS_LAMP, i ? k.between(0.60, 0.72) : 1.02, [-0.35, -0.65, 0.0, -0.5][i], 3.2 + 1.1 * i, i ? k.pick(DRESS) : OCHRE);
  });
}
/** Children who have been waiting at the rim of the table all day. */
export function children(k: Kit, x: number, y: number, z: number, n: number): void {
  k.aside(() => { for (let i = 0; i < n; i++) { person(k, x + i * k.between(0.8, 1.2), y, z + k.between(-0.3, 0.4), HOPS, k.between(-0.4, 0.4)); const p = k.people[k.people.length - 1]; p.size = k.between(0.60, 0.74); p.dye = k.pick([INDIGO, OCHRE, MADDER, 5]); } });
}
/** Where the sand is too steep to walk in line they have made halt: a cloth on poles, the animals round it. */
function* camp(k: Kit, s: Site, n: number, props: readonly (readonly [number, number])[]): Generator<void> {
  let least = 0.30, x = 0, z = 0;
  for (let t = 0; t < 60; t++) {
    const [px, pz] = k.aside(() => [k.between(-44, 44), k.between(0.2, 0.75) * s.far]), y = s.sand(px, pz); let steep = 0;
    for (let i = 0; i < 6; i++) { const qx = px + Math.cos(i) * 7, qz = pz + Math.sin(i) * 7, h = s.sand(qx, qz); steep = Math.max(steep, Math.abs(h - y) / 7); if (qz < s.wall(qx, h + 3) + 3) steep = 9; }
    if (Math.hypot(px, pz - s.far) > 50 && props.every((o) => Math.hypot(o[0] - px, o[1] - pz) > 9) && steep < least) { least = steep; x = px; z = pz; }
    if (t % 8 === 7) yield;
  }
  if (least >= 0.30) return;
  k.aside(() => {
    const y = s.ground(x, z), flag: Person["run"] = [y, 0, 0, -1e-3];
    stall(k, x, y, z, 3.6, 2.8, k.pick([0, OCHRE, MADDER])); k.smokes.push({ x: x + 3, y: y + 0.2, z: z + 2, strong: 0.7 });
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 1.5 - 0.6, px = x + Math.cos(a) * k.between(5, 6.5), pz = z + Math.sin(a) * k.between(4.5, 6), gy = s.ground(px, pz) - 0.05; beast(k, px, gy, pz, i % 2 ? SITS : STANDS, k.between(-3, 3), [px, pz], [gy, 0, 0, -1e-3]); }
    for (const [dx, dz, does] of [[2.6, 2.9, SITS], [-2.4, 2.2, STANDS]] as const) { const gy = s.ground(x + dx, z + dz) - 0.02; person(k, x + dx, gy, z + dz, does); k.people[k.people.length - 1].run = flag; }
  });
}
/** A line of animals on its way over the sand before the wall, somebody ahead of them. Of many ways the
 * most even one is taken, under the bridge or beside it; none if there is none. `props`: what stands in the sand. */
export function* caravan(k: Kit, s: Site, n: number, props: readonly (readonly [number, number])[]): Generator<void> {
  let best: { a: [number, number]; b: [number, number] } | null = null, least = 0.6;
  for (let t = 0; t < 60; t++) {
    const e = t % 2 ? 1 : -1, far = t < 40 ? -1 : 1, [a, b] = k.aside((): [number, number][] => [[e * (far < 0 ? -k.between(34, 54) : k.between(8, 14)), k.between(0.2, 0.72) * s.far], [e * k.between(36, 54), k.between(0.2, 0.72) * s.far]]);
    const at = (i: number): [number, number, number] => { const x = mix(a[0], b[0], i / 12), z = mix(a[1], b[1], i / 12); return [x, s.sand(x, z), z]; }, y = [at(0)[1], at(4)[1], at(8)[1], at(12)[1]];
    if (Math.hypot(b[0] - a[0], b[1] - a[1]) < n * 5.4 + 26) continue;
    // How far the sand is from the curve by which the graphics card knows it, and how steep it is.
    let off = t < 40 ? 0 : 0.2;
    for (let i = 0; i <= 12; i++) {
      const [px, py, pz] = at(i), c = i / 4, q = -y[0] * (c - 1) * (c - 2) * (c - 3) / 6 + y[1] * c * (c - 2) * (c - 3) / 2 - y[2] * c * (c - 1) * (c - 3) / 2 + y[3] * c * (c - 1) * (c - 2) / 6;
      off = Math.max(off, Math.abs(q - py), i && Math.abs(py - at(i - 1)[1]) / 8.5 > 0.34 ? 9 : 0, pz < s.wall(px, py + 2) + 6 || Math.hypot(px, pz - s.far) < 46 || props.some((o) => Math.hypot(o[0] - px, o[1] - pz) < 7.5) ? 9 : 0);
    }
    if (off < least) { least = off; best = { a, b }; }
    if (t % 6 === 5) yield;
  }
  if (!best) { yield* camp(k, s, n, props); return; }
  const way = best;
  k.aside(() => {
    const { a, b } = way, l = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / l, uz = (b[1] - a[1]) / l, phase = 0.05 + 0.9 * k.roll();
    for (let i = 0; i <= n; i++) {
      const off = (i ? 1.5 : 0) + i * 5.4, at = (t: number): [number, number, number] => { const q = mix(0, l - n * 5.4, t) + n * 5.4 - off + 1.5, x = a[0] + ux * q, z = a[1] + uz * q; return [x, s.ground(x, z) - 0.06, z]; };
      const p = at(0), e = at(1), run: Person["run"] = [at(1 / 3)[1], at(2 / 3)[1], e[1], -phase];
      if (i) beast(k, p[0], p[1], p[2], WALKS, 0, [e[0], e[2]], run); else { person(k, p[0], p[1], p[2], WALKS, 0, [e[0], e[2]]); const q = k.people[k.people.length - 1]; q.size = 1.03; q.bears = 4; q.run = run; }
    }
  });
}
/** Whether a place on a floor is free of houses. */
export const freeOf = (homes: readonly House[], x: number, z: number, room = 0.7): boolean => homes.every((h) => x < h.x0 - room || x > h.x1 + room || z > h.front(x, h.y) + room);

/** A few people on a floor, mostly near its edge, where one sees far. */
export function company(k: Kit, f: Floor, homes: readonly House[], n: number, from = f.x0 + 5, to = f.x1 - 5): void {
  for (let i = 0, t = 0; i < n && t < 40; t++) {
    const x = k.between(from, to), e = Math.min(f.edge(x), f.edge(x - 1.6), f.edge(x + 1.6)), back = Math.max(f.rear(x), f.rear(x - 1.6), f.rear(x + 1.6)), z = e - k.between(0.9, Math.min(3, Math.max(1, e - back - 1)));
    if (from >= to || z < back + 0.8 || e - back < 2.4 || !freeOf(homes, x, z)) continue;
    const what = k.roll(), y = f.height(x, z);
    if (what < 0.36) {
      const x2 = x + (k.chance(0.5) ? 1 : -1) * k.between(4, 9), z2 = f.edge(x2) - 1.3;
      if (x2 < from || x2 > to || !freeOf(homes, x2, z2) || !freeOf(homes, (x + x2) / 2, (z + z2) / 2) || Math.max(z, z2) > Math.min(f.edge((x + x2) / 2), f.edge(mix(x, x2, 0.25)), f.edge(mix(x, x2, 0.75))) - 0.6) continue;
      person(k, x, y, z, WALKS, 0, [x2, z2]);
    } else if (what < 0.5) { person(k, x, y, z, SITS); if (k.chance(0.6)) jar(k, x + 0.7, y, z + 0.1, 0.7); }
    else { person(k, x, y, z, what < 0.8 ? WAVES : STANDS); if (k.chance(0.45)) person(k, x + 0.8, y, z - 0.25, STANDS, k.between(-1.6, -0.4)); }
    i++;
  }
}

/** A cloth on four poles with goods under it. */
export function stall(k: Kit, x: number, y: number, z: number, wide: number, deep: number, dye: number): void {
  const w = wide / 2, d = deep / 2, h = k.between(2.3, 2.7), low = h - k.between(0.25, 0.6), slant = (k.roll() - 0.5) * 0.3;
  cloth(k, [x - w, y + h, z - d], [x + w, y + h + slant, z - d], [x + w * 1.06, y + low + slant, z + d], [x - w * 1.06, y + low, z + d], dye, 0.42, [0.05, 0.16], 6, 5);
  cloth(k, [x - w * 1.06, y + low, z + d], [x + w * 1.06, y + low + slant, z + d], [x + w * 1.06, y + low + slant - 0.35, z + d + 0.02], [x - w * 1.06, y + low - 0.35, z + d + 0.02], dye, 0.02, [0.03, 0.14], 6, 1);
  k.use(WOOD, 0);
  for (const a of [-1, 1]) for (const b of [-1, 1]) k.pole([[x + a * w, y - 0.1, z + b * d], [x + a * w * (b > 0 ? 1.05 : 1), y + (b > 0 ? low : h) + (a > 0 ? slant : 0) + 0.1, z + b * d]], 0.05, 4);
  heap(k, x - w * 0.4, y, z - d * 0.2, 3, 0.9); heap(k, x + w * 0.45, y, z, 3, 0.8);
  if (k.chance(0.7)) lantern(k, x + (k.roll() - 0.5) * w, y + low - 0.45, z, 0.9, 6);
}
/** Washing between two places. */
export function washing(k: Kit, a: P3, b: P3, dyes: readonly number[]): void {
  const long = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]), line = k.hang(a, b, long * 0.05, 6);
  k.use(WOOD, 0); k.rope(line, 0.018, 0.04);
  for (let at = 0.12; at < 0.86;) {
    const w = k.between(0.9, 2.2) / long, h = k.between(0.8, 1.9), p = (t: number): P3 => { const q = Math.min(t, 1); return [mix(a[0], b[0], q), mix(a[1], b[1], q) - long * 0.05 * 4 * q * (1 - q), mix(a[2], b[2], q)]; }, u = p(at), v = p(at + w);
    cloth(k, u, v, [v[0], v[1] - h, v[2]], [u[0], u[1] - h, u[2]], k.pick(dyes), 0.04, [0.01, 0.34], 3, 3);
    at += w + k.between(0.1, 0.7) / long;
  }
}
/** Where one is met on the landing table: gate posts at the bridge, lamps, a cloth for shade, somebody who waits. */
export function welcome(k: Kit, s: Site, x: number, dyes: readonly number[], fires: (x: number, z: number) => boolean): void {
  const Y = s.deck;
  const rim = (px: number): number => s.far - Math.sqrt(Math.max(0, 31 * 31 - px * px));
  for (const e of [-1, 1]) { const px = x + e * 1.9, z = rim(px) + 0.4, top = mast(k, px, Y, z, 5.2, 0.13, [e * 0.03, 0]); lantern(k, px + e * 0.05, Y + 2.7, z + 0.28, 1.5, 8, 1.4); cloth(k, [top[0] - 0.05, top[1] - 0.2, z + 0.08], [top[0] + 0.75, top[1] - 0.25, z + 0.08], [top[0] + 0.7, top[1] - 2.9, z + 0.08], [top[0] - 0.05, top[1] - 2.8, z + 0.08], k.pick(dyes), 0.02, [0.10, 0.95], 3, 5); }
  // (On the side where the gate is not, if there is one.)
  const by = k.chance(0.5) ? 1 : -1, way = roomOf(s.haven) ? placed(s).x > x ? -1 : 1 : by, sx = x + way * k.between(6, 8.5), sz = rim(sx) + 2.6;
  if (!fires(sx, sz)) { stall(k, sx, Y + 0.02, sz, 3.6, 2.5, k.pick(dyes)); person(k, sx - way * 2.6, Y + 0.02, sz + 0.9, WAVES, 0.2 * way);
    // Something is always on the boil there.
    k.smokes.push({ x: sx + way * 0.9, y: Y + 1.0, z: sz + 0.35, strong: 0.9, steam: true }); }
  // Beside it the animals that have brought what stands under it, and on the other side the children.
  k.aside(() => {
    let left = 2;
    for (const px of [sx + way * 4.6, sx + way * 8.6, x - way * 11.5, x - way * 15]) { const z = rim(px) + 1.9; if (left && Math.abs(px) < 24 && !fires(px, z)) { beast(k, px, Y + 0.02, z, left === 2 ? STANDS : SITS, way * k.between(1.2, 1.9) + (left === 2 ? 0 : 0.5)); left--; } }
  });
  { const cx = x - way * 3.6; if (!fires(cx, rim(cx) + 2)) children(k, cx - 0.9, Y + 0.02, rim(cx) + 2, 3); }
  person(k, x + 0.5, Y + 0.02, rim(x) + 2.4, WAVES, 0); person(k, x - 0.6, Y + 0.02, rim(x) + 1.6, STANDS, 0.3);
  for (const a of [-0.42, 0.40]) { const px = Math.sin(a) * 30.2, z = s.far - Math.cos(a) * 30.2; if (Math.abs(px - x) > 3.4 && !fires(px, z)) { k.use(WOOD, 0); k.pole([[px, Y - 0.2, z], [px, Y + 1.7, z]], 0.07, 5); lantern(k, px, Y + 1.9, z, 1.1, 7, 1.3); } }
}

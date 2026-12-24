// What makes a haven lived in: people, stalls under cloth, washing on lines, things at the doors, and
// the place on the landing table where whoever arrives is met.
import { INDIGO, type Kit, MADDER, mix, OCHRE, SITS, STANDS, WALKS, WAVES, WOOD } from "./kit";
import type { Floor } from "./caves";
import type { House } from "./house";
import { cloth, heap, jar, lantern, mast, type P3 } from "./pieces";
import type { Site } from "./site";

const DRESS = [0, 0, INDIGO, OCHRE, MADDER, 4, 5, 6, 7];

export function person(k: Kit, x: number, y: number, z: number, does: number, turn = (k.roll() - 0.5) * 2.4, to: readonly [number, number] = [x, z]): void {
  k.people.push({ x, y, z, turn, size: k.chance(0.16) ? k.between(0.66, 0.8) : k.between(0.94, 1.08), dice: k.roll(), dye: k.pick(DRESS), does, toX: to[0], toZ: to[1] });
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
  const way = k.chance(0.5) ? 1 : -1, sx = x + way * k.between(6, 8.5), sz = rim(sx) + 2.6;
  if (!fires(sx, sz)) { stall(k, sx, Y + 0.02, sz, 3.6, 2.5, k.pick(dyes)); person(k, sx - way * 2.6, Y + 0.02, sz + 0.9, WAVES, 0.2 * way); }
  person(k, x + 0.5, Y + 0.02, rim(x) + 2.4, WAVES, 0); person(k, x - 0.6, Y + 0.02, rim(x) + 1.6, STANDS, 0.3);
  for (const a of [-0.42, 0.40]) { const px = Math.sin(a) * 30.2, z = s.far - Math.cos(a) * 30.2; if (Math.abs(px - x) > 3.4 && !fires(px, z)) { k.use(WOOD, 0); k.pole([[px, Y - 0.2, z], [px, Y + 1.7, z]], 0.07, 5); lantern(k, px, Y + 1.9, z, 1.1, 7, 1.3); } }
}

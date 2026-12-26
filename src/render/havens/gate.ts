// The gate on the table of a haven, the head of a stair that goes down into the rock: a little whitewashed house with a dome, an arch, a door of old boards that stands open behind a cloth, and a lamp on either side.
import { GATE, gateOf } from "../../inside/table";
import { BARE, BOARD, BRASS, CLOTH, DEEP, INDIGO, IRON, type Kit, mix, WASH, WOOD } from "./kit";
import { lantern, type P3 } from "./pieces";
import type { Site } from "./site";

export function* gate(k: Kit, s: Site, dye = INDIGO): Generator<void> {
  const g = gateOf(s.haven), dx = g.at.x - s.haven.x, dz = g.at.z - s.haven.z, c = Math.cos(s.face), q = Math.sin(s.face);
  // Into the haven's own space: across the wall, and from it towards the table.
  const x0 = c * dx + q * dz, z0 = s.far - (q * dx - c * dz), turn = Math.atan2(-x0, s.far - z0), ct = Math.cos(turn), st = Math.sin(turn);
  /** To the right as one stands before it, up from the table, and towards whoever stands there. */
  const at = (u: number, y: number, n: number): P3 => [x0 + ct * u + st * n, s.deck + y, z0 - st * u + ct * n];
  /** A block with all its sides but the lowest. (A box of the kit tells wood and iron where they are; stone reads that as soot.) */
  const box = (u: number, y: number, n: number, hu: number, hy: number, hn: number, open = 1): void => {
    const side = (nu: number, nv: number, f: (a: number, b: number) => P3, shade: number): void => k.sheet(nu, nv, (a, b, p) => { const q = f(a * 2 - 1, b * 2 - 1); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = q[0] + q[2]; p.b = q[1] - s.deck; p.d = 0.75; p.open = open * shade * (0.72 + 0.28 * Math.min(1, (q[1] - s.deck) * 1.4)); });
    const many = hy > 1 ? 4 : 1; side(1, many, (a, b) => at(u + a * hu, y + b * hy, n + hn), 1); side(1, many, (a, b) => at(u - a * hu, y + b * hy, n - hn), 1); side(1, many, (a, b) => at(u + hu, y + b * hy, n - a * hn), 1); side(1, many, (a, b) => at(u - hu, y + b * hy, n + a * hn), 1); side(1, 1, (a, b) => at(u + a * hu, y + hy, n - b * hn), 1);
  };
  const W = GATE.wide, D = GATE.deep, tall = 3.05, half = 0.86, bow = 1.72, high = 0.86, mid = at(0, 0, 0);
  // A little house of whitewashed stone: three walls, a flat roof with a lip, and on it a small dome like the great one below.
  k.use(WASH, BARE, 0.5); for (const e of [-1, 1]) { box(e * (W - 0.13), tall / 2 - 0.2, 0, 0.13, tall / 2 + 0.2, D); box(e * (half + (W - half) / 2), tall / 2 - 0.2, D - 0.14, (W - half) / 2, tall / 2 + 0.2, 0.14); }
  box(0, tall / 2 - 0.2, -D + 0.13, W, tall / 2 + 0.2, 0.13); box(0, tall + 0.10, 0, W + 0.14, 0.10, D + 0.14); box(0, tall + 0.30, 0, W - 0.02, 0.12, D - 0.02); yield;
  k.turned(mid[0], s.deck + tall + 0.40, mid[2], [[1.42, 0], [1.40, 0.20], [1.26, 0.56], [0.98, 0.90], [0.60, 1.13], [0.20, 1.23], [0.001, 1.24]], 14, 0.95);
  k.use(IRON, BRASS); { const top = s.deck + tall + 1.62; k.pole([[mid[0], top, mid[2]], [mid[0], top + 0.55, mid[2]]], 0.022, 4); k.turned(mid[0], top + 0.22, mid[2], [[0.01, 0], [0.09, 0.09], [0.01, 0.18]], 6); }
  // The arch between them: its face, and what one sees of it from below.
  k.use(WASH, BARE, 0.5);
  const face = (n: number, out: boolean): void => k.sheet(12, 1, (u, v, p) => { const a = Math.PI * (out ? 1 - u : u), r = at(mix(Math.cos(a) * half, Math.cos(a) * half, v), mix(bow + Math.sin(a) * high, tall, v), n); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = r[0]; p.b = r[1] - s.deck; p.d = 0.75; });
  face(D, true); k.sheet(12, 1, (u, v, p) => { const a = Math.PI * (1 - u), r = at(Math.cos(a) * half, bow + Math.sin(a) * high, mix(D - 0.28, D, v)); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = u * 3; p.b = 1.5 + v; p.d = 0.6; p.open = 0.6; }); yield;
  // Inside it is dark: a lamp hangs over the head of the stair, and one does not see how far down it goes.
  k.use(DEEP, 0); const dark = (nu: number, f: (a: number, b: number) => P3): void => k.sheet(nu, 3, (a, b, p) => { const q = f(a * 2 - 1, b); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.open = 0.05 + 0.10 * b * b; });
  dark(1, (a, b) => at(a * (W - 0.27), 0.05 + b * tall, -D + 0.28)); for (const e of [-1, 1]) dark(1, (a, b) => at(e * (W - 0.28), 0.05 + b * tall, -e * a * (D - 0.29))); dark(1, (a, b) => at(a * (W - 0.27), 0.06, mix(D - 0.45, -D + 0.28, b))); dark(1, (a, b) => at(a * (W - 0.27), tall - 0.02, mix(-D + 0.28, D - 0.29, b)));
  k.use(WOOD, 0); k.pole([at(0.32, tall, -0.5), at(0.32, 2.35, -0.5)], 0.012, 3); { const p = at(0.32, 2.15, -0.5); lantern(k, p[0], p[1], p[2], 1.1, 5); }
  // A leaf of old boards stands open; before it hangs a cloth, drawn half aside.
  k.use(BOARD, 0); { const p = at(-half + 0.05, 1.22, D - 0.62); k.box(p[0], p[1], p[2], 0.035, 1.20, 0.44, turn + 0.12); }
  k.use(WOOD, 0); k.pole([at(-half - 0.16, 2.52, D + 0.07), at(half + 0.16, 2.52, D + 0.07)], 0.03, 5);
  k.use(CLOTH, dye); k.sheet(10, 6, (u, v, p) => { const low = 1 - v, wide = half * (1.02 - 0.42 * Math.sin(Math.PI * Math.min(1, low * 1.35)) * (low < 0.74 ? 1 : 0.9)), r = at(half + 0.06 - (1 - u) * wide, mix(0.10, 2.52, v), D + 0.08 + 0.05 * Math.sin(u * 17) * (0.4 + low)); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = u * 1.1; p.b = v * 2.6; p.c = 0.22 * low; p.d = 0.4; p.open = 0.85; }); yield;
  for (const e of [-1, 1]) { k.use(IRON, 0); k.pole([at(e * (half + 0.48), 2.42, D), at(e * (half + 0.48), 2.50, D + 0.26)], 0.018, 4); const p = at(e * (half + 0.48), 2.28, D + 0.26); lantern(k, p[0], p[1], p[2], 1.2, 7, 0.8); }
}

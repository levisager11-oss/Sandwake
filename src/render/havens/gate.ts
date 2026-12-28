// The gate on the table of a haven, the head of a stair that goes down into the rock: a little whitewashed house with a dome, an arch of cut stone, a cloth drawn aside in it, and a lamp on either side. This is how one sees it from afar, as a part
// of the haven; whoever stands before it sees a finer one in its place, which has the same outlines (doorway.ts).
import { GATE, gateOf } from "../../inside/table";
import type { Haven } from "../../world/havens";
import { BOW, clothAt, HALF, LAMPS, ROD, SILL, TALL, THICK } from "./doorway";
import { BARE, BRASS, CLAY, CLOTH, DRESSED, INDIGO, IRON, type Kit, LINEN, MADDER, mix, PALE, ROOM, SAND, STAIR, UNLIT, WASH } from "./kit";
import { lantern, type P3 } from "./pieces";
import type { Site } from "./site";

/** Where it stands in the haven's own space, and how it is turned there. */
export function placed(s: Site): { x: number; z: number; turn: number } { const g = gateOf(s.haven), dx = g.at.x - s.haven.x, dz = g.at.z - s.haven.z, c = Math.cos(s.face), q = Math.sin(s.face), x = c * dx + q * dz, z = s.far - (q * dx - c * dz); return { x, z, turn: Math.atan2(-x, s.far - z) }; }
/** Between its two lamps, in the haven's own space: from there on it grows bright when a friend is inside (see `CALLS_GLSL`). */
export function lampsOf(s: Site): P3 { const { x, z, turn } = placed(s), n = GATE.deep + 0.25; return [x + Math.sin(turn) * n, s.deck + LAMPS.y, z + Math.cos(turn) * n]; }
/** What its arch is cut from: the stone of the land it stands in. */
export const stoneOf = (h: Haven): P3 => h.land === "salt" ? [0.560, 0.535, 0.490] : h.land === "coast" ? [0.540, 0.505, 0.435] : h.land === "black" ? [0.118, 0.110, 0.108] : h.land === "canyon" ? [0.545, 0.365, 0.258] : [0.500, 0.418, 0.322];
/** Whether somebody or something would stand in the way there, for all who are placed on the table later (`x`, `z` in the haven's own space). */
export function before(s: Site): (x: number, z: number, room?: number) => boolean {
  const { x: x0, z: z0, turn } = placed(s), c = Math.cos(turn), q = Math.sin(turn); return (x, z, room = 1.0) => { const a = c * (x - x0) - q * (z - z0), n = q * (x - x0) + c * (z - z0); return Math.abs(a) < GATE.wide + room && n > -GATE.deep - room && n < GATE.deep + 5.0 + room; };
}
export function* gate(k: Kit, s: Site, dye = MADDER): Generator<void> {
  const { x: x0, z: z0, turn } = placed(s), ct = Math.cos(turn), st = Math.sin(turn), old = s.haven.temper === "left";
  /** To the right as one stands before it, up from the table, and towards whoever stands there. */
  const at = (u: number, y: number, n: number): P3 => [x0 + ct * u + st * n, s.deck + y, z0 - st * u + ct * n];
  /** A block with all its sides but the lowest. (A box of the kit tells wood and iron where they are; stone reads that as soot.) */
  const box = (u: number, y: number, n: number, hu: number, hy: number, hn: number, open = 1): void => {
    const side = (nu: number, nv: number, f: (a: number, b: number) => P3, shade: number): void => k.sheet(nu, nv, (a, b, p) => { const q = f(a * 2 - 1, b * 2 - 1); p.x = q[0]; p.y = q[1]; p.z = q[2]; p.a = q[0] + q[2]; p.b = q[1] - s.deck; p.d = 1.05; p.open = open * shade * (0.72 + 0.28 * Math.min(1, (q[1] - s.deck) * 1.4)); });
    const many = hy > 1 ? 4 : 1; side(1, many, (a, b) => at(u + a * hu, y + b * hy, n + hn), 1); side(1, many, (a, b) => at(u - a * hu, y + b * hy, n - hn), 1); side(1, many, (a, b) => at(u + hu, y + b * hy, n - a * hn), 1); side(1, many, (a, b) => at(u - hu, y + b * hy, n + a * hn), 1); side(1, 1, (a, b) => at(u + a * hu, y + hy, n - b * hn), 1);
  };
  const W = GATE.wide, D = GATE.deep, mid = at(0, 0, 0), top = TALL - 0.02;
  // A little house of whitewashed stone: three walls, a flat roof with a lip, and on it a small dome like the great one below.
  k.use(WASH, BARE, 0.5); for (const e of [-1, 1]) { box(e * (W - 0.13), top / 2 - 0.2, 0, 0.13, top / 2 + 0.2, D); box(e * (HALF + (W - HALF) / 2), top / 2 - 0.2, D - 0.14, (W - HALF) / 2, top / 2 + 0.2, 0.14); }
  box(0, top / 2 - 0.2, -D + 0.13, W, top / 2 + 0.2, 0.13); box(0, 3.34, 0, W - 0.045, 0.095, D - 0.045); k.use(DRESSED, 0, 0.42); box(0, 3.16, 0, W + 0.14, 0.085, D + 0.14); k.use(WASH, BARE, 0.5); yield;
  k.sheet(16, 6, (u, v, p) => { const a = -u * Math.PI * 2, t = v * Math.PI / 2, r = Math.max(0.001, 1.42 * Math.cos(t) ** 0.92); p.x = mid[0] + Math.cos(a) * r; p.y = s.deck + 3.42 + 1.20 * Math.sin(t) ** 1.02; p.z = mid[2] + Math.sin(a) * r; p.a = 9; p.b = 2 + v; p.d = 1.05; p.open = 0.85; }, true);
  k.use(IRON, BRASS); { const y = s.deck + 4.60; k.pole([[mid[0], y, mid[2]], [mid[0], y + 0.64, mid[2]]], 0.022, 4); k.turned(mid[0], y + 0.19, mid[2], [[0.01, 0], [0.094, 0.11], [0.01, 0.22]], 6); }
  // The arch: the wall over it, the ring of its stones, and what one sees of them from below.
  const bend = (r: number, a: number): [number, number] => [Math.cos(a) * r, BOW + Math.sin(a) * r];
  k.use(WASH, BARE, 0.5); k.sheet(14, 1, (u, v, p) => { const a = Math.PI * (1 - u), [x, y] = bend(HALF, a), r = at(x, mix(y, top, v), D); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = r[0]; p.b = r[1] - s.deck; p.d = 1.05; });
  // (Down one side, round and up the other: so it is one strip.)
  const ring = (u: number, r: number): [number, number] => { const q = u * 18; return q < 2 ? [-r, mix(SILL, BOW, q / 2)] : q > 16 ? [r, mix(BOW, SILL, (q - 16) / 2)] : bend(r, Math.PI * (1 - (q - 2) / 14)); };
  k.use(DRESSED, 0, 0.2); k.sheet(18, 1, (u, v, p) => { const [x, y] = ring(u, HALF + 0.30 * v), r = at(x, y, D + 0.025); p.x = r[0]; p.y = r[1]; p.z = r[2]; }); k.sheet(18, 1, (u, v, p) => { const [x, y] = ring(u, HALF), r = at(x, y, mix(D - THICK, D + 0.025, v)); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.open = 0.6; }); yield;
  // Behind it a stair goes down into the rock. (Where nobody lives no lamp burns down there.)
  k.use(ROOM, old ? UNLIT : STAIR, 0.3); { const f = k.points; for (const [u, y] of [[-HALF - 0.1, 0.02], [HALF + 0.1, 0.02], [HALF + 0.1, BOW + HALF + 0.1], [-HALF - 0.1, BOW + HALF + 0.1]]) { const p = at(u, y, ROD.n - 0.06); k.point(p[0], p[1], p[2], st, 0, ct, u, y, HALF + 0.12, BOW + HALF + 0.12, 1); } k.quad(f, f + 1, f + 2, f + 3); }
  k.use(PALE, 0, 0.5); box(0, 0.02, D + 0.09, HALF + 0.34, 0.10, 0.41);
  // The cloth in it: whole, and drawn aside; or a few bleached rags. (Dice that give it no bands: those of the finer one are elsewhere.)
  k.torn = old ? 1 : 0; k.use(CLOTH, old ? LINEN : s.haven.temper === "cold" ? INDIGO : dye, 0.51); k.sheet(8, 7, (u, v, p) => { const y = mix(old ? 1.05 + 0.30 * Math.sin(u * 23) : 0.14, ROD.y, v), [l, q] = clothAt(y, old), r = at(mix(l, q, u), y, ROD.n + 0.03 * Math.sin(u * 17)); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = u * 1.7; p.b = v * 2.5 + (old ? 3 : 0); p.c = 0.03 * (1 - v); p.d = 0.4; p.open = 0.6; }); k.torn = 0; yield;
  for (const e of [-1, 1]) {
    const x = e * LAMPS.u; k.use(IRON, 0); k.pole([at(x, LAMPS.y + 0.34, D), at(x, LAMPS.y + 0.49, LAMPS.n)], 0.012, 4); const p = at(x, LAMPS.y + 0.02, LAMPS.n);
    if (!old) lantern(k, p[0], p[1], p[2], 0.5, 7, 1); else if (e < 0) { k.use(CLAY, 0, 0.8); k.turned(p[0], p[1] - 0.22, p[2], [[0.034, 0], [0.105, 0.18], [0.088, 0.32], [0.034, 0.46]], 6); }
  }
  if (old) { k.use(SAND, 0); k.sheet(4, 3, (u, v, p) => { const r = at(mix(-1.2, 0.3, u), [-0.05, 0.10, 0.30, 0.34][Math.round(v * 3)] * (1 - 0.8 * u) - (v < 0.1 ? 0 : 0.02), mix(D + 0.95, D - 0.3, v)); p.x = r[0]; p.y = r[1]; p.z = r[2]; p.a = p.b = 9; }); }
}

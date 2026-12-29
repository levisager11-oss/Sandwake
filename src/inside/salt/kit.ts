// What the rooms beside the white house have in common: walls of salt blocks, a vault, a door like all others; cones of salt, crystals.
import { clamp, mix, TAU, WORN, type P3, type Room, type Stuff, type Surface } from "../form";
import { behind, DOOR } from "../dunes/door";
import { of, type Make } from "../things";
import { BLOCK, CRUST, CUT, salted, SMOOTH, VAULT } from "./hall";

export { behind, DOOR, salted };
/** Grown crystals: faces that flash (salt.glsl.ts draws whatever is as smooth as this with flat faces and sparks). */
export const CRYSTAL: Stuff = of(WORN, [0.88, 0.90, 0.90], 0.25, 0.60), ROSY: P3 = [0.80, 0.52, 0.42];
export const BEYOND: NonNullable<Room["beyond"]> = [behind((x, y, z) => [x, y, z], 12.95, 1, 0.22)];
/** Four walls with the door in the first, and a barrel vault from the door to the back: half as wide, from z0 to z1, how high the walls are and how much the vault rises. `skip`: that wall one builds oneself. */
export function shellOf(m: Make, w: number, z0: number, z1: number, wall: number, rise: number, skip: readonly ("east" | "west" | "back")[] = [], plaster: Stuff = BLOCK): void {
  const long = z1 - z0; m.level("floor", CRUST, -w, w, z0, z1, 0, true, 0.8); m.level("threshold", CRUST, -0.95, 0.95, 13.2, z0, 0, true); m.wall("door wall", plaster, [-w, 0, z0], [w, 0, z0], wall, { ...DOOR, deep: 0.78, band: 0.20 });
  if (!skip.includes("back")) m.wall("back wall", plaster, [w, 0, z1], [-w, 0, z1], wall); if (!skip.includes("east")) m.wall("east wall", plaster, [w, 0, z0], [w, 0, z1], wall); if (!skip.includes("west")) m.wall("west wall", plaster, [-w, 0, z1], [-w, 0, z0], wall);
  for (const [name, z, dx] of [["door lune", z0, 1], ["back lune", z1, -1]] as const) m.add(name, plaster, 20, 4, (u, v) => { const x = -dx * w * Math.cos(Math.PI * u); return [x, wall + v * rise * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)), z]; }, (p) => [p[0], p[1]]);
  for (let k = 0; k < 3; k++) m.add("vault " + k, VAULT, 18, 4, (u, v) => { const a = Math.PI * u; return [-w * Math.cos(a), wall + rise * Math.sin(a), mix(z0, z1, (k + v) / 3)]; }, (_, u, v) => [(k + v) * long / 3, u * 7.2]);
}
/** The hole in such a vault over the place x, z: where it is and which way it looks. */
export const inVault = (x: number, z: number, w: number, wall: number, rise: number): { at: P3; n: P3 } => { const y = wall + rise * Math.sqrt(1 - (x / w) ** 2), n: P3 = [x / w ** 2, (y - wall) / rise ** 2, 0], l = Math.hypot(...n); return { at: [x, y, z], n: [n[0] / l, n[1] / l, 0] }; };
export const cone = (m: Make, name: string, x: number, y: number, z: number, s: number): void => m.turned(name, CUT, x, y, z, [[0.205 * s, 0], [0.200 * s, 0.05 * s], [0.115 * s, 0.34 * s], [0.040 * s, 0.56 * s], [0.004, 0.60 * s]], { round: 12, fine: 1 });
/** Many small crystals in one piece: where each sits, how large it is and how it is turned. Four faces up and four down (or `cubes`, as salt grows in still brine); they lie one behind the other along v, and between two of them the piece has no width. */
export function crystals(m: Make, name: string, list: readonly { at: P3; r: number; way: P3; spin: number }[], stuff: Stuff = CRYSTAL, cubes = false): void {
  const rows: (P3 | P3[])[] = [];
  for (const { at, r, way, spin } of list) {
    const l = Math.hypot(...way), w: P3 = [way[0] / l, way[1] / l, way[2] / l], q: P3 = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0], e0: P3 = [q[1] * w[2] - q[2] * w[1], q[2] * w[0] - q[0] * w[2], q[0] * w[1] - q[1] * w[0]], k = r / Math.hypot(...e0), e: P3 = [e0[0] * k, e0[1] * k, e0[2] * k], f: P3 = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]], on = (h: number): P3 => [at[0] + w[0] * h * r, at[1] + w[1] * h * r, at[2] + w[2] * h * r], mid = on(0.35);
    if (cubes) { const flat = (h: number): P3[] => { const o = on(h); return [0, 1, 2, 3, 4].map((i): P3 => { const a = spin + TAU * (i % 4) / 4, c = Math.cos(a), s = Math.sin(a); return [o[0] + e[0] * c + f[0] * s, o[1] + e[1] * c + f[1] * s, o[2] + e[2] * c + f[2] * s]; }); }; rows.push(on(-0.70), flat(-0.70), flat(0.70), on(0.70)); continue; }
    rows.push(on(-0.55), [0, 1, 2, 3, 4].map((i): P3 => { const a = spin + TAU * (i % 4) / 4, c = Math.cos(a), s = Math.sin(a); return [mid[0] + e[0] * c + f[0] * s, mid[1] + e[1] * c + f[1] * s, mid[2] + e[2] * c + f[2] * s]; }), on(1.25));
  }
  strung(m, name, stuff, rows, 4);
}
/** Rings and single points one behind the other along v, as one piece. */
function strung(m: Make, name: string, stuff: Stuff, rows: readonly (P3 | P3[])[], round: number): void {
  const last = rows.length - 1, on = (j: number, u: number): P3 => { const row = rows[j]; if (typeof row[0] === "number") return row as P3; const ring = row as P3[], k = clamp(u, 0, 1) * round, i = Math.min(round - 1, Math.floor(k + 1e-6)), g = Math.max(0, k - i), a = ring[i], b = ring[i + 1]; return [mix(a[0], b[0], g), mix(a[1], b[1], g), mix(a[2], b[2], g)]; };
  if (last > 0) m.loose(name, stuff, round, last, (u, v) => { const k = clamp(v, 0, 1) * last, j = Math.min(last - 1, Math.floor(k + 1e-6)), g = Math.max(0, k - j), a = on(j, u); if (g < 1e-6) return a; const b = on(j + 1, u); return [mix(a[0], b[0], g), mix(a[1], b[1], g), mix(a[2], b[2], g)]; }, (p, u) => [u * 0.25, p[1] + p[0]]);
}
/** Many bent rods in one piece (twigs, and the crust round them): the points each goes through, how thick it is there, and by how much it swells and shrinks round and along (`lumps`). They lie one behind the other along v; between the end of one and the beginning of the next the piece has no width. */
export function rods(m: Make, name: string, stuff: Stuff, list: readonly { way: readonly P3[]; thick(t: number): number; lumps: number; seed: number }[], round = 6): void {
  const rows: (P3 | P3[])[] = [];
  for (const { way, thick, lumps, seed } of list) {
    const n = way.length - 1; let side: P3 = [1, 0, 0]; rows.push(way[0]);
    for (let i = 0; i <= n; i++) {
      const a = way[Math.max(0, i - 1)], b = way[Math.min(n, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]) || 1, d: P3 = [(b[0] - a[0]) / l, (b[1] - a[1]) / l, (b[2] - a[2]) / l]; if (!i && Math.abs(d[0]) > 0.8) side = [0, 1, 0];
      // (The side it has had so far, turned as little as it must.)
      const k = side[0] * d[0] + side[1] * d[1] + side[2] * d[2], e: P3 = [side[0] - k * d[0], side[1] - k * d[1], side[2] - k * d[2]], q = Math.hypot(...e) || 1; side = [e[0] / q, e[1] / q, e[2] / q]; const f: P3 = [d[1] * side[2] - d[2] * side[1], d[2] * side[0] - d[0] * side[2], d[0] * side[1] - d[1] * side[0]];
      rows.push(Array.from({ length: round + 1 }, (_, j) => { const u = j % round, o = TAU * (u + 0.5 * (i % 2)) / round, wild = Math.sin((i * 57 + u * 131 + seed * 17) * 12.9898) * 43758.5453, r = thick(i / n) * (1 + lumps * (2 * (wild - Math.floor(wild)) - 1)), c = Math.cos(o) * r, s = Math.sin(o) * r; return [way[i][0] + side[0] * c + f[0] * s, way[i][1] + side[1] * c + f[1] * s, way[i][2] + side[2] * c + f[2] * s] as P3; }));
    }
    rows.push(way[n]);
  }
  strung(m, name, stuff, rows, round);
}
/** The same numbers every time. */
export const dicer = (seed: number): (() => number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export { BLOCK, CRUST, CUT, SMOOTH, VAULT }; export type { Surface };

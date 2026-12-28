// What the rooms beside the white house have in common: walls of salt blocks, a vault, a door like all others; cones of salt, crystals.
import { clamp, mix, TAU, WORN, type P3, type Room, type Stuff, type Surface } from "../form";
import { behind, DOOR } from "../dunes/door";
import { of, type Make } from "../things";
import { BLOCK, CRUST, CUT, SMOOTH, VAULT } from "./hall";

export { behind, DOOR };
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
/** Many small crystals in one piece: where each sits, how large it is and how it is turned. (Between two of them the piece has no width.) */
export function crystals(m: Make, name: string, list: readonly { at: P3; r: number; way: P3; spin: number }[], stuff: Stuff = CRYSTAL): void {
  const C = 7, SIDES = 4, n = list.length; if (!n) return; m.loose(name, stuff, n * C, 2, (u, v) => {
    const c = Math.min(n * C, Math.round(u * n * C * 1000) / 1000), k = Math.min(n - 1, Math.floor(c / C)), i = clamp(c - k * C - 1, 0, SIDES), { at, r, way, spin } = list[k], l = Math.hypot(...way), w: P3 = [way[0] / l, way[1] / l, way[2] / l], q: P3 = Math.abs(w[1]) < 0.8 ? [0, 1, 0] : [1, 0, 0];
    let e: P3 = [q[1] * w[2] - q[2] * w[1], q[2] * w[0] - q[0] * w[2], q[0] * w[1] - q[1] * w[0]]; const el = Math.hypot(...e); e = [e[0] / el, e[1] / el, e[2] / el]; const f: P3 = [w[1] * e[2] - w[2] * e[1], w[2] * e[0] - w[0] * e[2], w[0] * e[1] - w[1] * e[0]], flat = c - k * C < 1 || c - k * C > SIDES + 1, a = spin - TAU * i / SIDES, h = v < 0.5 ? mix(-0.55, 0.35, v * 2) : mix(0.35, 1.25, v * 2 - 1), s = flat ? 0 : v < 0.5 ? v * 2 : 2 - v * 2, x = Math.cos(a) * s * r, y = Math.sin(a) * s * r, hh = flat ? -0.55 : h;
    return [at[0] + e[0] * x + f[0] * y + w[0] * hh * r, at[1] + e[1] * x + f[1] * y + w[1] * hh * r, at[2] + e[2] * x + f[2] * y + w[2] * hh * r];
  });
}
/** The same numbers every time. */
export const dicer = (seed: number): (() => number) => { let s = seed; return () => (s = (s * 16807) % 2147483647) / 2147483647; };
export { BLOCK, CRUST, CUT, SMOOTH, VAULT }; export type { Surface };

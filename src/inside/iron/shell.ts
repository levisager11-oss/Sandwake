// What all rooms beside the casting hall have in common: a vault of sooty brick over walls of black blocks, a floor of worn flags, and the door to the hall, in the direction of -z (DOORWAY in inside/house.ts).
import { behind, DOOR } from "../dunes/door";
import { arch, COURSES, mix, smooth, WORN, type Lamp, type Opening, type P3, type Room, type Stuff } from "../form";
import { of, POT } from "../things";
import { BRICKS, finish, LAVA, SLAG, WASHED, type Kit } from "./kit";

/** Flags of lava, worn hollow; plaster gone brown with smoke; clay and glaze as people have them here; soot. */
export const FLAGS = of(WORN, [0.305, 0.272, 0.245], 0.9, 0.12), LIME: Stuff = { skin: 1, size: 1.3, tint: [0.42, 0.355, 0.285], shine: 0.03, rough: 0.55 }, BROWN: Stuff = { skin: 1, size: 0.8, tint: [0.34, 0.215, 0.145], shine: 0.14, rough: 0.28 }, GLAZE: Stuff = { skin: 1, size: 0.9, tint: [0.055, 0.115, 0.150], shine: 0.65, rough: 0.12 }, BLACKED = of(COURSES, [0.125, 0.100, 0.086], 1.1, 0.05), TWINE: Stuff = { skin: 2, size: 0.4, tint: [0.40, 0.29, 0.16], shine: 0.02, rough: 1.2 };
export interface Shell { w: number; z1: number; wall: number; rise: number; /** So many pieces has its vault. */ bays: number; floor?: Stuff; back?: boolean; high?: number; /** Where people lean and pass by: how much is left there of the wash on its walls (0 to 1). */ rubbed?: (p: P3) => number }
export const Z0 = 14;
export function shell(k: Kit, { w, z1, wall, rise, bays, floor = FLAGS, back = true, rubbed = () => 1 }: Shell): NonNullable<Room["beyond"]> {
  // (Lime goes over the black stone as high as an arm reaches, so that one sees something; at the door every shoulder takes a little of it along.)
  const long = z1 - Z0, from = k.surfaces.length, left = (p: P3): number => mix(0.40, 1, Math.min(rubbed(p), smooth(0.55, 2.1, Math.hypot(p[0], (p[2] - Z0) * 1.4, Math.max(0, p[1] - 1.7))))); k.level("floor", floor, -w, w, Z0, z1, 0, true, 1.1); k.level("threshold", SLAG, -0.95, 0.95, 13.2, Z0, 0, true);
  k.wall("door wall", WASHED, [-w, 0, Z0], [w, 0, Z0], wall, { ...DOOR, deep: 0.78 }); k.frame("door frame", BRICKS, (x, y, o) => [x, y, Z0 + o], arch(DOOR.half, DOOR.high, DOOR.tip), 0.24, 0.05); k.wall("east wall", WASHED, [w, 0, Z0], [w, 0, z1], wall); k.wall("west wall", WASHED, [-w, 0, z1], [-w, 0, Z0], wall); if (back) k.wall("back wall", WASHED, [w, 0, z1], [-w, 0, z1], wall); for (const s of k.surfaces.slice(from)) if (s.stuff === WASHED) s.soiled = left;
  const lune = (name: string, z: number, dx: number): void => k.add(name, BRICKS, 18, 3, (u, v) => { const x = -dx * w * Math.cos(Math.PI * u); return [x, wall + v * rise * Math.sqrt(Math.max(0, 1 - (x / w) ** 2)), z]; }, (p) => [p[0], p[1]]); lune("door lune", Z0, 1); if (back) lune("back lune", z1, -1);
  for (let i = 0; i < bays; i++) { k.add("vault " + i, BRICKS, 18, 3, (u, v) => { const a = Math.PI * u; return [-w * Math.cos(a), wall + rise * Math.sin(a), mix(Z0, z1, (i + v) / bays)]; }, (_, u, v) => [(i + v) * long / bays, u * (w * 2 + rise * 1.3)]); }
  // (Ribs carry it, and a ledge runs along both walls.)
  for (let i = 0; i <= bays; i++) { const z = mix(Z0, z1, i / bays), half = i === 0 || i === bays ? 0.11 : 0.15, z0 = Math.max(Z0, z - half), z2 = Math.min(z1, z + half); k.net("rib " + i, BRICKS, ([[z0, 0], [z0, 0.13], [z2, 0.13], [z2, 0]] as const).map(([q, d]) => Array.from({ length: 19 }, (_, n): P3 => { const a = Math.PI * n / 18; return [-(w - d) * Math.cos(a), wall + (rise - d) * Math.sin(a), q]; })), (_, u, v) => [v * 0.56, u * (w * 2 + rise * 1.3)], { spread: [7, 0.9] }); }
  for (const e of [-1, 1]) k.along("ledge " + e, { ...LAVA, size: 0 }, (t) => ({ x: e * w, z: e < 0 ? mix(z1, Z0, t) : mix(Z0, z1, t), dx: 0, dz: e, s: t * long }), 6, [[-0.02, wall - 0.16], [0.05, wall - 0.13], [0.09, wall - 0.05], [0.09, wall + 0.02], [-0.03, wall + 0.05]], { spread: [long, 0.5] });
  return [behind((x, y, z) => [x, y, z], 12.95, 1, 0.22)];
}
/** An oil lamp of black iron: standing somewhere, or hung up (`hangs` metres of chain). */
export function lamp(k: Kit, [x, y, z]: P3, bright: number, hangs = 0): void {
  k.lamps.push({ at: [x, y, z], size: 0.05, light: [bright, 0.62 * bright, 0.31 * bright] }); const n = k.lamps.length; k.turned("lamp " + n, { ...POT, tint: [0.12, 0.078, 0.045] }, x, y - 0.17, z, hangs ? [[0.012, 0], [0.055, 0.030], [0.104, 0.085], [0.098, 0.122], [0.074, 0.146], [0.086, 0.157]] : [[0.085, 0], [0.080, 0.010], [0.030, 0.034], [0.055, 0.080], [0.085, 0.118], [0.080, 0.140], [0.062, 0.152]], { round: 16, fine: 1 }); if (hangs) k.chains("chain " + n, [[[x, y - 0.04, z], [x, y + hangs, z]]], 0.018);
}
/** Puts a room together that has been furnished. */
export function room(name: string, k: Kit, openings: Opening[], beyond: Room["beyond"], more: Pick<Room, "solid" | "eyes" | "burn" | "probes"> & Partial<Room>): Room { const lamps: Lamp[] = k.lamps; finish(k.surfaces); return { name, beyond, surfaces: k.surfaces, lamps, openings, floor: () => 0, gate: { x: 0, z: 14.6, yaw: Math.PI }, side: 512, ...more }; }

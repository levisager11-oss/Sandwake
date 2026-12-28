// A room behind one of the doors of the hanging village: cut into the rock, on the second floor. Its door lies in the direction of -z, as all of them do (dunes/door.ts); its floor is as high up as the gallery before it.
import { behind, DOOR } from "../dunes/door";
import { mix, onFloor, type Lamp, type Opening, type P3, type Room, type Stuff, type Surface } from "../form";
import { maker, type Make } from "../things";
import { BOARDS, DARK, HEWN, kit, TRUNK, upright, beam, type Kit, type Place, type Way } from "./kit";
import { L2 } from "./plan";

export interface Cell { surfaces: Surface[]; lamps: Lamp[]; openings: Opening[]; m: Make; k: Kit; /** Its walls, x to the right as one looks at them. */ east: Place; west: Place; back: Place; beyond: NonNullable<Room["beyond"]> }
/** Half its width, from z to z, how high its walls are; what they are made of; openings in them. */
export function cell(w: number, z0: number, z1: number, high: number, stuff: Stuff, more: { out?: number; east?: readonly Way[]; west?: readonly Way[]; back?: readonly Way[]; floor?: Stuff; along?: "x" | "z"; /** There are round holes in its end wall. */ pierced?: boolean } = {}): Cell {
  const surfaces: Surface[] = [], lamps: Lamp[] = [], openings: Opening[] = [], m = maker(surfaces, lamps), k = kit(surfaces, m), F = L2, top = F + high + 0.5, out = more.out ?? 0.10, opts = { out, stuff, step: 0.75, rows: 0.9 };
  const front: Place = (x, y, o) => [x, y, z0 + o], back: Place = (x, y, o) => [-x, y, z1 - o], east: Place = (x, y, o) => [w - o, y, x], west: Place = (x, y, o) => [-w + o, y, -x];
  k.rock("door wall", front, -w - 0.1, w + 0.1, F - 0.1, top, { ...opts, doors: [{ x: 0, y: F, half: DOOR.half, tall: DOOR.high, tip: DOOR.tip, deep: 0.78, wide: 1.25, high: 2.55, way: HEWN }] });
  k.rock(more.pierced ? "vault back" : "back wall", back, -w - 0.1, w + 0.1, F - 0.1, top, { ...opts, doors: more.back ?? [] }); k.rock("east wall", east, z0 - 0.1, z1 + 0.1, F - 0.1, top, { ...opts, doors: more.east ?? [] }); k.rock("west wall", west, -z1 - 0.1, -z0 + 0.1, F - 0.1, top, { ...opts, doors: more.west ?? [] });
  const floor = more.floor ?? BOARDS, lay: Surface["lay"] = more.along === "z" ? (p) => [p[2], p[0]] : onFloor; m.add("floor", floor, 8, 8, (u, v) => [mix(-w, w, u), F, mix(z1, z0, v)], lay); m.add("threshold", BOARDS, 2, 1, (u, v) => [mix(-0.95, 0.95, u), F, mix(z0, 13.2, v)], onFloor);
  return { surfaces, lamps, openings, m, k, east, west, back, beyond: [behind((x, y, z) => [x, F + y, z], 12.95, 1, 0.22)] };
}
/** A ceiling of trunks with boards on them. */
export function ceiling({ m, k }: Cell, w: number, z0: number, z1: number, high: number, beams: readonly number[]): void {
  const y = L2 + high; m.add("ceiling", { ...BOARDS, tint: [0.40, 0.30, 0.21] }, 6, 6, (u, v) => [mix(-w, w, u), y, mix(z0, z1, v)], (p) => [p[2], p[0]]); k.logs("ceiling beams", TRUNK, beams.map((z, i) => [[[-w - 0.1, y - 0.10, z + 0.03 * Math.sin(i * 3)], [0, y - 0.13, z], [w + 0.1, y - 0.09, z - 0.03 * Math.sin(i * 5)]], 0.12, 0.105] as const), { round: 9, step: 1.5 });
}
/** Boards on two feet or on brackets: a shelf, a bench, a table. */
export const board = (x: number, y: number, z: number, hx: number, hz: number, thick = 0.045): ReturnType<typeof upright> => upright(x, y - thick, z, hx, thick, hz);
export { beam, DARK, upright, type P3 };

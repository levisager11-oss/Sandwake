// What one hears in a house, and from where: the fire, the well, the wheel, the draught behind the last sail. No sound in it, only how far each is and on which side.
import { HEARTH } from "./dunes/hearth";
import { LOFT } from "./dunes/loft";
import { REST } from "./dunes/rest";
import type { House } from "./house";

export interface Ears { x: number; y: number; z: number; yaw: number }
export interface Heard { kind: "fire" | "well" | "wheel" | "draught" | "bubbling" | "sleeper"; far: number; side: number; much: number }
/** How far it is from somebody's ears to a place, and on which side it lies: -1 left, 1 right. Whatever is in another room is farther off, for it comes through a door with a cloth in it. */
export function heardFrom(house: House, e: Ears, x: number, y: number, z: number): { far: number; side: number } {
  const k = house.part(e.x, e.z), j = house.part(x, z), o = { x, z }; let more = 0; if (k !== j) { const d = { x: 0, z: 0 }, behind = k === 0 ? j : k; house.back(behind, behind === 4 ? LOFT.door : 0, behind === 4 ? LOFT.z1 : 13.2, d); more = Math.hypot(x - d.x, z - d.z) + 3.5; o.x = d.x; o.z = d.z; }
  const dx = o.x - e.x, dz = o.z - e.z, d = Math.hypot(dx, dz), far = Math.hypot(d, y - e.y - 1.6) + more; return { far, side: (dx * Math.cos(e.yaw) + dz * Math.sin(e.yaw)) / Math.max(0.8, d) };
}
/** All of it. `runs`: how fast the wheel turns, 0 to 1. How large the room sounds: 0 full of cloth, 1 the hall. */
export function allHeard(house: House, e: Ears, runs: number, out: Heard[]): number {
  const at = (name: string): number => house.parts.findIndex((p) => p.name === name), o = { x: 0, z: 0 }, HE = at("hearth"), LO = at("loft"), RE = at("rest"); out.length = 0;
  const add = (kind: Heard["kind"], k: number, x: number, y: number, z: number, much: number): void => { if (much <= 0.01) return; house.back(k, x, z, o); const h = heardFrom(house, e, o.x, y, o.z); if (h.far < 24) out.push({ kind, ...h, much }); };
  add("fire", HE, 0, 0.6, HEARTH.z1 - 0.5, 1); add("bubbling", HE, 0, 1.1, HEARTH.z1 - 0.5, 0.8); add("well", 0, 0, -1, 0, 1); add("wheel", 0, 0, 2.4, 0, runs); add("draught", LO, LOFT.door, 1.2, LOFT.z1, 1); add("sleeper", RE, REST.w + 0.7, 0.7, 17.9, 1);
  const name = house.parts[house.part(e.x, e.z)].name; return ({ dunes: 1, hidden: 0.55, hearth: 0.32, rest: 0.14, loft: 0.06 } as Record<string, number>)[name] ?? 0.3;
}

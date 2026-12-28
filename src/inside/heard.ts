// What one hears in a house, and from where: the fire, the well, the wheel, the draught behind the last sail. No sound in it, only how far each is and on which side.
import type { House, Sound } from "./house";

export interface Ears { x: number; y: number; z: number; yaw: number }
export interface Heard { kind: Sound["kind"]; far: number; side: number; much: number }
const d0 = { x: 0, z: 0 }, o0 = { x: 0, z: 0 };
/** How far it is from somebody's ears to a place, and on which side it lies: -1 left, 1 right. Whatever is in another room is farther off, for it comes through a door with a cloth in it. */
export function heardFrom(house: House, e: Ears, x: number, y: number, z: number): { far: number; side: number } {
  const k = house.part(e.x, e.z), j = house.part(x, z); let ox = x, oz = z, more = 0; if (k !== j) { house.way(k === 0 ? j : k, d0); more = Math.hypot(x - d0.x, z - d0.z) + 3.5; ox = d0.x; oz = d0.z; }
  const dx = ox - e.x, dz = oz - e.z, d = Math.hypot(dx, dz), far = Math.hypot(d, y - e.y - 1.6) + more; return { far, side: (dx * Math.cos(e.yaw) + dz * Math.sin(e.yaw)) / Math.max(0.8, d) };
}
/** All of it. `runs`: how fast what works there goes, 0 to 1. How large the room sounds: 0 full of cloth, 1 the hall. */
export function allHeard(house: House, e: Ears, runs: number, out: Heard[]): number {
  out.length = 0; for (const s of house.sounds) { const much = s.much * (s.works ? runs : 1); if (much <= 0.01) continue; house.back(s.part, s.x, s.z, o0); const h = heardFrom(house, e, o0.x, s.y, o0.z); if (h.far < 24) out.push({ kind: s.kind, ...h, much }); }
  return house.echo(house.part(e.x, e.z));
}

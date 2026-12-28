import { placed, type House, type Part } from "../house";
import { ROOMS } from "../rooms";
import { fenced, floorAt } from "./plan";
export function canyonHouse(kind: number): House {
  void kind; const parts: Part[] = [{ name: "canyon-hall", room: ROOMS["canyon-hall"](), turn: 0 }], { into, back } = placed(parts);
  return { kind: "canyon", parts, into, back, part: () => 0, floor: floorAt, solid: (at, y) => fenced(at, y, () => false), seen: (k) => k === 0, doors: [], way: () => {}, tile: { part: 0, x: 0, y: 0, z: 0 }, board: { part: 0, x: 0, y: 0, z: 0 }, opened: 0, cloths: [], sounds: [], echo: () => 0.8, stands: [], spots: null!, cast: null! };
}

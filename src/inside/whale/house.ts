// The belly of the whale as a house: one room, no gate, no door, nobody who lives there. It begins when one is swallowed and ends when one is thrown out (stay.ts); what one finds in it is one's own aircraft, and whoever holds on to that for a while gets it free.
import { oval } from "../../walk/walker";
import type { Berth, House, Part } from "../house";
import { along } from "../house";
import { ROOMS } from "../rooms";
import { keepsIn } from "./hall";
import { BERTHS, floorAt } from "./shape";

const NONE = { part: 99, x: 0, y: -99, z: 0 } as const;
export function whaleHouse(): House {
  const parts: Part[] = [{ name: "whale-hall", room: ROOMS["whale-hall"](), turn: 0 }], same = (_: number, x: number, z: number, out: { x: number; z: number }): void => { out.x = x; out.z = z; };
  const berth: Berth = { ...BERTHS[0], long: 0, wide: 0, back: 0 }, hull = (at: { x: number; z: number }, room?: number): void => { if (berth.long) oval(at, berth.x, berth.z, berth.yaw, berth.long, berth.wide, room); };
  return {
    kind: "whale", parts, part: () => 0, into: same, back: same, opened: 1, berth, floor: (x, z) => floorAt(x, z),
    // (The walls have the last word: between them and the largest hull there is room for one on either side.)
    solid(at) { hull(at); keepsIn(at); }, seen: () => true, doors: [], way(_, out) { out.x = out.z = 0; }, tile: { ...NONE }, board: { ...NONE }, cloths: [], sounds: [], echo: () => 0.6,
    stroll: (d) => along([[-3.4, 9], [-3.6, -8], [0, -12.5], [3.9, -8], [3.9, 9], [0, 12.5]], d), stands: [],
    spots: { seats: [], out: 0, seat: () => null, window: () => false, works(x, _y, z, yaw) { const q = { x, z }; hull(q, 1.0); /* (Within a metre of the hull, and not with one's back to it.) */ return Math.hypot(q.x - x, q.z - z) > 0.02 && Math.sin(yaw) * (berth.x - x) - Math.cos(yaw) * (berth.z - z) > 0; } },
    cast: () => ({ player: -1, guides: [], talkers: null, last: { part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, found: () => true, near: () => true, leaving: () => false, path: (_, to) => [{ x: to.x, z: to.z }] }),
  };
}

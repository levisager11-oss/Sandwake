// The last sea as a house: the shaft with its stair, and the cave. No doors, no tile, no board, nobody who lives there; only the one with the mask of green glass stands at the water, and looks out.
import type { House, Part } from "../house";
import { along } from "../house";
import { ROOMS } from "../rooms";
import { floorAt, PATH, seaCaveSolid } from "./cave";
import { LAKE, SHAFT, shoreAt, STAIR, stairAt } from "./plan";
import { SEAM, turnAt } from "./stair";

/** Neither here nor anywhere: for what a haven has and this place has not. */
const NONE = { part: 99, x: 0, y: -99, z: 0 } as const;
export function seaHouse(): House {
  const parts: Part[] = [{ name: "sea-stair", room: ROOMS["sea-stair"](), turn: 0 }, { name: "sea-cave", room: ROOMS["sea-cave"](), turn: 0 }], part = (_x: number, z: number): number => z > SEAM ? 0 : 1, same = (_: number, x: number, z: number, out: { x: number; z: number }): void => { out.x = x; out.z = z; };
  const traveller = { x: PATH.x - 2.5, z: shoreAt(PATH.x - 2.5) + 0.75 };
  return {
    kind: "sea", parts, part, into: same, back: same, opened: 1,
    floor: (x, z, y) => part(x, z) ? floorAt(x, z) : parts[0].room.floor(x, z, y), solid(at, y) { if (part(at.x, at.z)) seaCaveSolid(at, y); else parts[0].room.solid(at, y); },
    winds: (x, z, y) => { if (part(x, z) || Math.hypot(x, z) < SHAFT.in_ - 0.05) return null; const a = Math.atan2(x, z), q = turnAt(a, y); return q > STAIR.from && Math.abs(stairAt(q) - y) < 0.7 && y > 0.12 ? Math.PI / 2 - a : null; },
    // (The way bends: from the stair one sees nothing of the cave until one is at its foot, and from the beach nothing of the shaft.)
    seen: (k, x, z, y = 0) => { const now = part(x, z); return k === now || (now === 0 ? y < 4.5 : z > -42 && Math.abs(x - PATH.x) < 9); },
    doors: [], way(_, out) { out.x = 0; out.z = SEAM; }, tile: { ...NONE }, board: { ...NONE }, cloths: [],
    sounds: [{ kind: "draught", part: 0, x: 0, y: 33, z: 7.5, much: 0.55 }, { kind: "drip", part: 0, x: 0, y: 0, z: 0, much: 0.9 }, { kind: "drip", part: 0, x: 1.5, y: 14, z: -3.5, much: 0.5 }, { kind: "drip", part: 1, x: -14, y: 1, z: -34, much: 0.6 }, { kind: "sea", part: 1, x: PATH.x, y: LAKE.water, z: -51, much: 0.16 }, { kind: "sea", part: 1, x: -22, y: LAKE.water, z: -47, much: 0.14 }],
    echo: (k) => k ? 1 : 0.85, stroll: (d) => along([[PATH.x - 0.5, -28], [PATH.x - 0.5, -46], [PATH.x + 0.5, -46], [PATH.x + 0.5, -28]], d), stands: [{ part: 1, x: PATH.x, y: 0.6, z: -30 }],
    spots: { seats: [], out: 0, seat: () => null, works: () => false, window: () => false },
    cast({ add }) { const here = { part: 1, x: traveller.x, z: traveller.z, yaw: 0.12, does: "stands" as const }; add(here, { mask: "green" }); return { player: -1, guides: [], talkers: null, last: here, found: () => true, near: () => true, leaving: () => false, path: (_, to) => [{ x: to.x, z: to.z }] }; },
  };
}

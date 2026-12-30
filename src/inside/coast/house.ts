// The house of a haven in the sea: the round room under the lamp, beside it a room to rest and the boathouse, and behind the planking the room with the chart.
import { DOORWAY, placed, type House, type Part } from "../house";
import { ROOMS, type RoomName } from "../rooms";
import { CURTAIN, DOOR } from "../dunes/door";
import { BOATS } from "./boats";
import { coastFolk } from "./folk";
import { CABIN, tableAt } from "./hidden";
import { REST } from "./rest";
import { DOORS, HALL, HELIX, LENS, PLANK_DOOR, SECRET, shell, SHIFT } from "./shape";
import { coastSpots } from "./spots";

/** Which room lies behind which door, and in which place the hidden one: behind the first door (on the right as one comes in), behind the second, and beside the gate. */
const ORDERS = [["coast-rest", "coast-boats", 0], ["coast-boats", "coast-rest", 1], ["coast-boats", "coast-rest", 0]] as const;
const HALF = DOOR.half, DEEP = 0.6, WALL = 12.6, B = 0.32;

export function coastHouse(kind: number): House {
  const [first, second, where] = ORDERS[((kind % 3) + 3) % 3], lie = (name: RoomName, bay: number): Part => { const turn = bay * HALL.step; return { name, room: ROOMS[name](), turn, x: Math.sin(turn) * SHIFT, z: Math.cos(turn) * SHIFT }; };
  const parts: Part[] = [{ name: "coast-hall", room: ROOMS["coast-hall"](), turn: 0 }, lie(first, DOORS[0]), lie(second, DOORS[1]), lie("coast-hidden", SECRET[where])];
  const q = { x: 0, z: 0 }, { into, back } = placed(parts), at = (name: RoomName): number => parts.findIndex((p) => p.name === name), RE = at("coast-rest"), BO = at("coast-boats"), HI = 3;
  const part = (x: number, z: number): number => { if (Math.hypot(x, z) < DOORWAY.half + SHIFT - 0.05) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (q.z > DOORWAY.half - (k === HI ? 0.2 : 0) && Math.abs(q.x) < 5) return k; } return 0; };
  const space: Pick<House, "parts" | "part" | "into" | "back"> = { parts, into, back, part };
  /** Into the way through the wall, if one is in it (in the space of the room behind it), or back before the wall by the shorter way. */
  const through = (at: { x: number; z: number }, half: number): boolean => { const most = WALL - B, lim = half - B * 0.85; if (at.z <= most || Math.abs(at.x) > half + B) return false; if (Math.abs(at.x) > lim) { const dx = Math.abs(at.x) - lim; if (at.z - most <= dx) { at.z = most; return false; } at.x = Math.sign(at.x) * lim; } return true; };
  const house: House = {
    // (The plank door is shut, but gives way to whoever comes near it. Once the lens has shown where it is it stands ajar.)
    kind: "coast", ...space, opened: 0,
    winds: (x, z, y) => { const r = Math.hypot(x, z); return r < HELIX.r1 + 0.05 && y > 0.12 && y < HALL.deck - 0.1 ? Math.PI / 2 - Math.atan2(x, z) : null; },
    floor(x, z, y) { const k = part(x, z); into(k, x, z, q); return k ? parts[k].room.floor(q.x, q.z, y) : parts[0].room.floor(x, z, y); },
    solid(at, y, open) {
      const k = part(at.x, at.z); if (k) { into(k, at.x, at.z, q); parts[k].room.solid(q, y); back(k, q.x, q.z, at); return; }
      const side = (): boolean => { if (y < 3) for (const j of [1, 2, 3]) { into(j, at.x, at.z, q); if (q.z < 11.4 || Math.abs(q.x) > 2.3) continue; if (j !== HI) { const x = q.x - CURTAIN.x, w = CURTAIN.half + 0.22, d = q.z - (CURTAIN.z - 0.27); if (d > 0 && Math.abs(x) < w && q.z < WALL + 0.1) { if (d < w - Math.abs(x)) q.z -= d; else q.x = CURTAIN.x + Math.sign(x || 1) * w; back(j, q.x, q.z, at); } } if (open(j) && through(q, j === HI ? PLANK_DOOR.half : HALF)) { back(j, q.x, q.z, at); return true; } } return false; };
      if (side()) return; parts[0].room.solid(at, y); side();
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true; const past = (j: number): boolean => { into(j, x, z, q); return Math.abs(q.x) < HALF + 0.35 + 2 * HALF / DEEP * Math.max(0, WALL - q.z, q.z - 14); };
      if (now === HI) return k === 0; if (k === HI) { if (now) return false; into(HI, x, z, q); return house.opened > 0 ? q.z > 6.5 && Math.abs(q.x) < 0.8 + 1.1 * Math.max(0, WALL - q.z) : q.z > 9.6 && Math.abs(q.x) < PLANK_DOOR.half + 0.3 + 1.5 * Math.max(0, WALL - q.z); }
      return now === 0 ? past(k) : past(now) && (k === 0 || past(k));
    },
    doors: [1, 2], way(k, out) { back(k, 0, DOORWAY.wall, out); },
    tile: { part: HI, x: CABIN.tile[0], y: CABIN.table.high + 0.011, z: tableAt(CABIN.tile[0]) + CABIN.tile[1] }, board: { part: RE, x: REST.table[0], y: REST.high, z: REST.table[1] }, cloths: [],
    sounds: [{ kind: "fire", part: RE, x: REST.stove[0], y: 0.4, z: REST.stove[1], much: 0.7 }, { kind: "bubbling", part: RE, x: REST.stove[0], y: 0.9, z: REST.stove[1], much: 0.8 }, { kind: "sleeper", part: RE, x: REST.w + 0.4, y: 0.6, z: 18.3, much: 1 }, { kind: "fire", part: BO, x: BOATS.tar[0], y: 0.3, z: BOATS.tar[1], much: 0.5 }, { kind: "lens", part: 0, x: 0, y: LENS.low, z: 0, much: 0.8, works: true },
      // The sea under the hatch and before the windows; and the wind in the cracks of a door that nobody would take for one.
      { kind: "sea", part: BO, x: (BOATS.hatch[0] + BOATS.hatch[2]) / 2, y: BOATS.water, z: (BOATS.hatch[1] + BOATS.hatch[3]) / 2, much: 1 }, { kind: "sea", part: 0, x: 0, y: -3, z: -HALL.r - 1, much: 0.7 }, { kind: "draught", part: 0, x: Math.sin(parts[HI].turn) * shell(1), y: 1.0, z: Math.cos(parts[HI].turn) * shell(1), much: 0.9 }],
    echo: (k) => ({ "coast-hall": 0.72, "coast-hidden": 0.18, "coast-rest": 0.12, "coast-boats": 0.42 } as Record<string, number>)[parts[k].name] ?? 0.3,
    stroll: (d) => { const a = d / 3.7; return { x: Math.sin(a) * 3.7, z: Math.cos(a) * 3.7, yaw: Math.PI * 2 - a + 0.5 }; },
    stands: [{ part: RE, x: 0.6, y: 0, z: 15.4 }, { part: BO, x: -1.0, y: 0, z: 15.6 }, { part: HI, x: 0, y: CABIN.low, z: 17.4 }],
    spots: coastSpots(space), cast: (c) => coastFolk(space, c),
  }; return house;
}

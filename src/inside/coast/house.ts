// The house of a haven in the sea: the round room under the lamp, beside it a room to rest and the boathouse, and behind the planking the room with the chart.
import { DOORWAY, placed, type House, type Part } from "../house";
import { ROOMS, type RoomName } from "../rooms";
import { CURTAIN, DOOR } from "../dunes/door";
import { DOORS, HALL, PLANK_DOOR, SECRET, SHIFT } from "./hall";

/** Which room lies behind which door, and in which place the hidden one: behind the first door (on the right as one comes in), behind the second, and beside the gate. */
const ORDERS = [["coast-rest", "coast-boats", 0], ["coast-boats", "coast-rest", 1], ["coast-boats", "coast-rest", 0]] as const;
const HALF = DOOR.half, DEEP = 0.6, WALL = 12.6, B = 0.32;
const stand: Record<string, RoomName> = { "coast-rest": "rest", "coast-boats": "loft", "coast-hidden": "hidden" };

export function coastHouse(kind: number): House {
  const [first, second, where] = ORDERS[((kind % 3) + 3) % 3], lie = (name: string, bay: number): Part => { const turn = bay * HALL.step; return { name: stand[name], room: ROOMS[stand[name]](), turn, x: Math.sin(turn) * SHIFT, z: Math.cos(turn) * SHIFT }; };
  const parts: Part[] = [{ name: "coast-hall", room: ROOMS["coast-hall"](), turn: 0 }, lie(first, DOORS[0]), lie(second, DOORS[1]), lie("coast-hidden", SECRET[where])];
  const q = { x: 0, z: 0 }, { into, back } = placed(parts), RE = 1, HI = 3;
  const part = (x: number, z: number): number => { if (Math.hypot(x, z) < DOORWAY.half + SHIFT - 0.05) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (q.z > DOORWAY.half - (k === HI ? 0.2 : 0) && Math.abs(q.x) < 5) return k; } return 0; };
  const space: Pick<House, "parts" | "part" | "into" | "back"> = { parts, into, back, part };
  /** Into the way through the wall, if one is in it (in the space of the room behind it), or back before the wall by the shorter way. */
  const through = (at: { x: number; z: number }, half: number): boolean => { const most = WALL - B, lim = half - B * 0.85; if (at.z <= most || Math.abs(at.x) > half + B) return false; if (Math.abs(at.x) > lim) { const dx = Math.abs(at.x) - lim; if (at.z - most <= dx) { at.z = most; return false; } at.x = Math.sign(at.x) * lim; } return true; };
  return {
    kind: "coast", ...space, opened: 1,
    floor(x, z, y) { const k = part(x, z); into(k, x, z, q); return k ? parts[k].room.floor(q.x, q.z, y) : parts[0].room.floor(x, z, y); },
    solid(at, y, open) {
      const k = part(at.x, at.z); if (k) { into(k, at.x, at.z, q); parts[k].room.solid(q, y); back(k, q.x, q.z, at); return; }
      const side = (): boolean => { if (y < 3) for (const j of [1, 2, 3]) { into(j, at.x, at.z, q); if (q.z < 11.4 || Math.abs(q.x) > 2.3) continue; if (j !== HI) { const x = q.x - CURTAIN.x, w = CURTAIN.half + 0.22, d = q.z - (CURTAIN.z - 0.27); if (d > 0 && Math.abs(x) < w && q.z < WALL + 0.1) { if (d < w - Math.abs(x)) q.z -= d; else q.x = CURTAIN.x + Math.sign(x || 1) * w; back(j, q.x, q.z, at); } } if (open(j) && through(q, j === HI ? PLANK_DOOR.half : HALF)) { back(j, q.x, q.z, at); return true; } } return false; };
      if (side()) return; parts[0].room.solid(at, y); side();
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true; const past = (j: number): boolean => { into(j, x, z, q); return Math.abs(q.x) < HALF + 0.35 + 2 * HALF / DEEP * Math.max(0, WALL - q.z, q.z - 14); };
      if (now === HI) return k === 0; if (k === HI) { if (now) return false; into(HI, x, z, q); return q.z > 7.5 && Math.abs(q.x) < PLANK_DOOR.half + 0.3 + 1.5 * Math.max(0, WALL - q.z); }
      return now === 0 ? past(k) : past(now) && (k === 0 || past(k));
    },
    doors: [1, 2], way(k, out) { back(k, 0, DOORWAY.wall, out); },
    tile: { part: HI, x: 0, y: 1, z: 20 }, board: { part: RE, x: 0, y: 0.31, z: 17 }, cloths: [], sounds: [], echo: () => 0.6, stands: [], spots: null!, cast: null!,
  };
}

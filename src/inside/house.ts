// The house behind a gate: which rooms it has and where they lie, where one may walk in all of it, and which of them one can see from where one stands. No picture in it.
import { CURTAIN, DOOR } from "./dunes/door";
import { doorway, GALLERY, HALL } from "./dunes/hall";
import { HIDDEN } from "./dunes/hidden";
import { LOFT } from "./dunes/loft";
import { clamp, type Room } from "./form";
import { ROOMS, type RoomName } from "./rooms";

/** A room in its place: turned round the middle of the hall, by the angle at which its door lies. */
export interface Part { name: RoomName; room: Room; turn: number }
export interface House {
  parts: readonly Part[];
  /** In which part a place lies. */
  part(x: number, z: number): number;
  /** From the house's space into that of a part, and back. */
  into(k: number, x: number, z: number, out: { x: number; z: number }): void; back(k: number, x: number, z: number, out: { x: number; z: number }): void;
  floor(x: number, z: number, y: number): number;
  /** `open(k)`: the part is there already; else its door stays shut. */
  solid(at: { x: number; z: number }, y: number, open: (k: number) => boolean): void;
  /** Whether anything of a part can be seen by somebody who stands there. */
  seen(k: number, x: number, z: number): boolean;
}
const BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;
/** The three doors under the gallery: at which angles. Behind them the hearth, the loft and the place to rest, in one of three orders. */
export const DOORS = [2, 5, 8].map((k) => GALLERY.from + BAY * (k + 0.5));
/** Half the width of such a door, and where the way through it begins and ends (m from the middle). */
const HALF = DOOR.half, DEEP = 0.6, FROM = 12.0, TO = 13.45;

export function dunesHouse(kind: number): House {
  const order = (["loft", "hearth", "rest"] as const).map((name, i) => ({ name, turn: DOORS[(i + (((kind % 3) + 3) % 3)) % 3] })), parts: Part[] = [{ name: "dunes", room: ROOMS.dunes(), turn: 0 }, ...order.map(({ name, turn }) => ({ name, room: ROOMS[name](), turn }))]; parts.push({ name: "hidden", room: ROOMS.hidden(), turn: parts[1].turn });
  const cs = parts.map((p) => [Math.cos(p.turn), Math.sin(p.turn)] as const), q = { x: 0, z: 0 };
  const into: House["into"] = (k, x, z, out) => { const [c, s] = cs[k]; out.x = x * c - z * s; out.z = x * s + z * c; }, back: House["back"] = (k, x, z, out) => { const [c, s] = cs[k]; out.x = x * c + z * s; out.z = -x * s + z * c; };
  const part = (x: number, z: number): number => { if (Math.hypot(x, z) < TO - 0.1) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (k === 1 && q.z > HIDDEN.z0 - 0.1 && Math.abs(q.x - HIDDEN.x) < HIDDEN.r + 0.6) return 4; /* (The chamber reaches farther to the side than the loft before it.) */ if (q.z > TO && Math.abs(q.x) < 4.6) return k; } return 0; };
  return {
    parts, into, back, part,
    floor(x, z, y) { const k = part(x, z); if (k === 0) { for (const j of [1, 2, 3]) { into(j, x, z, q); if (q.z > FROM && Math.abs(q.x) < HALF && y < 3) return 0; } return parts[0].room.floor(x, z, y); } into(k, x, z, q); return parts[k].room.floor(q.x, q.z, y); },
    solid(at, y, open) {
      const k = part(at.x, at.z);
      if (k === 0) {
        // (Beside every door hangs its curtain, drawn aside. As long as the room behind it is not there it hangs before the door.)
        const side = (): boolean => { if (y < 3) for (const j of [1, 2, 3]) { into(j, at.x, at.z, q); if (q.z < 11.5 || Math.abs(q.x) > 2.2) continue; const x = q.x - CURTAIN.x, w = CURTAIN.half + 0.24, d = q.z - (CURTAIN.z - 0.27); if (d > 0 && Math.abs(x) < w && q.z < HALL.r + 0.1) { if (d < w - Math.abs(x)) q.z -= d; else q.x = CURTAIN.x + Math.sign(x || 1) * w; back(j, q.x, q.z, at); } if (open(j) && doorway(q, HALF, 99)) { back(j, q.x, q.z, at); return true; } } return false; };
        if (side()) return; parts[0].room.solid(at, y); side(); return;
      }
      into(k, at.x, at.z, q); if (k === 1 && !open(4)) q.z = Math.min(q.z, LOFT.z1 - 0.1); parts[k].room.solid(q, y); back(k, q.x, q.z, at);
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true;
      // Through a door one sees as far to the side as the way through the wall allows; and half of that way belongs to either part (`DEEP`): so one sees a room, or the hall, as soon as one sees past the nearer half.
      const through = (j: number): boolean => { into(j, x, z, q); return Math.abs(q.x) < HALF + 0.35 + 2 * HALF / DEEP * Math.max(0, HALL.r - q.z, q.z - 14); };
      if (now === 4) { into(4, x, z, q); return k === 1 && q.z < HIDDEN.z - 1.4; }
      if (now === 1 && k === 4) { into(1, x, z, q); return q.z > 19.6 && q.x > 0.4; }
      if (k === 4) return false; if (now === 0) return through(k); return through(now) && (k === 0 || through(k));
    },
  };
}

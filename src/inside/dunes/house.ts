// The house of a haven in the dunes: the hall round its well, three rooms behind three doors under the gallery, and a hidden one behind the last sail of the loft.
import { DOORWAY, placed, type House, type Part } from "../house";
import { ROOMS } from "../rooms";
import { CURTAIN, DOOR } from "./door";
import { dunesFolk } from "./folk";
import { doorway, GALLERY, HALL } from "./hall";
import { HEARTH } from "./hearth";
import { HIDDEN } from "./hidden";
import { LOFT, SAILS } from "./loft";
import { REST } from "./rest";
import { dunesSpots } from "./spots";

const BAY = (GALLERY.to - GALLERY.from) / GALLERY.bays;
/** The three doors under the gallery: at which angles. Behind them the hearth, the loft and the place to rest, in one of three orders. */
export const DOORS = [2, 5, 8].map((k) => GALLERY.from + BAY * (k + 0.5));
/** Half the width of such a door, and where the way through it begins and ends (m from the middle). */
const HALF = DOOR.half, DEEP = 0.6, FROM = 12.0, TO = 13.45;

export function dunesHouse(kind: number): House {
  const order = (["loft", "hearth", "rest"] as const).map((name, i) => ({ name, turn: DOORS[(i + (((kind % 3) + 3) % 3)) % 3] })), parts: Part[] = [{ name: "dunes", room: ROOMS.dunes(), turn: 0 }, ...order.map(({ name, turn }) => ({ name, room: ROOMS[name](), turn }))]; parts.push({ name: "hidden", room: ROOMS.hidden(), turn: parts[1].turn });
  const q = { x: 0, z: 0 }, { into, back } = placed(parts);
  const part = (x: number, z: number): number => { if (Math.hypot(x, z) < TO - 0.1) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (k === 1 && q.z > HIDDEN.z0 - 0.1 && Math.abs(q.x - HIDDEN.x) < HIDDEN.r + 0.6) return 4; /* (The chamber reaches farther to the side than the loft before it.) */ if (q.z > TO && Math.abs(q.x) < 4.6) return k; } return 0; };
  const space: Pick<House, "parts" | "part" | "into" | "back"> = { parts, into, back, part }, LO = 1, HE = parts.findIndex((p) => p.name === "hearth"), RE = parts.findIndex((p) => p.name === "rest");
  return {
    kind: "dunes", ...space,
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
    doors: DOORS.map((t) => parts.findIndex((p, k) => k > 0 && p.turn === t)), way(k, out) { back(k, k === 4 ? LOFT.door : 0, k === 4 ? LOFT.z1 : DOORWAY.wall, out); },
    tile: { part: 4, x: HIDDEN.x, y: HIDDEN.high, z: HIDDEN.z + HIDDEN.pillar }, board: { part: RE, x: REST.table[0], y: REST.high, z: REST.table[1] },
    opened: 1,
    cloths: [[LO, LOFT.z1 - 0.2, 1.1, 3.5], ...SAILS.map(([z, x0, x1]) => [LO, z, x0, x1] as const)],
    sounds: [{ kind: "fire", part: HE, x: 0, y: 0.6, z: HEARTH.z1 - 0.5, much: 1 }, { kind: "bubbling", part: HE, x: 0, y: 1.1, z: HEARTH.z1 - 0.5, much: 0.8 }, { kind: "well", part: 0, x: 0, y: -1, z: 0, much: 1 }, { kind: "wheel", part: 0, x: 0, y: 2.4, z: 0, much: 1, works: true },
      { kind: "draught", part: LO, x: LOFT.door, y: 1.2, z: LOFT.z1, much: 1 }, { kind: "sleeper", part: RE, x: REST.w + 0.7, y: 0.7, z: 17.9, much: 1 }],
    echo: (k) => ({ dunes: 1, hidden: 0.55, hearth: 0.32, rest: 0.14, loft: 0.06 } as Record<string, number>)[parts[k].name] ?? 0.3,
    stroll: (s) => { const a = s / 8; return { x: Math.sin(a) * 8, z: Math.cos(a) * 8, yaw: Math.PI * 2 - a + 0.5 }; },
    stands: [[1, 0.3, 16.8], [2, 0.6, 16.4], [3, 0.6, 15.6], [4, 2.2, 25.6]].map(([part, x, z]) => ({ part, x, y: 0, z })),
    spots: dunesSpots(space), cast: (c) => dunesFolk(space, c),
  };
}

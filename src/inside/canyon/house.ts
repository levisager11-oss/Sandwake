// The hanging village: the great room in its cleft, three rooms behind three doors on its second floor, and high over all of them, behind an old hanging, the cave where the water once stood.
import { DOOR } from "../dunes/door";
import { along, DOORWAY, placed, type House, type Part } from "../house";
import { ROOMS } from "../rooms";
import { DYE } from "./dye";
import { canyonFolk } from "./folk";
import { BAYS, CLEFT, DOORS, fenced, floorAt, front, HATCH, HOLE, KITCHEN, L1, L2, L3 } from "./plan";
import { REST } from "./rest";
import { canyonSpots } from "./spots";
import { TIDE } from "./tide";

/** Where the wall of the great room lies in the space of a room behind it, and from where on one is in that room (m). */
const WALL = 12.6, FROM = 13.35, DEEP = 0.62;

export function canyonHouse(kind: number): House {
  // Behind which door the wool lies, behind which one the dyers work and where one rests: in one of three orders.
  const v = ((kind % 3) + 3) % 3, order = (["canyon-wool", "canyon-dye", "canyon-rest"] as const).map((name, i) => ({ name, ...DOORS[(i + v) % 3] })), parts: Part[] = [{ name: "canyon-hall", room: ROOMS["canyon-hall"](), turn: 0 }, ...order.map(({ name, turn, x, z }) => ({ name, room: ROOMS[name](), turn, x, z })), { name: "canyon-tide", room: ROOMS["canyon-tide"](), turn: Math.PI, x: HATCH.x, z: CLEFT.north + WALL }];
  const q = { x: 0, z: 0 }, { into, back } = placed(parts), at = (name: string): number => parts.findIndex((p) => p.name === name), WO = at("canyon-wool"), DY = at("canyon-dye"), RE = at("canyon-rest"), TI = 4;
  const part = (x: number, z: number): number => { for (const k of [1, 2, 3]) { into(k, x, z, q); if (q.z > FROM && q.z < 21 && Math.abs(q.x) < 3.28) return k; } into(TI, x, z, q); return q.z > FROM && Math.abs(q.x) < 3.9 ? TI : 0; };
  const space: Pick<House, "parts" | "part" | "into" | "back"> = { parts, into, back, part }, doors = DOORS.map((_, j) => 1 + (j - v + 3) % 3);
  const house: House = {
    kind: "canyon", ...space, opened: 0,
    floor(x, z, y) { const k = part(x, z); if (k === 0) return floorAt(x, z, y); into(k, x, z, q); return parts[k].room.floor(q.x, q.z, y); },
    solid(p, y, open) { const k = part(p.x, p.z); if (k === 0) { fenced(p, y, (d) => open(d === 3 ? TI : doors[d])); return; } into(k, p.x, p.z, q); parts[k].room.solid(q, y); back(k, q.x, q.z, p); },
    seen(k, x, z, y = 99) {
      const now = part(x, z); if (k === now) return true;
      // (From the lowest floor one sees nothing of them but dark doorways, and those the canyon's own shader draws; of the cave only from high up, and only once its hanging has moved.)
      if (now === 0 && y < (k === TI ? L3 : L2) + 0.5) return false;
      if (now === TI) { into(TI, x, z, q); return k === 0 && q.z < TIDE.z - 1.0; } if (k === TI) { into(TI, x, z, q); return now === 0 && house.opened > 0 && q.z > 4.5 && Math.abs(q.x) < HATCH.half + 0.35 + 2 * HATCH.half / DEEP * Math.max(0, WALL - q.z, q.z - DOORWAY.room); }
      // Through a door one sees as far to the side as the way through the wall allows (the narrow strip of a room one sees when one looks through very much aslant nobody misses: it is as dim there as the canyon's shader draws it); from one room into another one only what lies behind both doors.
      const first = now || k; back(first, 0, DOORWAY.half, q); const mid = Math.atan2(q.x - x, q.z - z); let lo = -1.5, hi = 1.5;
      const past = (j: number, deep: number): void => { into(j, x, z, q); if (Math.hypot(q.x, q.z - deep) < 1) return; let a = 9, b = -9; for (const e of [-1, 1]) { back(j, e * (DOOR.half - 0.28), deep, q); let t = Math.atan2(q.x - x, q.z - z) - mid; t -= Math.PI * 2 * Math.round(t / (Math.PI * 2)); a = Math.min(a, t); b = Math.max(b, t); } lo = Math.max(lo, a); hi = Math.min(hi, b); };
      for (const j of [now, k]) if (j > 0) { past(j, WALL); past(j, DOORWAY.room); } return lo < hi;
    },
    covers(eye, x, y, z) {
      // (Asked for head, middle, feet and both elbows; hidden is who is so with all of them.)
      if (part(x, z) !== 0 || part(eye.x, eye.z) !== 0) return false; const l = Math.hypot(x - eye.x, z - eye.z) || 1, ax = (z - eye.z) / l * 0.5, az = (eye.x - x) / l * 0.5;
      for (const [s, h] of [[0, 1.8], [0, 1], [0, 0.1], [1, 1.1], [-1, 1.1]] as const) { let free = true; for (const L of [L2, L3]) { const t = (L - eye.y) / (y + h - eye.y); if (t <= 0 || t >= 1) continue; if (floorAt(eye.x + (x + ax * s - eye.x) * t, eye.z + (z + az * s - eye.z) * t, L) === L) free = false; } if (free) return false; } return true;
    },
    doors, way(k, out) { back(k, 0, DOORWAY.wall, out); },
    tile: { part: TI, x: 0, y: L3 + TIDE.high, z: TIDE.z + TIDE.stone }, board: { part: RE, x: REST.table[0], y: L2 + REST.tall, z: REST.table[1] },
    cloths: [[0, CLEFT.north + 0.16, HATCH.x - 0.7, HATCH.x + 0.7]],
    sounds: [{ kind: "fire", part: 0, x: CLEFT.east + 0.5, y: L1 + 0.7, z: KITCHEN.z, much: 0.8 }, { kind: "bubbling", part: 0, x: CLEFT.east + 0.5, y: L1 + 1.1, z: KITCHEN.z, much: 0.5 }, { kind: "loom", part: 0, x: -1.8, y: 1.2, z: -4.8, much: 0.9 }, { kind: "loom", part: 0, x: 0.7, y: 5.7, z: -4.8, much: 0.7 }, { kind: "winch", part: 0, x: HOLE.x, y: 6, z: HOLE.z, much: 1, works: true },
      // The air in the arches, and what comes up through the floor.
      ...BAYS.slice(1, 3).map((b) => { const p = front(b.s, 3, 0.2); return { kind: "wind" as const, part: 0, x: p[0], y: p[1], z: p[2], much: 0.8 }; }), { kind: "draught", part: 0, x: HATCH.x, y: L3 + 1.2, z: CLEFT.north, much: 0.9 }, { kind: "drip", part: DY, x: DYE.vats[1][0], y: L2 + 0.5, z: DYE.vats[1][1], much: 0.45 }, { kind: "sleeper", part: RE, x: REST.w + 0.65, y: L2 + 0.7, z: 17.6, much: 1 }],
    echo: (k) => [0.62, ...order.map(({ name }) => ({ "canyon-wool": 0.05, "canyon-dye": 0.42, "canyon-rest": 0.12 })[name]), 0.6][k] ?? 0.3,
    stroll: (d) => along([[3.4, 4.3], [-1.0, 4.3], [-1.0, -2.6], [3.4, -2.6]], d),
    stands: [[WO, 0.0, 15.4], [DY, 0.05, 15.6], [RE, 0.9, 15.2], [TI, 0.7, 16.6]].map(([k, x, z]) => ({ part: k, x, y: k === TI ? L3 : L2, z })),
    spots: canyonSpots(space), cast: (c) => canyonFolk(space, c),
  };
  return house;
}

// The house of the ironworks: the casting hall, three rooms behind its three doors, and a hidden one behind the bellows, that opens only once they have breathed for a while.
import { CURTAIN, DOOR } from "../dunes/door";
import { along, DOORWAY, placed, type House, type Part } from "../house";
import { ROOMS, type RoomName } from "../rooms";
import { ANCHOR } from "./anchor";
import { ironFolk } from "./folk";
import { BED, BRIDGE, FURNACE, HALL, lies, LUNGS, PILLARS, RIVER, SLAB, WHEEL } from "./hall";
import { REST } from "./rest";
import { ironSpots } from "./spots";

/** Whether the line from a to b goes through a square (its middle, half its width). */
function crosses(ax: number, az: number, bx: number, bz: number, x: number, z: number, h: number): boolean { let t0 = 0, t1 = 1; for (const [a, d, c] of [[ax, bx - ax, x], [az, bz - az, z]] as const) { if (Math.abs(d) < 1e-9) { if (Math.abs(a - c) > h) return false; continue; } const p = (c - h - a) / d, q = (c + h - a) / d; t0 = Math.max(t0, Math.min(p, q)); t1 = Math.min(t1, Math.max(p, q)); } return t0 < t1; }
/** What nobody can look through (a little smaller than it is): its middle and half its width. */
const BEFORE: readonly (readonly [number, number, number])[] = [...PILLARS.z.flatMap((z) => [-1, 1].map((e) => [e * PILLARS.x, z, PILLARS.half - 0.02] as const)), [FURNACE.x, FURNACE.z, FURNACE.w - 0.5], ...LUNGS.x.map((x) => [x, LUNGS.z, 0.58] as const)];
/** Which room lies behind which door: three ways. */
const ORDER: readonly (readonly RoomName[])[] = [["iron-rest", "iron-forms", "iron-forge"], ["iron-forge", "iron-rest", "iron-forms"], ["iron-forms", "iron-forge", "iron-rest"]];
export const HIDES = 4;

export function ironHouse(variant: number): House {
  const order = ORDER[((variant % 3) + 3) % 3], parts: Part[] = [{ name: "iron-hall", room: ROOMS["iron-hall"](), turn: 0 }, ...order.map((name, j) => ({ name, room: ROOMS[name](), ...lies(j) }))];
  // (The hidden room lies behind the far wall, and is built the other way round.)
  parts.push({ name: "iron-anchor", room: ROOMS["iron-anchor"](), turn: Math.PI, x: SLAB.x, z: HALL.back + 12.6 });
  const q = { x: 0, z: 0 }, { into, back } = placed(parts), HALF = DOOR.half, B = 0.34, at = (name: RoomName): number => parts.findIndex((p) => p.name === name);
  const part = (x: number, z: number): number => { if (Math.abs(x) < HALL.w && z > HALL.back) return 0; for (let k = 1; k <= HIDES; k++) { into(k, x, z, q); const { from, to } = parts[k].room.probes; if (q.z > DOORWAY.half && q.x > from[0] - 1 && q.x < to[0] + 1) return k; } return 0; };
  const space: Pick<House, "parts" | "part" | "into" | "back"> = { parts, into, back, part }, RE = at("iron-rest"), FO = at("iron-forge");
  /** Whether something stands before all of a door for somebody who is farther off: a pillar, the furnace, a lung. */
  const o = { x: 0, z: 0 }, hidden = (k: number, x: number, z: number): boolean => { const wide = k === HIDES ? SLAB.half : HALF; for (const d of [-wide, -wide / 2, 0, wide / 2, wide]) { back(k, d, 12.6, o); if (Math.hypot(o.x - x, o.z - z) < 5 || !BEFORE.some(([bx, bz, h]) => crosses(x, z, o.x, o.z, bx, bz, h))) return false; } return true; };
  const house: House = {
    kind: "iron", ...space, opened: 0,
    floor(x, z, y) { const k = part(x, z); if (k === 0) return Math.abs(x) > HALL.w || z < HALL.back ? 0 : parts[0].room.floor(x, z, y); into(k, x, z, q); return parts[k].room.floor(q.x, q.z, y); },
    solid(p, y, open) {
      const k = part(p.x, p.z);
      if (k > 0) { into(k, p.x, p.z, q); parts[k].room.solid(q, y); back(k, q.x, q.z, p); return; }
      // In a door, or before it: between its sides one goes straight on; beside it hangs its curtain, drawn aside. (As long as the room behind is not there it hangs before the door; and the slab is down until the bellows have drawn it up.)
      const side = (): boolean => {
        if (y > 1) return false; for (let j = 1; j <= HIDES; j++) {
          into(j, p.x, p.z, q); if (q.z < 11.6 || Math.abs(q.x) > 2.3) continue; const wide = j === HIDES ? SLAB.half : HALF;
          if (j < HIDES) { const x = q.x - CURTAIN.x, w = CURTAIN.half + 0.24, d = q.z - (CURTAIN.z - 0.27); if (d > 0 && Math.abs(x) < w && q.z < 12.7) { if (d < w - Math.abs(x)) q.z -= d; else q.x = CURTAIN.x + Math.sign(x || 1) * w; back(j, q.x, q.z, p); } }
          const lim = wide - B * 0.85, most = 12.6 - B; if (q.z <= most || Math.abs(q.x) > wide + B || !(open(j) && (j < HIDES || house.opened > 0.8))) continue;
          if (Math.abs(q.x) > lim) { const dx = Math.abs(q.x) - lim, dz = q.z - most; if (dz <= dx) { q.z = most; back(j, q.x, q.z, p); return false; } q.x = Math.sign(q.x) * lim; } back(j, q.x, q.z, p); return true;
        } return false;
      };
      if (side()) return; parts[0].room.solid(p, y); side();
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true;
      // Through a door one sees as far to the side as the way through the wall allows; half of that way belongs to either part.
      const through = (j: number): boolean => { into(j, x, z, q); const wide = j === HIDES ? SLAB.half : HALF, off = Math.max(0, 12.6 - q.z, q.z - 14); return Math.abs(q.x) < wide + 0.35 + 2 * wide / 0.6 * off; };
      if ((k === HIDES || now === HIDES) && house.opened < 0.02) return false; if (now === 0) return through(k) && !hidden(k, x, z); return through(now) && (k === 0 || through(k));
    },
    doors: [1, 2, 3], way(k, out) { back(k, 0, DOORWAY.wall, out); },
    tile: { part: HIDES, x: ANCHOR.tile[0], y: ANCHOR.tile[1], z: ANCHOR.tile[2] }, board: { part: RE, x: REST.table[0], y: REST.high, z: REST.table[1] },
    cloths: [],
    sounds: [{ kind: "fire", part: 0, x: FURNACE.x, y: 1.8, z: FURNACE.front, much: 1 }, { kind: "melt", part: 0, x: FURNACE.x, y: 0.8, z: RIVER.fall, much: 0.9 }, { kind: "melt", part: 0, x: 0, y: 0.4, z: BED.z0 + 1, much: 0.7 }, { kind: "wheel", part: 0, x: WHEEL.x, y: WHEEL.y, z: WHEEL.z, much: 1, works: true }, { kind: "draught", part: 0, x: SLAB.x, y: 1.2, z: HALL.back, much: 1 },
      { kind: "fire", part: FO, x: 0, y: 1, z: 19.2, much: 0.8 }, { kind: "sleeper", part: RE, x: -2.0, y: 0.7, z: REST.z1 - 0.5, much: 1 }],
    echo: (k) => ({ "iron-hall": 0.95, "iron-anchor": 0.8, "iron-forge": 0.30, "iron-rest": 0.14, "iron-forms": 0.18 } as Record<string, number>)[parts[k].name] ?? 0.3,
    // (Round the bed where the pigs are cast, and over the bridge.)
    stroll: (d) => along([[-3.95, 12.6], [3.95, 12.6], [3.95, BRIDGE.z], [-3.95, BRIDGE.z]], d),
    stands: [1, 2, 3, HIDES].map((k) => ({ part: k, x: k === HIDES ? 0.6 : 0.3, y: 0, z: k === HIDES ? 17.5 : 16.2 })),
    spots: ironSpots(space), cast: (c) => ironFolk(house, c),
  };
  return house;
}

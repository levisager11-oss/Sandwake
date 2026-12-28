// The house of a haven in the salt: the long white hall, three rooms behind doors in its long walls, and a chamber under the crust of the lake, behind a hatch at the bottom of the basin.
import { along, doorBeside, placed, throughDoor, type House, type Part } from "../house";
import { ROOMS } from "../rooms";
import { CURTAIN } from "../dunes/door";
import { saltFolk } from "./folk";
import { GARDEN } from "./garden";
import { BASIN, POOL, POOLS, SALT, SIDES } from "./hall";
import { PAN } from "./pan";
import { GLOW } from "./rest";
import { SHELLS } from "./shells";
import { saltSpots } from "./spots";

/** Which part each room is, whatever door it lies behind. */
export const GARDEN_AT = 1, PAN_AT = 2, REST_AT = 3, SHELLS_AT = 4;
export function saltHouse(variant: number): House {
  const kind = ((variant % 3) + 3) % 3, beside = (name: Part["name"], j: number): Part => { const { side, z } = SIDES[j]; return { name, room: ROOMS[name](), turn: side * Math.PI / 2, x: side * (SALT.w - 12.6), z }; };
  // (Which room lies behind which door is another thing in every haven.)
  const at = [[1, 2, 0], [2, 0, 1], [0, 1, 2]][kind], parts: Part[] = [{ name: "salt-hall", room: ROOMS["salt-hall"](), turn: 0 }, beside("salt-garden", at[0]), beside("salt-pan", at[1]), beside("salt-rest", at[2]), { name: "salt-shells", room: ROOMS["salt-shells"](), turn: Math.PI, x: 0, z: BASIN.z0 + 13.2 }];
  const q = { x: 0, z: 0 }, { into, back } = placed(parts), doors = [0, 1, 2].map((j) => 1 + at.indexOf(j));
  const part = (x: number, z: number): number => { if (z < SALT.z0 - 0.05) return SHELLS_AT; if (Math.abs(x) < SALT.w + 0.85) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (q.z > 13.4 && Math.abs(q.x) < 4.6) return k; } return 0; };
  const space = { parts, into, back, part }, house: House = {
    kind: "salt", ...space, doors, opened: 0,
    floor(x, z, y) { const k = part(x, z); if (k === 0) return y < -0.12 && z < BASIN.z0 && Math.abs(x) < POOL ? BASIN.floor : parts[0].room.floor(x, z, y); into(k, x, z, q); return parts[k].room.floor(q.x, q.z, y); },
    solid(p, y, open) {
      const k = part(p.x, p.z), low = y < BASIN.floor + 0.6;
      if (k === 0) {
        // (Below, at the end of the basin: through the hatch, if it is open.)
        if (low && p.z < BASIN.z0 + 0.45) { if (house.opened < 1 || !open(SHELLS_AT)) { p.z = Math.max(p.z, BASIN.z0 + 0.45); return; } parts[0].room.solid(p, y); return; }
        for (let n = 0; n < 2; n++) { if (y > -0.12) for (const j of [1, 2, 3]) { into(j, p.x, p.z, q); if (doorBeside(q, CURTAIN)) back(j, q.x, q.z, p); if (open(j) && throughDoor(q)) { back(j, q.x, q.z, p); return; } } parts[0].room.solid(p, y); } return;
      }
      into(k, p.x, p.z, q); if (k === SHELLS_AT && !open(k)) q.z = Math.min(q.z, 13.2); parts[k].room.solid(q, y); back(k, q.x, q.z, p);
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true;
      // Down through the hatch one sees only what lies in line with it.
      if (k === SHELLS_AT || now === SHELLS_AT) { if (house.opened <= 0) return false; const other = now === SHELLS_AT ? k : now; if (other !== 0) return false; if (now === SHELLS_AT) { into(SHELLS_AT, x, z, q); return Math.abs(q.x) < BASIN.hatch + 0.3 + 0.9 * Math.max(0, q.z - 14); } return z < -4.5 && Math.abs(x) < POOL + 1.4 && z > BASIN.z0 - 0.5; }
      const through = (j: number): boolean => { into(j, x, z, q); return Math.abs(q.x) < 0.85 + 0.35 + 2 * 0.85 / 0.6 * Math.max(0, 12.6 - q.z, q.z - 14); };
      if (now === 0) return through(k); return through(now) && (k === 0 || through(k));
    },
    way(k, out) { back(k, 0, 13.2, out); },
    tile: { part: SHELLS_AT, x: 0, y: SHELLS.y + SHELLS.high, z: SHELLS.z + SHELLS.pillar }, board: { part: REST_AT, x: GLOW.table[0], y: GLOW.high, z: GLOW.table[1] }, cloths: [],
    sounds: [{ kind: "fire", part: PAN_AT, x: PAN.at[0], y: 0.3, z: PAN.at[1] - 0.9, much: 0.8 }, { kind: "bubbling", part: PAN_AT, x: PAN.at[0], y: PAN.rim, z: PAN.at[1], much: 1 }, { kind: "drip", part: GARDEN_AT, x: 0, y: 0.5, z: (GARDEN.trough.a + GARDEN.trough.b) / 2, much: 1 }, { kind: "drip", part: SHELLS_AT, x: 0, y: SHELLS.y + 0.2, z: SHELLS.z, much: 1 },
      { kind: "falls", part: 0, x: 0, y: -0.3, z: POOLS[1].z1, much: 0.7, works: true }, { kind: "falls", part: 0, x: 0, y: -2, z: BASIN.z0 + 1, much: 1, works: true }, { kind: "sleeper", part: REST_AT, x: GLOW.w + 0.6, y: 0.7, z: 18.0, much: 1 }],
    echo: (k) => [1, 0.34, 0.30, 0.12, 0.72][k], stroll: (s) => along([[3.75, 14], [-3.75, 14], [-3.75, -15.9], [3.75, -15.9]], s), stands: [[GARDEN_AT, 0, 17.2], [PAN_AT, 0.3, 16.4], [REST_AT, 0.7, 15.6], [SHELLS_AT, 0.4, 19.2]].map(([p, x, z]) => ({ part: p, x, y: 0, z })),
    spots: saltSpots(space), cast: (c) => saltFolk(house, c),
  };
  return house;
}

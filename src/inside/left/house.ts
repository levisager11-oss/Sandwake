// The house of an abandoned haven: the buried hall, two rooms behind doors that are still free, and a passage behind the third, which a drift has filled up to its arch. The bell makes the sand run (`opened`); the draught knows the way.
import { along, placed, type House, type Part } from "../house";
import { ROOMS } from "../rooms";
import { DOOR } from "../dunes/door";
import { doorway } from "../dunes/hall";
import { leftFolk } from "./folk";
import { EMPTY, inPassage, lastSteps, PASSAGE, TILE_AT } from "./hidden";
import { leftSpots } from "./spots";
import { DOORS, DRIFT, drift, HALL, trailTo, type Print } from "./shape";

/** Which part each room is, whatever door it lies behind. */
export const HEARTH_AT = 1, REST_AT = 2, HIDDEN_AT = 3;
/** Behind which door the hearth, the place to rest and the passage lie. */
const ORDERS = [[0, 1, 2], [2, 0, 1], [1, 2, 0]] as const;
const HALF = DOOR.half, DEEP = 0.6, TO = 13.45;
export const orderOf = (variant: number): readonly [number, number, number] => ORDERS[((variant % 3) + 3) % 3];

export function leftHouse(variant: number): House {
  const order = orderOf(variant), parts: Part[] = [{ name: "left-hall", room: ROOMS["left-hall"](), turn: 0 }, ...(["left-hearth", "left-rest", "left-hidden"] as const).map((name, i) => ({ name, room: ROOMS[name](), turn: DOORS[order[i]] }))];
  const q = { x: 0, z: 0 }, o = { x: 0, z: 0 }, { into, back } = placed(parts), hall = parts[0].room;
  const part = (x: number, z: number): number => { if (Math.hypot(x, z) < TO - 0.1) return 0; for (const k of [1, 2, 3]) { into(k, x, z, q); if (q.z > TO && Math.abs(q.x) < (k === HIDDEN_AT ? 5.6 : 4.6)) return k; } return 0; };
  const house: House = {
    kind: "left", parts, into, back, part, opened: 0,
    floor(x, z, y) {
      const k = part(x, z); into(k, x, z, q); if (k) return parts[k].room.floor(q.x, q.z, y); let h = y < 3.4 && ways(x, z) ? 0 : hall.floor(x, z, y);
      if (h > -50 && y < 3.4) { into(HIDDEN_AT, x, z, q); if (Math.abs(q.x) < DRIFT.x && q.z > DRIFT.z0) h = Math.max(h, drift(q.x, q.z, house.opened)); } return h;
    },
    solid(at, y, open) {
      const k = part(at.x, at.z);
      if (k) { into(k, at.x, at.z, q); parts[k].room.solid(q, y); back(k, q.x, q.z, at); return; }
      const through = (): boolean => { if (y < 3) for (const j of [1, 2, 3]) { into(j, at.x, at.z, q); if (q.z < 11.5 || Math.abs(q.x) > 2.2 || !open(j) || j === HIDDEN_AT && house.opened < 1) continue; if (doorway(q, HALF, 99)) { back(j, q.x, q.z, at); return true; } } return false; };
      if (through()) return; hall.solid(at, y); if (y < 3.4) { into(HIDDEN_AT, at.x, at.z, q); if (house.opened < 1) { /* (Up the drift one gets no farther than to where the arch begins.) */ if (Math.abs(q.x) < 2.4 && q.z > 11.15) { q.z = 11.15; back(HIDDEN_AT, q.x, q.z, at); } } } through();
    },
    seen(k, x, z) {
      const now = part(x, z); if (k === now) return true; if ((k === HIDDEN_AT || now === HIDDEN_AT) && house.opened < 0.2) return false;
      const past = (j: number): boolean => { into(j, x, z, q); return Math.abs(q.x) < HALF + 0.35 + 2 * HALF / DEEP * Math.max(0, HALL.r - q.z, q.z - 14); };
      if (now === HIDDEN_AT) { into(HIDDEN_AT, x, z, q); if (Math.atan2(q.z - PASSAGE.z, q.x - PASSAGE.x) > PASSAGE.from + 0.35) return false; return k === 0; } if (now === 0) return past(k); if (!past(now)) return false; if (k === 0) return true;
      // (Out of one room into another one sees only what stands in line with both doors.)
      house.way(k, o); into(now, o.x, o.z, o); into(now, x, z, q); if (o.z > 12) return false; return Math.abs(q.x + (o.x - q.x) * (q.z - 13.3) / (q.z - o.z)) < HALF + 0.5;
    },
    // (No curtains are left: the doors stand open, and behind them it is dark.)
    doors: [], way(k, out) { back(k, 0, 13.2, out); },
    tile: { part: HIDDEN_AT, x: inPassage(TILE_AT.a, TILE_AT.r)[0], y: TILE_AT.high, z: inPassage(TILE_AT.a, TILE_AT.r)[2] }, /* (Nobody to play with: the board there is only a thing.) */ board: { part: -1, x: 0, y: 0, z: 0 }, cloths: [],
    sounds: [{ kind: "draught", part: HIDDEN_AT, x: 0, y: 1.6, z: 13.0, much: 1, works: true }, { kind: "draught", part: 0, x: -7, y: 13, z: -5.8, much: 0.35 }, { kind: "well", part: 0, x: 0, y: -2, z: 0, much: 0.35 }],
    echo: (k) => [1, 0.42, 0.30, 0.62][k], stroll: (s) => along([[6.6, 5.6], [2.4, 7.8], [-3.6, 7.2], [-7.4, 2.4], [-6.0, -0.6], [-0.6, -7.0], [5.4, -5.4], [7.6, 0.4]], s),
    stands: [[HEARTH_AT, 0.2, 16.6], [REST_AT, 0.6, 15.6], [HIDDEN_AT, inPassage(0.1, 8.6)[0], inPassage(0.1, 8.6)[2]]].map(([p, x, z]) => ({ part: p, x, y: 0, z })),
    spots: null!, cast: (c) => leftFolk(house, c),
  };
  /** In the way through the wall behind one of the doors, where the hall's own floor ends. */
  function ways(x: number, z: number): boolean { if (Math.hypot(x, z) < HALL.r - 0.4) return false; for (const j of [1, 2, 3]) { into(j, x, z, q); if (q.z > 12 && Math.abs(q.x) < HALF) return true; } return false; }
  return Object.assign(house, { spots: leftSpots(house) });
}
/** Where the door behind the drift is, in the hall. */
export function DOOR_AT(house: House): { x: number; z: number } { const o = { x: 0, z: 0 }; house.back(HIDDEN_AT, 0, HALL.r, o); return o; }
/** All footprints of whoever was here before, in the space of the house: through the hall up to the drift; and behind it along the picture. (There, in the dust, they are fainter.) */
export function printsIn(house: House): (Print & { deep: number })[] {
  const { turn } = house.parts[HIDDEN_AT], o = { x: 0, z: 0 }, j = DOORS.indexOf(turn); return [...trailTo(j).map((p) => ({ ...p, deep: 0.85 })), ...lastSteps().map((p) => { house.back(HIDDEN_AT, p.x, p.z, o); return { x: o.x, z: o.z, yaw: p.yaw - turn, left: p.left, deep: 0.7 }; })];
}
/** Which way the draught goes from there: out of the rooms into the hall, in the hall to the door behind the drift, and behind that along the picture to its end. */
export function wayTo(house: House, x: number, z: number, out: { x: number; z: number }): void {
  const k = house.part(x, z), q = { x: 0, z: 0 }; if (k === HIDDEN_AT) { house.into(k, x, z, q); const a = Math.atan2(q.z - PASSAGE.z, q.x - PASSAGE.x), b = Math.min(EMPTY, a + 0.35), [px, , pz] = inPassage(b, b >= EMPTY ? PASSAGE.out : 8.7); house.back(k, px, pz, out); } else house.way(k || HIDDEN_AT, out);
  const dx = out.x - x, dz = out.z - z, l = Math.hypot(dx, dz) || 1; out.x = dx / l; out.z = dz / l;
}

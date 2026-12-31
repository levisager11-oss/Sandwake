// The belly of the whale as a house: one room, no gate, no door, nobody who lives there. It begins when one is swallowed and ends when one is thrown out (stay.ts); what one finds in it is one's own aircraft, wedged in, and what has lain there for a hundred years. How it goes on from there: visit.ts.
import { oval } from "../../walk/walker";
import type { Berth, House, Part } from "../house";
import { along } from "../house";
import { ROOMS } from "../rooms";
import { stands } from "./finds";
import { keepsIn } from "./hall";
import { BERTHS, BLOW_AT, floorAt, WAKES } from "./shape";
import { gripFrom, holdAt, lonely, type Mate, type Whaled } from "./visit";

const NONE = { part: 99, x: 0, y: -99, z: 0 } as const;
type At = { x: number; z: number };
/** Where a friend's aircraft lies. */
export const berthOf = (m: Mate): Berth => ({ ...BERTHS[m.seat], ...m.prints });
export function whaleHouse(whale: Whaled = lonely()): House {
  const room = ROOMS["whale-hall"](), parts: Part[] = [{ name: "whale-hall", room, turn: 0 }], same = (_: number, x: number, z: number, out: At): void => { out.x = x; out.z = z; }, { seat } = whale; Object.assign(room.gate, WAKES[seat]);
  const berth: Berth = { ...BERTHS[seat], long: 0, wide: 0, back: 0 }, others = (): { seat: number; berth: Berth; much: readonly number[] }[] => whale.mates.map((m) => ({ seat: m.seat, berth: berthOf(m), much: m.much }));
  /** Not in any of the aircraft that lie there, nor in the spar and the anchor that hold one's own (the spar only as long as it stands). */
  const hulls = (at: At): void => { for (const [b, much] of [[berth, whale.visit.much], ...whale.mates.map((m) => [berthOf(m), m.much] as const)] as const) { if (!b.long) continue; oval(at, b.x, b.z, b.yaw, b.long, b.wide); for (const [k, r] of [[0, 0.42], [2, 0.55]] as const) { if (k === 0 && much[0] >= 1) continue; const [x, , z] = holdAt(b, k), dx = at.x - x, dz = at.z - z, d = Math.hypot(dx, dz) || 1e-6; if (d < r) { at.x = x + dx / d * r; at.z = z + dz / d * r; } } } };
  return {
    kind: "whale", parts, part: () => 0, into: same, back: same, opened: 1, berth, whale, floor: (x, z) => floorAt(x, z),
    // (The walls have the last word: between them and the largest hull there is room for one on either side.)
    solid(at) { for (let n = 0; n < 2; n++) { hulls(at); stands(at); keepsIn(at); } }, seen: () => true, doors: [], way(_, out) { out.x = out.z = 0; }, tile: { ...NONE }, board: { ...NONE }, cloths: [], echo: () => 0.8,
    // (The wind that rises when it breathes, and sand that always runs somewhere.)
    sounds: [{ kind: "wind", part: 0, x: BLOW_AT[0], y: 6, z: BLOW_AT[2], much: 1, works: true }, { kind: "sand", part: 0, x: BLOW_AT[0], y: 0.3, z: BLOW_AT[2], much: 0.55 }],
    stroll: (d) => along([[-3.4, 9], [-3.6, -1], [-3.6, -8], [0, -12.5], [3.6, -9], [3.4, -0.6], [3.7, 2], [3.9, 9], [0, 12.5]], d), stands: [],
    spots: { seats: [], out: 0, seat: () => null, window: () => false, /* (Whoever sits in their aircraft reaches nothing any more: else a word flashes up as one climbs in.) */ works: (x, y, z, yaw) => !whale.visit.seated && gripFrom({ x, y, z, yaw }, whale.visit, seat, berth, others(), whale.may) !== null },
    cast: () => ({ player: -1, guides: [], talkers: null, last: { part: 0, x: 0, z: 0, yaw: 0, does: "stands" }, found: () => true, near: () => true, leaving: () => false, path: (_, to) => [{ x: to.x, z: to.z }] }),
  };
}

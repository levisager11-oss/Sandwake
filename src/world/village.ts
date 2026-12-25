// The sunken villages in the bays of the coast (bays.ts): where each stands, what keeps a walker out of its walls and on its stairs, how dark it is in there, and what
// has been left. The water that covers them twice a day is told by tide.ts; they themselves do not know of it.
import { heading, out } from "./couriers";
import { BAYS, ownOf, type Bay } from "./bays";
import { inHouse, LANE, TOWER, VAULT, villageOf, type Village } from "./village-form";
import { darkAt, deckAt, floorIn, inTower, keepOut, shelterAt, stoneAt } from "./village-ground";
import type { Find, FindKind, Place } from "./places";

export interface VillagePlace extends Place { village: Village; bay: Bay; /** Height of the bare ground in its own space. */ land(x: number, z: number): number; /** Metres to its bell. */ bell(x: number, y: number, z: number): number }
export const isVillage = (p: Place): p is VillagePlace => p.kind === "village";
/** Nothing of it lies farther from its middle (m). */
export const REACH = 68;

const { abs, hypot } = Math;
/** Which of the bays lies in the square with this middle, or -1. */
export const bayIn = (mx: number, mz: number, side: number): number => BAYS.findIndex((q) => abs(q.x - mx) <= side / 2 && abs(q.z - mz) <= side / 2);

/** In small steps. */
export function* raiseVillage(i: number, j: number, n: number, ground: (x: number, z: number) => number): Generator<undefined, VillagePlace> {
  const bay = BAYS[n], { x, z, turn } = bay, mirror = bay.side < 0, seat = { x, z, turn, mirror }, village = villageOf(n);
  yield;
  const land = (a: number, b: number): number => { const w = out(seat, a, b); return ground(w.x, w.z); }, own = (wx: number, wz: number): [number, number] => ownOf(bay, wx, wz);
  const place: VillagePlace = {
    kind: "village", i, j, x, z, turn, mirror, seed: 0.21 + 0.17 * n, layout: 0, craft: "heron", age: 0.85, finds: [], heaps: [], village, bay, land,
    bell(wx, wy, wz) { const [a, b] = own(wx, wz); return hypot(a - TOWER.x, wy - TOWER.bell - 1.5, b - TOWER.z); },
    // (What one can stand on beside the ground: the quay.)
    mound(wx, wz) { const [a, b] = own(wx, wz); return b > -30 || abs(a) > 30 ? 0 : deckAt(a, b, ground(wx, wz)); },
    solid(at, y) {
      if (hypot(at.x - x, at.z - z) > REACH) return;
      const [a, b] = own(at.x, at.z), to = { x: a, z: b };
      keepOut(village, to, y);
      if (hypot(to.x - a, to.z - b) < 1e-9) return;
      const w = out(seat, to.x, to.z); at.x = w.x; at.z = w.z;
    },
    floor(wx, wz, y) { return hypot(wx - x, wz - z) > REACH ? -Infinity : floorIn(...own(wx, wz), y); },
    dark(wx, wz, y) { const [a, b] = own(wx, wz); return darkAt(a, (y ?? LANE) + 1.6, b); },
    shelter(wx, wz, y) { const [a, b] = own(wx, wz); return shelterAt(a, (y ?? LANE) + 1.6, b); },
    firm(wx, wz, y) { const [a, b] = own(wx, wz); return floorIn(a, b, y) > -1e9 && (inTower(a, b) || (y ?? 0) > -1.9) || deckAt(a, b, ground(wx, wz)) > 0.02 ? 1 : 0; },
    stone(wx, wy, wz) { const [a, b] = own(wx, wz); return stoneAt(village, a, wy, b); },
  };
  yield;
  const put = (kind: FindKind, a: number, b: number, y: number, face: number, tilt = 0): void => { place.finds.push({ ...out(seat, a, b), y, kind, turn: heading(seat, face), tilt: mirror ? -tilt : tilt } satisfies Find); };
  // Beside the bell, where it always stays dry; in two of the houses and in the church; and at the far end of the vault, into which the water comes first.
  put("part", TOWER.x - 1.75, TOWER.z - 1.7, TOWER.bell + 0.17, 1.1);
  { const [a, b] = inHouse(village.houses[2], -3.6, -2.1); put("cargo", a, b, land(a, b) + 0.19, 0.5, 0.05); }
  yield;
  { const [a, b] = inHouse(village.houses[6], 3.3, -1.9); put("part", a, b, land(a, b) + 0.12, 2.0); }
  put("cargo", 15.9, 17.9, land(15.9, 17.9) + 0.19, 0.9, 0.06);
  put("rare", VAULT.x - 0.7, VAULT.z + VAULT.b - 0.9, land(VAULT.x - 0.7, VAULT.z + VAULT.b - 0.9) + 0.07, 0.5);
  return place;
}

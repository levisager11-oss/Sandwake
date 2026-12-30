// Legs of journeys as they are really flown: from haven to haven, in all lands. For tests that ask many of them.
import { firstWay, newJourney, ways } from "../src/run/journey";
import { STARTS, placeAt } from "../src/world/day";
import { BEGINNINGS, landAt, LANDS, type Land } from "../src/world/lands";
import { rand2 } from "../src/world/noise";

export interface Leg { seed: number; leg: number; from: { x: number; z: number }; to: { x: number; z: number }; danger: 1 | 2; land: Land | "dunes" }
/** `many` legs of journeys that begin in every land in turn, each some legs long. */
export function* legs(many: number, long = 10): Generator<Leg> {
  const starts = [...STARTS.map((h) => ({ ...placeAt(h), heading: h })), ...LANDS.map((l) => BEGINNINGS[l])];
  for (let n = 0, j = 0; n < many; j++) {
    const at = starts[(j * 5) % starts.length], w = firstWay(at.x, at.z, at.heading + j); if (!w) continue;
    const seed = 1000 + 37 * j; let here = w.to, heading = at.heading + j;
    for (let leg = 2; leg < 2 + long && n < many; leg++, n++) {
      const all = ways({ ...newJourney(seed, here), legs: leg - 1 }, here.x, here.z, heading); if (!all.length) break;
      const { to } = all[Math.floor(rand2(seed, leg, 5) * all.length)], l = landAt((here.x + to.x) / 2, (here.z + to.z) / 2);
      yield { seed, leg, from: { x: here.x, z: here.z }, to: { x: to.x, z: to.z }, danger: rand2(seed, leg, 6) < 0.5 ? 1 : 2, land: l.land ?? "dunes" };
      heading = Math.atan2(to.x - here.x, -(to.z - here.z)); here = to;
    }
  }
}

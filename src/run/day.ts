// The daily run: from midnight UTC on everybody has the same start, the same hour, storm, offers and raiders, and the same
// aircraft. Three tries, the best one counts. No picture in here.
import { FIRST, type FirstCraft } from "../flight/spec";
import { height } from "../world/dunes";
import { havensNear } from "../world/havens";
import type { Land } from "../world/lands";
import { rand2 } from "../world/noise";
import { nearest, type Near } from "../world/rocks";
import { firstWay } from "./journey";

export const TRIES = 3;
/** Whoever is down again sooner than this (s) has not used up a try. */
export const COUNTS = 30;

export interface Day {
  /** The day itself, such as "2026-12-25". */
  id: string;
  seed: number; craft: FirstCraft; hour: number;
  x: number; z: number; heading: number;
}
/** What one has done on a day. */
export interface Tries { id: string; used: number; best: number }

/** Hours with good light, for a flight that takes a few minutes: morning, noon, evening, and now and then a night. */
const HOURS = [7, 8.2, 9.6, 13.2, 15.4, 16.4, 17.2, 17.8, 20.6] as const;
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };

/** (The four there were from the start, for good: whoever flies a day that is long past finds it as it was.) */
const turns = (round: number): FirstCraft[] => [...FIRST].sort((a, b) => rand2(round, FIRST.indexOf(a), 302) - rand2(round, FIRST.indexOf(b), 302));

export const idOf = (now: Date): string => now.toISOString().slice(0, 10);
/** From this day on one day in three begins in one of the other lands. (All days before it stay as they were dealt out.) */
export const LANDS_FROM = "2027-01-02";
/** From this day on one chooses how much to dare, as on every journey: three ways, their missions and what waits on them. Days before it keep the ways they were dealt out with. */
export const WAYS_FROM = "2027-03-01";
/** Where they can begin: x, z and heading, over ground of that land with free air ahead, some eight kilometres before one of its havens. Looking for such a place takes too long while the game loads.
 * tests/day.test.ts looks after them. Once 1.1 is out none may change any more, or a day would not be the same for everybody. */
export const AWAY: readonly (readonly [Land, number, number, number])[] = [
  ["salt", -77128, 22218, 2.181], ["salt", -85269, 10144, -0.951], ["salt", -63552, 520, -2.180], ["salt", -65080, -22247, 2.391], ["salt", -98520, -12189, 1.065], ["salt", -99427, 18994, 1.231], // to Rhost, Yldan, Hollin, Gorrim, Umbrin, Thaddel
  ["black", 97254, -476, -0.951], ["black", 78772, -11544, -2.180], ["black", 63415, 19112, 1.065], ["black", 73312, 17741, 1.218], ["black", 77517, 695, -2.128], ["black", 83008, 3433, 1.845], // to Hesk, Rusk, Ossen, Brack, Mirrow, Two Lamps
  ["canyon", 20142, -72700, 2.181], ["canyon", 19903, -73280, -2.180], ["canyon", 8152, -95719, 2.391], ["canyon", -12446, -87472, 1.065], ["canyon", 6852, -59032, 1.231], ["canyon", -24604, -70428, 1.685], // to Old Ketter, Sevrin, Brack, Zarrel, Hollin, Vesk
  ["coast", 19659, 54498, -1.311], ["coast", -11289, 51662, -1.771], ["coast", 27993, 54855, 1.316], ["coast", 3982, 50152, 1.852], ["coast", 13073, 52294, -1.361], ["coast", -29554, 54335, -1.426], // to Torvane, Karrow, Jorrin, Torvane, Korr, Sevrin
];
/** Everything about a day follows from its date. */
export function dayOf(id: string): Day {
  const n = Math.round(Date.parse(id + "T00:00:00Z") / 864e5), luck = (k: number): number => rand2(n, k, 301), hour = HOURS[Math.floor(luck(1) * HOURS.length)];
  // Never the same aircraft two days in a row: they take turns, in an order that changes with every round of four.
  const round = Math.floor(n / 4), order = turns(round);
  if (order[0] === turns(round - 1)[3]) [order[0], order[1]] = [order[1], order[0]];
  const craft = order[n - round * 4];
  if (id >= LANDS_FROM && luck(6) < 1 / 3) { const [, x, z, heading] = AWAY[Math.floor(luck(7) * AWAY.length)]; return { id, seed: 700000 + n, craft, hour, x, z, heading }; }
  // Some eight kilometres before a haven one flies towards, with free air round the start.
  const all = havensNear(0, 0, 38000);
  for (let k = 0; ; k++) {
    const to = all[Math.floor(rand2(n, 10 + k, 303) * all.length)], a = to.wall + (rand2(n, 40 + k, 304) - 0.5) * 1.6, far = 7600 + 1100 * rand2(n, 70 + k, 305), x = Math.round(to.x - Math.sin(a) * far), z = Math.round(to.z + Math.cos(a) * far), y = height(x, z) + 45;
    if (k < 60 && (nearest(x, y, z, near).d < 110 || nearest(x + Math.sin(a) * 160, y, z - Math.cos(a) * 160, near).d < 90 || firstWay(x, z, a)?.to !== to)) continue;
    return { id, seed: 700000 + n, craft, hour, x, z, heading: a };
  }
}

/** How many tries are left; and what has been done today, or nothing yet. */
export const today = (t: Tries | null, id: string): Tries => t?.id === id ? t : { id, used: 0, best: 0 };
export const triesLeft = (t: Tries): number => Math.max(0, TRIES - t.used);
/** Seconds until the next day begins. */
export const untilNext = (now: Date): number => 86400 - (now.getTime() / 1000) % 86400;

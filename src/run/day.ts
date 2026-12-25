// The daily run: from midnight UTC on everybody has the same start, the same hour, storm, offers and raiders, and the same
// aircraft. Three tries, the best one counts. No picture in here.
import { FIRST, type FirstCraft } from "../flight/spec";
import { height } from "../world/dunes";
import { havensNear } from "../world/havens";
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
/** Everything about a day follows from its date. */
export function dayOf(id: string): Day {
  const n = Math.round(Date.parse(id + "T00:00:00Z") / 864e5), luck = (k: number): number => rand2(n, k, 301), hour = HOURS[Math.floor(luck(1) * HOURS.length)];
  // Never the same aircraft two days in a row: they take turns, in an order that changes with every round of four.
  const round = Math.floor(n / 4), order = turns(round);
  if (order[0] === turns(round - 1)[3]) [order[0], order[1]] = [order[1], order[0]];
  const craft = order[n - round * 4];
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

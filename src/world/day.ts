// The hours of the day while you fly: a day and a night in 20 minutes, the night shorter.

/** Seconds from sunrise (6:00) to sunset (18:00), and from there to the next sunrise. */
export const DAY = 13 * 60, NIGHT = 7 * 60;
/** Hours at which a flight may begin: each has its own light. The first one is the first flight ever:
 * three minutes later, when it reaches its haven, the sun is just about to go down. */
export const STARTS = [15.2, 7.1, 16.6, 20.8, 9.4, 17.3, 6.4, 13.6] as const;
/** Where the flight begins at each of these hours: chosen by hand, with rock in
 * sight and a haven about 8 km ahead, flying across the light: that way it models every dune. */
const PLACES: Record<typeof STARTS[number], readonly [number, number]> = {
  16.6: [2579, -30152], 7.1: [-27198, 16881], 15.2: [-20494, -6461], 20.8: [-5226, 28945], 9.4: [30558, -19169], 17.3: [-10130, -4400], 6.4: [-29195, 10087], 13.6: [-20661, 21706],
};
export function placeAt(hour: number): { x: number; z: number } {
  const at = STARTS.reduce((a, b) => Math.abs(b - hour) < Math.abs(a - hour) ? b : a), [x, z] = PLACES[at];
  return { x, z };
}
/** An hour for browsers that keep nothing: otherwise every visit would begin with the same flight. */
export const anyStart = (chance: number): number => STARTS[Math.min(STARTS.length - 1, Math.floor(chance * STARTS.length))];
/** The hour for the next flight, never one of the last three. `chance` from 0 to 1. */
export function nextStart(past: readonly number[], chance: number): number {
  if (!past.length) return STARTS[0];
  const open = STARTS.filter((h) => !past.slice(-3).includes(h));
  return open[Math.min(open.length - 1, Math.floor(chance * open.length))];
}

const smooth = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Hours that pass in a second at an hour of the day.. */
export function pace(hour: number): number {
  const light = smooth(6, 7, hour) * (1 - smooth(18, 19, hour));
  return NIGHT_PACE + (DAY_PACE - NIGHT_PACE) * light;
}
const DAY_PACE = 12 / DAY, NIGHT_PACE = 12 / NIGHT;

/** The hour some seconds later, from 0 to 24. */
export function later(hour: number, seconds: number): number {
  const h = (hour + pace(hour) * seconds) % 24;
  return h < 0 ? h + 24 : h;
}

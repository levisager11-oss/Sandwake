// The hours of the day while you fly: a day and a night in 20 minutes, the night shorter.

/** Seconds from sunrise (6:00) to sunset (18:00), and from there to the next sunrise. */
export const DAY = 13 * 60, NIGHT = 7 * 60;
/** Hours at which a flight may begin: each has its own light. The first one is the first flight ever. */
export const STARTS = [16.6, 7.1, 15.2, 20.8, 9.4, 17.3, 6.4, 13.6] as const;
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

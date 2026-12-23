// The hours of the day while you fly: a day and a night in 20 minutes, the night shorter.

/** Seconds from sunrise (6:00) to sunset (18:00), and from there to the next sunrise. */
export const DAY = 13 * 60, NIGHT = 7 * 60;
/** The hour a flight begins. */
export const START_HOUR = 15;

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

// Now and then a storm passes over the roof of a haven while one is inside: the day grows dark and brown, the flames cower, sand trickles through the holes of the dome. Nobody is in danger; that is the point of a roof.
export interface Gust { /** How much of it is overhead just now, 0 to 1. */ over: number; /** Seconds until the next one comes; below 0: for so long it has been here. */ next: number; /** How long this one lasts (s). */ lasts: number }
export const RISES = 15, FALLS = 20;
const smooth = (t: number): number => { t = t < 0 ? 0 : t > 1 ? 1 : t; return t * t * (3 - 2 * t); };
export const newGust = (dice: () => number): Gust => ({ over: 0, next: 95 + 110 * dice(), lasts: 60 + 25 * dice() });
export function stepGust(g: Gust, dt: number, dice: () => number): void {
  g.next -= dt; const t = -g.next; if (t < 0) { g.over = 0; return; }
  if (t > g.lasts) { g.over = 0; g.next = 260 + 200 * dice(); g.lasts = 60 + 25 * dice(); return; }
  g.over = Math.min(smooth(t / RISES), smooth((g.lasts - t) / FALLS));
}

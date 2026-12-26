// How old something is that another device has just said, though its clock is not ours: every word carries the time it was said at, and
// the last one it has heard from us. The quickest there and back of late tells best what the clocks differ by.

/** How long a round trip counts (ms), the longest that is believed, and what two of them may contradict each other by. */
const COUNTS = 20000, LONGEST = 5000, SLACK = 8;

export interface Clock {
  /** A word has come at `now` (ours), said at `theirs`. `echo`: our own time that it had heard last, and how long it had been holding that. */
  heard(theirs: number, echo: readonly [mine: number, held: number] | undefined, now: number): void;
  /** How long ago something was said (ms). */
  ago(theirs: number, now: number): number;
  /** There and back, as a rule (ms); 0: not known yet. */
  readonly loop: number;
}

export function createClock(): Clock {
  let trips: { loop: number; off: number; at: number }[] = [], quickest = Infinity, loop = 0, off = 0, known = false;
  return {
    heard(theirs, echo, now) {
      quickest = Math.min(quickest, now - theirs);
      const one = echo ? now - echo[0] - echo[1] : -1;
      if (one >= 0 && one < LONGEST) {
        const trip = { loop: one, off: now - theirs - one / 2, at: now };
        // What a trip says is right to half its length. If another cannot be true beside it, a clock has been set.
        trips = trips.filter((q) => now - q.at < COUNTS && now >= q.at && Math.abs(q.off - trip.off) <= (q.loop + trip.loop) / 2 + SLACK);
        trips.push(trip);
        const best = trips.reduce((a, b) => b.loop < a.loop ? b : a);
        off = best.off; known = true;
        loop += (one - loop) * (loop ? 0.1 : 1);
      } else if (!known) off = quickest;
    },
    ago: (theirs, now) => Math.max(0, now - theirs - off),
    get loop() { return loop; },
  };
}

// Keeps the game smooth on any device and at any quality level: when frames get slow the picture is
// drawn with fewer pixels, and with more again when there is room.
//
// Every change is a trial. A step down that did not make frames faster means the drawing is not
// what limits the device (the screen's refresh rate does, or the game's own work), so it is taken
// back and the resolution is left alone for a while. Screens show frames in whole refreshes, so one
// step can pass unseen (21 ms is shown as 33 ms, like 30 ms): a second step is tried before giving
// up. A step up that made frames slow is taken back too, and tried again only much later.

//
// Judged is the typical frame of the last moment, not the average: one long frame (loading, another
// app, a shader) says nothing about the graphics card, and must never cost sharpness. But a card that
// has become hot and needs a little more time than there is loses one picture after the other, evenly:
// the typical frame is still a good one, and the flight stutters all the time. So the share of frames
// that came a refresh late is watched as well, over some seconds.
//
// Late frames come in bursts, for reasons that have nothing to do with the number of pixels: something is being built, or the phone is
// busy with something else. A step down then seems to help, until the next burst. So where they are back soon after a step that
// was meant to be rid of them, it is taken back, and for a while only a real stutter counts: a blurred picture that stutters as
// before is worse than a sharp one.
//
// Where frames take far longer than this card has been seen to need, it is most likely not to blame (a
// phone that saves power shows 30 pictures a second whatever is drawn): then all of it happens rarely.

/** Steps of the picture's resolution, times the quality level's pixel ratio. */
export const SCALES = [1, 0.85, 0.72, 0.6, 0.5];
/** Frames slower than this are too slow (under 48 a second); faster than FAST leaves room. */
export const SLOW = 1 / 48, FAST = 1 / 55;
/** Frames that come late: this share of them is a stutter one sees; with fewer than that all is well. */
export const LOSING = 0.07, STEADY = 0.025;
/** So soon (s) late frames are back if a step down did nothing about them; and so many of them count even then. */
export const RELAPSE = 20, MANY = 0.16;

/** The step at which a level whose full resolution is `full` shows no more than the `now` pixels (per CSS pixel) of
 * the one before: a lower level must never begin by drawing more. */
export function stepFor(now: number, full: number): number {
  let i = 0;
  while (i < SCALES.length - 1 && full * SCALES[i] > now * 1.01) i++;
  return i;
}

/** The picture never gets coarser than this (real pixels per CSS pixel), where the level has `full` of them. A phone has three, and one looks at it from close by: with less
 * than this it is mush, and that is worse than now and then a late picture. A computer keeps one, as long as something else can give way (`last`: nothing can, the level is held or the lowest).
 * But where its screen has no more than one, sharpness is all there is to give: then it is six tenths of what there would be. */
export const leastOf = (full: number, touch: boolean, last: boolean): number => touch ? 1.2 : last ? Math.min(1, Math.max(0.6, 0.6 * full)) : 1;

/** Whether the graphics card can be the reason that a frame takes `frame` seconds, if behind the loading screen a
 * picture took it `took` ms: heat makes it slower by half or to half its speed, not to a third. */
export const blamed = (frame: number, took: number): boolean => took < 3 || frame * 1000 < took * 3;
/** The resolution cannot help any more, and it is still too slow: time for a lower level. */
export const tooMuch = (p: Pacer): boolean => p.spent && !p.trying && p.slowFor > 5;

export interface Pacer {
  /** Which of SCALES is in use. */
  readonly at: number;
  readonly scale: number;
  /** The time a typical frame takes (s): the last half second or so without its longest frames. */
  readonly avg: number;
  /** Share of the last seconds' frames that came late, 0 to 1. */
  readonly late: number;
  /** For how long frames have been too slow (s). */
  readonly slowFor: number;
  /** A change is being tried: wait for its verdict before judging the device. */
  readonly trying: boolean;
  /** Lowering the resolution has done what it can (or would not help): the level itself is too much. */
  readonly spent: boolean;
  /** One frame took `real` seconds. True when the scale changed (the caller resizes). */
  tick(real: number): boolean;
  /** Start again from step `at`, and judge nothing for `grace` seconds (a new level, a new scene). */
  restart(grace: number, at?: number): void;
  /** Judge nothing for a while (loading, a resize). */
  pause(grace: number): void;
}

/**
 * @param canLower whether the scale at index `at` may still be lowered (the pixel ratio has a floor)
 * @param likely whether the graphics card can be the reason for frames that take this long (s)
 * @param bold for a phone, which goes at full speed for half a minute and is then slower for good: the first step down is a
 * double one, fewer late frames are put up with, and it is long before more is tried again. (Measured on an iPhone 17:
 * step by step it stuttered lightly for 25 seconds until the right one was found.)
 */
export function createPacer(canLower: (at: number) => boolean = () => true, likely: (frame: number) => boolean = () => true, bold = false): Pacer {
  const losing = bold ? 0.035 : LOSING, rest = bold ? 90 : 12;
  let at = 0, avg = 1 / 60, slowFor = 0, fastFor = 0, grace = 4;
  let upWait = 4, downBlock = 0, blockLen = 20;
  let trial: { dir: -1 | 1; before: number; late: number; left: number; origin: number; steps: number } | null = null;
  /** The last step down for the sake of late frames: where it came from, how many there were, and how long ago it was (s). And how long only many of them count: longer each time that was no help. */
  let relief: { origin: number; late: number; since: number } | null = null, deaf = 0, wrong = 0;
  const lower = () => at < SCALES.length - 1 && canLower(at);
  /** How long a change is watched, how long frames may be slow before one, and that where the card is hardly to blame (s). */
  const TRIAL = 3, PATIENCE = 1.5, DOUBT = 15;

  const LONG = 192, times = new Float32Array(LONG), sorted = new Float32Array(64), all = new Float32Array(LONG);
  let head = 0, held = 0, late = 0, ticks = 0;
  /** The mean of the last 0.6 s (at least 12 frames) without the longest sixth. */
  function typical(real: number): number {
    times[head] = real; head = (head + 1) % LONG; held = Math.min(LONG, held + 1);
    let n = 0, sum = 0;
    sorted.fill(Infinity);
    while (n < held && n < 64 && (sum < 0.6 || n < 12)) { const v = times[(head - 1 - n + LONG) % LONG]; sorted[n++] = v; sum += v; }
    if (n < 6) return avg;
    sorted.sort();
    const keep = n - Math.max(1, Math.ceil(n / 6));
    let mean = 0;
    for (let i = 0; i < keep; i++) mean += sorted[i];
    return mean / keep;
  }
  /**
   * Share of the last frames (at least a good second of them) that came a refresh late. The screen's own
   * refresh is what the quickest of them took. Where even late ones are quick enough (120 a second) none counts.
   */
  function lateOnes(): number {
    if (held < 80) return 0;
    all.fill(Infinity);
    for (let i = 0; i < held; i++) all[i] = times[(head - 1 - i + LONG) % LONG];
    all.sort();
    const limit = Math.max(1.5 * all[Math.floor(held * 0.15)], SLOW);
    let n = held;
    while (n > 0 && all[n - 1] > limit) n--;
    return (held - n) / held;
  }
  /** After a change the old frames say nothing about the new picture. */
  const forget = (): void => { held = 0; late = 0; };

  return {
    get at() { return at; },
    get scale() { return SCALES[at]; },
    get avg() { return avg; },
    get late() { return late; },
    get slowFor() { return slowFor; },
    get trying() { return trial !== null; },
    get spent() { return at >= 2 || (downBlock > 0 && likely(avg)) || !lower(); },
    restart(g, from = 0) { at = from; forget(); trial = null; fastFor = 0; slowFor = 0; downBlock = 0; relief = null; grace = g; },
    pause(g) { grace = Math.max(grace, g); },
    tick(real) {
      const changed = judge(real);
      if (changed) forget();
      return changed;
    },
  };

  function judge(real: number): boolean {
    if (!(real > 0)) return false;
    real = Math.min(real, 0.25);
    avg = typical(real);
    // (Looked at a few times a second: it changes slowly.)
    if (++ticks % 8 === 0) late = lateOnes();
    if (grace > 0) { grace -= real; return false; }
    if (relief && (relief.since += real) > RELAPSE) relief = null;
    deaf = Math.max(0, deaf - real);
    const slow = avg > SLOW || late > (deaf > 0 ? MANY : losing);
    if (slow) slowFor += real; else slowFor = Math.max(0, slowFor - real * 0.5);
    if (downBlock > 0) downBlock -= real;

    if (trial) {
      trial.left -= real;
      const t = trial;
      // A step up that is plainly too much is not watched to its end.
      if (t.left > 0 && !(t.dir > 0 && t.left < TRIAL - 0.5 && (avg > SLOW || late > 2 * losing))) return false;
      late = lateOnes();
      trial = null;
      if (t.dir > 0) {
        if (avg <= SLOW && late <= losing) return false;
        at = t.origin; upWait = Math.min(300, upWait * 2); slowFor = 0;
        return true;
      }
      // Better are quicker frames, or far fewer late ones.
      if (avg <= t.before * 0.93 || (t.late > losing && late < t.late * 0.4)) {
        // (Frames that were slow one and all are the drawing's fault, and nothing has to be watched.)
        relief = t.before <= SLOW && t.late < MANY ? { origin: t.origin, late: t.late, since: 0 } : null;
        slowFor = 0; upWait = Math.max(upWait, rest); return false;
      }
      if (t.steps < 2 && lower()) {
        at++;
        trial = { dir: -1, before: t.before, late: t.late, left: TRIAL, origin: t.origin, steps: 2 };
        return true;
      }
      at = t.origin; downBlock = blockLen; blockLen = Math.min(600, blockLen * 2);
      return true;
    }

    if (slow) {
      fastFor = 0;
      if (relief && avg <= SLOW && slowFor > PATIENCE && late > relief.late * 0.5) { at = relief.origin; relief = null; slowFor = 0; deaf = Math.min(600, rest * 2 ** wrong++); return true; }
      if (slowFor > (likely(avg) ? PATIENCE : DOUBT) && downBlock <= 0 && lower()) {
        if (!likely(avg)) blockLen = Math.max(blockLen, 300);
        trial = { dir: -1, before: avg, late, left: TRIAL, origin: at, steps: 1 };
        at++;
        if (bold && at === 1 && lower()) at++;
        return true;
      }
    } else if (avg < FAST && late < STEADY && at > 0) {
      fastFor += real;
      if (fastFor > upWait) {
        trial = { dir: 1, before: avg, late, left: TRIAL, origin: at, steps: 1 };
        at--; fastFor = 0;
        return true;
      }
    } else fastFor = 0;
    return false;
  }
}

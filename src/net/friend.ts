// A friend's aircraft as one sees it. Ten times a second one hears where it was a moment ago and what the hands did. From there it is
// flown on to now with the same flight model it is really flown with. What the last guess had wrong is not corrected at once, one would
// see that as a jerk: it stays as a difference that melts away.
import type { Controls, World } from "../core/types";
import { autopilot } from "../flight/autopilot";
import { createFlight, step, type Flight } from "../flight/flight";
import { SPECS, type Craft } from "../flight/spec";
import type { SailId } from "../render/craft/sails";
import { lay, type Word } from "./word";

/** At most so much is guessed (s), in steps of this (s). */
const GUESS = 0.45, STEP = 1 / 60;
/** How fast a difference melts (1/s) while words are younger than `FRESH` (s): older ones are wrong by more, and that is taken in more gently. And beyond which one is simply somewhere else (m). */
const MELTS = 6, FRESH = 0.13, ELSEWHERE = 60;
/** After so long without a word nobody holds the stick any more (s). */
const QUIET = 0.6;
/** Whoever has not looked for longer than this (s) does not have all of it flown on. */
const LONGEST = 1;

const PLACE = ["x", "y", "z"] as const, SPEED = ["vx", "vy", "vz"] as const, LEANS = ["heading", "pitch", "roll"] as const, RATES = ["headingRate", "pitchRate", "rollRate"] as const;
const turned = (a: number): number => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

export interface Friend {
  readonly kind: Craft; readonly sail: SailId | null;
  /** Anything has been heard at all. */
  readonly there: boolean;
  /** The flight as one sees it, and the hands as far as one knows. */
  readonly f: Flight; readonly hands: Controls;
  /** Seconds since the last word, and how far off the last guess was (m). */
  readonly silent: number; readonly off: number;
  /** In this picture it has appeared somewhere else. */
  readonly jumped: boolean;
  /** A word that was said `ago` (ms) and arrives now (ms). */
  hear(w: Word, ago: number, now: number): void;
  /** On to the picture that is shown `now` (ms). */
  step(now: number): void;
}

export function createFriend(world: World): Friend {
  let kind: Craft = "heron", sail: SailId | null = null, last = -1, there = false, jumps = false, jumped = false, heard = 0, silent = 0, off = 0, age = 0, melts = MELTS;
  /** Where the guess has it, what one sees, and the difference with its speed: place, then how it leans. */
  let real = createFlight(SPECS.heron, { x: 0, y: 0, z: 0, heading: 0, speed: 0 }), f = { ...real };
  const hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, d = new Float64Array(6), v = new Float64Array(6);
  function on(dt: number): void {
    for (let left = dt; left > 1e-6; left -= STEP) step(real, hands, world, Math.min(left, STEP));
    real.events.length = 0;
  }
  /** The guess, and what is still different, go on to `now`. */
  let at = 0;
  function onTo(now: number): void {
    const dt = Math.min(LONGEST, Math.max(0, now - at) / 1000); at = Math.max(at, now);
    if (!there || !dt) return;
    on(dt);
    // (Like a door that closes by itself without swinging through: exactly, whatever the step.)
    const e = Math.exp(-melts * dt);
    for (let k = 0; k < 6; k++) { const q = v[k] + melts * d[k]; d[k] = (d[k] + q * dt) * e; v[k] = (v[k] - melts * q * dt) * e; }
  }
  const show = (): void => {
    Object.assign(f, real);
    for (let k = 0; k < 3; k++) { f[PLACE[k]] += d[k]; f[SPEED[k]] += v[k]; f[LEANS[k]] += d[k + 3]; f[RATES[k]] += v[k + 3]; }
  };
  return {
    get kind() { return kind; }, get sail() { return sail; }, get there() { return there; }, get f() { return f; }, hands,
    get silent() { return silent; }, get off() { return off; }, get jumped() { return jumped; },
    hear(w, ago, now) {
      if (w.n <= last) return;
      last = w.n; heard = now; sail = w.s;
      age += (ago / 1000 - age) * (there ? 0.15 : 1); melts = MELTS * FRESH / Math.max(FRESH, age);
      if (w.k !== kind || !there) { kind = w.k; real = { ...real, spec: SPECS[kind], events: [] }; f = { ...real, events: [] }; }
      onTo(now); show();
      const was = { ...f };
      lay(w, real); at = now; [hands.x, hands.y, hands.beat, hands.fold] = w.h;
      on(Math.min(GUESS, ago / 1000));
      off = Math.hypot(was.x - real.x, was.y - real.y, was.z - real.z);
      jumps ||= !there || off > ELSEWHERE;
      for (let k = 0; k < 3; k++) {
        d[k] = jumps ? 0 : was[PLACE[k]] - real[PLACE[k]]; v[k] = jumps ? 0 : was[SPEED[k]] - real[SPEED[k]];
        d[k + 3] = jumps ? 0 : turned(was[LEANS[k]] - real[LEANS[k]]); v[k + 3] = jumps ? 0 : was[RATES[k]] - real[RATES[k]];
      }
      there = true;
    },
    step(now) {
      if (!there) return;
      silent = Math.max(0, (now - heard) / 1000);
      if (silent > QUIET) autopilot(real, world, hands);
      onTo(now); show();
      jumped = jumps; jumps = false;
    },
  };
}

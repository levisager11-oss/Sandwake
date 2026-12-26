// A raider that another game moves, as one sees it: flown on between two words with the wings it really has, like a friend (see friend.ts). When
// yet another game takes it over, that is a word like any other: what is different melts away.
import type { Flight } from "../flight/flight";
import { step } from "../flight/flight";
import { guide } from "../flight/guide";
import { FLARE, whirl, type Hunter } from "../run/hunt";
import { createMelt } from "./melt";
import { layRaider, type Raiding } from "./wild";

/** As in friend.ts. */
const GUESS = 0.45, STEP = 1 / 60, MELTS = 6, FRESH = 0.13, ELSEWHERE = 60, QUIET = 0.6, LONGEST = 1;
/** Nobody has said anything for so long of one that turns away: then it is gone (s). And for how long nobody is believed that one still flies which has been hit (s). */
const GONE = 4, SLOW = 1.5;

export interface Shade {
  /** Seconds since the last word. */
  readonly silent: number;
  /** From now on it is only shown: it goes on from where it was in the last picture, at `then` (ms). */
  begin(then: number): void;
  hear(r: Raiding, from: { x: number; y: number; z: number }, ago: number, now: number): void;
  /** It has been hit. Whoever moves it will say so in a moment. */
  fall(now: number): void;
  /** On to the picture that is shown `now` (ms). True: it has just come down. */
  step(now: number): boolean;
}

/** `h`: its flight, mood and lamp become what one sees. */
export function createShade(h: Hunter): Shade {
  const melt = createMelt(), hands = { x: 0, y: 0, beat: 0, fold: 0 };
  let real: Flight = { ...h.f, events: [] }, at = -1, heard = 0, silent = 0, age = 0.1, melts = MELTS, hit = -Infinity, struck = false;
  function on(dt: number): void {
    for (let left = dt; left > 1e-6 && !h.done; left -= STEP) {
      const s = Math.min(left, STEP);
      if (h.mood === "falls") struck = h.done = whirl(real, h.side, h.eyes.world.ground, s); else step(real, hands, h.eyes.world, s);
      if (h.mood === "aims") h.ready = Math.min(1, h.ready + s / FLARE); else h.ready = Math.max(0, h.ready - 3 * s);
    }
    real.events.length = 0;
  }
  function onTo(now: number): void { const dt = Math.min(LONGEST, Math.max(0, now - at) / 1000); at = Math.max(at, now); if (dt && !h.done) { on(dt); melt.on(dt, melts); } }
  function show(): void { const { events } = h.f; melt.show(real, h.f); h.f.events = events; }
  return {
    get silent() { return silent; },
    begin(then) { real = { ...h.f, events: [] }; Object.assign(hands, h.hands); at = heard = then; silent = 0; melt.from(real, real, true); },
    hear(r, from, ago, now) {
      if (at < 0) at = now;
      heard = now; onTo(now); show(); h.woken = true;
      if (h.mood === "falls" && r.mood !== 6 && now - hit < SLOW * 1000) return;
      const was = { ...h.f }, k = layRaider(r, from, real, hands); real.t = h.f.t;
      age += (ago / 1000 - age) * 0.15; melts = MELTS * FRESH / Math.max(FRESH, age);
      if (h.mood !== k.mood) { h.mood = k.mood; h.been = 0; }
      h.sure = k.sure; h.ready = k.ready; h.quiver = k.quiver; h.since = k.since; h.side = k.side;
      // (Down it lies where it has struck the sand.)
      const before = h.done; h.done = k.done; if (k.done && !before && k.mood === "falls") struck = true;
      h.eyes.follow(real.x, real.z); at = now; on(Math.min(GUESS, ago / 1000));
      melt.from(was, real, Math.hypot(was.x - real.x, was.y - real.y, was.z - real.z) > ELSEWHERE || k.done);
      show();
    },
    fall(now) { if (h.mood === "falls" || h.done || now - hit < SLOW * 1000) return; onTo(now); h.mood = "falls"; h.been = 0; h.ready = 0; h.side = real.roll < 0 ? -1 : 1; hit = now; },
    step(now) {
      if (at < 0) { at = heard = now; return false; }
      struck = false; silent = Math.max(0, (now - heard) / 1000);
      h.eyes.follow(real.x, real.z);
      // (Nobody has the stick: level and calm, over whatever comes.)
      if (silent > QUIET && h.mood !== "falls" && h.mood !== "circles") { const { ground } = h.eyes.world, low = Math.max(ground(real.x, real.z), ground(real.x + real.vx * 2, real.z + real.vz * 2)); guide(real, hands, real.y - low - 40, real.heading, 0.02, 52); if (silent > GONE && h.mood === "leaves") h.done = true; }
      // (One that waits far off has never moved.)
      if (h.mood !== "circles" || silent < QUIET && h.woken) onTo(now); else at = now;
      show(); Object.assign(h.hands, hands); Object.assign(h.last, h.f);
      return struck;
    },
  };
}

// What is on board and minds how one flies: what melts or spoils, glass, an animal that is frightened. How whole it still is stands in `cargo.state`. No picture and
// no sound in here: `events` tells both what has happened.
import type { Controls } from "../core/types";
import type { Flight } from "../flight/flight";
import { rand2 } from "../world/noise";
import type { Cargo, Task, Way } from "./journey";
import type { Raid } from "./raiders";
import type { Run } from "./run";

export interface FreightEvent {
  type:
    /** Glass touches glass in its crate; something in there has gone. */
    | "clinks" | "breaks"
    /** The animal: it draws a breath; it scrapes and snorts, and in less than a second it kicks; it kicks. */
    | "breathes" | "stirs" | "kicks";
  /** How hard, or how frightened it is, 0 to 1. */
  hard: number;
}
export interface Freight {
  readonly task: Task; readonly cargo: Cargo;
  /** How whole it would be if there were no clock, and for how long it has been under way (s). */
  whole: number; since: number;
  /** How frightened it is, 0 to 1, and the worst it has been. */
  mood: number; worst: number;
  /** Seconds until it can kick again; until it does, once it has warned (0: it has not); and of the kick itself, with which way that goes. */
  rests: number; warns: number; kicks: number; side: number; up: number;
  events: FreightEvent[];
}
/** Newly on board. `seed` is the journey's, `leg` the one that is flown. */
export interface Dice { seed: number; leg: number }
interface Own extends Freight { dice: Dice; /** The pull one is used to, the worst of the jolt that is just going through it, and how many kicks there have been; seconds until the next breath. */ used: number; jolt: number; many: number; breath: number }

export function newFreight(w: Way, dice: Dice): Freight | null {
  if (w.task.type === "carry" || w.task.type === "rescue") return null;
  const q: Own = { task: w.task, cargo: w.cargo, whole: 1, since: 0, mood: 0, worst: 0, rests: 2, warns: 0, kicks: 0, side: 1, up: 0, events: [], dice, used: 1, jolt: 0, many: 0, breath: 1 };
  return q;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** How fast one gets used to a pull (1/s); from which jolt on one hears the crate, and from which on something in it goes (times the weight): calm flying stays below the first, a dive that is caught hard is three times the second. What each jolt over that costs. */
const USED = 2.5, HEARD = 0.6, GOES = 1.05, COSTS = 0.032;
/** Harm to the hull does so much more to what is fragile. (The same as for plain cargo, see `shake`.) */
const FRAGILE = 2.2, TOUGH = 0.5;
/** An animal: from here on it kicks. So much its fear grows in a second of falling, leaning and dust, with a raider near by, and by a blow; so much calm flying takes away. */
export const KICKS = 0.6, WARNING = 0.8, /** From here on it no longer sleeps, and from here on it is afraid. */ WAKES = 0.1, UNEASY = 0.36;
const FALLING = 0.16, LEANING = 0.2, DUST = 0.3, HUNTED = 0.09, BLOW = 0.9, CALMS = 0.055;
/** From so near one it smells them (m); how long a kick lasts (s), and how hard it pushes the stick; what it costs to be frightened (1/s). */
export const LASTS = 0.42;
const SMELLS = 700, PUSHES = 0.62, LIFTS = 0.34, SUFFERS = 0.011;

/** Before a step: what the animal does to the stick, as a pilot feels the storm do it. */
export function kick(q: Freight | null, hands: Controls): void {
  if (!q || q.kicks <= 0) return;
  hands.x = clamp(hands.x + PUSHES * q.side, -1, 1); hands.y = clamp(hands.y + LIFTS * q.up, -1, 1);
}
/** After every step. `since`: how long this leg has lasted (s), on the ground too. `stands`: the aircraft stands somewhere and the pilot is on foot. */
export function freightStep(q: Freight, run: Run, f: Flight, raid: Raid | null, since: number, dt: number, stands = false): void {
  const o = q as Own, { task, cargo, dice } = o; o.since = since;
  // Every jolt: how much harder one is pressed down (or lifted) than a moment ago.
  o.used += (f.load - o.used) * (1 - Math.exp(-USED * dt));
  const now = stands || f.onSand ? 0 : Math.abs(f.load - o.used); let hit = 0;
  if (now > HEARD) o.jolt = Math.max(o.jolt, now); else if (o.jolt > 0) { hit = o.jolt; o.jolt = 0; }
  if (task.type === "glass") {
    if (hit > 0) q.events.push({ type: "clinks", hard: clamp((hit - HEARD) / 2.4, 0.08, 1) });
    const goes = Math.max(0, hit - GOES) * COSTS + run.harm * FRAGILE;
    if (goes > 0) { q.whole = Math.max(0, q.whole - goes); if (goes > 0.004) q.events.push({ type: "breaks", hard: clamp(goes * 4, 0.15, 1) }); }
  } else if (run.harm > 0 && task.type !== "rope") q.whole = Math.max(0, q.whole - run.harm * TOUGH);
  if (task.type === "animal") fear(o, run, f, raid, hit, dt, stands);
  cargo.state = q.whole * (task.type === "clock" ? Math.max(0, 1 - since / task.lasts) : 1);

  function fear(o: Own, run: Run, f: Flight, raid: Raid | null, hit: number, dt: number, stands: boolean): void {
    let more = 0;
    if (!stands && !f.onSand) more = FALLING * clamp((-f.vy - 13) / 14, 0, 1.6) + LEANING * clamp((Math.abs(f.roll) - 0.75) / 0.5, 0, 1);
    more += DUST * Math.max(run.inside, 0.5 * clamp((run.embers.ash - 0.35) * 2, 0, 1));
    if (raid) for (const r of raid.raiders) if (!r.done && r.far < SMELLS && (r.mood === "comes" || r.mood === "hunts" || r.mood === "aims")) { more += HUNTED; break; }
    o.mood = clamp(o.mood + (more > 0 ? more : -CALMS * (stands ? 1.6 : 1)) * dt + BLOW * run.harm + 0.05 * Math.max(0, hit - GOES), 0, 1); o.worst = Math.max(o.worst, o.mood);
    if ((o.breath -= dt * (0.32 + 1.1 * o.mood)) <= 0) { o.breath = 1; o.events.push({ type: "breathes", hard: o.mood }); }
    if (o.mood > KICKS) o.whole = Math.max(0, o.whole - SUFFERS * (1 + 2 * (o.mood - KICKS) / (1 - KICKS)) * dt);
    // It kicks, but never all of a sudden, and never where the ground is near or somebody helps one down.
    const free = !stands && !f.onSand && f.above > 12 && run.helped <= 0;
    if (o.kicks > 0) { o.kicks = Math.max(0, o.kicks - dt); return; }
    if (o.warns > 0) {
      if (!free) { o.warns = 0; o.rests = 1; return; }
      if ((o.warns -= dt) > 0) return;
      const luck = (k: number): number => rand2(dice.seed + dice.leg * 101, o.many, 230 + k), hard = 0.6 + 0.4 * (o.mood - KICKS) / (1 - KICKS);
      o.warns = 0; o.many++; o.kicks = LASTS; o.side = (luck(1) < 0.5 ? -1 : 1) * hard; o.up = (luck(2) < 0.35 ? -1 : 1) * hard * luck(3); o.rests = 1.4 + 2.6 * luck(4) * (1.6 - o.mood); o.events.push({ type: "kicks", hard }); return;
    }
    if (o.mood > KICKS && free) { if ((o.rests -= dt) <= 0) { o.warns = WARNING; o.events.push({ type: "stirs", hard: o.mood }); } } else o.rests = Math.max(0.3, o.rests);
  }
}

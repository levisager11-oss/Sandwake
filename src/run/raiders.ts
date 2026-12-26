// Raiders: hostile pilots who hunt the courier on some legs. What they see, how they fly, what they shoot, and
// the darts of the Shrike. No picture and no sound: `events` tells both what has happened.
import type { Controls, World } from "../core/types";
import { createFlight, type Flight } from "../flight/flight";
import { RAIDER, sizeOf } from "../flight/spec";
import { height } from "../world/dunes";
import { rand2 } from "../world/noise";
import { islandsNear, type Island } from "../world/rocks";
import { become, hunt, leave, tell, type Hunter } from "./hunt";
import type { Run } from "./run";
import { dartsStep, fire } from "./shots";
import { createEyes } from "./sight";

/** Darts a raider has with it (two raiders bring fewer each), and how badly it may aim one (radians from end to end). */
export const DARTS = 3;
const WILD = 0.12;
/** The Shrike holds on to what is within this of its nose (cosine), as near as this (m), after this long (s). */
const CONE = Math.cos(14 * Math.PI / 180), SIGHTED = 700, LOCKS = 1.3;
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export type Mood =
  /** Far off, over a rock: it has not noticed anybody. */
  | "circles"
  /** It has seen the courier and is on its way. */
  | "comes"
  /** Close: it wants to get behind it. */
  | "hunts"
  /** The lamp flares: a dart comes in a moment. */
  | "aims"
  /** It has lost sight and looks where it last saw the courier. */
  | "searches"
  /** It has given up, or keeps away from a haven or from the storm. */
  | "leaves"
  /** Hit, or flown into rock: it goes down. */
  | "falls";

export interface Raider {
  f: Flight;
  /** The step before, so that pictures can lie between two. */
  last: Flight;
  hands: Controls;
  mood: Mood;
  /** How well it knows where the courier is (0 to 1), and metres to it. */
  sure: number; far: number;
  /** 0 to 1 while it aims: how near the shot is. */
  ready: number;
  /** Lies in the sand, or is out of sight for good: nothing moves it any more. */
  done: boolean;
  /** In a group (see pack.ts): it is after somebody else; another game moves it, and here it is only shown; and one's own dart has hit it, so that game has to let it fall. */
  other?: boolean; told?: boolean; struck?: boolean;
}

export interface Dart {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  /** Seconds since it was fired. */
  age: number;
  /** The courier's own (from the Shrike), and the raider it goes for. */
  mine: boolean; at: Raider | null;
  /** It has hit, or burnt out. Its smoke may still hang there. */
  spent: boolean; hit?: boolean;
  /** In a group: another game moves it. */
  told?: boolean;
}

export type RaidEvent = {
  type:
    /** A horn from far off; it has seen the courier; it has lost it; it gives up. */
    | "horn" | "seen" | "lost" | "leaves"
    /** A raider's dart leaves, rushes past the courier, hits it, or ends in sand or rock. */
    | "fires" | "passes" | "hits" | "ends"
    /** A raider itself goes by, close over the courier. */
    | "sweeps"
    /** The courier's own dart leaves, hits; a raider strikes the ground. */
    | "releases" | "strikes" | "down"
    /** In a group: a dart has hit somebody else, or somebody else's has hit a raider. */
    | "struck";
  x: number; y: number; z: number;
  /** How hard, 0 to 1. */
  hard: number;
};

export interface Raid {
  raiders: Raider[];
  darts: Dart[];
  /** The Shrike's own: what it has in view, how far it is locked on (1: release now), and how many darts are left. */
  lock: { on: Raider | null; share: number }; left: number;
  /** The courier has come down and climbed out: how much one stirs out there, 0 (keeps still) to 1. Null in flight. */
  stirs: number | null;
  /** What has happened since they were last taken out. */
  events: RaidEvent[];
  /** Raiders shaken off so far: given up or gone down after they had hunted the courier, each counted once. */
  shaken: number;
  /** Somebody flies with one: raiders are after all of them (see pack.ts). */
  pack?: Pack | null;
}
/** The others, as one sees them, wherever they are out there. */
export interface Pack { others: readonly Flight[]; /** How long one of them is after this or that friend altogether (s): longer the more they are. */ patience: number }

/** How many raiders wait on a leg (1 is the first). `always`: for testing, on every leg. `many`: of how many who fly together; for three or four two of them come sooner. */
export function raidersOn(seed: number, leg: number, always = false, many = 1): number {
  let come = 0;
  if (leg >= 3) {
    // Of the legs before the sixth never two in a row, so that nobody gets used to them.
    let waits = false;
    for (let i = 3; i <= leg; i++) waits = !(waits && i < 6) && rand2(seed, i, 201) < (i === 3 ? 0.34 : i < 6 ? 0.48 : i < 9 ? 0.42 : 0.5);
    if (waits) come = many > 2 ? rand2(seed, leg, 202) < 0.65 ? 2 : 1 : leg >= 6 && rand2(seed, leg, 202) < 0.4 ? 2 : 1;
  }
  return always ? Math.max(1, come) : come;
}

/** Sets them up along the way of a leg. `darts`: how many the courier carries. Without raiders there are still the darts. `from`: where the leg begins for all, if others fly along. */
export function newRaid(run: Run, f: Flight, seed: number, many: number, darts: number, from: { x: number; z: number } = f): Raid {
  const raid: Raid = { raiders: [], darts: [], lock: { on: null, share: 0 }, left: darts, events: [], shaken: 0, stirs: null };
  if (!many) return raid;
  // Over a rock beside the way, where one will see them from two or three kilometres off: neither at the start nor at the goal.
  const { goal } = run, l = from === f ? run.whole : Math.hypot(goal.x - from.x, goal.z - from.z), ux = (goal.x - from.x) / l, uz = (goal.z - from.z) / l, luck = (n: number): number => rand2(seed, run.leg * 16 + n, 203);
  const want = clamp((0.32 + 0.24 * luck(1)) * l, 2600, l - 2600);
  let best: Island | null = null, least = Infinity;
  for (const is of islandsNear(from.x + ux * want, from.z + uz * want, 3200)) {
    const dx = is.x - from.x, dz = is.z - from.z, along = dx * ux + dz * uz, aside = Math.abs(dx * uz - dz * ux);
    if (is.kind === "wreck" || along < 2300 || along > l - 2400) continue;
    const bad = Math.abs(along - want) + 1.4 * Math.abs(aside - 750);
    if (bad < least) { least = bad; best = is; }
  }
  // (Only sand far and wide: then it circles over that.)
  const side = luck(2) < 0.5 ? -1 : 1, x = best ? best.x : from.x + ux * want - uz * side * 700, z = best ? best.z : from.z + uz * want + ux * side * 700;
  const top = best ? best.rocks.reduce((y, k) => Math.max(y, k.top), -Infinity) : height(x, z) + 60;
  for (let i = 0; i < many; i++) {
    const r = 130 + 60 * i, y = top + 55 + 35 * i, a = Math.PI * (2 * luck(3) + i), way = luck(4) < 0.5 ? -1 : 1;
    const e = createFlight(RAIDER, { x: x + Math.sin(a) * r, y, z: z - Math.cos(a) * r, heading: a + way * Math.PI / 2, speed: 44 });
    const h: Hunter = {
      f: e, last: { ...e }, hands: { x: 0, y: 0, beat: 0, fold: 0 }, mood: "circles", sure: 0, far: 1e9, ready: 0, done: false,
      eyes: createEyes(run.storm), home: { x, y, z, r, way }, x: f.x, y: f.y, z: f.z, vx: 0, vy: 0, vz: 0, ago: 99, sees: false, look: 0.1 * i, since: 0, been: 0, losses: 0, walled: 0,
      reload: 0, quiver: many > 1 ? DARTS - 1 : DARTS, pass: "round", gone: 0, least: 1e9, side: way, lean: 0, wait: 0, soon: -9, fresh: true, lazy: Math.max(1, sizeOf(f.spec)) ** 0.8, jink: 0, rests: 0, dive: 0, dodge: 0, floor: y - 40, clear: 0, hunted: false, counted: false, horn: false, luck: seed + run.leg * 7 + i, asked: 0, open: false, loose: false, dazed: 0, wary: 0, woken: false, all: 0, enough: false,
    };
    raid.raiders.push(h);
  }
  return raid;
}

/** One step of all raiders and darts. Hits take from `run.hull`, count as harm for the cargo, and throw `f` about. */
export function raidStep(raid: Raid, run: Run, f: Flight, _world: World, dt: number): void {
  if (!raid.raiders.length && !raid.darts.length) return;
  for (const r of raid.raiders) if (!r.told && hunt(raid, r as Hunter, run, (r as Hunter).loose ? nearestTo(r, f, raid.pack) : f, dt)) shoot(raid, r as Hunter, run, f);
  dartsStep(raid, run, f, dt);
  if (raid.left > 0) aim(raid, run, f, dt);
}
/** Whoever is nearest to one that is after nobody. */
function nearestTo(r: Raider, f: Flight, pack: Pack | null | undefined): Flight {
  const far = (o: Flight): number => Math.hypot(o.x - r.f.x, o.y - r.f.y, o.z - r.f.z);
  return pack ? pack.others.reduce((a, o) => far(o) < far(a) ? o : a, f) : f;
}
/** Not every one is aimed well: that is luck, and the only thing here that is. Low between the dunes or close to a wall one
 * is hard to hit, and cannot throw oneself aside as freely either. */
function shoot(raid: Raid, h: Hunter, run: Run, f: Flight): void {
  const n = h.quiver, a = rand2(h.luck, n, 204) - 0.5, b = rand2(h.luck, n, 205) - 0.5, wild = WILD * (1 + 2 * Math.max(clamp((28 - f.above) / 18, 0, 1), clamp((80 - run.rock) / 40, 0, 1)));
  tell(raid, "fires", fire(raid, h.f, f, false, null, a * wild, b * wild * 0.6));
}

/** The Shrike's eye: whoever stays before the nose for a moment is held. */
function aim(raid: Raid, run: Run, f: Flight, dt: number): void {
  const { lock } = raid, c = Math.cos(f.pitch), nx = Math.sin(f.heading) * c, ny = Math.sin(f.pitch), nz = -Math.cos(f.heading) * c;
  let on: Raider | null = null, best = CONE;
  if (!run.end) for (const r of raid.raiders) {
    if (r.done || r.mood === "falls" || r.far > SIGHTED) continue;
    // (Whether something stands between them it has just looked itself, a few times a second.)
    if (!(r as Hunter).sees && !clear(r as Hunter, f, dt)) continue;
    const q = ((r.f.x - f.x) * nx + (r.f.y - f.y) * ny + (r.f.z - f.z) * nz) / Math.max(1, r.far);
    // The one that is held already is kept a little longer.
    if (q > (r === lock.on ? best - 0.02 : best)) { best = q; on = r; }
  }
  if (on && on === lock.on) lock.share = Math.min(1, lock.share + dt / LOCKS);
  else if (on && lock.share < 0.05) { lock.on = on; lock.share = dt / LOCKS; }
  else if ((lock.share -= 1.6 * dt) <= 0) { lock.share = 0; lock.on = null; }
}
/** A line of sight for the courier, looked up now and then. */
function clear(h: Hunter, f: Flight, dt: number): boolean {
  if ((h.asked -= dt) <= 0) { h.asked = 0.15; h.open = h.eyes.free(f.x, f.y, f.z, h.f.x, h.f.y, h.f.z); }
  return h.open;
}

/** The leg is over for the courier: they let go and fly off. */
/** The courier sets down and climbs out. Whoever was after it searches for a while; whoever had not seen it yet never will. */
export function hide(raid: Raid, f: Flight): void {
  raid.stirs = 0; raid.lock.on = null; raid.lock.share = 0;
  for (const r of raid.raiders) {
    const h = r as Hunter;
    // (Of those that are after others one knows nothing; and somebody else may still come by.)
    if (raid.pack && (h.told || h.loose || h.mood === "circles")) continue;
    if (h.mood === "circles") h.done = true;
    else if (h.mood === "comes" || h.mood === "hunts" || h.mood === "aims" || h.mood === "searches") { h.x = f.x; h.y = f.y; h.z = f.z; h.vx = h.vy = h.vz = 0; h.sure = 0.3; become(h, "searches"); h.been = -13; }
  }
}
export function letGo(raid: Raid): void {
  for (const r of raid.raiders) { const h = r as Hunter; if (h.mood === "circles") h.done = true; else if (!h.done) leave(raid, h, true); }
  raid.lock.on = null; raid.lock.share = 0;
}

/** The pilot lets go of a dart. False if none is left or nothing is locked on to. */
export function release(raid: Raid, f: Flight): boolean {
  const { lock } = raid;
  if (raid.left <= 0 || lock.share < 1 || !lock.on) return false;
  raid.left--;
  tell(raid, "releases", fire(raid, f, lock.on.f, true, lock.on as Hunter));
  lock.share = 0;
  return true;
}

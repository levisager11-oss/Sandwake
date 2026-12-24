// The flying school: an old courier flies ahead, and one does as it does. Six lessons round one haven. It waits for whoever
// falls behind, and nobody is ever told off. No picture in here.
import type { Controls, World } from "../core/types";
import { createFlight, step, type Flight } from "../flight/flight";
import { guide, turnTo } from "../flight/guide";
import { alight } from "../flight/landing";
import { HERON, type Spec, type Tuning } from "../flight/spec";
import { LEAN } from "../world/air";
import { height, WIND } from "../world/dunes";
import { havensNear } from "../world/havens";
import { newRun, type Run } from "./run";

export const LESSONS = ["beat", "lean", "dive", "air", "land", "storm"] as const;
export type LessonId = typeof LESSONS[number];
/** What is said, one short line at a time. */
export type Word = "steer" | "beat" | "glide" | "lean" | "rock" | "fold" | "open" | "dust" | "circle" | "slow" | "table" | "round" | "edge" | "down" | "ropes" | "stay";

/** The haven of the school (see tests/school.test.ts: all of it has to be there). */
export const HOME = { x: -12712, z: 17930 };
/** Between the needles north of it, a wide column of warm air to the west, and level sand to set down on. */
const NEEDLES = [[-13040, 15400], [-13025, 15530], [-12962, 15696], [-12969, 15895], [-12843, 16075], [-12802, 16267], [-12660, 16444], [-12560, 16800]] as const;
export const WARM = { x: -13977, z: 17214, r: 122 };
export const LEVEL = { x: -11802, z: 16717 };

/** Where one begins, at which hour, how high over the sand, and how far behind the storm is, if there is one. */
export interface Start { hour: number; x: number; z: number; heading: number; up: number; storm: number }
const S = Math.PI;
export const STARTS: Record<LessonId, Start> = {
  beat: { hour: 9.2, x: -11300, z: 19300, heading: -0.75, up: 46, storm: 0 },
  lean: { hour: 16.4, x: -13070, z: 14860, heading: S - 0.06, up: 62, storm: 0 },
  dive: { hour: 7.6, x: -10900, z: 17900, heading: -0.9, up: 330, storm: 0 },
  air: { hour: 13.4, x: -13500, z: 18060, heading: Math.atan2(WARM.x + 13500, -(WARM.z - 18060)), up: 88, storm: 0 },
  land: { hour: 17.4, x: HOME.x + 100, z: HOME.z + 1150, heading: -0.086, up: 118, storm: 0 },
  storm: { hour: 15.6, x: LEVEL.x - 700, z: LEVEL.z + 1500, heading: 0.55, up: 40, storm: 300 },
};

export interface School {
  readonly id: LessonId;
  /** The old courier, as it was a step before, and its hands. */
  t: Flight; last: Flight; hands: Controls;
  phase: number; word: Word;
  /** Seconds in this phase, and how far one is with what it asks for, 0 to 1. */
  since: number; got: number;
  /** All of it has been done, for so many seconds; 0 before that. */
  done: number;
  /** Seconds that one has been out of its sight: then one is set behind it again. */
  gone: number;
  /** How far one is from it. */
  far: number;
  at: number; low: number; swept: number; rise: number; fast: number;
}

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
/** How far ahead it flies (m), how far one may fall behind before it circles, and before one has lost it. */
const AHEAD = 44, WAITS = 230, LOST = 640;

/** The pilot at the start of a lesson. */
export function pupil(id: LessonId, spec: Spec, tuning: Tuning, t = 0): Flight {
  const at = STARTS[id], f = createFlight(spec, { x: at.x, z: at.z, y: height(at.x, at.z) + spec.stand + at.up, heading: at.heading, speed: 40, tuning });
  f.t = t; f.above = at.up;
  return f;
}
/** The run a lesson takes place in: to the haven's table, and with a storm only where it is about that. */
export function schoolRun(id: LessonId, f: Flight): Run {
  const at = STARTS[id], run = newRun(f, at.heading, 1, at.storm || 5000, null, 1, havensNear(HOME.x, HOME.z, 60)[0].table);
  run.free = true; run.storms = at.storm > 0;
  if (id === "air") {
    // At this hour it rises from far and wide round the column: a beginner's circles are wide.
    const { wind } = run.world;
    run.world = { ground: run.world.ground, wind(x, y, z, t, o) {
      wind(x, y, z, t, o);
      const above = Math.max(0, y - height(x, z)), d2 = (x - WARM.x - LEAN * above * WIND.x) ** 2 + (z - WARM.z - LEAN * above * WIND.z) ** 2;
      o.y += 5.5 * Math.exp(-d2 / 26000) * Math.max(0, 1 - above / 520);
      return o;
    } };
  }
  Object.assign(run.storm, { heading: at.heading, x: f.x - Math.sin(at.heading) * at.storm, z: f.z + Math.cos(at.heading) * at.storm });
  return run;
}
/** The pilot's place at the start of a lesson, and the teacher's: ahead and a little to the right. */
export function newSchool(id: LessonId, ground: (x: number, z: number) => number, t = 0): School {
  const at = STARTS[id], s = Math.sin(at.heading), c = Math.cos(at.heading), x = at.x + s * AHEAD + c * 11, z = at.z - c * AHEAD + s * 11;
  const f = createFlight(HERON, { x, z, y: Math.max(ground(x, z), ground(at.x, at.z)) + HERON.stand + at.up + 3, heading: at.heading, speed: 40 }); f.t = t;
  return { id, t: f, last: { ...f }, hands: { x: 0, y: 0, beat: 0, fold: 0 }, phase: 0, word: WORDS[id][0], since: 0, got: 0, done: 0, gone: 0, far: AHEAD, at: 0, low: 1e9, swept: 0, rise: 0, fast: 0 };
}
/** The teacher comes to where one is: after a fall, or when one has lost it. */
export function rejoin(s: School, f: Flight): void {
  const q = Math.sin(f.heading), c = Math.cos(f.heading);
  Object.assign(s.t, createFlight(HERON, { x: f.x + q * AHEAD + c * 11, z: f.z - c * AHEAD + q * 11, y: f.y + 3, heading: f.heading, speed: Math.max(34, f.speed) }), { t: f.t });
  Object.assign(s.last, s.t); s.gone = 0; s.since = 0; s.got = 0; s.low = 1e9;
}

const WORDS: Record<LessonId, readonly Word[]> = {
  beat: ["steer", "beat", "glide"], lean: ["lean", "rock"], dive: ["fold", "open", "fold", "open"], air: ["dust", "circle"], land: ["slow", "table"], storm: ["edge", "down", "ropes", "stay"],
};

/** What one has to do in each phase, with one's own aircraft: gives back how much of it is done, 0 to 1. */
function learned(s: School, f: Flight, run: Run, ropes: number, dt: number): number {
  const with_ = s.far < 170;
  s.low = Math.min(s.low, f.y);
  switch (s.word) {
    case "steer": return s.got + (s.far < 120 && s.since > 1.5 ? dt / 5.5 : 0);
    case "beat": if (f.power < 0.1 && s.rise > 0) s.rise = Math.max(0, s.rise - dt); else s.rise += f.power * dt; return Math.min(1, s.rise / 3.2, (f.y - s.low) / 12);
    case "glide": return f.power < 0.05 && f.fold < 0.1 ? s.got + dt / 4.5 : s.got;
    case "lean": return s.at >= 3 && s.far < WAITS ? 1 : s.at / 4;
    case "rock": return s.at >= NEEDLES.length && s.far < WAITS ? 1 : s.at / (NEEDLES.length + 1);
    case "fold": s.fast = f.fold > 0.6 ? s.fast + dt : s.fast; return Math.min(1, s.fast / 1.1, Math.max(0, f.speed - 40) / 20);
    case "open": if (f.fold > 0.4) s.low = f.y; return f.fold < 0.2 ? (f.y - s.low) / 42 : 0;
    case "dust": return clamp(1 - (Math.hypot(f.x - WARM.x, f.z - WARM.z) - 70) / 600, 0, 0.9) + (f.lift > 3 ? 0.1 : 0);
    // (Every metre counts that the air has given; what one has beaten for does not.)
    case "circle": if (f.power < 0.05 && f.vy > 0) s.rise += f.vy * dt; return s.rise / 55;
    case "slow": return Math.hypot(f.x - HOME.x, f.z - HOME.z) < 420 ? 1 : 0;
    case "table": case "round": return f.onSand && f.rest > 0.4 && Math.hypot(f.x - HOME.x, f.z - HOME.z) < run.goal.r * 1.1 ? 1 : 0;
    case "edge": return run.ahead > 0 && run.ahead < 190 && with_ ? s.got + dt / 6 : s.got;
    case "down": return f.onSand && f.rest > 0.9 ? 1 : 0;
    case "ropes": return ropes / 4;
    case "stay": return run.inside > 0.85 ? s.got + dt / 5 : s.got;
  }
}

const want = { to: 0, slope: 0, speed: 40 };
/** Towards a place, at a height over the sand there. */
function towards(t: Flight, x: number, z: number, y: number): void {
  const dx = x - t.x, dz = z - t.z;
  want.to = Math.atan2(dx, -dz); want.slope = clamp(Math.atan2(y - t.y, Math.max(90, Math.hypot(dx, dz))), -0.3, 0.3);
}
/** Round a place, always leaning to the same side. */
function round(t: Flight, x: number, z: number, r: number, slope: number): void {
  const dx = t.x - x, dz = t.z - z, d = Math.hypot(dx, dz), a = Math.atan2(dx, -dz);
  want.to = a + Math.PI / 2 + clamp((d - r) / r, -0.9, 1.1) * 0.9; want.slope = slope;
}

/** What the teacher does in each phase: it shows it first, and goes on showing it. */
function show(s: School, f: Flight, run: Run, world: World, dt: number): void {
  const { t, hands: h } = s, sand = world.ground(t.x, t.z), level = clamp((sand + 52 - t.y) * 0.012, -0.12, 0.2);
  want.to = STARTS[s.id].heading; want.slope = level; want.speed = 40;
  let rests = false, dives = false, sits = false;
  switch (s.word) {
    case "steer": want.to += 0.55 * Math.sin(s.since * 0.42); break;
    case "beat": want.slope = 0.15; break;
    case "glide": want.slope = -0.07; rests = true; break;
    case "lean": case "rock": {
      const [x, z] = NEEDLES[Math.min(s.at, NEEDLES.length - 1)];
      if (s.at < NEEDLES.length && Math.hypot(x - t.x, z - t.z) < 62) s.at++;
      towards(t, x, z, world.ground(x, z) + 48); want.slope = clamp(want.slope + level, -0.2, 0.25);
      break;
    }
    // Level for a moment, so that one can read; then down, and up again. Whoever did not come along finds it circling below.
    case "fold": dives = s.since > 2.2 && t.y - sand > 105; want.slope = dives ? -0.75 : s.since > 2.2 ? 0.08 : 0; break;
    case "open": want.slope = t.y - sand < 210 ? 0.42 : 0; rests = t.speed > 44; break;
    case "dust": towards(t, WARM.x, WARM.z, sand + 92); break;
    case "circle": round(t, WARM.x + LEAN * (t.y - sand) * WIND.x, WARM.z + LEAN * (t.y - sand) * WIND.z, 58, 0.035); want.speed = 32; rests = t.y - sand > 60; break;
    case "slow": towards(t, HOME.x, HOME.z, run.goal.top + 34); rests = t.y > run.goal.top + 30; want.speed = 34; break;
    case "table": case "round": round(t, HOME.x, HOME.z, 170, clamp((run.goal.top + 52 - t.y) * 0.012, -0.12, 0.2)); break;
    case "edge": {
      // Slantwise before the wall, as near as one dares: farther off it turns towards it, nearer away from it.
      const before = run.ahead, side = turnTo(run.storm.heading, t.heading) < 0 ? -1 : 1;
      want.to = run.storm.heading + side * clamp(0.75 + (before - 85) * 0.009, 0.15, 1.75); want.slope = clamp((sand + 34 - t.y) * 0.012, -0.12, 0.2);
      break;
    }
    case "down": {
      // Straight away from it first: whoever ties an aircraft down needs a little time.
      want.to = run.storm.heading;
      if (run.ahead < 520 && !t.onSand) want.speed = 54; else { sits = true; want.speed = 30; want.slope = -0.05; }
      break;
    }
    case "ropes": case "stay": sits = true; break;
  }
  // As fast as whoever follows: slower the farther behind they are, and round and round when they are really far.
  const sn = Math.sin(t.heading), cs = Math.cos(t.heading), lead = (t.x - f.x) * sn - (t.z - f.z) * cs;
  if (!sits && s.word !== "circle" && s.word !== "table" && s.word !== "round" && s.word !== "fold" && s.word !== "open") {
    want.speed = clamp(want.speed + (AHEAD - lead) * 0.22, 30, want.speed + 16);
    if (s.far > WAITS && lead > 0) want.to = t.heading + 0.8;
  }
  guide(t, h, t.y - sand - (dives ? 70 : 24), want.to, want.slope, want.speed);
  if (rests) { h.beat = 0; h.fold = 0; } if (dives) { h.fold = 1; h.beat = 0; } else if (s.word !== "fold") h.fold = 0;
  if (sits) {
    if (t.onSand) { h.x = 0; h.beat = h.fold = 0; h.y = 0.5; } else if (t.y - sand < 26) { h.beat = 0; h.y = 0.62; h.x *= 0.4; }
    alight(t, h, world, dt);
  }
}
/** One step. `f`: whoever learns. `ropes`: how many are fast. True in the step in which the lesson is over. */
export function schoolStep(s: School, f: Flight, run: Run, world: World, ropes: number, dt: number): boolean {
  Object.assign(s.last, s.t);
  s.since += dt; s.far = Math.hypot(s.t.x - f.x, s.t.y - f.y, s.t.z - f.z);
  show(s, f, run, world, dt);
  step(s.t, s.hands, world, dt); s.t.events.length = 0;
  s.gone = s.far > LOST && !f.onSand && s.word !== "circle" ? s.gone + dt : 0;
  if (s.done > 0) { s.done += dt; return false; }
  s.got = clamp(learned(s, f, run, ropes, dt), 0, 1);
  // Past the table without setting down: it only says so.
  if (s.word === "table" && !f.onSand && s.since > 7 && Math.hypot(f.x - HOME.x, f.z - HOME.z) > 330) s.word = "round";
  if (s.word === "round" && Math.hypot(f.x - HOME.x, f.z - HOME.z) < 300) s.word = "table";
  if (s.got < 1) return false;
  const words = WORDS[s.id];
  s.since = 0; s.got = 0; s.low = 1e9; s.rise = 0; s.fast = 0;
  if (++s.phase < words.length) { s.word = words[s.phase]; return false; }
  s.phase = words.length - 1; s.done = dt;
  return true;
}

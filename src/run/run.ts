// One flight from a landing place to the next with the storm behind: what the world is made of on
// the way, what has been reached, and how it ends. No picture and no sound.
import { liftAt, swellAt } from "../world/swell";
import { backLifts, backUnder } from "../world/whale-body";
import { pushed } from "./whale-touch";
import type { Controls, World } from "../core/types";
import { step, type Flight } from "../flight/flight";
import { alight, help, type Place } from "../flight/landing";
import { touchRock, type Touch } from "../flight/solids";
import { windAt } from "../world/air";
import { height } from "../world/dunes";
import { noise } from "../world/noise";
import { drifted, islandsNear, nearest, reach, table, type Rock } from "../world/rocks";
import { before, buffet, depth, lead, move, PACE, stormWind, type Storm } from "../world/storm";
import { moundAt, nearestStone } from "../world/places";
import { BEHIND, FASTER } from "./moor";
import { newEmbers, overEmbers, type Embers } from "./embers";
import { crackle, newSalt, overSalt, type Salt } from "./salt";
import { deepAt } from "../world/canyon";
import { ridingAt } from "../world/coast";
import { floorAt, landAt } from "../world/lands";
import { afterTide, bears, newTide, type Tide } from "./tide";
import { count, newScore, spoil, type Feel, type Score } from "./score";
import { newWing, spare, type Wing } from "./wing";
import type { Ship } from "./aboard";

/** Length of the first leg, how much longer each following one is (m), and the lead at the start. */
export const FIRST = 9500, MORE = 900, LEAD = 750;
/** Seconds inside the storm until the aircraft breaks up. */
export const HOLDS = 32;

/** What a journey has changed about the rules: 1 each is how it is without. */
export interface Rules {
  tough: number; dare: number; surf: number; rough: number; haste: number;
  /** What strong parts do (see dares.ts), if one has them: the share of its harm the storm still does inside, the share of the way from which one is noticed, and that no landing harms anything. */
  skin?: number; quiet?: number; feet?: true;
}
export const PLAIN: Rules = { tough: 1, dare: 1, surf: 1, rough: 1, haste: 1 };

/** "left": the player has had enough and went back to the title. */
export type End = "landed" | "crashed" | "torn" | "left";
export interface Run {
  leg: number;
  goal: Rock;
  /** The table it started from, if any. */
  from: Rock | null;
  storm: Storm;
  score: Score;
  /** What is left of the aircraft: 1 whole, 0 breaks up. */
  hull: number;
  /** Metres to the goal: now, at the start, and the least so far. */
  left: number; whole: number; least: number;
  /** Metres before the wall, and how deep inside it (0 to 1). */
  ahead: number; inside: number;
  /** How much the helping hand helps, and metres to the nearest rock. */
  helped: number; rock: number; rockSide: number;
  /** Where a friend waits to be fetched: there one is helped down as at a haven. */
  waits: Place | null;
  /** The air behind a friend's wingtip. */
  wing: Wing;
  /** Seconds in the air, and seconds caught in the storm. */
  time: number; caught: number;
  end: End | null;
  /** Points for the landing itself, set when it ends well. */
  soft: number; early: number;
  /** The hardest touch while landing (m/s). */
  touch: number;
  world: World;
  /** Who flies in it: another one after a crash in a free flight. */
  who: Flight;
  rules: Rules;
  /** How much of the storm is left: 1 as it comes, less while it thins out over somebody who has let it roll over; and seconds of calm still to come once it is gone. */
  thin: number; calm: number;
  /** Nothing ends it and nothing counts: the flying school and free flight. And whether there is a storm at all. */
  free: boolean; storms: boolean;
  /** The tables that stand in this world: the goal's, and the one before. */
  tables: Rock[];
  /** Harm taken in the last step, for what is on board. */
  harm: number;
  /** What the salt flat does to it, the black land, and the tide in the bays of the coast. */
  salt: Salt; embers: Embers; tide: Tide;
  /** What broke it in the end was a raider's dart, not the storm. */
  shot: boolean; /** The whale has kept it. */ eaten?: boolean;
  /** It goes out once more from the table it stands on: until it is in the air that is no landing. */
  leaves?: boolean;
  /** Something hangs from it on a rope: from where that stands to where its own feet are (m). The helping hand then leads that to the middle of the table, and it itself so much higher and so far beside (see run/load.ts). */
  hangs?: { x: number; y: number; z: number } | null;
  /** A ship that flies here, on which one can land (see run/aboard.ts). */
  ship?: Ship | null;
  /** The share of its pace at which the storm comes on while one fetches somebody (see src/stranger.ts); left out, it comes as it does. */
  eases?: number;
}

/** A place for the next table: open sand, about `far` away in a direction, not in the way of rock. */
export function place(x: number, z: number, heading: number, far: number): Rock {
  let best: { x: number; z: number; bad: number } | null = null;
  // Mountains that could stand on the straight way there: one should pass them, not run into them.
  const range = islandsNear(x + Math.sin(heading) * far * 0.5, z - Math.cos(heading) * far * 0.5, far * 0.75).flatMap((is) => is.rocks.filter((k) => k.kind === "cliff"));
  for (let i = 0; i < 40; i++) {
    const a = heading + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.035, d = far + (i % 5) * 60, px = Math.round(x + Math.sin(a) * d), pz = Math.round(z - Math.cos(a) * d);
    // Low sand between the dunes is the best ground, and free air for the approach.
    let rough = 0;
    for (let k = 0; k < 8; k++) rough = Math.max(rough, height(px + Math.cos(k * Math.PI / 4) * 90, pz + Math.sin(k * Math.PI / 4) * 90) - height(px, pz));
    let near = 0;
    for (const is of islandsNear(px, pz, 1300)) near = Math.max(near, is.size + 170 - Math.hypot(is.x - px, is.z - pz));
    let wall = 0;
    for (const k of range) {
      const dx = k.x - x, dz = k.z - z, along = dx * Math.sin(a) - dz * Math.cos(a), off = Math.abs(dx * Math.cos(a) + dz * Math.sin(a));
      if (along > 0 && along < d) wall = Math.max(wall, k.r * k.long + 110 - off);
    }
    // No high dune right before it: one sees it coming, and does not arrive far above it.
    let hill = 0;
    for (const q of [250, 450, 700]) hill = Math.max(hill, height(px - Math.sin(a) * q, pz + Math.cos(a) * q) - height(px, pz) - 8);
    const bad = Math.max(0, rough) + hill * 0.9 + near * 5 + wall * 0.6 + i * 0.4;
    if (!best || bad < best.bad) best = { x: px, z: pz, bad };
  }
  return table(best!.x, best!.z);
}


/** The next leg from where the aircraft is. `gap`: metres the storm is behind. `to`: a goal that is known already. */
export function newRun(f: Flight, heading: number, leg = 1, gap = LEAD, from: Rock | null = null, hull = 1, to: Rock | null = null, rules: Rules = PLAIN): Run {
  const goal = to ?? place(f.x, f.z, heading, FIRST + MORE * (leg - 1)), dir = Math.atan2(goal.x - f.x, -(goal.z - f.z));
  const storm: Storm = { x: f.x - Math.sin(dir) * gap, z: f.z + Math.cos(dir) * gap, heading: dir }, whole = Math.hypot(goal.x - f.x, goal.z - f.z);
  const tables = from ? [from, goal] : [goal];
  const run: Run = {
    who: f, tables, leg, goal, from, storm, score: newScore(), hull, left: whole, whole, least: whole, ahead: gap, inside: 0, thin: 1, calm: 0, free: false, storms: true, waits: null, wing: newWing(), helped: 0, rock: 999, rockSide: 0, time: 0, caught: 0, end: null, soft: 0, early: 0, touch: 0, rules, harm: 0, shot: false, salt: newSalt(), embers: newEmbers(), tide: newTide(),
    world: {
      ground(x, z) {
        let y = drifted(x, z, height(x, z), tables) + moundAt(x, z) + swellAt(x, z);
        const near = nearRockTop(x, z, tables, run.who.y);
        if (near > y) y = near;
        if (run.ship) y = Math.max(y, run.ship.under(x, z, run.who.y - run.who.spec.stand));
        y = Math.max(y, backUnder(x, z, run.who.y - run.who.spec.stand));
        return bears(run.who, x, z, y);
      },
      lifts: (x, z) => { const v = backLifts(x, z, run.who.y - run.who.spec.stand); return v === v ? v : liftAt(x, z); },
      wind(x, y, z, t, o) {
        windAt(x, y, z, t, o);
        const { rules } = run; // (a rare part can change them on the way)
        if (rules.rough > 1) {
          // Far out the air is never quite still.
          const g = 3.2 * (rules.rough - 1);
          o.x += g * noise(x / 130 + t * 0.21, z / 130, 91); o.y += g * 0.9 * noise(x / 90, z / 90 - t * 0.24, 92); o.z += g * noise(z / 130, x / 130 - t * 0.19, 93);
        }
        if (run.storms && run.calm <= 0 && run.thin > 0.3) stormWind(storm, before(storm, x, y, z, t), x, y, z, t, o, rules.surf);
        return o;
      },
    },
  };
  return run;
}

/** A flight without an end: nothing is counted, and a storm only plays along. */
export function freeRun(f: Flight, storm: boolean, to: Rock | null = null): Run {
  const run = newRun(f, f.heading, 1, 1300, null, 1, to);
  run.free = true; run.storms = storm;
  Object.assign(run.storm, { heading: f.heading, x: f.x - Math.sin(f.heading) * 1300, z: f.z + Math.cos(f.heading) * 1300 });
  return run;
}

/** A free flight has no goal: these two are simply the havens nearest by. Their tables stand from now on, and no others. */
export function passBy(run: Run, to: Rock, from: Rock | null, f: Flight): void {
  run.goal = to; run.from = from; run.tables.splice(0, run.tables.length, ...(from ? [from, to] : [to]));
  run.left = run.whole = run.least = Math.hypot(to.x - f.x, to.z - f.z);
}

/** Tops one can stand on: the tables, and the flat heads of the great cliffs. (Below a table on stilts there is air, and the
 * ground there is the salt: so it matters how high, `y`, the aircraft is.) */
function nearRockTop(x: number, z: number, tables: readonly Rock[], y: number): number {
  let top = -Infinity;
  for (const k of tables) if (!k.timber || y > k.top - 0.4) top = Math.max(top, on(k, x, z));
  for (const is of islandsAt(x, z)) for (const k of is.rocks) if (k.kind === "cliff") top = Math.max(top, on(k, x, z));
  return top;
}
function on(k: Rock, x: number, z: number): number {
  const dx = x - k.x, dz = z - k.z, d = Math.hypot(dx, dz);
  if (d > k.r * k.long * 1.8) return -Infinity;
  return d < reach(k, Math.atan2(dz, dx), 1) ? k.top : -Infinity;
}
let atX = NaN, atZ = NaN, here: ReturnType<typeof islandsNear> = [];
/** The islands around, looked up again only after some way. */
function islandsAt(x: number, z: number): typeof here {
  if (!(Math.hypot(x - atX, z - atZ) < 200)) { atX = x; atZ = z; here = islandsNear(x, z, 1400); }
  return here;
}

/** Where nothing ends a flight the hull is never worse than this: it still shows what has happened to it. */
const HOLDS_ON = 0.3;
const feel: Feel = { glass: 0, glow: 0, deep: 0, plain: 0, edge: 0, wing: 0 };
const felt = { x: 0, y: 0 }, touch: Touch = { harm: 0, near: 999, side: 0 }, mine: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** One step of flight, storm, rock and score. `hands` is left as it is. */
export function runStep(run: Run, f: Flight, hands: Controls, dt: number): void {
  if (run.end) return;
  run.who = f;
  const { storm, goal } = run, tough = run.rules.tough * f.spec.sturdy, tables = run.from ? [goal, run.from] : [goal];
  mine.pulls = undefined; Object.assign(mine, hands); // (what the pilot of the last run meant is none of this one's business)
  run.time += dt; run.harm = 0;
  weather(run, f, f, run.eases ?? 1, dt);

  if (run.inside > 0) {
    buffet(run.inside, f.t, felt);
    mine.x = clamp(mine.x + felt.x, -1, 1); mine.y = clamp(mine.y + felt.y, -1, 1);
    // Sand in every joint: the wings tire, the hull suffers.
    f.strain = Math.min(1, f.strain + 0.035 * run.inside * dt);
    run.hull -= run.inside * dt / (HOLDS * tough) * (run.rules.skin ?? 1);
    run.harm = run.inside * dt / HOLDS;
    run.caught += run.inside * dt;
  }
  const { hangs, ship } = run, by = ship ? ship.aid(f, mine, dt) : -1; run.helped = by >= 0 ? by : help(f, { x: goal.x + (hangs?.x ?? 0), z: goal.z + (hangs?.z ?? 0), top: goal.top + (hangs?.y ?? 0), r: goal.r }, mine, dt);
  // (And down to a friend who waits to be fetched.)
  if (run.waits && !run.helped && by < 0) help(f, run.waits, mine, dt);
  if (run.helped <= 0 && run.inside <= 0 && by < 0) alight(f, mine, run.world, dt); else f.alights = 0;
  const first = f.events.length, { salt } = run, tried = mine.beat > 0.3;
  overSalt(salt, f, f.y - f.above - f.spec.stand, dt);
  if (salt.bog) mine.x = mine.y = mine.beat = mine.fold = 0;
  const tired = f.strain, stood = f.onSand && f.rest > 0, x0 = f.x, z0 = f.z;
  if (ship) ship.step(f, mine, run.world, dt); else step(f, mine, run.world, dt);
  // (On the back of something that lives one holds on, or the wind would creep off with whatever stands there.)
  if (stood && f.rest > 0 && backUnder(x0, z0, f.y - f.spec.stand) > -Infinity) { f.x = x0; f.z = z0; }
  if (run.wing.carries > 0) spare(run.wing, f, tired);
  feel.wing = run.wing.carries;
  if ((f.onSand || salt.bog) && crackle(salt, f, run.world.ground(f.x, f.z), tried, dt)) { f.events.push({ type: "breaks" }); run.hull -= 0.03 / tough; run.harm += 0.03; }
  else if (salt.bedded && f.above > 2.5) salt.bedded = false;
  touchRock(f, (x, y, z, o) => nearestStone(x, y, z, o, tables), touch);
  if (ship) ship.bump(f, touch); pushed(f, touch);
  // (Whoever stands on a ship is as far from the heat of the land as the ship is.)
  const { above } = f; if (ship && ship.under(f.x, f.z, f.y - f.spec.stand) > -Infinity) f.above = ship.over(f); const burns = overEmbers(run.embers, f, dt); f.above = above;
  if (burns > 0) { run.hull -= burns / tough; run.harm += burns; }
  run.rock = touch.near; run.rockSide = touch.side;
  if (touch.harm > 0) { run.hull -= touch.harm / tough; run.harm += touch.harm; spoil(run.score); }

  const left = Math.hypot(goal.x - f.x, goal.z - f.z), nearer = Math.max(0, run.least - left);
  run.left = left; run.least = Math.min(run.least, left);
  const over = landAt(f.x, f.z), gorge = over.land === "canyon" && over.share >= 0.98 ? deepAt(f.x, f.y, f.z) : 0;
  feel.glass = salt.glass; feel.glow = run.embers.heat; feel.deep = gorge; feel.plain = over.land === "canyon" ? over.share * (1 - Math.min(1, gorge * 8)) : 0;
  feel.edge = over.land === "coast" ? ridingAt(f.x, f.y, f.z) * (1 - 0.65 * Math.min(1, f.power * 2)) : 0;
  // The sea keeps whatever touches it, and so does a bay that is full of it.
  const lost = over.land === "coast" && !f.crashed ? flood(run, f, dt) : 0;
  if (lost !== "sunk") { run.hull -= lost / tough; run.harm += lost; }
  if (lost === "sunk" || over.land === "coast" && !f.crashed && f.onSand && floorAt(f.x, f.z, f.y - f.spec.stand) === "sea") { f.crashed = true; f.vx = f.vy = f.vz = 0; f.events.push({ type: "crash", hard: 9 }); }
  // Its own landing place is no daring rock.
  count(run.score, f, left < 260 || (run.from && run.time < 12) ? 999 : run.rock, run.ahead, nearer, dt, run.rules.dare, feel);

  if (run.leaves && !f.onSand) run.leaves = false;
  const home = !run.leaves && left < goal.r * 1.05 && Math.abs(f.y - f.spec.stand - goal.top) < 1.2;
  for (let i = first; i < f.events.length; i++) {
    const e = f.events[i];
    if (e.type !== "touch") continue;
    if (home) run.touch = Math.max(run.touch, e.hard);
    if (run.rules.feet) continue;
    if (e.hard > 6 * f.spec.sturdy) { run.hull -= (e.hard - 6 * f.spec.sturdy) * 0.05 / tough; spoil(run.score); }
    if (e.hard > 2.5) run.harm += (e.hard - 2.5) * 0.06;
  }
  if (run.free) { run.hull = Math.max(run.hull, HOLDS_ON); return; }
  if (f.crashed) run.end = "crashed";
  else if (run.hull <= 0) { run.hull = 0; lose(run, f); }
  else if (home && f.onSand && f.rest > 0.35) {
    run.end = "landed";
    // (In the haven one hears of the next one already.)
    if (run.calm > 0) nextStorm(run, f);
    run.soft = Math.round(250 * (1 - Math.min(1, run.touch / 7)));
    run.early = Math.round(clamp(lead(storm, f.x, f.z) / 10, 0, 300));
    run.score.points += run.soft + run.early;
  }
}

/** On its feet, or tied down, no air gets under it. */
const still = { ground: (_x: number, _z: number): number => 0, wind(_x: number, _y: number, _z: number, _t: number, o: { x: number; y: number; z: number }) { o.x = o.y = o.z = 0; return o; } };
const idle: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** One step while the aircraft stands in the sand and one is at `at`, beside it or in it: the storm comes on, slower by `waits`. Nothing is counted. Gives back how deep the aircraft stands in the storm. */
export function standStep(run: Run, f: Flight, at: { x: number; y: number; z: number }, waits: number, dt: number): number {
  if (run.end) return 0;
  run.who = f; run.time += dt; run.harm = 0;
  still.ground = run.world.ground;
  if (run.ship) run.ship.step(f, idle, still, dt, true); else step(f, idle, still, dt); { const lost = flood(run, f, dt); if (lost !== "sunk") gnaw(run, f, lost); }
  // What one sees and hears of it goes by where one is oneself.
  return weather(run, f, at, Math.min(waits, run.eases ?? 1), dt);
}
/** The storm comes on, or it is calm for a while and then another one rises. Gives back how deep the aircraft is in it. */
function weather(run: Run, f: Flight, at: { x: number; y: number; z: number }, pace: number, dt: number): number {
  const { storm } = run;
  if (!run.storms) { run.ahead = 1e9; run.inside = 0; return 0; }
  if (run.calm > 0) {
    run.ahead = 1e9; run.inside = 0;
    if ((run.calm -= dt) <= 0) nextStorm(run, f);
    return 0;
  }
  move(storm, dt, run.rules.haste * pace);
  run.ahead = before(storm, at.x, at.y, at.z, f.t); run.inside = depth(run.ahead) * run.thin;
  return at === f ? run.inside : depth(before(storm, f.x, f.y, f.z, f.t)) * run.thin;
}
/** The tide about the aircraft: "sunk" if it has come down into deep water, else what the hull has lost. */
const flood = (run: Run, f: Flight, dt: number): "sunk" | number => afterTide(run.tide, f, f.onSand ? Math.max(drifted(f.x, f.z, height(f.x, f.z), run.tables) + moundAt(f.x, f.z), run.ship ? run.ship.under(f.x, f.z, f.y - f.spec.stand) : -Infinity) : 0, dt);
/** The storm takes something from the hull, or the sea. */
export function gnaw(run: Run, f: Flight, much: number): void {
  if (run.end || much <= 0) return;
  run.hull -= much / (run.rules.tough * f.spec.sturdy); run.harm += much;
  if (run.free) run.hull = Math.max(run.hull, HOLDS_ON);
  if (run.hull <= 0) { run.hull = 0; lose(run, f); }
}
/** Another storm in place of the one that has moved on: well behind, and a little faster than that. */
export function nextStorm(run: Run, f: Flight, gap = BEHIND, faster = FASTER): void {
  const { storm, goal } = run;
  storm.heading = Math.atan2(goal.x - f.x, -(goal.z - f.z)); storm.x = f.x - Math.sin(storm.heading) * gap; storm.z = f.z + Math.cos(storm.heading) * gap;
  run.rules = { ...run.rules, haste: run.rules.haste * faster }; run.ahead = gap; run.inside = 0; run.thin = 1; run.calm = 0;
}
/** The storm has the aircraft, or its pilot. */
export function lose(run: Run, f: Flight): void { run.end = "torn"; f.crashed = true; f.events.push({ type: "crash", hard: 16 }); }

/** Seconds until the wall is here, if one stayed. */
export const arrives = (run: Run): number => Math.max(0, run.ahead) / (PACE * run.rules.haste);

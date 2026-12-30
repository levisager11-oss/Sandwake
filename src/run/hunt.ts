// One raider: what it knows, what it wants, and how it holds the stick for it. It flies like everybody else, with
// wings that have to carry it and rock it can run into; nothing here moves it by hand.
import { step, type Flight } from "../flight/flight";
import { guide, turnTo } from "../flight/guide";
import { touchRock, type Touch } from "../flight/solids";
import { GRAVITY, sizeOf, wider } from "../flight/spec";
import { height } from "../world/dunes";
import { rand2 } from "../world/noise";
import type { Near } from "../world/rocks";
import { before } from "../world/storm";
import type { Mood, Raid, RaidEvent, Raider } from "./raiders";
import type { Run } from "./run";
import type { Eyes } from "./sight";
import { THEIRS } from "./shots";

/** What only the hunt itself has to know of a raider. */
export interface Hunter extends Raider {
  eyes: Eyes;
  /** Over what it circles before it has noticed anybody, how wide and which way round. */
  home: { x: number; y: number; z: number; r: number; way: number };
  /** Where it last saw the courier, how that one flew there, and how long ago (s). */
  x: number; y: number; z: number; vx: number; vy: number; vz: number; ago: number;
  /** Whether it sees the courier at the moment, and seconds until it looks again. */
  sees: boolean; look: number;
  /** How long it is at it since it noticed the courier, and in this mood (s). */
  since: number; been: number;
  /** How often it has lost the courier, and for how long that one has been flying along rock (s). */
  losses: number; walled: number;
  /** Seconds until the next shot, and how many darts it has left. */
  reload: number; quiver: number;
  /** Where it is in a pass: on its way round to the next go, or at the courier; for how long (s); the nearest it has come
   * (m); and to which side it breaks. */
  pass: "round" | "stoop"; gone: number; least: number; side: number;
  /** Its way to the next go: leaning to one side or straight on (0) for so long yet (s), then right at the courier; and in
   * how many seconds it can shoot then. */
  lean: number; wait: number; soon: number;
  /** It has not shot yet; and how much longer than the Heron the courier needs to get out of the way. */
  fresh: boolean; lazy: number;
  /** Breaking hard aside, because the Shrike has it before its nose or a dart comes: for how long, and until it can again (s). */
  jink: number; rests: number; dive: number;
  /** Rock ahead: to which side it goes round (0: free), and how high it has to stay over the sand to come. */
  dodge: number; floor: number;
  /** Metres it may fly before rock could be close. */
  clear: number;
  /** It has hunted the courier, and that has been counted once. */
  hunted: boolean; counted: boolean;
  horn: boolean;
  /** Its own share of chance, and the courier's view of it: when it was asked for last (s), and the answer. */
  luck: number; asked: number; open: boolean;
  /** In a group: it is after nobody. Somebody has flown right through its view: for how long that still confuses it, and until it can again (s). */
  loose: boolean; dazed: number; wary: number;
  /** It has set off from where it waited. */
  woken: boolean;
  /** How long it has been after anybody by now (s); and it has had enough of oneself: then it is somebody else's turn (nobody gets more of it than they would alone). */
  all: number; enough: boolean;
}

/** Seconds from the flare to the shot, between two shots at least, and until it has had enough. */
export const FLARE = 1.25, RELOAD = 6, PATIENCE = 76;
/** How long the dart shall be on its way, at least and at most (s), and from how far off it may come (m): so one who is
 * quick can always get out of its way. How far off its nose the courier may be when the lamp flares and before it has to
 * give up the shot (radians), and how high over the courier it goes by (m). */
const SOONEST = 0.95, LATEST = 2.8, FARTHEST = 400, CONE = 1.05, COSINE = Math.cos(0.95), LOSES = 1.45, OVER = 18;
/** From the side it goes by so far before the courier's nose (m), where one sees it. */
const CROSS = 45;
/** How it plans, in steps of so many seconds: how fast it runs on ahead (m/s); what a second before the courier's eyes is
 * worth to it and what a shot from ahead is, in seconds it waits for them; for how long after a shot it cares about that;
 * and how much later than it thought it may be before it thinks again. */
const STEP = 0.25, RUNS = 110, SHOWS = 0.9, FACES = 8, CARES = 12, KEEPS = 2.5;
/** How often it looks (s), and how long it goes on by guessing where the courier is. */
const LOOK = 0.2, GUESS = 3.8;
/** How long somebody who flies through its view confuses it, how much faster it loses the other one then, and how soon that can happen again (s). */
const DAZED = 1.4, LOST = 2.4, WARY = 6;
/** From so near a haven it lets go (m); where the keeper sees to that for a whole group (see prey.ts) only if it has not. */
const HAVEN = 900, LATE = 600;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, touch: Touch = { harm: 0, near: 999, side: 0 };

/** From how far off somebody is noticed at all (m): over open sand like a bird in the sky; low over the dunes or along a
 * wall hardly, even from right behind. `rock`: metres to the nearest. (What is low, great wings decide for themselves:
 * the Lammer cannot go as deep into a valley as the Swift.) */
export function noticed(f: Flight, rock: number): number {
  const free = smooth(80, 118, rock - Math.max(0, wider(f.spec))), high = smooth(20, 80, f.above / Math.max(1, sizeOf(f.spec)) ** 0.6);
  return 140 + 40 * free + 2540 * high * (0.03 + 0.97 * free);
}

export const tell = (raid: Raid, type: RaidEvent["type"], at: { x: number; y: number; z: number }, hard = 1): void => { raid.events.push({ type, x: at.x, y: at.y, z: at.z, hard }); };
export function become(h: Hunter, mood: Mood): void { if (h.mood !== mood) { h.mood = mood; h.been = 0; if (mood !== "aims") h.ready = 0; } }
/** It lets go, for whatever reason. */
export function leave(raid: Raid, h: Hunter, quiet = false): void {
  if (h.mood === "leaves" || h.mood === "falls") return;
  if (!quiet) tell(raid, "leaves", h.f);
  shakenOff(raid, h, quiet);
  become(h, "leaves");
}
/** It lets go of the courier. In a group somebody else may still have to do with it: the keeper sees to that in a moment (and if not, it turns away). */
function tires(raid: Raid, h: Hunter): void {
  if (!raid.pack) { leave(raid, h); return; }
  if (!h.enough) { h.enough = true; become(h, "searches"); h.been = 0; } else if (h.been > 2) leave(raid, h);
}
function shakenOff(raid: Raid, h: Hunter, quiet: boolean): void { if (h.hunted && !h.counted && !quiet) { h.counted = true; raid.shaken++; } }
/** Its wing is broken, or it has flown into rock. */
export function fall(raid: Raid, h: Hunter): void {
  if (h.mood === "falls") return;
  shakenOff(raid, h, false);
  become(h, "falls"); h.f.crashed = false; h.side = h.f.roll < 0 ? -1 : 1;
}

/** Looks about, a few times a second: what it sees of the courier, and what stands in its own way. */
function lookOut(raid: Raid, h: Hunter, run: Run, f: Flight): void {
  const e = h.f, { eyes } = h;
  eyes.follow(e.x, e.z);
  const range = noticed(f, run.rock) * (run.rules.quiet ?? 1), hidden = run.inside > 0.12 && h.far > 90;
  h.sees = !run.end && !hidden && h.far < range && eyes.free(e.x, e.y, e.z, f.x, f.y + 1, f.z);
  // A folded aircraft on the sand is a rock among rocks, and somebody who keeps still beside it is nothing at all.
  if (raid.stirs !== null && (raid.stirs < 0.5 || h.far > 420 || raid.pack)) h.sees = false;
  if (raid.pack) confuse(h, f, raid.pack.others);
  if (h.sees) { h.x = f.x; h.y = f.y; h.z = f.z; h.vx = f.vx; h.vy = f.vy; h.vz = f.vz; h.ago = 0; }
  defend(raid, h, f);
  const known = h.mood !== "circles" && h.mood !== "searches";
  // Far off it takes a while until it is sure that something moves there; whoever it knows it finds again at once.
  h.sure = clamp(h.sure + (h.sees ? LOOK * (known ? 0.9 : h.mood === "searches" ? 0.55 : 0.22 + 0.75 * (1 - h.far / range)) : -LOOK / GUESS * (h.dazed > 0 ? LOST : 1)), 0, 1);

  // The sand it will be over, and rock in the way. (It looks only a second and a half ahead when it is after somebody:
  // through rocks that can be too late.)
  const hot = h.mood === "hunts" || h.mood === "aims";
  let sand = -Infinity;
  for (let i = 0; i < 4; i++) { const s = i * 0.8, x = e.x + e.vx * s, z = e.z + e.vz * s; sand = Math.max(sand, height(x, z), eyes.under(x, e.y - 4, z)); }
  h.floor = sand + (hot ? 25 : 34);
  h.walled = clamp(h.walled + (run.rock < 95 ? LOOK : -LOOK), 0, 2);
  h.dodge = 0;
  for (let i = 1; i <= 3; i++) {
    const s = i * (hot ? 0.75 : 1.3), x = e.x + e.vx * s, y = e.y + e.vy * s, z = e.z + e.vz * s;
    if (eyes.nearest(x, y, z, near).d > 26) continue;
    const c = Math.cos(e.heading), q = Math.sin(e.heading);
    h.dodge = near.nx * c + near.nz * q >= 0 ? 1 : -1;
    // Over it, if there is not much of it left above.
    if (near.rock && near.rock.top + 26 < y + 40) h.floor = Math.max(h.floor, near.rock.top + 30);
    break;
  }
}

/** Whoever flies right through between a raider and the one it is after takes that one out of its sight for a moment. */
function confuse(h: Hunter, f: Flight, others: readonly Flight[]): void {
  const e = h.f; h.dazed -= LOOK; h.wary -= LOOK;
  if (h.loose) h.sees = false;
  if (h.sees && h.wary <= 0 && h.mood !== "circles") for (const o of others) {
    const x = o.x - e.x, y = o.y - e.y, z = o.z - e.z, d = Math.hypot(x, y, z) || 1; if (o.onSand || o.crashed || d > h.far - 8) continue;
    // Where it passes the line between the two, and how fast it moves across that.
    const q = d / Math.max(1, h.far), ax = x - (f.x - e.x) * q, ay = y - (f.y - e.y) * q, az = z - (f.z - e.z) * q, vx = o.vx - e.vx - (f.vx - e.vx) * q, vy = o.vy - e.vy - (f.vy - e.vy) * q, vz = o.vz - e.vz - (f.vz - e.vz) * q;
    const v = Math.hypot(vx, vy, vz), when = clamp(-(ax * vx + ay * vy + az * vz) / Math.max(1, v * v), 0, LOOK);
    if (v < 9 || Math.hypot(ax + vx * when, ay + vy * when, az + vz * when) > 0.5 * o.spec.span + 5) continue;
    h.dazed = DAZED; h.wary = WARY; break;
  }
  if (h.dazed > 0) h.sees = false;
}

/** Holds the stick towards a place, at about the speed that is wanted. */
function flyTo(h: Hunter, x: number, y: number, z: number, speed: number): void {
  const e = h.f, dx = x - e.x, dz = z - e.z;
  steer(h, Math.atan2(dx, -dz), Math.min(0.5, Math.atan2(Math.max(y, h.floor) - e.y, Math.max(20, Math.hypot(dx, dz)))), speed);
}
/** Towards a direction, along a path that climbs or falls so steeply (radians); never into the sand it will be over. */
const steer = (h: Hunter, to: number, slope: number, speed: number): void => guide(h.f, h.hands, h.f.y - h.floor, to, slope, speed, h.dodge);

/** One step of a raider: what it is up to, its hands, and its flight. True when it lets go of a dart. */
export function hunt(raid: Raid, h: Hunter, run: Run, f: Flight, dt: number): boolean {
  const e = h.f;
  let fires = false;
  if (h.done) return false;
  h.far = Math.hypot(f.x - e.x, f.y - e.y, f.z - e.z);
  // Nobody can see it yet: it waits where it is.
  // (Once it has moved it goes on: others may see it already.)
  if (h.mood === "circles" && h.far > 4600 && !(raid.pack && h.woken)) return false;
  h.woken = true;
  Object.assign(h.last, e);
  e.events.length = 0;
  h.been += dt;
  if (h.mood === "falls") { tumble(raid, h, dt); return false; }

  h.ago += dt; h.reload -= dt;
  if ((h.look -= dt) <= 0) { h.look += LOOK; lookOut(raid, h, run, f); decide(raid, h, run, f); }
  const awake = h.mood !== "circles" && h.mood !== "leaves";
  // (Somebody beside a wall it cannot get at: it soon has enough of that.)
  if (awake) { h.since += dt * (h.mood === "searches" ? 1.8 : h.walled > 1.1 && h.mood !== "comes" ? 2.6 : 1); h.all += dt; }

  // Where it believes the courier to be: seen, or guessed from how that one flew.
  const s = Math.min(h.ago, 3), px = h.x + h.vx * s, py = h.y + h.vy * s * 0.3, pz = h.z + h.vz * s;
  const dx = px - e.x, dy = py - e.y, dz = pz - e.z, flat = Math.max(1, Math.hypot(dx, dz)), gone = Math.hypot(flat, dy), v = Math.max(1, Math.hypot(e.vx, e.vy, e.vz));
  switch (h.mood) {
    case "circles": {
      const { home } = h, a = Math.atan2(e.x - home.x, -(e.z - home.z)) + home.way * 0.55;
      flyTo(h, home.x + Math.sin(a) * home.r, home.y, home.z - Math.cos(a) * home.r, 44);
      break;
    }
    case "comes": case "hunts": case "aims": {
      const nose = Math.acos(clamp((dx * e.vx + dy * e.vy + dz * e.vz) / (Math.max(1, gone) * v), -1, 1));
      h.gone += dt; h.wait = Math.max(0, h.wait - dt); h.soon -= dt;
      const pace = Math.max(1, Math.hypot(h.vx, h.vz)), way = Math.atan2(h.vx, -h.vz), ahead = -(dx * h.vx + dz * h.vz) / pace, right = (dx * h.vz - dz * h.vx) / pace;
      if (h.pass === "round") {
        // On its way to the next go, whichever way is the shortest (see plan). Fast it goes a little higher, so that the
        // speed is used up before it turns; slow and far behind it comes down for more.
        const wild = h.walled > 0.7, off = turnTo(e.heading, Math.atan2(dx + h.vx * 1.5, -(dz + h.vz * 1.5)));
        const high = wild ? Math.max(py + 130, Math.min(e.y, py + 260)) : py + 28 + (h.lean === 0 && h.wait > 0.7 ? 0 : clamp((v - 58) * 2.2, 0, 90));
        if (!wild && h.lean !== 0 && h.wait > 0) steer(h, e.heading + h.lean * 1.3, clamp((high - e.y) * 0.02, -0.4, 0.45), 46);
        else if (!wild && h.wait > 0) steer(h, way - clamp(right / 220, -0.45, 0.45), clamp((high - e.y) * 0.02, -0.4, 0.3), RUNS);
        else if (wild) flyTo(h, px + h.vx * 2, high, pz + h.vz * 2, flat > 420 ? 98 : 46);
        else steer(h, e.heading + off, clamp((high - e.y) * 0.02, -0.4, 0.4), Math.abs(off) > 0.7 ? 46 : flat > 260 && ahead < 0 ? 96 : 60);
      } else {
        // Down at it on a slope that ends close over it, towards where it will be.
        const shuts = Math.max(6, (dx * (e.vx - h.vx) + dz * (e.vz - h.vz)) / flat), comes = h.mood === "comes", time = Math.min(comes ? 16 : flat < 330 ? 0.8 : 5, meets(dx, dz, h.vx, h.vz, Math.max(v, 66))), wide = Math.max(0, wider(f.spec)), slope = comes ? 0.34 : 0.2, falls = flat > 60 ? slope : 0;
        const over = OVER + wide + (comes ? 10 : 0) + slope * Math.min(200, Math.max(0, flat - 60)), much = over + dy - (e.vy - h.vy) * 0.75, sinks = h.vy + (much > 0 ? much * 0.8 : -Math.min(-much * 0.9, Math.sqrt(-24 * much))) - falls * Math.min(shuts, 90) * (flat < 260 ? 1 : 0);
        // (From the side it goes by right before the courier's nose, where one sees it.)
        const lead = time + (comes ? 0 : CROSS / pace * Math.abs(Math.sin(e.heading - way)));
        let to = Math.atan2(dx + h.vx * lead, -(dz + h.vz * lead));
        if (comes) {
          // From ahead it does not come nose to nose: it swings in from the side, or it would be a kilometre behind afterwards.
          const ux = h.vx / pace, uz = h.vz / pace;
          if (ahead > 540 && Math.cos(e.heading - way) < 0.3) { const w = (right >= 0 ? 1 : -1) * 300, q = ahead * 0.35; to = Math.atan2(dx + ux * q - uz * w, -(dz + uz * q + ux * w)); }
        }
        steer(h, to, Math.asin(clamp(sinks / v, -0.95, 0.7)), comes && gone < 1200 ? 62 : ahead > 0 || Math.abs(turnTo(e.heading, to)) > 0.6 ? 52 : 88);
        h.least = Math.min(h.least, h.far);
        // By: whether it has shot or not.
        if (h.far > h.least + 6 && h.least < (comes ? 340 : 160) || h.gone > 9 && !comes) {
          if (h.least < 75) tell(raid, "sweeps", e, clamp(1.35 - h.least / 60, 0.15, 1));
          begin(h, "round");
        }
      }
      if (h.mood === "aims") {
        h.ready += dt / FLARE;
        if (h.ready >= 1) { fires = true; h.reload = RELOAD; become(h, "hunts"); }
        else if (nose > LOSES || h.ago > 0.45) { h.reload = 1; become(h, "hunts"); }
      } else {
        h.ready = Math.max(0, h.ready - 3 * dt);
        // Only when it sees, never two at once, and so early that the dart leaves where it shall.
        if (h.mood === "hunts" && h.reload <= 0 && h.quiver > 0 && h.ago < 0.3 && h.walled < 0.7 && nose < CONE && ripe(dx, dy, dz, e.vx - h.vx, e.vy - h.vy, e.vz - h.vz, h.vx, h.vy, h.vz, h.lazy) && !aimed(raid)) { become(h, "aims"); begin(h, "stoop"); }
      }
      break;
    }
    case "searches": {
      // Round the place where it lost sight, a little wider all the time.
      const a = Math.atan2(e.x - px, -(e.z - pz)) + h.home.way * 0.7, r = 130 + Math.max(0, h.been) * 9;
      flyTo(h, px + Math.sin(a) * r, py + 85, pz - Math.cos(a) * r, 46);
      break;
    }
    default: {
      // Away from the courier and from the storm, and up.
      const { storm } = run, a = Math.atan2(e.x - f.x, -(e.z - f.z)), back = Math.cos(a - storm.heading) < -0.1 || run.ahead < 700, to = back ? storm.heading + (Math.sin(a - storm.heading) >= 0 ? 1.1 : -1.1) : a;
      flyTo(h, e.x + Math.sin(to) * 500, e.y + 90, e.z - Math.cos(to) * 500, 66);
      if (raid.pack ? vanished(h, f, raid.pack.others, dt) : h.far > 2600 || h.been > 150 || h.far > 700 && h.been > 6 && !h.sees && !h.eyes.free(e.x, e.y, e.z, f.x, f.y + 4, f.z)) h.done = true;
    }
  }

  // The Shrike has it before its nose, or its dart is on the way: hard aside, if it has seen it in time.
  h.jink -= dt; h.rests -= dt;
  if (h.jink > 0 && !h.dodge) { h.hands.x = h.side; h.hands.y = e.y > h.floor + 25 ? h.dive : 0.7; h.hands.beat = 0; h.hands.fold = 0; }

  step(e, h.hands, h.eyes.world, dt);
  h.clear -= v * dt;
  if (h.clear < 30) {
    touchRock(e, h.eyes.nearest, touch);
    h.clear = touch.near;
  }
  if (e.crashed) {
    const sand = e.above < 3;
    fall(raid, h);
    if (sand) down(raid, h);
    return false;
  }
  if (fires) { h.quiver--; h.fresh = false; }
  return fires;
}

/** Far from all of them, or out of everybody's sight. (Looked up now and then.) */
function vanished(h: Hunter, f: Flight, others: readonly Flight[], dt: number): boolean {
  if (h.been > 150) return true;
  if ((h.asked -= dt) > 0) return false;
  h.asked = 0.3; const e = h.f;
  for (const o of [f, ...others]) { const d = Math.hypot(o.x - e.x, o.y - e.y, o.z - e.z); if (d < 700 || d < 2600 && (h.been < 6 || h.eyes.free(e.x, e.y, e.z, o.x, o.y + 4, o.z))) return false; }
  return true;
}

/** Somebody has it before the nose, or has let go of a dart at it. Not every pilot looks round in time. */
function defend(raid: Raid, h: Hunter, f: Flight): void {
  if (h.rests > 0 || h.mood === "circles") return;
  let why = 0;
  for (const d of raid.darts) if (!d.spent && d.at === h && Math.hypot(d.x - h.f.x, d.y - h.f.y, d.z - h.f.z) < 170) why = 2;
  if (!why && raid.lock.on === h && raid.lock.share > 0.4) why = 1;
  if (!why) return;
  const luck = rand2(h.luck, Math.floor(h.f.t * 5), 206);
  // (Nose to nose it sees what is coming.)
  const faces = Math.cos(h.f.heading - f.heading) < -0.3;
  if (luck < (why === 2 ? 0.55 : faces ? 0.5 : 0.4)) {
    h.jink = why === 2 ? 1.3 : 1.5; h.dive = luck * 100 % 1 < 0.5 ? 1 : -0.8;
    h.side = turnTo(Math.atan2(h.f.x - f.x, -(h.f.z - f.z)), h.f.heading) >= 0 ? 1 : -1;
    if (h.mood === "aims") { become(h, "hunts"); h.reload = 1.5; }
  }
  h.rests = h.jink > 0 ? 2.8 : 0.8;
}

/** Whether the lamp may flare now, so that the dart leaves from where it shall: from the place of the one who shoots to
 * the courier, how fast they close in, and how fast the courier flies. Where the courier will be when the dart leaves
 * counts, and how long that will be on its way: long enough to break away, and not so long that it burns out. */
function ripe(dx: number, dy: number, dz: number, cx: number, cy: number, cz: number, hx: number, hy: number, hz: number, lazy: number): boolean {
  const x = dx - cx * FLARE, y = dy - cy * FLARE, z = dz - cz * FLARE, d = Math.sqrt(x * x + y * y + z * z) || 1, flies = d / Math.max(40, THEIRS.speed - (x * hx + y * hy + z * hz) / d);
  return d > 60 && d < FARTHEST && flies > SOONEST * lazy && flies < LATEST * Math.sqrt(lazy);
}

/** Ways it could go: leaning so for so long (s), then at the courier. */
const WAYS: readonly (readonly [number, number])[] = [[0, 0], [0, 1.5], [0, 3], [0, 4.5], [0, 6], [0, 8], [0, 10], [0, 12], [1, 1], [1, 2], [1, 3], [1, 4.5], [1, 6], [-1, 1], [-1, 2], [-1, 3], [-1, 4.5], [-1, 6]];
/** Goes through them in thought, roughly and flat, and takes the one that brings it before the courier soonest: from
 * ahead or from the side sooner than from behind, for one shall see it. */
function plan(h: Hunter): void {
  const e = h.f, s = Math.min(h.ago, 3), x0 = h.x + h.vx * s - e.x, z0 = h.z + h.vz * s - e.z, dy = h.y - e.y, pace = Math.max(1, Math.hypot(h.vx, h.vz)), ux = h.vx / pace, uz = h.vz / pace, way = Math.atan2(ux, -uz), v0 = Math.hypot(e.vx, e.vz);
  // (The longer the last shot is ago, the less it cares about being seen.)
  const turns = GRAVITY * Math.tan(e.spec.maxBank) * e.spec.turn, show = SHOWS / h.lazy ** 1.4 * clamp((CARES + h.reload) / 5, 0, 1);
  let least = Infinity, lean = 0, wait = 0, soon = 99;
  for (let i = -1; i < WAYS.length; i++) {
    const side = i < 0 ? h.lean : WAYS[i][0], long = i < 0 ? h.wait : WAYS[i][1];
    let x = x0, z = z0, a = e.heading, v = v0, w = e.headingRate, t = 0, seen = 0, done = false;
    for (; t < 22; t += STEP) {
      // (Angles from what lies before it and to its right: this is the only part that costs anything.)
      const sn = Math.sin(a), cs = Math.cos(a), d = Math.sqrt(x * x + z * z) || 1, tx = x + h.vx * 0.8, tz = z + h.vz * 0.8;
      const leans = t < long && side !== 0 ? side : clamp((t >= long ? Math.atan2(tx * cs + tz * sn, tx * sn - tz * cs) : turnTo(a, way - clamp((x * uz - z * ux) / 220, -0.45, 0.45))) * 1.9, -1, 1), turning = Math.abs(leans) > 0.6;
      // (No use to go on with what cannot become the best any more.)
      if (t - show * (seen + FACES) > least) break;
      const front = -(x * ux + z * uz) / d;
      if (front > 0.68 && d < 900) seen += STEP;
      if (t >= long && t >= h.reload && x * sn - z * cs > COSINE * d && ripe(x, dy * 0.7, z, sn * v - h.vx, 0, -cs * v - h.vz, h.vx, 0, h.vz, h.lazy)) { done = true; if (front > 0.3) seen += FACES; break; }
      w += (leans * turns / Math.max(v, 30) - w) * Math.min(1, 2.2 * STEP);
      a += w * STEP; v += (turning ? -(v - 50) * 0.16 : (RUNS - v) * 0.13) * STEP;
      x += (h.vx - sn * v) * STEP; z += (h.vz + cs * v) * STEP;
    }
    // What it is doing already comes first, and it stays with it as long as that keeps what it promised: whoever thinks
    // of something better all the time never gets there.
    if (i < 0) { if (done && t < h.soon + KEEPS) return; continue; }
    const bad = t + (h.fresh ? 2 * Math.max(0, t - 11) : 0) + (done ? 0 : 20) - show * seen;
    if (bad < least) { least = bad; lean = side; wait = long; soon = done ? t : 0; }
  }
  h.lean = lean; h.wait = wait; h.soon = soon;
}

/** Whether one of them is about to shoot already. */
function aimed(raid: Raid): boolean { for (const r of raid.raiders) if (r.mood === "aims" && !r.other) return true; return false; }

/** Seconds until one who flies at a speed can be where the other will be. */
function meets(dx: number, dz: number, vx: number, vz: number, speed: number): number {
  const a = Math.max(200, speed * speed - vx * vx - vz * vz), b = dx * vx + dz * vz;
  return (b + Math.sqrt(b * b + a * (dx * dx + dz * dz))) / a;
}

/** The next part of a pass. */
function begin(h: Hunter, pass: Hunter["pass"]): void { h.pass = pass; h.gone = 0; h.least = 1e9; h.soon = -9; }

/** What it makes of what it sees. */
function decide(raid: Raid, h: Hunter, run: Run, f: Flight): void {
  const e = h.f, { mood } = h;
  if (mood === "leaves") return;
  if (mood === "circles") {
    // The sign: one hears it before it has seen anybody.
    if (!h.horn && h.far < 2900) { h.horn = true; tell(raid, "horn", e, 0.35); }
    if (h.sure >= 1) { become(h, "comes"); begin(h, "stoop"); h.since = 0; h.hunted = true; tell(raid, "seen", e, 0.7); }
    // Gone by without being noticed.
    else if (!raid.pack && (h.horn && h.far > 3300 || run.left < 1400)) h.done = h.far > 2600 || !h.sees;
    return;
  }
  // Nobody shoots before a haven's walls, and nobody flies into the storm.
  const storm = before(run.storm, e.x, e.y, e.z, e.t);
  if (raid.pack && h.all > raid.pack.patience && h.pass !== "stoop") { leave(raid, h); return; }
  if (run.left < (raid.pack ? LATE : HAVEN) || storm < 130) { leave(raid, h); return; }
  if (h.pass !== "stoop" && (h.since > PATIENCE || h.quiver <= 0 && h.reload < RELOAD - 1)) { tires(raid, h); return; }
  if (h.enough) { tires(raid, h); return; }
  if (mood === "searches") {
    if (h.sure >= 0.85) { const far = h.far > 700; become(h, far ? "comes" : "hunts"); begin(h, far ? "stoop" : "round"); h.reload = Math.max(h.reload, 1); tell(raid, "seen", e, 1); }
    else if (h.been > 7.5) tires(raid, h);
    return;
  }
  // Who has slipped away twice is let go.
  if (h.sure <= 0.25) { tell(raid, "lost", e, 0.6); if (++h.losses > 1) tires(raid, h); else become(h, "searches"); return; }
  // Beside a wall it does not dare to come down all the way.
  if (mood === "hunts" && h.pass === "stoop" && h.walled > 1.1 && h.far > 110) begin(h, "round");
  if (h.pass === "round") plan(h);
  // (The first time it only goes by, from ahead, over the courier and round behind it.)
  if (mood === "comes" && h.pass !== "stoop") { become(h, "hunts"); h.reload = 1.5; }
  else if (mood === "comes" && h.been > 40) tires(raid, h);
}

/** Down, turning over: a broken wing carries nothing. */
function tumble(raid: Raid, h: Hunter, dt: number): void {
  if (whirl(h.f, h.side, h.eyes.world.ground, dt)) down(raid, h);
}
/** The same for a raider that another game moves. True once it lies in the sand. */
export function whirl(e: Flight, side: number, ground: (x: number, z: number) => number, dt: number): boolean {
  const slow = Math.exp(-0.22 * dt);
  e.t += dt; e.vx *= slow; e.vz *= slow; e.vy = Math.max(-46, e.vy - 11 * dt);
  e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt;
  e.rollRate += (side * 5.2 - e.rollRate) * (1 - Math.exp(-2.5 * dt)); e.roll += e.rollRate * dt;
  e.heading += side * 1.6 * dt; e.pitch += (-0.9 - e.pitch) * (1 - Math.exp(-1.2 * dt));
  e.power = 0; e.fold += (0.45 - e.fold) * (1 - Math.exp(-3 * dt)); e.stalled = 1; e.climb = e.vy; e.speed = Math.hypot(e.vx, e.vy, e.vz);
  const sand = ground(e.x, e.z);
  e.above = Math.max(0, e.y - sand - e.spec.stand);
  if (e.y >= sand + 1.2) return false;
  e.y = sand + 1.2; return true;
}
export function down(raid: Raid, h: Hunter): void { const e = h.f; e.vx = e.vy = e.vz = 0; e.crashed = true; h.done = true; tell(raid, "down", e); }

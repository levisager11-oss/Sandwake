// Real flights to somebody who is stranded and home with them, for rescuing.test.ts and for measuring how hard that is: they set out from a haven, find the fire, come in, land, wait until somebody sits
// behind them, get off the ground and fly on to the next haven, all of it with the game's own rules. The table in docs/decisions.md ("1.4: a kinder rescue") was made with these.
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, type Flight } from "../src/flight/flight";
import { turnTo } from "../src/flight/guide";
import { SPECS, type Craft } from "../src/flight/spec";
import { footprint } from "../src/render/craft";
import { wayUp } from "../src/run/climb";
import { dared, DARES, hasten } from "../src/run/dares";
import { OFF } from "../src/run/flares";
import { gap, haste, launch, newJourney, rough, ways, type Danger, type Way } from "../src/run/journey";
import { newRaid, raidersOn, raidStep, type Raid } from "../src/run/raiders";
import { campAt, landingBy, lineOf, rescueAt, type Camp, type Ground, along } from "../src/run/rescue";
import { newRun, runStep, type Run } from "../src/run/run";
import { holds, strandedAt, strandedStep, type Hull, type Stranded } from "../src/run/stranded";
import { LIFTS, SLOW } from "../src/run/together";
import { height } from "../src/world/dunes";
import { havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { middling } from "./waygames";

const DT = 1 / 120, at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

/** What the hands of somebody do who comes in to land beside a fire: the wings rest from somewhere on, the nose points at it, near by they pull up if they are still fast; and whoever has flown past turns round and tries again. */
export function comesIn(seed: number, quick = false): (f: Flight, r: Run, to: { x: number; z: number; top: number }) => Controls {
  const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, luck = (k: number): number => rand2(seed, k, 910); let tries = 0, least = Infinity, out = false, sx = 0, sy = 0; const it = { tries: 1 };
  const fly = (f: Flight, r: Run, to: { x: number; z: number; top: number }): Controls => {
    const dx = to.x - f.x, dz = to.z - f.z, far = Math.hypot(dx, dz), up = f.y - f.spec.stand - to.top, v = Math.hypot(f.vx, f.vz), off = turnTo(f.heading, Math.atan2(dx, -dz)), long = Math.sqrt(f.spec.approach);
    // (They let the wings rest too late rather than too early, and the second time they know better.)
    const rests = (tries ? 330 : 260 + 300 * luck(1)) * long;
    least = Math.min(least, far);
    // Slow and low and near enough: they let it down, with the nose well up in the end, for whoever waits there runs to them.
    if (!out && up > -20 && (f.onSand && far < 230 || far < 190 && v < 27 && f.above < 22 || far < 110 && v < 31 && f.above < 42)) { c.beat = c.fold = 0; sy += ((f.above < 22 ? 0.6 : 0.1) - sy) * (1 - Math.exp(-4 * DT)); sx += (clamp(0.3 * off, -0.2, 0.2) - sx) * (1 - Math.exp(-4 * DT)); c.x = sx; c.y = sy; return c; }
    if (!out && far > least + 45 && !f.onSand && far > 60 && Math.abs(off) > 1.2) { out = true; tries++; it.tries++; }
    if (out) {
      // Round, not too tightly, and out until there is room to come in again.
      autopilot(f, r.world, c, nearestStone, far < 170 * long ? f.heading : f.heading + off); c.beat = f.seized || f.strain > 0.85 ? 0 : v < 36 || f.above < 24 ? 1 : 0; if (far > 170 * long && Math.abs(off) < 0.5) { out = false; least = far; }
      return c;
    }
    if (far > rests) { autopilot(f, r.world, c, nearestStone, f.heading + off); if (f.strain > 0.8) c.beat = 0; if (quick && !tries) { c.beat = f.strain < 0.8 && !f.seized ? 1 : 0; c.y = Math.min(c.y, clamp(-(f.above - 40) * 0.01, -0.35, 0.2)); } return c; }
    // The nose at a place a little above the fire, with a hand that is a quarter of a second late and not quite steady.
    const path = Math.atan2(f.vy, Math.max(10, v)), want = Math.atan2(3 + 0.05 * far - up, Math.max(30, far)), late = 1 - Math.exp(-4 * DT);
    sx += (clamp(1.5 * off, -1, 1) + 0.12 * Math.sin(f.t * 1.7 + seed) - sx) * late; sy += (clamp((want - path) * 1.6 + (far < 140 && v > 26 && up < 25 ? 0.45 : 0), -0.7, 0.6) - sy) * late;
    c.x = clamp(sx, -1, 1); c.y = f.onSand ? 0 : clamp(sy, -1, 1); c.fold = 0; c.beat = !f.onSand && !f.seized && far > 60 && (f.above < 9 || up < -2) ? 1 : 0;
    // (Over the dune that lies before the place.)
    const high = Math.max(...[0.7, 1.5, 2.4].map((q) => height(f.x + f.vx * q, f.z + f.vz * q))); if (!f.onSand && far > 90 && f.y - f.spec.stand - high < 9) { c.y = Math.max(c.y, 0.45); c.beat = f.seized ? 0 : 1; }
    // (Round whatever stands before them, as everywhere.)
    if (far > 90 && [1, 2, 3.2].some((q) => nearestStone(f.x + f.vx * q, f.y + Math.min(0, f.vy * q), f.z + f.vz * q, at).d < 20)) { const { y } = c; autopilot(f, r.world, c, nearestStone, f.heading + off); c.y = Math.max(y, 0.1); if (f.strain > 0.8 || v > 24) c.beat = 0; }
    return c;
  };
  return Object.assign(fly, { it });
}

/** Where to one takes off with somebody behind one: as nearly towards the haven as there is neither rock nor a dune in the way. */
function off(f: Flight, to: number): number {
  let best = to, least = Infinity; for (let k = 0; k < 16; k++) { const a = to + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8; let bad = Math.ceil(k / 2) * 0.5; for (const d of [40, 80, 130, 190, 260]) { const x = f.x + Math.sin(a) * d, z = f.z - Math.cos(a) * d, y = f.y + 4 + 0.05 * d; bad += 0.25 * Math.max(0, height(x, z) + 5 - y) + 0.1 * Math.max(0, 32 - nearestStone(x, y, z, at).d); } if (bad < least) { least = bad; best = a; } }
  return best;
}
/** How it went: with them at the haven; without them; or not at the haven at all: lost before they sat behind one and it was in the air, or after that. */
export type Fate = "home" | "without" | "coming" | "later";
export interface Rescue { fate: Fate; end: Run["end"]; way: Way; leg: number; /** In the storm when it ended, or into rock and sand. */ storm: boolean;
  /** When one is within 600 m, stands beside them, has them, and is well away (s, -1: never); how often one came in; and how much of the hull that has cost. */ near: number; stands: number; has: number; away: number; tries: number; cost: number; hits: number; hull: number; time: number;
  /** How far the storm was behind at these moments (m), and at the end. */ leads: [number, number, number, number]; lead: number; /** How long it has been held back (s). */ held: number }
/** The storm and the helping hand as the game has them for whoever fetches somebody (see `frame` in src/stranger.ts). */
function holdsBack(s: Stranded, ground: Ground, f: Flight, run: Run, dt: number): void {
  if (holds(s, LIFTS)) s.waited += dt;
  if (s.mood !== "rides" && s.mood !== "sits" && Math.hypot(ground.x - f.x, ground.z - f.z) < 560) run.waits ??= ground; else run.waits = null;
  run.eases = holds(s, LIFTS) ? SLOW : undefined;
}
const hullOf = (kind: Craft, f: Flight): Hull => { const sn = Math.sin(f.heading), cs = Math.cos(f.heading); return { x: f.x, z: f.z, heading: f.heading, ...footprint(kind), hip: { x: f.x - sn * 0.6, z: f.z + cs * 0.6 }, vx: f.vx, vz: f.vz, above: f.above, climbs: wayUp(kind).lasts, stands: f.onSand && f.rest > 0.9 && !f.crashed }; };

/** The `k`-th leg, the second to the seventh of a journey, on the way of that danger, with somebody stranded beside it (`chance`: whom a flare tells of; else whom one has set out for). Null: nobody can be there. */
export function flyRescue(k: number, danger: Danger, kind: Craft = "heron", o: { chance?: boolean; quick?: boolean; eased?: number; lead?: number; aim?: "camp" | "ground"; watch?(f: Flight, run: Run, s: Stranded): void } = {}): Rescue | null {
  const all = havensNear(0, 0, 42000), leg = 2 + k % 6, seed = 1000 + k * 37, from = all[k * 7 % all.length], j = newJourney(seed, from); j.legs = leg - 1; const way = ways(j, from.x, from.z, k * 1.7)[danger];
  const camp: Camp | null = o.chance ? campAt(seed, leg, from, way.to, danger, OFF, 1) : rescueAt(seed, leg, from, way.to, danger), ground = camp && landingBy(camp); if (!camp || !ground) return null;
  const want = Math.atan2(way.to.x - from.x, -(way.to.z - from.z)), a = launch(from.x, from.table.top + 3, from.z, want), spec = { ...SPECS[kind] }, f = createFlight(spec, { x: from.x + Math.sin(a) * 50, z: from.z - Math.cos(a) * 50, y: from.table.top + 14, heading: a, speed: 34 });
  const run = newRun(f, want, leg, (gap(leg - 1, 900) + (o.lead ?? 0)) * DARES[danger].lead, from.table, 1, way.to.table, { tough: 1.15, dare: 1, surf: 1, rough: rough(leg - 1), haste: haste(leg - 1) * (o.eased === undefined ? hasten(danger, kind, o.chance ? "carry" : "rescue") : 1 + (hasten(danger, kind) - 1) * o.eased) }), raid = newRaid(run, f, seed, dared(raidersOn(seed, leg), danger, seed, leg), 0);
  const fly = middling(seed), lands = comesIn(seed, o.quick) as ReturnType<typeof comesIn> & { it: { tries: number } }, line = lineOf(from, way.to), world = { ground: height, firm: () => 1 }, s = strandedAt(camp, ground, world), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  const out: Rescue = { fate: "coming", end: null, way, leg, storm: false, near: -1, stands: -1, has: -1, away: -1, tries: 1, cost: 0, hits: 0, hull: 1, time: 0, leads: [0, 0, 0, 0], lead: 0, held: 0 }; let turned = false, up = false, rests = false, off0: number | null = null, whole = 1, sat = 0, weighs = false, down = false;
  const camp3 = { x: o.aim === "ground" ? ground.x : camp.x, z: o.aim === "ground" ? ground.z : camp.z, top: ground.top };
  for (let i = 0; i < 900 / DT && !run.end; i++) {
    const far = Math.hypot(ground.x - f.x, ground.z - f.z), t = run.time;
    // One picture is two steps: that often the game looks after whoever waits.
    if (i % 2 === 0) { const y = f.y; strandedStep(s, hullOf(kind, f), y, world, [], 2 * DT); s.w.steps.length = 0; if (s.mood === "rides") s.been += 2 * DT; holdsBack(s, ground, f, run, 2 * DT); if (run.eases !== undefined) out.held += 2 * DT; }
    if (out.near < 0 && far < 600) { out.near = t; out.leads[0] = run.ahead; whole = run.hull; }
    if (out.stands < 0 && f.onSand && f.rest > 0.9 && far < 200) { out.stands = t; out.leads[1] = run.ahead; }
    if (out.has < 0 && s.mood === "rides") { out.has = t; out.leads[2] = run.ahead; out.cost = whole - run.hull; }
    if (s.mood === "rides" && !weighs) { weighs = true; spec.power *= 0.92; spec.stall *= 1.05; spec.dragLift *= 1.1; }
    // They turn aside once they see it before them to one side: the smoke, and then the flare.
    if (!turned && s.mood !== "rides") turned = along(line, camp) - along(line, f) < 1500 && Math.hypot(camp.x - f.x, camp.z - f.z) < 2300;
    let h = c;
    if (s.mood !== "rides" && turned) {
      if (f.onSand && f.rest > 0.5) {
        // Standing: too far off for them to run, one flies over there; else one waits.
        c.x = c.y = c.beat = c.fold = 0; if (far > 230) { sat += DT; if (sat > 2) { c.beat = 1; c.y = 0.2; } }
      } else { if (f.onSand && sat > 2) { c.x = 0; c.y = 0.2; c.beat = 1; c.fold = 0; if (f.above > 3) sat = 0; } else { sat = f.above > 6 ? 0 : sat; h = lands(f, run, camp3); } }
    } else if (s.mood === "rides" && !(out.away >= 0)) {
      // A breath, then round on its feet to where the air is free, and up by beating alone; the wings rest when they have to.
      const to = Math.atan2(way.to.x - f.x, -(way.to.z - f.z)); if (!up) off0 ??= off(f, to); c.x = c.y = c.beat = c.fold = 0;
      if (s.been > 1.2) { const turn = turnTo(f.heading, off0!); up ||= Math.abs(turn) < 0.06; if (!up) f.heading += Math.sign(turn) * Math.min(Math.abs(turn), 1.2 * DT); else c.beat = 1; }
      if (f.strain > 0.86) rests = true; else if (f.strain < 0.3) rests = false;
      if (up && f.above > 22) { autopilot(f, run.world, c, nearestStone, to); if (rests && f.speed > 27) c.beat = 0; } else if (rests && f.above > 8) c.beat = 0;
      if (up && f.above > 18 && Math.hypot(f.x - ground.x, f.z - ground.z) > 350) { out.away = t; out.leads[3] = run.ahead; }
    } else {
      // (Who has touched down on a slope on the way beats on: the practice pilot only knows the air.)
      if (f.onSand && run.left > 200) down = true; else if (f.above > 9) down = false;
      h = fly(f, run, raid); if (down) { c.x = 0; c.y = 0.3; c.beat = f.seized ? 0 : 1; c.fold = 0; h = c; }
    }
    o.watch?.(f, run, s);
    runStep(run, f, h, DT); if (!run.end) raidStep(raid, run, f, run.world, DT);
    for (const e of raid.events) if (e.type === "hits") out.hits++; raid.events.length = 0; f.events.length = 0;
  }
  out.end = run.end; out.storm = run.inside > 0.05 || run.end === "torn" && !run.shot; out.hull = run.hull; out.time = run.time; out.lead = run.ahead; out.tries = lands.it.tries; out.fate = run.end === "landed" ? s.mood === "rides" ? "home" : "without" : out.away >= 0 ? "later" : "coming";
  return out;
}

// Real flights with goods for the ship, for goods.test.ts and for measuring how often that can be done: from the table of one haven up to the deck, over to the trader's table and back, and on down to the next haven.
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { createShip, type Ship } from "../src/run/aboard";
import { LASTS, WAITS } from "../src/run/afoot";
import { dared, DARES, hasten } from "../src/run/dares";
import { EASES, errandStep, holdsBack, meetsIn, newErrand } from "../src/run/goods";
import { fitted, gap, haste, launch, leading, newJourney, rough, wayOf, type Danger, type Way } from "../src/run/journey";
import { newRaid, raidersOn, raidStep } from "../src/run/raiders";
import { newRun, runStep, standStep, type Run } from "../src/run/run";
import { ASKS } from "../src/run/tasks";
import { havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { DECK, newShipPose, planeAt, type Passage } from "../src/world/ship-way";
import { lead, PACE as STORM } from "../src/world/storm";
import { middling } from "./waygames";

const DT = 1 / 120, near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, clamp = (v: number, a: number, b: number): number => Math.max(a, Math.min(b, v)), turned = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a));
/** Up to the ship: round what stands in the way as everybody, but climbing; near by towards its deck and a beat while one is too low, and quiet hands once it is under one. (As in aboard.test.ts.) Like the pilot of waygames.ts they look the wrong way for some seconds now and then. */
function upTo(seed: number): (f: Flight, r: Run, ship: Ship) => Controls {
  const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, at = newShipPose(); let resting = false, aside = 0, left = 0, n = 0, wake = 20 + 40 * rand2(seed, 1, 910);
  return (f, r, ship) => {
    c.x = c.y = c.beat = c.fold = 0; c.pulls = undefined; if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false; if (f.onSand) return c;
    const s = ship.to(f.t), dx0 = s.x - f.x, dz0 = s.z - f.z, sn = Math.sin(s.way), cs = Math.cos(s.way), up = f.y - f.spec.stand - s.y - planeAt(s, -dx0, -dz0), ahead = -dx0 * sn + dz0 * cs, right = -dx0 * cs - dz0 * sn, far0 = Math.hypot(dx0, dz0);
    if (Math.abs(ahead) < DECK.long / 2 && Math.abs(right) < DECK.wide / 2 && up > -1) return c;
    meetsIn(ship.line, ship.since, f, at); const near0 = far0 < 420, dx = near0 ? s.x + s.vx * 2 - f.x : at.x - f.x, dz = near0 ? s.z + s.vz * 2 - f.z : at.z - f.z, far = Math.hypot(dx, dz); ship.to(f.t);
    if ((left -= DT) <= 0 && (wake -= DT) <= 0) { n++; left = 4 + 5 * rand2(seed, n, 911); wake = 30 + 50 * rand2(seed, n, 912); aside = (rand2(seed, n, 913) < 0.5 ? -1 : 1) * (0.6 + 0.7 * rand2(seed, n, 914)); }
    const to = Math.atan2(dx, -dz) + (left > 0 && far > 900 ? aside : 0) + (far > 900 ? 0.3 * Math.sin(f.t * 0.23 + seed) : 0);
    if (near0) { c.x = clamp(1.4 * turned(to - f.heading), -1, 1); if (up < far * 0.08 && !f.seized) { c.beat = 1; c.y = 0.25; } else if (up > far * 0.1) c.y = -0.2; return c; }
    // On the way there: up in good time, so that one comes in a little above it.
    const want = clamp(20 + 0.02 * far - Math.max(0, far - 1500) * 0.09, -400, 60); autopilot(f, r.world, c, nearestStone, to);
    // (Below that the hand that knows the way low over the dunes has them.)
    if (up < want) { c.y = Math.max(c.y, 0.24); c.beat = resting && f.above > 40 ? 0 : 1; } else if (f.above > 80) { c.y = up > want + 25 ? Math.min(c.y, -0.12) : clamp(-f.vy * 0.03, -0.2, 0.2); c.beat = f.speed < 38 && !resting ? 1 : 0; }
    return c;
  };
}
export interface Errands { way: Way; line: Passage; leg: number; /** Stood on its deck after so many seconds, or never; the storm so far behind then (m), and so long until it is there (s). */ stood: number | null; behind: number; has: number; /** Handed over, and how whole. */ paid: number; end: Run["end"]; where: string; time: number; hull: number; aground: number }
/** The dangerous way on from some haven if it leads to the ship: the same for every aircraft; null: there is no room for it there. */
export function dealt(k: number, danger: 1 | 2, kind: Craft): { way: Way; from: ReturnType<typeof havensNear>[number]; leg: number; seed: number } | null {
  const all = havensNear(0, 0, 42000), leg = 2 + k % 6, seed = 1000 + k * 37, from = all[k * 7 % all.length], j = newJourney(seed, from); j.legs = leg - 1; const to = leading(j, from.x, from.z, k * 1.7)![danger].to;
  const way = wayOf(to, danger, [to.x, to.z, danger, ASKS.indexOf("ship")], seed, leg, from, SPECS[kind].takes); return way.task.type === "ship" ? { way, from, leg, seed } : null;
}
/** The `k`-th of any number of legs. `quick`: how long they take on deck, from standing still to the next beat (s). */
export function flyGoods(k: number, danger: 1 | 2, kind: Craft = "heron", quick = 18 + 8 * rand2(k, 3, 915), friends = false): Errands | null {
  const d = dealt(k, danger, kind); if (d?.way.task.type !== "ship") return null; const { way, from, leg, seed } = d, { line } = d.way.task, base = SPECS[kind], j = newJourney(seed, from); j.legs = leg - 1; j.cargo = way.cargo;
  const want = Math.atan2(way.to.x - from.x, -(way.to.z - from.z)), a = launch(from.x, from.table.top + 3, from.z, want), f = createFlight(fitted(base, j), { x: from.x + Math.sin(a) * 50, z: from.z - Math.cos(a) * 50, y: from.table.top + 14, heading: a, speed: 34 });
  const quicker = haste(leg - 1) * hasten(danger, friends ? "friends" : kind, "ship"), run = newRun(f, want, leg, Math.max(friends ? 750 : 0, gap(leg - 1, 900) * DARES[danger].lead), from.table, 1, way.to.table, { tough: 1.15, dare: 1, surf: 1, rough: rough(leg - 1), haste: quicker }), raid = newRaid(run, f, seed, dared(raidersOn(seed, leg), danger, seed, leg), 0);
  const ship = run.ship = createShip(line, f.t), climbs = upTo(seed), on = middling(seed), errand = newErrand(), out: Errands = { way, line, leg, stood: null, behind: 0, has: 0, paid: 0, end: null, where: "", time: 0, hull: 1, aground: 0 }; let done = false, deck = 0, caught = 0;
  for (let i = 0; i < 800 / DT && !run.end; i++) {
    const stands = f.onSand && ship.under(f.x, f.z, f.y - f.spec.stand) > -Infinity; if (!done) errandStep(errand, ship.to(f.t), f, run.goal, run.storm, DT);
    run.eases = !done && holdsBack(ship.at, f, stands) || stands ? EASES : undefined;
    if (!done && stands && f.rest > 0.9) {
      if (out.stood === null) { out.stood = run.time; out.behind = run.ahead; const s = ship.at, along = s.vx * Math.sin(run.storm.heading) - s.vz * Math.cos(run.storm.heading); out.has = Math.max(0, run.ahead) / Math.max(0.5, STORM * quicker * Math.min(EASES, WAITS) - along); }
      // (Over to the table and back; whoever is caught by the storm meanwhile can hold on for so long.)
      standStep(run, f, f, WAITS, DT); deck += DT; caught = run.inside > 0.25 ? caught + DT : Math.max(0, caught - DT); if (caught > LASTS) { out.where = "caught on deck"; run.end = "torn"; break; }
      if (deck > quick * 0.55 && !out.paid) { out.paid = run.hull > 0 ? 1 : 0; j.cargo = null; f.spec = fitted(base, j); } if (deck > quick) done = true;
    } else runStep(run, f, done || errand.missed ? stands ? { x: 0, y: 0.2, beat: 1, fold: 0 } : on(f, run, raid) : climbs(f, run, ship), DT);
    if (!run.end) raidStep(raid, run, f, run.world, DT); raid.events.length = 0; f.events.length = 0;
  }
  out.end = run.end; out.time = run.time; out.hull = run.hull; out.where ||= run.end === "landed" ? "" : done ? "after the ship" : errand.missed ? "missed the ship" : out.stood !== null ? "on deck" : "before the ship"; out.aground = lead(run.storm, f.x, f.z); return out;
}

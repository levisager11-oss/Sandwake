// Real flights over the three ways, for dares.test.ts and for measuring how hard they are: a hundred legs of each danger is what the table in src/run/dares.ts was found with.
import type { Controls } from "../src/core/types";
import { autopilot } from "../src/flight/autopilot";
import { createFlight, type Flight } from "../src/flight/flight";
import { SPECS, type Craft } from "../src/flight/spec";
import { dared, DARES, hasten } from "../src/run/dares";
import { gap, haste, launch, newJourney, rough, ways, type Danger, type Way } from "../src/run/journey";
import { newRaid, raidersOn, raidStep, type Raid } from "../src/run/raiders";
import { newRun, runStep, type Run } from "../src/run/run";
import { havensNear } from "../src/world/havens";
import { rand2 } from "../src/world/noise";
import { nearestStone } from "../src/world/places";
import type { Near } from "../src/world/rocks";
import { lead } from "../src/world/storm";

const DT = 1 / 120, at: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** A pilot of middling skill: flies low over the dunes as the practice pilot does, never quite straight, looks the wrong way for some seconds about once a minute, and gets out of the way of every second dart. */
export function middling(seed: number): (f: Flight, r: Run, raid: Raid) => Controls {
  const c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }; let resting = false, aside = 0, left = 0, n = 0, wake = 20 + 40 * rand2(seed, 1, 900), aims = false, dodge = 0;
  return (f, r, raid) => {
    const dx = r.goal.x - f.x, dz = r.goal.z - f.z, far = Math.hypot(dx, dz), to0 = Math.atan2(dx, -dz), off = to0 - f.heading;
    if ((left -= DT) <= 0 && (wake -= DT) <= 0) { n++; left = 5 + 8 * rand2(seed, n, 901); wake = 30 + 50 * rand2(seed, n, 902); aside = (rand2(seed, n, 903) < 0.5 ? -1 : 1) * (0.7 + 0.9 * rand2(seed, n, 904)); }
    const to = to0 + (left > 0 && far > 1500 ? aside : 0) + 0.45 * Math.sin(f.t * 0.23 + seed);
    if (f.strain > 0.75) resting = true; else if (f.strain < 0.3) resting = false;
    const now = raid.raiders.some((q) => q.mood === "aims" && q.ready > 0.5), luck = Math.floor(f.t); if (now && !aims) dodge = rand2(seed, luck, 905) < 0.5 ? (rand2(seed, luck, 906) < 0.5 ? -2 : 2) : 0; aims = now; dodge = Math.abs(dodge) > DT ? dodge - Math.sign(dodge) * DT : 0;
    if (far > 900 && !f.onSand) { autopilot(f, r.world, c, nearestStone, to); if (resting) c.beat = 0; if (dodge) { c.x = Math.sign(dodge); c.y = 0.35; c.beat = 1; } return c; }
    // Down to the table on a slope, as in journeys.test.ts; round a rock that stands before the haven as everywhere else.
    const ahead = nearestStone(f.x + Math.sin(f.heading) * 60, f.y, f.z - Math.cos(f.heading) * 60, at).d < 14 && far > 60, over = f.y - r.goal.top, want = far > 700 ? 45 : Math.max(0, far - 45) * 0.1 + (ahead ? 22 : 0), low = over < want;
    c.x = Math.max(-1, Math.min(1, 1.5 * Math.atan2(Math.sin(off), Math.cos(off)))); c.y = low ? 0.28 : f.onSand ? 0 : -0.12 - 0.4 * Math.min(1, Math.max(0, (over - want - 12) / 90)); c.beat = !resting && low ? 1 : 0; c.fold = 0;
    if (far > 240 && !f.onSand && [1.2, 2.4, 4].some((q) => nearestStone(f.x + f.vx * q, f.y + Math.min(0, f.vy * q), f.z + f.vz * q, at).d < 34)) { const { y, beat } = c; autopilot(f, r.world, c, nearestStone, to0); c.y = Math.max(y, 0.12); c.beat = resting ? 0 : Math.max(beat, f.speed < 36 ? 1 : 0); }
    return c;
  };
}
export interface Leg { way: Way; leg: number; end: Run["end"]; time: number; lead: number; caught: number; hits: number; hull: number; points: number }
/** The `k`-th of any number of legs, the second to the seventh of a journey, with the storm and the raiders of its danger, from the table of one haven down to that of the next. */
export function flyLeg(k: number, danger: Danger, kind: Craft = "heron"): Leg {
  const all = havensNear(0, 0, 42000), leg = 2 + k % 6, seed = 1000 + k * 37, from = all[k * 7 % all.length], j = newJourney(seed, from); j.legs = leg - 1; const way = ways(j, from.x, from.z, k * 1.7)[danger];
  const want = Math.atan2(way.to.x - from.x, -(way.to.z - from.z)), a = launch(from.x, from.table.top + 3, from.z, want), f = createFlight(SPECS[kind], { x: from.x + Math.sin(a) * 50, z: from.z - Math.cos(a) * 50, y: from.table.top + 14, heading: a, speed: 34 });
  const run = newRun(f, want, leg, gap(leg - 1, 900) * DARES[danger].lead, from.table, 1, way.to.table, { tough: 1.15, dare: 1, surf: 1, rough: rough(leg - 1), haste: haste(leg - 1) * hasten(danger, kind, way.task.type) }), raid = newRaid(run, f, seed, dared(raidersOn(seed, leg), danger, seed, leg), 0), fly = middling(seed); let hits = 0;
  for (let i = 0; i < 700 / DT && !run.end; i++) { runStep(run, f, fly(f, run, raid), DT); if (!run.end) raidStep(raid, run, f, run.world, DT); for (const e of raid.events) if (e.type === "hits") hits++; raid.events.length = 0; f.events.length = 0; }
  return { way, leg, end: run.end, time: run.time, lead: lead(run.storm, f.x, f.z), caught: run.caught, hits, hull: run.hull, points: run.score.points };
}

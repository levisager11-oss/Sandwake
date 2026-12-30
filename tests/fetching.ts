// A pilot of middling skill who sets down where somebody waits, and gets away again: with the game's own rules, step by step.
import type { Controls } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { autopilot } from "../src/flight/autopilot";
import { guide, turnTo } from "../src/flight/guide";
import { SPECS, type Craft } from "../src/flight/spec";
import { launch } from "../src/run/journey";
import { freeRun, runStep, type Run } from "../src/run/run";
import type { Ground } from "../src/run/rescue";
import { height } from "../src/world/dunes";
import { nearestStone } from "../src/world/places";
import { table, type Near } from "../src/world/rocks";

const STEP = 1 / 120;
export interface Fetched { stands: boolean; off: number; took: number; hull: number; away: boolean; f: Flight; run: Run }
/** From the haven it comes from towards the ground, on the side where the air is free there; a rest, and up again. */
export function fetches(kind: Craft, ground: Ground, left: { x: number; z: number }, haven: { x: number; z: number }): Fetched {
  // (Every pilot looks where the ground is low and no rock stands before they come down.)
  const back = Math.atan2(left.x - ground.x, -(left.z - ground.z)), spot: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }; let comes = back, least = Infinity;
  for (let k = 0; k < 16; k++) { const a = back + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * Math.PI / 8; let bad = Math.ceil(k / 2) * 1.5; for (let d = 30; d <= 620; d += d < 200 ? 20 : 40) { const x = ground.x + Math.sin(a) * d, z = ground.z - Math.cos(a) * d, y = ground.top + 4 + Math.min(60, 0.12 * d); bad += Math.max(0, height(x, z) + 2 - ground.top - 0.07 * d) + Math.max(0, 40 - nearestStone(x, Math.max(y, height(x, z) + 8), z, spot).d) * 2; } if (bad < least) { least = bad; comes = a; } }
  const from = { x: ground.x + Math.sin(comes) * 620, z: ground.z - Math.cos(comes) * 620 };
  const spec = SPECS[kind], heading = Math.atan2(ground.x - from.x, -(ground.z - from.z)); let low = -Infinity; for (let d = 0; d <= 300; d += 30) low = Math.max(low, height(from.x + Math.sin(heading) * d, from.z - Math.cos(heading) * d));
  const f = createFlight(spec, { x: from.x, z: from.z, y: Math.max(low + 60, ground.top + 60) + spec.stand, heading, speed: 44 }), run = freeRun(f, false, table(haven.x, haven.z)), c: Controls = { x: 0, y: 0, beat: 0, fold: 0 }, out: Fetched = { stands: false, off: 999, took: 0, hull: 1, away: false, f, run };
  run.waits = ground; let t = 0;
  for (; t < 90 && !f.crashed && !(f.onSand && f.rest > 0.9); t += STEP) {
    const dx = ground.x - f.x, dz = ground.z - f.z, far = Math.hypot(dx, dz), up = f.y - spec.stand - ground.top; c.x = c.y = c.beat = c.fold = 0; c.pulls = undefined;
    // (Far off a hand that knows the way; near by a quiet one, as somebody has who lets themselves be helped.)
    if (far > 190 * spec.approach) guide(f, c, f.above - 22, Math.atan2(dx, -dz), Math.atan2(24 + 0.10 * Math.max(0, far - 250) - up, far), 40); else if (!f.onSand && far > 60 && f.above < 12 && up < 14) { c.beat = f.seized ? 0 : 1; c.y = 0.3; }
    runStep(run, f, c, STEP); f.events.length = 0;
  }
  out.took = t; out.stands = f.onSand && f.rest > 0.9 && !f.crashed; out.off = Math.hypot(f.x - ground.x, f.z - ground.z); out.hull = run.hull; if (!out.stands) return out;
  // Whoever has been fetched has climbed in meanwhile, and nobody waits there any more; its wings have rested.
  run.waits = null; for (t = 0; t < 8; t += STEP) { c.x = c.y = c.beat = c.fold = 0; runStep(run, f, c, STEP); f.events.length = 0; }
  // Round on its feet to where the air is free, and up by beating alone; the wings rest when they have to.
  const x0 = f.x, z0 = f.z, to = Math.atan2(haven.x - x0, -(haven.z - z0)), out0 = launch(x0, f.y, z0, to); let rests = false, up = false;
  for (t = 0; t < 60 && !f.crashed; t += STEP) {
    const off = turnTo(f.heading, out0); up ||= Math.abs(off) < 0.06; c.x = 0; if (!up) f.heading += Math.sign(off) * Math.min(Math.abs(off), 1.6 * STEP); c.y = c.fold = 0; c.beat = up ? 1 : 0;
    if (f.strain > 0.86) rests = true; else if (f.strain < 0.3) rests = false;
    if (up && f.above > 22) { autopilot(f, run.world, c, nearestStone, to); if (rests && f.speed > 27) c.beat = 0; } else if (rests && f.above > 8) c.beat = 0;
    runStep(run, f, c, STEP); f.events.length = 0;
    if (Math.hypot(f.x - x0, f.z - z0) > 450 && f.above > 15) { out.away = true; break; }
  }
  out.hull = run.hull; return out;
}

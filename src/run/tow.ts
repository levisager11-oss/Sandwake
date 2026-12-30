// A long load on a rope, carried by one alone: a mast or a bell stands beside one's aircraft on the table, comes along once one is up, swings below, and wants to be
// set down on the next table before one lands there oneself. How it moves is run/load.ts; here is what one's own aircraft feels of it, and what it costs to strike something with it.
import type { Flight } from "../flight/flight";
import type { Place } from "../flight/landing";
import type { Craft } from "../flight/spec";
import type { Heard } from "../hauling";
import { nearestStone } from "../world/places";
import { CAUGHT, hangs, keepOff, loadStep, newLoad, type Around, type Carrier, type Load } from "./load";
import type { Run } from "./run";

const ME = "me";
/** So far from the aircraft it stands at first (m): beside its nose, where one sees it. */
const BESIDE = 13;
/** What it stands without harm (m/s), more where it is set down; what every m/s over that costs, and at most; for how long the same blow counts once (s); and what it costs to haul it over a rock. */
const STANDS = 2.6, SETS = 5.5, COSTS = 0.03, MOST = 0.3, ONCE = 0.5, SCRAPES = 0.12;
const quiet = (): Heard => ({ rings: 0, groans: 0, strained: 0, tore: false, others: 0, knocks: 0 });

export interface Tow {
  readonly load: Load; readonly to: Place;
  /** What there was to feel and to hear since it was last taken out: the strongest of each. */
  heard: Heard;
  /** Seconds until another blow counts; and it hangs freely below: until then nobody can help it if it strikes something. */
  sore: number; hung: boolean;
}
/** It stands on the table `from`, beside whoever stands there and means to fly towards `way` (radians). */
export function newTow(what: "bell" | "mast", f: Flight, from: Place, to: Place, way: number): Tow {
  const far = (a: number): number => Math.hypot(f.x + Math.sin(a) * BESIDE - from.x, f.z - Math.cos(a) * BESIDE - from.z), a = far(way + 1.15) < far(way - 1.15) ? way + 1.15 : way - 1.15;
  return { load: newLoad(what, { x: f.x + Math.sin(a) * BESIDE, y: from.top, z: f.z - Math.cos(a) * BESIDE, turn: way }, [ME], f.spec.name.toLowerCase() as Craft), to, heard: quiet(), sore: 0, hung: false };
}
const world = {} as Around, own = { id: ME } as { -readonly [K in keyof Carrier]: Carrier[K] }, list: Carrier[] = [own];
/** Before every step of the flight. Gives back the share of it that has just been broken. */
export function towStep(q: Tow, run: Run, f: Flight, dt: number): number {
  const { load, heard } = q;
  own.kind = f.spec.name.toLowerCase() as Craft; own.x = f.x; own.y = f.y; own.z = f.z; own.vx = f.vx; own.vy = f.vy; own.vz = f.vz; own.holds = !f.crashed;
  Object.assign(world, { ground: run.world.ground, wind: run.world.wind, table: run.goal, from: run.from, nearest: (x: number, y: number, z: number, out: Parameters<typeof nearestStone>[3]) => nearestStone(x, y, z, out, run.tables) });
  const was = load.caught, g = loadStep(load, list, ME, world, f.t, dt);
  heard.rings = Math.max(heard.rings, g.rings); heard.groans = Math.max(heard.groans, g.groans); heard.strained = Math.max(heard.strained, g.strained); heard.knocks = Math.max(heard.knocks, g.knocks);
  f.vx += g.ax * dt; f.vy += g.ay * dt; f.vz += g.az * dt;
  keepOff(f, load, dt); run.hangs = hangs(load, ME, f, run.goal);
  q.sore = Math.max(0, q.sore - dt); { const [rope] = load.ropes; if (!q.hung && rope.grip >= 1 && rope.out < 1 && load.rests === 0) { q.hung = true; q.sore = ONCE; } }
  if (was <= CAUGHT && load.caught > CAUGHT && q.hung) { heard.knocks = Math.max(heard.knocks, 6); return SCRAPES; }
  const over = g.knocks - (overTable(q) ? SETS : STANDS); if (over <= 0 || q.sore > 0 || !q.hung) return 0;
  q.sore = ONCE; return Math.min(MOST, over * COSTS);
}
const overTable = ({ load, to }: Tow): boolean => Math.hypot(load.x - to.x, load.z - to.z) < to.r + 1;
/** It stands where it belongs. */
export const stands = (q: Tow): boolean => q.load.fate === "there" || overTable(q) && q.load.y > q.to.top - 0.5 && q.load.rests > 0;
/** What was to be felt and heard of it in this picture. */
export function taken(q: Tow): Heard { const was = q.heard; q.heard = quiet(); return was; }

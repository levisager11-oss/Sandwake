// One's own part in carrying the great load: which way has one, the ropes of all as one's own game sees them, and what the keeper says of it.
import type { Flight } from "./flight/flight";
import type { Craft } from "./flight/spec";
import type { Crew } from "./net/crew";
import { hangs, hear, keepOff, LOADS, loadStep, newLoad, ropeOf, say, type Around, type Carrier, type Felt, type Load, type Told } from "./run/load";
import type { Run } from "./run/run";
import type { Offer } from "./run/journey";
import { ASKS } from "./run/tasks";
import type { Great, Shared, Spot } from "./run/together";
import { landAt } from "./world/lands";
import { rand2 } from "./world/noise";
import { nearestStone } from "./world/places";
import type { Haven } from "./world/havens";

/** At the first haven one of the ways has one for certain, later as often as this. */
const OFTEN = 0.4;
/** A friend who has not been heard for so long holds nothing any more (s). */
const QUIET = 4;
/** What this way brings as an ordinary one, and that so many times. */
const TIMES = 3;

/** The number of an offer that is the great load, a way of its own beside the three. */
export const GREAT = ASKS.indexOf("great");
/** To which of the havens friends could carry a great load on their `n`th leg, or null: `spots` are those one could always fly on to. The same in every game. (Not into the canyon and not to the coast: havens hang on walls there, and stand in the sea.) */
export function greatAt(seed: number, n: number, spots: readonly Spot[]): Spot | null {
  const fits = spots.filter(([x, z]) => !["canyon", "coast"].includes(landAt(x, z).land ?? ""));
  if (n < 2 || !fits.length || n > 2 && rand2(n, 11, seed) > OFTEN) return null;
  return fits[Math.min(fits.length - 1, Math.floor(rand2(n, 12, seed) * fits.length))];
}
/** What an offer has of it, if it is that one. `worth`: what ordinary cargo brings there. */
export function greatOn(s: Pick<Shared, "seed" | "leg">, to: Offer, worth: (to: Spot) => number): Great | null {
  if (to[3] !== GREAT) return null; const n = (s.leg?.n ?? 0) + 1;
  return { kind: LOADS[Math.min(LOADS.length - 1, Math.floor(rand2(n, 13, s.seed) * LOADS.length))], worth: Math.round(TIMES * worth([to[0], to[1]]) / 10) * 10, who: [] };
}

/** What was felt and heard since the last picture: the strongest of each. */
export interface Heard { rings: number; groans: number; strained: number; tore: boolean; others: number; knocks: number }
export interface Hauling {
  readonly load: Load | null;
  /** It stands in the haven, by these ropes. */
  begin(great: Great, from: Haven, to: Haven, heading: number): void;
  end(): void;
  told(): Told | null; hear(told: Told, ago: number): void;
  /** One's own rope holds. */
  readonly holds: boolean; drop(): void;
  /** Before every step of one's own flight; `flies`: one sits at one's own stick. */
  step(run: Run, flies: boolean, clock: number, dt: number): void;
  /** What there was to feel and to hear since one asked last. */
  heard(): Heard;
}

/** `mine`: whose rope one holds (one's own, or that of a friend whose aircraft one has taken over). */
export function createHauling(o: { crew: Crew; flight(): Flight; mine(): string }): Hauling {
  let load: Load | null = null, tables: Pick<Around, "table" | "from"> = { table: null, from: null };
  const none = (): Heard => ({ rings: 0, groans: 0, strained: 0, tore: false, others: 0, knocks: 0 }); let felt = none(), torn = 0;
  function carriers(flies: boolean): Carrier[] {
    const f = o.flight(), me = o.mine(), n = o.crew.shared.leg?.n, list: Carrier[] = [];
    if (flies) list.push({ id: me, kind: f.spec.name.toLowerCase() as Craft, x: f.x, y: f.y, z: f.z, vx: f.vx, vy: f.vy, vz: f.vz, holds: !f.crashed && (ropeOf(load!, me)?.holds ?? false) });
    for (const p of o.crew.people.values()) {
      const g = p.friend; if (p.me || !g?.there || g.silent > QUIET || p.facts.leg !== n || p.id === me) continue;
      const flying = p.facts.doing === "flies" || p.facts.doing === "lands" || p.facts.doing === "arrived";
      list.push({ id: p.facts.doing === "flies" && p.facts.of || p.id, kind: g.kind, x: g.f.x, y: g.f.y, z: g.f.z, vx: g.f.vx, vy: g.f.vy, vz: g.f.vz, holds: flying && !p.facts.eaten && p.facts.holds && !g.f.crashed });
    }
    return list;
  }
  return {
    get load() { return load; },
    begin(great, from, to, heading) { load = newLoad(great.kind, { x: from.table.x, y: from.table.top, z: from.table.z, turn: heading }, great.who); tables = { table: to.table, from: from.table }; felt = none(); torn = 0; },
    end() { load = null; },
    told: () => load && say(load), hear(told, ago) { if (load && told.length === 11 + load.ropes.length) hear(load, told, ago); },
    get holds() { return !load || (ropeOf(load, o.mine())?.holds ?? false); }, drop() { const r = load && ropeOf(load, o.mine()); if (r) r.holds = false; },
    step(run, flies, clock, dt) {
      if (!load) { run.hangs = null; return; }
      const f = o.flight(), me = flies ? o.mine() : "", around: Around = Object.assign(world, { ground: run.world.ground, wind: run.world.wind, ...tables, nearest: (x: number, y: number, z: number, out: Parameters<typeof nearestStone>[3]) => nearestStone(x, y, z, out, run.tables) });
      const g = loadStep(load, carriers(flies), me, around, clock, dt);
      felt.rings = Math.max(felt.rings, g.rings); felt.groans = Math.max(felt.groans, g.groans); felt.strained = Math.max(felt.strained, g.strained); felt.knocks = Math.max(felt.knocks, g.knocks); felt.tore ||= g.tore;
      const gone = load.ropes.filter((r) => !r.holds && r.id !== me).length; if (gone > torn) felt.others += gone - torn; torn = gone;
      if (!flies) { run.hangs = null; return; }
      f.vx += g.ax * dt; f.vy += g.ay * dt; f.vz += g.az * dt;
      keepOff(f, load, dt); run.hangs = hangs(load, me, f, run.goal);
    },
    heard() { const was = felt; felt = none(); return was; },
  };
}
const world = {} as Around;

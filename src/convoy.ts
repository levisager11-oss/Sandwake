// One's own part in a journey together: sets out on the leg that is flown, keeps the storm and the clock where all have them, and says what is so with oneself.
// No picture and no net in here: the crew tells what holds, the course flies it.
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Crew } from "./net/crew";
import { keepApart } from "./run/apart";
import { firstWay, newJourney, ways, type Choice } from "./run/journey";
import { fresh, setOff, stormOf, type Doing, type Spot } from "./run/together";
import { havensNear, type Haven } from "./world/havens";

export const havenAt = (at: Spot): Haven | null => havensNear(at[0], at[1], 60)[0] ?? null;
/** The ways on from a haven, the same for everybody, whatever they fly. */
export function waysFrom(at: Spot, heading: number, legs: number, seed: number): Spot[] {
  const here = havenAt(at); if (!here) return [];
  return ways({ ...newJourney(seed, here), legs }, at[0], at[1], heading).map(({ to }) => [to.x, to.z]);
}

/** Beside each other: how far apart in the air, and how far from the middle of a table (m). */
const APART = 34, BERTH = 17;

export interface Place { x: number; z: number; /** Over the sand in the air; on the table: 0. */ up: number; heading: number; stands: Haven | null }
export interface Convoy {
  /** One is on a leg together with others. */
  readonly on: boolean;
  readonly doing: Doing;
  /** The keeper sets out: from here, towards the haven that lies ahead. False if one is not the keeper or there is none. */
  begin(at: { x: number; z: number; heading: number }): boolean;
  /** Once a picture. */
  frame(now: number): void;
  /** Before every step of the flight, `dt` long (s). */
  step(now: number, dt: number): void;
  /** In the haven: three things to improve, the one chosen; and the way one is for. */
  readonly offers: Choice[]; improve(c: Choice): void; vote(way: number): void;
  readonly fixed: boolean; readonly voted: number;
  /** One's aircraft is lost and nobody comes. */
  giveIn(): void;
  /** One has come too late for this leg, looks on, and wants to be on the next. */
  joins: boolean;
}

/** Seconds from the word to set out until the storm does. */
export const WAITS = 6;

/** `put`: brings one's aircraft to a place and calls `there` when it stands or flies there (that can take a while). */
export function createConvoy(o: { crew: Crew; course: Course; flight(): Flight; put(at: Place, there: () => void): void; onLeg?(n: number): void }): Convoy {
  const { crew, course } = o;
  let key = "", on = false, lost = false, fixed = false, voted = -1, doing: Doing = "meets", offers: Choice[] = [], whole = true;

  /** On the way to where the leg begins. */
  let going = "";
  function join(): void {
    const s = crew.shared, leg = s.leg!, to = havenAt(leg.to), from = leg.from && havenAt(leg.from), seat = Math.max(0, crew.people.get(crew.me)?.seat ?? 0), row = s.crew.indexOf(crew.me), f = o.flight();
    if (!to) return;
    const mine = going = s.seed + "/" + leg.n, there = (): void => {
      if (going !== mine) return;
      if (!whole) course.improve({ type: "repair" });
      key = mine; going = ""; on = true; lost = fixed = false; voted = -1; whole = true; offers = []; it.joins = false;
      course.join({ n: leg.n, seed: s.seed, to, from, gap: leg.gap, haste: leg.haste }, leg.n === 1 || !from);
      o.onLeg?.(leg.n);
    };
    const { heading } = leg, side = row - (s.many - 1) / 2;
    // The first time side by side in the air. Later whoever stands there already stays; the others find their aircraft at a berth of their own.
    if (!from) o.put({ x: leg.x + Math.cos(heading) * side * APART, z: leg.z + Math.sin(heading) * side * APART, up: 60, heading, stands: null }, there);
    else if (!whole || !f.onSand || f.crashed || Math.hypot(f.x - from.table.x, f.z - from.table.z) > from.table.r) { const a = heading + Math.PI * (0.25 + 0.5 * seat); o.put({ x: from.table.x + Math.sin(a) * BERTH, z: from.table.z - Math.cos(a) * BERTH, up: 0, heading, stands: from }, there); }
    else there();
  }
  function* others(): Generator<Flight> { for (const p of crew.people.values()) if (p.friend?.there && !p.friend.f.crashed && p.facts.doing !== "rides" && p.facts.doing !== "lost" && p.facts.doing !== "down") yield p.friend.f; }
  const it: Convoy = {
    joins: false,
    get on() { return on; }, get doing() { return doing; }, get offers() { return offers; }, get fixed() { return fixed; }, get voted() { return voted; },
    begin(at) { const way = firstWay(at.x, at.z, at.heading); return !!way && crew.change((s, t, who) => setOff(s, who, at, [way.to.x, way.to.z], t, WAITS)); },
    frame(now) {
      const s = crew.shared, t = crew.time(now), f = o.flight(), { leg } = s;
      if (leg && s.stage === "flies" && s.crew.includes(crew.me) && key !== s.seed + "/" + leg.n && going !== s.seed + "/" + leg.n) join();
      on = !!leg && (s.stage === "flies" || s.stage === "haven") && key === s.seed + "/" + leg.n;
      // (Gusts, vents and the bulging front of the storm go by the clock of the flight: it is the same for all.)
      if (s.stage !== "meets") { const off = t - f.t; f.t += Math.abs(off) > 0.5 ? off : off * 0.05; }
      if (!on) { doing = "meets"; crew.set({ ...fresh(), fixed: it.joins }); return; }
      const { run } = course;
      if (run.end && run.end !== "landed") lost = true;
      // (Whom the storm has caught at the end of a leg, as the keeper has it, is lost, whatever they think themselves.)
      if (s.stage === "haven" && s.lost.includes(crew.me)) lost = true;
      doing = lost ? "lost" : run.end === "landed" ? "arrived" : f.onSand && f.rest > 0.9 ? "lands" : "flies";
      if (lost) whole = false;
      if (doing === "arrived" || s.stage === "haven") { if (!offers.length) offers = course.offers(); } else if (offers.length && !fixed) offers = [];
      crew.set({ leg: leg!.n, doing, of: "", points: Math.max(0, course.earned), flare: 0, fixed, vote: voted });
    },
    step(now, dt) {
      const s = crew.shared; if (!on || !s.leg) return;
      course.blow(stormOf(s, crew.time(now)));
      const f = o.flight(), { goal, from } = course.run, near = from && Math.hypot(from.x - f.x, from.z - f.z) < from.r ? from : goal;
      keepApart(f, others(), dt, near);
    },
    improve(c) { if (fixed) return; fixed = true; course.improve(c); }, vote(way) { voted = way; }, giveIn() { lost = true; },
  };
  return it;
}

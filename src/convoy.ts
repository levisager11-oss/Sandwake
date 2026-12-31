// One's own part in a journey together: sets out on the leg that is flown, keeps the storm and the clock where all have them, and says what is so with oneself.
// No picture and no net in here: the crew tells what holds, the course flies it.
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import type { Crew } from "./net/crew";
import { createHunts } from "./pack";
import { keepApart } from "./run/apart";
import { comesTo } from "./run/comes";
import { firstWay, newJourney, offered, plainWays, type Choice, type Offer, wayOf, wayTo } from "./run/journey";
import { freeRun } from "./run/run";
import { BURNS, fresh, rove, setOff, stormOf, type Doing, type Great, type Shared, type Spot } from "./run/together";
import { createHauling, GREAT, greatAt, greatOn as greatOf, type Hauling } from "./hauling";
import { havensNear, type Haven } from "./world/havens";
import { ladderOf } from "./world/ladders";
import { wingStep } from "./run/wing";
import type { Place as Ground } from "./flight/landing";
import { before } from "./world/storm";
import { RAGES, SHELTER, THINS } from "./run/moor";

export const havenAt = (at: Spot): Haven | null => havensNear(at[0], at[1], 60)[0] ?? null;
/** The ways on from a haven, the same for everybody, whatever they fly: the three, and the great load as a way of its own where there is one. `last`: what the leg before asked for. */
export function waysFrom(at: Spot, heading: number, legs: number, seed: number, last = 0): Offer[] {
  const here = havenAt(at); if (!here) return [];
  const j = { ...newJourney(seed, here), legs, last }, three = offered(j, at[0], at[1], heading, "all", false), great = greatAt(seed, legs + 1, plainWays(j, at[0], at[1], heading).map(({ to }) => [to.x, to.z]));
  return great ? [...three, [great[0], great[1], 0, GREAT]] : three;
}

/** Whether an offer is the great load, and which, for the rules and for the cards. */
export function greatOn(s: Shared, to: Offer): Great | null {
  const from = s.leg && havenAt(s.leg.to); if (!from) return null;
  return greatOf(s, to, (at) => { const h = havenAt(at); return h ? wayTo(h, from.x, from.z).cargo.worth : 0; });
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
  /** Roaming, and in the air again after a crash or somewhere else: from here on. */
  anew(): void;
  /** The same for a free flight; with or without a storm, from this hour on. */
  rove(at: { x: number; z: number; heading: number }, storms: boolean, hour: number): boolean;
  /** Once a picture. */
  frame(now: number): void;
  /** Before every step of the flight, `dt` long (s). */
  step(now: number, dt: number): void;
  /** In the haven: three things to improve, the one chosen; and the way one is for. */
  readonly offers: Choice[]; improve(c: Choice): void; vote(way: number): void;
  readonly fixed: boolean; readonly voted: number;
  /** One's aircraft is lost. Gives back where one comes to, on foot; null if that is nowhere (far out at sea), or if one is in the haven after all. */
  fall(): { x: number; z: number } | null;
  /** Lights the flare: once on every leg. How much of it is left (s), `BURNS` before it is lit. */
  light(): void; readonly flare: number;
  /** On whose second seat one could climb from where one stands: whoever has come down beside one and has nobody there yet. */
  seat(at: { x: number; z: number }): string | null;
  ride(who: string): void; readonly carrier: string;
  /** The game of whoever carries one has fallen silent: one has the stick now. Whose aircraft one flies, or "". */
  grasp(): void; readonly steers: string;
  /** Off the seat again, on the ground. */
  alight(): void;
  /** Whether one stands at the foot of the haven, and up its ladder. */
  below(at: { x: number; z: number }): boolean; climb(): void;
  /** Beside a friend's aircraft that is tied down one is as safe as beside one's own. */
  sheltered(at: { x: number; z: number }): boolean;
  /** Who sits behind oneself. */
  readonly passenger: string;
  /** Nobody comes, or one does not want to wait. */
  giveIn(): void;
  /** The great load, if this leg has one. */
  readonly haul: Hauling;
  /** One has come too late for this leg, looks on, and wants to be on the next. */
  joins: boolean;
  /** One was away while the others flew on: one looks on until the next haven. */
  strays: boolean;
}

/** From how near one can climb onto a second seat, and up to a haven from beside its rock (m). */
/** After standing still for so long somebody else may have taken one's stick (s), and so long afterwards one may still find that out (ms). Whoever is heard flying for so long has it (s). */
const AWAY = 1.8, FINDS = 8000, FLIES = 1.5;
const REACH = 9, FOOT = 5, NEAR = 260;
/** So much level ground there is for certain round whoever has come down (m), see `comesTo`. */
const ROOM = 16;
/** Seconds from the word to set out until the storm does. */
export const WAITS = 6;

/** `put`: brings one's aircraft to a place and calls `there` when it stands or flies there (that can take a while). */
/** `fell`: one is on foot all of a sudden, though one has not crashed: whoever carried one has, or has left. */
export function createConvoy(o: { crew: Crew; course: Course; flight(): Flight; fell?(at: { x: number; z: number } | null): void; /** One fetches somebody who is stranded, and the storm waits; and they sit behind one. */ fetches?(): boolean; guest?(): boolean; /** One was away, and whoever sat behind one flies one's aircraft: one sits there oneself now. */ sits?(): void; /** One's pictures stood still for so long (s), while one was in the air: fly on by so much. */ missed?(seconds: number): void; /** Where one stands on foot. */ stands?(): { x: number; z: number } | null; put(at: Place, there: () => void): void; onLeg?(n: number): void }): Convoy {
  const { crew, course } = o, hunts = createHunts(o);
  let at0 = 0; // one's own time in the last picture (ms)
  let boarded = 0; // when one first climbed onto somebody's seat on this leg
  let steers = "", swapped = false; // whose aircraft one flies because they had fallen silent; and the other way round: one sits behind somebody who has taken one's own
  let wrecked = false, carrier = "", brought = "", lit = 0; // one's aircraft is lost; on whose seat one is; who has brought one here; when the flare was lit
  let key = "", on = false, lost = false, fixed = false, voted = -1, doing: Doing = "meets", offers: Choice[] = [], whole = true;

  /** Where somebody stood who had just come down: the ground there is good to land on. */
  const spots = new Map<string, Ground>();
  function waiting(f: Flight): Ground | null {
    let best: Ground | null = null, least = 400; const n = crew.shared.leg?.n;
    for (const p of crew.people.values()) {
      const key = p.id + "/" + crew.shared.seed + "/" + n;
      if (p.me || p.facts.doing !== "down" || p.facts.leg !== n) { spots.delete(key); continue; }
      if (!spots.has(key) && p.walks?.there) spots.set(key, { x: p.walks.x, z: p.walks.z, top: course.world.ground(p.walks.x, p.walks.z), r: ROOM });
      const at = spots.get(key), d = at ? Math.hypot(at.x - f.x, at.z - f.z) : least; if (at && d < least) { least = d; best = at; }
    }
    return best;
  }

  /** When one's own pictures went on after having stood still (ms); and for how long the one whose aircraft one flies has been heard flying it (s). */
  let woke = -Infinity, heard = 0;
  /** On the way to where the leg begins. */
  let going = "";
  function join(): void {
    const s = crew.shared, leg = s.leg!, to = havenAt(leg.to), from = leg.from && havenAt(leg.from), seat = Math.max(0, crew.people.get(crew.me)?.seat ?? 0), row = s.crew.indexOf(crew.me), f = o.flight(), flew = key === s.seed + "/" + (leg.n - 1);
    if (!to && s.stage !== "roams") return;
    const mine = going = s.seed + "/" + leg.n, there = (): void => {
      if (going !== mine) return;
      if (s.stage === "roams") {
        if (!whole) course.improve({ type: "repair" });
        key = mine; going = ""; on = true; lost = wrecked = swapped = false; carrier = brought = steers = ""; lit = boarded = 0; voted = -1; whole = true; it.joins = false;
        haul.end(); course.outing(freeRun(o.flight(), s.storms), null, true); o.onLeg?.(0); return;
      }
      if (!whole) course.improve({ type: "repair" });
      key = mine; going = ""; on = true; lost = fixed = wrecked = false; carrier = brought = steers = ""; swapped = false; lit = boarded = 0; voted = -1; whole = true; offers = []; it.joins = false;
      flown(leg.n === 1 || !from);
      if (leg.great && from) haul.begin(leg.great, from, to!, leg.heading); else haul.end();
      o.onLeg?.(leg.n);
    };
    const { heading } = leg, side = row - (s.many - 1) / 2;
    // The first time side by side in the air. Later whoever stands there already stays; the others find their aircraft at a berth of their own. (Whoever has only looked on stands where the friend does whose eyes they had.)
    if (!from) o.put({ x: leg.x + Math.cos(heading) * side * APART, z: leg.z + Math.sin(heading) * side * APART, up: 60, heading, stands: null }, there);
    else if (!whole || !flew || !f.onSand || f.crashed || Math.hypot(f.x - from.table.x, f.z - from.table.z) > from.table.r) { const a = heading + Math.PI * (0.25 + 0.5 * seat); o.put({ x: from.table.x + Math.sin(a) * BERTH, z: from.table.z - Math.cos(a) * BERTH, up: 0, heading, stands: from }, there); }
    else there();
  }
  /** The leg as the group flies it, for one's own course. */
  function flown(anew: boolean): void {
    const s = crew.shared, leg = s.leg!, to = havenAt(leg.to)!, from = leg.from && havenAt(leg.from);
    course.join({ n: leg.n, seed: s.seed, to, from, gap: leg.gap, haste: leg.haste, great: !!leg.great, x: leg.x, z: leg.z, many: s.many, ...(from && leg.danger ? { way: wayOf(to, leg.pick, [leg.to[0], leg.to[1], leg.danger, leg.ask], s.seed, leg.n, from, o.flight().spec.takes) } : {}) }, anew);
  }
  /** Come too late for this leg, or away for too long: one looks on. Its haven, its storm and its raiders are before one all the same, though nothing of it is one's own. */
  const looksOn = (): boolean => { const { leg, stage } = crew.shared; return !on && !going && !!leg && (stage === "flies" || stage === "haven") && (it.joins || it.strays); };
  function onlook(): void {
    const { leg, seed } = crew.shared, { run, way } = course, to = havenAt(leg!.to); if (!to || run.end === "left" && run.leg === leg!.n && way?.to.x === to.x && way.to.z === to.z && course.dice === seed) return;
    flown(false); course.giveUp();
  }
  // (Whoever has not set out is nowhere: at the title, or behind the eyes of a friend, where they would press that friend aside.)
  function* others(): Generator<Flight> { for (const p of crew.people.values()) if (p.friend?.there && !p.friend.f.crashed && !p.facts.eaten && p.facts.doing !== "meets" && p.facts.doing !== "rides" && p.facts.doing !== "lost" && p.facts.doing !== "down" && p.id !== steers) yield p.friend.f; }
  /** Somebody flies the aircraft of whoever this is. */
  const held = (id: string): string => { for (const p of crew.people.values()) if (!p.me && p.facts.of === id && (p.facts.doing === "flies" || p.facts.doing === "lands") && p.facts.leg === crew.shared.leg?.n) return p.id; return ""; };
  const others0 = (id: string): boolean => { for (const p of crew.people.values()) if (!p.me && p.facts.doing === "rides" && p.facts.of === id && p.facts.leg === crew.shared.leg?.n) return true; return false; };
  /** There, but not by a landing of one's own: one's aircraft waits on the table. */
  function arrive(by: string): void {
    const to = havenAt(crew.shared.leg!.to); if (!to) return;
    const seat = Math.max(0, crew.people.get(crew.me)?.seat ?? 0), a = crew.shared.leg!.heading + Math.PI * (0.25 + 0.5 * seat);
    wrecked = false; whole = true; carrier = ""; brought = by; course.improve({ type: "repair" });
    o.put({ x: to.table.x + Math.sin(a) * BERTH, z: to.table.z - Math.cos(a) * BERTH, up: 0, heading: to.wall, stands: to }, () => { course.arrive(); });
  }
  /** On foot, where one's aircraft or that of the pilot has come down. */
  function down(): { x: number; z: number } | null {
    const { x, z } = o.flight(), { goal } = course.run;
    if (Math.hypot(x - goal.x, z - goal.z) < goal.r * 0.95 && o.flight().y > goal.top - 3) { carrier = ""; arrive(""); return null; }
    const { heading } = crew.shared.leg!, at = comesTo(x, z, heading), by = 1.9 * ((crew.people.get(crew.me)?.seat ?? 0) - 1.5);
    if (at) { at.x += Math.cos(heading) * by; at.z += Math.sin(heading) * by; } // (pilot and passenger come to beside each other, not in the same place)
    carrier = steers = ""; course.stay();
    haul.drop(); if (at) wrecked = true; else lost = true;
    whole = false; return at;
  }
  /** Roaming: one flies, stands somewhere, or sits behind a friend. Whatever happens, nobody is lost. */
  function wander(f: Flight, n: number, t: number): void {
    const s = crew.shared, back = steers ? crew.people.get(steers) : undefined; if (steers && (!back?.friend || back.friend.silent < 0.5)) steers = "";
    if (carrier) {
      const p = crew.people.get(carrier), d = p?.facts.doing; let taken = false;
      for (const q of crew.people.values()) if (!q.me && q.facts.doing === "rides" && q.facts.of === carrier && q.seat < (crew.people.get(crew.me)?.seat ?? 9)) taken = true;
      if (!p || taken || p.friend?.f.crashed || d !== "flies" && d !== "lands") { carrier = ""; o.fell?.(null); }
    }
    doing = carrier ? "rides" : f.onSand && f.rest > 0.9 ? "lands" : "flies";
    crew.set({ ...fresh(), leg: n, doing, of: carrier, tied: course.moored, ahead: Math.round(Math.max(-9999, Math.min(9999, before(stormOf(s, t), f.x, f.y, f.z, f.t)))) });
  }
  const haul = createHauling({ crew, flight: () => o.flight(), mine: () => steers || crew.me });
  const it: Convoy = {
    joins: false, strays: false, get carrier() { return carrier; },
    get flare() { return lit ? Math.max(0, BURNS - (crew.time(at0) - lit)) : BURNS; },
    get passenger() { for (const p of crew.people.values()) if (!p.me && p.facts.doing === "rides" && p.facts.of === crew.me && p.facts.leg === crew.shared.leg?.n) return p.id; return ""; },
    fall: down, light() { if (wrecked && !carrier && !lit) lit = Math.max(0.1, crew.time(at0)); },
    seat({ x, z }) {
      let best: string | null = null, least = REACH;
      if ((wrecked || crew.shared.stage === "roams") && !carrier) for (const p of crew.people.values()) { const f = p.friend?.f; if (!f || p.facts.doing !== "lands" || p.facts.leg !== crew.shared.leg?.n || p.facts.guest || p.facts.eaten || others0(p.id)) continue; const d = Math.hypot(f.x - x, f.z - z); if (d < least) { least = d; best = p.id; } }
      return best;
    },
    ride(who) { if (!wrecked && crew.shared.stage !== "roams") return; carrier = who; boarded ||= crew.time(at0); }, alight() { carrier = ""; swapped = false; },
    grasp() { const p = crew.people.get(carrier); if (!p) return; steers = carrier; carrier = ""; wrecked = whole = false; course.grasp(p.harm); }, get steers() { return steers; },
    below({ x, z }) {
      const { goal, end } = course.run, h = wrecked && !carrier && !end && Math.hypot(goal.x - x, goal.z - z) < NEAR ? havenAt(crew.shared.leg!.to) : null, l = h && ladderOf(h);
      return !!l && Math.hypot(l.x - x, l.z - z) < FOOT;
    },
    climb() { if (wrecked) arrive(""); },
    sheltered({ x, z }) { for (const p of crew.people.values()) if (!p.me && p.facts.tied && p.facts.doing === "lands" && p.friend && Math.hypot(p.friend.f.x - x, p.friend.f.z - z) < SHELTER) return true; return false; },
    get on() { return on; }, get doing() { return doing; }, get offers() { return offers; }, get fixed() { return fixed; }, get voted() { return voted; },
    anew() { if (crew.shared.stage === "roams") course.outing(freeRun(o.flight(), crew.shared.storms), null, true); carrier = ""; },
    rove(at, storms, hour) { return crew.change((s, t, who) => rove(s, who, at, storms, hour, t, WAITS)); },
    begin(at) { const way = firstWay(at.x, at.z, at.heading); return !!way && crew.change((s, t, who) => setOff(s, who, at, [way.to.x, way.to.z], t, WAITS)); },
    frame(now) {
      const past = at0 ? (now - at0) / 1000 : 0; at0 = now;
      if (past > AWAY) woke = now;
      const s = crew.shared, t = crew.time(now), f = o.flight(), { leg } = s;
      if (leg && (s.stage === "flies" || s.stage === "roams") && s.crew.includes(crew.me) && key !== s.seed + "/" + leg.n && going !== s.seed + "/" + leg.n) join();
      on = !!leg && (s.stage === "flies" || s.stage === "haven" || s.stage === "roams") && key === s.seed + "/" + leg.n;
      // (Gusts, vents and the bulging front of the storm go by the clock of the flight: it is the same for all.)
      if (s.stage !== "meets") { const off = t - f.t; f.t += Math.abs(off) > 0.5 ? off : off * 0.05; }
      // (Whoever was away for so long that the others are on another leg is with them again from the next haven on.)
      it.strays = !on && !going && !!leg && s.stage !== "meets" && s.stage !== "over" && key.startsWith(s.seed + "/");
      const looking = looksOn(); if (looking) onlook(); if (!on || s.stage === "roams") hunts.frame(now, looking, "");
      if (!on) { doing = "meets"; crew.set({ ...fresh(), fixed: it.joins || it.strays }); return; }
      if (past > AWAY && !carrier && !wrecked && !lost && !course.run.end && !f.onSand && !crew.people.get(crew.me)?.facts.eaten) o.missed?.(past); // (in the belly of the whale nothing flies on)
      if (s.stage === "roams") { wander(f, leg!.n, t); return; }
      const { run } = course; run.waits = carrier || wrecked || it.passenger ? null : waiting(f);
      // (Down one is only once the game has shown it, see `fall`; the storm, once it has had one for long enough, takes one for good.)
      if (wrecked && run.end && run.end !== "landed") lost = true;
      // One was away for a moment, and whoever sat behind one has the stick now: one has their place.
      if (!wrecked && !lost && !run.end && now - woke < FINDS) { const by = held(crew.me); if (by) { carrier = by; wrecked = swapped = true; steers = ""; whole = false; course.stay(); o.sits?.(); } }
      // And the other way round: it was one's own line that was cut, and they have been flying all the time.
      if (steers) {
        const p = crew.people.get(steers), there = !!p?.friend && p.friend.silent < 0.5 && p.facts.leg === leg!.n && !p.facts.of && (p.facts.doing === "flies" || p.facts.doing === "lands"); heard = there ? heard + Math.min(past, 0.2) : 0;
        if (heard > FLIES && !run.end) { heard = 0; carrier = steers; steers = ""; wrecked = true; course.stay(); o.sits?.(); }
      }
      if (carrier) {
        const p = crew.people.get(carrier), with0 = p?.facts.leg === leg!.n ? p.facts.doing : "flies";
        // Two have climbed onto the same seat: whoever has the lower number stays.
        let taken = false; for (const q of crew.people.values()) if (!q.me && q.facts.doing === "rides" && q.facts.of === carrier && q.seat < (crew.people.get(crew.me)?.seat ?? 9)) taken = true;
        if (with0 === "arrived") arrive(swapped ? "" : carrier);
        else if (!p || taken || with0 === "down" || with0 === "lost" || with0 === "rides") { const at = down(); o.fell?.(at); }
      }
      // (Whom the storm has caught at the end of a leg, as the keeper has it, is lost, whatever they think themselves.)
      if (s.stage === "haven" && s.lost.includes(crew.me)) lost = true;
      doing = lost ? "lost" : run.end === "landed" ? "arrived" : carrier ? "rides" : wrecked ? "down" : run.end ? "flies" : f.onSand && f.rest > 0.9 ? "lands" : "flies";
      // The storm thins out and is gone for all of them at once.
      const over = (s.raged - RAGES) / THINS; run.thin = over <= 0 ? 1 : Math.max(0, 1 - over * over * (3 - 2 * over)); run.calm = s.calm > 0 ? Math.max(0.05, s.calm - t) : 0;
      // (For whom it is over, it is over: nothing on this leg counts for them any more.)
      if (lost) { whole = false; course.giveUp(); }
      if (doing === "arrived" || s.stage === "haven") { if (!offers.length) offers = course.offers(); } else if (offers.length && !fixed) offers = [];
      crew.set({ leg: leg!.n, doing, of: doing === "rides" ? carrier : doing === "arrived" ? brought || steers : steers, points: Math.max(0, course.earned), flare: doing === "down" ? lit : doing === "rides" ? boarded : (doing === "lands" || doing === "flies") && o.fetches?.() ? t : 0, guest: !!o.guest?.(), fixed, vote: voted, holds: haul.holds, tied: course.moored || doing === "rides" && !!crew.people.get(carrier)?.facts.tied || doing === "down" && it.sheltered(o.stands?.() ?? f), ahead: Math.round(Math.max(-9999, Math.min(9999, before(stormOf(s, t), f.x, f.y, f.z, f.t)))) });
      hunts.frame(now, true, carrier);
    },
    step(now, dt) {
      const s = crew.shared; if (!on && s.leg && looksOn()) course.blow(stormOf(s, crew.time(now)), Math.max(0, crew.time(now) - s.leg.began)); if (!on || !s.leg) return; // (whoever looks on or sits behind somebody has the great load going on as well)
      course.blow(stormOf(s, crew.time(now)), Math.max(0, crew.time(now) - s.leg.began));
      const f = o.flight(), { goal, from } = course.run, near = from && Math.hypot(from.x - f.x, from.z - f.z) < from.r ? from : goal;
      const flies = !carrier && !wrecked && !lost;
      if (flies) { keepApart(f, others(), dt, near); wingStep(course.run.wing, f, others(), dt); }
      if (dt > 0) haul.step(course.run, flies, crew.time(now), dt);
    },
    improve(c) { if (fixed) return; fixed = true; course.improve(c); }, vote(way) { voted = way; }, giveIn() { lost = true; haul.drop(); }, haul,
  };
  return it;
}

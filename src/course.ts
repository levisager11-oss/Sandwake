// From leg to leg: which run is flown at the moment, what happens when it ends, and what one can
// choose before the next. The app only flies and draws.
import type { Controls, World } from "./core/types";
import type { Flight } from "./flight/flight";
import type { Craft, Spec } from "./flight/spec";
import { note, noteShaken } from "./run/deeds";
import { choices, daring, firstWay, fitted, gap, haste, launch, newJourney, pays, rough, shake, surfing, take, toughness, suits, ways, wayTo, withLetters, type CargoKind, type Journey, type Way } from "./run/journey";
import { letGo, newRaid, raidersOn, raidStep, release, type Raid } from "./run/raiders";
import { newRun, runStep, type Run } from "./run/run";
import type { HavenUi } from "./ui/haven";
import type { LegUi } from "./ui/leg";
import { save, type Settings } from "./ui/settings";
import { T } from "./ui/texts";
import { windAt } from "./world/air";
import type { Rock } from "./world/rocks";
import { countRock, havensNear, lookAhead, type Haven } from "./world/havens";
import { rand2 } from "./world/noise";
import { before, lead, move } from "./world/storm";

const about = (raid: Raid): boolean => { for (const r of raid.raiders) if (!r.done) return true; return false; };
/** One of a few short lines for each kind of haven; a haven keeps its own. */
const wordsOf = (h: Haven): string => T[`${h.temper}${Math.floor(rand2(h.i, h.j, 106) * 4) as 0 | 1 | 2 | 3}`];
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export interface Course {
  readonly run: Run;
  readonly world: World;
  /** The landing tables of this leg: always the same list until the next one. */
  readonly tables: Rock[];
  /** The storm has had its way: it is gone until the next start. */
  readonly calm: boolean;
  /** The haven this leg leads to, if there are havens. */
  readonly way: Way | null;
  /** What is on board. */
  readonly load: CargoKind | null;
  /** Raiders and darts of this leg. Null where there can be none: on the title and after a crash. */
  readonly raid: Raid | null;
  /** How many raiders will be needed soon: those of this leg while one is still about, in a haven those of the next. */
  readonly expects: number;
  /** Lets go of a dart. False if there is none, or nothing is locked on to. */
  release(): boolean;
  /** The haven it has just set out from. */
  readonly from: Haven | null;
  /** A new journey from here: gives back the direction to its first haven, or the one it was given. */
  aim(x: number, z: number, heading: number): number;
  /** While it flies by itself: where to, so that there is always a goal before the nose when the player begins. */
  idle(dt: number): number | undefined;
  /** The player has begun. */
  begin(): void;
  step(hands: Controls, dt: number): void;
  /** Every step after the end of a leg: raiders that are still about fly off. */
  after(dt: number): void;
  /**
   * After a leg, every picture: waits for the next beat or the next choice. `blind`: how far keys or a
   * stick must be pushed to move the mark; 0 for a finger or a mouse, which can point at a tag.
   */
  wait(hands: Controls, dt: number, blind: number): void;
  /** Works for about `ms` on the havens one will be able to choose from, long before they are needed. */
  prepare(ms: number): void;
  /** A new aircraft is in the air after a crash. */
  reborn(): void;
}

export function createCourse(o: {
  flight(): Flight; settings: Settings; legUi: LegUi; havenUi: HavenUi;
  /** The aircraft as it is built, before a journey changes it. */
  craft(): Spec;
  /** Another aircraft has been earned. */
  onEarned(c: Craft): void;
  onLanded(): void;
  /** The player has taken over again after a crash, or sets out from a haven. */
  onAgain(): void; onOut(): void;
}): Course {
  const { settings, legUi, havenUi } = o;
  let journey: Journey = newJourney(Math.floor(Math.random() * 1e6)), way: Way | null = null, left: Haven | null = null;
  /** The first haven, seen from the open desert. */
  const first = (f: { x: number; z: number; heading: number }): Way | null => firstWay(f.x, f.z, f.heading);
  way = first(o.flight());
  let run: Run = newRun(o.flight(), o.flight().heading, 1, undefined, null, 1, way?.to.table ?? null), tables = [run.goal], world = run.world, calm = false, total = 0;
  // Hands empty (seconds), or -1 once a new beat has come; and what the player is doing on the ground.
  let facing: number | null = null; // where it turns to on its feet before it takes off
  let won = 0; // the lead with which it landed
  let known: Run | null = null, looking: Run | null = null, toLook: Haven[] | null = null, counting: Generator<undefined, number> | null = null; // the leg whose havens beyond are worked out
  let empty = 0, stage: "result" | "gain" | "way" | "ready" = "result", moved = 0, plated = false, checked = 0, begun = false;
  let raid: Raid | null = null, shaken = 0; // and how many of those shaken off have been noted

  /** The goal in sight while it still suits, or another one. */
  function keep(f: Flight, wide: number): Rock | null {
    way = way && suits(way.to, f.x, f.z, f.heading, wide) ? wayTo(way.to, f.x, f.z) : first(f);
    if (way) way = withLetters(way, o.craft().takes);
    return way?.to.table ?? null;
  }
  /** The table one was flying to before: it stays standing while it can be seen. */
  const still = (old: Rock, goal: Rock | null): Rock | null => old !== goal && Math.hypot(old.x - o.flight().x, old.z - o.flight().z) < 9000 ? old : null;
  /** A whole new journey from where the aircraft is. */
  function anew(): void {
    const f = o.flight(), old = run.goal, goal = keep(f, 1);
    total = 0; journey = newJourney(Math.floor(Math.random() * 1e6)); journey.cargo = way ? way.cargo : null;
    f.spec = fitted(o.craft(), journey);
    setOut(newRun(f, f.heading, 1, undefined, still(old, goal), 1, goal));
    begun = true;
  }

  /** Two new darts at every haven, for the one that carries any. */
  function prey(): void {
    const { darts } = o.craft(), many = raidersOn(journey.seed, run.leg, settings.raiders);
    raid = many || darts ? newRaid(run, o.flight(), journey.seed, many, darts) : null; shaken = 0;
  }
  function setOut(next: Run): void { run = next; world = run.world; calm = false; tables = run.from ? [run.goal, run.from] : [run.goal]; empty = 0; stage = "result"; plated = false; legUi.hide(); havenUi.hide(); prey(); }
  function over(r: Run): void {
    let brought = 0;
    if (raid) letGo(raid);
    if (r.end === "landed") {
      won = lead(r.storm, o.flight().x, o.flight().z);
      if (way) {
        journey.at = way.to; journey.legs++; journey.hull = Math.min(1, r.hull + 0.25);
        if (journey.cargo) brought = pays(journey.cargo, Math.max(0, won));
        journey.cargo = null;
        for (const c of note(settings.deeds, journey.legs, brought > 0)) o.onEarned(c);
      }
      settings.landed = true; o.onLanded();
    }
    total += r.score.points + brought;
    settings.record = Math.max(settings.record, Math.round(total)); save(settings);
    const what = way, legs = journey.legs;
    setTimeout(() => { if (run !== r) return; plated = true; legUi.result(r, total, settings.record, what && r.end === "landed" ? { place: what.to.name, words: wordsOf(what.to), what: what.cargo.what, brought } : undefined, r.end === "landed" ? 0 : legs); }, r.end === "landed" ? 700 : 1500);
  }
  function go(w: Way): void {
    const f = o.flight(), from = run.goal, hull = journey.hull, a = Math.atan2(w.to.x - f.x, -(w.to.z - f.z));
    left = way?.to ?? null; way = w; journey.cargo = w.cargo;
    f.spec = fitted(o.craft(), journey);
    facing = launch(f.x, f.y, f.z, a);
    o.onOut();
    setOut(newRun(f, a, journey.legs + 1, gap(journey.legs, won), from, hull, w.to.table, { tough: toughness(journey), dare: daring(journey), surf: surfing(journey), rough: rough(journey.legs), haste: haste(journey.legs) }));
  }

  return {
    get run() { return run; }, get world() { return world; }, get tables() { return tables; }, get calm() { return calm; }, get way() { return way; }, get load() { return journey.cargo?.kind ?? null; }, get from() { return left; },
    get raid() { return begun && !calm ? raid : null; },
    get expects() {
      const here = raid && !calm && about(raid) ? raid.raiders.length : 0, next = run.end === "landed" ? raidersOn(journey.seed, run.leg + 1, settings.raiders) : 0;
      return Math.max(here, next, begun && settings.raiders ? 1 : 0);
    },
    release() { return !!raid && !run.end && release(raid, o.flight()); },
    aim(x, z, heading) {
      left = way?.to ?? left; // the one it was flying to does not vanish
      way = first({ x, z, heading });
      return way ? Math.atan2(way.to.x - x, -(way.to.z - z)) : heading;
    },
    idle(dt) {
      const f = o.flight();
      // (Not on a leg that has begun and that nobody has taken the stick for yet.)
      if ((!begun || run.end) && (checked -= dt) < 0) {
        checked = 2;
        // (A wide angle: going round a rock it looks elsewhere for a moment, and that is no reason to turn away.)
        const goal = keep(f, 1.35);
        // (On the title the goal can be seen; after a crash the old leg is still on the plate.)
        if (!run.end && goal !== run.goal) { run = newRun(f, f.heading, 1, undefined, still(run.goal, goal), 1, goal); world = run.world; tables = run.from ? [run.goal, run.from] : [run.goal]; }
      }
      const to = run.end ? way?.to : run.goal;
      return to && Math.atan2(to.x - f.x, -(to.z - f.z));
    },
    begin() { anew(); },
    step(hands, dt) {
      if (facing !== null) {
        // It steps round until it has free air before it, and only then the wings may beat.
        const f = o.flight(), off = Math.atan2(Math.sin(facing - f.heading), Math.cos(facing - f.heading));
        if (!f.onSand || Math.abs(off) < 0.06) facing = null;
        else { f.heading += Math.sign(off) * Math.min(Math.abs(off), Math.min(2.6, 0.5 + 3 * Math.abs(off)) * dt); hands.x = hands.y = hands.beat = hands.fold = 0; }
      }
      runStep(run, o.flight(), hands, dt);
      if (raid && !run.end) {
        raidStep(raid, run, o.flight(), run.world, dt);
        if (raid.shaken > shaken) { for (const c of noteShaken(settings.deeds, raid.shaken - shaken)) o.onEarned(c); shaken = raid.shaken; save(settings); }
      }
      if (journey.cargo && run.harm > 0) shake(journey.cargo, run.harm);
      if (run.end) over(run);
    },
    after(dt) { if (raid && run.end) raidStep(raid, run, o.flight(), run.world, dt); },
    wait(hands, dt, blind) {
      if (run.end === "landed" && journey.at) {
        // It does not stop while one reads and chooses: it comes on until it stands where the next leg begins.
        const f = o.flight(), s = run.storm;
        if (lead(s, f.x, f.z) > gap(journey.legs, won)) { move(s, dt, haste(journey.legs)); run.ahead = before(s, f.x, f.y, f.z, f.t); }
      }
      // Keys and sticks move the mark and take with a beat. A finger or a mouse has to hit the tag:
      // a stray touch beside it must not choose anything.
      if (!plated || havenUi.open && !blind) { empty = 0; return; }
      if (havenUi.open) {
        const up = settings.invert ? -hands.y : hands.y, by = Math.abs(hands.x) > Math.abs(up) ? hands.x : -up;
        moved = Math.max(0, moved - dt);
        if (Math.abs(by) > blind && moved <= 0) { havenUi.steer(by > 0 ? 1 : -1); moved = 0.32; } else if (Math.abs(by) < blind * 0.5) moved = 0;
      }
      empty = hands.beat > 0.3 ? (empty > 0.6 ? -1 : 0) : Math.max(0, empty) + dt;
      if (empty !== -1) return;
      empty = 0;
      const f = o.flight();
      if (run.end !== "landed") {
        o.onAgain();
        anew();
      } else if (!journey.at) {
        // (No haven anywhere near: from table to table, until there is one again.)
        const turn = Math.sin(run.leg * 2.4) * 0.5;
        setOut(newRun(f, run.storm.heading + turn, run.leg + 1, clamp(lead(run.storm, f.x, f.z), 600, 2600), run.goal, Math.min(1, run.hull + 0.4)));
      } else if (stage === "result") {
        stage = "gain"; legUi.hide();
        havenUi.gains(journey.at.name, choices(journey), (c) => {
          take(journey, c); stage = "way";
          havenUi.ways(f.x, f.z, run.storm.heading, ways(journey, f.x, f.z, run.storm.heading, o.craft().takes), (w) => { stage = "ready"; go(w); });
        }, o.craft().name);
      } else if (havenUi.open) havenUi.steer(0);
    },
    prepare(ms) {
      if (known === run) return;
      const x = run.goal.x, z = run.goal.z;
      if (looking !== run) { looking = run; toLook = null; counting = null; }
      if (!toLook) { if (lookAhead(x, z, 30000, ms)) toLook = havensNear(x, z, 19000); return; }
      // Then the rocks along each of the ways, a square at a time: the map must open at once.
      const until = performance.now() + ms;
      do {
        if (!counting) { const h = toLook.pop(); if (!h) { known = run; return; } counting = countRock(x, z, h.x, h.z); }
        if (counting.next().done) counting = null;
      } while (performance.now() < until);
    },
    reborn() { calm = true; world = { ground: run.world.ground, wind: windAt }; },
  };
}

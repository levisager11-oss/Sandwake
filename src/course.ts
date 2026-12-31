// From leg to leg: which run is flown at the moment, what happens when it ends, and what one can
// choose before the next. The app only flies and draws.
import type { Controls, World } from "./core/types";
import type { Flight } from "./flight/flight";
import type { Craft, Spec } from "./flight/spec";
import { LASTS, WAITS } from "./run/afoot";
import { note, noteLoad, noteSaved, noteSea, noteShaken } from "./run/deeds";
import { BEATS_AGAIN, dared, DARES, hasten, strongPart } from "./run/dares";
import { lay, lurks, worthOf, type Trap } from "./run/flares";
import { freightStep, kick, newFreight, type Freight } from "./run/freight";
import { brings as broughtBy, choices, type Choice, crateWorth, relicWorth, type Danger, daring, firstWay, fitted, gap, haste, launch, leading, newJourney, onDeck, plainWays, rarePart, rough, shake, type StrongId, surfing, take, toughness, suits, ways, wayTo, withLetters, type CargoKind, type GainId, type Journey, type Way, WIDER } from "./run/journey";
import { hide, letGo, newRaid, raidersOn, raidStep, release, type Raid } from "./run/raiders";
import { meetsSoon } from "./run/passage";
import { rescueSoon } from "./run/rescue";
import { CALM, fast, left as lingers, make, moorStep, newMoor, SHELTER, tied, type Moor } from "./run/moor";
import { gnaw, lose, newRun, runStep, standStep, type Rules, type Run, passBy } from "./run/run";
import { follow, mend, newWounds, type Wounds } from "./run/wounds";
import { WAYS_FROM, type Day } from "./run/day";
import { askOf, numberOf } from "./run/tasks";
import { HELD } from "./run/trade";
import { newTow, stands, towStep, type Tow } from "./run/tow";
import type { HavenUi } from "./ui/haven";
import type { LegUi } from "./ui/leg";
import { save, type Settings } from "./ui/settings";
import { T } from "./ui/texts";
import { windAt } from "./world/air";
import { nearest, type Near, type Rock } from "./world/rocks";
import { countRock, havensNear, lookAhead, type Haven, type Lack } from "./world/havens";
import { rand2 } from "./world/noise";
import { nearestStone, type FindKind } from "./world/places";
import { before, depth, lead, move, type Storm } from "./world/storm";

const about = (raid: Raid): boolean => { for (const r of raid.raiders) if (!r.done) return true; return false; };
/** One of a few short lines for each kind of haven; a haven keeps its own. (Sand gets into the rooms among the dunes alone.) */
const wordsOf = (h: Haven): string => { const n = Math.floor(rand2(h.i, h.j, 106) * 4) as 0 | 1 | 2 | 3; return h.land && h.temper === "left" && n === 1 ? T.leftBirds : T[`${h.temper}${n}`]; };
/** What it says on the plate that one has brought: the mission, or the cargo. */
const aboutOf = (w: Way): Lack | "ice" | "animal" | "bell" | "mast" => { const ask = askOf(numberOf(w.task)); return ask === "ice" || ask === "animal" || ask === "bell" || ask === "mast" ? ask : w.cargo.what; };
const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
/** How much a rock between the aircraft and the storm keeps the wind off, 0 to 1. */
function leeOf(run: Run, f: Flight): number {
  let most = 0;
  for (const far of [14, 26, 42]) { nearestStone(f.x - Math.sin(run.storm.heading) * far, f.y + 3, f.z + Math.cos(run.storm.heading) * far, near); most = Math.max(most, clamp(1 - near.d / 14, 0, 1)); }
  return most;
}

export interface Course {
  readonly run: Run;
  readonly world: World;
  /** The landing tables of this leg: always the same list until the next one. */
  readonly tables: Rock[];
  /** The storm has had its way: it is gone until the next start. */
  readonly calm: boolean;
  /** It is over, and one reads what came of it or chooses what is next. */
  readonly waits: boolean;
  /** The haven this leg leads to, if there are havens. */
  readonly way: Way | null;
  /** What is on board. */
  readonly load: CargoKind | null;
  /** For whoever trades on the way: the journey itself, and that something has changed about it. And the dice of this leg, the same for all who fly it, and for how long it has lasted by the clock they share (s). */
  readonly journey: Journey; refit(): void; readonly dice: number; readonly past: number;
  /** What a mission has given one to bring, and how whole it is; null: plain cargo, or nothing. */
  readonly freight: Freight | null;
  /** One stands before the trader's table with goods for the ship: they are handed over and paid, there and then, whatever becomes of one after that. Gives back what they have brought; null: there are none on board (any more). */
  deliver(): number | null;
  /** What hangs from it on a rope, if it carries something alone; and what will be needed for that soon: what hangs there, or in a haven what one of the ways on asks for. */
  readonly tow: Tow | null; readonly ropes: "bell" | "mast" | null;
  /** The strong part the last crazy way has brought, until one flies on. */
  readonly won: StrongId | null;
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
  /** The last journey has ended on a crazy way: whoever wants to go on does not want to wait for the next one. */
  readonly hurries: boolean;
  /** While it flies by itself: where to, so that there is always a goal before the nose when the player begins. */
  idle(dt: number): number | undefined;
  /** The player has begun. `day`: the daily run, which is the same for everybody; it does not touch the player's own record. */
  begin(day?: Day | null): void;
  /** Havens reached on this journey. */
  readonly legs: number;
  /** Another kind of flight, that nothing ends and nothing counts of: a lesson, or free flight. `to`: the haven it is about, if there is one. */
  /** `roams`: there is no goal, and the havens nearest by are there, whichever these are (see `roam`). */
  outing(next: Run, to: Haven | null, roams?: boolean): void;
  /** The player goes back to the title in the middle of a leg: what there is counts, and nothing is broken. */
  giveUp(): void;
  /** Nothing of a haven or of a result stays on the screen. */
  putAway(): void;
  /** Every picture of a free flight: looks which havens are near. */
  roam(dt: number): void;
  step(hands: Controls, dt: number): void;
  /** A step while the pilot is on foot at `at`. `caught`: how long the storm has had hold of one (s); gives back how long it is now. */
  stand(at: { x: number; y: number; z: number; pace?: number }, caught: number, sheltered: boolean, dt: number): number;
  /** The pilot climbs out: whoever was hunting searches for a while, and there are ropes to tie the aircraft down with. */
  leave(): void;
  /** Ropes and pegs while it stands somewhere; null in flight. */
  readonly moor: Moor | null;
  /** At least one rope holds it: sitting in it, one lets the storm roll over as well. */
  readonly moored: boolean;
  tie(rope: number): void;
  /** The wings beat: it goes, and leaves the ropes behind. */
  castOff(): void;
  /** Where the harm sits, and bundles to mend it with: one on board from every haven, more if one finds them. */
  readonly wounds: Wounds;
  spares: number;
  mend(place: number): void;
  /** Something found out there goes on board. Gives back what a rare part has improved, or what a crate will bring. */
  stow(kind: FindKind): { gain: GainId } | { worth: number } | null;
  /** Crates on board that somebody has lost. */
  readonly crates: number;
  /** Metres to the nearest landing table. */
  readonly table: number;
  /** Every step after the end of a leg: raiders that are still about fly off. In a group also for a whole picture, while one looks on or sits behind somebody: one may have to move those that are after nobody; and while one is in the belly of the whale (`gone`). */
  after(dt: number, gone?: boolean): void;
  /**
   * After a leg, every picture: waits for the next beat or the next choice. `blind`: how far keys or a
   * stick must be pushed to move the mark; 0 for a finger or a mouse, which can point at a tag. True: in the haven of a group
   * the hands have beaten once more, and nothing was there to choose.
   */
  wait(hands: Controls, dt: number, blind: number): boolean;
  /** Works for about `ms` on the havens one will be able to choose from, long before they are needed. */
  prepare(ms: number): void;
  /** A new aircraft is in the air after a crash. */
  reborn(): void;
  /** A leg that a whole group flies: it is given, and from the haven it does not go on by itself. `anew`: the first of a journey. */
  join(leg: Given, anew: boolean): void;
  /** Where the storm is, for everybody alike, and how long the leg has lasted by the group's clock (s): to be told before every step of such a leg. */
  blow(storm: Storm, since: number): void;
  /** What this leg has brought so far, landing and load included. */
  readonly earned: number;
  /** In the haven of a group: three things to improve, and the one chosen. */
  offers(): Choice[]; improve(c: Choice): void;
  /** Out again from the table one has landed on, to help somebody. */
  resume(): void;
  /** One's aircraft is lost, but the leg goes on: on foot, or on a friend's second seat. What was on board is gone. */
  stay(): void;
  /** Somebody sits on one's second seat: it flies as with heavy cargo. */
  carry(on: boolean): void;
  /** The leg one is on, for whoever waits beside it (src/stranger.ts): from haven to haven, the same for everybody who flies it. Null where nobody can be fetched. */
  readonly leg: { seed: number; n: number; from: { x: number; z: number }; to: { x: number; z: number }; way: Way } | null;
  /** The same as `carry`, but it is somebody stranded who is brought home. They have climbed up just now: it steps round on its feet to where the air is free. */
  host(on: boolean): void; readonly guest: boolean;
  /** Whoever was stranded is at home: counted once on every leg, and only if one has landed there oneself. (Alone that is so on landing with them.) */
  saves(): void;
  /** The raiders of this leg lie in wait there instead of circling over a rock. */
  snare(at: { x: number; z: number }): Trap;
  /** In the haven, though not by a landing of one's own. */
  arrive(): void;
  /** One has stayed in the belly of the whale: the end of the journey, for one alone. */
  perish(): void;
  /** What lies in there: the strong part one still lacks, and what the old load would bring (nothing where nobody pays). And one of the two comes along. */
  relics(): { strong: StrongId | null; load: number }; bears(what: StrongId | "load"): number;
  /** One has the stick of the aircraft that carried one: from now on it is as if it were one's own, with everything that is broken on it. */
  grasp(harm: readonly number[]): void;
}
/** One leg of a group's journey: where it begins, and of how many. */
export interface Given { n: number; seed: number; to: Haven; from: Haven | null; gap: number; haste: number; x: number; z: number; many: number; /** All carry something huge together: nobody has a load of their own. */ great?: boolean; /** The way as it was chosen, worked out for whoever flies it (see `wayOf`); none: plain cargo. */ way?: Way }

/** The hands as they are once an animal has kicked. */
const jolted: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
/** One step of what raiders do (s). */
const STEP = 1 / 120;
/** From how far the havens of a free flight are there (m): long before one can see them (render/havens, SEEN). */
const ROAMS = 13500;

export function createCourse(o: {
  flight(): Flight; settings: Settings; legUi: LegUi; havenUi: HavenUi;
  /** The aircraft as it is built, before a journey changes it. */
  craft(): Spec;
  /** Another aircraft has been earned. */
  onEarned(c: Craft): void;
  onLanded(): void;
  /** The player has taken over again after a crash, or sets out from a haven. */
  onAgain(): void; /** `dark`: at nightfall. */ onOut(dark: boolean): void;
  /** After every leg, landed or not: points in all, havens reached. Gives back the best that belongs beside it on the plate, and what that is called. */
  onOver(total: number, legs: number, brought: CargoKind | null): { best: number; name: string };
  /** So many raiders have just been shaken off. */
  onShaken?(many: number): void;
  /** A whole new journey has begun. */
  onJourney?(): void; /** Paid on the way: so many points in all by now. */ onPaid?(total: number): void; /** Landed by oneself at the end of a way, with what a mission had given one to bring. */ onFlown?(danger: Danger, freight: Freight | null): void;
  /** A daily run begins anew from where it always begins: the app sees to that. */
  onRetry(): void;
}): Course {
  const { settings, legUi, havenUi } = o;
  let journey: Journey = newJourney(Math.floor(Math.random() * 1e6)), way: Way | null = null, left: Haven | null = null;
  /** The first haven, seen from the open desert. */
  const first = (f: { x: number; z: number; heading: number }): Way | null => firstWay(f.x, f.z, f.heading, bold && !daily);
  way = firstWay(o.flight().x, o.flight().z, o.flight().heading);
  let run: Run = newRun(o.flight(), o.flight().heading, 1, undefined, null, 1, way?.to.table ?? null), tables = [run.goal], world = run.world, calm = false, total = 0;
  // Hands empty (seconds), or -1 once a new beat has come; and what the player is doing on the ground.
  let facing: number | null = null; // where it turns to on its feet before it takes off
  let won = 0; // the lead with which it landed
  let known: Run | null = null, looking: Run | null = null, toLook: Haven[] | null = null, counting: Generator<undefined, number> | null = null; // the leg whose havens beyond are worked out
  let roams = false, roamed = 0; // a free flight; seconds until it looks again which havens are near
  let daily: Day | null = null, luck: () => number = Math.random;
  let empty = 0, stage: "result" | "gain" | "way" | "ready" = "result", moved = 0, plated = false, checked = 0, begun = false;
  let wounds = newWounds(1), spares = 1, moor: Moor | null = null;
  let raid: Raid | null = null, shaken = 0; // and how many of those shaken off have been noted
  let freight: Freight | null = null, tow: Tow | null = null, list: Way[] = [] /* the ways on from the haven one is in */, won0: StrongId | null = null, stuck = 0; // seconds for which the wings have been seized
  let bold = false, eager = false; // a crazy way was the end of the last journey: the next one has its first haven as near as can be, and there the mark is on the crazy way again
  /** The ways on from a haven; on the days that were dealt out before there were dangers those of then. */
  const onward = (x: number, z: number): Way[] => (daily && daily.id < WAYS_FROM ? plainWays : ways)(journey, x, z, run.storm.heading, o.craft().takes);
  let paid: { what: Lack; much: number } | null = null; // what the trader's ship has paid for on this leg
  let given: Given | null = null, brings = 0, own = 0, noted = false, bereft = false, carries = false, since = 0; // flying in a group: what the load of this leg has brought, havens one has landed at oneself, whether this one is among them, whether one's aircraft lies out there, and for how long the leg has lasted by the clock of all (s)
  let start = { x: 0, z: 0 }, friend = false, guest = false, home = false; // where the leg begins for everybody; who sits behind one: a friend, or somebody who was stranded; and whether that has been counted

  let sought: Run | null = null, stood = false, toFind: ((ms: number) => boolean)[] = [];
  /** What has to be looked for beside the dangerous ways on from a haven, seen from where one stands there. */
  function beside(at: Haven, from: { x: number; z: number }): typeof toFind {
    const seed = given?.seed ?? journey.seed, on = leading({ ...journey, seed, at, legs: run.leg }, from.x, from.z, run.storm.heading, given ? "all" : o.craft().takes);
    return on ? ([1, 2] as const).flatMap((danger) => [rescueSoon, meetsSoon].map((soon) => (ms: number) => soon(seed, run.leg + 1, at, on[danger].to, danger, ms))) : [];
  }

  /** The last journey has ended on a crazy way, and the haven that is to be the next one's first is waiting. */
  const hurries = (): boolean => bold && !daily && !given;
  /** How far it is to the haven one waits before (m), or none: one does not wait, or it is out of reach. */
  const waitsBefore = (f: Flight): number => { const d = hurries() && way ? Math.hypot(way.to.x - f.x, way.to.z - f.z) : Infinity; return d > 900 && d < 5600 ? d : Infinity; };
  /** The goal in sight while it still suits, or another one. (Whoever waits before one may be nearer to it than a journey would begin otherwise.) */
  function keep(f: Flight, wide: number): Rock | null {
    way = way && (waitsBefore(f) < Infinity || suits(way.to, f.x, f.z, f.heading, wide)) ? wayTo(way.to, f.x, f.z) : first(f);
    if (way) way = withLetters(way, o.craft().takes);
    return way?.to.table ?? null;
  }
  /** The table one was flying to before: it stays standing while it can be seen. */
  const still = (old: Rock, goal: Rock | null): Rock | null => old !== goal && Math.hypot(old.x - o.flight().x, old.z - o.flight().z) < 9000 ? old : null;
  /** A whole new journey from where the aircraft is. */
  function anew(): void {
    o.onJourney?.(); roams = false; given = null;
    const f = o.flight(), old = run.goal, goal = keep(f, 1);
    total = 0; journey = newJourney(daily?.seed ?? Math.floor(Math.random() * 1e6)); journey.cargo = way ? way.cargo : null; 
    // (On the day everybody's ropes tear at the same moments.)
    const day = daily; let n = 0; luck = day ? () => rand2(day.seed, n++, 306) : Math.random;
    f.spec = fitted(o.craft(), journey);
    wounds = newWounds(journey.seed + 1); spares = 1;
    // (The storm stands behind whoever flies to the haven, not behind where they have just been looking.)
    setOut(newRun(f, way && waitsBefore(f) < Infinity ? Math.atan2(way.to.x - f.x, -(way.to.z - f.z)) : f.heading, 1, undefined, still(old, goal), 1, goal));
    begun = true;
  }

  /** How many raiders wait on a leg: in a group the same for all, see pack.ts. */
  const raiders = (leg: number, danger: Danger, task?: Way["task"]["type"]): number => given?.great || task === "animal" /* (What has to be kept calm cannot be, with somebody after it.) */ ? 0 : Math.max(settings.raiders && !daily ? 1 : 0, dared(raidersOn(given?.seed ?? journey.seed, leg, false, given?.many), danger, given?.seed ?? journey.seed, leg));
  /** Two new darts at every haven, for the one that carries any. */
  function prey(): void {
    const { darts } = o.craft(), many = raiders(run.leg, way?.danger ?? 0, way?.task.type);
    raid = many || darts ? newRaid(run, o.flight(), given?.seed ?? journey.seed, many, darts, given ?? undefined) : null; shaken = 0;
  }
  function setOut(next: Run): void { moor = null; run = next; world = run.world; calm = false; tables = run.from ? [run.goal, run.from] : [run.goal]; empty = 0; stage = "result"; plated = false; legUi.hide(); havenUi.hide(); prey(); won0 = null; stuck = 0; paid = null; freight = journey.cargo && way && !next.free ? newFreight(way, { seed: given?.seed ?? journey.seed, leg: next.leg }) : null; list = [];
    tow = freight?.task.type === "rope" && run.from ? newTow(freight.task.what, o.flight(), run.from, run.goal, facing ?? run.storm.heading) : null; const at = given ?? left ?? o.flight(); start = { x: at.x, z: at.z }; friend = guest = carries = home = false; }
  function over(r: Run): void {
    let brought = 0, found = 0, load: CargoKind | null = null, rescued = 0;
    if (raid && !given) letGo(raid); // (they may still be after somebody else)
    if (r.end === "landed") {
      won = lead(r.storm, o.flight().x, o.flight().z);
      if (way) {
        journey.at = way.to; if (!given) journey.legs++; else if (!noted) own++; journey.hull = Math.min(1, r.hull + 0.25);
        // (What still hangs over the rim when one stands has to be pulled up by all who are there.)
        if (journey.cargo && tow && !stands(tow)) journey.cargo.state *= 0.5;
        if (journey.cargo) { brought = broughtBy(way, journey.cargo, Math.max(0, won)); if (brought > 0) load = journey.cargo.kind; }
        journey.cargo = null; journey.last = numberOf(way.task); eager = bold && journey.legs === 1; bold = false;
        // At the end of a crazy way there is a part that no haven offers.
        if (way.danger === 2 && (!given || !noted)) { won0 = strongPart(journey, journey.legs); if (won0) journey.strong.push(won0); }
        for (const w of journey.crates) found += w;
        journey.crates.length = 0; brought += found;
        if (!given || !noted) { for (const c of note(settings.deeds, given ? own : journey.legs, brought > 0)) o.onEarned(c); o.onFlown?.(way.danger, freight); }
        if (way.to.sea && !noted) for (const c of noteSea(settings.deeds)) o.onEarned(c);
      }
      if (guest) { rescued = given ? 0 : bounty(); counts(); }
      settings.landed = true; o.onLanded();
    }
    else if (!given && !daily) bold = r.end !== "left" && (way?.danger === 2 || bold);
    if (given) { brings += brought; noted ||= r.end === "landed"; save(settings); return; }
    total += r.score.points + brought + rescued;
    if (!daily) settings.record = Math.max(settings.record, Math.round(total));
    const what = way, sold = paid, legs = journey.legs, beside = o.onOver(Math.round(total), legs, load); save(settings);
    if (r.end === "left") return;
    setTimeout(() => { if (run !== r) return; plated = true; legUi.result(r, total, beside, what && r.end === "landed" ? { place: what.to.name, words: wordsOf(what.to), what: aboutOf(what), brought: brought - found, found, saved: rescued } : undefined, r.end === "landed" ? 0 : legs, sold); }, r.end === "landed" ? 700 : 1500);
  }
  /** What it is worth to bring them home: what the way has promised, or what is paid for anybody one comes upon. */
  const bounty = (): number => way?.task.type === "rescue" ? way.pays - way.cargo.worth : worthOf(run.leg);
  /** (In a group whoever carries them earns it for all: what a leg brings is divided among them.) */
  function counts(): void { if (home) return; home = true; if (given && guest) brings += bounty() * given.many; for (const c of noteSaved(settings.deeds)) o.onEarned(c); save(settings); }
  /** Somebody behind one, whoever it is, pulls at the wings. */
  function weigh(): void {
    const on = friend || guest; if (on === carries) return;
    carries = on; const f = o.flight(), s = f.spec = fitted(o.craft(), journey); if (on) { s.power *= 0.92; s.stall *= 1.05; s.dragLift *= 1.1; }
  }
  /** What the aircraft and its pilot have learned on this journey, `quick`: the storm's pace on this leg. */
  const ruled = (quick: number): Rules => ({ tough: toughness(journey), dare: daring(journey), surf: surfing(journey), rough: rough(journey.legs), haste: quick, ...(has("skin2") ? { skin: 0.5 } : {}), ...(has("quiet") ? { quiet: 0.5 } : {}), ...(has("feet") ? { feet: true } : {}) });
  const has = (id: StrongId): boolean => journey.strong.includes(id);
  function go(w: Way): void {
    const f = o.flight(), from = run.goal, hull = journey.hull, a = Math.atan2(w.to.x - f.x, -(w.to.z - f.z));
    left = way?.to ?? null; way = w; journey.cargo = w.cargo;
    f.spec = fitted(o.craft(), journey);
    facing = launch(f.x, f.y, f.z, a); spares = Math.max(1, spares);
    setOut(newRun(f, a, journey.legs + 1, gap(journey.legs, won) * DARES[w.danger].lead, from, hull, w.to.table, ruled(haste(journey.legs) * hasten(w.danger, o.craft().name.toLowerCase() as Craft, w.task.type))));
    o.onOut(!!w.dark);
  }

  return {
    get run() { return run; }, get world() { return world; }, get tables() { return tables; }, get calm() { return calm; }, get waits() { return plated; }, get way() { return way; }, get load() { return freight?.task.type === "rope" || freight?.task.type === "animal" ? null : journey.cargo?.kind ?? null; }, get freight() { return freight; }, get journey() { return journey; }, /* (And whoever sits behind one is still there.) */ refit() { o.flight().spec = fitted(o.craft(), journey); carries = false; weigh(); }, get dice() { return given?.seed ?? journey.seed; }, get past() { return given ? since : run.time; }, get tow() { return tow; }, get ropes() { return tow ? tow.load.kind as "bell" : list.reduce<"bell" | "mast" | null>((a, w) => w.task.type === "rope" ? w.task.what : a, null); }, get won() { return won0; }, get from() { return left; },
    get raid() { return begun && !calm ? raid : null; },
    get expects() {
      const here = raid && !calm && (about(raid) || lurks(raid)) ? raid.raiders.length : 0, next = run.end === "landed" ? raiders(run.leg + 1, daily && daily.id < WAYS_FROM ? 0 : 2) : 0;
      return Math.max(here, next, begun && settings.raiders ? 1 : 0);
    },
    release() { return !!raid && !run.end && release(raid, o.flight()); },
    get hurries() { return hurries(); },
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
      if (!to) return to; const a = Math.atan2(to.x - f.x, -(to.z - f.z)), far = run.end ? waitsBefore(f) : Infinity; if (far > 3600) return a;
      // (However long somebody reads what has become of their journey: it goes round the haven until they want to go on.)
      return a + (Math.sin(f.heading - a) < 0 ? -1 : 1) * (1.57 + clamp((2900 - far) / 1200, -0.6, 0.6));
    },
    get legs() { return journey.legs; },
    begin(day = null) { daily = day; anew(); },
    outing(next, to, free = false) {
      roams = free; roamed = 0; given = null;
      const f = o.flight();
      daily = null; left = null; way = to && (free ? wayTo(to, to.x, to.z) : wayTo(to, f.x, f.z)); journey = newJourney(1); // (nobody asks how much rock lies on a way without a goal) f.spec = fitted(o.craft(), journey);
      wounds = newWounds(1); spares = 3;
      setOut(next); raid = null; begun = true;
    },
    giveUp() { if (run.end || run.free) return; run.end = "left"; over(run); },
    putAway() { legUi.hide(); havenUi.hide(); },
    roam(dt) {
      if (!roams || (roamed -= dt) > 0) return;
      const { x, z } = o.flight();
      // (A little in every picture until all are known; then twice in a second is enough.)
      if (!lookAhead(x, z, ROAMS, 0.6)) return;
      roamed = 0.5;
      const [first0, second] = havensNear(x, z, ROAMS), far = (h: Haven | undefined): number => h ? Math.hypot(h.x - x, h.z - z) : 1e9;
      // (Right between two they do not take turns.)
      const near = way && second === way.to && far(second) - far(first0) < 400 ? second : first0, other = near === first0 ? second : first0;
      if (!near || near === way?.to && (other ?? null) === left) return;
      if (near !== way?.to) way = wayTo(near, near.x, near.z);
      left = other ?? null; passBy(run, near.table, left?.table ?? null, o.flight()); tables = left ? [near.table, left.table] : [near.table];
    },
    step(hands, dt) {
      if (facing !== null) {
        // It steps round until it has free air before it, and only then the wings may beat.
        const f = o.flight(), off = Math.atan2(Math.sin(facing - f.heading), Math.cos(facing - f.heading));
        if (!f.onSand || Math.abs(off) < 0.06) facing = null;
        else { f.heading += Math.sign(off) * Math.min(Math.abs(off), Math.min(2.6, 0.5 + 3 * Math.abs(off)) * dt); hands.x = hands.y = hands.beat = hands.fold = 0; }
      }
      if (raid) raid.stirs = null;
      if (freight && freight.kicks > 0) { Object.assign(jolted, { pulls: undefined }, hands); kick(freight, jolted); hands = jolted; }
      if (tow && freight) freight.whole = Math.max(0, freight.whole - towStep(tow, run, o.flight(), dt));
      runStep(run, o.flight(), hands, dt);
      // (A second heart: the wings do not wait until they are rested.)
      if (o.flight().seized && has("heart")) { if ((stuck += dt) >= BEATS_AGAIN) o.flight().strain = Math.min(o.flight().strain, 0.45); } else stuck = 0;
      if (raid && !run.end) {
        raidStep(raid, run, o.flight(), run.world, dt);
        if (raid.shaken > shaken) { o.onShaken?.(raid.shaken - shaken); for (const c of noteShaken(settings.deeds, raid.shaken - shaken)) o.onEarned(c); shaken = raid.shaken; save(settings); }
      }
      if (freight) freightStep(freight, run, o.flight(), raid, given ? since : run.time, dt); else if (journey.cargo && run.harm > 0) shake(journey.cargo, run.harm);
      follow(wounds, run.hull);
      if (run.end) over(run);
    },
    stand(at, caught, sheltered, dt) {
      const f = o.flight();
      if (bereft) run.hull = 1; // (nothing can happen to a wreck any more)
      if (tow) towStep(tow, run, f, dt);
      const deep = standStep(run, f, at, WAITS, dt);
      if (moor && run.calm <= 0) {
        gnaw(run, f, moorStep(moor, deep, f.t, luck(), dt) * (run.rules.skin ?? 1));
        if (given) moor.raged = 0; else run.thin = lingers(moor); // (in a group it passes for all at once: see run/together.ts)
        // It has moved on, with all its dust. (The ropes stay as they are.)
        if (run.thin <= 0) { run.calm = CALM; run.ahead = 1e9; run.inside = 0; moor.raged = 0; }
      }
      sheltered ||= !!moor && fast(moor) > 0 && Math.hypot(at.x - f.x, at.z - f.z) < SHELTER;
      if (raid && !run.end) { if (raid.stirs !== null) raid.stirs += (((at.pace ?? 0) > 0.9 ? 1 : 0) - raid.stirs) * (1 - Math.exp(-0.4 * dt)); raidStep(raid, run, f, run.world, dt); }
      caught = run.inside > 0.25 && !sheltered ? caught + dt : Math.max(0, caught - dt);
      if (!run.end && !run.free && caught > LASTS) lose(run, f);
      follow(wounds, run.hull);
      if (freight && !run.end) freightStep(freight, run, f, raid, given ? since : run.time, dt, true);
      if (run.end) over(run);
      return caught;
    },
    leave() { if (raid) hide(raid, o.flight()); if (!moor) { moor = newMoor(leeOf(run, o.flight())); if (journey.wares?.includes("rope")) for (let k = 0; k < HELD; k++) make(moor, k); } },
    get moor() { return moor; }, get moored() { return !!moor && tied(moor) && o.flight().onSand; },
    tie(rope) { if (moor) make(moor, rope); }, castOff() { moor = null; },
    get wounds() { return wounds; }, get spares() { return spares; }, set spares(n) { spares = n; },
    mend(place) { spares--; run.hull = Math.min(1, run.hull + mend(wounds, place)); },
    stow(kind) {
      if (kind === "part") { spares++; return null; }
      if (kind === "cargo") { const worth = crateWorth(journey); journey.crates.push(worth); return { worth }; }
      const gain = rarePart(journey);
      if (!gain) { spares++; return null; }
      take(journey, { type: "gain", id: gain });
      const f = o.flight(); f.spec = fitted(o.craft(), journey);
      run.rules = { ...run.rules, tough: toughness(journey), dare: daring(journey), surf: surfing(journey) };
      return { gain };
    },
    get crates() { return journey.crates.length; },
    get table() { const f = o.flight(); let near = Infinity; for (const k of tables) near = Math.min(near, Math.hypot(k.x - f.x, k.z - f.z) - k.r); return near; },
    after(dt, gone = false) { if (raid && (gone || run.end || bereft)) for (; dt > 1e-6; dt -= STEP) raidStep(raid, run, o.flight(), run.world, Math.min(dt, STEP)); },
    wait(hands, dt, blind) {
      if (run.end === "landed" && journey.at && !given) {
        // It does not stop while one reads and chooses: it comes on until it stands where the next leg begins.
        const f = o.flight(), s = run.storm;
        if (lead(s, f.x, f.z) > gap(journey.legs, won)) { move(s, dt, haste(journey.legs)); run.ahead = before(s, f.x, f.y, f.z, f.t); }
      }
      // Keys and sticks move the mark and take with a beat. A finger or a mouse has to hit the tag:
      // a stray touch beside it must not choose anything.
      if (!plated && !(given && run.end === "landed") || havenUi.open && !blind) { empty = 0; return false; }
      if (havenUi.open) {
        const up = settings.invert ? -hands.y : hands.y, by = Math.abs(hands.x) > Math.abs(up) ? hands.x : -up;
        moved = Math.max(0, moved - dt);
        if (Math.abs(by) > blind && moved <= 0) { havenUi.steer(by > 0 ? 1 : -1); moved = 0.32; } else if (Math.abs(by) < blind * 0.5) moved = 0;
      }
      empty = hands.beat > 0.3 ? (empty > 0.6 ? -1 : 0) : Math.max(0, empty) + dt;
      if (empty !== -1) return false;
      empty = 0;
      if (given) { if (!havenUi.open) return true; havenUi.steer(0); return false; }
      const f = o.flight();
      if (run.end !== "landed") {
        if (daily) { o.onRetry(); return false; }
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
          if (!list.length) list = onward(f.x, f.z);
          havenUi.ways(f.x, f.z, run.storm.heading, list, (w) => { stage = "ready"; go(w); }, eager ? 2 : undefined);
        }, o.craft().name, won0);
      } else if (havenUi.open) havenUi.steer(0);
      return false;
    },
    prepare(ms) {
      if (roams) return;
      if (known === run) {
        // Beside each of the dangerous ways on somebody may have to be found who is stranded there, and a line for the ship: a card must promise neither if there is none. That takes longest of all, so it is done while one still flies; and once more from where one stands, in case that leads elsewhere.
        const there = run.end === "landed", f = o.flight(); if (run.free || run.end && !there) return;
        if (sought !== run || stood !== there) { sought = run; stood = there; toFind = way && !(daily && daily.id < WAYS_FROM) ? beside(way.to, there && !given ? f : way.to) : []; }
        while (toFind.length) { if (!toFind[0](ms)) return; toFind.shift(); }
        // (Then it is known which ways there are, and so what will be needed for them.)
        if (there && journey.at && !given && !list.length) list = onward(f.x, f.z);
        return;
      }
      const x = run.goal.x, z = run.goal.z;
      if (looking !== run) { looking = run; toLook = null; counting = null; }
      if (!toLook) { if (lookAhead(x, z, 30000, ms)) toLook = havensNear(x, z, WIDER); return; }
      // Then the rocks along each of the ways, a square at a time: the map must open at once.
      const until = performance.now() + ms;
      do {
        if (!counting) { const h = toLook.pop(); if (!h) { known = run; return; } counting = countRock(x, z, h.x, h.z); }
        if (counting.next().done) counting = null;
      } while (performance.now() < until);
    },
    join(leg, anew0) {
      const f = o.flight(), a = Math.atan2(leg.to.x - f.x, -(leg.to.z - f.z)), old = run.goal;
      // (Whoever comes later begins with nothing as well: a journey of one's own does not come along.)
      const mine = anew0 || journey.seed !== leg.seed;
      if (mine) { o.onJourney?.(); journey = newJourney(leg.seed); wounds = newWounds(leg.seed + 1); spares = 1; own = 0; luck = Math.random; total = 0; }
      daily = null; roams = false; given = leg; begun = true; brings = 0; noted = bereft = carries = false;
      journey.legs = leg.n - 1; journey.at = leg.from; left = leg.from;
      way = leg.way ?? wayTo(leg.to, f.x, f.z, o.craft().takes); if (leg.n === 1) way = withLetters(way, o.craft().takes);
      // (Whoever carries the great load has nothing of their own on board.)
      journey.cargo = leg.great ? null : way.cargo; f.spec = fitted(o.craft(), journey); spares = Math.max(1, spares);
      facing = leg.from && f.onSand ? launch(f.x, f.y, f.z, a) : null;
      setOut(newRun(f, a, leg.n, leg.gap, leg.from ? leg.from.table : still(old, leg.to.table), mine ? 1 : journey.hull, leg.to.table, ruled(leg.haste)));
      o.onOut(!!way.dark);
    },
    blow(storm, past) { since = past; Object.assign(run.storm, storm); if (run.end || bereft) { const f = o.flight(); run.ahead = before(run.storm, f.x, f.y, f.z, f.t); run.inside = depth(run.ahead) * run.thin; } },
    get earned() { return run.score.points + brings; },
    deliver() {
      const load = journey.cargo; if (!load || freight?.task.type !== "ship" || run.end) return null; const much = onDeck(load);
      journey.cargo = freight = null; o.flight().spec = fitted(o.craft(), journey); if (carries) { carries = false; weigh(); } paid = { what: load.what, much };
      // (With friends it is divided among all, as everything a leg brings. Alone it is written down at once: whoever closes the page now, or crashes, has it all the same.)
      if (given) brings += much; else { total += much; if (!daily) settings.record = Math.max(settings.record, Math.round(total)); o.onPaid?.(Math.round(total)); }
      for (const c of noteLoad(settings.deeds)) o.onEarned(c); save(settings); return much;
    },
    offers: () => choices(journey), improve(c) { take(journey, c); },
    resume() {
      if (!given || run.end !== "landed") return;
      // (What the landing was worth is counted when it is the last one.)
      run.score.points -= run.soft + run.early; run.soft = run.early = run.touch = 0; run.end = null; run.leaves = true; moor = null; freight = null;
    },
    carry(on) { if (given) { friend = on; weigh(); } },
    get leg() { return begun && way && !run.free && !roams && !calm && !(daily && daily.id < WAYS_FROM) ? { seed: given?.seed ?? journey.seed, n: run.leg, from: start, to: { x: way.to.x, z: way.to.z }, way } : null; },
    host(on) { if (on === guest) return; guest = on; weigh(); const f = o.flight(); if (on && f.onSand && way) facing = launch(f.x, f.y, f.z, Math.atan2(way.to.x - f.x, -(way.to.z - f.z))); }, get guest() { return guest; }, saves() { if (!given || noted) counts(); },
    snare(at) { const darts = raid?.left ?? o.craft().darts; raid = newRaid(run, o.flight(), given?.seed ?? journey.seed, 2, darts, given ?? undefined); shaken = 0; return lay(raid, at); },
    stay() { if (!given) return; guest = false; if (raid) { raid.left = raid.lock.share = 0; raid.lock.on = null; } run.end = null; run.hull = 1; bereft = true; moor = null; journey.cargo = freight = null; journey.crates.length = 0; spares = 0; },
    arrive() { if (!given || !way) return; journey.at = way.to; journey.hull = 1; journey.cargo = null; bereft = false; run.soft = run.early = 0; run.end = "landed"; moor = null; spares = Math.max(1, spares); },
    perish() { if (run.end || run.free || given) return; run.eaten = true; lose(run, o.flight()); o.flight().events.length = 0; over(run); },
    relics: () => ({ strong: strongPart(journey, run.leg + 60), load: run.free || roams ? 0 : relicWorth(journey) }),
    bears(what) {
      if (what === "load") { const worth = relicWorth(journey); journey.crates.push(worth); return worth; } if (!journey.strong.includes(what)) journey.strong.push(what);
      const f = o.flight(), { events } = f; f.spec = fitted(o.craft(), journey); f.events = events; if (carries) { carries = false; weigh(); } run.rules = { ...run.rules, ...ruled(run.rules.haste) }; return 0;
    },
    grasp(harm) { if (!given || !bereft) return; bereft = false; run.end = null; moor = null; let sum = 0; wounds.at.forEach((_, k) => { wounds.at[k] = harm[k] ?? 0; sum += wounds.at[k]; }); run.hull = Math.max(0.35, 1 - sum / Math.max(1, wounds.at.length)); },
    reborn() { calm = true; world = { ground: run.world.ground, wind: windAt }; },
  };
}

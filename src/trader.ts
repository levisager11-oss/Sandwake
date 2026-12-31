// The trader's ship in the game: when it comes and where it is, what one may do on it, who lives there, what one hears of it, and the trade itself. When and along which line stands in run/passage.ts, landing and walking on it in run/aboard.ts, what is given and got in run/trade.ts,
// how it looks in render/trader. Everybody who flies the same leg meets the same ship at the same place: it follows from the journey's dice and the clock they share.
import { Color, Mesh, MeshBasicMaterial, SphereGeometry, Vector3, type DirectionalLight, type Object3D, type Scene, type Texture, type WebGLRenderer } from "three";
import { brings, inShip, standsOn } from "./net/ondeck";
import type { OnDeck } from "./net/told";
import type { OnFoot, Stroller } from "./net/stroller";
import type { ShipHeard } from "./audio/ship";
import type { Mood } from "./audio";
import type { Controls } from "./core/types";
import type { Course } from "./course";
import { createFlight, type Flight } from "./flight/flight";
import type { Input } from "./input";
import type { SharedShip } from "./run/together";
import { blames, type Flown, type Less, told, without } from "./render/measure";
import type { Quality } from "./render/stage";
import { createTraderModel, SEEN, type TraderModel } from "./render/trader";
import type { Afoot } from "./run/afoot";
import { createShip, type Ship } from "./run/aboard";
import { helmOf, newDeckLife, voiceOn, type DeckLife, type Stands } from "./run/deckfolk";
import { EASES, errandStep, holdsBack, newErrand, type Errand } from "./run/goods";
import { ROPES } from "./run/moor";
import { comesOn, crossing, roaming, waitsFor } from "./run/passage";
import type { Run } from "./run/run";
import { bargain, givesOf, strike, type WareId } from "./run/trade";
import { createHavenUi, n as spelled } from "./ui/haven";
import { createHidden } from "./ui/hidden";
import { T } from "./ui/texts";
import { DECK, foresee, newShipPose, shipAt, type Passage } from "./world/ship-way";
import { TABLE } from "./world/trader-form";

/** Called for testing, it crosses so far before one (m), after so many seconds. */
const AHEAD = 900, AFTER = 18;
/** From how far off the view goes along with it: it moves as one moves against the ship, not against the desert (m). */
const FAR = 280, NEAR = 130;
/** So long it takes to come out of the air, and to be gone in it, where nobody would see it otherwise (s). */
const COMES = 4;
/** So far to the side one is led down where a friend stands in the middle; and so far off to the side one comes from there and not from ahead or astern (m). */
const BESIDE = 4, SIDE = 15;
/** Before the table one trades: so near its front (m). And so long after one has been greeted the plate comes (s). */
const BEFORE = 1.9, GREETS = 1.2;
/** Somebody makes a rope fast on deck in so many seconds; and from so far off the storm drives them to it (m). */
const TIES = 2.4, STORMS = 1500;
/** How much better one sees with a spare lamp, where it is dark. */
const BRIGHTER = 0.55;
/** With goods for it: so long after the leg has begun one is told what to do, and so long after they have been handed over the storm still holds back, so that one gets off the deck (s). The mark over its deck, and over the trader's table, is so high (m), and whoever stands so near the table needs none (m). */
const TOLD = 2.5, LIFTS = 20, MARK = 14, OVER = 3.4, AT = 2.6;
/** So fast the ship is moved along if the clock that all share says something else (s in a second). */
const TUNES = 0.03;

/** Friends who roam meet the ship their keeper says there is: that one, whether oneself is the keeper, the dice, the clock they share (s), and how one says it. */
export interface Roams { ship: SharedShip | null; keeps: boolean; seed: number; past: number; says(s: SharedShip): void }

export interface Led { x: number; y: number; z: number; name: string; far: number; left: number }

export interface Trader {
  /** The ship that flies here now; null: none. */
  readonly ship: Ship | null;
  /** For testing: to where one flies, right before one. `line`: another way than that. */
  call(line?: Passage): Ship;
  leave(): void;
  /** Whether an aircraft stands on it. */
  holds(f: Flight): boolean;
  /** How high its deck lies for somebody whose feet are at `y`; -Infinity: it is not under them. */
  under(x: number, z: number, y: number): number;
  /** Somebody climbs out onto it. */
  takes(who: Afoot, f: Flight): void;
  /** On to another moment, with everybody who walks on it (see `carry` in run/aboard.ts). */
  carry(t: number): void;
  /** The one who flies as somebody on the ship sees them: how fast against it, the nearer the more. `high`: how high over the land they are, whatever deck is under them. */
  beside(seen: Flight, high?: boolean): Flight;
  /** Keeps a rope's end on deck. */
  inboard(at: { x: number; y: number; z: number }): void;
  /** To where one is led before the haven, as long as one has goods for the ship on board and can still get there: to the ship, and once one stands on it to the trader's table. How far that is, and how far it lies from the haven (m); null: straight on to the haven. `on`: one is on foot. */
  leads(seen: Flight, on: { x: number; y: number; z: number } | null): Led | null;
  /** The storm holds back, for one is just bringing it what it needs. */
  readonly fetches: boolean;
  /** What one can do where one stands: hand over what one has for the ship, trade, or leave it. */
  offer(at: { x: number; z: number } | null): { says: string; act(): void } | null;
  /** Every picture, before anything moves: finds out whether one comes, makes it ready, and lets those on deck live. `real`: seconds, though the game may stand still. */
  frame(dt: number, s: { mode: string; afoot: Afoot | null; roams: Roams | null; decks: readonly OnDeck[] }): void;
  /** The picture. */
  show(t: number, origin: { x: number; z: number }, dt: number): void;
  /** How much better one sees than others, 1 or more: with a lamp from the trader, where it is dark. */
  sight(): number;
  setLevel(level: Quality): void;
  /** While it measures itself this flies, instead of the game: one step. */
  drill: ((f: Flight, hands: Controls, dt: number) => void) | null;
  /** What one's own game says to friends, see `Said`; how one walks, in the ship's own space if that is where; and a friend's aircraft, or a friend on foot, put where they are on the ship as one sees it oneself. */
  told(who: Afoot | null): { deck: OnDeck | null; strolls: boolean }; strolling(w: OnFoot, who: Afoot | null): OnFoot; seats(f: Flight, at: OnDeck): void; brings(who: Stroller, at: { x: number; y: number; z: number; yaw: number }): void;
  readonly model: TraderModel | null; readonly life: DeckLife | null;
  /** The row "ship" of the measuring run: a landing with quiet hands, twenty seconds on foot on its deck, and off again. */
  measured(fly: (seconds: number, until?: () => boolean) => Promise<Flown>, o: { put(f: Flight): void; f(): Flight; out(): Afoot; in(): void; /** What else can be left out of the picture, to learn what it costs. */ parts: readonly Less[] }): Promise<string>;
}

export function createTrader(o: {
  scene: Scene; over: Scene; root: HTMLElement; uniforms: Parameters<typeof createTraderModel>[0]; skins: Texture; renderer: WebGLRenderer; level: Quality; course: Course; input: Input;
  flight(): Flight; early(things: Object3D, over?: boolean): Promise<void>; eye(): Vector3; looks(out: Vector3): Vector3;
  /** Half as long and as wide as one's aircraft is, and where its nose is in the scene. */ size(): { long: number; wide: number }; nose(out: Vector3): void;
  says(voice: number, mood: Mood, far: number, side: number): number; heard(s: ShipHeard | null, dt: number): void; knock(): void; /** How dark it is, 0 to 1. */ dark(): number;
  /** Tells the player something for some seconds. */ tell(text: string, seconds: number): void;
  /** Nobody has told one yet that one can land there. */ first(): boolean; stood(): void;
  /** Where something is on the screen. */ project(x: number, y: number, z: number): { x: number; y: number; front: boolean };
}): Trader {
  const { course, input } = o, rel = {} as Flight, where = newShipPose(), plate = createHavenUi(o.root), hidden = createHidden(o.root), spot = { x: 0, y: 0, z: 0 }, looks = new Vector3(), nose = new Vector3();
  let model: TraderModel | null = null, ready = false, asked = false, ship: Ship | null = null, there = 0, gone: Ship | null = null, life: DeckLife | null = null, lit = 1, level = o.level;
  let run: Run | null = null, work: Generator<undefined, Passage | null> | null = null, ahead: Generator<undefined, void> | null = null, aheadTo = 0, waits = 0, many = 0, seed = 0, traded = false, greets = 0, empty = 0, moved = 0, ties = 0, hinted = false, stormed = false, next = 0;
  /** One has set out with goods for the ship; for how long they have been handed over (s, -1: they have not); the storm holds back. */
  let errand: Errand | null = null, gave = -1, eases = false; const led: Led = { x: 0, y: 0, z: 0, name: "", far: 0, left: 0 }, goods = (): boolean => !!ship && !!errand && course.freight?.task.type === "ship" && !course.run.end;
  const lamp = new Mesh(new SphereGeometry(0.075, 10, 8), new MeshBasicMaterial({ color: new Color(7, 3.7, 1.25) })); lamp.visible = false; lamp.frustumCulled = false;
  const mine = (id: WareId): boolean => !!course.journey.wares?.includes(id);

  /** Its picture is made once, the first time one is on its way. */
  function makes(ms: number): void {
    if (!model) { const sun = o.scene.children.find((c) => (c as DirectionalLight).isDirectionalLight) as DirectionalLight | undefined; model = createTraderModel(o.uniforms, { skins: o.skins, renderer: o.renderer, level, lamp: sun }); o.scene.add(model.group, lamp); o.over.add(model.over); }
    if (model.build(ms) && !asked) { asked = true; const { group, over } = model; void o.early(group).then(() => o.early(over, true)).then(() => { ready = true; }, () => { ready = true; }); }
  }
  function sets(line: Passage, since: number): Ship { const s = createShip(line, since); if (ship) gone = ship; ship = s; course.run.ship = s; life = newDeckLife(line.seed, false); traded = false; stormed = false; greets = 0; ahead = null; aheadTo = 0; ties = 0; plate.hide(); return s; }
  function lets(): void { if (!ship) return; gone = ship; if (course.run.ship === ship) course.run.ship = null; ship = null; closes(); }
  function closes(): void { if (plate.open || greets > 0) { plate.hide(); greets = 0; if (life) life.deals = false; if (on) input.walk(true); } }
  /** Who walks there. */ let on: Afoot | null = null;

  /** One stands before the table and wants something. */
  function opens(): void {
    const g = givesOf(course.journey, course.run.free ? null : course.way); if (!life) return; if (!g) { life.speak("thinks"); o.tell(T.nothingToGive, 5); return; }
    life.speak("greets"); life.deals = true; greets = GREETS; empty = 0;
  }
  /** What one has brought the ship is handed over and paid. */
  function hands(): void {
    const much = course.deliver(); if (much === null) return; gave = 0; o.knock(); if (life) { life.speak("agrees"); life.fetch(true, null); } o.tell(T.shipPaid.replace("*", spelled(much)), 6);
  }
  /** Every picture on such a leg. */
  function brought(f: Flight, dt: number): void {
    const { run: now } = course, stands = trader.holds(f), has = goods(); if (gave >= 0) gave += dt; eases = false; if (!ship || !errand || now.end) return;
    if (has) { const was = errand.missed; errandStep(errand, ship.at, f, now.goal, now.storms && now.calm <= 0 ? now.storm : null, dt); if (errand.missed && !was) o.tell(T.shipGone, 6); if (!hinted && now.time > TOLD) { hinted = true; o.tell(T.shipCrosses, 7); } }
    eases = has ? !errand.missed && holdsBack(ship.at, f, stands) : stands && gave >= 0 && gave < LIFTS; if (eases) now.eases = Math.min(now.eases ?? 1, EASES);
  }
  function deals(): void {
    const j = course.journey, { run } = course, g = givesOf(j, run.free ? null : course.way); if (!g || !life) { closes(); return; } const f = o.flight(), dice = run.free ? seed + many : course.dice;
    input.walk(false);
    plate.trades(g, bargain(j, run.hull, g, dice, run.free ? many : run.leg, f.spec.takes), (offer) => {
      strike(j, run, g, offer); course.refit(); traded = true; plate.hide(); if (life) { life.deals = false; life.speak("agrees"); life.fetch(true, offer.type === "load" ? "load" : offer.type === "mend" ? "mend" : null); } if (on) input.walk(true); o.knock();
      o.tell(T.agreed + ". " + (offer.type === "ware" ? T[`${offer.id}Name`] + ": " + T[`${offer.id}Text`] : offer.type === "load" ? T[offer.cargo.what] + " (" + offer.cargo.worth + ")" : T.repairText), 5); if (offer.type === "ware") hidden.hands(offer.id);
    });
  }
  /** Keys and sticks move the mark and take with a beat, as in a haven. A finger or a mouse has to hit the tag. */
  function chooses(dt: number): void {
    const hands = input.controls, blind = input.source === "keys" ? 0.08 : input.source === "pad" ? 0.55 : 0; if (!blind) { empty = 0; return; }
    const by = Math.abs(hands.x) > Math.abs(hands.y) ? hands.x : -hands.y; moved = Math.max(0, moved - dt); if (Math.abs(by) > blind && moved <= 0) { plate.steer(by > 0 ? 1 : -1); moved = 0.32; } else if (Math.abs(by) < blind * 0.5) moved = 0;
    empty = hands.beat > 0.3 ? (empty > 0.6 ? -1 : 0) : Math.max(0, empty) + dt; if (empty === -1) { empty = 0; plate.steer(0); }
  }
  /** Whether a leg has one: where a mission leads to it; else on every third or fourth, not where friends carry something great, nor where something hangs from one's own rope; never in the daily run or at school. */
  function looksOut(mode: string, roams: Roams | null, dt: number, t: number): void {
    const { run: now } = course, f = o.flight();
    // (After a crash in free flight one flies on near by, and it is still there.)
    if (now !== run && run?.free && now.free && ship && Math.hypot(f.x - ship.at.x, f.z - ship.at.z) < SEEN / 2) { run = now; now.ship = ship; }
    if (now !== run) { run = now; lets(); work = null; hinted = false; errand = null; gave = -1; if (now.free) { seed = Math.floor(Math.random() * 1e6); many = 0; waits = waitsFor(seed, 0); }
      // (What a way has promised comes, whatever else it is: along the line that was found before the card was shown.)
      else { const { way, from } = course; if (way?.task.type === "ship") { sets(way.task.line, t - course.past); errand = newErrand(); } else if ((mode === "journey" || mode === "together") && from && way && !way.great && way.task.type !== "rope" && comesOn(course.dice, now.leg)) work = crossing(course.dice, now.leg, from, way.to); } }
    // (With friends a leg goes on after one's own crash, and also for whoever only looks on: they see the ship as long as the others do.)
    if (now.end && mode !== "together") { if (ship && now.end !== "landed") lets(); return; }
    if (now.free && mode === "free" && !ship && !work && (waits -= dt) < 0) { work = roaming(seed, many, f); }
    // (Friends who roam: their keeper works it out for all of them, and says so.)
    if (roams) {
      const { ship: said, seed: dice, past } = roams; if (said && (!ship || !same(ship.line, said.line))) sets(said.line, t - (past - said.began)); if (!said && ship) lets();
      next = said ? said.n + 1 : 0; if (roams.keeps && !work && past > (said ? said.began : 0) + waitsFor(dice, next)) work = roaming(dice, next, f);
    }
    if (work) {
      const until = performance.now() + 1; let r; do r = work.next(); while (!r.done && performance.now() < until);
      if (r.done) { work = null; const line = r.value; if (roams) { if (line) roams.says({ n: next, line, began: Math.round(roams.past * 10) / 10 }); } else { if (now.free) waits = waitsFor(seed, ++many); if (line) sets(line, now.free ? t : t - course.past); } }
    }
    // Gone by, in free flight: far behind nobody sees it any more.
    if (ship && now.free && mode === "free" && Math.hypot(f.x - ship.at.x, f.z - ship.at.z) > SEEN * 1.25 && t - ship.since > 200) lets();
  }
  /** One walks on its deck oneself. */
  const walks = (who: Afoot | null): boolean => { if (!ship || !who) return false; const { x, y, z } = who.walker; return ship.under(x, z, y) > -Infinity; };
  const same = (a: Passage, b: Passage): boolean => a.seed === b.seed && a.x === b.x && a.z === b.z && a.way === b.way;

  const trader: Trader = {
    get ship() { return ship; }, get model() { return model; }, get life() { return life; }, drill: null,
    told(who) { const f = o.flight(); ship?.carry(f.t); /* (All of it at one moment: the end of the last step.) */ return { deck: standsOn(ship, f), strolls: walks(who) }; }, strolling: (w, who) => ship && walks(who) ? inShip(ship, w) : w,
    seats(f, [x, z, turn]) { ship?.seats(f, x, z, turn); }, brings(who, at) { if (ship) brings(ship, who, at); },
    call(line) {
      const f = o.flight(); run = course.run;
      // (Of a few that could come the one that flies lowest there: beside a great rock they are far up.)
      if (!line) { let low = Infinity; const from = Math.round(f.t * 10); for (let k = 0; k < 8; k++) { const one = crosses0(from + k, f), { y } = shipAt(one, AFTER, where); if (y < low) { low = y; line = one; } } }
      work = null; there = Math.max(there, 0.01); return sets(line!, f.t);
    },
    leave: lets,
    holds: (f) => !!ship && f.onSand && ship.under(f.x, f.z, f.y - f.spec.stand) > -Infinity,
    under: (x, z, y) => ship ? ship.under(x, z, y) : -Infinity,
    takes(who, f) { ship!.takes(who.walker, f); o.stood(); who.solids.push(ship!.wares, (at) => { if (!ship || !life) return; ship.into(at.x, who.walker.y, at.z, spot); const { x, z } = spot; life.solid(spot); if (spot.x !== x || spot.z !== z) { ship.outof(spot.x, 0, spot.z, spot); at.x = spot.x; at.z = spot.z; } }, ship!.rail); },
    carry(t) { ship?.carry(t); },
    beside(seen, high = false) {
      if (!ship) return seen;
      const { at } = ship, far = Math.hypot(seen.x - at.x, seen.z - at.z), up = seen.y - at.y; if (far > FAR || up < -30) return seen;
      const u = Math.min(1, (FAR - far) / (FAR - NEAR)) * Math.min(1, (up + 30) / 20), k = u * u * (3 - 2 * u); Object.assign(rel, seen); rel.vx -= at.vx * k; rel.vy -= at.vy * k; rel.vz -= at.vz * k; if (high && ship.under(seen.x, seen.z, seen.y) > -Infinity) rel.above = ship.over(seen); return rel;
    },
    inboard(p) { if (!ship) return; ship.into(p.x, p.y, p.z, spot); const w = DECK.wide / 2 - 0.25, l = DECK.long / 2 - 0.25; ship.outof(Math.min(w, Math.max(-w, spot.x)), 0, Math.min(l, Math.max(-l, spot.z)), spot); p.x = spot.x; p.y = spot.y; p.z = spot.z; },
    get fetches() { return eases; },
    leads(seen, on) {
      if (!ship || !errand || errand.missed || !goods()) return null; const { goal } = course.run, { at: q } = ship;
      if (trader.holds(seen)) { ship.outof(TABLE.x, 0, TABLE.z, spot); led.x = spot.x; led.y = spot.y + OVER; led.z = spot.z; led.name = T.toTable; const at = on ?? seen; led.far = Math.hypot(led.x - at.x, led.z - at.z); if (on && led.far < AT) return null; }
      // (To the ship itself, and not to where one will meet it: that is two seconds in a hundred quicker, but then the mark hangs in the empty air beside a ship that one sees from five kilometres off.)
      else { led.x = q.x; led.y = q.y + MARK; led.z = q.z; led.name = T.theShip; led.far = Math.hypot(led.x - seen.x, led.z - seen.z); }
      led.left = Math.hypot(led.x - goal.x, led.z - goal.z); return led;
    },
    offer(at) {
      if (!ship || !at || !life) return null; if (plate.open) return { says: T.leaveIt, act: closes }; ship.into(at.x, ship.at.y, at.z, spot); if (!(Math.abs(spot.x - TABLE.x) < 2.3 && spot.z > TABLE.z + 0.2 && spot.z < TABLE.z + 0.5 + BEFORE)) return null;
      // (What the ship has asked for comes first. Whoever has nothing else afterwards is not asked either.)
      if (goods()) return { says: T.handOver, act: hands }; if (greets > 0 || traded || gave >= 0 && !givesOf(course.journey, course.way)) return null; return { says: T.trade, act: opens };
    },
    frame(dt, { mode, afoot, roams, decks }) {
      on = afoot; const f = o.flight(), { t } = f; if (trader.drill) { makes(1.5); return; } if (dt > 0) looksOut(mode, roams, dt, t);
      if (ship) {
        makes(there > 0.99 && !ready ? 2.2 : 1.5);
        // The clock that all share: alone it never changes. With friends it is set right a little at a time.
        if (mode === "together") { const want = t - (roams ? roams.past - (roams.ship?.began ?? 0) : course.past), off = want - ship.since; if (Math.abs(off) > 0.004) ship.tune(Math.abs(off) > 2 ? want : ship.since + Math.max(-TUNES * dt, Math.min(TUNES * dt, off)), f); }
        // Where friends stand already one comes down beside them: on the side one comes from, for nobody stops at once.
        if (!trader.holds(f)) { const there = decks.filter((d) => Math.abs(d[1]) < 13), free = (x: number): number => Math.min(9, ...there.map((d) => Math.abs(d[0] - x))); if (free(0) > 5) ship.aside = 0; else { ship.into(f.x, f.y, f.z, spot); ship.aside = spot.x > SIDE || spot.x > -SIDE && free(BESIDE) >= free(-BESIDE) ? BESIDE : -BESIDE; } }
        // Its line, some minutes ahead.
        const own = t - ship.since; if (!ahead && own + 240 > aheadTo) { ahead = foresee(ship.line, own - 30, aheadTo = own + 330); } if (ahead) { const until = performance.now() + 0.7; do { if (ahead.next().done) { ahead = null; break; } } while (performance.now() < until); }
        // (Whatever its shaders are still waiting for: nobody shall land on something they cannot see.)
        const far = Math.hypot(f.x - ship.at.x, f.y - ship.at.y, f.z - ship.at.z); if (!ready && far < 1200) { makes(8); if (asked) ready = true; }
        brought(f, dt);
        if (!hinted && !errand && far < 1500 && there > 0.5 && course.run.inside < 0.2 && !course.run.end && o.first()) { hinted = true; o.tell(T.traderComes, 6); }
        // Those on deck.
        if (life && dt > 0 && far < 400) {
          const stands = trader.holds(f), s = o.size(); ship.into(f.x, f.y, f.z, spot); const craft: Stands | null = stands ? { x: spot.x, z: spot.z, turn: f.heading - ship.at.way, long: s.long, wide: s.wide } : null; let guest = null; if (afoot && stands) { ship.into(afoot.walker.x, afoot.walker.y, afoot.walker.z, spot); guest = { x: spot.x, z: spot.z, yaw: afoot.walker.yaw - ship.at.way }; }
          life.step(dt, guest, craft); const e = o.eye(); for (const q of life.said) { const w = life.people[q.who]; ship.into(e.x, e.y, e.z, spot); const dx = w.x - spot.x, dz = w.z - spot.z, d = Math.hypot(dx, dz, w.y + 1.5 - spot.y), v = o.looks(looks), yaw = Math.atan2(v.x, -v.z) - ship.at.way; if (d < 22) o.says(voiceOn(q.who), q.mood, d, (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(1.5, d)); } life.said.length = 0;
          // Before the storm they make fast whatever stands on their deck, one rope after the other.
          const { moor } = course; if (moor && stands && course.run.storms && course.run.ahead < STORMS) { if (!stormed && course.run.ahead < 260) { stormed = true; o.tell(T.traderStorm, 6); life.said.push({ who: 4, mood: "calls" }); } if ((ties += dt) > TIES) { ties = 0; const k = moor.ropes.findIndex((r) => r === "none"); if (k >= 0 && k < ROPES) { course.tie(k); o.knock(); } } }
        }
        if (greets > 0 && (greets -= dt) <= 0) { greets = 0; if (afoot) deals(); } if (plate.open) { if (!afoot) closes(); else chooses(dt); }
        o.heard({ far, up: f.y - ship.at.y, beat: own, on: afoot || trader.holds(f) ? 1 : 0, at: ship.at }, dt);
      } else o.heard(null, dt);
      // An old chart: what lies hidden near this leg.
      hidden.frame(dt, mine("chart") && !course.run.end && (course.run.free || course.journey.chart === course.run.leg) ? f : null, o.project);
      lamp.visible = mine("lamp") && !f.crashed && (o.dark() > 0.05 || course.run.inside > 0.2);
    },
    show(t, origin, dt) {
      if (lamp.visible) { o.nose(nose); lamp.position.copy(nose); lamp.position.y -= 0.42; lamp.scale.setScalar(1 + 0.06 * Math.sin(t * 9)); lamp.updateMatrixWorld(); }
      const now = ship ?? gone; there = Math.min(1, Math.max(0, there + (ship && ready ? dt : -dt) / COMES)); if (!ship && there <= 0) gone = null; if (!model) return; if (!now || !ready || gone && ship && gone !== ship && there <= 0) { model.show(null); gone = null; return; }
      if (now !== ship) now.to(t); const e = o.eye(); looks.set(e.x - origin.x, e.y, e.z - origin.z); const eye = looks.clone();
      model.show({ at: now.at, t: t - now.since, there, origin, eye, time: t, helm: helmOf(t - now.since), life, looks: o.looks(looks) });
    },
    sight() { const want = mine("lamp") ? 1 + BRIGHTER * Math.min(1, Math.max(0, o.dark())) : 1; lit += (want - lit) * 0.03; return lit; },
    setLevel(next) { level = next; model?.setLevel(next); },
    async measured(fly, { put, f: now, out, in: back, parts }) {
      const line: Passage = { seed: 7, x: 3000, z: -8000, way: 0.6 }, { spec } = now(), s = shipAt(line, 0, where), sn = Math.sin(line.way), cs = Math.cos(line.way);
      let beat = 0; const hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
      try {
        // (It is made while one still flies about, a little with every picture: how long that holds up any of them is the first number. Then from behind and a little above, as one comes in.)
        trader.drill = (f, held, dt) => { const run = course.run; run.ship = ship; run.who = f; Object.assign(hands, { x: 0, y: beat ? 0.15 : 0, beat }); ship!.aid(f, hands, dt); Object.assign(held, hands); ship!.step(f, hands, course.world, dt); };
        const cold = !ready; trader.call(line); const made = await fly(40, () => ready); there = 1; const { t } = now();
        put(createFlight(spec, { x: s.x - sn * 130, z: s.z + cs * 130, y: s.y + spec.stand + 14, heading: line.way, speed: 32 })); now().t = t; trader.call(line); there = 1;
        const lands = await fly(11, () => now().rest > 0.6), stood = now().rest > 0.6; if (!stood) return "ship: nobody landed, " + told(lands);
        const { walker: w } = out(); let last = performance.now();
        // Round the deck, along its edge, looking out over it and back.
        let k = 0; const walks = await fly(20, () => {
          const is = performance.now(), dt = Math.min(0.1, (is - last) / 1000), { at } = ship!; last = is; k += dt; life?.step(dt, null, null); const dx = w.x - at.x, dz = w.z - at.z, a = Math.atan2(dx * cs + dz * sn, (dx * sn - dz * cs) * 0.34) + 0.35;
          const x = sn * Math.cos(a) * 34 + cs * Math.sin(a) * 11.5 - dx, z = -cs * Math.cos(a) * 34 + sn * Math.sin(a) * 11.5 - dz, far = Math.hypot(x, z) || 1, by = Math.min(far, 2.1 * dt); w.x += x / far * by; w.z += z / far * by; w.yaw += Math.sin(k * 0.5) * 0.9 * dt; w.pitch = -0.25 + 0.2 * Math.sin(k * 0.7); return false;
        });
        // (Then somebody stands there and looks over the length of the deck.)
        { const { at } = ship!; w.x = at.x + cs * 6.5 - sn * 14; w.z = at.z + sn * 6.5 + cs * 14; w.yaw = line.way + 0.25; w.pitch = -0.2; } const all = model!, why = await blames((seconds) => fly(seconds, () => { life?.step(1 / 60, null, null); return false; }), [...["hull", "wares", "wings", "people"].map((name, k) => without(name, () => [all.group.children[k]])), without("smoke", () => [all.over]), ...parts]);
        back(); beat = 1; const off = await fly(5), n = model!.numbers;
        return "ship: " + (cold ? "making it " + told(made) + " (" + n.steps + " steps, the longest " + n.worst.toFixed(1) + " ms), " : "") + "landing " + told(lands) + ", on foot " + told(walks) + ", " + why + ", setting off " + told(off) + "; " + Math.round(n.triangles / 1000) + "k triangles, " + n.calls + " calls";
      } finally { trader.drill = null; lets(); gone = null; there = 0; run = null; }
    },
  };
  const crosses0 = (seed: number, f: Flight): Passage => { const way = f.heading + (seed % 2 ? -1 : 1) * (0.7 + 0.075 * (seed % 8)), back = 9 * AFTER; return { seed, x: Math.round(f.x + Math.sin(f.heading) * AHEAD - Math.sin(way) * back), z: Math.round(f.z - Math.cos(f.heading) * AHEAD + Math.cos(way) * back), way }; };
  return trader;
}

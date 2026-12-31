// Somebody is a guest in a haven: what is made ready while they stand on the table, going in through the gate and out again, and all they can do inside: walk about, turn the wheel over the well, sit down, look out of the window at their aircraft.
import { Color, Matrix4, type Object3D, Quaternion, Scene, Vector3, type PerspectiveCamera, type Texture } from "three";
import { allHeard, heardFrom, type Heard } from "./inside/heard";
import type { House } from "./inside/house";
import { NEAR } from "./inside/clearance";
import { keepOut } from "./inside/keep";
import { newLife, type Guest, type Life, type Said } from "./inside/life";
import { behind, inWhale, kindBehind, type Into } from "./inside/kinds";
import { layRooms } from "./inside/rooms";
import { createGuests, type Guests, type Lies, type Own } from "./render/inside/guests";
import { stepped } from "./inside/stepped";
import { sayInside } from "./inside/visit";
import { sayAfoot, type Deed, type OnFoot } from "./net/stroller";
import { nameAt, type Within } from "./net/within";
import type { Visitors } from "./visitors";
import type { Kind } from "./inside/trail";
import type { Seat, Spots } from "./inside/spots";
import { roomOf } from "./inside/table";
import type { Input } from "./input";
import { newGust, stepGust, type Gust } from "./inside/gust";
import { createFinding, type Finding } from "./find";
import { PIECES } from "./inside/tiles";
import { WORKS } from "./render/inside/kinds";
import { landed } from "./inside/folk";
import type { Rides, Works } from "./render/inside/works";
import { createDwellers, litIn, type Dwellers } from "./dwellers";
import { behindIt, mayBoard } from "./inside/whale/visit";
import { berthOf } from "./inside/whale/house";
import { createMatch, type Match } from "./match";
import { raiseInside, type Inside, type Raising } from "./render/inside";
import type { Shown } from "./render/inside/part";
import type { LandscapeStage } from "./render/stage";
import { UP, usual } from "./render/havens/outlook";
import { look, sightFor } from "./walk/eyes";
import { newWalker, walk, type Walker } from "./walk/walker";
import type { Haven } from "./world/havens";

export interface StayOptions {
  stage: LandscapeStage; input: Input; skins(): Texture; calm(): boolean;
  /** Covers the picture (1) or uncovers it (0) in so many milliseconds; `bright`: with light instead of darkness. */
  veil(to: number, ms: number, bright?: boolean): Promise<void>;
  /** Everything outside is hushed (true) or back (false). */
  within(on: boolean): void;
  /** One looks out of the window (true), or not any more; one has sat still for a while: words and buttons go. */
  gazes(on: boolean): void; rests(on: boolean): void;
  /** Which way the haven's wall lies from its table, and how far off it is. */
  wall(h: Haven): { face: number; far: number; /** From where one sees the aircraft, if something stands before the usual place (render/havens/outlook.ts). */ from: { x: number; y: number; z: number } | null };
  ear: Ear;
  /** Where fingers and the mouse are caught while one plays; whether somebody still has to show the guest how the game goes, and that somebody has. */
  glass: HTMLElement; knows(): number; learned(much: number): void;
  /** Whether the guest has that tile already; and now they have it. */
  has(piece: number): boolean; /** It has been taken from its pillar: from then on it is kept, whatever happens. Then it has been put away. */ keeps(piece: number): void; found(piece: number): void;
  /** One has been out in the middle of the last sea. */
  beenOut(): void;
  /** Friends who may be in the same haven. */
  friends: Visitors;
  /** For the belly of the whale: the aircraft one brings along; and that one is thrown out again, at the moment when nothing can be seen. */
  own(): Own; thrown(): void;
  /** Those of friends who are in there as well, by their seat in the group; null: it is not there. */ theirs(seat: number): Own | null;
  /** One has come to oneself in there: from now on time counts. */ wakes(): void;
}
/** What can be done just now with the button: its word (a key of the texts), and doing it. */
export interface Offer { says: "climbIn" | "climbOut" | "goOut" | "sitDown" | "getUp" | "play" | "oneMore" | "howTo" | "pushOff" | "goAshore"; act(): void }
export interface Stay {
  /** One is inside. */
  readonly on: boolean;
  /** One is inside, but looks out of the window: the desert is drawn, seen from there. */
  readonly gazing: boolean;
  readonly walker: Walker | null; readonly life: Life | null; readonly house: House | null;
  /** That part of the house is there. */
  ready(k: number): boolean;
  /** The room of this haven is ready to be walked into. */
  open(h: Into): boolean;
  /** It is being made ready: whoever stands before its gate has to wait a moment. */
  readies(h: Into): boolean;
  /** Once a picture while one stands on the table of a haven, or null: the rooms behind its gate are made ready, a little at a time. */
  near(h: Into | null, hour: number): void;
  enter(h: Into): void;
  readonly offer: Offer | null;
  /** The game, while one plays it. */
  readonly match: Match | null;
  /** The storm that passes over the roof now and then. */
  readonly gust: Gust; readonly inside: Inside | null; /** The boat of the last sea, once it is there. */ readonly boat: Rides | null;
  /** And something else, on a second button. */
  readonly also: Offer | null;
  /** What one can hold on to: the wheel, or what lies on the pillar; and how far one has got with it, 0 to 1. */
  readonly clasp: { says: Works["says"] | "pickUp"; much: number } | null;
  /** Out again; `then`: at the moment when nothing can be seen. */
  leave(then?: () => void): void;
  /** What one hears all the time where one is, and how large the room sounds; whether one has sat still for a while (then there is music). */
  readonly room: { size: number; sources: Heard[] } | null; readonly resting: boolean | "sea";
  /** One picture inside. */
  frame(dt: number, hour: number): void;
  /** One picture at the window: where the eye is in the world, and where it looks. */
  look(eye: Vector3, turn: Quaternion, dt: number): number;
  /** How bright it is to eyes that come from inside: more than 1 for a moment. */
  readonly dazzled: number; blink(dt: number): void; /** One holds on to something that works, or that holds one's aircraft. */ readonly holds: boolean;
  /** Back at once, without a fade: somebody has started something else. `comes`: it is just growing dark before the gate, and one is about to stand inside. */
  drop(): void; readonly comes: boolean; /** One has just been swallowed, and sees nothing yet. */ readonly dark: boolean;
  /** What the others hear of one while one is in here: where one is and what one does. Null: one is not. */
  readonly told: { foot: OnFoot; within: Within } | null;
  /** A friend has taken the tile of this house from its pillar: it does not lie there any more. */
  taken(): void;
}
/** What is to be heard of a visit: whatever happens once, and who speaks. (It is what the sound of the game offers: see audio/index.ts.) */
export interface Ear { says(voice: number, mood: Said["mood"], far: number, side: number): number; once(what: "cloth" | "pour" | "sit" | "rise" | "tile" | "wood" | "stone" | "lift" | "catch" | "breath" | "clank" | "anvil" | "oar" | "drop" | "step" | "shove" | "deep" | "dust" | "bell" | "heart" | "creak" | "song" | "blow" | "crunch" | "snap", far: number, side: number, hard?: number): void }
/** How fast eyes get used to another room (1/s); how long it takes to sit down (s); after how long words and buttons go. */
const USED = 1.1, SITS = 1.15, STILL = 4.5;
/** Whoever is swallowed sees nothing for so long at least; and no longer than that, whatever is not ready then (ms). */
const DARK = 1100, DARKEST = 9000, NEVER = 16000;
/** How long one takes to get onto one's feet in there (s), and how low one's eyes are at first (m). */
const RISES = 2.6, LOW = 1.12;
const smooth = (t: number): number => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k); }, near = (a: number): number => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;

export function createStay(o: StayOptions): Stay {
  const { stage, input } = o, cam = stage.camera as PerspectiveCamera, eye = new Vector3(), turn = new Quaternion(), about = new Quaternion(), sun = new Vector3(), Y = new Vector3(0, 1, 0), X = new Vector3(1, 0, 0);
  let raising: Raising | null = null, of: Into | null = null, on = false, moving = false, w: Walker | null = null, eyes = 1, dazzled = 1, t = 0, near0 = cam.near, before = 0;
  let spots: Spots | null = null, life: Life | null = null, works: Works | null = null, making: Generator<boolean, Works> | null = null, seat: Seat | null = null, sits = 0, still = 0, rests = false, gazing = false, looks = 0, bend = 0, match: Match | null = null, lies = false, crowd: Dwellers | null = null, peopled = false, finding: Finding | null = null, early: Seat | null = null, side: 0 | 1 = 0, turns = false, fresh = false, veiling = 0, tiles: [number, number] = [0, 0], pushed = 0, beenOut = false, laying: Generator<undefined, void> | null = null, gust: Gust = newGust(Math.random);
  /** One's own aircraft in there; since when one is in the dark of the whale's mouth (ms), and what one sees there. */
  let guests: Guests | null = null, sinks = 0, up = 0, lit: Dwellers["lit"] | null = null; const stuck: Lies = { held: 1, beat: 0, rises: 0, sits: false }, nothing = new Scene(); nothing.background = new Color(0, 0, 0);
  const guest: Guest = { x: 0, y: 0, z: 0, yaw: 0, pace: 0 };
  const rest = (yes: boolean): void => { if (yes !== rests) o.rests(rests = yes); }, gets = (): void => { if (seat) { o.ear.once("rise", 0, 0); if (seat.plays) plays(false); } seat = null; rest(false); },
    /** While one plays the mouse is free, and nobody walks. */
    plays = (yes: boolean): void => { match?.sit(yes, side); input.walk(!yes); if (!yes) life?.plays(null); }, heard: Heard[] = [], room = { size: 1, sources: heard };
  const from = (x: number, y: number, z: number): [number, number] => { const h = heardFrom(raising!.inside!.house, guest, x, y, z); return [h.far, h.side]; };
  const was = { x: 0, z: 0 }, was0 = { x: 0, z: 0 }, now0 = { x: 0, z: 0 };
  /* (Whoever is called away with the tile in their hands has it; and nobody stays behind in the boat.) */ const goes = (): void => { if (finding && (finding.holds || finding.find.state === "goes")) { finding.find.state = "gone"; o.found(PIECES[raising!.inside!.house.kind as Kind]); } works?.rides?.home(); guests?.back(); sinks = 0; turns = false; if (seat?.plays) match?.sit(false); on = false; w = null; seat = null; sits = 0; rest(false); if (gazing) { gazing = false; o.gazes(false); } stage.room = null; stage.mood.eyes = 1; stage.mood.near = 0; stage.mood.cabin = 0; cam.near = near0; cam.updateProjectionMatrix(); input.walk(false); input.walk(true); o.within(false); };
  /** Built and drawn once before anybody comes in: the gate waits for it, or whoever goes in would stand in the dark. But not for ever. */
  let owes = 0, latest = 0; function unseen(things: Object3D): void { const mine = raising; owes++; void warm(things).then(() => { if (raising === mine) owes--; }); }
  /** Its shaders are built and all of it has been drawn once, unseen. But nobody waits for that for ever. */
  const warm = (things: Object3D): Promise<void> => inWhale(of) && (!on || sinks) ? stage.early(things, false, "dark") /* (That one may well be in the air for minutes before it is dark.) */ : Promise.race([stage.early(things, false, true), new Promise<void>((done) => setTimeout(done, 30000))]);
  /** Whatever has been hung in a room since it was raised (what works there, the board, the tile): it is seen as soon as it is ready, and holds up no picture. */
  function reveal(inside: Inside): void { for (let k = 0; k < inside.house.parts.length; k++) for (const h of inside.part(k)?.fresh.splice(0) ?? []) void warm(h).then(() => { h.visible = true; }); }
  /** Rooms round the hall that are there, but have not been drawn yet: first comes whatever the gate waits for. */
  let rooms: Shown[] = [];
  function letGo(): void { owes = 0; rooms = []; o.friends.near(null); match?.dispose(); match = null; lies = false; finding?.dispose(); finding = null; guests?.dispose(); guests = null; lit = null; gust = newGust(Math.random); crowd?.dispose(); crowd = null; peopled = false; raising?.cancel(); raising = null; of = null; spots = null; life = null; works = null; beenOut = false; laying = null; making = null; }
  function gaze(yes: boolean): void {
    if (moving) return; moving = true; const mine = ++veiling; void o.veil(1, 170, true).then(() => { if (mine !== veiling) return; moving = false; if (!on) return; gazing = yes; o.gazes(yes); if (yes) { stage.room = null; cam.near = near0; cam.updateProjectionMatrix(); bend = 0; } else { stage.room = raising?.inside?.scene ?? null; eyes = 1.6; if (w) { const { out } = spots!; w.yaw = near(w.yaw + Math.PI); w.x -= Math.sin(out) * 0.62; w.z += Math.cos(out) * 0.62; } } looks = 0; void o.veil(0, 420, true); });
  }
  /** One stands in there. */
  function arrive(inside: Inside): void {
    on = fresh = true; const { house } = inside, { gate } = house.parts[0].room; w = newWalker(gate.x, gate.z, gate.yaw, { ground: (x, z) => gate.y ?? house.floor(x, z, 0) }); w.pitch = 0.05;
    near0 = cam.near; cam.near = NEAR; eyes = 1.4; stage.room = inside.scene; input.walk(false); input.walk(true); o.within(true);
  }
  /** In the whale's mouth it is dark, and nothing moves. In flight nothing may be drawn for the first time that holds up the picture: here it can be, one thing with each picture, and nobody sees it. Then one's aircraft folds its wings, and only then one's eyes open. */
  function sink(inside: Inside): void {
    const gone = performance.now() - sinks; if (!w) { if (gone < DARKEST && (owes > 0 || gone < DARK)) return; if (owes > 0) stage.hurry(); arrive(inside); if (guests) { const own = guests, { whale } = inside.house; own.take(o.own()); if (whale) whale.ends = (seat, what, out, hand) => own.ends(seat === whale.seat ? null : seat, what, out, hand); } return; }
    if (gone < DARKEST + 2000 && guests && !guests.settled) return; sinks = 0; up = 0; moving = false; o.wakes(); void o.veil(0, 1400);
  }
  /** Nothing of it has come over the net, for as long as anybody can wait: it lets one go again. */
  const spits = (): void => { goes(); moving = false; o.thrown(); void o.veil(0, 520); };
  const stay: Stay = {
    get on() { return on; }, get gazing() { return gazing; }, get walker() { return w; }, get life() { return life; }, get house() { return raising?.inside?.house ?? null; }, ready: (k) => !!raising?.inside?.ready(k), get dazzled() { return dazzled; },
    open(h) { return of === h && !!raising?.inside && peopled && !moving && (owes <= 0 || performance.now() > latest); },
    readies(h) { return of === h && !on && !moving && (!!laying || !!raising); },
    near(h, hour) {
      if (!h || !inWhale(h) && !("under" in h) && !roomOf(h as Haven)) { if (raising && !on && !moving) letGo(); return; }
      if (of !== h) { letGo(); of = h; before = performance.now(); laying = layRooms(kindBehind(h)); }
      const now = performance.now(), ms = Math.min(25, Math.max(sinks ? 12 : on ? 2.5 : 4, (now - before) * 0.1)); before = now;
      if (laying) { if (!stepped(laying, ms)) return; laying = null; const kind = Math.abs(h.i * 7 + h.j * 13), house = behind(h, kind); raising = raiseInside(house, o.skins(), true); spots = house.spots; life = newLife(house, kind * 31 + 17, hour); }
      // (`ms`: a tenth of a picture's time, 4 ms at least while somebody waits outside, 2.5 when they walk about in there. With slow pictures the gate would stay shut for a minute. The rooms round the hall are made ready while one is in there.)
      const inside = raising!.inside, ahead = owes > 0 && now < latest; if (inside && works && !ahead) reveal(inside); if (inside && peopled) { if (crowd) o.friends.near({ inside, crowd }); else if (inside.house.whale) o.friends.near({ inside, crowd: { lit: lit ??= litIn(inside) } }); }
      if (inside && !works) { making ??= WORKS[inside.house.kind]!(inside, inside.house); const s = stepped(making, ms); if (s) { works = s.value; making = null; /* (All of it, also what hangs in no room but goes along with the guest.) */ const all = inside.part(0)!.fresh.splice(0); owes++; const mine = raising; void warm(inside.scene).then(() => { for (const h of all) h.visible = true; if (raising === mine) owes--; }); } return; }
      // (Then the people, before anybody comes in: nobody shall see them appear. The first time they are drawn unseen, too.)
      if (inside && !peopled && !life!.people.length) { /* (Nobody lives there: nobody has to be made. And whoever is swallowed waits for nothing but the dark.) */ peopled = true; latest = now; return; }
      if (inside && !peopled) { crowd ??= createDwellers(inside); if (crowd.step(ms)) { peopled = true; const { gate } = inside.house.parts[0].room; for (let i = 0; i < 6; i++) crowd.show(life!, sun, stage.light, eye.set(gate.x, 1.6, gate.z), t, 0); unseen(crowd.folk.group); latest = performance.now() + 12000; } return; }
      if (inside && !ahead) { const mine = raising!; for (const p of rooms.splice(0)) void warm(p.group).then(() => mine.shows(p)); }
      const den = inside ? inside.part(inside.house.tile.part) : null; if (den && !finding) { const piece = PIECES[inside!.house.kind as Kind]; finding = createFinding(den, inside!.house, piece, o.has(piece)); return; }
      // (The board comes last of all, when the room it stands in is there.)
      const there = inside ? inside.part(inside.house.board.part) : null; if (there && !lies && raising!.done) { match ??= createMatch({ part: there, house: inside!.house, seed: h.i * 91 + h.j * 7 + 5, input, glass: o.glass, knows: o.knows, learned: o.learned, hears: (what, x, y, z, hard) => o.ear.once(what, ...from(x, y, z), hard) }); if (match.step(ms)) lies = true; return; }
      const mine = raising!, part = mine.step(ms); if (part) { /* (Its lamp has to hang there before anything is built: Three.js builds for so many lamps, whether something asks for them or not.) */ if (mine.inside!.house.berth) guests ??= createGuests(stage, mine.inside!); if (mine.inside!.part(0) === part) unseen(part.group); else rooms.push(part); }
    },
    enter(h) {
      // (Whoever is swallowed sees nothing at once, whatever is ready by then: what is missing is made in the dark.)
      if (inWhale(h) && of !== h && !on && !moving) stay.near(h, 12); const inside = raising?.inside; if (on || moving || of !== h || !inside && !inWhale(h)) return; moving = true; const mine = ++veiling;
      void o.veil(1, 230).then(() => {
        if (mine !== veiling) return; if (inWhale(h)) { on = true; near0 = cam.near; sinks = performance.now(); stage.room = nothing; o.within(true); return; }
        moving = false; /* (Whoever could not wait: what is left of it is done now, in the dark.) */ if (owes > 0) stage.hurry(); arrive(inside!); void o.veil(0, 420);
      });
    },
    get offer(): Offer | null {
      if (!w || moving || gazing) return null; if (seat) return sits >= 1 ? { says: "getUp" as const, act: gets } : null;
      const swum = raising?.inside?.house; if (swum?.whale) { const { visit } = swum.whale; return visit.over || sinks ? null : visit.seated ? visit.in >= 1 && !visit.beats ? { says: "climbOut", act: () => { visit.seated = false; input.walk(true); } } : null : /* (Whoever stands before something they could take wants that: the same key does both.) */ !spots?.works(w.x, w.y, w.z, w.yaw) && mayBoard(w, visit, swum.berth!) ? { says: "climbIn", act: () => { visit.seated = true; input.walk(false); o.ear.once("sit", 0, 0); } } : null; }
      const boat = works?.rides; if (boat?.on) { const at = boat.lands(); return at && { says: "goAshore" as const, act: () => { boat.leave(); if (w) { w.x = at.x; w.z = at.z; w.vx = w.vz = 0; w.y = raising!.inside!.house.floor(at.x, at.z, 0); } o.ear.once("step", 0, 0, 0.8); } }; } if (boat?.reaches(w.x, w.y, w.z)) return { says: "pushOff" as const, act: () => { boat.board(); pushed = boat.yaw; } };
      const hall = raising?.inside?.house, gate = hall?.parts[0].room.gate; if (hall && !hall.berth && gate && Math.abs(w.x) < 1.6 && Math.abs(w.y - (gate.y ?? hall.floor(gate.x, gate.z, 0))) < 1 && w.z > gate.z - 1.5 && /* (Not over the first look into the hall: whoever turns round wants to go.) */ Math.abs(near(w.yaw - gate.yaw)) > 1) return { says: "goOut" as const, act: stay.leave };
      const at = spots && o.friends.seat(spots, w, life?.people), s = at?.seat; if (!s) return null; const game = !!s.plays && lies, offer: Offer = { says: game ? "play" : "sitDown", act: () => { side = at.side; seat = game ? s : { ...s, plays: false }; early = !game && s.plays ? s : null; still = 0; o.ear.once("sit", 0, 0); if (game) plays(true); } }; return offer;
    },
    get also() { if (!seat?.plays || !match || sits < 1) return null; if (match.over) return { says: "oneMore" as const, act: () => match?.again() }; return match.says === null || match.says === "stonesTurn" || match.says === "stonesDots" ? { says: "howTo" as const, act: () => match?.explains() } : null; },
    get match() { return seat?.plays && leans > 0.6 ? match : null; },
    get clasp() {
      if (!w || seat || moving || gazing) return null; if (finding?.reach(w.x, w.y, w.z, w.yaw)) return { says: "pickUp" as const, much: finding.find.held };
      return works && spots?.works(w.x, w.y, w.z, w.yaw) ? { says: works.says, much: works.much } : null;
    },
    get room() { return on ? room : null; }, get resting() { return works?.rides?.on ? "sea" as const : rests; }, get gust() { return gust; }, get inside() { return raising?.inside ?? null; }, get boat() { return works?.rides ?? null; },
    leave(then) { if (!on || moving) return; moving = true; const mine = ++veiling, out = inWhale(of), late = out && (of as { visit: { visit: { over: string | null } } }).visit.visit.over === "late"; void o.veil(1, out ? 420 : 230, out && !late).then(() => { if (mine !== veiling) return; moving = false; goes(); dazzled = late ? 1 : 3.2; if (out) o.thrown(); else then?.(); /* (Whoever stays in there for good: what comes then is no longer up to this.) */ if (!late) void o.veil(0, out ? 900 : 520, out); }); },
    drop() { veiling++; if (on) goes(); moving = false; dazzled = 1; }, get comes() { return moving && !on; }, get dark() { return sinks > 0; }, get holds() { return on && turns; }, taken() { finding?.taken(); },
    get told() {
      if (!on || !w || !of) return null; const deed: Deed = finding?.holds ? "hold" : turns ? "turn" : "none", game = seat?.plays ? match?.told : null;
      const within: Within = { at: nameAt(of) }; if (works && !inWhale(of)) within.works = [works.much, raising!.inside!.house.opened, turns ? 1 : 0]; if (tiles[0]) within.tile = tiles; if (game) within.game = game;
      // (In a boat one goes as fast as it does, and sits.)
      const boat = works?.rides; if (boat?.on) { const { yaw, speed } = boat; within.boat = boat.told; return { foot: sayInside({ ...w, vx: Math.sin(yaw) * speed, vz: -Math.cos(yaw) * speed }, null, "sit", sayAfoot), within }; } return { foot: sayInside(w, seat, deed, sayAfoot), within };
    },
    blink(dt) { dazzled += (1 - dazzled) * (1 - Math.exp(-2.2 * dt)); if (dazzled < 1.01) dazzled = 1; },
    frame(dt, hour) {
      const inside = raising?.inside; if (sinks) { if (inside) sink(inside); else if (performance.now() - sinks > NEVER) spits(); } if (!w || !inside || !of || !spots) return; const { house } = inside, me = w, { legs } = input, open = (k: number): boolean => inside.open(k); t += dt;
      // (Whoever has sat down before the board was there: as soon as it is, the game begins.)
      if (early && lies && seat && sits >= 1) { seat = early; early = null; rest(false); plays(true); } else if (!seat) early = null;
      const boat = works?.rides, push = Math.hypot(legs.x, legs.y); if (finding?.holds) legs.x = legs.y = 0; if (seat && !seat.plays && sits > 0.9 && push > 0.35) gets();
      o.friends.begin(nameAt(of), spots, life, me, seat, side, dt); if (seat && o.friends.taken(seat, side)) gets(); works?.rides?.among(o.friends.mine, o.friends.fleet, o.friends.here, dt, (what, x, y, z, hard) => o.ear.once(what, ...from(x, y, z), hard));
      const whale = house.whale, swum = whale?.visit; if (dt > 0) {
        if (swum?.seated || whale && sinks) { me.vx = me.vz = me.pace = 0; me.steps.length = 0; }
        else if (seat) { me.yaw += legs.turn; me.pitch = clamp(me.pitch + legs.tilt, -1.1, 1.1); me.pace = 0; me.steps.length = 0; if (sits >= 1) me.yaw = seat.yaw + clamp(near(me.yaw - seat.yaw), -1.9, 1.9); still = Math.abs(legs.turn) + Math.abs(legs.tilt) > 0.002 ? Math.min(still, STILL - 2.5) : still + dt; rest(still > STILL && sits >= 1 && !seat.plays); }
        // (In a boat the same thumb rows. One looks about as one likes, and turns with the boat.)
        else if (boat?.on) { boat.row({ x: legs.x, y: legs.y }, dt, (what, x, y, z, hard) => o.ear.once(what, ...from(x, y, z), hard)); me.yaw += legs.turn + near(boat.yaw - pushed); pushed = boat.yaw; /* (While one gets in one turns to where the boat points.) */ if (boat.in < 1) { const k = 1 - Math.exp(-3.2 * dt); me.yaw += near(boat.yaw - me.yaw) * k; me.pitch -= me.pitch * k; } me.pitch = clamp(me.pitch + legs.tilt, -1.1, 1.1); me.x = boat.x; me.z = boat.z; me.y = house.floor(me.x, me.z, 0); me.pace = 0; me.steps.length = 0; }
        else { legs.burden = 1; was0.x = me.x; was0.z = me.z; walk(me, legs, { ground: (x, z) => { const y = house.floor(x, z, me.y); return y === -Infinity ? me.y : y; }, firm: () => 1 }, [(at, y) => { o.friends.apart(at, y, dt); keepOut(house, life, at, was0, y, open); }], dt); if (house.winds) { const a = house.winds(was0.x, was0.z, me.y), b = house.winds(me.x, me.z, me.y); if (a !== null && b !== null) me.yaw += near(b - a); } }
        if (seat && sits < 1) { const k = 1 - Math.exp(-4.5 * dt); me.yaw += near(seat.yaw - me.yaw) * k; me.pitch += (seat.pitch - me.pitch) * k; } sits = clamp(sits + (seat ? dt : -dt) / SITS, 0, 1);
        if (whale) whale.me = sinks ? null : me; turns = !!works && !seat && !swum?.seated && input.holds && spots.works(me.x, me.y, me.z, me.yaw); const theirs = !!works && !whale && o.friends.held(works, house, fresh); fresh = false; if (!whale || !sinks) works?.step(turns || theirs, dt, (what, x, y, z, hard) => o.ear.once(what, ...from(x, y, z), hard));
        if (swum?.over && !moving) stay.leave();
        if (!seat) for (const [k, z, x0, x1] of house.cloths) { house.into(k, guest.x, guest.z, was); house.into(k, me.x, me.z, now0); if ((was.z - z) * (now0.z - z) < 0 && now0.x > x0 && now0.x < x1) o.ear.once("cloth", 0.4, 0, Math.min(1, me.pace / 2)); }
        guest.x = me.x; guest.y = me.y; guest.z = me.z; guest.yaw = me.yaw; guest.pace = me.pace; life?.step(dt, guest); for (const q of life?.said ?? []) { const p = life!.people[q.who]; if (p && !o.ear.says(p.id % 12, q.mood, ...from(p.x, p.y + 1.5, p.z))) p.speaks = 0; }
        for (const p of life?.people ?? []) if (p?.does === "hammers" && p.at && p.pace < 0.05) { const hard = landed(t - dt, t); if (hard > 0) { const [far, side] = from(p.at[0], p.at[1], p.at[2]); if (far < 24) o.ear.once("anvil", far, side, hard); } }
        room.size = allHeard(house, guest, works?.runs ?? 0, heard);
        // Whoever stands at the window and looks out for a moment sees what is there.
        looks = !seat && !moving && spots.window(me.x, me.y, me.z, me.yaw) ? looks + dt : 0; if (looks > 0.35) gaze(true);
      }
      look(me, 0, o.calm(), eye, turn); if (whale && works) risen(house, dt); if (boat) { if (boat.in > 0) { const roll = boat.eyes(aim), k = smooth(boat.in); if (boat.on || k > 0.02) { eye.lerp(aim, k); if (!o.calm()) turn.multiply(about.setFromAxisAngle(aim.set(0, 0, 1), roll * k)); } } if (!boat.on && me.pace > 0.2) boat.wades(me.x, me.z); if (boat.been && !beenOut) { beenOut = true; o.beenOut(); } } const s = last ?? seat; if (seat) last = seat; if (s && sits > 0) { const k = smooth(sits); eye.set(eye.x + (s.eye[0] - eye.x) * k, eye.y + (s.eye[1] - eye.y) * k + 0.05 * Math.sin(Math.PI * k), eye.z + (s.eye[2] - eye.z) * k); } else if (!seat) last = null;
      // Over the board one looks as the game wants it, and comes there softly.
      let lens = sightFor(cam.aspect); if (match && lies) { o.friends.plays(match, life); const playing = seat?.plays ? 1 : 0; leans = clamp(leans + (playing ? dt : -dt) / 1.3, 0, 1); if (leans > 0) { const v = match.seen(cam.aspect, o.calm()), k = smooth(leans); eye.lerp(at.set(...v.eye), k); about.setFromRotationMatrix(M.lookAt(at, aim.set(...v.look), Y)); turn.slerp(about, k); lens += (v.fov - lens) * k; } match.frame(dt, t, cam, [eye.x, eye.y, eye.z]); const { other } = match; if (playing) life?.plays(other); }
      cam.position.copy(eye); cam.quaternion.copy(turn); wide += ((rests ? 5 : 0) - wide) * (1 - Math.exp(-0.5 * dt)); const fov = lens + wide - 5 * (swum ? smooth(swum.in) : 0); if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== NEAR) { cam.fov = fov; cam.near = NEAR; cam.updateProjectionMatrix(); } cam.updateMatrixWorld();
      stepGust(gust, dt, Math.random); inside.over = life!.over = gust.over; works?.show(t, gust.over, cam); if (finding) { finding.borne(o.friends.bears(house)); const what = finding.frame(dt, input.holds && finding.reach(me.x, me.y, me.z, me.yaw), push > 0.35, cam, o.calm(), t); if (what === "takes") { tiles = [tiles[0] + 1, PIECES[house.kind as Kind]]; o.keeps(PIECES[house.kind as Kind]); o.ear.once("tile", 0.3, 0, 1); } else if (what === "has") o.found(PIECES[house.kind as Kind]); }
      // (Into the room's own space: its gate looks to the table, and away from the wall.)
      const { dir } = stage.light, c = Math.cos(of.wall), n = Math.sin(of.wall); sun.set(c * dir.x + n * dir.z, dir.y, -(n * dir.x - c * dir.z));
      const night = Math.max(0, Math.min(1, hour < 12 ? (6.6 - hour) / 0.9 : (hour - 17.4) / 0.9)); /* (Who bends over the board sees it better after a moment: it lies in the shade of the lamp above it.) */ const want = inside.update(sun, stage.light, eye, t, night, cam.getWorldDirection(aim)) * (1 + 0.85 * smooth(leans)); eyes += (want - eyes) * (1 - Math.exp(-USED * dt)); for (const k of inside.drawn) { house.way(k, was); o.ear.once("cloth", ...from(was.x, 1.6, was.z), 0.8); } if (whale && guests) { stuck.held = swum!.much.reduce((n, m) => n + 1 - m, 0) / 3; stuck.beat = swum!.seated ? whale.beat() * smooth(swum!.in) : 0; stuck.rises = 1.5 * (swum!.beats / 1.3) ** 2; stuck.sits = swum!.in > 0.5; guests.among(whale.mates.flatMap((m) => { const own = o.theirs(m.seat); return own ? [{ ...own, seat: m.seat, berth: berthOf(m), held: m.much.reduce((n, v) => n + 1 - v, 0) / 3, beat: 0, rises: 0, sits: m.seated }] : []; })); if (lit) (lit.uniforms.uEyeAt.value as Vector3).copy(eye); } guests?.frame(t, dt, stuck); crowd?.show(life!, sun, stage.light, eye, t, dt, cam.getWorldDirection(aim)); o.friends.show(house, inside, match, eye, aim, t, dt); stage.mood.eyes = eyes; stage.mood.rush = stage.mood.heat = stage.mood.dust = 0; stage.mood.near = 1;
    },
    look(to, way, dt) {
      const h = of as Haven /* (Only havens have a window.) */, { face, far, from } = o.wall(h), { legs } = input, me = w!; bend = clamp(bend + legs.turn, -0.55, 0.55); me.pitch = clamp(me.pitch + legs.tilt, -0.5, 0.35); looks += dt;
      // (Whoever moves steps back into the room.)
      if (looks > 0.6 && Math.hypot(legs.x, legs.y) > 0.35) gaze(false);
      /* (Before the wall and all that hangs out of it, and no farther than one can make out one's aircraft; where something has been built across that, from beside it.) */ const breath = o.calm() ? 0 : 0.012 * Math.sin(t += dt), off = usual(far); if (from) to.set(from.x, from.y + breath, from.z); else to.set(h.x + Math.sin(face) * off, h.table.top + UP + breath, h.z - Math.cos(face) * off);
      const ax = h.x - to.x, az = h.z - to.z; way.setFromAxisAngle(Y, -(Math.atan2(ax, -az) + bend)).multiply(about.setFromAxisAngle(X, -Math.atan2(to.y - h.table.top - 1.5, Math.hypot(ax, az)) + me.pitch * 0.6)); return 40;
    },
  };
  /** In the belly of the whale: first one gets up from the sand; and whoever climbs into their aircraft sees it from behind, with the light before it. */
  function risen(house: House, dt: number): void {
    up = Math.min(RISES, up + dt); const k = o.calm() ? 1 : smooth(up / RISES), { visit } = house.whale!; if (k < 1) { eye.y -= LOW * (1 - k); turn.multiply(about.setFromAxisAngle(X, 0.30 * (1 - k))).multiply(about.setFromAxisAngle(aim.set(0, 0, 1), 0.22 * (1 - k))); }
    if (visit.in <= 0) return; const v = behindIt(house.berth!), s = smooth(visit.in), shake = o.calm() ? 0 : 0.03 * visit.beats; at.set(...v.eye).x += shake * Math.sin(t * 37); at.y += shake * Math.sin(t * 43 + 1) + 0.6 * visit.beats; eye.lerp(at, s); about.setFromRotationMatrix(M.lookAt(at, aim.set(...v.look).setY(v.look[1] + 1.4 * visit.beats), Y)); turn.slerp(about, s);
  }
  let last: Seat | null = null, wide = 0, leans = 0; const at = new Vector3(), aim = new Vector3(), M = new Matrix4(); return stay;
}

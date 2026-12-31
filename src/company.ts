// Flying together, as the game sees it: opens a group on the title, takes everybody to where a leg begins, shows the others, and in a haven asks what is next.
// The rules are in run/together.ts, one's own part in convoy.ts, who is there in net/crew.ts; here all of that meets the picture.
import { Vector3 as Vec, type IUniform, type Vector3 } from "three";
import { createConvoy, havenAt, greatOn, waysFrom, type Convoy, type Place } from "./convoy";
import type { Controls, World } from "./core/types";
import type { Course } from "./course";
import type { Flight } from "./flight/flight";
import { SPECS, type Craft } from "./flight/spec";
import { createCrowd, type Crowd } from "./crowd";
import type { Within } from "./net/within";
import type { Pilots } from "./render/pilot";
import type { Heard } from "./hauling";
import type { LoadModel } from "./render/load";
import type { Hook } from "./render/loads/ropes";
import type { Load, LoadKind } from "./run/load";
import { createFriends } from "./friends";
import { createCrew, type Crew, type Person } from "./net/crew";
import type { Friend } from "./net/friend";
import type { Line, Refused } from "./net/line";
import type { OnFoot, Stroller } from "./net/stroller";
import type { OnDeck } from "./net/told";
import type { SharedShip } from "./run/together";
import type { Roams } from "./trader";
import { fromShip } from "./net/ondeck";
import type { Pose } from "./world/ship-way";
import type { Fellow } from "./belly";
import { footprint, type Craft as Model } from "./render/craft";
import type { Own } from "./render/inside/guests";
import type { SailId } from "./render/craft/sails";
import type { LandscapeStage } from "./render/stage";
import { createTrails } from "./render/trails";
import { wayOf, type Offer, type Way } from "./run/journey";
import { canLeave } from "./run/afoot";
import { again, BURNS } from "./run/together";
import type { Other } from "./stranger";
import { called, createCrewUi, type Mate, type Row } from "./ui/crew";
import { createSignalUi } from "./ui/signals";
import { C, inRow } from "./ui/crew-texts";
import { T } from "./ui/texts";
import type { HavenUi } from "./ui/haven";
import { createMeeting } from "./ui/meeting";
import { later } from "./world/day";
import { nearestStone } from "./world/places";
import type { Downed } from "./world/fallen";
import { ladderOf } from "./world/ladders";
import type { Near } from "./world/rocks";

/** Letters and figures nobody mixes up. */
const SIGNS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
export const newCode = (): string => Array.from(crypto.getRandomValues(new Uint8Array(5)), (v) => SIGNS[v % SIGNS.length]).join("");
/** Speed at which all fly on by themselves until the word is given (m/s). */
const SILENCE: Heard = { rings: 0, groans: 0, strained: 0, tore: false, others: 0, knocks: 0 };
/** Which of the four signals warns. */
const DANGER = 1;
/** Nothing heard of a pilot for so long (s): whoever sits behind takes the stick. */
const QUIET = 2;
const AHEAD = 38;
/** So near to where the whale has swallowed somebody it hears those who fly over it (m). */
const LOUD = 420;
/** So long before all fly on whoever is still inside, or on foot on the table, is brought back to their aircraft (s): that takes a moment of darkness. */
const BACK = 1.1;
/** Where the others fly beside one on the title: to the right, away from the eye, up (m). */
const BESIDE = [[-19, 13, 1], [23, 20, 2], [-4, 42, 6]] as const;

export interface Company {
  /** There is a group, and one flies with it (or looks on). */
  readonly on: boolean; readonly aloft: boolean;
  /** How many of the others are drawn. */
  readonly inSight: number;
  /** Through whose eyes one looks. */
  readonly watched: Friend | null;
  /** On whose second seat one sits, and where the eyes are there (in the scene) and which way the seat faces. */
  readonly carried: Friend | null; seat(eye: Vector3): { heading: number } | null;
  /** What is broken on the aircraft that carries one: which place, where it is in the scene, and whether there is anything to mend it with; and that it is done. */
  sores(each: (place: number, kind: "cloth" | "rib" | "cable", at: { x: number; y: number; z: number }, able: boolean) => void): void; mended(place: number): void;
  /** On foot beside a wreck. */
  readonly downed: boolean;
  /** Close to a friend's aircraft that is tied down. */
  sheltered(at: { x: number; z: number }): boolean;
  /** What the button does for somebody without an aircraft, and what else they can do; `at`: where they stand. */
  can(at: { x: number; z: number } | null): { says: string; act(): void } | null; else(): { says: string; act(): void } | null;
  /** The player may hold the stick already. */
  readonly free: boolean;
  readonly crew: Crew | null;
  /** The way "together" is chosen on the title: a group is opened, or the one with this code is looked for. */
  open(code?: string): Promise<void>; close(): void;
  /** What stands on the plate of the title, and the word on its button. */
  plate(): { line: string; go: string; ready: boolean };
  /** The button of the title. */
  press(): void;
  /** Three times a picture: what has been heard and what follows from it; before the camera is placed, where the others are; and after that everything that depends on it. */
  begin(now: number): void;
  frame(now: number, dt: number, at: { view: number; title: boolean }): void;
  after(dt: number, title: boolean): void;
  step(now: number, dt: number): void;
  /** One's own aircraft lies in the sand, and the dust has settled. True: one looks on now. */
  fallen(): boolean;
  /** The hour of the day, the same for all. */
  readonly hour: number;
  /** Hands that beat once more on the table of a haven. */
  out(): void;
  /** A signal to the others: 0 follow me, 1 danger, 2 I need help, 3 thanks. */
  sign(which: number): void;
  /** One says where it goes: one has opened the group. */
  readonly leads: boolean;
  /** Where the way up to the haven begins for whoever has come down near it, on foot; null: it is too far, or there is none. */
  ladder(at: { x: number; z: number }): { x: number; y: number; z: number } | null;
  /** The great load of this leg; and whether it hangs from one's own aircraft. */
  readonly load: Load | null; readonly tows: boolean;
  /** The group roams; and to somebody, wherever they are. */
  readonly roams: boolean; visit(who: string): void;
  /** What friends who roam need for the trader's ship; null: they do not roam. */
  readonly ship: Roams | null;
  /** Where friends' aircraft stand on it. */
  readonly decks: readonly OnDeck[];
  /** One may be a guest in the haven on whose table one stands; and it is time to go back to one's aircraft from there, for all fly on. */
  readonly hosted: boolean; readonly calls: boolean;
  /** Seconds until all fly on, if that is settled; and who of the others is inside of that haven (see `nameAt`). */
  readonly soon: number | null; inside(at: string): boolean;
  /** Those who are in the belly of the whale as well, and how loud the others are over its back, 0 to 1; the aircraft of one of them (by the seat in the group). One has stayed in there for good: for the group that is a loss like every other. */
  readonly eaten: { fellows: Fellow[]; loud: number }; eatenBy(seat: number): Own | null; swallowed(): void;
  /** Somebody in the group stands before the open stair beside Varrak, or is down there: then it is open to all of them. */
  opened(): boolean;
  /** While one is inside, in place of `frame` and `after`: names and signals. `spot`: where somebody is to be seen who is in the same house, on the screen, how far off (m) and on which side one hears them; null: they are not. */
  indoors(dt: number, spot: (id: string) => { x: number; y: number; front: boolean; far: number; side: number; hidden: boolean } | null): void;
  /** The figures of the group, once there are any. */
  readonly pilots: Pilots | null;
  /** The aircraft of the others on this leg, for whoever waits to be fetched; whether a friend sits behind oneself; and one's own place (src/stranger.ts). */
  readonly fleet: readonly Other[]; readonly taken: boolean; readonly place: number;
  /** Everybody else, for the map. */
  readonly mates: readonly { id: string; name: string; seat: number; x: number; z: number; heading: number }[];
  setLevel(level: number): void;
}

export function createCompany(o: {
  root: HTMLElement; title: HTMLElement; stage: LandscapeStage; sand: Record<string, IUniform>; world: World; course: Course; havenUi: HavenUi;
  /** One's own model, and one's flight as it is in this picture. */
  body(): Model; seen(): Flight;
  /** All of a sudden one is on foot: there, beside a wreck that lies here. */
  strand(at: { x: number; z: number }, wreck: { x: number; z: number; turn: number }): void;
  /** One's pictures stood still for so long (s): one's aircraft has flown on by itself meanwhile, as all others have seen it. */
  missed(seconds: number): void;
  /** Everybody is down, and one stands there still: that is the end. */
  ends(): void;
  /** One sits behind somebody now, or does not any more. */
  mount(on: boolean): void;
  /** Makes an aircraft ready that one may have to fly; true once it is. And: one flies it from now on, from where it is. */
  ready(kind: Craft): boolean; grab(from: Friend): void;
  /** Who lies out there. */
  wrecks(list: readonly Downed[] | null): void;
  /** It grows dark, something happens, and light again. */
  dark(then: () => void): void;
  /** Oneself on foot, the wind at the ground, and something to say for a moment. */
  walker(): { x: number; y: number; z: number; yaw: number } | null; wind(x: number, z: number): { x: number; z: number }; tell(text: string): void;
  /** What is in the middle of one's view: the ground, a rock, or far out in the air. */
  looks(): { x: number; y: number; z: number };
  line(code: string): Promise<Line | Refused | null>; code(): string; name(): string;
  own(): { kind: Craft; sail: SailId | null; f: Flight; hands: Controls };
  /** Oneself on foot, and what the hands do; and the haven one is inside of, if one is (then the first is in the space of its house). */
  afoot(): OnFoot | null; within(): Within | null; opens(): boolean;
  /** More than half want to fly on while somebody is still inside: a horn, `far` away (m). And a signal from somebody in the same house, or from outside of it. */
  horn(): void; heard(which: number, far: number, side: number): void;
  hour(): number;
  /** Where a free flight is to begin, whether with a storm, and at which hour; null: it is to be a journey. */
  free(): { x: number; z: number; heading: number; storm: boolean; hour: number } | null;
  /** Somewhere else, behind a veil if it is far: calls `there` once one's aircraft flies or stands there. */
  take(at: () => Place, hour: number, far: boolean, there: () => void): void;
  /** One looks on: one's own aircraft is not seen, and goes where the friend goes. */
  watch(on: boolean): void;
  /** A signal is heard: from oneself (0 m), or from somebody there. */
  sound(which: number, at: { x: number; y: number; z: number } | null): void;
  /** Where something is on the screen. */
  project(x: number, y: number, z: number): { x: number; y: number; front: boolean };
  /** The group's code, for Toki; null: there is none any more. */
  told(code: string | null): void;
  /** The end of a journey: points together, havens. Gives back the best so far. */
  over(points: number, havens: number): number;
  /** Something has been done that is only possible together. */
  feat(id: "rescue" | "four" | "load"): void;
  /** The model of a great load; and what is heard of it in this picture: `at` where it is, `tore` one's own rope, `others` somebody else's. */
  build(kind: LoadKind): LoadModel; hauls(at: { x: number; y: number; z: number }, h: Heard, dt: number): void;
  /** What one says of the trader's ship: whether one's aircraft stands on it, and whether one walks there; and a friend's aircraft, or a friend on foot, brought to where they are on it as one sees it oneself. */
  deck(): { deck: OnDeck | null; strolls: boolean }; seats(f: Flight, at: OnDeck): void; brings(who: Stroller, at: { x: number; y: number; z: number; yaw: number }): void;
  /** One's flight clock has been set to the group's by so much more (s). */ slips(by: number): void;
  /** Where that ship is, how high its deck lies there, and nothing of it if there is none. */ ship(): Pose | null; planks(x: number, z: number, y: number): number;
  leave(): void; dress(): void; copy(code: string): Promise<boolean>;
  /** One fetches somebody who is stranded; they sit behind one. */
  fetches(): boolean; guest(): boolean;
}): Company {
  const friends = createFriends(o.stage.scene, o.stage.renderer, o.stage.numbers.quality), thread = createTrails(o.stage.light), wrecks = new Map<string, Downed>(), ui = createCrewUi(o.root), meeting = createMeeting(o.title);
  let crew: Crew | null = null, convoy: Convoy | null = null, code = "", note = "", opening = 0, watched: Friend | null = null, watching = "", looks = false, last = 0, asked = "", stage = "meets", plated = false, landed = 0, dressed = "";
  const beside = new Map<string, Friend & { f: Flight }>(), signed = new Map<string, number>(), fixed = new Map<string, number>(), marks = new Map<string, { seat: number; at: readonly [number, number, number]; left: number }>(), signals = createSignalUi(o.root, [C.follow, C.danger, C.help, C.thanks, C.signal]);
  const sore = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }; let done0 = -1; // the place one has just mended, until the pilot's game has said so too
  let wished = 0, was0 = 0; // for how long yet a press counts that nobody could answer (s); when the last picture was (ms)
  let since = 0; // seconds until one may signal again: a horn needs its breath
  let until = 1; // when all fly on, as it was in the last picture (0: that waited for somebody)
  const name = (p: Person | undefined): string => p ? called(p.name, p.seat) : "";
  /** Whoever is on the trader's ship is where it is in this picture. `heard`: they have just been moved on, those on foot in its own space. */
  const strolls = new Map<string, { x: number; y: number; z: number; yaw: number }>();
  let figures: Pilots | null = null; // who has been told of the ship
  function onDeck(heard: boolean): void {
    for (const p of crew!.people.values()) { if (p.me) continue; if (p.deck && p.friend) o.seats(p.friend.f, p.deck); if (!p.strolls || !p.walks) { strolls.delete(p.id); continue; } if (heard) { const { x, y, z, yaw } = p.walks; strolls.set(p.id, { x, y, z, yaw }); } const at = strolls.get(p.id); if (at) o.brings(p.walks, at); }
    if (strolls.size && crowd?.pilots && crowd.pilots !== figures) { figures = crowd.pilots; fromShip(figures, () => strolls.size ? o.ship() : null); }
  }
  /** (It sets one's flight clock to that of the group, and the ship must not run away under one.) */
  function convoyOn(now: number): void { const { f } = o.own(), { t } = f; convoy?.frame(now); if (o.own().f === f && f.t !== t) o.slips(f.t - t); }
  const keeper = (): boolean => !!crew && crew.keeper === crew.me && !!crew.me;
  const others = (): Person[] => crew ? [...crew.people.values()].filter((p) => !p.me && p.friend?.there) : [];

  // (Whoever closes the page is gone; whoever only puts it away is not.)
  addEventListener("pagehide", () => crew?.bye());
  // (Pictures stop while one travels or the page is hidden. As long as somebody looks, the others go on hearing of one.)
  setInterval(() => { const now = performance.now(); if (crew && !document.hidden && now - last > 180) { crew.step(now); onDeck(true); convoyOn(now); } }, 100);

  let crowd: Crowd | null = null; // (its shaders are nobody's business who flies alone)
  let clock = 0, origin = { x: 0, z: 0 }, list: (readonly [string, Friend])[] = [], carried: Friend | null = null; // the time of this picture (ms); where the scene's middle was when the others were placed; who they are; whose seat one has
  o.stage.over.add(thread.mesh); thread.mesh.visible = false;
  /** The torn air behind the wingtips of whoever flies in front: it shows where one would be carried, and glows once one is. */
  let leads = "";
  function streaks(f: Flight, t: number, dt: number): void {
    let who = "", least = 150; const { carries } = o.course.run.wing;
    if (!watched && !carried && !f.onSand && !o.walker()) for (const [id, p] of list) {
      const g = p.f, dx = g.x - f.x, dz = g.z - f.z, far = Math.hypot(dx, dz, g.y - f.y);
      if (far < least && !g.onSand && dx * f.vx + dz * f.vz > -4 * f.speed && (g.vx * f.vx + g.vz * f.vz) > 0.7 * g.speed * f.speed) { least = far; who = id; }
    }
    const on = friends.flying.get(who); thread.mesh.visible = !!on;
    if (leads !== who) { leads = who; thread.clear(); }
    if (!on || dt <= 0) return;
    on.body.group.updateMatrixWorld(); thread.update(on.f, on.body.tips, on.body.group, o.stage.origin, o.stage.dim, t, (0.8 + 1.2 * carries) * Math.min(1, (150 - least) / 60));
  }
  /** The great load: built while all choose their way, a little in every picture, and shown as long as this leg has it. */
  let huge: LoadModel | null = null, fate = "", tore = false, shown: Load | null = null;
  let prepared: 0 | 1 | 2 = 0; // its shaders: not asked for, being built, used once
  function carry(flying: ReadonlyMap<string, { body: Model }>, f: Flight, t: number, dt: number): void {
    const s = crew!.shared, { haul } = convoy!, { load } = haul, kind = load?.kind ?? (s.stage === "haven" && crew!.people.size > 1 ? s.offers.map((at) => greatOn(s, at)).find((g) => g)?.kind : undefined);
    if (huge && huge.kind !== kind) { huge.dispose(); huge = null; prepared = 0; }
    if (kind && !huge) { huge = o.build(kind); o.stage.scene.add(huge.group); }
    if (!huge) return;
    const there = huge.build(1.5); if (there && !prepared) { prepared = 1; const mine = huge; void o.stage.early(mine.group).then(() => { if (huge === mine) prepared = 2; }); } huge.group.visible = prepared === 2 && !!load; if (load !== shown) { shown = load; huge.clear(); if (!load) o.hauls(f, SILENCE, dt); } if (!load) return;
    if (there) {
      const hooks: Hook[] = [], { origin: at } = o.stage; let dress: Model["textures"] | null = null;
      for (const { id } of load.ropes) {
        const on = flying.get(id) ?? flying.get(id === convoy!.steers ? crew!.me : ""); if (!on) continue;
        on.body.hitch(2, spot); const a = { x: spot.x + at.x, y: spot.y, z: spot.z + at.z }; on.body.hitch(3, spot); hooks.push({ id, ax: a.x, ay: a.y, az: a.z, bx: spot.x + at.x, by: spot.y, bz: spot.z + at.z }); dress ??= on.body.textures;
      }
      const cam = o.stage.camera.position, wind = o.wind(load.x, load.z);
      huge.show({ load, hooks, dress, eye: { x: cam.x + at.x, y: cam.y, z: cam.z + at.z }, origin: at, wind, ground: o.course.world.ground, light: o.stage.uniforms.uLamp.value as Vector3, t, dt });
    }
    const h = haul.heard(); o.hauls(load, h, dt);
    if (h.tore && !tore) { tore = true; o.tell(C.toldTore); }
    if (load.fate !== fate) { const was = fate; fate = load.fate; if (was) { if (fate === "there") { o.tell(C.toldHome); if (haul.holds) o.feat("load"); } else if (fate === "lost" && !tore) o.tell(C.toldGone); } }
  }
  const spot = new Vec();
  /** Somebody lies there from now on. */
  function wreck(id: string, x: number, z: number, turn: number, kind: Craft, fell: number): void {
    if (wrecks.has(id)) return;
    wrecks.set(id, { x, z, turn: Math.atan2(Math.sin(turn), Math.cos(turn)), craft: kind, fell, leg: Math.min(40, crew!.shared.leg?.n ?? 1), name: "" }); o.wrecks([...wrecks.values()]);
  }
  const key = (id: string): string => id + "/" + crew!.shared.seed + "/" + crew!.shared.leg?.n;
  /** On foot, one's own aircraft lying where it is; or, if there is nowhere to stand, one looks on. */
  function strand(at: { x: number; z: number } | null, mine: boolean): void {
    const { f, kind } = o.own(), here = { x: f.x, z: f.z, turn: f.heading };
    if (mine) wreck(key(crew!.me), f.x, f.z, f.heading, kind, f.t);
    if (at) { o.strand(at, here); o.tell(C.toldDown); } else { o.tell(C.toldSea); choose(); }
  }
  /** Roaming, one's aircraft is lost or one wants to be with somebody: in the air again behind them, or behind the nearest. */
  function behind(who = ""): void {
    const { f } = o.own(); let g: Flight | null = null, least = Infinity;
    for (const p of others()) { const q = p.friend!.f, d = p.id === who ? -1 : Math.hypot(q.x - f.x, q.z - f.z); if (d < least && !q.crashed) { least = d; g = q; } }
    const h = g?.heading ?? f.heading, x = g ? g.x - Math.sin(h) * 70 + Math.cos(h) * 26 : f.x, z = g ? g.z + Math.cos(h) * 70 + Math.sin(h) * 26 : f.z, low = o.world.ground(x, z);
    let up = Math.max(45, (g?.y ?? 0) - low + 4); while (up < 400 && nearestStone(x, low + up, z, near).d < 30) up += 20;
    look(null); o.mount(false); o.take(() => ({ x, z, heading: h, up, stands: null }), it.hour, Math.hypot(f.x - x, f.z - z) > 2500, () => convoy?.anew());
  }
  const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null }, roams = (): boolean => crew?.shared.stage === "roams";
  function put(at: Place, there: () => void): void {
    const s = crew!.shared, { leg } = s, now = crew!.time(performance.now()), first = !at.stands && leg;
    look(null);
    // Whoever takes longer to get there comes in where the others are by now.
    const place = (): Place => { const by = first ? AHEAD * Math.max(0, crew!.time(performance.now()) - (leg!.began - 6)) : 0; return { ...at, x: at.x + Math.sin(at.heading) * by, z: at.z - Math.cos(at.heading) * by }; };
    const { f } = o.own();
    o.take(place, hourOf(now), !!first || Math.hypot(f.x - at.x, f.z - at.z) > 2500, there);
  }
  /** The hour goes on in whole steps of ten seconds from where the group began, so that every device comes to the same. */
  let told = { from: -1, steps: 0, hour: 0 };
  function hourOf(t: number): number {
    const { hour, dawn } = crew!.shared, from = hour + dawn * 100; t = Math.max(0, t - dawn); const steps = Math.floor(t / 10);
    if (told.from !== from || steps < told.steps) told = { from, steps: 0, hour };
    while (told.steps < steps) { told.hour = later(told.hour, 10); told.steps++; }
    return later(told.hour, t - 10 * steps);
  }
  /** Through somebody's eyes, or through one's own again. */
  function look(who: Person | null): void {
    const f = who?.friend ?? null, was = watched; watching = who?.id ?? ""; watched = f;
    if (!!f !== !!was) o.watch(!!f);
  }
  /** Whoever flies is the best to look at, then who has come down somewhere, then who is in the haven; and last of all whoever is in the belly of the whale: there one only sees where it went down. */
  function choose(): void {
    const now = crew!.people.get(watching), good = (p: Person): number => (({ flies: 3, lands: 2, arrived: 1 } as Record<string, number>)[p.facts.doing] ?? 0) * (p.facts.eaten ? 0.1 : 1);
    if (now?.friend && good(now) === 3) { watched = now.friend; return; }
    const best = others().filter((p) => good(p) > 0).sort((a, b) => good(b) - good(a) || (a.id === watching ? -1 : b.id === watching ? 1 : 0))[0] ?? null;
    if (best?.id !== watching || !watched) look(best); else watched = best.friend;
  }

  /** In the haven: first what to improve, then where to. */
  function ask(): void {
    const s = crew!.shared, v = convoy!, { f } = o.own(), key = s.seed + "/" + s.leg!.n, here = havenAt(s.leg!.to);
    if (!here || o.havenUi.open) return;
    if (!v.fixed) { if (asked !== key + "a" && v.offers.length) { asked = key + "a"; o.havenUi.gains(here.name, v.offers, (c) => { v.improve(c); }, SPECS[o.own().kind].name, o.course.won); } }
    else if (v.voted < 0 && s.offers.length && asked !== key + "b") {
      asked = key + "b"; const list = s.offers.flatMap((at, n): Way[] => { const h = havenAt([at[0], at[1]]), g = greatOn(s, at); if (!h || g && crew!.people.size < 2) return []; const w = wayOf(h, n, at, s.seed, s.leg!.n + 1, here, f.spec.takes); return [g ? { ...w, great: g.kind, pays: g.worth } : w]; });
      o.havenUi.ways(here.x, here.z, s.leg!.heading, list, (w) => { v.vote(w.n); });
    }
  }
  /** What somebody is for, in two words: two ways may lead to the same haven. */
  const voted = ([x, z, danger]: Offer): string | undefined => { const h = havenAt([x, z]); return h ? h.name + (danger ? ", " + T[`danger${danger}`] : "") : undefined; };
  function rows(): Row[] {
    const s = crew!.shared, haven = s.stage === "haven";
    return [...crew!.people.values()].filter((p) => p.seat >= 0).sort((a, b) => a.seat - b.seat).map((p) => {
      const d = p.facts.leg === s.leg!.n ? p.facts.doing : "flies", choice = p.facts.leg === s.leg!.n && s.offers[p.facts.vote] ? voted(s.offers[p.facts.vote]) : undefined;
      return { name: p.name, seat: p.seat, done: !p.facts.inside && (haven ? p.facts.fixed && !!choice : d === "arrived"), state: p.facts.eaten ? C.eaten : p.facts.inside ? C.inside : choice ?? (haven && p.facts.fixed ? C.whither : d === "arrived" || haven ? C.arrived : d === "lost" ? C.lost : d === "down" ? C.down : d === "rides" ? C.rides.replace("*", name(crew!.people.get(p.facts.of))) : C.flies) };
    });
  }
  function finish(): void {
    plated = true; const s = crew!.shared, points = s.tally[crew!.me] ?? 0, havens = Math.max(0, (s.leg?.n ?? 1) - 1), who = (id: string): string => name(crew!.people.get(id)) || "?";
    ui.plate({ head: s.many > 1 ? C.over : C.overOne, havens, points, best: o.over(points, havens), waits: C.waitsAgain.replace("*", who(crew!.keeper)),
      log: s.log.slice(-4).map((e) => e.what === "rescue" ? C.rescue.replace("*", who(e.by ?? "")).replace("#", who(e.who)) : e.what === "load" ? C[e.who as "bell"] : C.lostOne.replace("*", who(e.who))),
      again: keeper() ? () => { const { f } = o.own(); crew!.change((q) => again(q)); convoy!.begin({ x: f.x, z: f.z, heading: f.heading }); } : null, leave: o.leave });
  }

  /** On the title the others fly beside one, each with what they have chosen, wherever they really are. */
  function gather(view: number, now: number): [string, Friend][] {
    const f = o.seen(), { hands } = o.own(), all = others(), rx = Math.cos(view), rz = Math.sin(view);
    for (const id of [...beside.keys()]) if (!all.some((p) => p.id === id)) beside.delete(id);
    return all.slice(0, 3).map((p, k) => {
      let c = beside.get(p.id); const { kind, sail } = p.friend!;
      if (!c || c.kind !== kind || c.sail !== sail) beside.set(p.id, c = { kind, sail, there: true, f: { ...f }, hands, silent: 0, off: 0, jumped: false, hear() {}, step() {} });
      const [right, away, up] = BESIDE[k], t = now / 1000 + 7 * k, g = c.f;
      Object.assign(g, f); g.spec = SPECS[kind]; g.events = [];
      g.x += rx * right + rz * away + 1.6 * Math.sin(t * 0.31); g.z += rz * right - rx * away + 1.6 * Math.cos(t * 0.27); g.y += up + 1.2 * Math.sin(t * 0.45);
      g.phase = (f.phase + 0.29 * (k + 1)) % 1; g.roll = 0.8 * f.roll + 0.05 * Math.sin(t * 0.38);
      return [p.id, c];
    });
  }
  function names(list: readonly (readonly [string, Friend])[], everywhere: boolean, dt: number): void {
    const me = watched?.f ?? o.walker() ?? o.own().f, all: Mate[] = [];
    // Whoever waits for somebody is shown wherever they are.
    if (!everywhere) for (const p of crew!.people.values()) if (!p.me && p.facts.doing === "down" && p.facts.leg === crew!.shared.leg?.n) { const at = p.walks?.there ? p.walks : p.friend?.f; if (at) all.push({ id: p.id, name: p.name, seat: p.seat, ...o.project(at.x, at.y + 2, at.z), far: Math.hypot(at.x - me.x, at.z - me.z), down: true }); }
    for (const [id, c] of list) { const p = crew?.people.get(id); if (!p || c === watched || c === carried) continue; const { f } = c, on = o.project(f.x, f.y, f.z); if (everywhere && !(on.front && on.x > 0.04 && on.x < 0.96 && on.y > 0.04 && on.y < 0.94)) continue; /* (on the title nobody has to be looked for) */ all.push({ id, name: p.name, seat: p.seat, ...on, far: everywhere ? 401 : Math.hypot(f.x - me.x, f.y - me.y, f.z - me.z) }); }
    // What somebody on a second seat warns of: for as long as it takes to look there.
    for (const [id, { seat, at: [x, y, z] }] of marks) all.push({ id: "mark " + id, name: "", seat, ...o.project(x, y, z), far: Math.hypot(x - me.x, z - me.z), warns: true });
    ui.mates(all, dt);
  }

  const it: Company = {
    get fleet() {
      if (!crew || !convoy?.on) return []; const n = crew.shared.leg?.n, sat = new Set<string>(); for (const p of crew.people.values()) if (p.facts.doing === "rides" && p.facts.leg === n) sat.add(p.facts.of);
      return others().filter((p) => p.facts.leg === n && (p.facts.doing === "flies" || p.facts.doing === "lands" || p.facts.doing === "arrived")).map((p) => ({ id: p.id, seat: p.seat, f: p.friend!.f, kind: p.friend!.kind, body: friends.flying.get(p.id)?.body ?? null, taken: sat.has(p.id), guest: !!p.facts.guest, arrived: p.facts.doing === "arrived", eaten: !!p.facts.eaten }));
    },
    get taken() { return !!convoy?.passenger; }, get place() { return crew?.people.get(crew.me)?.seat ?? 9; },
    get on() { return !!crew; }, get aloft() { return !!convoy?.on || !!watched; }, get inSight() { return friends.many; }, get watched() { return watched; }, get crew() { return crew; },
    get free() { const { leg } = crew?.shared ?? {}; return !!convoy?.on && !!leg && crew!.time(performance.now()) >= leg.began; },
    get hour() { return crew ? hourOf(crew.time(performance.now())) : 0; },
    async open(wanted) {
      it.close(); crowd ??= createCrowd(o.stage, o.sand); const mine = ++opening; code = wanted || code || o.code(); note = C.joining; o.dress();
      const got = await o.line(code), line = typeof got === "string" ? null : got; if (mine !== opening) { line?.close(); return; }
      note = got === "full" ? C.full : got === "rests" ? C.rests : line ? "" : C.unreachable;
      line?.ended?.((why) => { if (mine === opening) { note = why === "full" ? C.full : C.rests; o.tell(note); } });
      if (line) {
        crew = createCrew(line, { world: o.world, name: o.name(), seed: 1 + Math.floor(Math.random() * 1e6), hour: o.hour(), ways: waysFrom, greatOn, load: () => convoy?.haul.told() ?? null, heard: (load, ago) => convoy?.haul.hear(load, ago), flight: o.own, afoot: o.afoot, within: o.within, opens: o.opens, state: () => ({ harm: o.course.wounds.at.map((v) => Math.round(v * 50) / 50), spares: Math.max(0, o.course.spares), ...o.deck() }) });
        convoy = createConvoy({ fetches: o.fetches, guest: o.guest, crew, course: o.course, flight: () => o.own().f, put, fell: (at) => roams() ? behind() : strand(at, false), sits: () => { o.mount(true); o.tell(C.toldBack); }, missed: o.missed, stands: () => o.walker(), onLeg: () => { fate = ""; tore = false; if (crew!.shared.leg?.great) o.tell(C.toldLoad); asked = ""; landed = 0; looks = false; look(null); } }); o.told(code);
      }
      dressed = ""; o.dress();
    },
    close() { opening++; if (crew) { crew.close(); o.told(null); } crew = convoy = null; look(null); looks = plated = false; stage = "meets"; asked = note = ""; ui.rows(null); ui.plate(null); ui.mates([], 0); signals.show(false); signed.clear(); marks.clear(); crowd?.clear(); if (wrecks.size) { wrecks.clear(); o.wrecks(null); } carried = null; list = []; thread.mesh.visible = false; huge?.dispose(); huge = null; friends.show([], { x: 0, z: 0 }, 0); meeting.show(null); beside.clear(); },
    plate() {
      const all = others(), busy = !!crew && crew.shared.stage !== "meets" && crew.shared.stage !== "over";
      return { line: !crew ? note : crew.strange && !all.length ? C.old : all.length ? C.with.replace("*", inRow(all.map(name))) : C.nobody, go: busy ? C.join : keeper() ? C.setOff : crew?.people.has(crew.keeper) && all.length ? C.waits.replace("*", name(crew.people.get(crew.keeper))) : "…", ready: !!crew && (busy || keeper()) };
    },
    press() { if (!crew || !convoy) return; if (!crew.people.has(crew.keeper)) { wished = 3; return; } if (crew.shared.stage === "meets" || crew.shared.stage === "over") { if (keeper()) { const { f } = o.own(); if (crew.shared.stage === "over") crew.change((q) => again(q)); const free = o.free(); if (free) convoy.rove(free, free.storm, free.hour); else convoy.begin({ x: f.x, z: f.z, heading: f.heading }); } } else if (!crew.shared.crew.includes(crew.me)) looks = true; /* (Whoever has just set out and presses once more is on their way already, and has nothing to look on at.) */ },
    step(now, dt) { convoy?.step(now, dt); },
    fallen() {
      if (!crew || !convoy) return false;
      if (roams()) { behind(); return true; }
      if (convoy.on && convoy.doing !== "lost" && crew.shared.stage === "flies") {
        const at = convoy.fall(); if (o.course.run.end === "landed") return true;
        strand(at, true); return !!at || !!watched;
      }
      choose(); return !!watched;
    },
    sores(each) {
      const p = convoy?.carrier ? crew!.people.get(convoy.carrier) : undefined, on = p && friends.flying.get(p.id); if (!on) return;
      // (Two places of the Lammer lie under its hull: those can only be mended from the ground.)
      on.body.sores.forEach(({ kind }, k) => { if ((p.harm[k] ?? 0) > 0.12 && k !== done0 && !(p.friend!.kind === "lammer" && k > 2)) { on.body.sore(k, sore); each(k, kind, sore, p.spares > 0); } });
      if (done0 >= 0 && (p.harm[done0] ?? 0) <= 0.03) done0 = -1;
    },
    mended(place) { crew?.fixed(place); done0 = place; },
    sheltered: (at) => !!convoy?.on && convoy.sheltered(at),
    get downed() { return convoy?.doing === "down"; }, get carried() { return carried; },
    seat(eye) { const on = convoy?.carrier ? friends.flying.get(convoy.carrier) : undefined; return on ? crowd!.seat(on, eye) : null; },
    can(at) {
      // (Whose aircraft is nearer? One's own is climbed into as ever.)
      if (convoy && at && roams()) { const who = convoy.seat(at), g = who && crew!.people.get(who)?.friend?.f, { f } = o.own(); return who && g && Math.hypot(g.x - at.x, g.z - at.z) < Math.hypot(f.x - at.x, f.z - at.z) - 2 ? { says: C.mount, act: () => { convoy!.ride(who); o.mount(true); } } : null; }
      if (!convoy || !at || convoy.doing !== "down") return null;
      const seat = convoy.seat(at); if (seat) return { says: C.mount, act: () => { convoy!.ride(seat); o.mount(true); o.tell(C.toldSeat); } };
      if (convoy.below(at)) return { says: C.ladder, act: () => o.dark(() => convoy?.climb()) };
      return convoy.flare === BURNS ? { says: C.light, act: () => convoy!.light() } : null;
    },
    else() {
      if (!convoy) return null;
      if (convoy.doing === "down" && convoy.flare < BURNS - 12) return { says: C.skip, act: () => { convoy!.giveIn(); choose(); } };
      // (Not on the table of a haven: there is nowhere to stand there.)
      if (convoy.doing === "rides" && carried?.f.onSand && !crew!.people.get(convoy.carrier ?? "")?.deck && !(roams() && !canLeave(carried.f, o.course.table))) return { says: C.dismount, act: () => { const { x, z, heading } = carried!.f; convoy!.alight(); const cs = Math.cos(heading), sn = Math.sin(heading), by = roams() ? 24 : 0; o.strand({ x: x + 5 * cs, z: z + 5 * sn }, { x: x + by * cs, z: z + by * sn, turn: heading }); } };
      return null;
    },
    out() { if (convoy?.doing === "arrived" && crew!.shared.stage === "flies" && convoy.fixed && convoy.voted >= 0) o.course.resume(); },
    sign(which) { if (!crew || since > 0 || !it.aloft) return; since = 0.7; crew.sign(which, carried && which === DANGER ? o.looks() : null); o.sound(which, null); },
    ladder(at) {
      const to = convoy?.doing === "down" && crew!.shared.leg ? havenAt(crew!.shared.leg.to) : null; if (!to || Math.hypot(to.x - at.x, to.z - at.z) > 900) return null;
      return ladderOf(to);
    },
    get load() { return convoy?.haul.load ?? null; },
    get tows() { const l = convoy?.haul.load; return !!l && l.fate === "carried" && l.up && convoy!.haul.holds && !carried && !watched; },
    get leads() { return !!crew && keeper() && (crew.shared.stage === "meets" || crew.shared.stage === "over"); }, get roams() { return roams(); }, get decks() { return others().flatMap((p) => p.deck ? [p.deck] : []); }, get ship(): Roams | null { return crew && roams() ? { ship: crew.shared.ship, keeps: keeper(), seed: crew.shared.seed, past: crew.time(performance.now()) - (crew.shared.leg?.began ?? 0), says(ship: SharedShip) { crew!.change((s) => ({ ...s, ship })); } } : null; }, visit: behind,
    get mates() { return others().filter((p) => p.facts.doing !== "meets").map((p) => { const at = p.facts.doing === "down" && p.walks?.there ? p.walks : p.friend!.f; return { id: p.id, name: called(p.name, p.seat), seat: p.seat, x: at.x, z: at.z, heading: p.friend!.f.heading }; }); },
    setLevel: friends.setLevel, get pilots() { return crowd?.pilots ?? null; },
    get hosted() { return !!convoy?.on && !watched && !carried && (roams() || convoy.doing === "arrived"); },
    get soon() { const s = crew?.shared; return s?.stage === "haven" && s.until > 0 ? Math.max(0, s.until - crew!.time(performance.now())) : null; },
    get calls() { return !!crew && !roams() && ((it.soon ?? 9) < BACK || !it.hosted); }, opened: () => !!crew && [...crew.people.values()].some((p) => !p.me && p.opens), get eaten() {
      const fellows: Fellow[] = []; let loud = 0; const { f } = o.own(); for (const p of others()) { const w = p.within?.told, g = p.friend!; if (w?.whale && p.seat >= 0) fellows.push({ seat: p.seat, prints: footprint(g.kind), told: w.whale }); else if (!w && !p.facts.eaten && !g.f.onSand && !g.f.crashed) { const near = 1 - Math.min(1, Math.hypot(g.f.x - f.x, g.f.z - f.z) / LOUD), low = g.f.y - o.world.ground(g.f.x, g.f.z) < 60 ? 1 : 0; loud = Math.max(loud, Math.min(1, 2 * near) * low * Math.min(1, g.hands.beat * 1.5)); } } return { fellows, loud };
    },
    eatenBy(seat) { const p = others().find((q) => q.seat === seat), body = p && friends.bodyOf(p.id); return body ? { body, f: p.friend!.f, prints: footprint(p.friend!.kind) } : null; }, swallowed() { convoy?.giveIn(); choose(); },
    inside: (at) => !!crew && [...crew.people.values()].some((p) => !p.me && p.within?.told.at === at),
    indoors(dt, spot) {
      if (!crew) return; since = Math.max(0, since - dt); signals.show(true); ui.rows(null); const all: Mate[] = [];
      for (const p of others()) {
        const at = spot(p.id), was = signed.get(p.id); signed.set(p.id, p.sign[0]); if (at) all.push({ id: p.id, name: p.name, seat: p.seat, x: at.x, y: at.y, front: at.front, far: 100 + at.far, hidden: at.hidden });
        if (was !== undefined && p.sign[0] > was) { ui.sign(p.id, p.sign[1]); if (at) o.heard(p.sign[1], at.far, at.side); else o.heard(p.sign[1], 260, 0); }
      } ui.mates(all, dt);
    },
    begin(now) {
      clock = last = now; if (!crew || !convoy) return;
      const past = Math.min(1, Math.max(0, (now - was0) / 1000)); was0 = now;
      crew.step(now); onDeck(true); convoyOn(now);
      // (Pressed while nobody knew who leads, as after a break: done as soon as that is settled.)
      if (wished > 0 && (wished -= past) > 0 && crew.people.has(crew.keeper)) { wished = 0; it.press(); }
      // (Who has fetched whom is written down when all fly on.)
      if (convoy.on) { const { log, came, many, stage: at } = crew.shared; if (log.length && log.some((e) => e.what === "rescue" && e.by === crew!.me)) o.feat("rescue"); if (at === "haven" && came.length === 4 && many === 4) o.feat("four"); }
      const s = crew.shared, lost = convoy.on && convoy.doing === "lost";
      // (The clock begins to run although somebody is inside: they, and all who wait for them, hear a horn.)
      if (s.stage === "haven" && s.until > 0 && until <= 0 && [...crew.people.values()].some((p) => p.facts.inside)) o.horn(); until = s.stage === "haven" ? s.until : 1;
      if (s.stage !== stage) { stage = s.stage; if (stage === "over") o.ends(); if (plated && stage !== "over") { plated = false; ui.plate(null); } }
      // Whoever has come late, or is lost, looks on.
      if ((looks || watched && lost) && s.leg && (stage === "flies" || stage === "haven")) choose(); else if (lost && !watched && stage !== "over") choose(); else if (watched && !lost) look(null);
      if (convoy.strays && !watched) looks = true;
      convoy.joins = looks && !convoy.on;
      const seat = convoy.on && convoy.carrier ? crew.people.get(convoy.carrier)?.friend ?? null : null;
      if (carried && !seat && convoy.doing !== "down") o.mount(false);
      carried = seat;
      // Their phone has rung, or the net is gone: before the ground comes up one takes the stick.
      if (carried && o.ready(carried.kind) && carried.silent > QUIET && !carried.f.crashed) { const from = carried; carried = null; convoy.grasp(); o.grab(from); o.tell(C.toldStick); }
      // Whoever has gone down lies there from now on.
      for (const p of crew.people.values()) if (!p.me && p.friend?.there && p.facts.doing === "down" && p.facts.leg === s.leg?.n) wreck(key(p.id), p.friend.f.x, p.friend.f.z, p.friend.f.heading, p.friend.kind, p.friend.f.t);
      o.course.carry(!!convoy.passenger);
      // Whoever sits behind one mends what they can reach, with the bundles that are on board.
      const rider = convoy.passenger ? crew.people.get(convoy.passenger) : undefined;
      if (rider) { const was = fixed.get(rider.id); fixed.set(rider.id, rider.fix[0]); if (was !== undefined && rider.fix[0] > was && o.course.spares > 0 && (o.course.wounds.at[rider.fix[1]] ?? 0) > 0.02) o.course.mend(rider.fix[1]); }
    },
    frame(now, dt, { view, title }) {
      if (!crew || !convoy) { if (title) meeting.show(code ? { code, people: [], note } : null); return; }
      const s = crew.shared, me = crew.people.get(crew.me); origin = { x: o.stage.origin.x, z: o.stage.origin.z };
      if (title) {
        list = gather(view, now); friends.show(list, origin, dt, crew.people); ui.rows(null);
        meeting.show({ code, note: "", people: [...crew.people.values()].map((p) => ({ name: p.name, seat: p.seat, me: p.me })) });
        const p = it.plate(), key0 = p.line + p.go; if (key0 !== dressed) { dressed = key0; o.dress(); }
        return;
      }
      meeting.show(null); onDeck(false);
      const away = new Set(["lost", "rides", "meets", "down"]);
      const held = new Set([convoy.steers]); for (const p of crew.people.values()) if (p.facts.doing === "flies" || p.facts.doing === "lands") held.add(p.facts.of); // (one that somebody else flies now is not there twice)
      list = others().filter((p) => !(p.swallowed ? now - p.swallowed > 650 : p.facts.eaten) /* (its jaws have closed over them) */ && (!held.has(p.id) && !away.has(p.facts.doing) || p.friend === watched)).map((p) => [p.id, p.friend!] as const); friends.show(list.map(([id, f]) => [id, f, crew!.people.get(id)?.harm] as const), origin, dt, crew.people);
      if (stage === "over") { if (!plated && !(o.own().f.crashed) && !o.walker()) finish(); ui.rows(null); return; }
      if (!s.leg || !me) return;
      landed = convoy.doing === "arrived" || stage === "haven" ? landed + dt : 0;
      if (convoy.on && landed > 1.1) ask();
      const left = Math.max(0, Math.ceil(s.until - crew.time(now)));
      ui.rows(landed > 1.1 || watched ? rows() : null, stage === "haven" ? s.until ? C.goes.replace("*", String(left)) : "" : watched ? C.watch.replace("*", name(crew.people.get(watching))) : "");
    },
    after(dt, title) {
      if (!crew || !convoy) return;
      // (The middle of the scene has moved on with the camera: so does everything that was placed before.)
      const { x, z } = o.stage.origin, dx = origin.x - x, dz = origin.z - z;
      if (dx || dz) for (const { body } of friends.flying.values()) { body.group.position.x += dx; body.group.position.z += dz; body.group.updateMatrixWorld(); }
      const flying = new Map(friends.flying), riders = new Map<string, string>(), t = crew.time(clock), mine = o.walker(), f = o.seen(), n = crew.shared.leg?.n;
      if (!watched && !carried && !convoy.carrier && convoy.doing !== "down" && convoy.doing !== "lost") flying.set(crew.me, { body: o.body(), f });
      if (!title) for (const p of crew.people.values()) if (p.facts.doing === "rides" && p.facts.leg === n) riders.set(p.id, p.facts.of);
      if (convoy.carrier) riders.set(crew.me, convoy.carrier);
      crowd!.show({
        people: crew.people.values(), flying, riders, me: mine && { ...mine, id: crew.me }, wind: o.wind(f.x, f.z), ground: strolls.size ? (x, z) => { const top = o.planks(x, z, o.ship()?.y ?? 0); return top > -Infinity ? top : o.world.ground(x, z); } : o.world.ground, t, dt,
        burns: (p) => title || p.facts.leg !== n ? -1 : p.me ? convoy!.flare < BURNS ? convoy!.flare || -1 : -1 : p.facts.doing === "down" && p.facts.flare > 0 && t - p.facts.flare < BURNS ? BURNS - (t - p.facts.flare) : -1,
      });
      names(list, title, dt); streaks(f, f.t, title ? 0 : dt); carry(flying, f, t, dt);
      if (title) { signals.show(false); return; }
      since = Math.max(0, since - dt); signals.show(it.aloft && !plated && !o.havenUi.open);
      for (const p of others()) { const was = signed.get(p.id); signed.set(p.id, p.sign[0]); if (was !== undefined && p.sign[0] > was) { ui.sign(p.id, p.sign[1]); o.sound(p.sign[1], p.friend!.f); if (p.mark) marks.set(p.id, { seat: p.seat, at: p.mark, left: 5 }); } }
      for (const [id, m] of marks) if ((m.left -= dt) <= 0) marks.delete(id);
    },
  };
  signals.onSign = (which) => it.sign(which);
  meeting.onJoin = (c) => { void it.open(c); };
  meeting.onCopy = () => o.copy(code);
  return it;
}

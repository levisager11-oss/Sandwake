// The game's clockwork: hands to flight, flight to picture and sound, sixty times a second.
import { swellAt } from "./world/swell";
import { backUnder } from "./world/whale-body";
import { Euler, Matrix4, Quaternion, Vector3, type Mesh, type Object3D, type ShaderMaterial } from "three";
import type { Controls, World } from "./core/types";
import { createSound, type Around } from "./audio";
import type { Foot } from "./audio/foot";
import { createFlight, step, type Flight } from "./flight/flight";
import { bodyOf, CRAFTS, NEUTRAL, SPECS, sizeOf, type Craft, type Tuning } from "./flight/spec";
import { newPose, poseWings } from "./flight/wings";
import { createCockpit } from "./cockpit";
import { createHangar, type CraftModel } from "./craft";
import { createTeaching, nameOf, textOf } from "./lesson";
import { createCompany, newCode } from "./company";
import { createGauge } from "./gauge";
import type { Place as Berthing } from "./convoy";
import { pageLine, ROOMS, serverLine } from "./net/line";
import { sayAfoot } from "./net/stroller";
import { createFormation, put, VIEW } from "./formation";
import { createHunters } from "./hunters";
import { createInput } from "./input";
import { createChase } from "./render/camera";
import { createDarts } from "./render/darts";
import { createDust } from "./render/dust";
import { paleAt, sunAt } from "./render/light";
import { createArms } from "./render/arms";
import { footprint } from "./render/craft";
import { createHavens } from "./render/havens";
import { createMoorings, type Berth } from "./render/moorings";
import { createPlaces } from "./render/places";
import { createBridges } from "./render/bridges";
import { createBones } from "./render/bones";
import { MIDDLE as BONEYARD } from "./world/bones-form";
import { createRocks } from "./render/rocks";
import { createTorch } from "./render/torch";
import { createTracks } from "./render/tracks";
import { createWading, type Foot as Footing } from "./render/wading";
import { createStage, type Quality } from "./render/stage";
import { blames, DAY, type Flown, heldBy, mean, measure, told, nextFrame, NIGHT, SMOOTH as EVEN, STILL, type Given, usual, without } from "./render/measure";
import { BUSY, createRecorder } from "./render/record";
import { createStorm } from "./render/storm";
import { createTrails } from "./render/trails";
import { createBirds } from "./render/colony";
import { createVents } from "./render/vents";
import { stoneUniforms } from "./render/cliff.glsl";
import { autopilot } from "./flight/autopilot";
import { createUi, TESTING } from "./ui";
import { C } from "./ui/crew-texts";
import { keeps, load, save } from "./ui/settings";
import { F } from "./ui/free-texts";
import { createCourse } from "./course";
import { canLeave, choose, MENDS, hold as holdOn, leave as stepOut, sores, type Afoot, type Chance } from "./run/afoot";
import { CALM, DRIVES, fast, REGAINS, ROPES, SHELTER } from "./run/moor";
import { BURDEN, drop, newHaul, offers, pick } from "./run/haul";
import { nearBridge } from "./world/bridges";
import { havensNear, nearStilts, type Haven } from "./world/havens";
import { gateOf, onTable, roomOf, tableSolid } from "./inside/table";
import { heardFrom } from "./inside/heard";
import { BUILT, FIRST, type Kind } from "./inside/trail";
import { PIECES } from "./inside/tiles";
import type { Into } from "./inside/kinds";
import { spout, SPOUTS, throwOut } from "./run/thrown";
import { isStair, PLACES, SPOT, UNDER, type StairPlace } from "./world/stair";
import { createStay } from "./stay";
import { createVisitorsIn } from "./visitors";
import { createNews } from "./inside/visit";
import { nameAt } from "./net/within";
import { called as nameOfFriend } from "./ui/crew";
import { leads as leadsOn, moreTiles } from "./inside/trail";
import { createStonesUi } from "./ui/stones";
import { createTilesUi } from "./ui/tiles";
import { fetchFallen, madeUp, reportFallen, type Fallen } from "./net/fallen";
import { achieve, hosts, invited, room, score } from "./toki";
import { rand2 } from "./world/noise";
import { createFeats, type FeatId, GIANT, isNight, sailFor, WALL, WRECK } from "./run/feats";
import { featLine, featName } from "./ui/feat-texts";
import { CLOTH, type Choice } from "./ui/choices";
import { offered, SAILS, type SailId } from "./render/craft/sails";
import { isCave } from "./world/caves";
import { freeRun } from "./run/run";
import { COUNTS, dayOf, idOf, today, TRIES, triesLeft } from "./run/day";
import { isFalls } from "./world/falls";
import { POOL, worldOf } from "./world/falls-site";
import { fallenHere, layBare, moundAt, nearestStone, placeIn, reachOf, type Find, type Place } from "./world/places";
import { HOME, LESSONS, pupil, schoolRun, STARTS as LESSON_STARTS } from "./run/school";
import { plateOf } from "./ui/chooser";
import type { Mode } from "./ui/ways";
import { createFootUi } from "./ui/foot";
import { createHavenUi } from "./ui/haven";
import { createFreightUi } from "./ui/freight";
import type { Heard } from "./hauling";
import { createTowed } from "./towed";
import { NIGHTFALL } from "./run/journey";
import { createLegUi } from "./ui/leg";
import { createMap } from "./ui/map";
import { createPhoto } from "./ui/photo";
import { createRaidUi, type Spot } from "./ui/raid";
import { earned } from "./run/deeds";
import { isStuck, letOut, stuckFor, under } from "./run/pier";
import { backFrom, closeTo, keepsOut, lidAt } from "./run/again";
import type { CargoKind } from "./run/journey";
import type { Raider, RaidEvent } from "./run/raiders";
import { anyStart, later, nextStart, placeAt, STARTS } from "./world/day";
import { drifted, nearest, type Near } from "./world/rocks";
import { drift, steer } from "./flight/aiming";
import { createTells } from "./hover";
import { createShortcuts, WHALES } from "./shortcuts";
import { createCloseness, OPEN } from "./walk/close";
import { besideOnTop, rim, topUnder } from "./walk/tops";
import { look, sightFor } from "./walk/eyes";
import { brink, deepIn, goesIn, newShore } from "./walk/edges";
import { EYES, walk, type Solid, newWalker } from "./walk/walker";
import { T } from "./ui/texts";
import { height } from "./world/dunes";
import { deepAt } from "./world/canyon";
import { blows, breathOf, swells } from "./world/embers";
import { BEGINNINGS, FLOOR, floorAt, landAt, LANDS, SALT } from "./world/lands";
import { dig, FREES } from "./run/salt";
import { CHEST, depthAt, RUNS, wading } from "./run/tide";
import { flow, HIGH, level as levelNow, turnsAt, waterAt } from "./world/tide";
import { isVillage } from "./world/village";
import { createAnimal } from "./animal";
import { createStrangers } from "./stranger";
import { createTrader } from "./trader";
import { createWhales } from "./whales";
import { createBelly } from "./belly";

/** Can friends meet at all? */
const MEETS = TESTING || ROOMS !== null;

/** The flight moves in steps of this length, however fast the screen is. */
const STEP = 1 / 120;
/** A picture that took longer than this is not caught up with: better a slow moment than a leap. */
const LONGEST = 0.1;
/** So far below the aircraft (m) one is on the slope of a volcano that nobody climbs. */
const TOO_FAR = 45;
/** On the title: how far the view is turned away from the sun, and the aircraft from the view (radians). */
const ACROSS = 1.2, ASIDE = 0.45;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The shorter way round from one direction to another. */
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** What moves smoothly between two steps of the flight. */
const SMOOTH = ["t", "x", "y", "z", "vx", "vy", "vz", "heading", "pitch", "roll", "headingRate", "rollRate", "speed", "above", "load"] as const;

export function createApp(canvas: HTMLCanvasElement, root: HTMLElement) {
  const settings = load();
  /** Every flight begins at another hour. */
  const another = (): number => { const h = settings.begun.length || keeps() ? nextStart(settings.begun, Math.random()) : anyStart(Math.random()); settings.begun = [...settings.begun, h].slice(-4); save(settings); return h; };
  settings.hour = another();
  const wanted = TESTING ? new URLSearchParams(location.search).get("hour") : null;
  if (wanted) settings.hour = Number(wanted);
  const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
  const asked = TESTING ? new URLSearchParams(location.search).get("quality") : null;
  let lost = false; // the browser has taken the picture away
  const stage = createStage(canvas, { quality: asked ? Number(asked) as Quality : settings.quality >= 0 ? settings.quality as Quality : undefined, onLost(on) { lost = on; ui.lost(on); sound.pause(true); if (on) halt(); else { awake = 0; go(); } } });
  const dust = createDust(stage.light), trails = createTrails(stage.light), chase = createChase(), sound = createSound(), input = createInput(canvas), ui = createUi(root, settings), legUi = createLegUi(root); // on top of the marks, which it adds to
  const rocks = createRocks(stage.uniforms, { level: stage.numbers.quality });
  stoneUniforms.uSkins.value = rocks.skins; // (the cliffs of other lands are of the same stone)
  const havens = createHavens(stage.uniforms, { level: stage.numbers.quality, renderer: stage.renderer, skins: rocks.skins });
  const storm = createStorm(stage.uniforms, { level: stage.numbers.quality });
  stage.veil = storm.veil;
  const bridges = createBridges(((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms);
  const places = createPlaces(stage.uniforms, { level: stage.numbers.quality, skins: rocks.skins }), arms = createArms(places.createFind), torch = createTorch(), tracks = createTracks(((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms), splashes = createWading(stage.stirs, tracks, dust);
  /** The graveyard of whales. Whoever has been there finds it on the map from then on (`sighted`). What lies in the oldest skull, the first time somebody stands before it (`found`): the badge and the sail belong here. */
  const bones = createBones({ sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, renderer: stage.renderer, level: stage.numbers.quality, early: (things) => stage.early(things, false, true), sighted: () => { if (!settings.bones) { settings.bones = 1; save(settings); } }, found: () => { feats.did("bones"); if (settings.bones < 2) { settings.bones = 2; save(settings); } } });
  let indoors = 0; // how far inside of something the walker is
  /** Whoever has found the six tiles finds the stair beside Varrak open. */
  const allSix = (): boolean => settings.tiles.length === PLACES.length;
  if (allSix()) places.opens();
  stage.scene.add(dust.group, rocks.group, bridges.group, havens.group, places.group, bones.group, arms.group, tracks.group, storm.group);
  let mode: Mode = "journey", lessonAt = 0;
  /** In builds for testing everything has been earned; with ?deeds it has to be there too. */
  const given = TESTING && !new URLSearchParams(location.search).has("deeds");
  const havenUi = createHavenUi(root), freightUi = createFreightUi(root), six = createTilesUi(root, false); havenUi.leads = (h) => leadsOn(h, settings.tiles);
  const darts = createDarts(stage.light), raidUi = createRaidUi(root);
  const vents = createVents(stage.light, stage.uniforms.uSoot), birds = createBirds(stage.light);
  stage.scene.add(birds.mesh);
  stage.over.add(dust.over, trails.mesh, darts.mesh, vents.mesh);
  /** The sail an aircraft wears, if it has been earned (test builds have them all). */
  const feats = createFeats(settings.feats, (id) => { achieve(id); save(settings); if (id in SPECS) return; const c = sailFor(id); ui.tell(featName(id), c === "all" ? T.newSails : c ? T.newSail.replace("*", SPECS[c].name) : featLine(id)); });
  const owns = (id: SailId): boolean => given || feats.has(id), worn = (c: Craft): SailId | null => { const id = settings.sails[c]; return id && owns(id) ? id : null; };
  const hangar = createHangar(stage.scene, stage.renderer, stage.numbers.quality, worn), hunters = createHunters(stage.scene, stage.renderer, stage.numbers.quality), cockpit = createCockpit(stage.renderer);
  const own = (c: Craft): boolean => given || earned(c, settings.deeds), mine = (c: Craft): boolean => mode === "today" || own(c);
  /** (Only test builds have a sheet to change it.) */
  const tuned = (): Tuning => TESTING ? settings.tuning : NEUTRAL;
  /** What one looks at, what one flies: the same, unless one looks at one that has not been earned. */
  if (!own(settings.craft)) settings.craft = "heron";
  let kind: Craft = settings.craft, flies: Craft = kind, body = hangar.build(kind);
  body.group.visible = true; stage.caster = body.group;
  if (matchMedia("(pointer: coarse)").matches) { dust.amount = 0.7; birds.amount = 0.75; }

  const begin = (x: number, z: number, heading: number, up: number, t = 0): Flight => {
    const spec = SPECS[kind], f = createFlight(spec, { x, z, y: height(x, z) + spec.stand + up, heading, speed: 40, tuning: tuned() });
    f.t = t; f.above = up;
    return f;
  };
  stage.time = settings.hour;
  const sun = new Vector3();
  /** Where the light comes from: the sun, or at night the great moon. */
  const sunward = (): number => { (stage.time > 5.9 && stage.time < 18.1 ? sunAt : paleAt)(stage.time, sun); return Math.atan2(sun.x, -sun.z); };
  const first = placeAt(settings.hour), spot = TESTING ? new URLSearchParams(location.search).get("at")?.split(",").map(Number) : null;
  if (spot?.length === 2) { first.x = spot[0]; first.z = spot[1]; }
  let f = begin(first.x, first.z, sunward() + ACROSS + ASIDE, 38), last: Flight = { ...f };
  const seen: Flight = { ...f }, pose = newPose(), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };

  let flying = false, taken = false, since = 0;      // the title is gone; the player holds the stick; for how long
  let owed = 0, awake = 1, fell = -1, fps = 60;      // steps to make up; time runs again after a pause; seconds since a crash
  let titleTime = 0, shown = 0, titleView = sunward() + ACROSS;

  let shownHour = settings.hour;
  /** Camera and sound suit the size of what is flown. */
  const fit = (): void => { chase.distance = settings.distance * VIEW[kind].far; chase.quick = VIEW[kind].quick; sound.size = Math.sqrt(sizeOf(SPECS[kind]) * bodyOf(SPECS[kind])); }; // (long wings on a slim body: neither as deep as the one nor as light as the other)
  const apply = (): void => {
    fit(); chase.calm = settings.calm; input.invert = settings.invert; input.trails = settings.trails; input.mouse = settings.mouse;
    sound.on = settings.sound; sound.music = settings.music;
    if (settings.hour !== shownHour) stage.time = shownHour = settings.hour; // only when it was moved
    save(settings);
  };
  apply();
  ui.onChange = apply;
  ui.onQuality = (own) => { save(settings); stage.hold(own < 0 ? null : own as Quality); };
  ui.onOpen = () => { settings.hour = shownHour = Math.round(stage.time * 10) / 10; };
  /** Toki hears once of everything done so far: it may have missed something. */
  let hailed = false;
  const hail = (): void => { if (hailed) return; hailed = true; settings.feats.done.forEach(achieve); };
  const start = (): void => {
    sound.wake();
    if (flying) return;
    if (ui.ways.asking) { if (input.source === "keys" || input.source === "pad") ui.ways.press(); return; }
    // (On the way to another place: it begins as soon as one is there.)
    if (underway) { wish = true; return; }
    settings.asked = true; hail();
    if (mode === "school") { save(settings); void teach(); return; }
    if (mode === "today") { save(settings); void flyToday(); return; }
    // (Whoever is in such a hurry that the chosen one is not built yet waits a moment for it.)
    const to = formation.awaited && mine(formation.awaited) ? formation.awaited : flies;
    if (formation.awaited || kind !== to) { hangar.build(to); formation.choose(to); }
    settings.craft = kind; save(settings);
    if (mode === "together") { company.press(); return; }
    if (mode === "free") { flyFree(); return; }
    flying = true; since = 0; earns(); input.center(); ui.start();
    course.begin();
  };
  ui.onStart = start;
  // Phones only let sound begin when a finger is lifted.
  document.addEventListener("touchend", () => sound.wake(), { passive: true });
  input.onUse = (source) => {
    sound.wake();
    // A key or a gamepad starts the flight and holds the stick at once.
    if (!flying && (source === "keys" || source === "pad")) start();
    // The storm only sets out when somebody holds the stick.
    if (flying && !course.run.end && !taken && mode !== "together") {
      taken = true;
      // (A free flight stays one; its storm sets out from where one is now.)
      if (mode === "free") roam(); else if (since > 2.5) course.begin();
    }
  };

  chase.reset(f);

  // --- From one aircraft to the next -------------------------------------------------------------
  const formation = createFormation({
    hangar, now: () => ({ kind, body, f, last, pose, hands }), view: () => titleView,
    take(next) {
      ({ kind, body, f, last } = next);
      Object.assign(seen, f); Object.assign(pose, next.pose);
      body.shade(!mine(kind));
      if (mine(kind)) flies = kind;
      chase.reset(f); fit(); dress();
    },
  });
  let asks: SailId | null = null; // the sail one has just touched on the title: the plate says what it is for
  /** The plate on the title says which one it is. */
  const dress = (): void => {
    ui.ways.set(mode);
    const on = formation.awaited ?? kind, wears = worn(on);
    // (Whoever has never landed is told how to fly there instead. Those that have not been earned are there as well: a touch says what one has to do for them. But of the last sea nobody hears before they have been there.)
    const cloths: Choice[] = (mode === "journey" || mode === "together" || mode === "free") && mine(on) && (given || settings.landed || settings.feats.done.length > 0) ? [null, ...offered(on, owns)].map((id) => ({ text: id ? featName(id) : T.ownCloth, says: id ? featLine(id) : "", cloth: CLOTH[id ?? on], here: id === wears, locked: !!id && !owns(id), pick() {
      asks = id;
      if (!id || owns(id)) { if (id) settings.sails[on] = id; else delete settings.sails[on]; save(settings); hangar.rig(on, true); }
      dress();
    } })) : [];
    // (With friends the one who opened the group says whether it is a journey or a free flight.)
    const leads = mode === "together" && company.leads, turn = leads ? [{ text: settings.roams ? C.roam : C.journey, pick() { settings.roams = !settings.roams; save(settings); dress(); } }] : [];
    ui.choices.show(mode !== "free" && !(leads && settings.roams) ? [...cloths, ...turn] : [...cloths, ...turn,
      { text: T[`light${settings.free.hour}`.replace(".", "_") as "light6_4"], pick() { const all = [...STARTS].sort((a, b) => a - b); settings.free.hour = all[(all.indexOf(settings.free.hour as 6.4) + 1) % all.length]; save(settings); dress(); if (mode === "free") toFree(); } },
      { text: F[settings.free.land ?? "dunes"], pick() { const all = [null, ...LANDS]; settings.free.land = all[(all.indexOf(settings.free.land) + 1) % all.length]; save(settings); dress(); if (mode === "free") toFree(); } },
      { text: settings.free.storm ? T.stormOn : T.stormOff, pick() { settings.free.storm = !settings.free.storm; save(settings); dress(); } },
    ]);
    if (mode === "school") { const id = LESSONS[lessonAt]; ui.chooser.show({ name: nameOf(id), line: textOf(id), go: T.learn, many: LESSONS.length, at: lessonAt }); return; }
    if (mode === "today") {
      const t = today(settings.day, day.id), left = triesLeft(t), date = new Date(day.id + "T12:00:00Z").toLocaleDateString(document.documentElement.lang, { day: "numeric", month: "long", timeZone: "UTC" });
      ui.chooser.show({ name: SPECS[day.craft].name, go: T.start, many: TRIES, at: 0, full: left, line: date + ". " + (left === TRIES ? T.dayNone : left > 1 ? T.dayLeft.replace("*", String(left)) : left ? T.dayLast : T.dayDone.replace("*", String(t.best))) });
      return;
    }
    const plate = plateOf(on, mine(on), flies, settings.deeds); if (mode === "together") { const { line, go: word, ready } = company.plate(); plate.go = word; if (line) plate.line = line; ui.ready(ready); } else ui.ready(true); if (asks && SAILS[on].includes(asks)) plate.line = featName(asks) + ": " + featLine(asks);
    ui.chooser.show(plate);
  };
  dress();
  ui.chooser.onStep = (by) => {
    if (ui.ways.asking) { ui.ways.turn(); return; }
    if (mode === "today") return;
    if (mode === "school") { lessonAt = clamp(lessonAt + by, 0, LESSONS.length - 1); dress(); return; }
    if (underway) return; // (they stand somewhere else until one is there)
    const next = CRAFTS[CRAFTS.indexOf(formation.awaited ?? kind) + by];
    // (Not while the camera is still on its way back to the title.)
    if (!flying && beside === 1 && next) { formation.choose(next); if (own(next)) { settings.craft = next; save(settings); } dress(); }
  };
  ui.chooser.onDrag = (dx) => { if ((mode === "journey" || mode === "together" || mode === "free") && !underway && !ui.ways.asking) formation.pull(dx); };
  /** Back to the title when a journey is over: to try another aircraft. */
  ui.onTitle = () => {
    if (!flying || underway || map.isOpen || photo.isOpen || fell >= 0 || !course.run.free && (!course.run.end || course.run.end === "landed")) return;
    toTitle();
  };
  /** Out of the menu: from anywhere back to where this way begins. */
  ui.menu.onTitle = () => {
    if (!flying || underway || fell >= 0) return;
    course.giveUp(); toTitle();
    if (mode === "together") return; if (mode === "free") toFree(); else if (mode === "today") visit(() => { change(day.craft); return dawn(); }, day.hour); else if (mode === "school") yard(); else home();
  };
  ui.menu.onAboard = () => stay.leave(() => climbIn());
  // (Esc lets go of a mouse that was caught, before anybody hears of the key. It means the menu, as always.)
  input.onLost = () => { if (!ui.menu.isOpen && !map.isOpen && !photo.isOpen) ui.menu.open(); };
  ui.menu.onOpen = () => { input.clear(); ui.chooser.on = false; if (document.pointerLockElement) document.exitPointerLock(); };
  ui.menu.onClose = () => { ui.chooser.on = !flying; awake = flying ? 0 : awake; input.clear(); };
  function toTitle(): void {
    if (course.run.free || course.run.end === "left" || course.run.end === "landed") course.reborn();
    course.putAway();
    haul.arms = null; alone(); emptyHands(); teaching.end(); ui.got(null); fallenHere(null); chosen = null;
    flying = taken = false; since = 0; titleView = chase.heading; advised = 0; // (what one was told belongs to that flight)
    formation.reset(); input.clear(); legUi.hide(); ui.title(); dress();
    if (mode === "together") { void company.open(); home(); } // (that group flies on without one)
    legUi.frame(null, 0, 0, false); // (it is only told while somebody flies: the mark over the goal, the line and the points would stay)
  }

  // --- The ways into the desert ------------------------------------------------------------------
  const teaching = createTeaching({ scene: stage.scene, over: stage.over, light: stage.light, renderer: stage.renderer, level: () => stage.numbers.quality });
  let journeys = placeAt(settings.hour), journeyHour = settings.hour; // where the journey waits while one looks at something else
  let travels = 0, underway = false, wish = false; // on the way there; somebody has asked to fly meanwhile
  /** Somewhere else in the desert, behind a veil of sand: all of it is there when that falls. False: another one has set out in the meantime. */
  async function travel(put0: () => Flight, hour: number, /** What else has to be there before it grows light. */ also?: () => Promise<unknown>): Promise<boolean> {
    const mine0 = ++travels; underway = true;
    await veiled(1, 240);
    if (mine0 !== travels) return false;
    halt();
    f = put0(); last = { ...f }; Object.assign(seen, f);
    stage.time = settings.hour = shownHour = hour;
    course.aim(f.x, f.z, f.heading); formation.reset(); chase.reset(f); titleView = sunward() + ACROSS;
    frame(0, false);
    await rocks.warm(f.x, f.z, course.tables); await havens.warm(course.way?.to ?? null, null, stage.origin); await places.warm(f.x, f.z); await bridges.warm(f.x, f.z); await bones.warm(f.x, f.z); await stage.near(f.x, f.z); await also?.();
    if (mine0 !== travels) return false;
    go();
    // (The sand and its light take a few pictures.)
    for (let n = 0; n < 40 && (n < 8 || stage.numbers.strips > 0 || stage.numbers.aiming); n++) await new Promise((next) => requestAnimationFrame(next));
    if (mine0 !== travels) return false;
    underway = false; void veiled(0, 600);
    return true;
  }
  /** To another place on the title. */
  function visit(put0: () => Flight, hour: number): void { wish = false; void travel(put0, hour).then((there) => { if (there && wish) { wish = false; start(); } }); }
  /** Where the school is. */
  const yard = (): void => { const at = LESSON_STARTS.beat; visit(() => { change("heron"); return begin(HOME.x + 1500, HOME.z + 1500, sunwardAt(at.hour) + ACROSS + ASIDE, 50); }, at.hour); };
  /** Where the journey waits. */
  const home = (): void => visit(() => { change(settings.craft); return begin(journeys.x, journeys.z, sunwardAt(journeyHour) + ACROSS + ASIDE, 38); }, journeyHour);
  let covers = 0, stirred = 0, measuring = false;
  /** From when on more can be built beside the title: some seconds after it was there, or a slow computer would have even more to do right then. */
  let settled = Infinity;
  for (const what of ["pointermove", "pointerdown", "keydown", "wheel"] as const) addEventListener(what, () => { stirred = performance.now(); }, { passive: true, capture: true });
  function veiled(to: number, ms: number): Promise<void> {
    const mine0 = ++covers, from = ui.covered, began = performance.now();
    return new Promise((done) => {
      const one = (): void => { if (mine0 !== covers) { done(); return; } const u = Math.min(1, (performance.now() - began) / ms); ui.veil(mix(from, to, smooth(0, 1, u))); if (u < 1) requestAnimationFrame(one); else done(); };
      one();
    });
  }
  /** Another way is chosen on the title: it shows its own place. */
  let invite = MEETS ? invited(location.search) : null, called = ""; // the code of the friend who has sent one here; what one is called at Toki
  function pickWay(next: Mode): void {
    if (flying || next === mode) return;
    const was = mode; mode = next; if (was === "together") company.close(); if (next !== "school") teaching.release();
    if (!own(flies)) flies = settings.craft;
    dress();
    if (next === "school") { teaching.prepare(); yard(); }
    else if (next === "today") {
      freshDay(); dress();
      visit(() => { change(day.craft); return dawn(); }, day.hour);
    } else if (next === "free") toFree();
    else { if (next === "together") { ui.ways.ask(null); places.friends = true; void company.open(invite ?? undefined); invite = null; } if (was !== "journey" && was !== "together") home(); }
  }
  /** Another aircraft at once: only where nobody can see it. */
  function change(to: Craft): void { if (kind !== to) { hangar.build(to); formation.choose(to); formation.reset(); } body.shade(!mine(kind)); }

  // --- Free flight -----------------------------------------------------------------------------------
  let chosen: { x: number; y: number; z: number; name: string } | null = null; // a goal chosen on the map
  /** To the place that belongs to the chosen light. */
  function toFree(): void {
    const { hour, land } = settings.free, at = placeAt(hour), there = land && BEGINNINGS[land];
    visit(() => { change(settings.craft); return there ? begin(there.x, there.z, there.heading, there.up) : begin(at.x, at.z, sunwardAt(hour) + ACROSS + ASIDE, 38); }, hour);
  }
  /** Only in builds for testing: the stair beside Varrak is open, though not all six tiles have been found; where one stands before it, and an aircraft at rest there. */
  let trial = false, slid = false;
  /** On the way to the table of a haven: behind the veil the aircraft waits for it, or on a slow computer it would have flown into a wall of the canyon by then. */
  let lands: object | null = null;
  const beforeStair = (): { x: number; z: number; heading: number } => ({ x: SPOT.x + Math.cos(SPOT.turn) * 5 - Math.sin(SPOT.turn) * 19, z: SPOT.z + Math.sin(SPOT.turn) * 5 + Math.cos(SPOT.turn) * 19, heading: SPOT.turn - 0.3 });
  const standing = (x: number, z: number, heading: number): Partial<Flight> => ({ x, z, y: height(x, z) + f.spec.stand, vx: 0, vy: 0, vz: 0, heading, pitch: 0, roll: 0, onSand: true, rest: 1 });
  /** Only in builds for testing: free flight that begins on the table of the nearest haven of a kind. */
  const openHaven = (kind: Kind): Haven | undefined => havensNear(FIRST[kind].x, FIRST[kind].z, 60).find((q) => roomOf(q) === kind);
  ui.onGuest = (kind) => {
    if (measuring || mode === "together") return; stay.drop(); guest = null; alone(); flying = false; mode = "free"; dress(); const mine = lands = {};
    // (To the stair beside Varrak without the six tiles: nothing of it is kept.)
    trial = kind === "sea"; slid = false; if (kind === "sea") {
      void stage.early(places.opens()); const { x, z, heading } = beforeStair(); wish = false;
      void travel(() => { change(settings.craft); return begin(x - Math.sin(heading) * 60, z + Math.cos(heading) * 60, heading, 50); }, 9.4 /* (while the sun is on it) */).then((there) => { if (lands === mine) lands = null; if (!there || flying) return; Object.assign(f, standing(x, z, heading)); last = { ...f }; Object.assign(seen, f); chase.reset(f); flyFree(); taken = true; });
      return;
    }
    wish = false; void travel(() => { change(settings.craft); const h = openHaven(kind); if (!h) return f; /* (Well over its table, which may stand high on stilts.) */ const x = h.x - Math.sin(h.wall) * 60, z = h.z + Math.cos(h.wall) * 60; return begin(x, z, h.wall, Math.max(60, h.table.top - height(x, z) + 45)); }, settings.free.hour).then((there) => {
      if (lands === mine) lands = null; const h = openHaven(kind); if (!there || !h || flying) return;
      Object.assign(f, { x: h.x - Math.sin(h.wall) * 5, z: h.z + Math.cos(h.wall) * 5, y: h.table.top + f.spec.stand, vx: 0, vy: 0, vz: 0, heading: h.wall + 0.7, pitch: 0, roll: 0, onSand: true, rest: 1 }); last = { ...f }; Object.assign(seen, f); chase.reset(f); flyFree(); taken = true;
    });
  };
  /** It begins, or the player has just taken the stick: the storm sets out from here. */
  function roam(): void { const to = course.way?.to ?? null; course.outing(freeRun(f, settings.free.storm, to?.table), to, true); }
  function flyFree(): void {
    ui.start(); input.center(); roam();
    flying = true; since = 0; earns();
  }

  // --- Together --------------------------------------------------------------------------------------
  /** Neither on foot nor on anybody's seat any more: in one's own aircraft. */
  function alone(): void { stay.drop(); root.classList.remove("dims", "glares"); if (afoot) { haul.arms = null; climbIn(); } stood = null; away = 0; root.classList.remove("afoot", "riding", "mends", "finds"); input.walk(false); body.vacant(false); body.group.visible = true; }
  /** One's aircraft somewhere else, in the air or on the table of a haven. */
  async function take(at: () => Berthing, hour: number, far: boolean, there: () => void): Promise<void> {
    const make = (): Flight => {
      const { x, z, heading, up, stands } = at(), g = begin(x, z, heading, up, f.t);
      if (stands) { g.y = stands.table.top + g.spec.stand; g.vx = g.vy = g.vz = g.speed = 0; g.onSand = true; g.rest = 1; g.pitch = 0; g.above = 0; }
      return g;
    };
    ui.ways.ask(null); ui.start(); ui.over(false); input.center(); legUi.hide(); havenUi.hide(); if (fell < 1.05) { fell = -1; ui.veil(0); } alone(); // (after a crash it grows light by itself)
    if (far && !await travel(() => { change(settings.craft); if (afoot) climbIn(); stood = null; away = 0; emptyHands(); return make(); }, hour)) return;
    if (kind !== settings.craft) { change(settings.craft); lonely = false; }
    f = make(); last = { ...f }; Object.assign(seen, f); chase.reset(f); haul.arms = null; if (afoot) climbIn(); stood = null; away = 0;
    flying = true; since = 0; beside = 0; taken = company.free;
    there();
  }

  /** Whoever comes while the others are on their way leaves the title for where the friend is whose eyes they have until the next haven. */
  function late(): void {
    ui.ways.ask(null); ui.start(); input.center(); legUi.hide(); flying = taken = true; since = 0; beside = 0;
    void travel(() => { const { x, z, heading, above } = company.watched?.f ?? f; return begin(x, z, heading, Math.max(45, above), f.t); }, company.hour);
  }

  // --- The daily run -------------------------------------------------------------------------------
  let day = dayOf(idOf(new Date())), sites: Fallen[] = [], counting = false, tried = false; // whether this try will count, and whether it does already
  /** Is it still that day? If not, it is the new one's desert from now on; and who has come down there meanwhile. */
  function freshDay(): void {
    const { id } = day = dayOf(idOf(new Date()));
    sites = [];
    void fetchFallen(id).then((list) => { if (id !== day.id) return; sites = list; if (list.length && flying && mode === "today" && !underway && !course.run.end) strew(); });
  }
  /** Where the day begins, for everybody alike. */
  const dawn = (): Flight => { const at = begin(day.x, day.z, day.heading, 45); at.tuning = NEUTRAL; return at; };
  async function flyToday(): Promise<void> {
    ui.start(); input.center(); legUi.hide(); tried = counting = false; freshDay();
    if (!await travel(() => { change(day.craft); emptyHands(); gone.clear(); places.renew(); bares = 0; return dawn(); }, day.hour)) return;
    // (It has flown by itself for some pictures, on every device another way.)
    f = dawn(); last = { ...f }; Object.assign(seen, f); chase.reset(f); stage.time = day.hour;
    counting = triesLeft(today(settings.day, day.id)) > 0;
    course.begin(day); strew();
    flying = taken = true; since = 0; beside = 0;
  }
  /** Those who came down near this leg today, a dozen at most, spread along it. */
  function strew(): void {
    const { goal } = course.run, x0 = f.x, z0 = f.z, l = Math.hypot(goal.x - x0, goal.z - z0) || 1, ux = (goal.x - x0) / l, uz = (goal.z - z0) / l;
    const all = sites.length || !TESTING ? sites : madeUp(day.id, [0.2, 0.42, 0.6, 0.8].map((u, k) => ({ x: x0 + ux * l * u - uz * (k % 2 ? 260 : -240), z: z0 + uz * l * u + ux * (k % 2 ? 260 : -240) })));
    const along = (q: Fallen): number => (q.x - x0) * ux + (q.z - z0) * uz, off = (q: Fallen): number => Math.abs((q.z - z0) * ux - (q.x - x0) * uz), kept: Fallen[] = [];
    for (const q of all.filter((o) => along(o) > 500 && along(o) < l - 500 && off(o) < 1100).sort((a, b) => off(a) - off(b))) if (kept.length < 12 && kept.every((o) => Math.hypot(o.x - q.x, o.z - q.z) > 300)) kept.push(q);
    fallenHere(kept);
  }
  /** Every picture of a daily run: after half a minute, or a haven, the try is used up. */
  function dayOn(): void {
    if (!counting || mode !== "today" || course.run.time < COUNTS && !course.legs) return;
    counting = false; tried = true; if (triesLeft(today(settings.day, day.id)) <= 1) feats.did("daily");
    const t = today(settings.day, day.id); settings.day = { ...t, used: t.used + 1 }; save(settings);
  }
  ui.ways.onPick = pickWay;
  /** To school: out of any group first. */
  const toSchool = (): void => { if (mode === "together") company.close(); mode = "school"; };
  ui.onSchool = () => { ui.onTitle(); if (!flying) { toSchool(); lessonAt = 0; teaching.prepare(); dress(); void teach(); } };
  // Whoever comes for the first time is asked one thing, and either way it goes into the air.
  // (But not whoever has been invited: their friends are waiting.)
  if (!invite && !settings.asked && !settings.learned && !settings.record) ui.ways.ask((learn) => { settings.asked = true; save(settings); sound.wake(); if (learn) { toSchool(); teaching.prepare(); dress(); void teach(); } else start(); });
  const sunwardAt = (hour: number): number => { stage.time = hour; return sunward(); };
  /** A lesson begins: everybody at their places. */
  async function teach(): Promise<void> {
    const id = LESSONS[lessonAt], at = LESSON_STARTS[id];
    ui.start(); ui.over(false); input.center();
    const there = await travel(() => {
      change("heron");
      const p = pupil(id, SPECS.heron, tuned(), f.t);
      if (afoot) climbIn(); stood = null; away = 0; emptyHands();
      return p;
    }, at.hour);
    if (!there) return;
    course.outing(schoolRun(id, f), havensNear(HOME.x, HOME.z, 60)[0]);
    teaching.begin(id, course.world.ground, f.t);
    flying = taken = true; since = 0; beside = 0; warnedOf = 2; // (of storm and ropes the teacher speaks)
  }
  /** Every step of a lesson; and after it the next one with a beat, as in a haven. */
  function schoolday(): void {
    const { now } = teaching;
    if (!now) return;
    if (teaching.step(f, course.run, course.world, course.moor ? fast(course.moor) : 0, STEP) && !settings.lessons.includes(now.id)) { settings.lessons.push(now.id); save(settings); if (LESSONS.every((l) => settings.lessons.includes(l))) feats.did("school"); }
    if (now.gone > 2.5) teaching.fetch(f);
  }
  let lonely = false; // the others have been let go of
  /** Those that nobody can look at cost no memory in flight. After a crash they are fetched again. */
  function hold(): void {
    if (stage.caster !== body.group && (flying || formation.settled)) stage.caster = body.group;
    const all = !flying || !!course.run.end && course.run.end !== "landed";
    if (all && lonely) { lonely = false; hangar.fill(); } else if (!all && !lonely && since > 4 && formation.alone) { lonely = true; hangar.keep(body); }
    if (!flying && beside === 1 && formation.awaited && hangar.get(formation.awaited)) { formation.choose(formation.awaited); dress(); }
  }

  // --- Legs ------------------------------------------------------------------------------------
  /** The best of the day, with so many points now. */
  function dayBest(total: number): number {
    dayOn(); const t = today(settings.day, day.id), best = tried ? Math.max(t.best, total) : t.best;
    // (After midnight it is another day's list.)
    if (tried) { settings.day = { ...t, best }; if (day.id === idOf(new Date())) score(total, "today"); } return best;
  }
  const course = createCourse({
    flight: () => f, craft: () => SPECS[kind], settings, legUi, havenUi,
    onShaken: (many) => feats.shook(many), onJourney() { feats.begin(); novice = settings.record <= 0 && settings.together <= 0; }, onFlown: (danger, freight) => feats.flown(danger, freight),
    onEarned(c) { if (c !== "heron") feats.did(c); if (!given) ui.tell(T.isYours.replace("*", SPECS[c].name), T.waits); },
    onLanded() { titleView = course.way ? lookAcross() : chase.heading + 0.5; }, onAgain() { taken = true; }, onOut(dark) { input.center(); if (mode === "today") strew(); if (dark) { ui.veil(1); if (mode !== "together") stage.time = NIGHTFALL; void veiled(0, 1500); } },
    onRetry() { if (!underway) void flyToday(); },
    onPaid(total) { if (mode === "today") dayBest(total); else score(total); },
    onOver(total, legs, brought) {
      if (course.run.end === "landed") feats.landed(legs, course.run.touch, stage.time, brought);
      if (mode !== "today") { score(total); score(legs, "havens"); return { best: settings.record, name: T.record }; }
      const best = dayBest(total); if (tried && f.crashed) reportFallen(day.id, { x: f.x, z: f.z, turn: f.heading, craft: day.craft, leg: course.run.leg });
      return { best, name: T.dayBest };
    },
  });

  /** The ship of the flying trader: one can land on it while it flies. */
  const trader = createTrader({ scene: stage.scene, over: stage.over, root, uniforms: stage.uniforms, skins: rocks.skins, renderer: stage.renderer, level: stage.numbers.quality, course, input, flight: () => f, early: (things, over) => stage.early(things, over), eye: () => eye, looks: (out) => stage.camera.getWorldDirection(out), size: () => ({ long: footprint(kind).long, wide: footprint(kind).wide }), nose: (out) => { body.hitch(0, out); },
    says: (voice, mood, far, side) => sound.outside(voice, mood, far, side), heard: (s, dt) => sound.ship(s, dt), knock: () => sound.take(null), dark: () => Math.max(1 - smooth(5.9, 7, stage.time) * smooth(18.2, 17.1, stage.time), storm.gloom), tell(text, seconds) { advice = text; advised = seconds; }, first: () => !settings.aboard, stood() { if (!settings.aboard) { settings.aboard = true; save(settings); } },
    project(x, y, z) { spot3.set(x - stage.origin.x, y, z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse); const front = spot3.z < 0; spot3.applyMatrix4(stage.camera.projectionMatrix); return { x: spot3.x * 0.5 + 0.5, y: 0.5 - spot3.y * 0.5, front }; } });
  /** One flies by oneself, on a journey, freely or with others, and may be swallowed: not with a friend on one's second seat, for they would have no aircraft in there. */
  const eatable = (): boolean => flying && taken && mode !== "today" && mode !== "school" && !(mode === "together" && (!company.aloft || company.carried || company.watched || company.taken)) && !afoot && !stood && fell < 0 && !course.run.end && !guestAt() && !trader.holds(f);
  const belly = createBelly({ stay: () => stay, flight: () => f, hour: () => stage.time, may: eatable, free: () => course.run.free, beat: () => input.controls.beat, finds: () => { const { strong, load } = course.relics(); return { strong, load, names: { part: strong ? T[(strong + "Name") as "heartName"] : "", load: T.oldLoad } }; }, group: () => { const { crew } = company; return mode === "together" && crew ? { time: crew.time(performance.now()), seat: company.place, ...company.eaten } : null; } });

  /** The whale of the sand (src/whales.ts): round the graveyard in a free flight, on a journey beside crazy ways; never at school, on the day's run, or on anybody's first journey. */
  let novice = true; const whales = createWhales({
    stage, sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, flight: () => f, walker: () => afoot?.walker ?? null, hour: () => stage.time, quiet: () => course.run.rules.quiet ?? 1, crew: () => mode === "together" ? company.crew : null, land: (x, z) => drifted(x, z, height(x, z), course.tables) + moundAt(x, z),
    where() { if (!flying || measuring || underway || course.run.end) return null; if (mode === "free" || mode === "together" && company.roams) return { sort: "free" }; const l = mode === "journey" || mode === "together" ? course.leg : null; return l && l.way.danger === 2 && !novice ? { sort: "leg", seed: l.seed, n: l.n, from: l.from, to: l.to } : null; },
    // (On foot on its back one is heard as well, though nobody is swallowed there.)
    spared: () => !(belly.may || afoot && taken && !guest) || course.table < 60 || indoors > 0.3 || company.downed, sound: (what, far, side) => sound.whale(what, far, side), jolt: (hard) => chase.jolt(hard),
    nears: (on) => belly.ready(on), swallow: () => belly.swallow(), keeps: () => belly.on, dark(on) { if (on) root.classList.add("dims"); void veiled(on ? 1 : 0, on ? 260 : 900).then(() => { if (!on) root.classList.remove("dims"); }); },
  });
  belly.onOut = (out) => whales.threw(out);

  /** Out of the belly of the whale: what one has taken along from in there, and a word about it; whoever gets out of it (the sail and the badge for the first time hang on this); and whoever does not: it is dark, and then the plate tells it, or, with friends, one looks on. */
  function brings(has: "part" | "load"): void { const { strong } = course.relics(); if (has === "part" && strong) { course.bears(strong); advice = T.whaleTook.replace("*", T[(strong + "Name") as "heartName"]) + ". " + T[(strong + "Text") as "heartText"]; } else advice = T.whaleTook.replace("*", T.oldLoad) + " (" + course.bears("load") + ")"; advised = 7; }
  function escaped(): void { feats.did("swallowed"); }
  /** The fountain of sand it throws one out in: where it stands, and since when (s). */
  const spouts = { x: 0, z: 0, since: 99 };
  function kept(): void { ui.veil(1); root.classList.remove("dims", "glares"); if (mode === "together") { company.swallowed(); void veiled(0, 1500); return; } course.perish(); fell = 1.04; }

  // Who flies with one.
  const breeze = { x: 0, y: 0, z: 0 }, gaze = { yaw: 0, pitch: 0 }, seated = newWalker(0, 0, 0, { ground: () => 0 }), seatEye = new Vector3(), lean = new Quaternion(), about = new Euler(0, 0, 0, "YXZ");
  let stranded = { x: 0, z: 0 };
  /** All of a sudden on foot, one's aircraft a wreck: one comes to looking at what is coming. */
  function strand(at: { x: number; z: number }, wreck: { x: number; z: number; turn: number }): void {
    stranded = at; const spec = SPECS[kind]; f = createFlight(spec, { x: wreck.x, z: wreck.z, y: height(wreck.x, wreck.z) + spec.stand, heading: wreck.turn, speed: 0 }); Object.assign(f, { t: seen.t, onSand: true, rest: 1 }); last = { ...f }; Object.assign(seen, f);
    const back = course.run.storm.heading + Math.PI, aside = Math.atan2(wreck.x - at.x, at.z - wreck.z) - back; // (the storm before one's eyes, and the wreck beside it)
    afoot = { walker: newWalker(at.x, at.z, back + 0.45 * Math.atan2(Math.sin(aside), Math.cos(aside)), sands), deed: null, done: 0, solids: [rock, wrecks, edge, rim], caught: 0 }; stood = null; away = 1; shore.in = false; haul.arms = null;
    input.walk(false); input.walk(true); root.classList.add("afoot"); root.classList.remove("riding"); body.group.visible = false; flying = taken = true;
    if (fell < 1.05) { fell = 1.05; ui.veil(1); }
  }
  /** From the second seat one mends what one can see, half as fast as standing before it. */
  const behind: Afoot = { walker: newWalker(0, 0, 0, { ground: () => 0 }), deed: null, done: 0, solids: [], caught: 0 }, torn: Chance[] = [];
  function mendBehind(dt: number): void {
    const w = behind.walker; w.x = eye.x; w.y = eye.y - EYES; w.z = eye.z; ahead0.set(0, 0, -1).applyQuaternion(stage.camera.quaternion); w.yaw = Math.atan2(ahead0.x, -ahead0.z); w.pitch = Math.asin(clamp(ahead0.y, -1, 1));
    torn.length = 0; company.sores((which, sort, q, able) => { torn.push({ kind: sort, which, need: MENDS, able, x: q.x + stage.origin.x, y: q.y, z: q.z + stage.origin.z, reach: 30, wide: 0.965 }); });
    const done = holdOn(behind, choose(behind, EYES, torn), input.holds, dt * 0.5); if (done) { company.mended(done.which); sound.take(null); }
    root.classList.toggle("mends", torn.length > 0);
  }
  const ahead0 = new Vector3();
  /** The aircraft on whose second seat one sits is one's own to fly from this moment. */
  function seize({ kind: to, f: g }: { kind: Craft; f: Flight }): void {
    change(to); body.shade(false); f = { ...g, spec: SPECS[to], tuning: tuned(), events: [] }; last = { ...f }; Object.assign(seen, f);
    alone(); input.center(); chase.reset(f); flying = taken = true; since = 0;
  }
  const rises = { on: 1, from: new Vector3(), turn: new Quaternion() }; // the way up to a second seat: how far on, and from where
  /** All are down: nobody can fetch anybody any more. It grows dark, and then one's aircraft flies on by itself behind the plate. */
  function ends(): void {
    if (!afoot && body.group.visible) return;
    void veiled(1, 700).then(() => { if (!company.on) return; course.giveUp(); alone(); const { x, z, up } = backFrom(f.x, f.z, f.heading); f = begin(x, z, f.heading, up, f.t); last = { ...f }; Object.assign(seen, f); chase.reset(f); taken = false; void veiled(0, 1100); });
  }
  /** While the page was put away one's aircraft has flown on by itself: as far as it would have, but for a minute at the most. */
  function missed(seconds: number): void {
    const c = { ...hands }; for (let left = Math.min(60, seconds); left > 0 && !f.crashed; left -= 2 * STEP) step(f, autopilot(f, course.world, c, nearestStone), course.world, 2 * STEP);
    f.events.length = 0; last = { ...f }; Object.assign(seen, f); chase.reset(f); trails.clear();
  }
  /** Onto somebody's second seat, or off it. */
  function mount(on: boolean): void {
    gaze.yaw = gaze.pitch = 0; root.classList.toggle("riding", on); haul.arms = null;
    if (!on) lonely = false; // (another one may have been fetched meanwhile)
    root.classList.remove("mends");
    if (on) { rises.on = 0; rises.from.copy(eye); rises.turn.copy(turn); }
    if (on) { afoot = null; stood = null; away = 0; root.classList.add("afoot"); input.walk(true); body.group.visible = false; }
    else if (!afoot) { root.classList.remove("afoot"); input.walk(false); }
  }
  /** What is heard and seen of a load on ropes. */
  function hauls(at: { x: number; y: number; z: number }, h: Heard, dt: number): void {
    const far = Math.hypot(at.x - seen.x, at.y - seen.y, at.z - seen.z), side = sideOf(at.x, at.z);
    if (h.rings > 0) sound.strike(h.rings, far, side);
    sound.ropes(h.groans, h.strained, dt); if (h.tore) { sound.tears(0, 0); chase.jolt(0.6); } if (h.others) sound.tears(far, side);
    if (h.knocks > 2) dust.burst(at.x, at.y - 1, at.z, Math.min(14, 3 * h.knocks));
  }
  const towed = createTowed({ stage, course, build: (what) => places.createLoad(what), hauls, tell(text, seconds) { advice = text; advised = seconds; }, wind(x, z) { course.world.wind(x, height(x, z) + 2, z, seen.t, breeze); return breeze; } });
  const company = createCompany({
    root, title: root.querySelector<HTMLElement>(".title")!, stage, sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, course, havenUi, body: () => body, seen: () => seen,
    strand, mount, missed, ends, ready: (to) => hangar.fetch(to), grab: seize, wrecks: fallenHere, dark(then) { void veiled(1, 500).then(() => { then(); void veiled(0, 900); }); }, walker: () => afoot?.walker ?? null, tell(text) { advice = text; advised = 5.5; },
    wind(x, z) { course.world.wind(x, height(x, z) + 2, z, seen.t, breeze); return breeze; },
    world: { // (The trader's ship is under oneself, not under them: where they stand on it they say.)
      ground(x, z) { const { run } = course, { ship } = run; run.ship = null; const y = course.world.ground(x, z); run.ship = ship; return y; }, wind: (x, y, z, t, out) => course.world.wind(x, y, z, t, out) },
    // (On the test page whoever has it open is in the same group; everywhere else the server brings friends together.)
    line: (code) => TESTING ? pageLine("sandwake-" + code.toLowerCase()) : ROOMS ? serverLine(ROOMS, code) : Promise.resolve(null), code: () => TESTING ? "DUNES" : newCode(), name: () => called,
    own: () => ({ kind, sail: worn(kind), f, hands }), hour: () => stage.time,
    free() {
      if (!settings.roams) return null;
      const { hour, land, storm } = settings.free, at = placeAt(hour), there = land && BEGINNINGS[land];
      return { x: there ? there.x : at.x, z: there ? there.z : at.z, heading: there ? there.heading : sunwardAt(hour) + ACROSS + ASIDE, storm, hour };
    },
    within: () => { const told = stay.told?.within ?? null; return told && belly.told ? { ...told, whale: belly.told } : told ?? (belly.on ? { at: "whale" } : null); /* (Swallowed is swallowed, from the first moment in the dark on.) */ }, opens: () => allSix() && (stay.on ? !guest : !!theStair()), horn: () => { const { house, walker: w } = stay; if (!stay.on || !house || !w) { sound.signal(0, 30, 0); return; } /* (It comes in by the gate.) */ const { gate } = house.parts[0].room, { far, side } = heardFrom(house, w, gate.x, gate.y ?? 0, gate.z); sound.signal(0, 60 + 6 * far, side); }, heard: (which, far, side) => sound.signal(which, far, side),
    afoot: () => stay.told ? stay.told.foot : afoot ? trader.strolling(sayAfoot(afoot.walker, afoot.deed && afoot.done > 0 ? "mend" : "none", afoot.done), afoot)
      : company.carried ? sayAfoot({ ...seated, x: f.x, y: f.y, z: f.z, yaw: f.heading + Math.PI + gaze.yaw, pitch: gaze.pitch }, "sit", 1) : null, take: (at, hour, far, there) => void take(at, hour, far, there),
    watch(on) { if (on) { fell = -1; ui.veil(0); alone(); } body.group.visible = !on; chase.reset(f); if (on && !flying) late(); },
    project(x, y, z) { spot3.set(x - stage.origin.x, y, z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse); const front = spot3.z < 0; spot3.applyMatrix4(stage.camera.projectionMatrix); return { x: spot3.x * 0.5 + 0.5, y: 0.5 - spot3.y * 0.5, front }; },
    sound(which, at) { if (at) sound.signal(which, Math.hypot(at.x - f.x, at.y - f.y, at.z - f.z), sideOf(at.x, at.z)); else sound.signal(which, 0, 0); },
    looks() {
      ahead0.set(0, 0, -1).applyQuaternion(stage.camera.quaternion); let far = 30;
      for (; far < 900; far += Math.max(6, far * 0.03)) { const x = eye.x + ahead0.x * far, y = eye.y + ahead0.y * far, z = eye.z + ahead0.z * far; if (y < height(x, z) || nearestStone(x, y, z, near, course.tables).d < 0) break; }
      return { x: eye.x + ahead0.x * far, y: eye.y + ahead0.y * far, z: eye.z + ahead0.z * far };
    },
    told: room, feat: (id) => feats.did(id), build: (what) => places.createLoad(what),
    hauls, over(points) { if (points > 0 && company.crew!.people.size > 1) score(points, "together"); settings.together = Math.max(settings.together, points); save(settings); return settings.together; }, deck: () => trader.told(afoot), slips: (by) => trader.ship?.slip(by), ship: () => trader.ship?.at ?? null, planks: trader.under, seats: trader.seats, brings: trader.brings, leave: () => toTitle(), dress: () => dress(), fetches: () => strangers.fetches || trader.fetches, guest: () => strangers.aboard,
    copy: async (code) => { try { await navigator.clipboard.writeText(location.origin + location.pathname + "?room=" + code); return true; } catch { return false; } },
  });

  // Whoever is stranded beside the way, and the signs from the air (src/stranger.ts).
  const sandsAlone = (x: number, z: number): number => soil(x, z), strangers = createStrangers({
    stage, sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, course, tracks, flight: () => f, seen: () => seen, body: () => body, kind: () => kind,
    on: () => flying && taken && (mode === "journey" || mode === "today" || mode === "together" && company.on && !company.roams) && !measuring, foot: () => afoot?.walker ?? null, sun: () => { sunward(); return sun; }, hour: () => stage.time,
    input, soil: sandsAlone, solids: [(at, y) => rock(at, y), (at, y) => wrecks(at, y)], wind(x, z) { course.world.wind(x, height(x, z) + 2, z, seen.t, breeze); return breeze; },
    drops(q) { haul.down.push(q); const m = places.createFind(q.kind).group; m.rotation.order = "YXZ"; m.rotation.set(0, -q.turn, q.tilt); m.renderOrder = 0.14; laid.set(q, m); stage.scene.add(m); }, camp: () => places.createFind("camp"), calls(x, z) { const far = Math.hypot(x - f.x, z - f.z), side = sideOf(x, z); sound.signal(2, far, side); sound.flare(far, side); }, tell(text, seconds) { advice = text; advised = seconds; }, first: () => !settings.deeds.saved,
    others: () => mode === "together" ? company.fleet : [], taken: () => mode === "together" && company.taken, seat: () => mode === "together" ? company.place : 9, flies: () => !(mode === "together" && (company.downed || company.carried || company.watched)), more: (at) => animal.films(at),
  });

  /** The frightened animal in its basket, and who waits for it (src/animal.ts). */
  const animal = createAnimal({ on: () => flying, stage, sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, course, seen: () => seen, body: () => body, kind: () => kind, wind(x, z) { course.world.wind(x, height(x, z) + 2, z, seen.t, breeze); return breeze; }, tell(text, seconds) { advice = text; advised = seconds; }, others: () => mode === "together" ? company.fleet : [] });

  // --- From within -----------------------------------------------------------------------------
  const otherView = (): void => { if (flying && !afoot && !ui.sheetOpen && cockpit.has(kind)) { settings.inside = !settings.inside; save(settings); } };
  ui.onView = otherView; input.onView = otherView;

  // --- On foot ---------------------------------------------------------------------------------
  /** On whose table one walks about; and being inside. */
  let guest: Haven | null = null;
  const stonesUi = createStonesUi(root); let atBoard = false, calls = false, sixth = 0;
  /** One has been out in the middle of the last sea: whoever has the six tiles gets its sail. */
  const outAtSea = (): void => { if (allSix()) feats.did("sea"); };
  const friendsIn = createVisitorsIn({ stage, people: () => mode === "together" && company.crew && company.crew.people.size > 1 ? company.crew.people.values() : null, seat: () => company.crew?.people.get(company.crew.me)?.seat ?? 9, pilots: () => company.pilots }), news = createNews();
  /** A tile has been found, by oneself or by a friend who is in the same haven: it counts, and one sees its place among the others for as long as one looks. */
  /** (Whoever has closed the page with a tile in their hands has it, and gets what belongs to it when they fly again.) */
  function earns(): void { if (settings.tiles.length) feats.did("tile"); if (allSix()) feats.did("tiles"); }
  let taken0 = -1, badge = false; const bags = (k: number): void => { if (!settings.tiles.includes(k)) { taken0 = k; settings.tiles = [...settings.tiles, k]; save(settings); } };
  function gains(k: number, by?: string): void { bags(k); if (taken0 === k) { taken0 = -1; badge = true; if (allSix()) void stage.early(places.opens()); } clearTimeout(sixth); const shows = (): void => { six.show(settings.tiles, k, moreTiles(settings.tiles), by); sixth = window.setTimeout(() => { six.hide(); /* (The badge comes when the picture of the tiles has gone: its card would lie over the words.) */ if (badge) { badge = false; earns(); } }, 7500); }; /* (First one sees how the friend holds it.) */ if (by && stay.on) sixth = window.setTimeout(shows, 2400); else shows(); }
  const stay = createStay({ friends: friendsIn, beenOut: () => outAtSea(), stage, input, skins: () => rocks.skins, calm: () => settings.calm, veil: (to, ms, bright) => { const how = bright ? "glares" : "dims"; root.classList.add(how); return veiled(to, ms).then(() => { if (to === 0) root.classList.remove(how); }); }, gazes(on) { root.classList.toggle("gazes", on); }, rests(on) { root.classList.toggle("rests", on); }, wall: (h) => ({ face: havens.facing(h), far: havens.across(h), from: havens.outlook(h) }), ear: { says: (...p) => sound.says(...p), once: (...p) => sound.once(...p) }, glass: canvas, knows: () => settings.stones, learned: (much) => { if (settings.stones < much) { settings.stones = much; save(settings); } }, has: (k) => settings.tiles.includes(k), keeps: bags, found: gains, own: () => { cockpit.look(false, body, 1); return { body, f, prints: footprint(kind) }; }, theirs: (seat) => company.eatenBy(seat), wakes: () => belly.wakes(), thrown() { const { how, has } = belly.out(); footed = null; input.walk(false); root.classList.remove("afoot"); if (how === "lost") { kept(); return; } if (has) brings(has); else if (how === "spat") { advice = T.whaleSpat; advised = 5; } throwOut(f, course.world.ground(f.x, f.z)); Object.assign(spouts, { x: f.x, z: f.z, since: 0 }); belly.onOut({ x: f.x, y: f.y, z: f.z, high: f.above, heading: f.heading, pitch: f.pitch, late: how === "spat" }); if (how === "thrown") escaped(); last = { ...f }; Object.assign(seen, f); trails.clear(); chase.reset(f); /* (Whoever steers with the mouse points ahead again, and not at the sky.) */ input.aim.reset(f.heading, 0); }, within(on) { if (belly.on) root.classList.toggle("afoot", on); root.classList.toggle("housed", on); if (!on) root.classList.toggle("called", calls = false); if (on) raidUi.frame(null, spotOf, 0); /* (Whoever goes down the stair stands before it when they come up again, with their back to it.) */ const stair = on && !guest && afoot && theStair(); if (stair) Object.assign(afoot!.walker, { x: stair.stair.door.x, z: stair.stair.door.z, yaw: stair.stair.door.yaw + Math.PI, pitch: 0.03, vx: 0, vz: 0, pace: 0 }); } });
  /** As near as this to the stair one has to walk, or to land, before what lies under it is made ready (m); so near one stands before it, and so near one hears it for the first time. */
  const WALKS = 90, STANDS = 170, BEFORE = 2.3, HEARS = 11;
  const footUi = createFootUi(root), chances: Chance[] = [], found: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
  /** Somebody walks out there; and how far the view is with them: 0 at the aircraft, 1 in their eyes. */
  let afoot: Afoot | null = null, stood: Afoot | null = null, away = 0;
  /** The sand alone: no tops of rocks, no tables. */
  const soil = (x: number, z: number): number => drifted(x, z, height(x, z), course.tables) + moundAt(x, z) + swellAt(x, z), edge = brink(soil), shore = newShore();
  /** How high somebody stands who is on foot, or would be if they climbed out now. */
  const standsAt = (): number => afoot ? afoot.walker.y : f.y - f.spec.stand;
  const sands = {
    // (Where floors lie one over the other, that one counts on which the walker is.)
    ground: (x: number, z: number): number => { if (guest && onTable(guest, x, z)) return guest.table.top; const deck = trader.under(x, z, standsAt()); if (deck > -Infinity) return deck; const back = backUnder(x, z, standsAt()); if (back > -Infinity) return back; let y = soil(x, z); y -= deepIn(shore, x, y, z); y = Math.max(y, topUnder(x, z, standsAt())); for (const p of places.near) if (p.floor && Math.hypot(p.x - x, p.z - z) < reachOf(p)) { const on = p.floor(x, z, afoot?.walker.y); y = p.under && on > -Infinity ? on : Math.max(y, on); } return y; },
    firm: (x: number, z: number): number => { if (guest || topUnder(x, z, standsAt()) > -Infinity || trader.under(x, z, standsAt()) > -Infinity || whales.firm(x, z, standsAt()) > 0) return 1; for (const p of places.near) if (p.firm && Math.hypot(p.x - x, p.z - z) < reachOf(p)) return p.firm(x, z, afoot?.walker.y); return 0; },
  };
  /** How dark it is where somebody walks, and how well they are out of the storm: only inside of something is it either. */
  const within = (what: "dark" | "shelter", { x, y, z }: { x: number; y: number; z: number }): number => { let most = 0; for (const p of places.near) if (p[what] && Math.hypot(p.x - x, p.z - z) < reachOf(p)) most = Math.max(most, p[what](x, z, y)); return most; };
  const rock: Solid = (at, y) => { nearBridge(at.x, y + 1, at.z, nearStilts(at.x, y + 1, at.z, nearest(at.x, y + 1, at.z, found, course.tables))); const l = Math.hypot(found.nx, found.nz); if (found.d < 0.7 && l > 0.05) { at.x += found.nx / l * (0.7 - found.d); at.z += found.nz / l * (0.7 - found.d); } };
  /** Crashed couriers are as solid as they look; one walks round them. */
  const wrecks: Solid = (at, y) => { for (const p of places.near) if (Math.hypot(p.x - at.x, p.z - at.z) < reachOf(p) + 3) p.solid(at, y); };
  // (Nobody climbs out into water that is deeper than one's hips.)
  /** The haven on whose table one stands, as long as nobody waits for one there: neither in the daily run nor at school; with friends once one has arrived, or whenever one roams. */
  const guestAt = (): Haven | null => {
    if (!flying || !f.onSand || f.crashed || mode === "today" || mode === "school" || mode === "together" && !company.hosted || course.table > 0 || trader.holds(f)) return null;
    if (course.run.end && course.run.end !== "landed") return null;
    const h = course.run.end === "landed" ? course.way?.to : havensNear(f.x, f.z, 60)[0]; return h && Math.hypot(h.x - f.x, h.z - f.z) < h.table.r + 4 ? h : null;
  };
  /** Whoever has the six tiles may go down; and whoever is with a friend who has them and stands there, or is down there already: then the slab slides aside for them too, for this time. */
  let along = false; const mayGoDown = (): boolean => { if (trial || allSix()) return true; const now = mode === "together" && company.opened(); if (now && !along) void stage.early(places.opens()); along ||= now; return now; };
  /** The open stair beside Varrak, if one is near it: on foot, or landed close by. Nobody goes down where nobody goes in at a gate. */
  const theStair = (): StairPlace | null => {
    if (!mayGoDown() || !flying || f.crashed || guest || trader.holds(f) || course.run.end || mode === "today" || mode === "school" || mode === "together" && !company.hosted) return null;
    const by = (q: { x: number; z: number }, far: number): boolean => Math.hypot(q.x - SPOT.x, q.z - SPOT.z) < far; if (!(afoot ? by(afoot.walker, WALKS) : f.onSand && f.rest > 0.6 && by(f, STANDS))) return null;
    return places.near.find((p): p is StairPlace => isStair(p) && p.stair.open) ?? null;
  };
  /** What is being made ready now, or what one is in: the inside of the haven on whose table one stands, or what lies under the stair. */
  const behindIt = (): Into | null => belly.wanted ?? (stay.on ? guest ?? UNDER : guestAt() ?? (theStair() ? UNDER : null));
  /** Under a quay nobody climbs out: there is no way out on foot either. */
  const pent = (): boolean => { const h = havensNear(f.x, f.z, 60)[0]; return !!h && under(f, h); };
  const mayLeave = (): boolean => !!guestAt() && taken && !afoot && !stood && fell < 0 && f.rest > 0.9 && !stay.on || !company.carried && !company.watched && course.run.tide.deep < 0.9 && !(teaching.now && teaching.now.id !== "storm") && flying && taken && !afoot && !stood && !course.run.end && fell < 0 && canLeave(f, course.table) && !pent();
  /** Near enough to the hull to climb in without having to look for the seat. */
  const mayBoard = (): boolean => !!afoot && !company.downed && (!course.run.end || !!guest) && Math.hypot(afoot.walker.x - f.x, afoot.walker.z - f.z) < footprint(kind).long + 1.6;
  // Four ropes: from nose, tail and both shoulders to pegs in the sand.
  const moorings = createMoorings(), berths: Berth[] = Array.from({ length: ROPES }, () => ({ ax: 0, ay: 0, az: 0, x: 0, y: 0, z: 0 })), hitch = new Vector3();
  stage.scene.add(moorings.group);
  /** Nose, tail, right and left: to which side their pegs stand, and how far ahead. */
  const PEGS = [[0, 1], [0, -1], [1, 0], [-1, 0]] as const;
  let warnedOf = 0; // 1: the storm is close and it stands loose, 2: a rope has torn
  function berth(): void {
    const { long, wide, back } = footprint(kind), front = long - back, rear = long + back, sn = Math.sin(f.heading), cs = Math.cos(f.heading);
    PEGS.forEach(([aside, ahead], k) => {
      const b = berths[k], x = aside * (wide + 2.7), z = ahead > 0.5 ? front + 2.3 : ahead < -0.5 ? -rear - 1.9 : 1.1;
      body.hitch(k as 0, hitch); b.ax = hitch.x + stage.origin.x; b.ay = hitch.y; b.az = hitch.z + stage.origin.z;
      b.x = f.x + cs * x + sn * z; b.z = f.z + sn * x - cs * z; if (trader.holds(f)) trader.inboard(b); b.y = sands.ground(b.x, b.z);
    });
  }
  /** Ropes in this picture, and what the storm does to them. */
  let trodden: { x: number; z: number } | null = null; // where somebody has walked last
  let pressed = false, footed: CraftModel | null = null; // whose feet know where the sand is
  function showMoor(): void {
    // Where it stands the sand is dark round its feet; and that goes as soon as it flies.
    const stands = flying && f.onSand && f.rest > 0.6 && !f.crashed && sound.floor === "sand" && !trader.holds(f) && !whales.holds(f);
    if (stands !== pressed) {
      pressed = stands;
      const big = bodyOf(SPECS[kind]);
      tracks.rest(stands ? ([0, 1] as const).map((left) => { body.foot(left, hitch); return { x: hitch.x + stage.origin.x + Math.sin(f.heading) * 0.3 * big, z: hitch.z + stage.origin.z - Math.cos(f.heading) * 0.3 * big, yaw: f.heading, long: 0.62 * big, wide: 0.40 * big }; }) : [], sands.ground);
    }
    if (body !== footed) { footed = body; body.underfoot((x, z) => course.world.ground(x + stage.origin.x, z + stage.origin.z)); }
    const { moor, run } = course, there = !!moor && (!!afoot || course.moored) && !run.end;
    if (there) berth();
    const air = there ? course.world.wind(f.x, f.y, f.z, f.t, gust) : gust;
    body.gale(there ? Math.max(0, Math.hypot(air.x, air.z) - 7) : 0);
    moorings.update(body.textures, there ? moor!.ropes : null, moor?.since ?? [], moor?.pull ?? [], berths, air, sands.ground, stage.origin, seen.t);
    if (!there) { dug = null; return; }
    if (warnedOf < 1 && afoot && run.ahead < 900 && !trader.holds(f)) { warnedOf = 1; advice = T.tieIt; advised = 6; }
    // While one sees nothing the wind digs something out near by: it stands there when the dust settles.
    // And it has taken all tracks.
    if (moor!.raged > 8 && !dug && !trader.holds(f)) { dug = layBare(f.x, f.z, mode === "today" ? rand2(day.seed, ++bares, 307) : Math.random()); tracks.wipe(); } else if (run.calm > 0) dug = null;
    if (dug) for (const until = performance.now() + 0.6; performance.now() < until;) if (dug.next().done) break;
    if (tore) { tore = false; sound.crack(); chase.jolt(0.3); if (warnedOf < 2) { warnedOf = 2; advice = T.tornLoose; advised = 5; } }
  }
  const pointed = new Vector3(), looks = new Vector3();
  let bares = 0; // so often on this day
  /** So long (s) one has been stuck under a quay; and one is just being let out. */
  let stuck = 0, letting = false;
  let tore = false, dug: ReturnType<typeof layBare> | null = null;
  function climbOut(): void {
    if (!mayLeave()) return;
    guest = guestAt(); const steps = stepOut(f, footprint(kind), sands), w0 = steps.walker, aloft = trader.holds(f), high = guest || aloft ? -Infinity : topUnder(f.x, f.z, standsAt());
    // (On a rock one steps out where there is rock.)
    if (high > -Infinity) { const to = besideOnTop(w0, f.x, f.z, high); if (!to) return; w0.x = to.x; w0.z = to.z; w0.y = high; }
    afoot = steps; shore.in = false;
    if (guest) { const stands = tableSolid(guest), w = afoot.walker; stands(w, w.y); afoot.solids.push(stands); /* (One looks to where one can go in: on some tables that would lie behind one's back.) */ if (roomOf(guest)) { const g = gateOf(guest); w.yaw = Math.atan2(g.x - w.x, -(g.z - w.z)); } } else if (aloft) trader.takes(afoot, f); else afoot.solids.push(rock, wrecks, edge, rim); if (!aloft) afoot.solids.push(strangers.solid);
    input.walk(true); body.vacant(true); if (!guest && !whales.holds(f)) course.leave(); root.classList.add("afoot");
    if (course.raid?.raiders.some((r) => r.mood === "searches")) { advice = T.keepStill; advised = 6; }
    else if (!settings.walked) { advice = input.source === "touch" ? T.footTouch : T.footMouse; advised = 7; settings.walked = true; save(settings); }
  }
  function climbIn(): void {
    if (!afoot) return;
    aboard(); stood = afoot; afoot = null; guest = null;
    input.walk(false); body.vacant(false); root.classList.remove("afoot");
  }
  /** All fly on: whoever is still inside, or on foot on the table, sits in their aircraft again, softly. */
  function back(): void {
    if (stay.on) { stay.leave(() => climbIn()); return; } if (stay.comes) { stay.drop(); void veiled(0, 520).then(() => root.classList.remove("dims")); } climbIn();
  }
  /** Together nobody can stop the time for others: while one is inside, all that happens outside goes on, unseen. */
  function beyond(dt: number): void {
    company.begin(shownAt || performance.now()); if (belly.on) { /* (One's aircraft stands in there: only the storm and the others go on, and raiders that nobody else moves.) */ whales.step(dt); company.step(performance.now(), 0); strangers.step(dt); course.after(dt, true); return; } if (company.aloft) taken = company.free; course.prepare(1); owed += dt; while (owed >= STEP) { oneStep(); owed -= STEP; } share = owed / STEP; between(seen, last, f);
  }
  /** Somebody who is in the same house: where on the screen, and from where one hears them. */
  const spotIn = (id: string): ReturnType<Parameters<typeof company.indoors>[1]> => {
    const { house, walker: w } = stay; if (!house || !w) return null; const { camera: cam } = stage, at = friendsIn.spot(id, house, cam.position, spot3); if (!at) return null; const { far, side } = heardFrom(house, w, spot3.x, spot3.y, spot3.z); spot3.applyMatrix4(cam.matrixWorldInverse); const front = spot3.z < 0; spot3.applyMatrix4(cam.projectionMatrix); return { x: spot3.x * 0.5 + 0.5, y: 0.5 - spot3.y * 0.5, front, far, side, hidden: at.hidden };
  };
  // (Whoever is outside sees by the lamps at its gate that a friend is in there.)
  havens.inside = (h) => mode === "together" && company.inside(nameAt(h));
  /** What a friend has found in the haven one is in, or on whose table one stands, is one's own as well. */
  function shares(): void {
    const { crew } = company, here = stay.on ? guest : guestAt() ?? guest; if (mode !== "together" || !crew) return; const got = news(crew.people.values(), here && nameAt(here)); /* (In every haven there is only the one that belongs there, whatever is said.) */ if (!got || !here || got.piece !== PIECES[roomOf(here)!]) return; stay.taken(); if (settings.tiles.includes(got.piece)) return;
    gains(got.piece, C.foundBy.replace("*", nameOfFriend(got.by.name, got.by.seat)));
  }
  footUi.onOther = () => { const { also } = stay; if (also) also.act(); else company.else()?.act(); };
  /** Before the gate one goes in, and from inside out. */
  const NOT_YET = { says: T.opensSoon, act: () => {}, waits: true }; /** Somebody stands before a gate that is not open yet, and since when (ms). */ let stands = 0; const soon = (): typeof NOT_YET | null => { const now = performance.now(); if (!stands) stands = now; return now - stands > 900 ? NOT_YET : null; };
  const through = (): { says: string; act(): void; waits?: boolean } | null => {
    if (stay.on) { const { offer } = stay; return offer && { says: T[offer.says], act: offer.act }; } if (!afoot) return null; const barter = trader.offer(afoot.walker); if (barter) return barter;
    if (!guest) { const door = theStair()?.stair.door; return door && Math.hypot(door.x - afoot.walker.x, door.z - afoot.walker.z) < BEFORE ? stay.open(UNDER) ? (stands = 0, { says: T.goDown, act: () => stay.enter(UNDER) }) : stay.readies(UNDER) ? soon() : null : (stands = 0, null); }
    const g = gateOf(guest), h = guest; return Math.hypot(g.x - afoot.walker.x, g.z - afoot.walker.z) < 2.9 ? stay.open(h) ? (stands = 0, { says: T.goIn, act: () => stay.enter(h) }) : stay.readies(h) ? soon() : null : (stands = 0, null);
  };
  footUi.onButton = () => { const way = through(); if (way) { way.act(); return; } if (stay.on) return; const may = mode === "together" ? company.can(afoot?.walker ?? null) : null; if (may) { may.act(); return; } if (afoot) { if (mayBoard()) climbIn(); } else climbOut(); };
  // (A key that holds on to something does not climb in at the same time.)
  input.onFoot = () => { const way = through(); if (way) { way.act(); return; } if (stay.on) return; const may = mode === "together" && !afoot?.deed ? company.can(afoot?.walker ?? null) : null; if (may) { may.act(); return; } if (afoot) { if (mayBoard() && !afoot.deed) climbIn(); } else climbOut(); };
  // Things from the desert: what one holds, what has been taken from its place, and what one has set down again.
  let haul = newHaul();
  const gone = new Set<string>(), tagOf = (q: Find): string => q.kind + Math.round(q.x) + "," + Math.round(q.z), laid = new Map<Find, Object3D>(), lying: Find[] = [], hatch = { x: 0, y: 0, z: 0 };
  function grab(q: Find): void {
    pick(haul, q); gone.add(tagOf(q)); places.take(q);
    const m = laid.get(q); if (m) { stage.scene.remove(m); laid.delete(q); }
    sound.take(q.kind);
  }
  function lay(q: Find): void {
    const m = places.createFind(q.kind).group; m.rotation.order = "YXZ"; m.rotation.set(0, -q.turn, q.tilt); m.renderOrder = 0.14; laid.set(q, m); stage.scene.add(m);
    sound.take(null);
  }
  /** Into the aircraft with it. */
  function aboard(): void {
    const { arms: kind0 } = haul;
    if (!kind0) return;
    haul.arms = null;
    const got = course.stow(kind0); sound.take(null); deed("found");
    advice = got && "gain" in got ? T.stowedRare + ": " + T[(got.gain + "Name") as "oilName"] + ". " + T[(got.gain + "Text") as "oilText"] : got ? T.stowedCargo + " (" + got.worth + ")" : T.stowedPart;
    advised = 4.5;
  }
  /** A new journey: nothing of the last one lies about. */
  function emptyHands(): void { haul = newHaul(); for (const m of laid.values()) stage.scene.remove(m); laid.clear(); }
  /** One picture on foot: legs, eyes, and what the hands do. */
  function stride(dt: number): void {
    if (stay.gazing) { footUi.button(null, false); footUi.ring(false, null, 0, 0); return; }
    const may = mode === "together" ? company.can(afoot?.walker ?? null) : null, or = mode === "together" ? company.else() : null; footUi.other(or?.says ?? null);
    root.classList.toggle("guests", !!guest || !!guestAt());
    footUi.button(through() ?? may ?? (mayLeave() ? "out" : mayBoard() ? "in" : null), input.source === "keys" || input.source === "mouse");
    const on = company.carried ? behind : afoot;
    footUi.ring(!!on && (away > 0.9 || on === behind), on?.deed ?? null, on?.done ?? 0, on === behind ? 1 : course.spares, course.moor ? fast(course.moor) : 0);
    if (!afoot || dt <= 0 || carried) return;
    trader.carry(f.t); // (the deck has flown on with the aircraft)
    whales.carry(afoot.walker, true); const w = afoot.walker, air = course.world.wind(w.x, w.y + 1.5, w.z, f.t, gust);
    const legs = input.legs, { arms: held } = haul;
    if (held) { legs.burden = BURDEN[held].pace; legs.run &&= BURDEN[held].runs; } else legs.burden = 1;
    goesIn(shore, w.x, w.y, w.z);
    const deep = Math.max(depthAt(w.x, w.y, w.z), deepIn(shore, w.x, w.y, w.z)); legs.burden *= wading(deep); legs.run &&= deep < RUNS;
    if (deep > CHEST) { carriedOff(T.carriedOff); return; }
    // (On the cinders of a volcano one slides down for hundreds of metres, and nobody climbs back up.)
    if (!company.downed && w.y < f.y - TOO_FAR && landAt(w.x, w.z).land === "black") { carriedOff(T.tooSteep, false); return; }
    if (tideTold < 2 && !carried) { const near0 = waterAt(w.x, w.z) > -Infinity, turned = turnsAt(stage.time); if (near0 && turned > 0.3 && deep > (tideTold ? 0.45 : -1)) { tideTold = deep > 0.45 ? 2 : 1; advice = tideTold > 1 ? T.tideHigh : T.tideComes; advised = 4.5; } } else if (tideTold && turnsAt(stage.time) < 0) tideTold = 0;
    walk(w, legs, sands, afoot.solids, dt);
    // Only the storm is strong enough to push somebody who stands on sand.
    const push = guest ? 0 : 0.09 * course.run.inside * (Math.hypot(w.x - f.x, w.z - f.z) < SHELTER ? 0.18 : 1) * dt;
    w.x += air.x * push * (1 - indoors); w.z += air.z * push * (1 - indoors);
    chances.length = 0;
    // (Beside a wreck there is nothing left to mend, and nothing to stow anything in.)
    if (!company.downed) sores(course.wounds, body.sores, (k, o) => { body.sore(k, wound); o.x = wound.x + stage.origin.x; o.y = wound.y; o.z = wound.z + stage.origin.z; }, course.spares, chances);
    course.moor?.ropes.forEach((rope, k) => { if (rope !== "fast") chances.push({ kind: "tie", which: k, need: rope === "loose" ? REGAINS : DRIVES, able: true, x: berths[k].x, y: berths[k].y + 0.12, z: berths[k].z }); });
    course.run.salt.bog?.feet.forEach((stuck, k) => { if (!stuck) return; body.foot(k as 0 | 1, hitch); chances.push({ kind: "dig", which: k, need: FREES, able: true, x: hitch.x + stage.origin.x, y: SALT + 0.15, z: hitch.z + stage.origin.z, reach: 3.3 }); });
    lying.length = 0;
    for (const p of places.near) { if (Math.hypot(p.x - w.x, p.z - w.z) < reachOf(p) + 5) for (const q of p.finds) if (!gone.has(tagOf(q))) lying.push(q); }
    lying.push(...haul.down);
    hatch.y = f.y - f.spec.stand + 1.1; hatch.x = company.downed ? 1e9 : f.x; hatch.z = f.z;
    offers(haul, lying, hatch, chances);
    // (Whoever holds on to something else with a crate in the arms sets it down first.)
    if (haul.arms && input.holds && afoot.deed && afoot.deed.kind !== "stow" && afoot.deed.able) lay(drop(haul, afoot, sands.ground)!);
    const done = holdOn(afoot, choose(afoot, EYES, chances), input.holds, dt);
    if (done?.kind === "tie") course.tie(done.which);
    else if (done?.kind === "dig") { dig(course.run.salt, done.which); dust.burst(f.x, SALT + 2.6, f.z, 2); if (!course.run.salt.bog) sound.happen({ type: "free" }); }
    else if (done?.kind === "take") grab(lying[done.which]);
    else if (done?.kind === "stow") aboard();
    else if (done) { course.mend(done.which); deed("mended"); }
    for (const p of places.near) if (Math.hypot(p.x - w.x, p.z - w.z) < GIANT) behold(p, w);
    // Whoever comes to the open stair for the first time hears the slab come to rest, and sees the sand still run.
    if (allSix() ? !settings.stood : trial && !slid) { const door = theStair()?.stair.door, dx = door ? door.x - w.x : 0, dz = door ? door.z - w.z : 0, far = Math.hypot(dx, dz); if (door && far < HEARS) { if (allSix()) { settings.stood = true; save(settings); } slid = true; places.trickles(); sound.rests(far, (dx * Math.cos(w.yaw) + dz * Math.sin(w.yaw)) / Math.max(4, far)); } }
    tread.floor = floorAt(w.x, w.z, w.y); tread.hard = sands.firm(w.x, w.z);
    // (Firm crust and wood show no prints but wet ones, and water none at all.)
    for (const p of w.steps) if (sands.firm(p.x, p.z) >= 0.5) trodden = { x: f.x, z: f.z }; else { splashes.step(p, w.pace, tread.floor, w.y + depthAt(w.x, w.y, w.z)); if (tread.floor === "sand") { tracks.step(p); trodden = { x: f.x, z: f.z }; } }
    tread.indoors = indoors; tread.pace = w.pace; tread.breath = w.breath; tread.slide = w.slide; tread.steps = w.steps.length; tread.deep = w.steps.at(-1)?.deep ?? 0; tread.wet = splashes.soles;
    tread.works = afoot && input.holds && afoot.deed?.able ? afoot.deed.kind : null;
    w.steps.length = 0;
  }
  let tideTold = 0, carried = 0; // how often one has been told of the water since it last turned; and for how long it has had hold of one
  /** The water stands at one's chest: it closes over one's head, and then one lies beside the aircraft, wet, and whatever one held is gone. */
  function carriedOff(why: string, wet = true): void {
    if (carried) return;
    carried = 1; if (wet) { sound.wash(); chase.jolt(0.5); }
    void veiled(1, 700).then(() => { haul.arms = null; if (afoot && company.downed) { Object.assign(afoot.walker, { x: stranded.x, z: stranded.z, vx: 0, vz: 0 }); shore.in = false; } else { if (afoot) climbIn(); stood = null; away = 0; } advice = why; advised = 5; return veiled(0, 1100); }).then(() => { carried = 0; });
  }
  /** (The flying school is no journey.) */
  const deed = (id: FeatId): void => { if (mode !== "school") feats.did(id); };
  /** What it means to stand there: before the giant, at the painted wall of a cave, beside another's wreck. */
  function behold(p: Place, w: { x: number; z: number }): void {
    if (p.kind === "giant") deed("lammer-tide");
    else if (p.kind === "fallen") { if (Math.hypot(p.x - w.x, p.z - w.z) < WRECK) deed("fallen"); }
    else if (isCave(p)) { const { wall } = p.cave.form, at = p.cave.own(w.x, w.z); if (indoors > 0.5 && Math.hypot(at.x - wall.x, at.z - wall.z) < WALL) deed("swift-moth"); }
  }
  const wound = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 }, gust = { x: 0, y: 0, z: 0 }, tread: Foot = { pace: 0, breath: 0, slide: 0, steps: 0, deep: 0, works: null, indoors: 0, floor: "sand" };
  /** What is broken shows, and what has been mended keeps its patch; while one mends, it closes bit by bit. */
  let shownHarm = "";
  function dressWounds(): void {
    const { at, patched } = course.wounds, busy = afoot?.deed && afoot.done > 0 && (afoot.deed.kind === "cloth" || afoot.deed.kind === "rib" || afoot.deed.kind === "cable") ? afoot.deed.which : -1;
    let key = kind + (busy >= 0 ? busy + ":" + Math.round(afoot!.done * 40) : "");
    for (let k = 0; k < at.length; k++) key += "," + Math.round(at[k] * 25) + (patched[k] ? "p" : "");
    if (key === shownHarm) return;
    shownHarm = key;
    for (let k = 0; k < at.length; k++) body.harm(k, at[k] < 0.02 && !patched[k] ? -1 : k === busy ? at[k] * (1 - afoot!.done) : at[k]);
  }

  // --- Raiders ---------------------------------------------------------------------------------
  const letGo = (): void => { if (flying && taken && !course.run.end) course.release(); };
  raidUi.onRelease = letGo; input.onRelease = letGo; input.onSign = (which) => company.sign(which);
  /** Where something is heard: -1 on the left, 1 on the right. */
  const sideOf = (x: number, z: number): number => { const dx = x - f.x, dz = z - f.z; return (dx * Math.cos(f.heading) + dz * Math.sin(f.heading)) / Math.max(12, Math.hypot(dx, dz)); };
  let armed: CraftModel | null = null, hung = -1; // whose darts are shown under its wings, and how many
  const tells = createTells(); let warned = 0, advice = "", advised = 0; // how often one has been told what to do about a raider, and what is said now
  function heard(e: RaidEvent): void {
    sound.raid(e, Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z), sideOf(e.x, e.z));
    if (e.type === "hits") { chase.jolt(1); darts.burst(e.x, e.y, e.z, 0.5); dust.burst(f.x, f.y, f.z, 9); }
    else if (e.type === "passes") chase.jolt(0.12);
    else if (e.type === "sweeps") chase.jolt(0.4 * e.hard);
    else if (e.type === "strikes" || e.type === "struck") darts.burst(e.x, e.y, e.z, 1);
    else if (e.type === "down") { dust.burst(e.x, e.y, e.z, 22); darts.burst(e.x, e.y + 1, e.z, 0.7); }
    else if (e.type === "ends") dust.burst(e.x, e.y, e.z, 5);
    // Twice in all it is said what one can do. After that one knows.
    if (e.type === "seen" && warned < 2) { warned++; advice = course.raid?.left ? input.source === "touch" ? T.releaseTouch : T.releaseKeys : T.raider; advised = 7; }
    else if (e.type === "lost" || e.type === "leaves") { advice = T.raiderLost; advised = 2.6; }
    else if (e.type === "strikes") { feats.did("shrike-ember"); advice = T.raiderDown; advised = 2.6; }
  }
  const spot3 = new Vector3();
  /** Where a raider is on the screen. */
  const spotOf = (r: Raider, out: Spot): Spot => {
    const s = hunters.seen(r);
    spot3.set(s.x - stage.origin.x, s.y, s.z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse);
    out.front = spot3.z < 0;
    spot3.applyMatrix4(stage.camera.projectionMatrix);
    out.x = spot3.x * 0.5 + 0.5; out.y = 0.5 - spot3.y * 0.5;
    return out;
  };
  /** Raiders in this picture: their models, their darts, and what one hears of them. */
  function showRaid(dt: number): void {
    const { raid } = course, left = raid?.left ?? 2;
    if (body !== armed || left !== hung) { armed = body; hung = left; body.setDarts?.(Math.min(2, left) as 0 | 1 | 2); }
    hunters.want(course.expects);
    hunters.show(raid, between, stage.origin, dt);
    darts.update(raid, hunters.seen, stage.origin, stage.dim, seen.t, dt);
    let nearest0: Raider | null = null;
    if (raid) {
      for (const e of raid.events) heard(e);
      raid.events.length = 0;
      for (const r of raid.raiders) if (!r.done && (r.mood === "hunts" || r.mood === "aims" || r.mood === "comes") && (!r.other || r.far < 400) && (!nearest0 || r.far < nearest0.far)) nearest0 = r;
    }
    around.hunted = !!nearest0;
    if (nearest0) { around.hunter = nearest0.far; around.hunterSide = sideOf(nearest0.f.x, nearest0.f.z); around.hunterPower = nearest0.f.power; around.hunterPhase = nearest0.f.phase % 1; around.hunterReady = nearest0.ready; }
    // The view goes a little after one that sweeps past, as a head would. Not after one that is behind: one has to see where one flies.
    chase.glanceX = chase.glanceY = 0;
    if (raid && !course.run.end) for (const r of raid.raiders) {
      const q = r.f, dx = q.x - f.x, dz = q.z - f.z, flat = Math.hypot(dx, dz), aside = turnTo(chase.heading, Math.atan2(dx, -dz)), much = r.done ? 0 : smooth(420, 190, r.far) * smooth(1.75, 1.15, Math.abs(aside));
      if (much <= 0.02) continue;
      chase.glanceX = clamp(aside * 0.5, -0.27, 0.27) * much; chase.glanceY = clamp((Math.atan2(q.y - f.y, Math.max(20, flat)) - chase.look) * 0.4, -0.05, 0.17) * much;
      break;
    }
    raidUi.frame(flying && !course.run.end ? raid : null, spotOf, dt);
    advised = Math.max(0, advised - dt);
  }

  // --- The map and the photo mode ---------------------------------------------------------------
  const map = createMap(root), photo = createPhoto({ root, stage, ground: (x, z) => course.world.ground(x, z), stone: (x, y, z, out) => nearestStone(x, y, z, out, course.tables), clock: () => seen.t });
  // (Inside of a haven there is neither: the map knows no walls, and the lens looks at the desert.)
  map.onWish = () => { if (stay.on) return; input.clear(); map.open({ x: seen.x, z: seen.z, heading: seen.heading, storm: course.run.calm > 0 || !course.run.storms ? null : course.run.storm, t: seen.t, goal: chosen, tiles: settings.tiles, stair: allSix() ? feats.has("sea") ? "sign" : "wave" : undefined, bones: settings.bones > 0, friends: mode === "together" ? () => company.mates : undefined, me: () => seen }); };
  map.onFriend = (who) => { map.close(); company.visit(who); };
  map.onGoal = (g) => { chosen = g && { x: g.x, z: g.z, y: g.kind === "haven" ? havensNear(g.x, g.z, 60)[0]?.table.top ?? height(g.x, g.z) : height(g.x, g.z), name: g.name }; };
  photo.onWish = () => {
    if (stay.on) return;
    const cam = stage.camera, within0 = cockpit.inside;
    input.clear(); lean0.setFromQuaternion(cam.quaternion, "YXZ");
    photo.open(within0 ? { x: chase.x, y: chase.y, z: chase.z, heading: chase.heading, pitch: chase.look, roll: chase.roll, fov: chase.fov }
      : { x: cam.position.x + stage.origin.x, y: cam.position.y, z: cam.position.z + stage.origin.z, heading: -lean0.y, pitch: lean0.x, roll: -lean0.z, fov: cam.fov }, { x: seen.x, y: seen.y, z: seen.z, keep: footprint(kind).long * 0.8 });
  };
  let shot = false;
  photo.onShot = () => { shot = true; sound.shutter(); };
  // (Nothing is told as long as one looks through the lens.)
  map.onClose = photo.onClose = () => { awake = 0; input.clear(); if (shot) { shot = false; feats.did("photo"); } };
  const lean0 = new Euler();

  // --- One step --------------------------------------------------------------------------------
  const auto: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  /** On its table no storm can carry it off while one reads and chooses. */
  const sheltered: World = { ground: (x, z) => course.world.ground(x, z), wind(_x, _y, _z, _t, o) { o.x = o.y = o.z = 0; return o; } };
  /** Flying by itself it stays over the gorges. */
  const lidded: World = { ground: (x, z) => lidAt(x, z, course.world.ground(x, z)), wind: (x, y, z, t, o) => course.world.wind(x, y, z, t, o) };
  let toward: number | undefined;
  function oneStep(): void {
    strangers.step(STEP); Object.assign(last, f); if (trader.drill) { trader.drill(f, hands, STEP); f.events.length = 0; return; }
    whales.step(STEP);
    // Between two legs nobody steers: it stands on its table, or flies by itself.
    const { run, world } = course;
    if (run.end === "landed") hands.x = hands.y = hands.beat = hands.fold = 0;
    else if (taken && !(mode === "together" && (ui.menu.isOpen || map.isOpen))) { Object.assign(hands, input.controls); hands.pulls = undefined; if (input.aiming) { const by = trader.beside(f); steer(by, input.aim, hands, eye, world.ground); chase.drift = drift(by); } if (afoot) hands.x = hands.y = hands.beat = hands.fold = 0; } else { hands.pulls = undefined; Object.assign(hands, autopilot(f, keepsOut(f) ? lidded : world, auto, nearestStone, toward)); }
    if (mode === "together") company.step(performance.now(), STEP);
    if (afoot && !run.end) { afoot.caught = course.stand(afoot.walker, afoot.caught, stay.on || indoors > 0.5 || mode === "together" && company.sheltered(afoot.walker), STEP); tore ||= (course.moor?.torn ?? -1) >= 0; }
    // Sitting in it while the ropes hold: the storm rolls over, until the wings beat.
    else if (flying && taken && !run.end && course.moored && hands.beat < 0.3) { course.stand(f, 0, true, STEP); tore ||= course.moor!.torn >= 0; }
    else if (flying && taken && !run.end) { if (course.moor) course.castOff(); course.step(hands, STEP); }
    else { step(f, hands, run.end === "landed" ? sheltered : world, STEP); if (flying && run.end) course.after(STEP); }
    if (flying && taken && !run.end && mode !== "school") feats.watch(run, f, hands.beat, STEP);
    for (const e of f.events) {
      if (flying || e.type === "beat") sound.happen(e);
      if (e.type === "crash") { fell = 0; dust.burst(f.x, f.y, f.z, e.hard); }
      else if (e.type === "scrape") dust.burst(f.x, f.y + 1.5, f.z, e.hard * 0.4);
      else if (e.type === "touch") { if (e.hard > 1.5) dust.burst(f.x, f.y, f.z, e.hard * 0.6); if (sound.floor === "water") { stage.stirs.stir(f.x, f.z, 1.6); splashes.lands(feet(), f.vx, f.vz, e.hard, sizeOf(f.spec)); } }
      else if (e.type === "breaks") {
        chase.jolt(0.9); dust.burst(f.x, f.y, f.z, 8); advice = T.broken; advised = 8;
        stage.stirs.breaks({ x: f.x, z: f.z, wide: 2.6 * sizeOf(f.spec) + 1.4 }); hole = { x: f.x, z: f.z };
      }
    }
    f.events.length = 0;
    formation.step(world, STEP); schoolday();
  }

  /** After a crash: back over the way it came, high enough to look around. */
  function again(): void {
    const { x, z, up } = backFrom(f.x, f.z, f.heading), flown = taken, soon = mode !== "together" && !course.run.free && course.hurries ? closeTo(f.x, f.z) : null;
    if (mode === "together" && company.aloft) { if (!company.fallen()) { f = begin(x, z, f.heading, up, f.t); last = { ...f }; chase.reset(f); taken = false; } return; }
    if (course.run.free) { f = begin(x, z, f.heading, up, f.t); last = { ...f }; chase.reset(f); haul.arms = null; if (afoot) climbIn(); stood = null; away = 0; teaching.fetch(f); return; }
    // (Whoever dared most does not want to wait: before the nearest haven, however far that is. It stays dark until all that stands there is there.)
    if (soon) {
      taken = false; fell = -1; haul.arms = null; if (afoot) climbIn(); emptyHands(); stood = null; away = 0;
      void travel(() => { course.reborn(); return begin(soon.x, soon.z, toward = soon.heading, soon.up, f.t); }, flown ? another() : stage.time); return;
    }
    f = begin(x, z, toward = course.aim(x, z, f.heading), up, f.t);
    taken = false; // it flies by itself until the next beat, and in peace
    haul.arms = null; if (afoot) climbIn();
    emptyHands(); stood = null; away = 0;
    course.reborn();
    if (flown) stage.time = settings.hour = shownHour = another(); // (not when it has crashed by itself, before the title or behind the plate)
    last = { ...f };
    chase.reset(f);
  }

  // --- The camera ------------------------------------------------------------------------------
  const eye = new Vector3(), turn = new Quaternion(), titleEye = new Vector3(), titleTurn = new Quaternion(), m = new Matrix4(), up = new Vector3(0, 1, 0), at = new Vector3();
  /** Where the slow camera looks: across the light, or in a haven at its houses. */
  const standEye = new Vector3(), standTurn = new Quaternion(), closeness = createCloseness();
  /** 1 on the title, 0 behind the aircraft. */
  let beside = 1;
  function lookAcross(): number {
    const across = sunward() + ACROSS, haven = flying && course.run.end === "landed" ? course.way?.to : null;
    return haven ? havens.facing(haven) + 0.05 : across;
  }
  const mayLook = (): boolean => flying && taken && (mode === "free" || mode === "together" && company.roams && !company.carried) && !afoot && fell < 0 && !course.run.end && !ui.sheetOpen;
  function placeCamera(dt: number, aspect: number, real: number): void {
    if (photo.isOpen) { cockpit.look(false, body, 0.13); photo.frame(real); return; }
    const { run, world, tables } = course;
    chase.update(trader.beside(seen), world, aspect, dt);
    // Never inside a rock.
    if (nearestStone(chase.x, chase.y, chase.z, near, tables).d < 2.5) { const out = 2.5 - near.d; chase.x += near.nx * out; chase.y += near.ny * out; chase.z += near.nz * out; }
    whales.gullet(chase); const cam = stage.camera;
    eye.set(chase.x, chase.y, chase.z);
    cam.rotation.order = "YXZ";
    cam.rotation.set(chase.look + chase.lookY + chase.shakeY, -chase.heading - chase.lookX + chase.shakeX, -chase.roll + chase.shakeR);
    turn.setFromEuler(cam.rotation);
    let fov = chase.fov;

    // On the title it drifts along beside the aircraft; from there it swings in behind it.
    // After a landing it moves round it slowly in the same way.
    shown = clamp(shown + (run.end === "landed" && fell < 0 ? dt / 2.6 : -dt / 1.4), 0, 1);
    beside = clamp(beside + (flying ? -dt : dt) / 1.9, 0, 1);
    formation.glide(dt, titleView, tall); hold();
    const share = Math.max(smooth(0, 1, beside), smooth(0, 1, shown));
    if (share > 0) {
      titleTime += dt;
      // Always across the light: it draws the dunes, and the sun never stands behind the name.
      titleView += turnTo(titleView, lookAcross()) * (1 - Math.exp(-0.25 * dt));
      const view = titleView + (flying && shown > 0 ? 0.1 : 0.2) * Math.sin(titleTime * 0.09), sv = Math.sin(view), cv = Math.cos(view), big = flying && shown > 0 ? VIEW[kind].title : formation.size, { off } = formation, far = aspect < 1 ? 27 * big ** 2 : 19 * big, mx = seen.x + off.x, my = seen.y + off.y, mz = seen.z + off.z;
      titleEye.set(mx - sv * far, my + (5.2 + 1.2 * Math.sin(titleTime * 0.13)) * big, mz + cv * far);
      titleEye.y = Math.max(titleEye.y, world.ground(titleEye.x, titleEye.z) + 2.5);
      at.set(mx, my + (aspect < 1 ? (tall < 640 ? -2 : 1) : tall < 430 ? 1.5 : 3.1) * (big > 1 ? 2 - big : big), mz); // looks above it, to leave the name some sky
      if (flying && shown > 0) {
        // Beside the plate with the result, or above it on a tall screen.
        const aside = aspect > 1.25 ? 4.6 * big : 0;
        at.set(seen.x + cv * aside, seen.y + (aspect > 1.25 ? 3 : -5.5) * big, seen.z + sv * aside);
      }
      titleTurn.setFromRotationMatrix(m.lookAt(titleEye, at, up));
      eye.lerp(titleEye, share); turn.slerp(titleTurn, share);
      eye.y = Math.max(eye.y, world.ground(eye.x, eye.z) + 1.4);
      fov = mix(fov, aspect < 1 ? 62 : 50, share);
    }
    fov = strangers.films({ eye, turn, fov, width, height: tall, inside: cockpit.inside, calm: settings.calm, free: flying && taken && !afoot && !stood && fell < 0 && !company.watched && !company.carried && !stay.on, dt }); root.classList.toggle("filmed", strangers.filmed);
    // Out into the eyes of somebody who walks: the view glides there from behind, and back. From the cabin it is a blink.
    const straight = settings.inside && cockpit.ready;
    if (afoot) away = cockpit.inside ? 0 : straight ? 1 : Math.min(1, away + dt / 1.5);
    else if (away > 0) { away = straight ? cockpit.inside ? 0 : away : Math.max(0, away - dt / 1.2); if (away === 0) stood = null; }
    // The pilot's own view: only in flight, once the camera has come round from the title.
    ui.views(flying && !run.end && !afoot && cockpit.has(kind));
    // (On the title only once nothing else is being built, and nobody is swiping on.)
    if (flying || !hangar.busy && beside === 1 && formation.settled && formation.alone && !formation.awaited && mine(kind)) cockpit.want(kind);
    cockpit.look(settings.inside && flying && !company.watched && !company.carried && share === 0 && !afoot && run.end !== "landed", body, dt || 1 / 60);
    if (cockpit.inside) fov = cockpit.place(seen, chase, aspect, settings.calm, dt, eye, turn);
    ui.within(cockpit.inside, cockpit.lid);
    const who = afoot ?? stood; let limit = OPEN;
    if (who && away > 0 && !cockpit.inside) {
      look(who.walker, run.inside, settings.calm, standEye, standTurn);
      const near0 = smooth(0, 1, away);
      eye.lerp(standEye, near0); turn.slerp(standTurn, near0); fov = mix(fov, sightFor(aspect), near0);
      if (near0 > 0.8) limit = closeness.step(who.walker, who.solids, within("dark", who.walker) > 0.05 || within("shelter", who.walker) > 0.05, dt);
    }
    // From somebody's second seat: one looks to the rear, and leans with the aircraft.
    const rear = company.carried ? company.seat(seatEye) : null;
    if (rear) {
      eye.set(seatEye.x + stage.origin.x, seatEye.y, seatEye.z + stage.origin.z); const much = settings.calm ? 0.4 : 1;
      lean.setFromEuler(about.set(seen.pitch * much, -seen.heading, -seen.roll * much)); turn.setFromEuler(about.set(gaze.pitch, Math.PI - gaze.yaw, 0)).premultiply(lean); fov = mix(sightFor(aspect), 68, 0.5);
      // (One climbs up there, turning round.)
      if (rises.on < 1) { rises.on = Math.min(1, rises.on + dt / 1.5); const u = smooth(0, 1, rises.on); eye.lerpVectors(rises.from, eye, u); turn.copy(rises.turn.slerp(turn, u < 1 ? 1 - Math.exp(-dt * (2 + 9 * u)) : 1)); }
    }
    // From the window of a haven one looks down at the table.
    if (stay.gazing) fov = stay.look(eye, turn, dt);
    stage.begin(eye.x, eye.z);
    cam.position.set(eye.x - stage.origin.x, eye.y, eye.z - stage.origin.z);
    cam.quaternion.copy(turn);
    if (Math.abs(cam.fov - fov) > 0.01 || cam.near !== limit) { cam.fov = fov; cam.near = limit; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // --- One picture -----------------------------------------------------------------------------
  let width = 0, tall = 0, share = 0, shownAt = 0; // (when this picture is due, by the clock of the browser; 0: nobody has said)
  /** What the salt shows of a flight: rings on the water under the wings, and an aircraft that sits in a hole. */
  /** Where the two feet of the aircraft are in the world. */
  const feet = (): Footing[] => { const y = f.y - f.spec.stand, top = y + depthAt(f.x, y, f.z); return ([0, 1] as const).map((k) => { body.foot(k, hitch); return { x: hitch.x + stage.origin.x, y: top, z: hitch.z + stage.origin.z }; }); };
  let onDark = false, swayed = 0; // what the letters stand before, and for how long that has been something else
  let hole: { x: number; z: number } | null = null, ringed = 0;
  function wade(dt: number): void {
    const { salt } = course.run, big = sizeOf(f.spec);
    chase.glass = flying && !course.run.end ? salt.glass : 0; ui.blind = chase.glass > 0.5 && !f.onSand;
    if (hole && Math.hypot(f.x - hole.x, f.z - hole.z) > 700) { hole = null; stage.stirs.breaks(null); }
    if (!flying || dt <= 0) return;
    sound.floor = floorAt(f.x, f.z, course.world.ground(f.x, f.z)); // (not from how high it flies: that is a step old, and in a steep climb water would be taken for sand)
    if (f.onSand && !f.crashed && sound.floor === "water") splashes.runs(feet(), f.vx, f.vz, big, dt);
    if (salt.bog) {
      const tug = hands.beat > 0.3 && !afoot ? 0.02 * Math.sin(seen.t * 21) : 0;
      seen.y -= 0.62 * big * salt.bog.sunk; seen.roll += (0.075 + tug) * salt.bog.sunk; seen.pitch -= (0.05 - tug) * salt.bog.sunk;
    } else if (course.run.tide.afloat > 0.01) {
      // It floats: it rocks, lies with its tail deeper, and rings run out from it.
      const { afloat } = course.run.tide, t = seen.t; seen.y += afloat * (0.10 * Math.sin(t * 0.9) + 0.05 * Math.sin(t * 1.7 + 1)) * big; seen.roll += afloat * (0.055 * Math.sin(t * 0.73) + 0.02 * Math.sin(t * 1.9)); seen.pitch += afloat * (0.03 * Math.sin(t * 0.61 + 2) + 0.03);
      if ((ringed -= dt) < 0) { ringed = 1.1; stage.stirs.stir(f.x + Math.sin(t * 3) * big, f.z + Math.cos(t * 2) * big, 0.5); }
    } else if (sound.floor === "water" && f.above < 12 * big && (ringed -= dt) < 0) {
      ringed = 0.17; const low = 1 - f.above / (12 * big), fast = Math.hypot(f.vx, f.vz);
      if (fast > 3 && !f.onSand || hands.beat > 0.3) stage.stirs.stir(f.x + f.vx * 0.05, f.z + f.vz * 0.05, low * low * (0.35 + 0.5 * f.power));
    }
  }
  /** The moment between two steps that this picture shows. */
  const between = (s: Flight, a: Flight, b: Flight): void => { Object.assign(s, b); if (!b.crashed) for (const key of SMOOTH) s[key] = mix(a[key], b[key], share); };
  const goal = new Vector3(), around: Around = { ahead: 1e9, inside: 0, stormSide: 0, table: 1e9, tableSide: 0, haven: null, flying: false, landed: false, cabin: false, foot: null, golden: false, flash: 0, rock: 999, rockSide: 0, hunted: false, hunter: 9e9, hunterSide: 0, hunterPower: 0, hunterPhase: 0, hunterReady: 0 };
  let level = stage.numbers.quality, loaded: CargoKind | null = null, laden: CraftModel | null = null; // what hangs under which aircraft
  ui.level(level);
  function frame(real: number, draw = true): void {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== tall) stage.resize(width = w, tall = h);
    if (real > 0) fps += (1 / Math.max(real, 0.001) - fps) * 0.05;

    // (The chart covers everything: nothing behind it has to be drawn or moved.)
    { const may = mayLook() && !map.isOpen && !photo.isOpen; map.offer(may); photo.offer(may && mode === "free"); }
    map.frame(real);
    { const { run } = course; ui.menu.offer(!map.isOpen && !photo.isOpen && !underway && !ui.ways.asking && !ui.sheetOpen && fell < 0); ui.menu.within(stay.on && !belly.on); ui.menu.where(!flying ? "title" : run.free || run.end ? "flight" : "journey"); ui.menu.frame(input.source); }
    ui.level(stage.numbers.quality, stage.numbers.softer);
    if (map.covers && !(mode === "together" && company.aloft)) { sound.pause(true, true); return; }
    if (map.covers) draw = false; // (the others fly on, and so does one's own aircraft)
    // (Nobody can stop the time for others: together, the practice pilot flies while one is busy.)
    const still = !(mode === "together" && company.aloft) && (ui.sheetOpen || map.isOpen || photo.isOpen || flying && ui.menu.isOpen);
    awake = Math.min(1, awake + real / 0.9);
    const dt = still ? 0 : Math.min(real, LONGEST) * awake;
    // (The mouse points while the aircraft is in one's own hands. Before that, and while the keys steer, it points where one flies.)
    input.busy = flying; input.aims = flying && taken && !underway && !still && !afoot && !stay.on && fell < 0 && !course.run.end && !ui.sheetOpen && !company.carried && !company.watched && !letting;
    if (!input.aiming) { const v = Math.hypot(f.vx, f.vz); input.aim.reset(f.heading, f.onSand || v < 6 ? 0 : Math.atan2(f.vy, v)); } else if (cockpit.inside) input.aim.within(f.heading, 0.7);
    chase.aim = input.aiming && !cockpit.inside ? input.aim : null;
    if (!photo.isOpen && !map.isOpen && !ui.menu.isOpen) input.update(Math.min(real, LONGEST));
    if (flying) since += dt;
    if (course.run.end && !guest && fell < 0 && !underway && since > 1 && !still && course.wait(input.controls, dt, input.source === "keys" ? 0.08 : input.source === "pad" ? 0.55 : 0)) company.out();
    belly.frame(dt); if (!measuring) stay.near(behindIt(), stage.time); if (!stay.on) stay.blink(dt);
    shares(); if (mode === "together" && guest && company.calls) back(); if (stay.on && !stay.gazing && mode === "together") beyond(dt);
    if (stay.on && !stay.gazing) {
      stage.time = mode === "together" && company.on ? company.hour : later(stage.time, dt); footUi.button(through(), input.source === "keys" || input.source === "mouse"); footUi.other(stay.also ? T[stay.also.says] : null); { const { clasp } = stay; footUi.ring(!!clasp, clasp && T[clasp.says], clasp?.much ?? 0, 0); } stay.frame(dt, stage.time);
      const w = stay.walker; if (w) { tread.floor = "sand"; tread.hard = 1; tread.indoors = 1; tread.pace = w.pace; tread.breath = w.breath; tread.slide = 0; tread.steps = w.steps.length; tread.deep = 0; tread.works = null; w.steps.length = 0; }
      Object.assign(around, { ahead: 1e9, inside: stay.gust.over, table: 1e9, haven: guest?.temper ?? null, flying: true, landed: true, cabin: false, foot: tread, golden: false, flash: 0, rock: 999, hunted: false, hunter: 9e9, vent: null, falls: null, tide: null, room: stay.room, rest: stay.resting });
      sound.pause(still, !ui.sheetOpen); sound.update(seen, dt, around); ui.ink(false); ui.looks = true;
      if (mode === "together") { stage.camera.updateMatrixWorld(); company.indoors(dt, spotIn); advised = Math.max(0, advised - dt); }
      const { match } = stay, line = match?.says ?? null, tells = mode !== "together" ? "" : advised > 0 ? advice : company.soon !== null ? C.flyOn.replace("*", String(Math.ceil(company.soon))) : "", whaled = belly.line; if (calls !== (calls = mode === "together" && company.soon !== null)) root.classList.toggle("called", calls); if (atBoard !== !!match) root.classList.toggle("playing", atBoard = !!match); stonesUi.show(match ? match.marks(stage.camera, root.clientWidth, root.clientHeight) : null);
      ui.frame(seen, input, dt || real, "", whaled ? T[whaled.says].replace("*", whaled.what ?? "") : tells || !line ? tells : line === "stonesTurn" ? input.source === "keys" ? T.stonesKeys : input.source === "pad" ? T.stonesPad : T.stonesTurn.replace("*", input.source === "touch" ? T.stonesTap : T.stonesClick) : /* (Whoever has won is named, and their stones come first.) */ (line === "stonesLost" ? [...match!.score].reverse() : match!.score).reduce<string>((s, n) => s.replace("*", String(n)), T[line])); if (draw) stage.draw(seen.t, dt);
      return;
    }
    if (mode === "together") company.begin(shownAt || performance.now());
    const eyes = mode === "together" ? company.watched ?? company.carried : null; if (mode === "together" && company.aloft && !eyes) taken = company.free;
    if (fell < 0 && course.run.end !== "landed" && !(flying && taken)) toward = course.idle(dt);
    // (Under a quay nobody gets out again by flying.)
    if (flying && taken && !afoot && fell < 0 && !still) { const h = havensNear(f.x, f.z, 60)[0] ?? null; stuck = letting ? 0 : stuckFor(stuck, f, h, dt); if (h && isStuck(stuck)) { stuck = 0; letting = true; void veiled(1, 420).then(() => { if (flying && !afoot && !f.crashed && under(f, h)) { const o = letOut(h), n = createFlight(f.spec, { ...o, speed: 34 }); Object.assign(f, { x: n.x, y: n.y, z: n.z, vx: n.vx, vy: n.vy, vz: n.vz, heading: n.heading, pitch: n.pitch, roll: 0, rollRate: 0, headingRate: 0, onSand: false, rest: 0, departs: false }); last = { ...f }; Object.assign(seen, f); chase.reset(f); } void veiled(0, 900).then(() => { letting = false; }); }); } }
    course.prepare(1); if (flying && !still) course.roam(dt);
    if (fell >= 0) {
      const before = fell;
      fell += dt;
      if (before < 1.05 && fell >= 1.05) again();
      if (fell >= 0) ui.veil(smooth(0.62, 1.0, fell) * (1 - smooth(1.1, 1.75, fell)));
      if (fell > 1.75) fell = -1;
    }
    if (flying) stage.time = mode === "together" && company.on ? company.hour : later(stage.time, dt);
    flow(stage.time); places.hour = stage.time;
    // Ash in the air: it thickens and thins slowly, as one flies into it.
    { const want = flying && !f.crashed ? course.run.embers.ash : 0; stage.soot += (want - stage.soot) * (1 - Math.exp(-0.7 * dt)); if (stage.soot < 0.002) stage.soot = 0; }
    if (!stage.still.length) stage.still = [rocks.group, havens.group, places.group];
    // (Dark letters on pale sand; but pale ones at night, before the storm, over black lava and the sea, and between the walls of a gorge.)
    const dim0 = around.land === "black" ? seen.above < 900 : around.land === "canyon" ? deepAt(seen.x, seen.y, seen.z) > 0.12 : around.land === "coast" && floorAt(seen.x, seen.z, seen.y - seen.above - seen.spec.stand) === "sea";
    if (dim0 !== onDark) { swayed += dt; if (swayed > 0.8) { onDark = dim0; swayed = 0; } } else swayed = 0;
    ui.ink(stage.time > 6.4 && stage.time < 17.9 && storm.gloom < 0.42 && !onDark);
    chase.hangs = mode === "together" && company.tows || course.tow?.load.up && course.tow.load.fate === "carried" && !course.run.end ? 1 : 0; chase.tows = chase.hangs && !cockpit.inside ? course.tow?.load ?? company.load : null;
    chase.storm = flying && !course.run.end && !afoot ? course.run.inside : 0;
    owed += dt;
    // Through a friend's eyes: one's own aircraft goes where theirs is.
    if (eyes) { owed = 0; Object.assign(f, eyes.f); f.events = []; Object.assign(last, f); Object.assign(hands, eyes.hands); for (let left = Math.min(dt, 0.1); left > 1e-6; left -= STEP) company.step(performance.now(), Math.min(left, STEP)); Object.assign(f, last); strangers.step(Math.min(dt, 0.1)); course.after(dt); }
    strangers.frame(dt);
    trader.frame(measuring && !trader.drill ? 0 : dt, { mode: flying ? mode : "", afoot, roams: company.ship, decks: company.decks });
    if (lands) owed = 0; while (owed >= STEP) { oneStep(); owed -= STEP; }

    stride(dt); dressWounds();
    share = owed / STEP;
    between(seen, last, f); trader.carry(seen.t); wade(dt);
    whales.picture(f.t - seen.t); whales.carry(afoot?.walker ?? null, false);
    if (mode === "together") company.frame(shownAt || performance.now(), dt, { view: titleView, title: !flying });
    if (company.carried) mendBehind(dt);
    if (company.carried) { const { legs } = input; gaze.yaw = clamp(gaze.yaw + legs.turn, -1.9, 1.9); gaze.pitch = clamp(gaze.pitch + legs.tilt, -0.9, 0.8); }
    if (dt > 0) poseWings(seen, hands, pose, dt);

    placeCamera(dt, w / h, real);
    // Where one points, and where one is flying: both lie on the world, not on the glass.
    if (input.aiming) { const c = stage.camera, on = (yaw: number, pitch: number): { x: number; y: number } | null => { pointed.set(Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch)); if (pointed.dot(c.getWorldDirection(looks)) < 0.1) return null; pointed.multiplyScalar(4000).add(c.position).project(c); return { x: pointed.x, y: pointed.y }; }; ui.points(on(input.aim.yaw, input.aim.pitch), Math.hypot(seen.vx, seen.vz) > 6 ? on(Math.atan2(seen.vx, -seen.vz), Math.atan2(seen.vy, Math.hypot(seen.vx, seen.vz))) : on(seen.heading, seen.pitch)); } else ui.points(null, null);
    const { run, world, tables, calm } = course;
    put(body, seen, pose, stage.origin, dt, cockpit.inside ? 0 : chase.lies); whales.show(dt); trader.show(seen.t, stage.origin, dt);
    formation.show(between, stage.origin, dt); teaching.show(between, stage.origin, stage.dim, dt);
    if (mode === "together") { if (company.aloft) body.group.visible = !company.watched && !company.carried && !company.downed; body.group.updateMatrixWorld(); company.after(dt, !flying); }
    if (stage.numbers.quality !== level) {
      rocks.setLevel(level = stage.numbers.quality);
      havens.setLevel(level); places.setLevel(level); bones.setLevel(level);
      storm.setLevel(level); hangar.setLevel(level); hunters.setLevel(level); company.setLevel(level); strangers.setLevel(level); trader.setLevel(level); whales.setLevel(level);
    }
    const load = flying ? course.load : null;
    if (load !== loaded || body !== laden) (laden = body).cargo(loaded = load);
    stage.tables = tables;
    const cam = stage.camera.position;
    const gloom = afoot ? within("dark", afoot.walker) : 0; // (deep in a cave the air stands still)
    storm.update(flying && !calm && run.storms && run.calm <= 0 ? run.storm : null, run.ahead, run.inside, cam.x + stage.origin.x, cam.y, cam.z + stage.origin.z, stage.origin, seen.t, dt, run.thin, gloom);
    // The feeling of the moment: rushing in a dive, hot ground at noon, dust near the storm.
    const mood = stage.mood, speed = Math.hypot(seen.vx, seen.vy, seen.vz), high = smooth(0.25, 0.6, Math.sin((stage.time - 6) / 12 * Math.PI));
    mood.rush += ((settings.calm || !flying || seen.crashed ? 0 : smooth(58, 112, speed)) - mood.rush) * (1 - Math.exp(-3 * dt));
    mood.heat = 0.35 * high + 0.65 * high * high; mood.time = seen.t; mood.cabin = cockpit.inside || away > 0 ? 1 : 0;
    // (After the storm fine dust hangs in the air for a while, and every ray of the sun shows in it.)
    mood.dust = flying && !calm && !run.end ? Math.max(0.25 * smooth(2500, 300, run.ahead), run.inside, 0.75 * run.calm / CALM) * (1 - 0.85 * gloom) : 0;
    stage.dim.sun = storm.sun * whales.shade(seen.x, seen.y, seen.z); stage.dim.sky = (1 - storm.gloom) * (1 - 0.4 * whales.pelts);
    rocks.update(seen.x, seen.z, stage.origin, tables, seen.t, dt);
    bridges.update(seen.x, seen.z, stage.origin, dt);
    havens.update(course.way?.to ?? null, course.from, seen.x, seen.z, stage.origin, seen.t, dt, seen.y);
    places.update(cam.x + stage.origin.x, cam.z + stage.origin.z, cam.y, stage.origin, seen.t, dt);
    bones.update(cam.x + stage.origin.x, cam.y, cam.z + stage.origin.z, stage.origin, dt); if (flying && !f.crashed) bones.visit(afoot?.walker ?? seen, !!afoot);
    indoors = afoot ? within("shelter", afoot.walker) : 0;
    torch.update(afoot && away > 0.5 ? afoot.walker : null, gloom, stage.origin, dt);
    // (Whoever stands on the deck of a ship has no sand before their feet, and shall not pay for it.)
    mood.near = clamp(mood.near + (flying && f.onSand && !f.crashed && speed < 4 && !trader.holds(f) ? dt : -dt) / 0.8, 0, 1);
    mood.eyes = (1 + (torch.eyes - 1) * away) * stay.dazzled * trader.sight();
    if (torch.turned) sound.lamp(torch.turned > 0);
    arms.update(haul.arms, afoot?.walker ?? null, cam, stage.camera.quaternion, run.inside, gloom, dt);
    for (const [q, m] of laid) m.position.set(q.x - stage.origin.x, q.y, q.z - stage.origin.z);
    // (With goods for the trader's ship one is led there first.)
    const led = flying ? trader.leads(seen, afoot?.walker ?? null) : null;
    if (cockpit.inside) {
      const { raid } = course, to = run.free && chosen || led || run.goal, dx = to.x - seen.x, dz = to.z - seen.z;
      cockpit.show(seen, hands, { glass: chase.glass, ahead: calm ? Infinity : Math.max(0, run.ahead), inside: Math.max(calm ? 0 : run.inside, 0.7 * whales.pelts), goal: turnTo(seen.heading, Math.atan2(dx, -dz)), way: Math.hypot(dx, dz), lock: raid?.lock.share ?? 0, darts: raid?.left ?? 2, dark: Math.max(1 - smooth(5.9, 7, stage.time) * smooth(18.2, 17.1, stage.time), storm.gloom) }, dt);
    }
    body.group.updateMatrixWorld(); if (mode !== "together") towed.show(body, seen.t, dt);
    if (dt > 0) trails.update(seen, body.tips, body.group, stage.origin, stage.dim, seen.t);
    if (spouts.since < SPOUTS) spouts.since = spout(dust.gush, spouts.x, course.world.ground(spouts.x, spouts.z), spouts.z, seen, spouts.since, dt);
    dust.update(trader.beside(seen, true), body.tips, world, stage, seen.t, dt);
    vents.update(seen.x, seen.z, stage.origin, seen.t, stage.dim);
    birds.update(seen.x, seen.y, seen.z, Math.hypot(seen.vx, seen.vy, seen.vz), stage.origin, seen.t, stage.time, stage.dim);
    strangers.show(dt); animal.show(dt);
    showMoor(); showRaid(dt); whales.glance(chase, cockpit.inside); strangers.glance(chase, cockpit.inside); { const q = flying && !run.end ? course.freight : null; freightUi.frame(q); if (q) { for (const e of q.events) { sound.freight(e); if (e.type === "kicks") chase.jolt(0.35 * e.hard); } q.events.length = 0; } }
    { const w = afoot?.walker; tracks.update(w ?? null, stage.light, w ? stage.lit(w.x, w.y + 1, w.z) * (1 - indoors) : 0, sands.ground, stage.origin, dt); }
    // Far behind nobody will ever see them again.
    if (trodden && !afoot && Math.hypot(f.x - trodden.x, f.z - trodden.z) > 420) { tracks.wipe(); trodden = null; }
    sound.pause(still || !flying, !ui.sheetOpen);
    const storms = flying && !calm, cs = Math.cos(seen.heading), ss = Math.sin(seen.heading), tx = run.goal.x - seen.x, tz = run.goal.z - seen.z, from = run.storm.heading;
    around.ahead = storms ? run.ahead : 1e9; around.inside = storms && !run.end ? run.inside : 0;
    around.stormSide = Math.cos(from) * ss - Math.sin(from) * cs; // it stands where it comes from
    around.table = Math.hypot(tx, tz, seen.y - run.goal.top); around.tableSide = (tx * cs + tz * ss) / Math.max(20, Math.hypot(tx, tz));
    around.haven = calm ? null : course.way?.to.temper ?? null;
    around.flying = flying; around.landed = run.end === "landed"; around.hosted = !!guestAt() || !!guest; around.cabin = cockpit.inside; around.foot = afoot ? tread : null; around.golden = flying && run.calm > 0; around.night = isNight(stage.time); { const l = landAt(seen.x, seen.z); around.land = l.share > 0.6 ? l.land : null; } around.flash = storms ? storm.flash : 0;
    { const v = vents.nearest, u = v ? breathOf(v.vent, seen.t) : 0, dx = v ? v.vent.x - seen.x : 0, dz = v ? v.vent.z - seen.z : 0; around.vent = v && v.far < 2600 ? { far: v.far, side: (dx * cs + dz * ss) / Math.max(40, v.far), swells: swells(u), blows: blows(u) } : null; }
    around.falls = null;
    // (It is heard from where the water strikes the pool.)
    for (const p of places.near) if (isFalls(p)) { const w = afoot?.walker ?? seen, [x, z] = worldOf(p.fall, 0, POOL.z), dx = x - w.x, dz = z - w.z, far = Math.hypot(dx, dz, w.y - FLOOR), yaw = afoot?.walker.yaw ?? seen.heading; if (far < 1600) around.falls = { far: Math.max(0, far - 8), side: (dx * Math.cos(yaw) + dz * Math.sin(yaw)) / Math.max(25, far), behind: indoors }; break; }
    { const p = places.near.find(isVillage), far = p ? Math.hypot(p.x - seen.x, p.z - seen.z) : 1e9, at = afoot?.walker ?? seen; around.tide = p && far < 1400 ? { far: Math.hypot(p.x - at.x, p.z - at.z), tower: p.bell(at.x, at.y, at.z), side: ((p.x - seen.x) * cs + (p.z - seen.z) * ss) / Math.max(40, far), comes: turnsAt(stage.time), full: (levelNow() + 1.6) / (HIGH + 1.6), deep: afoot ? depthAt(afoot.walker.x, afoot.walker.y, afoot.walker.z) : 0 } : null; }
    around.ribs = bones.heard(afoot?.walker ?? seen, afoot?.walker.yaw ?? seen.heading);
    around.room = stay.room; around.rest = false; around.whale = flying ? whales.heard(afoot ? { ...afoot.walker, heading: afoot.walker.yaw } : seen) : null;
    around.rock = run.end ? 999 : run.rock; around.rockSide = run.rockSide;
    sound.update(seen, dt, around);
    if (flying) {
      // (On foot near the haven one is shown the way up to it.)
      const up = mode === "together" && afoot ? company.ladder(afoot.walker) : null, mark = up ? { ...up, name: C.toLadder } : run.free ? chosen : led;
      goal.set((mark ?? run.goal).x - stage.origin.x, mark ? mark.y + (up ? 5 : mark === led ? 0 : 14) : run.goal.top + 14, (mark ?? run.goal).z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse);
      root.classList.toggle("finds", !!up || !!led && !!afoot);
      const front = goal.z < 0;
      goal.applyMatrix4(stage.camera.projectionMatrix);
      legUi.frame(run.free ? null : run, goal.x * 0.5 + 0.5, 0.5 - goal.y * 0.5, front, mark ? mark.name : course.way?.to.name, led && !up && trader.holds(f) ? led.far : mark && mark !== led ? Math.hypot(mark.x - (up ? afoot!.walker : seen).x, mark.z - (up ? afoot!.walker : seen).z) : undefined, led);
    }
    { const tip = tells.frame(f, flying && taken && !still && !afoot && !eyes && !run.end, input.aiming, dt); if (tip && (advised <= 0 || advice === tip)) { advice = tip; advised = 0.2; } }
    ui.looks = !!company.watched || !!course.freight; /* (Whoever has something on board that minds is not taught how to fly.) */ if (atBoard) { atBoard = false; root.classList.remove("playing"); stonesUi.show(null); }
    ui.frame(seen, input, dt || real, still ? facts() : "", flying && !run.end ? teaching.now && !(afoot && advised > 0) ? teaching.line(input.source) : advised > 0 ? advice : !settings.landed && run.left < 1100 ? T.hintLand : "" : "");
    ui.got(flying ? teaching.got : null);
    if (flying) dayOn();
    if (teaching.now && teaching.now.done > 1.2 && !still) onward(dt);
    ui.over(mode !== "together" && flying && !run.free && fell < 0 && !!run.end && run.end !== "landed", T.hangar, mode !== "together" && flying && fell < 0 && !run.free && !!run.end && run.end !== "landed" && !settings.landed && !settings.lessons.length);
    // (A computer stands still for a second when it first draws another land. While one reads the plate of a haven or has the menu open nobody sees that; but not under a moving finger.)
    if (!measuring) { stage.rest = flying && (ui.menu.isOpen || course.waits && !afoot) && performance.now() - stirred > 700; stage.idle = !flying && !hangar.busy && performance.now() > settled; }
    if (draw) stage.draw(seen.t, dt);
  }
  /** After a lesson: hands off for a moment, then a beat leads to the next one. After the last one it goes back by itself. */
  let rested = 0;
  function onward(dt: number): void {
    const { now } = teaching;
    if (now!.id === LESSONS[LESSONS.length - 1]) { if (now!.done > 7) { mode = "journey"; lessonAt = 0; warnedOf = 0; toTitle(); teaching.release(); home(); } return; }
    rested = input.controls.beat > 0.3 ? rested > 0.5 ? -1 : 0 : Math.max(0, rested) + dt;
    if (rested !== -1) return;
    rested = 0; lessonAt++; teaching.end(); void teach();
  }
  function facts(): string {
    const n = stage.numbers;
    return Math.round(fps) + " fps, " + n.width + " × " + n.height + ", " + n.work.toFixed(1) + " ms, level " + n.quality + " (" + n.tried.map((ms) => ms ? ms.toFixed(1) : "-").join(" ") + ")" + (n.slim ? ", slim" : "") + (n.plain ? ", plain " + n.plain : "") + "\n" + n.story.join(" | ") + "\n" + recorder.summary();
  }

  /** Measures this device in the other lands (see render/measure.ts), by itself. */
  ui.onMeasure = async (say, brief) => {
    const wasRunning = running !== 0, was = f;
    const wasHour = stage.time; halt(); sound.pause(true); measuring = true; stage.rest = stage.idle = false;
    const put = (at: Flight): void => { f = at; last = { ...f }; Object.assign(seen, f); chase.reset(f); };
    try {
      return await measure({
        stage,
        put(x, z, heading, up) { put(begin(x, z, heading, up, f.t)); course.aim(x, z, heading); },
        async fly(seconds, until) {
          const ms: number[] = [], work: number[] = [], held: string[] = [], from = await nextFrame(), info = stage.renderer.info;
          const given = (): Given => ({ programs: info.programs?.length ?? 0, geometries: info.memory.geometries, textures: info.memory.textures, strips: stage.numbers.strips, work: work.at(-1) ?? 0 });
          let last = from, was = given(), is = was;
          while (last - from < seconds * 1000 && !until?.()) {
            const now = await nextFrame(), began = performance.now();
            // (Put away and taken out again: that time says nothing.)
            if (now - last < 3000) {
              // (How long this one had to wait was the doing of the one before.)
              if (now - last > STILL && ms.length) held.push(heldBy((now - from) / 1000, now - last, was, is));
              frame(Math.min(now - last, 100) / 1000); ms.push(now - last); work.push(performance.now() - began); was = is; is = given();
            }
            last = now;
          }
          return { ms, work, held };
        },
        hour(h) { const now = stage.time; if (h === null) stage.time = shownHour = settings.hour = wasHour; else stage.time = h; return now; },
        belly: (fly) => belly.measured(fly, put),
        async yard(fly) {
          const { x, z } = BONEYARD, from = performance.now(), come = (far: number, up: number): void => { put(begin(x, z + far, 0, up, f.t)); course.aim(x, z, 0); };
          come(2600, 90); await fly(0.5); const making = await fly(20, () => !bones.numbers.waiting && bones.numbers.points > 0 && performance.now() - from > 4000), ready = performance.now() - from; come(620, 70); await fly(1); const over = await fly(6), n = { ...bones.numbers }; come(260, 26); await fly(0.6); const low = await fly(5), why = await blames((seconds) => fly(seconds, () => { come(170, 24); return false; }), [without("bones", () => [bones.group]), ...usual(stage)]);
          return "bones: " + (Math.max(n.triangles, bones.numbers.triangles) / 1000).toFixed(0) + "k in " + n.calls + " calls, there after " + ready.toFixed(0) + " ms, longest step " + n.worst.toFixed(1) + " ms, making " + told(making) + ", over them " + told(over) + ", low between them " + told(low) + ", " + why;
        },
        whale: (fly) => whales.measured(fly, put),
        ship: (fly) => trader.measured(fly, { put, f: () => f, out() { afoot = stepOut(f, footprint(kind), sands); trader.takes(afoot, f); input.walk(true); body.vacant(true); return afoot; }, in() { climbIn(); stood = null; away = 0; }, parts: usual(stage) }),
        insides: () => [...BUILT.flatMap((k) => { const h = openHaven(k); return h ? [h] : []; }), UNDER],
        async visit(h, fly, short = false) {
          if ("under" in h) {
            // Down the stair, along the beach, and out in the boat.
            const sat = f, { x, z, heading } = beforeStair(), began = performance.now(); void stage.early(places.opens()); put({ ...begin(x, z, heading, 40, f.t), ...standing(x, z, heading) });
            const making = await fly(20, () => { stay.near(h, stage.time); return stay.open(h); }), ready = performance.now() - began; if (!stay.open(h)) { put(sat); return null; }
            stay.enter(h); await fly(2); let k = 0; const rooms: [string, Flown][] = [["the stair", await fly(3, () => { const w = stay.walker; k += 1 / 60; if (w) Object.assign(w, { yaw: k * 1.4, pitch: -0.5 }); return false; })]];
            rooms.push(["the cave being made", await fly(25, () => { stay.near(h, stage.time); return stay.house!.parts.every((_, i) => stay.ready(i)); })]);
            const round = (seconds: number, pitch: number): Promise<Flown> => fly(seconds, () => { k += 1 / 60; const w = stay.walker; if (w) Object.assign(w, stay.house!.stroll(k * 3), { pitch, vx: 0, vz: 0 }); return false; }), walks = await round(4, 0.05), up = await round(2, 0.75);
            stay.boat?.board(); rooms.push(["out in the boat", await fly(9, () => { stay.boat?.row({ x: 0, y: 1 }, 1 / 60, () => {}); return false; })]);
            stay.drop(); put(sat); return { ready, making, walks, up, rooms };
          }
          const sat = f, on = { ...begin(h.x - Math.sin(h.wall) * 5, h.z + Math.cos(h.wall) * 5, h.wall + 0.7, 40, f.t), y: h.table.top + f.spec.stand, vx: 0, vy: 0, vz: 0, pitch: 0, roll: 0, onSand: true, rest: 1 }, began = performance.now();
          put(on); const making = await fly(20, () => { stay.near(h, stage.time); return stay.open(h); }), ready = performance.now() - began; if (!stay.open(h)) { put(sat); return null; }
          guest = h; stay.enter(h); await fly(2);
          // Once through the hall, then the same looking up.
          /* (Every time the same way from the same place, by the clock and not by the picture: else one stretch of the hall would be compared with another.) */ let k = 0; const round = async (seconds: number, pitch: number): Promise<Flown> => { const from = performance.now(); return fly(seconds, () => { k = (performance.now() - from) / 1000; const w = stay.walker; if (w) Object.assign(w, stay.house!.stroll(k * 4.4), { pitch, vx: 0, vz: 0 }); return false; }); };
          const walks = await round(4, 0.05), up = await round(2, 0.75), rooms: [string, Flown][] = [], { parts } = stay.house!, o = { x: 0, z: 0 };
          { const day = stage.time; stage.time = NIGHT; await round(0.6, 0.05); rooms.push(["by night", await round(2.5, 0.05)]); stage.time = day; }
          // Where that is not smooth: the same without one part of the picture after the other.
          if ([walks, up, rooms[0][1]].some((q) => mean(q.ms) > EVEN)) {
            if (mean(rooms[0][1].ms) > mean(walks.ms)) stage.time = NIGHT; const { scene } = stay.inside!, hall = stay.inside!.part(0)!.group, less = async (name: string, hide: readonly Object3D[]): Promise<void> => { const shown = hide.filter((q) => q.visible); for (const q of shown) q.visible = false; try { await round(0.4, 0.05); rooms.push([name, await round(2, 0.05)]); } finally { for (const q of shown) q.visible = true; } };
            await less("without people", scene.children.filter((q) => !parts.some((_, i) => stay.inside!.part(i)?.group === q))); await less("walls alone", [...scene.children.filter((q) => q !== hall), ...hall.children.slice(1)]);
            const level = stage.numbers.quality; stage.force(level > 2 ? 120 : level > 1 ? 104 : 88, 4, 0.5); try { await round(0.4, 0.05); rooms.push(["a quarter of the pixels", await round(2, 0.05)]); } finally { stage.setQuality(level); } rooms.push(["all of it again", await round(2, 0.05)]); stage.time = DAY;
          }
          if (short) { stay.drop(); guest = null; put(sat); return { ready, making, walks, up, rooms }; }
          rooms.push(["rooms being made", await fly(25, () => { stay.near(h, stage.time); k += 1 / 60; const w = stay.walker; if (w) Object.assign(w, stay.house!.stroll(k * 3.2), { pitch: 0.05 }); return parts.every((_, i) => stay.ready(i)); })]);
          // In each of them somebody stands near its middle and looks round.
          for (const { part: i, x, z } of stay.house!.stands) if (stay.ready(i)) rooms.push([parts[i].name, await fly(2.2, () => { k += 1 / 60; const w = stay.walker; stay.house!.back(i, x, z, o); if (w) Object.assign(w, { x: o.x, z: o.z, yaw: k * 1.6, pitch: -0.05, vx: 0, vz: 0 }); return false; })]);
          if (roomOf(h) === "dunes") { stay.gust.next = -16; stay.gust.lasts = 60; rooms.push(["storm over the roof", await round(4, 0.1)]); }
          stay.drop(); guest = null; put(sat); return { ready, making, walks, up, rooms };
        },
      }, say, brief) + "\n" + facts();
    } finally { measuring = false; put(was); if (wasRunning) go(); }
  };

  // Whoever has been invited is with their friends right away.
  if (MEETS) { hosts(() => { if (mode !== "together" && !flying) pickWay("together"); }, (name) => { called = name; company.crew?.call(name); }); if (invite) pickWay("together"); }

  const shortcuts = TESTING ? createShortcuts(root, [
    // (To where they live, for they come nowhere else: the wave right ahead; or in front of its bed, at noon, a little beside it: right ahead one's own aircraft would hide it.)
    ["Whale", () => { void travel(() => begin(WHALES.x, WHALES.z, 0, 45, f.t), stage.time).then((there) => { if (there) whales.call("roams"); }); }],
    ["Whale asleep", () => { void travel(() => { f = begin(WHALES.x, WHALES.z, 0, 45, f.t); const { x, z } = whales.call("sleeps"), a = Math.atan2(x - f.x, -(z - f.z)); return begin(x - Math.sin(a) * 520 + Math.cos(a) * 75, z + Math.cos(a) * 520 + Math.sin(a) * 75, a, 45, f.t); }, 12.6, async () => { const from = performance.now(); while (!whales.model.prepare(10) && performance.now() - from < 7000) await new Promise((r) => setTimeout(r, 0)); }); }],
    ["Ship", () => trader.call()],
    ["Bones", () => { void travel(() => begin(BONEYARD.x, BONEYARD.z + 1900, 0, 110, f.t), stage.time); }]]) : null;
  const recorder = createRecorder(), gauge = TESTING ? createGauge() : null;

  // --- The clock -------------------------------------------------------------------------------
  let before = 0, running = 0, begun = false;
  const tick = (now: number): void => {
    running = requestAnimationFrame(tick);
    const real = before ? (now - before) / 1000 : 0;
    before = now;
    const began = performance.now();
    shownAt = now; frame(Math.min(real, 1)); shownAt = 0;
    if (gauge && flying && mode === "together" && company.crew) gauge.frame(company.crew, afoot ? "on foot" : company.inSight + " in sight", real * 1000, performance.now() - began);
    shortcuts?.show(flying && taken && mode === "free" && !afoot && !stay.on && fell < 0 && !underway);
    if (TESTING && real > 0 && flying && !ui.sheetOpen) { const n = stage.numbers; recorder.add(real * 1000, performance.now() - began, (n.aiming ? BUSY.light : 0) | (n.strips > 0 ? BUSY.ground : 0) | (rocks.numbers.build + bridges.numbers.build > 1 ? BUSY.rocks : 0) | (havens.numbers.build > 1 ? BUSY.havens : 0)); }
  };
  const go = (): void => { if (!begun) { hangar.fill(); settled = performance.now() + 6000; } begun = true; if (!running && !lost) { before = 0; running = requestAnimationFrame(tick); } };
  const halt = (): void => { cancelAnimationFrame(running); running = 0; };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { halt(); sound.pause(true); }
    else if (begun) { awake = 0; go(); } // time starts again gently, until the hands are back
  });

  return {
    /** Places everything, then gets the graphics card ready behind the loading screen. */
    async ready(report: (share: number) => void = () => {}) {
      await stage.paint();
      frame(0, false);
      report(0.05);
      await rocks.warm(f.x, f.z, course.tables);
      await havens.warm(course.way?.to ?? null, null, stage.origin);
      await places.warm(f.x, f.z); await bridges.warm(f.x, f.z); await bones.warm(f.x, f.z);
      // (The other aircraft are built on the title, a little in each picture: it would be a second more to wait for each here.)
      report(0.4);
      // The storm once, close enough to need all of it: its first sight must not stutter, and the
      // device is measured with it.
      const cam = stage.camera.position, x = cam.x + stage.origin.x, z = cam.z + stage.origin.z, h = course.run.storm.heading;
      storm.update({ x: x - Math.sin(h) * 90, z: z + Math.cos(h) * 90, heading: h }, 90, 0, x, cam.y, z, stage.origin, seen.t, 0);
      await stage.warm((share) => report(0.4 + 0.6 * share));
    },
    go, halt, frame, input, stage, ui, settings, sound,
    whales, whale: whales, belly, get flight() { return f; },
    get run() { return course.run; },
    course, map, photo, get chosen() { return chosen; },
    rocks,
    get craft() { return kind; }, hangar,
    /** For checks: looks at another aircraft, as a swipe does. */
    choose: formation.choose,
    cockpit,
    company, visitors: friendsIn, trader, strangers, animal,
    get teaching() { return teaching.now; }, darts, get mode() { return mode; }, travel, pickWay, teach, get afoot() { return afoot; }, berths, get body() { return body; }, climbOut, climbIn, stay, onGuest: (kind: Kind = "dunes") => ui.onGuest(kind), get guest() { return guest; }, guestAt, gateOf, havens: havensNear, places, bones, placeIn, get arms() { return haul.arms; }, lift(k: "part" | "cargo" | "rare" | null): void { haul.arms = k; },
    /** For checks: the hands of the pilot who flies the title, on the way to the goal. */
    steer(): void { const g = course.run.goal; autopilot(f, course.world, input.controls, nearest, Math.atan2(g.x - f.x, -(g.z - f.z))); },
    /** For checks: moves on by some seconds without drawing every picture. */
    skip(seconds: number, held?: Partial<Controls>) {
      for (let i = 0; i < seconds * 60; i++) {
        if (held) { taken = flying = true; since += 1 / 60; Object.assign(input.controls, { x: 0, y: 0, beat: 0, fold: 0 }, held); }
        oneStep(); oneStep();
        Object.assign(seen, f);
        poseWings(seen, hands, pose, 1 / 60);
        chase.update(seen, course.world, (width || 16) / (tall || 9), 1 / 60);
      }
    },
    get sunward() { return sunward(); },
    place(x: number, z: number, heading: number, high: number) { f = begin(x, z, heading, high, f.t); last = { ...f }; chase.reset(f); },
  };
}

// The game's clockwork: hands to flight, flight to picture and sound, sixty times a second.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Controls, World } from "./core/types";
import { createSound, type Around } from "./audio";
import { createFlight, step, type Flight } from "./flight/flight";
import { CRAFTS, SPECS, sizeOf, type Craft } from "./flight/spec";
import { newPose, poseWings } from "./flight/wings";
import { createCockpit } from "./cockpit";
import { createHangar, type CraftModel } from "./craft";
import { createFormation, put, VIEW } from "./formation";
import { createHunters } from "./hunters";
import { createInput } from "./input";
import { createChase } from "./render/camera";
import { createDarts } from "./render/darts";
import { createDust } from "./render/dust";
import { paleAt, sunAt } from "./render/light";
import { createHavens } from "./render/havens";
import { createRocks } from "./render/rocks";
import { createStage, type Quality } from "./render/stage";
import { measure, nextFrame } from "./render/measure";
import { BUSY, createRecorder } from "./render/record";
import { createStorm } from "./render/storm";
import { createTrails } from "./render/trails";
import { autopilot } from "./flight/autopilot";
import { createUi, TESTING } from "./ui";
import { keeps, load, save } from "./ui/settings";
import { createCourse } from "./course";
import { createHavenUi } from "./ui/haven";
import { createLegUi } from "./ui/leg";
import { createRaidUi, type Spot } from "./ui/raid";
import { earned } from "./run/deeds";
import type { CargoKind } from "./run/journey";
import type { Raider, RaidEvent } from "./run/raiders";
import { anyStart, later, nextStart, placeAt } from "./world/day";
import { nearest, type Near } from "./world/rocks";
import { T } from "./ui/texts";
import { height } from "./world/dunes";

/** The flight moves in steps of this length, however fast the screen is. */
const STEP = 1 / 120;
/** A picture that took longer than this is not caught up with: better a slow moment than a leap. */
const LONGEST = 0.1;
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
  const havens = createHavens(stage.uniforms, { level: stage.numbers.quality, renderer: stage.renderer, skins: rocks.skins });
  const storm = createStorm(stage.uniforms, { level: stage.numbers.quality });
  stage.veil = storm.veil;
  stage.scene.add(dust.group, rocks.group, havens.group, storm.group);
  const darts = createDarts(stage.light), raidUi = createRaidUi(root);
  stage.over.add(dust.over, trails.mesh, darts.mesh);
  const hangar = createHangar(stage.scene, stage.renderer, stage.numbers.quality), hunters = createHunters(stage.scene, stage.renderer, stage.numbers.quality), cockpit = createCockpit(stage.renderer);
  /** In builds for testing all can be flown; with ?deeds they have to be earned there too. */
  const given = TESTING && !new URLSearchParams(location.search).has("deeds"), mine = (c: Craft): boolean => given || earned(c, settings.deeds);
  /** What one looks at, what one flies: the same, unless one looks at one that has not been earned. */
  let kind: Craft = mine(settings.craft) ? settings.craft : "heron", flies: Craft = kind, body = hangar.build(kind);
  body.group.visible = true; stage.caster = body.group;
  if (matchMedia("(pointer: coarse)").matches) dust.amount = 0.7;

  const begin = (x: number, z: number, heading: number, up: number, t = 0): Flight => {
    const spec = SPECS[kind], f = createFlight(spec, { x, z, y: height(x, z) + spec.stand + up, heading, speed: 40, tuning: settings.tuning });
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
  const fit = (): void => { chase.distance = settings.distance * VIEW[kind].far; chase.quick = VIEW[kind].quick; sound.size = sizeOf(SPECS[kind]); };
  const apply = (): void => {
    fit(); chase.calm = settings.calm; input.invert = settings.invert;
    sound.on = settings.sound;
    if (settings.hour !== shownHour) stage.time = shownHour = settings.hour; // only when it was moved
    save(settings);
  };
  apply();
  ui.onChange = apply;
  ui.onQuality = (own) => { save(settings); stage.hold(own < 0 ? null : own as Quality); };
  ui.onOpen = () => { settings.hour = shownHour = Math.round(stage.time * 10) / 10; };
  const start = (): void => {
    sound.wake();
    if (flying) return;
    // (Whoever is in such a hurry that the chosen one is not built yet waits a moment for it.)
    const to = formation.awaited && mine(formation.awaited) ? formation.awaited : flies;
    if (formation.awaited || kind !== to) { hangar.build(to); formation.choose(to); }
    settings.craft = kind; save(settings);
    flying = true; since = 0; input.center(); ui.start();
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
    if (flying && !course.run.end && !taken) { taken = true; if (since > 2.5) course.begin(); }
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
  /** The plate on the title says which one it is. */
  const dress = (): void => { const c = formation.awaited ?? kind; ui.chooser.show(c, mine(c), flies, settings.deeds); };
  dress();
  ui.chooser.onStep = (by) => {
    const next = CRAFTS[CRAFTS.indexOf(formation.awaited ?? kind) + by];
    // (Not while the camera is still on its way back to the title.)
    if (!flying && beside === 1 && next) { formation.choose(next); dress(); }
  };
  ui.chooser.onDrag = (dx) => formation.pull(dx);
  /** Back to the title when a journey is over: to try another aircraft. */
  ui.onTitle = () => {
    if (!flying || fell >= 0 || !course.run.end || course.run.end === "landed") return;
    flying = taken = false; since = 0; titleView = chase.heading;
    formation.reset(); input.clear(); legUi.hide(); ui.title(); dress();
  };
  let lonely = false; // the others have been let go of
  /** Those that nobody can look at cost no memory in flight. After a crash they are fetched again. */
  function hold(): void {
    if (stage.caster !== body.group && (flying || formation.settled)) stage.caster = body.group;
    const all = !flying || !!course.run.end && course.run.end !== "landed";
    if (all && lonely) { lonely = false; hangar.fill(); } else if (!all && !lonely && since > 4 && formation.alone) { lonely = true; hangar.keep(body); }
    if (!flying && beside === 1 && formation.awaited && hangar.get(formation.awaited)) { formation.choose(formation.awaited); dress(); }
  }

  // --- Legs ------------------------------------------------------------------------------------
  const course = createCourse({
    flight: () => f, craft: () => SPECS[kind], settings, legUi, havenUi: createHavenUi(root),
    onEarned(c) { if (!given) ui.tell(T.isYours.replace("*", SPECS[c].name), T.waits); },
    onLanded() { titleView = course.way ? lookAcross() : chase.heading + 0.5; }, onAgain() { taken = true; }, onOut() { input.center(); },
  });

  // --- From within -----------------------------------------------------------------------------
  const otherView = (): void => { if (flying && !ui.sheetOpen && cockpit.has(kind)) { settings.inside = !settings.inside; save(settings); } };
  ui.onView = otherView; input.onView = otherView;

  // --- Raiders ---------------------------------------------------------------------------------
  const letGo = (): void => { if (flying && taken && !course.run.end) course.release(); };
  raidUi.onRelease = letGo; input.onRelease = letGo;
  /** Where something is heard: -1 on the left, 1 on the right. */
  const sideOf = (x: number, z: number): number => { const dx = x - f.x, dz = z - f.z; return (dx * Math.cos(f.heading) + dz * Math.sin(f.heading)) / Math.max(12, Math.hypot(dx, dz)); };
  let armed: CraftModel | null = null, hung = -1; // whose darts are shown under its wings, and how many
  let warned = 0, advice = "", advised = 0; // how often one has been told what to do about a raider, and what is said now
  function heard(e: RaidEvent): void {
    sound.raid(e, Math.hypot(e.x - f.x, e.y - f.y, e.z - f.z), sideOf(e.x, e.z));
    if (e.type === "hits") { chase.jolt(1); darts.burst(e.x, e.y, e.z, 0.5); dust.burst(f.x, f.y, f.z, 9); }
    else if (e.type === "passes") chase.jolt(0.12);
    else if (e.type === "sweeps") chase.jolt(0.4 * e.hard);
    else if (e.type === "strikes") darts.burst(e.x, e.y, e.z, 1);
    else if (e.type === "down") { dust.burst(e.x, e.y, e.z, 22); darts.burst(e.x, e.y + 1, e.z, 0.7); }
    else if (e.type === "ends") dust.burst(e.x, e.y, e.z, 5);
    // Twice in all it is said what one can do. After that one knows.
    if (e.type === "seen" && warned < 2) { warned++; advice = course.raid?.left ? input.source === "touch" ? T.releaseTouch : T.releaseKeys : T.raider; advised = 7; }
    else if (e.type === "lost" || e.type === "leaves") { advice = T.raiderLost; advised = 2.6; }
    else if (e.type === "strikes") { advice = T.raiderDown; advised = 2.6; }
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
      for (const r of raid.raiders) if (!r.done && (r.mood === "hunts" || r.mood === "aims" || r.mood === "comes") && (!nearest0 || r.far < nearest0.far)) nearest0 = r;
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

  // --- One step --------------------------------------------------------------------------------
  const auto: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  /** On its table no storm can carry it off while one reads and chooses. */
  const sheltered: World = { ground: (x, z) => course.world.ground(x, z), wind(_x, _y, _z, _t, o) { o.x = o.y = o.z = 0; return o; } };
  let toward: number | undefined;
  function oneStep(): void {
    Object.assign(last, f);
    // Between two legs nobody steers: it stands on its table, or flies by itself.
    const { run, world } = course;
    if (run.end === "landed") hands.x = hands.y = hands.beat = hands.fold = 0;
    else if (taken) Object.assign(hands, input.controls); else Object.assign(hands, autopilot(f, world, auto, nearest, toward));
    if (flying && taken && !run.end) course.step(hands, STEP);
    else { step(f, hands, run.end === "landed" ? sheltered : world, STEP); if (flying && run.end) course.after(STEP); }
    for (const e of f.events) {
      if (flying || e.type === "beat") sound.happen(e);
      if (e.type === "crash") { fell = 0; dust.burst(f.x, f.y, f.z, e.hard); }
      else if (e.type === "scrape") dust.burst(f.x, f.y + 1.5, f.z, e.hard * 0.4);
      else if (e.type === "touch" && e.hard > 1.5) dust.burst(f.x, f.y, f.z, e.hard * 0.6);
    }
    f.events.length = 0;
    formation.step(world, STEP);
  }

  /** After a crash: back over the way it came, high enough to look around. */
  function again(): void {
    const s = Math.sin(f.heading), c = Math.cos(f.heading);
    // Not inside a rock, and with room to turn.
    let back = 160;
    while (back < 1200 && nearest(f.x - s * back, height(f.x - s * back, f.z + c * back) + 73, f.z + c * back, near).d < 90) back += 80;
    const x = f.x - s * back, z = f.z + c * back;
    f = begin(x, z, toward = course.aim(x, z, f.heading), 70, f.t);
    taken = false; // it flies by itself until the next beat, and in peace
    course.reborn();
    stage.time = settings.hour = shownHour = another();
    last = { ...f };
    chase.reset(f);
  }

  // --- The camera ------------------------------------------------------------------------------
  const eye = new Vector3(), turn = new Quaternion(), titleEye = new Vector3(), titleTurn = new Quaternion(), m = new Matrix4(), up = new Vector3(0, 1, 0), at = new Vector3();
  /** Where the slow camera looks: across the light, or in a haven at its houses. */
  /** 1 on the title, 0 behind the aircraft. */
  let beside = 1;
  function lookAcross(): number {
    const across = sunward() + ACROSS, haven = flying && course.run.end === "landed" ? course.way?.to : null;
    return haven ? havens.facing(haven) + 0.05 : across;
  }
  function placeCamera(dt: number, aspect: number): void {
    const { run, world, tables } = course;
    chase.update(seen, world, aspect, dt);
    // Never inside a rock.
    if (nearest(chase.x, chase.y, chase.z, near, tables).d < 2.5) { const out = 2.5 - near.d; chase.x += near.nx * out; chase.y += near.ny * out; chase.z += near.nz * out; }
    const cam = stage.camera;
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
    // The pilot's own view: only in flight, once the camera has come round from the title.
    ui.views(flying && !run.end && cockpit.has(kind));
    // (On the title only once nothing else is being built, and nobody is swiping on.)
    if (flying || !hangar.busy && beside === 1 && formation.settled && formation.alone && !formation.awaited && mine(kind)) cockpit.want(kind);
    cockpit.look(settings.inside && flying && share === 0 && run.end !== "landed", body, dt || 1 / 60);
    if (cockpit.inside) fov = cockpit.place(seen, chase, aspect, settings.calm, dt, eye, turn);
    ui.within(cockpit.inside, cockpit.lid);
    stage.begin(eye.x, eye.z);
    cam.position.set(eye.x - stage.origin.x, eye.y, eye.z - stage.origin.z);
    cam.quaternion.copy(turn);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // --- One picture -----------------------------------------------------------------------------
  let width = 0, tall = 0, share = 0;
  /** The moment between two steps that this picture shows. */
  const between = (s: Flight, a: Flight, b: Flight): void => { Object.assign(s, b); if (!b.crashed) for (const key of SMOOTH) s[key] = mix(a[key], b[key], share); };
  const goal = new Vector3(), around: Around = { ahead: 1e9, inside: 0, stormSide: 0, table: 1e9, tableSide: 0, haven: null, flying: false, landed: false, cabin: false, flash: 0, rock: 999, rockSide: 0, hunted: false, hunter: 9e9, hunterSide: 0, hunterPower: 0, hunterPhase: 0, hunterReady: 0 };
  let level = stage.numbers.quality, loaded: CargoKind | null = null, laden: CraftModel | null = null; // what hangs under which aircraft
  ui.level(level);
  function frame(real: number, draw = true): void {
    const w = root.clientWidth, h = root.clientHeight;
    if (!w || !h) return;
    if (w !== width || h !== tall) stage.resize(width = w, tall = h);
    if (real > 0) fps += (1 / Math.max(real, 0.001) - fps) * 0.05;

    const still = ui.sheetOpen;
    awake = Math.min(1, awake + real / 0.9);
    const dt = still ? 0 : Math.min(real, LONGEST) * awake;
    input.update(Math.min(real, LONGEST));
    if (flying) since += dt;
    if (course.run.end && fell < 0 && since > 1 && !still) course.wait(input.controls, dt, input.source === "keys" ? 0.08 : input.source === "pad" ? 0.55 : 0);
    if (fell < 0 && course.run.end !== "landed" && !(flying && taken)) toward = course.idle(dt);
    course.prepare(1);
    if (fell >= 0) {
      const before = fell;
      fell += dt;
      if (before < 1.05 && fell >= 1.05) again();
      ui.veil(smooth(0.62, 1.0, fell) * (1 - smooth(1.1, 1.75, fell)));
      if (fell > 1.75) fell = -1;
    }
    if (flying) stage.time = later(stage.time, dt);
    ui.ink(stage.time > 6.4 && stage.time < 17.9 && storm.gloom < 0.42);
    chase.storm = flying && !course.run.end ? course.run.inside : 0;
    owed += dt;
    while (owed >= STEP) { oneStep(); owed -= STEP; }

    share = owed / STEP;
    between(seen, last, f);
    if (dt > 0) poseWings(seen, hands, pose, dt);

    placeCamera(dt, w / h);
    const { run, world, tables, calm } = course;
    put(body, seen, pose, stage.origin, dt);
    formation.show(between, stage.origin, dt);
    if (stage.numbers.quality !== level) {
      ui.level(stage.numbers.quality);
      rocks.setLevel(level = stage.numbers.quality);
      havens.setLevel(level);
      storm.setLevel(level); hangar.setLevel(level); hunters.setLevel(level);
    }
    const load = flying ? course.load : null;
    if (load !== loaded || body !== laden) (laden = body).cargo(loaded = load);
    stage.tables = tables;
    const cam = stage.camera.position;
    storm.update(flying && !calm ? run.storm : null, run.ahead, run.inside, cam.x + stage.origin.x, cam.y, cam.z + stage.origin.z, stage.origin, seen.t, dt);
    // The feeling of the moment: rushing in a dive, hot ground at noon, dust near the storm.
    const mood = stage.mood, speed = Math.hypot(seen.vx, seen.vy, seen.vz), high = smooth(0.25, 0.6, Math.sin((stage.time - 6) / 12 * Math.PI));
    mood.rush += ((settings.calm || !flying || seen.crashed ? 0 : smooth(58, 112, speed)) - mood.rush) * (1 - Math.exp(-3 * dt));
    mood.heat = 0.35 * high + 0.65 * high * high; mood.time = seen.t; mood.cabin = cockpit.inside ? 1 : 0;
    mood.dust = flying && !calm && !run.end ? Math.max(0.25 * smooth(2500, 300, run.ahead), run.inside) : 0;
    stage.dim.sun = storm.sun; stage.dim.sky = 1 - storm.gloom;
    rocks.update(seen.x, seen.z, stage.origin, tables, seen.t, dt);
    havens.update(course.way?.to ?? null, course.from, seen.x, seen.z, stage.origin, seen.t, dt, seen.y);
    if (cockpit.inside) {
      const { raid } = course, dx = run.goal.x - seen.x, dz = run.goal.z - seen.z;
      cockpit.show(seen, hands, { ahead: calm ? Infinity : Math.max(0, run.ahead), inside: calm ? 0 : run.inside, goal: turnTo(seen.heading, Math.atan2(dx, -dz)), way: Math.hypot(dx, dz), lock: raid?.lock.share ?? 0, darts: raid?.left ?? 2, dark: Math.max(1 - smooth(5.9, 7, stage.time) * smooth(18.2, 17.1, stage.time), storm.gloom) }, dt);
    }
    body.group.updateMatrixWorld();
    if (dt > 0) trails.update(seen, body.tips, body.group, stage.origin, stage.dim, seen.t);
    dust.update(seen, body.tips, world, stage, seen.t, dt);
    showRaid(dt);
    sound.pause(still || !flying);
    const storms = flying && !calm, cs = Math.cos(seen.heading), ss = Math.sin(seen.heading), tx = run.goal.x - seen.x, tz = run.goal.z - seen.z, from = run.storm.heading;
    around.ahead = storms ? run.ahead : 1e9; around.inside = storms && !run.end ? run.inside : 0;
    around.stormSide = Math.cos(from) * ss - Math.sin(from) * cs; // it stands where it comes from
    around.table = Math.hypot(tx, tz, seen.y - run.goal.top); around.tableSide = (tx * cs + tz * ss) / Math.max(20, Math.hypot(tx, tz));
    around.haven = calm ? null : course.way?.to.temper ?? null;
    around.flying = flying; around.landed = run.end === "landed"; around.cabin = cockpit.inside; around.flash = storms ? storm.flash : 0;
    around.rock = run.end ? 999 : run.rock; around.rockSide = run.rockSide;
    sound.update(seen, dt, around);
    if (flying) {
      goal.set(run.goal.x - stage.origin.x, run.goal.top + 14, run.goal.z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse);
      const front = goal.z < 0;
      goal.applyMatrix4(stage.camera.projectionMatrix);
      legUi.frame(run, goal.x * 0.5 + 0.5, 0.5 - goal.y * 0.5, front, course.way?.to.name);
    }
    ui.frame(seen, input, dt || real, still ? facts() : "", flying && !run.end ? advised > 0 ? advice : !settings.landed && run.left < 1100 ? T.hintLand : "" : "");
    ui.over(flying && fell < 0 && !!run.end && run.end !== "landed");
    if (draw) stage.draw(seen.t, dt);
  }
  function facts(): string {
    const n = stage.numbers;
    return Math.round(fps) + " fps, " + n.width + " × " + n.height + ", " + n.work.toFixed(1) + " ms, level " + n.quality + " (" + n.tried.map((ms) => ms ? ms.toFixed(1) : "-").join(" ") + ")" + (n.slim ? ", slim" : "") + (n.plain ? ", plain " + n.plain : "") + "\n" + n.story.join(" | ") + "\n" + recorder.summary();
  }

  /** Measures this device (see render/measure.ts): first in flight, by itself, then part by part. */
  ui.onMeasure = async (say) => {
    const wasRunning = running !== 0;
    halt(); sound.pause(true);
    try {
      const never = (o: object, name: string) => (): (() => void) => { const all = o as Record<string, unknown>, own = all[name]; all[name] = () => {}; return () => { all[name] = own; }; };
      return await measure({
        stage, parts: { ...stage.parts, rocks: rocks.group, havens: havens.group },
        jobs: { "rock work": never(rocks, "update"), "haven work": never(havens, "update"), dust: never(dust, "update"), picture: never(stage, "draw") },
        setLevel(l) { stage.setQuality(level = l); rocks.setLevel(l); havens.setLevel(l); storm.setLevel(l); hangar.setLevel(l); },
        async fly(seconds, enough) {
          const all: number[] = [], works: number[] = [], each: number[] = [], from = await nextFrame();
          let last = from, second = from, n = 0;
          while (last - from < seconds * 1000) {
            const now = await nextFrame(), began = performance.now();
            // (Put away and taken out again: that time says nothing.)
            const real = Math.min(now - last, 400);
            frame(real / 1000);
            n++;
            // (The first moment belongs to the change.)
            if (now - from > 500) { all.push(real); works.push(performance.now() - began); }
            if (now - second >= 1000) { each.push((now - second) / n); second = now; n = 0; if (enough?.(each[each.length - 1])) break; }
            last = now;
          }
          const mean = (list: number[]): number => list.reduce((a, b) => a + b, 0) / Math.max(1, list.length);
          return { ms: mean(all), late: all.filter((ms) => ms > 21).length / Math.max(1, all.length), work: mean(works), seconds: each };
        },
      }, say) + "\n" + facts();
    } finally { if (wasRunning) go(); }
  };

  const recorder = createRecorder();

  // --- The clock -------------------------------------------------------------------------------
  let before = 0, running = 0, begun = false;
  const tick = (now: number): void => {
    running = requestAnimationFrame(tick);
    const real = before ? (now - before) / 1000 : 0;
    before = now;
    const began = performance.now();
    frame(Math.min(real, 1));
    if (TESTING && real > 0 && flying && !ui.sheetOpen) { const n = stage.numbers; recorder.add(real * 1000, performance.now() - began, (n.aiming ? BUSY.light : 0) | (n.strips > 0 ? BUSY.ground : 0) | (rocks.numbers.build > 1 ? BUSY.rocks : 0) | (havens.numbers.build > 1 ? BUSY.havens : 0)); }
  };
  const go = (): void => { if (!begun) hangar.fill(); begun = true; if (!running && !lost) { before = 0; running = requestAnimationFrame(tick); } };
  const halt = (): void => { cancelAnimationFrame(running); running = 0; };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { halt(); sound.pause(true); }
    else if (begun) { awake = 0; go(); } // time starts again gently, until the hands are back
  });

  return {
    /** Places everything, then gets the graphics card ready behind the loading screen. */
    async ready(report: (share: number) => void = () => {}) {
      frame(0, false);
      report(0.05);
      await rocks.warm(f.x, f.z, course.tables);
      await havens.warm(course.way?.to ?? null, null, stage.origin);
      // (The other aircraft are built on the title, a little in each picture: it would be a second more to wait for each here.)
      report(0.4);
      // The storm once, close enough to need all of it: its first sight must not stutter, and the
      // device is measured with it.
      const cam = stage.camera.position, x = cam.x + stage.origin.x, z = cam.z + stage.origin.z, h = course.run.storm.heading;
      storm.update({ x: x - Math.sin(h) * 90, z: z + Math.cos(h) * 90, heading: h }, 90, 0, x, cam.y, z, stage.origin, seen.t, 0);
      await stage.warm((share) => report(0.4 + 0.6 * share));
    },
    go, halt, frame, input, stage, ui, settings, sound,
    get flight() { return f; },
    get run() { return course.run; },
    course,
    rocks,
    get craft() { return kind; }, hangar,
    /** For checks: looks at another aircraft, as a swipe does. */
    choose: formation.choose,
    cockpit,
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

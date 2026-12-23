// The game's clockwork: hands to flight, flight to picture and sound, sixty times a second.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Controls, World } from "./core/types";
import { createSound, type Around } from "./audio";
import { createFlight, step, type Flight } from "./flight/flight";
import { HERON } from "./flight/spec";
import { newPose, poseWings } from "./flight/wings";
import { createInput } from "./input";
import { createChase } from "./render/camera";
import { createDust } from "./render/dust";
import { createHeron } from "./render/heron";
import { paleAt, sunAt } from "./render/light";
import { createRocks } from "./render/rocks";
import { createStage, type Quality } from "./render/stage";
import { createStorm } from "./render/storm";
import { createTrails } from "./render/trails";
import { autopilot } from "./flight/autopilot";
import { createUi, TESTING } from "./ui";
import { load, save } from "./ui/settings";
import { windAt } from "./world/air";
import { newRun, runStep, type Run } from "./run/run";
import { createLegUi } from "./ui/leg";
import { later, nextStart } from "./world/day";
import { nearest, type Near } from "./world/rocks";
import { lead } from "./world/storm";
import { T } from "./ui/texts";
import { height } from "./world/dunes";

/** The flight moves in steps of this length, however fast the screen is. */
const STEP = 1 / 120;
/** A picture that took longer than this is not caught up with: better a slow moment than a leap. */
const LONGEST = 0.1;
/** Where the first flight begins. */
const START = { x: 1026, z: -1348 };
/** On the title: how far the view is turned away from the sun, and the aircraft from the view (radians). */
const ACROSS = 1.2, ASIDE = -0.75;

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
  const another = (): number => { const h = nextStart(settings.begun, Math.random()); settings.begun = [...settings.begun, h].slice(-4); save(settings); return h; };
  settings.hour = another();
  let world: World = { ground: height, wind: windAt };
  const near: Near = { d: 0, nx: 0, ny: 0, nz: 0, rock: null };
  const asked = TESTING ? new URLSearchParams(location.search).get("quality") : null;
  const stage = createStage(canvas, { quality: asked ? Number(asked) as Quality : undefined, onLost(lost) { ui.lost(lost); sound.pause(true); if (lost) halt(); else { awake = 0; go(); } } });
  const heron = createHeron(), dust = createDust(stage.light), trails = createTrails(stage.light), chase = createChase(), sound = createSound(), input = createInput(canvas), ui = createUi(root, settings), legUi = createLegUi(root); // on top of the marks, which it adds to
  const rocks = createRocks(stage.uniforms, { level: stage.numbers.quality });
  let storm = createStorm(stage.uniforms, { level: stage.numbers.quality });
  stage.scene.add(heron.group, dust.group, trails.mesh, rocks.group, storm.group);
  stage.caster = heron.group;
  heron.group.rotation.order = "YXZ";
  if (matchMedia("(pointer: coarse)").matches) dust.amount = 0.7;

  const begin = (x: number, z: number, heading: number, up: number, t = 0): Flight => {
    const f = createFlight(HERON, { x, z, y: height(x, z) + HERON.stand + up, heading, speed: 40, tuning: settings.tuning });
    f.t = t; f.above = up;
    return f;
  };
  stage.time = settings.hour;
  const sun = new Vector3();
  /** Where the light comes from: the sun, or at night the great moon. */
  const sunward = (): number => { (stage.time > 5.9 && stage.time < 18.1 ? sunAt : paleAt)(stage.time, sun); return Math.atan2(sun.x, -sun.z); };
  let f = begin(START.x, START.z, sunward() + ACROSS + ASIDE, 38), last: Flight = { ...f };
  const seen: Flight = { ...f }, pose = newPose(), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };

  let flying = false, taken = false, since = 0;      // the title is gone; the player holds the stick; for how long
  let owed = 0, awake = 1, fell = -1, fps = 60;      // steps to make up; time runs again after a pause; seconds since a crash
  let titleTime = 0, shown = 0, titleView = sunward() + ACROSS;

  let shownHour = settings.hour;
  const apply = (): void => {
    chase.distance = settings.distance; chase.calm = settings.calm; input.invert = settings.invert;
    sound.on = settings.sound;
    if (settings.hour !== shownHour) stage.time = shownHour = settings.hour; // only when it was moved
    save(settings);
  };
  apply();
  ui.onChange = apply;
  ui.onOpen = () => { settings.hour = shownHour = Math.round(stage.time * 10) / 10; };
  const start = (): void => {
    sound.wake();
    if (flying) return;
    flying = true; since = 0; input.center(); ui.start();
    // The goal that could be seen from the title, unless the wait has led far away from it.
    const far = Math.hypot(run.goal.x - f.x, run.goal.z - f.z);
    setOut(newRun(f, f.heading, 1, undefined, null, 1, far > 7500 && far < 11500 ? run.goal : null));
  };
  ui.onStart = start;
  // Phones only let sound begin when a finger is lifted.
  document.addEventListener("touchend", () => sound.wake(), { passive: true });
  input.onUse = (source) => {
    sound.wake();
    // A key or a gamepad starts the flight and holds the stick at once.
    if (!flying && (source === "keys" || source === "pad")) start();
    if (flying) taken = true;
  };

  chase.reset(f);

  // --- Legs ------------------------------------------------------------------------------------
  let run: Run = newRun(f, f.heading), total = 0, empty = 0, calm = false; // calm: the storm has had its way
  let tables = [run.goal];
  world = run.world;
  function setOut(next: Run): void { run = next; world = run.world; calm = false; tables = run.from ? [run.goal, run.from] : [run.goal]; empty = 0; legUi.hide(); }
  /** The leg is over: count it, show it, and wait for the next beat of the wings. */
  function over(r: Run): void {
    total += r.score.points;
    if (r.end === "landed") { settings.landed = true; titleView = chase.heading + 0.5; }
    settings.record = Math.max(settings.record, Math.round(total)); save(settings);
    setTimeout(() => { if (run === r) legUi.result(r, total, settings.record); }, r.end === "landed" ? 700 : 1500);
  }
  /** Hands empty for a moment, then a beat: on to the next leg, or once more from the start. */
  function waiting(r: Run, dt: number): void {
    empty = input.controls.beat > 0.3 ? (empty > 1 ? -1 : 0) : Math.max(0, empty) + dt;
    if (empty !== -1) return;
    if (r.end === "landed") {
      const turn = Math.sin(r.leg * 2.4) * 0.5, gap = clamp(lead(r.storm, f.x, f.z), 600, 2600);
      setOut(newRun(f, r.storm.heading + turn, r.leg + 1, gap, r.goal, Math.min(1, r.hull + 0.4)));
    } else { total = 0; taken = true; setOut(newRun(f, f.heading)); }
  }

  // --- One step --------------------------------------------------------------------------------
  const auto: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  function oneStep(): void {
    Object.assign(last, f);
    // Between two legs nobody steers: it stands on its table, or flies by itself.
    if (run.end === "landed") hands.x = hands.y = hands.beat = hands.fold = 0;
    else if (taken) Object.assign(hands, input.controls); else Object.assign(hands, autopilot(f, world, auto, nearest));
    if (flying && !run.end) { runStep(run, f, hands, STEP); if (run.end) over(run); }
    else step(f, hands, world, STEP);
    for (const e of f.events) {
      if (flying || e.type === "beat") sound.happen(e);
      if (e.type === "crash") { fell = 0; dust.burst(f.x, f.y, f.z, e.hard); }
      else if (e.type === "scrape") dust.burst(f.x, f.y + 1.5, f.z, e.hard * 0.4);
      else if (e.type === "touch" && e.hard > 1.5) dust.burst(f.x, f.y, f.z, e.hard * 0.6);
    }
    f.events.length = 0;
  }

  /** After a crash: back over the way it came, high enough to look around. */
  function again(): void {
    const s = Math.sin(f.heading), c = Math.cos(f.heading);
    // Not inside a rock, and with room to turn.
    let back = 160;
    while (back < 1200 && nearest(f.x - s * back, height(f.x - s * back, f.z + c * back) + 73, f.z + c * back, near).d < 90) back += 80;
    f = begin(f.x - s * back, f.z + c * back, f.heading, 70, f.t);
    taken = false; // it flies by itself until the next beat, and in peace
    calm = true; world = { ground: run.world.ground, wind: windAt };
    stage.time = settings.hour = shownHour = another();
    last = { ...f };
    chase.reset(f);
  }

  // --- The camera ------------------------------------------------------------------------------
  const eye = new Vector3(), turn = new Quaternion(), titleEye = new Vector3(), titleTurn = new Quaternion(), m = new Matrix4(), up = new Vector3(0, 1, 0), at = new Vector3();
  function placeCamera(dt: number, aspect: number): void {
    chase.update(seen, world, aspect, dt);
    // Never inside a rock.
    if (nearest(chase.x, chase.y, chase.z, near, tables).d < 2.5) { const out = 2.5 - near.d; chase.x += near.nx * out; chase.y += near.ny * out; chase.z += near.nz * out; }
    const cam = stage.camera;
    eye.set(chase.x, chase.y, chase.z);
    cam.rotation.order = "YXZ";
    cam.rotation.set(chase.look + chase.shakeY, -chase.heading + chase.shakeX, -chase.roll + chase.shakeR);
    turn.setFromEuler(cam.rotation);
    let fov = chase.fov;

    // On the title it drifts along beside the aircraft; from there it swings in behind it.
    // After a landing it moves round it slowly in the same way.
    shown = clamp(shown + (run.end === "landed" && fell < 0 ? dt / 2.6 : -dt / 1.4), 0, 1);
    const share = Math.max(flying ? 1 - smooth(0, 1.9, since) : 1, smooth(0, 1, shown));
    if (share > 0) {
      titleTime += dt;
      // Always across the light: it draws the dunes, and the sun never stands behind the name.
      titleView += turnTo(titleView, sunward() + ACROSS) * (1 - Math.exp(-0.25 * dt));
      const view = titleView + 0.2 * Math.sin(titleTime * 0.09), sv = Math.sin(view), cv = Math.cos(view), far = aspect < 1 ? 27 : 19;
      titleEye.set(seen.x - sv * far, seen.y + 5.2 + 1.2 * Math.sin(titleTime * 0.13), seen.z + cv * far);
      titleEye.y = Math.max(titleEye.y, world.ground(titleEye.x, titleEye.z) + 2.5);
      at.set(seen.x, seen.y + (aspect < 1 ? 2.2 : tall < 430 ? 1.5 : 3.1), seen.z); // looks above it, to leave the name some sky
      if (flying && shown > 0) {
        // Beside the plate with the result, or above it on a tall screen.
        const aside = aspect > 1.25 ? 4.6 : 0;
        at.set(seen.x + cv * aside, seen.y - (aspect > 1.25 ? 0 : 5.5), seen.z + sv * aside);
      }
      titleTurn.setFromRotationMatrix(m.lookAt(titleEye, at, up));
      eye.lerp(titleEye, share); turn.slerp(titleTurn, share);
      eye.y = Math.max(eye.y, world.ground(eye.x, eye.z) + 1.4);
      fov = mix(fov, aspect < 1 ? 62 : 50, share);
    }
    stage.begin(eye.x, eye.z);
    cam.position.set(eye.x - stage.origin.x, eye.y, eye.z - stage.origin.z);
    cam.quaternion.copy(turn);
    if (Math.abs(cam.fov - fov) > 0.01) { cam.fov = fov; cam.updateProjectionMatrix(); }
    cam.updateMatrixWorld();
  }

  // --- One picture -----------------------------------------------------------------------------
  let width = 0, tall = 0;
  const goal = new Vector3(), around: Around = { ahead: 1e9, inside: 0, stormSide: 0, table: 1e9, tableSide: 0, flying: false, landed: false, flash: 0, rock: 999, rockSide: 0 };
  let level = stage.numbers.quality;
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
    if (run.end && fell < 0 && since > 1) waiting(run, dt);
    if (fell >= 0) {
      const before = fell;
      fell += dt;
      if (before < 1.05 && fell >= 1.05) again();
      ui.veil(smooth(0.62, 1.0, fell) * (1 - smooth(1.1, 1.75, fell)));
      if (fell > 1.75) fell = -1;
    }
    if (flying) stage.time = later(stage.time, dt);
    ui.ink(stage.time > 6.4 && stage.time < 17.9 && storm.gloom < 0.42);
    chase.storm = flying && !run.end ? run.inside : 0;
    owed += dt;
    while (owed >= STEP) { oneStep(); owed -= STEP; }

    const k = owed / STEP;
    Object.assign(seen, f);
    if (!f.crashed) for (const key of SMOOTH) seen[key] = mix(last[key], f[key], k);
    if (dt > 0) poseWings(seen, hands, pose, dt);

    placeCamera(dt, w / h);
    // The body rides on its own wingbeats.
    const heave = Math.sin(seen.phase * 2 * Math.PI) * seen.power;
    heron.group.position.set(seen.x - stage.origin.x, seen.y - 0.14 * heave, seen.z - stage.origin.z);
    heron.group.rotation.set(seen.pitch + 0.02 * heave, -seen.heading, -seen.roll);
    heron.update(pose, seen.speed, seen.t, dt);
    if (stage.numbers.quality !== level) {
      rocks.setLevel(level = stage.numbers.quality);
      stage.scene.remove(storm.group); storm.dispose();
      storm = createStorm(stage.uniforms, { level }); stage.scene.add(storm.group);
    }
    stage.tables = tables;
    const cam = stage.camera.position;
    storm.update(flying && !calm ? run.storm : null, run.ahead, run.inside, cam.x + stage.origin.x, cam.y, cam.z + stage.origin.z, stage.origin, seen.t, dt);
    // The feeling of the moment: rushing in a dive, hot ground at noon, dust near the storm.
    const mood = stage.mood, speed = Math.hypot(seen.vx, seen.vy, seen.vz), high = smooth(0.25, 0.6, Math.sin((stage.time - 6) / 12 * Math.PI));
    mood.rush += ((settings.calm || !flying || seen.crashed ? 0 : smooth(58, 112, speed)) - mood.rush) * (1 - Math.exp(-3 * dt));
    mood.heat = 0.35 * high + 0.65 * high * high; mood.time = seen.t;
    mood.dust = flying && !calm && !run.end ? Math.max(0.25 * smooth(2500, 300, run.ahead), run.inside) : 0;
    stage.dim.sun = storm.sun; stage.dim.sky = 1 - storm.gloom;
    rocks.update(seen.x, seen.z, stage.origin, tables, seen.t, dt);
    heron.group.updateMatrixWorld();
    if (dt > 0) trails.update(seen, heron.tips, heron.group, stage.origin, stage.dim, seen.t);
    dust.update(seen, heron.tips, world, stage, seen.t, dt);
    sound.pause(still || !flying);
    const storms = flying && !calm, cs = Math.cos(seen.heading), ss = Math.sin(seen.heading), tx = run.goal.x - seen.x, tz = run.goal.z - seen.z, from = run.storm.heading;
    around.ahead = storms ? run.ahead : 1e9; around.inside = storms && !run.end ? run.inside : 0;
    around.stormSide = Math.cos(from) * ss - Math.sin(from) * cs; // it stands where it comes from
    around.table = Math.hypot(tx, tz, seen.y - run.goal.top); around.tableSide = (tx * cs + tz * ss) / Math.max(20, Math.hypot(tx, tz));
    around.flying = flying; around.landed = run.end === "landed"; around.flash = storms ? (storm as { flash?: number }).flash ?? 0 : 0;
    around.rock = run.end ? 999 : run.rock; around.rockSide = run.rockSide;
    sound.update(seen, dt, around);
    if (flying) {
      goal.set(run.goal.x - stage.origin.x, run.goal.top + 14, run.goal.z - stage.origin.z).applyMatrix4(stage.camera.matrixWorldInverse);
      const front = goal.z < 0;
      goal.applyMatrix4(stage.camera.projectionMatrix);
      legUi.frame(run, goal.x * 0.5 + 0.5, 0.5 - goal.y * 0.5, front);
    }
    ui.frame(seen, input, dt || real, still ? facts() : "", flying && !run.end && !settings.landed && run.left < 1100 ? T.hintLand : "");
    if (draw) stage.draw(seen.t, dt);
  }
  function facts(): string {
    const n = stage.numbers;
    return Math.round(fps) + " fps, " + n.width + " × " + n.height + ", " + n.work.toFixed(1) + " ms, level " + n.quality;
  }

  // --- The clock -------------------------------------------------------------------------------
  let before = 0, running = 0;
  const tick = (now: number): void => {
    running = requestAnimationFrame(tick);
    const real = before ? (now - before) / 1000 : 0;
    before = now;
    frame(Math.min(real, 1));
  };
  const go = (): void => { if (!running) { before = 0; running = requestAnimationFrame(tick); } };
  const halt = (): void => { cancelAnimationFrame(running); running = 0; };
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) { halt(); sound.pause(true); }
    else { awake = 0; go(); } // time starts again gently, until the hands are back
  });

  return {
    /** Places everything, then gets the graphics card ready behind the loading screen. */
    async ready(report: (share: number) => void = () => {}) {
      frame(0, false);
      report(0.05);
      await rocks.warm(f.x, f.z, tables);
      report(0.4);
      // The storm once, close enough to need all of it: its first sight must not stutter, and the
      // device is measured with it.
      const cam = stage.camera.position, x = cam.x + stage.origin.x, z = cam.z + stage.origin.z, h = run.storm.heading;
      storm.update({ x: x - Math.sin(h) * 90, z: z + Math.cos(h) * 90, heading: h }, 90, 0, x, cam.y, z, stage.origin, seen.t, 0);
      await stage.warm((share) => report(0.4 + 0.6 * share));
    },
    go, halt, frame, input, stage, ui, settings, sound,
    get flight() { return f; },
    get run() { return run; },
    rocks,
    /** For checks: moves on by some seconds without drawing every picture. */
    skip(seconds: number, held?: Partial<Controls>) {
      for (let i = 0; i < seconds * 60; i++) {
        if (held) { taken = flying = true; since += 1 / 60; Object.assign(input.controls, { x: 0, y: 0, beat: 0, fold: 0 }, held); }
        oneStep(); oneStep();
        Object.assign(seen, f);
        poseWings(seen, hands, pose, 1 / 60);
        chase.update(seen, world, (width || 16) / (tall || 9), 1 / 60);
      }
    },
    get sunward() { return sunward(); },
    place(x: number, z: number, heading: number, high: number) { f = begin(x, z, heading, high, f.t); last = { ...f }; chase.reset(f); },
  };
}

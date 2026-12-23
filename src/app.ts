// The game's clockwork: hands to flight, flight to picture and sound, sixty times a second.
import { Matrix4, Quaternion, Vector3 } from "three";
import type { Controls, World } from "./core/types";
import { createSound } from "./audio";
import { createFlight, step, type Flight } from "./flight/flight";
import { HERON } from "./flight/spec";
import { newPose, poseWings } from "./flight/wings";
import { createInput } from "./input";
import { createChase } from "./render/camera";
import { createDust } from "./render/dust";
import { createHeron } from "./render/heron";
import { sunAt } from "./render/light";
import { createStage, type Quality } from "./render/stage";
import { autopilot } from "./flight/autopilot";
import { createUi, TESTING } from "./ui";
import { load, save } from "./ui/settings";
import { windAt } from "./world/air";
import { later } from "./world/day";
import { height } from "./world/dunes";

/** The flight moves in steps of this length, however fast the screen is. */
const STEP = 1 / 120;
/** A picture that took longer than this is not caught up with: better a slow moment than a leap. */
const LONGEST = 0.1;
/** Where the first flight begins. */
const START = { x: -3000, z: 5200 };
/** On the title: how far the view is turned away from the sun, and the aircraft from the view (radians). */
const ACROSS = 1.95, ASIDE = 0.75;

const clamp = (v: number, a: number, b: number): number => v < a ? a : v > b ? b : v;
const smooth = (a: number, b: number, x: number): number => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The shorter way round from one direction to another. */
const turnTo = (from: number, to: number): number => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/** What moves smoothly between two steps of the flight. */
const SMOOTH = ["t", "x", "y", "z", "vx", "vy", "vz", "heading", "pitch", "roll", "headingRate", "rollRate", "speed", "above", "load"] as const;

export function createApp(canvas: HTMLCanvasElement, root: HTMLElement) {
  const settings = load();
  const world: World = { ground: height, wind: windAt };
  const asked = TESTING ? new URLSearchParams(location.search).get("quality") : null;
  const stage = createStage(canvas, { quality: asked ? Number(asked) as Quality : undefined, onLost(lost) { ui.lost(lost); sound.pause(true); if (lost) halt(); else { awake = 0; go(); } } });
  const heron = createHeron(), dust = createDust(stage.light), chase = createChase(), sound = createSound(), input = createInput(canvas), ui = createUi(root, settings);
  stage.scene.add(heron.group, dust.group);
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
  const sunward = (): number => { sunAt(stage.time, sun); return Math.atan2(sun.x, -sun.z); };
  let f = begin(START.x, START.z, sunward() + ACROSS + ASIDE, 38), last: Flight = { ...f };
  const seen: Flight = { ...f }, pose = newPose(), hands: Controls = { x: 0, y: 0, beat: 0, fold: 0 };

  let flying = false, taken = false, since = 0;      // the title is gone; the player holds the stick; for how long
  let owed = 0, awake = 1, fell = -1, fps = 60;      // steps to make up; time runs again after a pause; seconds since a crash
  let titleTime = 0, titleView = sunward() + ACROSS;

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
  };
  ui.onStart = start;
  input.onUse = (source) => {
    sound.wake();
    // A key or a gamepad starts the flight and holds the stick at once.
    if (!flying && (source === "keys" || source === "pad")) start();
    if (flying) taken = true;
  };

  chase.reset(f);

  // --- One step --------------------------------------------------------------------------------
  const auto: Controls = { x: 0, y: 0, beat: 0, fold: 0 };
  function oneStep(): void {
    Object.assign(last, f);
    if (taken) Object.assign(hands, input.controls); else Object.assign(hands, autopilot(f, world, auto));
    step(f, hands, world, STEP);
    for (const e of f.events) {
      if (flying || e.type === "beat") sound.happen(e);
      if (e.type === "crash") { fell = 0; dust.burst(f.x, f.y, f.z, e.hard); }
      else if (e.type === "touch" && e.hard > 1.5) dust.burst(f.x, f.y, f.z, e.hard * 0.6);
    }
    f.events.length = 0;
  }

  /** After a crash: back over the way it came, high enough to look around. */
  function again(): void {
    const s = Math.sin(f.heading), c = Math.cos(f.heading);
    f = begin(f.x - s * 160, f.z + c * 160, f.heading, 70, f.t);
    last = { ...f };
    chase.reset(f);
  }

  // --- The camera ------------------------------------------------------------------------------
  const eye = new Vector3(), turn = new Quaternion(), titleEye = new Vector3(), titleTurn = new Quaternion(), m = new Matrix4(), up = new Vector3(0, 1, 0), at = new Vector3();
  function placeCamera(dt: number, aspect: number): void {
    chase.update(seen, world, aspect, dt);
    const cam = stage.camera;
    eye.set(chase.x, chase.y, chase.z);
    cam.rotation.order = "YXZ";
    cam.rotation.set(chase.look + chase.shakeY, -chase.heading + chase.shakeX, -chase.roll + chase.shakeR);
    turn.setFromEuler(cam.rotation);
    let fov = chase.fov;

    // On the title it drifts along beside the aircraft; from there it swings in behind it.
    const share = flying ? 1 - smooth(0, 1.9, since) : 1;
    if (share > 0) {
      titleTime += dt;
      // Always across the light: it draws the dunes, and the sun never stands behind the name.
      titleView += turnTo(titleView, sunward() + ACROSS) * (1 - Math.exp(-0.25 * dt));
      const view = titleView + 0.2 * Math.sin(titleTime * 0.09), sv = Math.sin(view), cv = Math.cos(view), far = aspect < 1 ? 27 : 19;
      titleEye.set(seen.x - sv * far, seen.y + 5.2 + 1.2 * Math.sin(titleTime * 0.13), seen.z + cv * far);
      titleEye.y = Math.max(titleEye.y, height(titleEye.x, titleEye.z) + 2.5);
      at.set(seen.x, seen.y + (aspect < 1 ? 2.2 : tall < 430 ? 1.5 : 3.1), seen.z); // looks above it, to leave the name some sky
      titleTurn.setFromRotationMatrix(m.lookAt(titleEye, at, up));
      eye.lerp(titleEye, share); turn.slerp(titleTurn, share);
      eye.y = Math.max(eye.y, height(eye.x, eye.z) + 1.4);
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
    if (fell >= 0) {
      const before = fell;
      fell += dt;
      if (before < 1.05 && fell >= 1.05) again();
      ui.veil(smooth(0.62, 1.0, fell) * (1 - smooth(1.1, 1.75, fell)));
      if (fell > 1.75) fell = -1;
    }
    stage.time = later(stage.time, dt);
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
    dust.update(seen, heron.tips, world, stage, seen.t, dt);
    sound.pause(still || !flying);
    sound.update(seen, dt);
    ui.frame(seen, input, dt || real, still ? facts() : "");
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
    async ready() { frame(0, false); await stage.warm(); },
    go, halt, frame, input, stage, ui, settings, sound,
    get flight() { return f; },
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

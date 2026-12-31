// A stand for the aircraft: neutral evening light, any pose, any camera, several pictures on a sheet.
//
// ?craft=swift chooses one, ?turn=1 turns it round slowly, ?beat=1 lets it fly on the spot, ?hang=1 lets the Kestrel stand still in the air, ?cargo=heavy loads it,
// ?sail=heron-storm puts another sail on it,
// ?torn=1 breaks it at all five places (0.3: half mended, 0: mended), ?empty=1 opens the glass and takes the pilot out.
// A shot with `second` has the second seat out: second: { out: 1, taken: true }; with `yaw` and `pitch` (degrees) it is seen from the eyes of
// somebody who sits there and turns the head so far to their right and up; with `sore: 2` they look at that place, which is torn then.
// A shot with `pet` has the animal on board, as it says: pet: { mood: 0.5, warns: false, kicks: 0, side: 1 }.
// A shot with `seat` is taken from its cabin, whose instruments then show what stands in it: seat: { speed: 45, high: 30 }
// (once `await window.cabin()` has built that).
// From the address: ?pose={"fold":0.4}&cam={"az":20,"el":12,"dist":16}&mode=full&w=1280&h=720
// or from a script: await window.shoot([{ pose, cam, mode, t, speed }], columns, width, height)
import {
  ACESFilmicToneMapping, BackSide, Color, DirectionalLight, Mesh, MeshBasicMaterial, MeshStandardMaterial, PCFShadowMap,
  PerspectiveCamera, PlaneGeometry, PMREMGenerator, Scene, ShaderMaterial, SphereGeometry, Vector3, WebGLRenderer,
} from "three";
import type { Pose, WingSide } from "../src/core/types";
import { createFlight, type Flight } from "../src/flight/flight";
import { RAIDER, SPECS, type Spec } from "../src/flight/spec";
import { newPose, poseWings } from "../src/flight/wings";
import type { CargoKind } from "../src/run/journey";
import { CABINS } from "../src/render/cabin";
import { lettersReady } from "../src/render/cabin/faces";
import { makeCabin, type Cabin, type Readings } from "../src/render/cabin/kit";
import { bringCraft, createCraft, timeCraft, type Berth, type Craft, type Model as Kind, type PetState, type SailId } from "../src/render/craft";

export interface Cam { az?: number; el?: number; dist?: number; fov?: number; at?: [number, number, number]; sun?: [number, number]; roll?: number }
export interface Shot { /** The animal in its basket, two seconds long like this. */ pet?: PetState; pose?: Partial<WingSide> & Partial<Pose>; cam?: Cam; mode?: "full" | "shape" | "clay"; t?: number; speed?: number; ground?: number; live?: Ride; lead?: number; seat?: Partial<Omit<Readings, "pull">> & { pull?: [number, number, number]; lookX?: number; lookY?: number; /** Leaning out over the edge, -1 to 1. */ leans?: number; fov?: number }; second?: { out?: number; taken?: boolean; yaw?: number; pitch?: number; fov?: number; sore?: number } }

const canvas = document.getElementById("view") as HTMLCanvasElement;
const renderer = new WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
renderer.toneMapping = ACESFilmicToneMapping;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = PCFShadowMap;
renderer.autoClear = false;

const skyShader = {
  side: BackSide, depthWrite: false,
  uniforms: { sun: { value: new Vector3() } },
  vertexShader: "varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }",
  fragmentShader: `varying vec3 d; uniform vec3 sun;
    void main(){
      vec3 v = normalize(d); float h = v.y;
      vec3 sky = mix(vec3(0.92, 0.72, 0.50), vec3(0.20, 0.34, 0.58), pow(clamp(h, 0.0, 1.0), 0.45));
      vec3 sand = mix(vec3(0.78, 0.55, 0.34), vec3(0.50, 0.32, 0.18), clamp(-h * 1.6, 0.0, 1.0));
      float s = max(dot(v, sun), 0.0);
      vec3 c = mix(sand, sky, smoothstep(-0.02, 0.02, h)) + vec3(1.0, 0.72, 0.42) * (pow(s, 12.0) * 0.5 + pow(s, 900.0) * 40.0) * step(-0.02, h);
      gl_FragColor = vec4(c, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
};
const scene = new Scene();
const sky = new Mesh(new SphereGeometry(400, 48, 32), new ShaderMaterial(skyShader));
scene.add(sky);
const ground = new Mesh(new PlaneGeometry(800, 800), new MeshStandardMaterial({ color: 0xc79a66, roughness: 1 }));
ground.rotation.x = -Math.PI / 2;
ground.receiveShadow = true;
scene.add(ground);
const sun = new DirectionalLight(new Color(1, 0.8, 0.56), 5.2);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.normalBias = 0.03; sun.shadow.bias = -0.0004;
Object.assign(sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, near: 1, far: 80 });
scene.add(sun, sun.target);

const specOf = (k: Kind): Spec => k === "raider" ? RAIDER : SPECS[k];
const asked = new URLSearchParams(location.search);
/** The sail it wears (see render/craft/sails.ts), or the cloth it was built with. */
const wears = asked.get("sail") as SailId | null;
let kind = (asked.get("craft") ?? "heron") as Kind, buildMs = 0, heron: Craft;
/** Puts another aircraft on the stand. */
function craft(next: Kind, cargo: CargoKind | null = null, level = 2): void {
  const t0 = performance.now(), old = heron as Craft | undefined;
  heron = createCraft(kind = next, { level, sail: wears });
  buildMs = performance.now() - t0;
  heron.cargo(cargo);
  scene.add(heron.group);
  if (old) { scene.remove(old.group); old.dispose(); }
  ride.f = null;
}
const camera = new PerspectiveCamera(50, 1, 0.1, 1000);
const pmrem = new PMREMGenerator(renderer);
const black = new MeshBasicMaterial({ color: 0x000000, side: 2, toneMapped: false });
const clay = new MeshStandardMaterial({ color: 0xb0aca6, roughness: 0.8, side: 2, vertexColors: false });

let sunKey = "";
function light(az: number, el: number): void {
  const key = az + "/" + el;
  if (key === sunKey) return;
  sunKey = key;
  const a = az * Math.PI / 180, e = el * Math.PI / 180;
  const d = new Vector3(Math.sin(a) * Math.cos(e), Math.sin(e), -Math.cos(a) * Math.cos(e));
  sun.position.copy(d).multiplyScalar(40);
  (sky.material as ShaderMaterial).uniforms.sun.value.copy(d);
  const s = new Scene(), dome = new Mesh(sky.geometry, sky.material);
  s.add(dome);
  scene.environment?.dispose();
  scene.environment = pmrem.fromScene(s, 0.02, 1, 900).texture;
  scene.environmentIntensity = 0.75;
}

const base: WingSide = { flap: 0.06, sweep: 0, twist: 0, fold: 0, hand: 0.1, billow: 0.5 };
export function pose(p: Shot["pose"] = {}): Pose {
  const w: WingSide = { ...base };
  for (const k of Object.keys(base) as (keyof WingSide)[]) if (p[k] !== undefined) w[k] = p[k] as number;
  return {
    left: { ...w, ...p.left }, right: { ...w, ...p.right },
    tailSpread: p.tailSpread ?? 0.35, tailPitch: p.tailPitch ?? 0.04, tailRoll: p.tailRoll ?? 0, legs: p.legs ?? 0,
    phase: p.phase ?? 0, power: p.power ?? 0, shiver: p.shiver ?? 0, strain: p.strain ?? 0,
    headYaw: p.headYaw ?? 0, headPitch: p.headPitch ?? 0, headRoll: p.headRoll ?? 0, stand: p.stand ?? (p.legs ?? 0),
  };
}

let seat: { kind: Kind; cabin: Cabin } | null = null;
async function cabin(): Promise<object> {
  await lettersReady();
  if (seat) { heron.group.remove(seat.cabin.group); seat.cabin.dispose(); }
  const parts = makeCabin(CABINS[kind as "heron"]!), took: number[] = [];
  for (;;) { const from = performance.now(), step = parts.next(); took.push(performance.now() - from); if (step.done) { seat = { kind, cabin: step.value }; break; } }
  return { triangles: seat.cabin.triangles, all: Math.round(took.reduce((a, b) => a + b)), longest: Math.round(Math.max(...took)), steps: took.length };
}
/** The same as src/cockpit.ts does it, without what the flight does to the head. */
function sit(s: NonNullable<Shot["seat"]>, aspect: number): void {
  const { cabin: c } = seat!, r: Readings = { speed: 45, high: 60, strain: 0.2, seized: false, ahead: 1400, inside: 0, goal: 0.3, way: 3000, lock: 0, darts: 2, x: 0, y: 0, beat: 0, fold: 0, power: 0, phase: 0, dark: 0, tremble: 0.1, t: 1.3, ...s, pull: new Vector3(...(s.pull ?? [0, -1, 0])) };
  heron.group.add(c.group); heron.inside(true, c.apart); c.group.position.set(...c.at);
  for (let i = 0; i < 240; i++) { r.t += 1 / 60; c.update(r, 1 / 60); }
  camera.position.set(c.at[0] + 0.20 * (s.leans ?? 0), c.at[1] + 0.17 * Math.abs(s.leans ?? 0), c.at[2]); camera.up.set(0, 1, 0); camera.rotation.set(c.look + (s.lookY ?? 0), -(s.lookX ?? 0), 0, "YXZ");
  camera.near = 0.04; camera.fov = s.fov ?? Math.max(60, 2 * Math.atan(0.56 / aspect) * 180 / Math.PI); camera.aspect = aspect; camera.updateProjectionMatrix();
}

const berth: Berth = { hip: new Vector3(), eye: new Vector3(), boots: [new Vector3(), new Vector3()], grips: [new Vector3(), new Vector3()], lean: 0 };
/** From the second seat. */
function behind(s: NonNullable<Shot["second"]>, aspect: number): void {
  heron.berth!(berth); heron.group.updateMatrixWorld();
  const eye = heron.group.localToWorld(berth.eye.clone()), a = (s.yaw ?? 0) * Math.PI / 180, b = (s.pitch ?? 0) * Math.PI / 180, to = new Vector3(-Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)), spot = { x: 0, y: 0, z: 0, nx: 0, ny: 0, nz: 0 };
  camera.position.copy(eye); camera.up.set(0, 1, 0).transformDirection(heron.group.matrixWorld);
  if (s.sore !== undefined) { heron.sore(s.sore, spot); camera.lookAt(spot.x, spot.y, spot.z); } else camera.lookAt(heron.group.localToWorld(to.add(berth.eye)));
  camera.near = 0.4; camera.fov = s.fov ?? 62; camera.aspect = aspect; camera.updateProjectionMatrix();
}

function one(shot: Shot, x: number, y: number, w: number, h: number): void {
  const c = shot.cam ?? {}, mode = shot.mode ?? "full";
  const a = (c.az ?? 0) * Math.PI / 180, e = (c.el ?? 12) * Math.PI / 180, d = c.dist ?? 16, at = c.at ?? [0, 0, 0.6];
  // az 0 looks from behind, 90 from the right, 180 from in front.
  camera.position.set(at[0] + Math.sin(a) * Math.cos(e) * d, at[1] + Math.sin(e) * d, at[2] + Math.cos(a) * Math.cos(e) * d);
  camera.up.set(0, Math.abs(e) > 1.5 ? 0 : 1, Math.abs(e) > 1.5 ? -1 : 0);
  camera.lookAt(at[0], at[1], at[2]);
  camera.fov = c.fov ?? 50; camera.aspect = w / h; camera.updateProjectionMatrix();
  light(...(c.sun ?? [-125, 24]));
  ground.position.y = shot.ground ?? -14;
  if (shot.seat && seat?.kind === kind) sit(shot.seat, w / h);
  // Springs need a moment to come to rest in a new pose.
  const held = pose(shot.pose);
  heron.seat?.(shot.second?.out ?? 0, shot.second?.taken);
  if (shot.second?.sore !== undefined) heron.harm(shot.second.sore, 1);
  heron.group.position.set(0, 0, 0); heron.group.rotation.set(0, 0, 0);
  if (shot.live) live(shot.live, shot.lead ?? 0); else for (let i = 0; i < 90; i++) heron.update(held, shot.speed ?? 38, shot.t ?? 1.3, 1 / 60);
  heron.group.updateMatrixWorld(); if (shot.pet) for (let i = 0; i < 120; i++) heron.pet?.({ ...shot.pet, kicks: i > 112 ? shot.pet.kicks : 0 }, (shot.t ?? 1.3) + i / 60, 1 / 60); else heron.pet?.(null, 0, 0);
  if (shot.second && (shot.second.yaw !== undefined || shot.second.sore !== undefined)) behind(shot.second, w / h);
  sky.visible = ground.visible = mode !== "shape";
  scene.overrideMaterial = null;
  const kept = heron.group.children.map((m) => (m as Mesh).material);
  if (mode !== "full") heron.group.children.forEach((m, i) => { (m as Mesh).material = mode === "shape" ? black : i === 2 ? kept[2] : clay; });
  renderer.setViewport(x, y, w, h); renderer.setScissor(x, y, w, h); renderer.setScissorTest(true);
  renderer.setClearColor(0xffffff, 1);
  renderer.clear();
  renderer.render(scene, camera);
  camera.near = 0.1; if (shot.second?.sore !== undefined) heron.harm(shot.second.sore, -1);
  if (shot.seat && seat) { heron.inside(false); heron.group.remove(seat.cabin.group); } else heron.group.children.forEach((m, i) => { (m as Mesh).material = kept[i]; });
}

function shoot(shots: Shot[], columns = 1, width = 1280, height = 720): object {
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  const rows = Math.ceil(shots.length / columns), w = Math.floor(width / columns), h = Math.floor(height / rows);
  let calls = 0, triangles = 0;
  shots.forEach((s, i) => {
    one(s, (i % columns) * w, height - h - Math.floor(i / columns) * h, w - 2, h - 2);
    calls = renderer.info.render.calls; triangles = renderer.info.render.triangles;
  });
  return { calls, triangles, buildMs };
}

/** Milliseconds for one update, after the engine has warmed up. */
function measure(n = 2000): number {
  const p = pose();
  let start = 0;
  for (let i = 0; i < n * 2; i++) {
    if (i === n) start = performance.now();
    p.right.flap = p.left.flap = Math.sin(i * 0.1) * 0.6; p.right.fold = p.left.fold = 0.2 + 0.2 * Math.cos(i * 0.1);
    heron.update(p, 40, i / 60, 1 / 60);
  }
  return (performance.now() - start) / n;
}

/** One picture in the real landscape, once it exists: returns it as a data address. */
interface Scenery { hour?: number; heading?: number; x?: number; z?: number; up?: number; roll?: number; pitch?: number; back?: number; high?: number; side?: number; look?: number; fov?: number; w?: number; h?: number; quality?: 0 | 1 | 2; lamp?: number; broken?: -1 | 0 | 1 }
let land: { stage: import("../src/render/stage").LandscapeStage; bird: Craft; kind: Kind; canvas: HTMLCanvasElement; seen?: string } | null = null;
async function staged(shot: Shot & { land?: Scenery }): Promise<string> {
  const l = shot.land ?? {}, { height } = await import("../src/world/dunes");
  if (land && land.kind !== kind) {
    land.stage.scene.remove(land.bird.group); land.bird.dispose();
    land.bird = createCraft(land.kind = kind, { sail: wears }); land.stage.scene.add(land.bird.group); land.stage.caster = land.bird.group;
  }
  if (!land) {
    const c = document.createElement("canvas");
    document.body.append(c);
    const { createStage } = await import("../src/render/stage");
    const stage = createStage(c, { quality: l.quality ?? 1, pace: false }), bird = createCraft(kind, { sail: wears });
    stage.scene.add(bird.group);
    stage.caster = bird.group;
    land = { stage, bird, canvas: c, kind };
  }
  const fresh = land.seen !== `${l.x} ${l.z}`;
  land.seen = `${l.x} ${l.z}`;
  const { stage, bird, canvas: c } = land, a = (l.heading ?? 0) * Math.PI / 180, x = l.x ?? 300, z = l.z ?? 200;
  stage.time = l.hour ?? 7.2;
  stage.camera.fov = l.fov ?? 62;
  stage.resize(l.w ?? 1280, l.h ?? 720);
  const y = height(x, z) + (l.up ?? 40), back = l.back ?? 15, high = l.high ?? 3.1, side = l.side ?? 0;
  for (let i = 0; i < (fresh ? 14 : 4); i++) {
    const cx = x - Math.sin(a) * back + Math.cos(a) * side, cz = z + Math.cos(a) * back + Math.sin(a) * side;
    stage.begin(cx, cz);
    bird.group.position.set(x - stage.origin.x, y, z - stage.origin.z);
    bird.group.rotation.set((l.pitch ?? 0) * Math.PI / 180, -a, -(l.roll ?? 0) * Math.PI / 180, "YXZ");
    bird.setLamp?.(l.lamp ?? 0); if (l.broken !== undefined && i === 0) bird.broken?.(l.broken);
    if (l.broken) for (let k = 0; k < 40; k++) bird.update(pose(shot.pose), shot.speed ?? 38, 1.3 + k / 60, 1 / 60);
    bird.update(pose(shot.pose), shot.speed ?? 38, shot.t ?? 1.3, 1 / 60);
    stage.camera.position.set(cx - stage.origin.x, y + high, cz - stage.origin.z);
    stage.camera.lookAt(x - stage.origin.x, y + (l.look ?? 0.6), z - stage.origin.z);
    stage.draw(10 + i / 60, 1 / 60);
  }
  return c.toDataURL("image/png");
}

/** What the flight code asks for in steady flight, moved on for some seconds; for looking at living movement. */
interface Ride { fps?: number; beat?: number; hz?: number; speed?: number; x?: number; y?: number; roll?: number; turn?: number; fold?: number; stalled?: number; above?: number; onSand?: boolean; load?: number; hang?: number; pitch?: number }
const ride = { f: null as Flight | null, pose: newPose(), t: 0, phase: 0 };
function live(r: Ride, seconds: number): void {
  const dt = 1 / (r.fps ?? 60), f = ride.f ??= createFlight(specOf(kind), { x: 0, z: 0, y: 200, heading: 0, speed: 40 });
  for (let i = 0; i < Math.round(seconds / dt); i++) {
    ride.t += dt; ride.phase = r.beat ? (ride.phase + (r.hz ?? 2.4) * dt) % 1 : 0;
    const p = ride.phase, w = r.beat ?? 0;
    Object.assign(f, { t: ride.t, phase: p, power: w, speed: r.speed ?? 40, fold: r.fold ?? 0, stalled: r.stalled ?? 0, above: r.above ?? 60, onSand: r.onSand ?? false, rest: r.onSand ? ride.t : 0, hang: r.hang ?? 0, pitch: r.pitch ?? 0,
      load: r.load ?? 1 + w * (p < 0.5 ? 2.2 : -0.6) * Math.abs(Math.sin(p * 2 * Math.PI)) });
    f.roll += ((r.roll ?? 0) - f.roll) * (1 - Math.exp(-2.2 * dt)); f.rollRate = ((r.roll ?? 0) - f.roll) * 2.2; f.headingRate = r.turn ?? f.roll * 0.5;
    poseWings(f, { x: r.x ?? 0, y: r.y ?? 0, beat: w, fold: r.fold ?? 0 }, ride.pose, dt);
    heron.update(ride.pose, r.speed ?? 40, ride.t, dt);
    const heave = Math.sin(p * 2 * Math.PI) * w * (1 - 0.93 * (r.hang ?? 0));
    heron.group.position.y = -0.14 * heave; heron.group.rotation.set(0.02 * heave + (r.pitch ?? 0), 0, -f.roll, "YXZ");
  }
}

const q = asked;
const read = <T>(k: string): T | undefined => (q.has(k) ? JSON.parse(q.get(k) as string) as T : undefined);
craft(kind, asked.get("cargo") as CargoKind | null);
if (asked.has("torn")) heron!.sores.forEach((_, i) => { heron.harm(i, 1); heron.harm(i, Number(asked.get("torn"))); });
if (asked.has("empty")) heron!.vacant(true);
Object.assign(window, { live, cabin, shoot, staged, measure, craft, times: timeCraft, bring: (k: Kind) => bringCraft(k, renderer).ready });
Object.defineProperty(window, "heron", { get: () => heron }); Object.defineProperty(window, "__bird", { get: () => land?.bird });
shoot([{ pose: read("pose"), cam: read("cam"), mode: (q.get("mode") as Shot["mode"]) ?? "full", t: read("t"), ground: read("ground") }], 1, Number(q.get("w") ?? 960), Number(q.get("h") ?? 540));
if (asked.has("turn") || asked.has("beat")) {
  const w = innerWidth, h = innerHeight, at = Number(asked.get("az") ?? 0), speed = Number(asked.get("speed") ?? 40), spin = Number(asked.get("turn") ?? 0);
  let last = performance.now(), az = at;
  const tick = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; az += spin * 20 * dt;
    shoot([{ live: { beat: Number(asked.get("beat") ?? 0), hz: asked.has("hang") ? specOf(kind).hangs?.rate : specOf(kind).rateFull, hang: Number(asked.get("hang") ?? 0), pitch: 0.2 * Number(asked.get("hang") ?? 0), speed: asked.has("hang") ? 1 : speed, fold: Number(asked.get("fold") ?? 0), roll: Number(asked.get("roll") ?? 0), fps: 1 / Math.max(0.004, dt) }, lead: Math.max(0.004, dt), cam: { az, el: Number(asked.get("el") ?? 15), dist: Number(asked.get("dist") ?? 1.3 * specOf(kind).span) } }], 1, w, h);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
}
Object.assign(window, { __ready: true });

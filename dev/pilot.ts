// A page for looking at the pilots as others see them, on real sand in the real light. From the address:
//   hour, quality     as in foot.ts        x, z   where they stand
//   (nothing else)    one of them walks round; keys: 1 to 8 what it does, W to walk, Shift to run, the mouse (held down) goes round it
//   wanderer          not a pilot but somebody who goes on foot, with a hood and a stick
//   bench             draws nothing by itself: `shot({ ... })` from outside takes one picture after the other (see Shot)
import { AdditiveBlending, RingGeometry, GLSL3, Mesh, ShaderMaterial, Vector3, Vector4 } from "three";
import { bringCraft, createCraft, type Craft } from "../src/render/craft";
import type { Deed, Pilots, PilotPose, Shown } from "../src/render/pilot";
import { PLACE_GLSL } from "../src/render/scatter/lit.glsl";
import { createStage, type Quality } from "../src/render/stage";
import { createTracks } from "../src/render/tracks";
import { newWalker, walk, type Legs, type Walker } from "../src/walk/walker";
import { height, WIND } from "../src/world/dunes";

const q = new URLSearchParams(location.search), DEG = Math.PI / 180, num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, stage = createStage(canvas, { quality: num("quality", 2) as Quality, pace: false, time: num("hour", 16.2) });
const sand = ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, world = { ground: height }, tracks = createTracks(sand);
stage.scene.add(tracks.group);
/** One light, one dark, one warm, one cold. */
export const COLOURS = [0xe8dcc0, 0x23263a, 0xc2472a, 0x3f8f9c] as const;

// Only for this page: red light on the sand round a flare, so that nobody stands in the dark with a light in the hand. (The flares themselves are made elsewhere.)
const glow = { value: new Vector4() }, pool = new Mesh(new RingGeometry(0.01, 24, 40, 24), new ShaderMaterial({
  glslVersion: GLSL3, uniforms: { ...sand, uGlow: glow }, transparent: true, depthWrite: false, blending: AdditiveBlending, side: 2,
  vertexShader: PLACE_GLSL + "uniform vec4 uGlow; out vec3 vPos; void main() { vec2 q = uGlow.xz + position.xy * dot(position.xy, position.xy) / 576.0; vPos = vec3(q.x, sandAt(q), q.y); gl_Position = onGround(vPos); }",
  fragmentShader: "uniform vec4 uGlow; in vec3 vPos; out vec4 o; void main() { vec3 l = uGlow.xyz - vPos; float d2 = dot(l, l), r = length(l.xz); o = vec4(vec3(0.60, 0.50, 0.39) * vec3(1.0, 0.115, 0.045) * uGlow.w * l.y / sqrt(d2) / (0.3 + d2) * smoothstep(24.0, 14.0, r), 1.0); }",
}));
pool.frustumCulled = false; pool.visible = false; pool.renderOrder = 0.17; stage.scene.add(pool);
/** How bright a flare is beside the light of the hour. */
let burning = 1;

let pilots: Pilots, module: typeof import("../src/render/pilot");
/** Takes the figure as it is written now. (For whoever works on it: the page with all its sand stays.) */
async function renew(v = ""): Promise<string> {
  const old = pilots as Pilots | undefined;
  module = await import(/* @vite-ignore */ "/src/render/pilot/index.ts" + v); const next = module.createPilots(sand, q.has("wanderer")); await next.ready;
  old?.dispose(); pilots = next; stage.scene.add(pilots.group);
  return JSON.stringify(pilots.numbers);
}

/** Somebody: where (m to the right and ahead of the place), which way it looks (degrees), what it does. */
interface Somebody {
  right?: number; ahead?: number; yaw?: number; pitch?: number; deed?: Deed; done?: number; colour?: number; flare?: number; seat?: number; faces?: number; up?: number;
  /** What the legs do, for so many seconds before the picture; without it one stands. */
  legs?: Partial<Legs>; s?: number; wind?: number; blows?: number;
  /** What it did before, for so many seconds. */
  before?: Deed; since?: number; at?: [number, number, number];
  /** It sits on something that flies (m/s, the way it looks away from), and leans: its right side down (degrees). */
  flies?: number; roll?: number;
  /** It climbs into the Heron: the seat is there. */
  climbs?: boolean;
}
interface Shot {
  x?: number; z?: number; hour?: number; who: Somebody[]; w?: number; h?: number;
  /** Seen from `far` metres, from the side `az` (degrees; 0 from the north, where somebody with yaw 0 looks), from `up` metres over the sand, at `look` metres over it. */
  az?: number; far?: number; up?: number; look?: number; fov?: number; side?: number;
  /** A Heron beside them: metres to the right and ahead. */
  heron?: [number, number, number]; settle?: number; t?: number; fps?: number;
  /** Which form to look at, whatever the distance (0 to 2). */
  form?: number;
}
/** The middle of the seat, for want of a second one: where the Heron's pilot sits. */
function seatOf(h: Craft): { x: number; y: number; z: number } { const v = new Vector3(0, 0.02 - 0.12, -1.45); h.hitch(0, new Vector3()); (h.group.children[0] as Mesh).localToWorld(v); return { x: v.x + stage.origin.x, y: v.y, z: v.z + stage.origin.z }; }
let heron: Craft | null = null, hour = NaN, lastX = NaN, lastZ = NaN;
async function shot(s: Shot): Promise<string> {
  const x = s.x ?? num("x", 304), z = s.z ?? num("z", 188), W = s.w ?? 640, H = s.h ?? 360, dt = 1 / (s.fps ?? 60), cam = stage.camera;
  stage.time = s.hour ?? stage.time; stage.begin(x, z);
  const people = s.who.map((p) => {
    const w: Walker = newWalker(x + (p.right ?? 0), z - (p.ahead ?? 0), (p.yaw ?? 0) * DEG, world); w.pitch = (p.pitch ?? 0) * DEG;
    // (Whoever walks arrives at the place when the picture is taken.)
    if (p.legs) { const probe = newWalker(w.x, w.z, w.yaw, world); for (let i = 0; i < (p.s ?? 3) / dt; i++) walk(probe, { x: 0, y: 0, run: false, turn: 0, tilt: 0, ...p.legs }, world, [], dt); w.x -= probe.x - w.x; w.z -= probe.z - w.z; w.y = height(w.x, w.z); }
    return { p, w };
  });
  let t = s.t ?? 40; pilots.only = s.form ?? null;
  const place = (n: number): (Shown | null)[] => people.map(({ p, w }) => {
    const blows = (p.blows ?? Math.atan2(WIND.x, -WIND.z) / DEG) * DEG, wind = { x: Math.sin(blows) * (p.wind ?? 4), z: -Math.cos(blows) * (p.wind ?? 4) }, deed = p.before && n * dt > (p.since ?? 0) ? p.before : p.deed ?? "none";
    const at = p.climbs && heron ? seatOf(heron) : p.at ? { x: w.x + Math.cos(w.yaw) * p.at[0] + Math.sin(w.yaw) * p.at[1], y: w.y + p.at[2], z: w.z + Math.sin(w.yaw) * p.at[0] - Math.cos(w.yaw) * p.at[1] } : undefined;
    const gone = (p.flies ?? 0) * n * dt, pose: PilotPose = { x: w.x + Math.sin(w.yaw) * gone, y: w.y + (p.up ?? 0), z: w.z - Math.cos(w.yaw) * gone, roll: (p.roll ?? 0) * DEG, yaw: w.yaw, pitch: w.pitch, pace: w.pace, gait: w.gait, slide: w.slide, breath: w.breath, wind, deed, done: p.done ?? 0, at, seat: p.seat, faces: p.faces === undefined ? undefined : p.faces * DEG };
    return { pose, colour: p.colour ?? COLOURS[2], flare: p.flare };
  });
  const look = (): void => {
    const a = (s.az ?? 0) * DEG, far = s.far ?? 3, cx = x + Math.sin(a) * far, cz = z - Math.cos(a) * far; cam.fov = s.fov ?? 40; cam.updateProjectionMatrix();
    cam.position.set(cx - stage.origin.x, height(cx, cz) + (s.up ?? 1.6), cz - stage.origin.z); cam.up.set(0, 1, 0); cam.lookAt(x + Math.cos(a) * -(s.side ?? 0) - stage.origin.x, height(x, z) + (s.look ?? 0.95), z + Math.sin(a) * -(s.side ?? 0) - stage.origin.z); cam.updateMatrixWorld();
  };
  if (s.heron) {
    if (!heron) { await bringCraft("heron", stage.renderer).ready; heron = createCraft("heron", { level: 2 }); heron.vacant(true); }
    const [r, a, y] = s.heron, hx = x + r, hz = z - a; stage.scene.add(heron.group); stage.caster = heron.group;
    const { newPose, poseWings } = await import("../src/flight/wings"), { createFlight } = await import("../src/flight/flight"), { SPECS } = await import("../src/flight/spec");
    const f = createFlight(SPECS.heron, { x: hx, z: hz, y: height(hx, hz) + 1.5, heading: y * DEG, speed: 0 }), p = newPose(); Object.assign(f, { onSand: true, rest: 9, above: 0, speed: 0 });
    heron.group.rotation.set(0, -y * DEG, 0, "YXZ"); heron.group.position.set(hx - stage.origin.x, height(hx, hz) + SPECS.heron.stand, hz - stage.origin.z);
    heron.underfoot((a, b) => height(a + stage.origin.x, b + stage.origin.z)); for (let i = 0; i < 300; i++) { f.t += 1 / 60; poseWings(f, { x: 0, y: 0, beat: 0, fold: 0 }, p, 1 / 60); if (i > 150) heron.update(p, 0, i / 60, 1 / 60); }
  } else if (heron) { stage.scene.remove(heron.group); stage.caster = null; }
  look();
  const jump = !(Math.abs(stage.time - hour) < 0.01), moved = !(Math.hypot(x - lastX, z - lastZ) < 40); hour = stage.time; lastX = x; lastZ = z;
  stage.resize(64, 36);
  for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 60 : moved ? 10 : 1)) && i < 400; i++) { stage.draw(t, 1 / 60); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; }
  tracks.wipe();
  const most = Math.max(1.2, ...s.who.map((p) => p.s ?? (p.legs ? 3 : 0)));
  pilots.show([], stage.origin, stage.light, cam, height, t, dt);
  for (let i = Math.round(most / dt); i >= 0; i--) {
    people.forEach(({ p, w }, k) => { if (p.legs && i < (p.s ?? 3) / dt) walk(w, { x: 0, y: 0, run: false, turn: 0, tilt: 0, ...p.legs }, world, [], dt); if (k === 0) { tracks.update(w, stage.light, 0, height, stage.origin, dt); for (const f of w.steps) tracks.step(f); } w.steps.length = 0; });
    t += dt; pilots.show(place(i), stage.origin, stage.light, cam, height, t, dt);
  }
  { const n = s.who.findIndex((p) => p.deed === "flare"), at = { x: 0, y: 0, z: 0 }; pool.visible = n >= 0; if (n >= 0) { pilots.flareOf(n, at); glow.value.set(at.x - stage.origin.x, at.y, at.z - stage.origin.z, burning * (s.who[n].flare ?? 1)); } }
  // (Its own shadow would be the walker's, who is not seen here.)
  tracks.update(null, stage.light, 0, height, stage.origin, 0);
  stage.draw(t, 1 / 60); stage.resize(W, H); look(); stage.draw(t, 1 / 60);
  return canvas.toDataURL("image/png");
}
/** Milliseconds for one picture with four of them who walk. */
function measure(n = 3000): number {
  const ws = [0, 1, 2, 3].map((k) => newWalker(300 + k * 3, 200, k, world)); let ms = 0;
  for (let i = 0; i < n * 2; i++) { for (const w of ws) { walk(w, { x: 0, y: 1, run: i % 400 > 200, turn: 0.004, tilt: 0 }, world, [], 1 / 60); w.steps.length = 0; } pilots.show(ws.map((w) => ({ pose: { ...w, wind: { x: 4, z: 1 }, deed: "none", done: 0 }, colour: 0xffffff })), stage.origin, stage.light, stage.camera, height, i / 60, 1 / 60); if (i >= n) ms += pilots.numbers.work; }
  return ms / n;
}
await renew();
Object.assign(window, { stage, shot, renew, measure, pilots: () => pilots, height, __ready: true });

if (!q.has("bench")) {
  const keys = new Set<string>(), size = (): void => stage.resize(innerWidth, innerHeight), w = newWalker(num("x", 304), num("z", 188), 0, world), deeds: Deed[] = ["none", "mend", "flare", "wave", "board", "sit", "lie", "rise"];
  let az = 0.6, up = 0.25, far = 4, deed: Deed = "none", began = 0, t = 0, last = performance.now();
  addEventListener("resize", size); size();
  addEventListener("keydown", (e) => { keys.add(e.code); const k = Number(e.key); if (k >= 1 && k <= 8) { deed = deeds[k - 1]; began = t; } }); addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("pointermove", (e) => { if (e.buttons) { az += e.movementX * 0.006; up = Math.min(1.4, Math.max(0.02, up + e.movementY * 0.004)); } }); addEventListener("wheel", (e) => { far = Math.min(200, Math.max(1, far * (1 + e.deltaY * 0.001))); });
  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000); last = now; t += dt;
    walk(w, { x: 0, y: keys.has("KeyW") ? 1 : 0, run: keys.has("ShiftLeft"), turn: (keys.has("KeyD") ? 1 : 0) * dt * 2 - (keys.has("KeyA") ? 1 : 0) * dt * 2, tilt: 0 }, world, [], dt); stage.begin(w.x, w.z);
    tracks.update(w, stage.light, 0, height, stage.origin, dt); for (const s of w.steps) tracks.step(s); w.steps.length = 0;
    const done = Math.min(1, (t - began) / (deed === "board" ? 1.5 : 2.5)); if (deed === "rise" && done >= 1) deed = "none";
    const c = stage.camera, a = w.yaw + az; c.position.set(w.x + Math.sin(a) * Math.cos(up) * far - stage.origin.x, w.y + 0.9 + Math.sin(up) * far, w.z - Math.cos(a) * Math.cos(up) * far - stage.origin.z); c.fov = 45; c.updateProjectionMatrix(); c.lookAt(w.x - stage.origin.x, w.y + 0.95, w.z - stage.origin.z); c.updateMatrixWorld();
    pilots.show([{ pose: { ...w, wind: { x: WIND.x * 5, z: WIND.z * 5 }, deed, done }, colour: COLOURS[2] }], stage.origin, stage.light, c, height, t, dt);
    stage.draw(t, dt); requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

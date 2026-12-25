// A page for looking at the sand from a walker's eyes: nothing but the landscape, somebody who walks on it and the
// tracks behind. WASD or arrows, Shift to run, the mouse (held down) to look round. From the address:
//   x, z, yaw (degrees)   where one stands and looks     hour   0 to 24     quality   0 to 3
//   bench                 draws nothing by itself: `shot({ ... })` from outside takes one picture after the other
import type { Mesh, ShaderMaterial } from "three";
import { createStage, type Quality } from "../src/render/stage";
import { createTracks, type Rest } from "../src/render/tracks";
import { newWalker, walk, EYES, type Legs, type Walker } from "../src/walk/walker";
import { groundAt, height, slopeAt } from "../src/world/dunes";

const q = new URLSearchParams(location.search), DEG = Math.PI / 180;
const num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, out = window as unknown as Record<string, unknown>;
const stage = createStage(canvas, { quality: num("quality", 3) as Quality, pace: !q.has("bench"), time: num("hour", 16.4) });
const world = { ground: height }, tracks = createTracks(((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms);
stage.scene.add(tracks.group);
let w: Walker = newWalker(num("x", 0), num("z", 0), num("yaw", 0) * DEG, world), t = 0;

function eye(up = EYES, fov = 62): void {
  const c = stage.camera;
  stage.begin(w.x, w.z);
  c.fov = fov; c.updateProjectionMatrix();
  c.position.set(w.x - stage.origin.x, w.y + up, w.z - stage.origin.z);
  c.rotation.set(w.pitch, -w.yaw, 0, "YXZ");
}
function step(legs: Legs, dt: number): void {
  walk(w, legs, world, [], dt);
  t += dt;
  // (The tracks are told of the way first, then of the feet that came down on it.)
  tracks.update(w, stage.light, stage.lit(w.x, w.y + 1, w.z), world.ground, stage.origin, dt);
  for (const s of w.steps) tracks.step(s);
  w.steps.length = 0;
}

let plain = "", shows = "";
/** Draws an expression of the sand's shader instead of its colour, or the sand again. */
function show(what: string): void {
  if (what === shows) return;
  shows = what;
  const m = (stage.parts.sand as Mesh).material as ShaderMaterial;
  plain ||= m.fragmentShader;
  m.fragmentShader = what ? plain.replace(/}\s*$/, `  oColour = vec4(${what}, 1.0);\n}`) : plain;
  m.needsUpdate = true;
}

/** One picture. `way`: what the legs were asked for before it was taken, piece by piece, each for some seconds. Angles in degrees. `alone`: nobody stands there. `settle`: pictures drawn before. `feet`: where something stands on the sand. */
interface Shot { x: number; z: number; yaw: number; pitch?: number; hour?: number; up?: number; fov?: number; w?: number; h?: number; way?: (Partial<Legs> & { s: number })[]; look?: number; show?: string; alone?: boolean; settle?: number; feet?: Rest[] }
let hour = NaN;
function shot(s: Shot): string {
  const W = s.w ?? innerWidth, H = s.h ?? innerHeight, still: Legs = { x: 0, y: 0, run: false, turn: 0, tilt: 0 };
  show(s.show ?? "");
  tracks.wipe(); tracks.rest(s.feet ?? [], world.ground);
  w = newWalker(s.x, s.z, s.yaw * DEG, world);
  stage.time = s.hour ?? stage.time;
  stage.resize(64, Math.round(64 * H / W));
  eye(s.up, s.fov);
  const jump = !(Math.abs(stage.time - hour) < 0.01); hour = stage.time;
  // (After another hour the light takes a while to settle.)
  for (let i = 0, calm = 0; calm < (s.settle ?? (jump ? 60 : 10)) && i < 500; i++) { stage.draw(t, 1 / 60); calm = stage.numbers.aiming || !stage.numbers.complete ? 0 : calm + 1; }
  for (const part of s.way ?? []) for (let i = 0; i < part.s * 60; i++) { step({ ...still, ...part }, 1 / 60); if (i % 20 === 0) { eye(s.up, s.fov); stage.draw(t, 1 / 60); } }
  if (s.alone) tracks.update(null, stage.light, 0, world.ground, stage.origin, 0); else step(still, 1 / 600);
  w.yaw += (s.look ?? 0) * DEG; w.pitch = (s.pitch ?? 0) * DEG;
  eye(s.up, s.fov);
  for (let i = 0; i < 3; i++) stage.draw(t, 1 / 60);
  stage.resize(W, H);
  eye(s.up, s.fov);
  stage.draw(t, 1 / 60);
  return canvas.toDataURL("image/png");
}
Object.assign(out, { stage, shot, height, slopeAt, groundAt, __ready: true });

if (!q.has("bench")) {
  const keys = new Set<string>(), size = (): void => stage.resize(innerWidth, innerHeight);
  let turn = 0, tilt = 0, last = performance.now();
  addEventListener("resize", size); size();
  addEventListener("keydown", (e) => keys.add(e.code)); addEventListener("keyup", (e) => keys.delete(e.code));
  addEventListener("pointermove", (e) => { if (e.buttons) { turn += e.movementX * 0.004; tilt -= e.movementY * 0.004; } });
  const on = (...codes: string[]): number => codes.some((c) => keys.has(c)) ? 1 : 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    step({ x: on("KeyD", "ArrowRight") - on("KeyA", "ArrowLeft"), y: on("KeyW", "ArrowUp") - on("KeyS", "ArrowDown"), run: on("ShiftLeft", "ShiftRight") > 0, turn, tilt }, dt);
    turn = tilt = 0;
    eye(); stage.draw(t, dt);
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

// A page for looking at the storm in the real landscape. From the address:
//   quality     0 to 3          storm    level of the storm, otherwise the same
//   coarse      pixels of the picture for one of the storm, to see on a small canvas what a phone shows
// and from outside through `window.storm.shot(view)`, which places everything, draws and answers with a picture.
//   ahead       metres from the eye to the wall        up       height over the sand, or y (absolute)
//   turn        where one looks: 0 at the wall, 90 along it, 180 away from it
//   pitch, fov, hour, t (seconds), sun (degrees from the storm's heading to the sun; -112 as a flight begins)
//   along       1: the eye moves on with the storm, so that only its own rolling is seen
//   bank        how fast it rolls and turns in a strip (degrees a second)
//   bare        1: the land in the storm's light, without the cloud
//   fly         1: with the aircraft before the camera
import { Euler, Vector3, type PerspectiveCamera, type WebGLRenderer } from "three";
import { newPose } from "../src/flight/wings";
import { createHeron } from "../src/render/heron";
import { sunAt } from "../src/render/light";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { lightning } from "../src/render/storm/lightning";
import { height } from "../src/world/dunes";
import { before, depth, PACE, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, DEG = Math.PI / 180;
const stage = createStage(canvas, { quality: num("quality", 0) as Quality, pace: false, time: num("hour", 15) });
const model = createStorm(stage.uniforms, { level: num("storm", num("quality", 0)) as Quality });
if (num("coarse", 0)) model.veil.coarse = num("coarse", 4);
stage.scene.add(model.group);
// Several looks for each picture, as if it had stood there for a moment.
let looks = 1, count = 0;
const inner = model.veil;
stage.veil = {
  get active() { return inner.active; }, get texture() { return inner.texture; }, get depth() { return inner.depth; },
  render(r: WebGLRenderer, s, c: PerspectiveCamera) { for (let i = 0; i < looks && inner.active; i++) inner.render(r, s, c, count++); },
  after(r, c) { inner.after?.(r, c); },
};
const heron = createHeron(), pose = newPose();
heron.group.rotation.order = "YXZ"; heron.group.visible = false; stage.scene.add(heron.group);
const rocks = num("rocks", 0) ? createRocks(stage.uniforms, { level: 0 }) : null;
if (rocks) stage.scene.add(rocks.group);
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

interface View { x?: number; z?: number; ahead: number; up?: number; y?: number; turn?: number; pitch?: number; fov?: number; hour?: number; t?: number; sun?: number; fly?: number; along?: number; bare?: number; bank?: number; looks?: number }
const state: Storm = { x: 0, z: 0, heading: 0 }, light = new Vector3();
let shown = "";
/** Puts eye, storm and light in their places. `on`: seconds since, in which the storm has come nearer and the eye has flown `ahead` too. */
function place(v: View, on: number, speed = 0): void {
  const c = stage.camera, t = (v.t ?? 40) + on, x0 = v.x ?? 1026, z0 = v.z ?? -1348, y = v.y ?? height(x0, z0) + (v.up ?? 40);
  sunAt(stage.time > 5.5 && stage.time < 18.5 ? stage.time : 15, light);
  state.heading = Math.atan2(light.x, -light.z) - (v.sun ?? -112) * DEG;
  const a = state.heading + (180 + (v.turn ?? 0)) * DEG; state.x = x0; state.z = z0;
  // The wall is put so that the eye is as far before it as asked for.
  const off = before(state, x0, y, z0, v.t ?? 40) - v.ahead + PACE * on;
  state.x += Math.sin(state.heading) * off; state.z -= Math.cos(state.heading) * off;
  const w = PACE * on * (v.along ?? 0), x = x0 + Math.sin(a) * speed * on + Math.sin(state.heading) * w, z = z0 - Math.cos(a) * speed * on - Math.cos(state.heading) * w;
  stage.begin(x, z);
  c.fov = v.fov ?? 62; c.updateProjectionMatrix();
  c.position.set(x - stage.origin.x, y, z - stage.origin.z);
  c.quaternion.setFromEuler(new Euler((v.pitch ?? 0) * DEG, -a - (v.bank ?? 0) * 0.6 * on * DEG, (v.bank ?? 0) * on * DEG, "YXZ"));
  heron.group.visible = !!v.fly; stage.caster = v.fly ? heron.group : null;
  if (v.fly) {
    heron.group.position.set(c.position.x + Math.sin(a) * 23, y - 4.6, c.position.z - Math.cos(a) * 23);
    heron.group.rotation.set(0, -a, 0.12);
    heron.update(pose, 45, t, 1 / 60);
  }
  const ahead = before(state, x, y, z, t);
  c.updateMatrixWorld();
  model.update(state, ahead, depth(ahead), x, y, z, stage.origin, t, 1 / 60);
  stage.dim.sun = model.sun; stage.dim.sky = 1 - model.gloom;
  stage.mood.time = t; stage.mood.dust = depth(ahead);
}
async function shot(v: View): Promise<string> {
  const key = [v.x, v.z, v.hour ?? stage.time].join();
  if (key !== shown) {
    stage.time = v.hour ?? stage.time; shown = key;
    stage.resize(48, 28); place(v, 0);
    looks = 0;
    if (rocks) await rocks.warm(v.x ?? 1026, v.z ?? -1348, []);
    for (let i = 0; i < 26; i++) stage.draw(0, 1 / 60);
    resize();
  }
  looks = v.looks ?? 14; place(v, 0); if (v.bare) inner.active = false;
  if (rocks) rocks.update(v.x ?? 1026, v.z ?? -1348, stage.origin, [], v.t ?? 40, 0);
  stage.draw(v.t ?? 40, 1 / 60);
  return canvas.toDataURL("image/png");
}
/** Pictures `every` seconds apart. Between them it runs at 60 a second for the last `run` pictures. */
async function strip(v: View, n: number, every: number, speed = 0, run = 8): Promise<string[]> {
  await shot(v);
  const out: string[] = [];
  for (let i = 0; i < n; i++) {
    for (let k = run; k >= 0; k--) {
      looks = k === run ? 8 : 1;
      place(v, i * every - k / 60 + run / 60, speed);
      stage.draw((v.t ?? 40) + i * every, 1 / 60);
    }
    out.push(canvas.toDataURL("image/png"));
  }
  return out;
}
/** Seconds at which lightning is at its brightest. */
const flashes = (until = 120): number[] => { const f = { strong: 0, aside: 0, high: 0 }, out: number[] = []; for (let t = 0, a = 0, b = 0; t < until; t += 0.05) { const c = lightning(t, f).strong; if (b > a && b >= c && b > 0.4) out.push(Math.round((t - 0.05) * 100) / 100); a = b; b = c; } return out; };
/** Processor time of one update (ms), flying along: mean and worst. */
const cost = (ahead: number): number[] => {
  let sum = 0, worst = 0;
  for (let i = -60; i < 600; i++) {
    const from = performance.now();
    model.update(state, ahead, depth(ahead), 1026 + i * 0.6, 120, -1348, stage.origin, 40 + i / 60, 1 / 60);
    const took = performance.now() - from;
    if (i >= 0) { sum += took; worst = Math.max(worst, took); }
  }
  return [sum / 600, worst];
};
Object.assign(window, { storm: { flashes, cost, shot, strip, stage, model, state }, ready: true });

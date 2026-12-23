// A page for looking at the storm alone, in the real landscape. From the address:
//   quality     0 to 3          storm    level of the storm, otherwise the same
//   air         1: the ground takes the storm's shade and murk too (as the stage could do)
//   heron       1: with the aircraft before the camera
// and from outside through `window.storm.shot(view)`, which places everything, draws and resolves.
//   ahead       metres from the eye to the wall        up       height over the sand, or y (absolute)
//   turn        where one looks: 0 at the wall, 90 along it, 180 away from it
//   pitch, fov, hour, t (seconds), sun (degrees from the storm's heading to the sun; -112 as a flight begins)
import { Euler, Vector3, type Mesh, type ShaderMaterial } from "three";
import { newPose } from "../src/flight/wings";
import { createHeron } from "../src/render/heron";
import { sunAt } from "../src/render/light";
import { createStage, type Quality } from "../src/render/stage";
import { lightning } from "../src/render/storm/lightning";
import { createStorm, STORM_AIR_GLSL, stormUniforms } from "../src/render/storm";
import { height } from "../src/world/dunes";
import { before, depth, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, DEG = Math.PI / 180;
const stage = createStage(canvas, { quality: num("quality", 0) as Quality, pace: false, time: num("hour", 15) });
if (num("air", 0)) stage.scene.traverse((o) => {
  const m = (o as Mesh).material as ShaderMaterial | undefined;
  if (!m?.uniforms?.uSkimming) return;
  Object.assign(m.uniforms, stormUniforms);
  m.fragmentShader = m.fragmentShader.replace("void main() {", STORM_AIR_GLSL + "void main() {")
    .replace("  // Rough sand is flatter", "  sunny *= stormSun(vPos, uEye, uLamp);\n  // Rough sand is flatter")
    .replace("  vec3 T = clear(", "  colour *= stormShade(vPos, uEye);\n  vec3 T = clear(")
    .replace(/(oColour = vec4\(colour \* T[^;]*;)/, "$1\n  oColour.rgb = mix(stormColour(-V, vPos.y, max(uSky0, 0.0), uSunLight), oColour.rgb, exp(-0.6 * stormMurk(-V, dist)));");
});
const model = createStorm(stage.uniforms, { level: num("storm", num("quality", 0)) as Quality });
stage.scene.add(model.group);
const heron = num("heron", 0) ? createHeron() : null, pose = newPose();
if (heron) { heron.group.rotation.order = "YXZ"; stage.scene.add(heron.group); stage.caster = heron.group; }
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

interface View { x?: number; z?: number; ahead: number; up?: number; y?: number; turn?: number; pitch?: number; fov?: number; hour?: number; t?: number; sun?: number; hide?: number[] }
const state: Storm = { x: 0, z: 0, heading: 0 };
const light = new Vector3();
let shown = "";
function draw(v: View, t: number, fresh = true): void {
  const x = v.x ?? 1026, z = v.z ?? -1348, y = v.y ?? height(x, z) + (v.up ?? 40), c = stage.camera;
  sunAt(stage.time > 5.5 && stage.time < 18.5 ? stage.time : 15, light);
  state.heading = Math.atan2(light.x, -light.z) - (v.sun ?? -112) * DEG;
  const a = state.heading + (180 + (v.turn ?? 0)) * DEG; state.x = x; state.z = z;
  // The wall is put so that the eye is as far before it as asked for.
  const off = before(state, x, y, z, t) - v.ahead;
  state.x += Math.sin(state.heading) * off; state.z -= Math.cos(state.heading) * off;
  stage.begin(x, z);
  c.fov = v.fov ?? 70; c.updateProjectionMatrix();
  c.position.set(x - stage.origin.x, y, z - stage.origin.z);
  c.quaternion.setFromEuler(new Euler((v.pitch ?? 0) * DEG, -a, 0, "YXZ"));
  if (heron) {
    heron.group.position.set(c.position.x + Math.sin(a) * 23, y - 5, c.position.z - Math.cos(a) * 23);
    heron.group.rotation.set(0, -a, 0);
    heron.update(pose, 45, t, 1 / 60);
  }
  // A jump: let it look up all of the ground first.
  for (let i = 0; i < (fresh ? 4 : 1); i++) model.update(state, v.ahead, depth(v.ahead), x, y, z, stage.origin, t, 1 / 60);
  model.group.children.forEach((c, i) => { if (v.hide?.includes(i)) c.visible = false; });
  if (num("air", 0)) stage.scene.environmentIntensity = 1 - model.gloom;
  stage.draw(t, 1 / 60);
}
async function shot(v: View): Promise<unknown> {
  const t = v.t ?? 40, key = [v.x, v.z, v.hour ?? stage.time].join();
  if (key !== shown) {
    stage.time = v.hour ?? stage.time; shown = key;
    stage.resize(48, 28);
    for (let i = 0; i < 26; i++) draw(v, t);
    resize();
  }
  const began = performance.now();
  draw(v, t);
  const work = performance.now() - began;
  stage.renderer.getContext().finish();
  await new Promise((r) => requestAnimationFrame(() => r(0)));
  return { ...model.numbers, gloom: model.gloom, work, all: stage.renderer.info.render.calls };
}
/** Seconds at which lightning is at its brightest. */
const flashes = (until = 120): number[] => { const f = { strong: 0, aside: 0, high: 0 }, out: number[] = []; for (let t = 0, a = 0, b = 0; t < until; t += 0.05) { const c = lightning(t, f).strong; if (b > a && b >= c && b > 0.4) out.push(Math.round((t - 0.05) * 100) / 100); a = b; b = c; } return out; };
/** Processor time of one update (ms), flying along: mean and worst. */
const cost = (ahead: number): number[] => {
  let sum = 0, worst = 0;
  const x = 1026, z = -1348, n = 600;
  for (let i = -60; i < n; i++) {
    const from = performance.now();
    model.update(state, ahead, depth(ahead), x + i * 0.6, 120, z, stage.origin, 40 + i / 60, 1 / 60);
    const took = performance.now() - from;
    if (i >= 0) { sum += took; worst = Math.max(worst, took); }
  }
  return [sum / n, worst];
};
Object.assign(window, { storm: { flashes, cost, shot, draw, stage, model, state }, ready: true });

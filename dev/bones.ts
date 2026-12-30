// A page for looking at the graveyard of whales, in the real landscape. From the address: quality (0 to 4), hour, all (with the rocks and all other places: that takes longer).
// From outside through `window.bones`:
//   shot(view)   places the eye, draws until everything is there, then resolves. view: at and look are x, metres over the sand, z, counted from the middle of the graveyard; or sun, far, up: degrees away from the sun,
//                metres; own: the same in the space of the oldest skull (x to its right, y over the sand, z to its back). fov, hour, t; lamp and eyes, otherwise as they would be there; gap: the storm so far behind (m), coming from `from` degrees; craft: an aircraft there (x, up, z, heading)
import { Vector3 } from "three";
import { createBones } from "../src/render/bones";
import { sunAt } from "../src/render/light";
import { createPlaces } from "../src/render/places";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { createTorch } from "../src/render/torch";
import { newWalker } from "../src/walk/walker";
import { isBones, outOf } from "../src/world/bones";
import { MIDDLE } from "../src/world/bones-form";
import { height } from "../src/world/dunes";
import { placesNear } from "../src/world/places";
import { before, depth, type Storm } from "../src/world/storm";
import type { ShaderMaterial, Mesh } from "three";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const all = q.has("all"), canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 9) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), torch = createTorch(), storm = createStorm(stage.uniforms, { level: quality });
const bones = createBones({ sand: ((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms, renderer: stage.renderer, early: (things) => stage.early(things), level: quality });
stage.scene.add(rocks.group, places.group, bones.group, storm.group); stage.veil = storm.veil;
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

/** The storm `gap` metres off, coming from `from` degrees to the right of where one looks; or none. */
const state: Storm = { x: 0, z: 0, heading: 0 };
function blow(gap: number | undefined, from: number, x: number, y: number, z: number, looks: number, t: number): void {
  if (gap === undefined) { storm.update(null, 0, 0, x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = stage.dim.sky = 1; return; }
  state.heading = looks + (from + 180) * Math.PI / 180; state.x = x; state.z = z;
  const off = before(state, x, y, z, t) - gap;
  state.x += Math.sin(state.heading) * off; state.z -= Math.cos(state.heading) * off;
  storm.update(state, gap, depth(gap), x, y, z, stage.origin, t, 1 / 60); stage.dim.sun = storm.sun; stage.dim.sky = 1 - storm.gloom;
}
type Three = [number, number, number];
interface View { at?: Three; look: Three; own?: true; sun?: number; far?: number; up?: number; fov?: number; hour?: number; t?: number; lamp?: number; eyes?: number; gap?: number; from?: number; small?: number }
const p = placesNear(MIDDLE.x, MIDDLE.z, 20).find(isBones)!, ground = (x: number, z: number): number => height(x, z) + p.mound(x, z);
let warm = false;
async function shot(v: View): Promise<unknown> {
  const cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01, fresh = !warm;
  if (v.hour !== undefined) stage.time = v.hour;
  const place = (a: Three, own: boolean | undefined): Three => { if (own) { const [x, , z] = outOf(p.bones.skull, a[0], 0, a[2]); return [MIDDLE.x + x, ground(MIDDLE.x + x, MIDDLE.z + z) + a[1], MIDDLE.z + z]; } return [MIDDLE.x + a[0], ground(MIDDLE.x + a[0], MIDDLE.z + a[2]) + a[1], MIDDLE.z + a[2]]; };
  let eye: Three; const look = place(v.look, v.own);
  if (v.sun !== undefined) { const way = sunAt(stage.time, new Vector3()), a = Math.atan2(way.z, way.x) + v.sun * Math.PI / 180, x = MIDDLE.x + Math.cos(a) * v.far!, z = MIDDLE.z + Math.sin(a) * v.far!; eye = [x, ground(x, z) + v.up!, z]; } else eye = place(v.at!, v.own);
  const [x, y, z] = eye;
  stage.begin(x, z);
  if (fresh) { if (all) { await rocks.warm(x, z, []); await places.warm(x, z); } await bones.warm(x, z); }
  cam.near = 0.12; cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z); cam.lookAt(new Vector3(look[0] - stage.origin.x, look[1], look[2] - stage.origin.z)); cam.updateMatrixWorld();
  const dark = p.dark!(x, z), w = newWalker(x, z, Math.atan2(look[0] - x, -(look[2] - z)), { ground }), lit = v.lamp ?? (dark > 0.5 ? 1 : 0);
  for (let i = 0; i < 80; i++) torch.update(w, lit ? 1 : 0, stage.origin, 0.1);
  stage.mood.eyes = v.eyes ?? 1 + 2.4 * dark; stage.mood.near = y - ground(x, z) < 4 ? 1 : 0;
  const t = v.t ?? 20, draw = (k: number): void => { blow(v.gap, v.from ?? 180, x, y, z, Math.atan2(look[0] - x, -(look[2] - z)), t); if (all) { rocks.update(x, z, stage.origin, [], t, 1 / 60); places.update(x, z, y, stage.origin, t, k); } bones.update(x, y, z, stage.origin, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < (fresh ? 30 : jump ? 60 : 8); i++) draw(0.1);
  for (let i = 0; i < 4000 && (i < 30 || bones.numbers.waiting); i++) bones.update(x, y, z, stage.origin, 0.1);
  draw(0.1); warm = true; resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let o = "";
  for (let i = 0; i < px.length; i += 8192) o += String.fromCharCode(...px.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...bones.numbers, dark: +dark.toFixed(2), y: +(y - ground(x, z)).toFixed(1) } };
}
Object.assign(window, { bones: { shot, stage, model: bones, place: p } });

// A page for looking at the sunken villages of the coast, in the real landscape. From the address: quality (0 to 3), hour.
// From outside through `window.village`:
//   shot(view)   places the eye, draws until everything is there, then resolves. view: n, which of the bays; at and look are x, y, z in the village's own
//                space, y over the sea; `foot`: at's y is over whatever one stands on there instead (looked for from `foot` metres up on). hour tells where
//                the tide stands. fov, t; lamp and eyes, otherwise as they would be there; gap: the storm so far behind (m), coming from `from` degrees
//   cost()       puts it together once more on its own: points, triangles of each form, the longest steps
import { Vector3 } from "three";
import { createPlaces } from "../src/render/places";
import { Mould } from "../src/render/places/mould";
import { raiseVillage } from "../src/render/places/village";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { stoneUniforms } from "../src/render/cliff.glsl";
import { createStorm } from "../src/render/storm";
import { createTorch } from "../src/render/torch";
import { newWalker } from "../src/walk/walker";
import { BAYS } from "../src/world/bays";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { placesNear } from "../src/world/places";
import { isVillage } from "../src/world/village";
import { before, depth, type Storm } from "../src/world/storm";
import { flow, level } from "../src/world/tide";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 17) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), torch = createTorch(), storm = createStorm(stage.uniforms, { level: quality });
stoneUniforms.uSkins.value = rocks.skins;
stage.scene.add(rocks.group, places.group, storm.group); stage.veil = storm.veil;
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
interface View { n?: number; at: Three; look: Three; foot?: number; fov?: number; hour?: number; t?: number; lamp?: number; eyes?: number; gap?: number; from?: number }
let warm = -1;
async function shot(v: View): Promise<unknown> {
  const n = v.n ?? 1, bay = BAYS[n], seat = { x: bay.x, z: bay.z, turn: bay.turn, mirror: bay.side < 0 }, p = placesNear(bay.x, bay.z, 100)[0], cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01, fresh = warm !== n;
  if (v.hour !== undefined) stage.time = v.hour;
  flow(stage.time); places.hour = stage.time;
  const place = (a: Three): Three => { const w = out(seat, a[0], a[2]); return [w.x, a[1], w.z]; }, eye = place(v.at), look = place(v.look), [x, , z] = eye;
  const floor = Math.max(height(x, z), p?.floor?.(x, z, v.foot ?? eye[1]) ?? -Infinity); if (v.foot !== undefined) eye[1] = floor + v.at[1];
  const y = eye[1];
  if (fresh) { await rocks.warm(bay.x, bay.z, []); await places.warm(bay.x, bay.z); }
  stage.begin(x, z);
  cam.near = 0.12; cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z); cam.lookAt(new Vector3(look[0] - stage.origin.x, look[1], look[2] - stage.origin.z)); cam.updateMatrixWorld();
  // One's eyes and lamp as they are after a while there.
  const dark = y - floor < 3 ? p?.dark?.(x, z, y - 1.68) ?? 0 : 0, w = newWalker(x, z, Math.atan2(look[0] - x, -(look[2] - z)), { ground: () => y - 1.68 }), lit = v.lamp ?? (dark > 0.5 ? 1 : 0);
  for (let i = 0; i < 80; i++) torch.update(w, lit ? 1 : 0, stage.origin, 0.1);
  stage.mood.eyes = v.eyes ?? 1 + 2.4 * dark;
  const t = v.t ?? 20, draw = (k: number): void => { blow(v.gap, v.from ?? 180, x, y, z, Math.atan2(look[0] - x, -(look[2] - z)), t); rocks.update(x, z, stage.origin, [], t, 1 / 60); places.update(x, z, y, stage.origin, t, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < (fresh ? 30 : jump ? 60 : 6); i++) draw(0.1);
  // (The land's own shaders are built in the background.)
  for (let i = 0; i < 400 && stage.numbers.lands.coast !== "ready"; i++) { await new Promise((r) => setTimeout(r, 30)); draw(0.1); }
  // (Its shadows are worked out on the processor, a little in every picture.)
  for (let i = 0; i < 700; i++) places.update(x, z, y, stage.origin, t, 0.1);
  draw(0.1);
  warm = n;
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let o = "";
  for (let i = 0; i < px.length; i += 8192) o += String.fromCharCode(...px.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...places.numbers, dark: +dark.toFixed(2), level: +level().toFixed(2), high: +(y - floor).toFixed(2), programs: stage.renderer.info.programs?.length } };
}
function cost(n = 1): unknown {
  const p = placesNear(BAYS[n].x, BAYS[n].z, 100).find(isVillage)!, m = new Mould(), steps: number[] = []; m.clear(p.turn, p.mirror);
  for (let work = raiseVillage(m, p, height(p.x, p.z)), t = performance.now(), r = work.next(); ; r = work.next()) { const now = performance.now(); steps.push(now - t); t = performance.now(); if (r.done) { const many = (a: readonly [number, number]): number => (a[1] - a[0]) / 3; return { points: m.points, corners: m.corners, lost: m.lost, first: m.first, near: many(r.value.near), middle: many(r.value.middle!), far: many(r.value.far), steps: steps.length, all: steps.reduce((a, b) => a + b), longest: steps.sort((a, b) => b - a).slice(0, 8).map((s) => +s.toFixed(1)) }; } }
}
Object.assign(window, { village: { shot, cost, stage, model: places } });

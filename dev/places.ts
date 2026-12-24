// A page for looking at what lies in the desert, in the real landscape. From the address: quality (0 to 3), hour.
// From outside through `window.places`:
//   of(layout, n)       places of one arrangement, the nearest first
//   shot(view)          places the camera round a place, draws until everything is there, then resolves. view: place (from `of`),
//                       side, back (m from its middle, in its own space) or sun, far (degrees away from the sun, m), up (over the sand),
//                       look: [side, up, back], fov, hour, t; gap, from: the storm so many metres off, so many degrees to the right of where one looks
import { Vector3 } from "three";
import { createPlaces } from "../src/render/places";
import { sunAt } from "../src/render/light";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createStorm } from "../src/render/storm";
import { height } from "../src/world/dunes";
import { LAYOUTS } from "../src/world/couriers";
import { placesNear, type Place } from "../src/world/places";
import { drifted } from "../src/world/rocks";
import { before, depth, type Storm } from "../src/world/storm";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 16) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), storm = createStorm(stage.uniforms, { level: quality });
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

interface View { place: Place; side: number; back: number; sun?: number; far?: number; up: number; look?: [number, number, number]; fov?: number; hour?: number; t?: number; n?: number; gap?: number; from?: number }
const sand = (p: Place, x: number, z: number): number => drifted(x, z, height(x, z)) + p.mound(x, z);
const at = (p: Place, side: number, back: number): [number, number] => { const c = Math.cos(p.turn), s = Math.sin(p.turn), a = p.mirror ? -side : side; return [p.x + c * a - s * back, p.z + s * a + c * back]; };
let warm: Place | null = null;
async function shot(v: View): Promise<unknown> {
  const { place: p } = v, way = sunAt(v.hour ?? stage.time, new Vector3()), a = Math.atan2(way.z, way.x) + (v.sun ?? 0) * Math.PI / 180, [x, z] = v.sun === undefined ? at(p, v.side, v.back) : [p.x + Math.cos(a) * v.far!, p.z + Math.sin(a) * v.far!], y = sand(p, x, z) + v.up, look = v.look ?? [0, 1.2, 0], [lx, lz] = at(p, look[0], look[2]), cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01;
  if (v.hour !== undefined) stage.time = v.hour;
  if (p !== warm) { await rocks.warm(p.x, p.z, []); await places.warm(p.x, p.z); }
  stage.begin(x, z);
  cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z);
  cam.lookAt(new Vector3(lx - stage.origin.x, sand(p, lx, lz) + look[1], lz - stage.origin.z)); cam.updateMatrixWorld();
  const t = v.t ?? 20, draw = (k: number): void => { blow(v.gap, v.from ?? 180, x, y, z, Math.atan2(lx - x, -(lz - z)), t); rocks.update(x, z, stage.origin, [], t, 1 / 60); places.update(x, z, y, stage.origin, t, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < (v.n ?? (jump ? 60 : p !== warm ? 26 : 6)); i++) draw(0.1);
  // (Its shadows are worked out on the processor, a little in every picture.)
  for (let i = 0; i < 160; i++) places.update(x, z, y, stage.origin, t, 0.1);
  draw(0.1);
  warm = p;
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, all = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
  let o = "";
  for (let i = 0; i < all.length; i += 8192) o += String.fromCharCode(...all.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...places.numbers } };
}
Object.assign(window, { places: { shot, stage, model: places, layouts: LAYOUTS, of: (layout: number, n = 3) => placesNear(0, 0, 26000).filter((p) => p.layout === layout).slice(0, n) } });

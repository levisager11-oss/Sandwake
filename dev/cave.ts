// A page for looking at the caves, in the real landscape. From the address: quality (0 to 3), hour.
// From outside through `window.caves`:
//   of(layout, n)   caves of one arrangement, the nearest first
//   shot(view)      places the eye, draws until everything is there, then resolves. view: cave (from `of`), at and look: x, over the
//                   floor, z in the cave's own space (z runs in from the first mouth); fov, hour, t; lamp: 1 if it burns
import { Vector3 } from "three";
import { createPlaces } from "../src/render/places";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { createTorch } from "../src/render/torch";
import { newWalker } from "../src/walk/walker";
import { CAVES, isCave, type CavePlace } from "../src/world/caves";
import { out } from "../src/world/couriers";
import { height } from "../src/world/dunes";
import { placesNear } from "../src/world/places";
import { drifted } from "../src/world/rocks";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 11) });
const rocks = createRocks(stage.uniforms, { level: quality }), places = createPlaces(stage.uniforms, { level: quality, skins: rocks.skins }), torch = createTorch();
stage.scene.add(rocks.group, places.group);
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

interface View { cave: CavePlace; at: [number, number, number]; look: [number, number, number]; fov?: number; hour?: number; t?: number; n?: number; lamp?: number; eyes?: number; still?: boolean; wait?: number }
const ground = (p: CavePlace, x: number, z: number): number => Math.max(drifted(x, z, height(x, z)) + p.mound(x, z), p.floor!(x, z));
let warm: CavePlace | null = null;
async function shot(v: View): Promise<unknown> {
  const p = v.cave, a = out(p, v.at[0], v.at[2]), l = out(p, v.look[0], v.look[2]), y = ground(p, a.x, a.z) + v.at[1], cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01, fresh = p !== warm;
  if (v.hour !== undefined) stage.time = v.hour;
  if (fresh) { await rocks.warm(p.x, p.z, []); await places.warm(p.x, p.z); }
  stage.begin(a.x, a.z);
  cam.near = 0.12; cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(a.x - stage.origin.x, y, a.z - stage.origin.z);
  cam.lookAt(new Vector3(l.x - stage.origin.x, ground(p, l.x, l.z) + v.look[1], l.z - stage.origin.z)); cam.updateMatrixWorld();
  // One's eyes and lamp as they are after a while there.
  const dark = Math.hypot(p.x - a.x, p.z - a.z) < 40 ? p.dark!(a.x, a.z) : 0, w = newWalker(a.x, a.z, Math.atan2(l.x - a.x, -(l.z - a.z)), { ground: (x, z) => ground(p, x, z) }), lit = v.lamp ?? (dark > 0.5 ? 1 : 0);
  for (let i = 0; i < 80; i++) torch.update(w, lit ? 1 : 0, stage.origin, 0.1);
  stage.mood.eyes = v.eyes ?? 1 + 2.4 * dark;
  const t = v.t ?? 20, draw = (k: number): void => { rocks.update(a.x, a.z, stage.origin, [], t, 1 / 60); places.update(a.x, a.z, y, stage.origin, t, k); stage.draw(t, 1 / 60); };
  stage.resize(64, 36);
  for (let i = 0; i < (v.n ?? (fresh ? 30 : jump ? 60 : 4)); i++) draw(0.1);
  for (let i = 0; i < (v.still ? 3 : v.wait ?? 260); i++) places.update(a.x, a.z, y, stage.origin, t, 0.1);
  warm = p;
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, all = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, all);
  let o = "";
  for (let i = 0; i < all.length; i += 8192) o += String.fromCharCode(...all.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...places.numbers, dark } };
}
Object.assign(window, { caves: { shot, stage, model: places, names: CAVES.map((c) => c.name), of: (layout: number, n = 1) => placesNear(0, 0, 21000).filter(isCave).filter((p) => p.layout === layout).slice(0, n) } });

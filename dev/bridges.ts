// A page for looking at the bridges, windows and pillars of the canyon in the real landscape. From the address: quality (0 to 3), hour.
// From outside through `window.bridges`:
//   shot(view)   places the eye, draws until everything is there, then resolves. view: kind and n, the how many-th of its kind (the nearest to where
//                one comes out of the dunes first); at and look are along the gorge, up from the sea, across it, in the space of what stands there
//                (world: true: x, y, z in the world); down: the eye is in the middle of the gorge, so far down it (m), at [1] high; fov, hour, t; bare: without them.
import { Vector3 } from "three";
import type { Mesh, ShaderMaterial } from "three";
import { createBridges } from "../src/render/bridges";
import { stoneUniforms } from "../src/render/cliff.glsl";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { spotIn, NET, type Spot } from "../src/world/bridge-spots";
import { worldOf } from "../src/world/bridges";
import { height } from "../src/world/dunes";
import { cutAt } from "../src/world/lands";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, quality = num("quality", 2) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 11) });
const rocks = createRocks(stage.uniforms, { level: quality }), bridges = createBridges(((stage.parts.sand as Mesh).material as ShaderMaterial).uniforms);
stage.scene.add(rocks.group, bridges.group); stoneUniforms.uSkins.value = rocks.skins;
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

type Three = [number, number, number];
interface View { kind?: string; n?: number; at: Three; look: Three; world?: boolean; down?: number; fov?: number; hour?: number; t?: number; bare?: boolean }
// All of them in a strip of the canyon.
const all: Spot[] = [];
for (let j = -39; j >= -50; j--) for (let i = -9; i < 9; i++) { const work = spotIn(i, j); let r = work.next(); while (!r.done) r = work.next(); if (r.value) all.push(r.value); }
const of = (kind: string, n = 0): Spot => all.filter((s) => s.kind === kind)[n];
/** The middle of the gorge so far down it. */
function middle(s: Spot, far: number): [number, number] {
  const way = far < 0 ? -1 : 1; let { x, z } = s, tx = -s.az * way, tz = s.ax * way;
  for (let n = 0; n < Math.abs(far); n += 10) { x += tx * 10; z += tz * 10; const c = cutAt(x, z, s.k), m = Math.min(10, c.off * c.real) * 0.6; x -= c.ax * m; z -= c.az * m; const sign = -c.az * tx + c.ax * tz < 0 ? -1 : 1; tx = tx * 0.7 - c.az * sign * 0.3; tz = tz * 0.7 + c.ax * sign * 0.3; const l = Math.hypot(tx, tz); tx /= l; tz /= l; }
  return [x, z];
}
let lastX = Infinity, lastZ = 0;
async function shot(v: View): Promise<unknown> {
  const s = v.kind ? of(v.kind, v.n) : null, place = (a: Three): Three => { if (!s || v.world) return a; const [x, z] = worldOf(s, a[0], a[2]); return [x, a[1], z]; }, at = place(v.at), to = place(v.look); if (s && v.down) [at[0], at[2]] = middle(s, v.down);
  const cam = stage.camera, jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01, [x, y, z] = at, fresh = Math.hypot(x - lastX, z - lastZ) > 1500;
  if (v.hour !== undefined) stage.time = v.hour;
  if (fresh) { await rocks.warm(x, z, []); await bridges.warm(x, z); }
  lastX = x; lastZ = z;
  bridges.group.visible = !v.bare;
  stage.begin(x, z);
  cam.near = 0.4; cam.fov = v.fov ?? 62; cam.updateProjectionMatrix();
  cam.position.set(x - stage.origin.x, y, z - stage.origin.z); cam.lookAt(new Vector3(to[0] - stage.origin.x, to[1], to[2] - stage.origin.z)); cam.updateMatrixWorld();
  const t = v.t ?? 20, draw = (k: number): void => { rocks.update(x, z, stage.origin, [], t, k); bridges.update(x, z, stage.origin, k); stage.draw(t, k); };
  stage.resize(64, 36);
  for (let i = 0; i < (jump ? 60 : fresh ? 30 : 6); i++) draw(0.1);
  for (let i = 0; i < 600 && stage.numbers.lands.canyon !== "ready"; i++) { await new Promise((r) => setTimeout(r, 30)); draw(0.1); }
  for (let i = 0; i < 200 && !stage.numbers.complete; i++) draw(0.1);
  resize(); draw(0);
  const gl = stage.renderer.getContext(), W = gl.drawingBufferWidth, H = gl.drawingBufferHeight, px = new Uint8Array(W * H * 4);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  let o = "";
  for (let i = 0; i < px.length; i += 8192) o += String.fromCharCode(...px.subarray(i, i + 8192));
  return { w: W, h: H, data: btoa(o), numbers: { ...bridges.numbers, sand: stage.numbers.triangles, programs: stage.renderer.info.programs?.length } };
}
Object.assign(window, { bridges: { shot, stage, height, all, model: bridges, of } });

// A page for looking at the rock islands alone, in the real landscape. From the address:
//   quality     0 to 3          rocks    level of the rocks, otherwise the same
//   hour        0 to 24         fly      metres per second: fly on ahead and count
// and from outside through `window.rocks`:
//   islands(kind, n)            the nearest islands of a kind, as plain numbers
//   shot(view)                  places the camera, draws until everything is there, then resolves.
//                               view: x, z, y (absolute) or up (over the sand), heading, pitch, fov,
//                               hour, t, n (pictures drawn before), or look: [x, y, z] to look at a place.
import { Euler, Vector3 } from "three";
import { createRocks } from "../src/render/rocks";
import { createStage, type Quality } from "../src/render/stage";
import { height } from "../src/world/dunes";
import { islandsNear, nearest, table, type Rock } from "../src/world/rocks";

const q = new URLSearchParams(location.search), num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, text = document.getElementById("numbers")!;
const quality = num("quality", 1) as Quality;
const stage = createStage(canvas, { quality, pace: false, time: num("hour", 15) });
const rocks = createRocks(stage.uniforms, { level: num("rocks", quality) as Quality });
stage.scene.add(rocks.group);
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize); resize();

interface View { x: number; z: number; y?: number; up?: number; heading?: number; pitch?: number; fov?: number; hour?: number; t?: number; look?: [number, number, number]; tables?: Rock[]; n?: number }
const DEG = Math.PI / 180;
let tables: Rock[] = [], clock = 10;

function place(v: View): void {
  const c = stage.camera;
  stage.begin(v.x, v.z);
  c.fov = v.fov ?? 70; c.updateProjectionMatrix();
  c.position.set(v.x - stage.origin.x, v.y ?? height(v.x, v.z) + (v.up ?? 40), v.z - stage.origin.z);
  if (v.look) c.lookAt(new Vector3(v.look[0] - stage.origin.x, v.look[1], v.look[2] - stage.origin.z));
  else c.quaternion.setFromEuler(new Euler((v.pitch ?? -4) * DEG, -(v.heading ?? 0) * DEG, 0, "YXZ"));
}
const draw = (v: View, t: number): void => { stage.tables = tables; rocks.update(v.x, v.z, stage.origin, tables, t, 1 / 60); stage.draw(t, 1 / 60); };

async function shot(v: View): Promise<unknown> {
  const jump = v.hour !== undefined && Math.abs(v.hour - stage.time) > 0.01;
  if (v.hour !== undefined) stage.time = v.hour;
  if (v.tables) tables = v.tables;
  if (v.t !== undefined) clock = v.t;
  place(v);
  await rocks.warm(v.x, v.z, tables);
  stage.resize(64, 36);
  for (let i = 0; i < (v.n ?? (jump ? 90 : 14)); i++) draw(v, clock + i / 60);
  resize();
  draw(v, clock + 0.3);
  stage.renderer.getContext().finish();
  await new Promise((r) => requestAnimationFrame(() => r(0)));
  return { ...rocks.numbers, sand: stage.numbers.triangles };
}

Object.assign(window, { rocks: {
  shot, stage, model: rocks, height,
  islands: (kind: string, n = 6, x = 0, z = 0) => islandsNear(x, z, 40000).filter((i) => i.kind === kind).sort((a, b) => Math.hypot(a.x - x, a.z - z) - Math.hypot(b.x - x, b.z - z)).slice(0, n),
  table: (x: number, z: number) => table(x, z),
  near: (x: number, y: number, z: number) => nearest(x, y, z, { d: 0, nx: 0, ny: 0, nz: 0, rock: null }).d,
  /** The picture as it is now, read back before anything can clear it. */
  png: () => { stage.draw(clock, 0); return canvas.toDataURL("image/jpeg", 0.93); },
} });

if (q.has("fly")) {
  const v: View = { x: num("x", 0), z: num("z", 0), up: num("up", 60), heading: num("heading", 0) };
  let last = performance.now(), n = 0;
  await rocks.warm(v.x, v.z, tables);
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000), a = (v.heading ?? 0) * DEG;
    last = now; clock += dt;
    v.x += Math.sin(a) * num("fly", 0) * dt; v.z -= Math.cos(a) * num("fly", 0) * dt;
    place(v); draw(v, clock);
    const s = rocks.numbers;
    if (n++ % 15 === 0) text.textContent = `${(1 / dt).toFixed(0)} fps  ${(s.triangles / 1000).toFixed(0)}k triangles, ${s.calls} calls\nwaiting ${s.waiting}, build ${s.build.toFixed(2)} ms, worst ${s.worst.toFixed(2)}, choose ${s.choose.toFixed(2)}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}
(window as unknown as { ready: boolean }).ready = true;

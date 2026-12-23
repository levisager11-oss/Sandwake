// A page for looking at the landscape alone. Everything comes from the address:
//   x, z        place in the world (m)          up       height above the sand (m), or y (absolute)
//   heading     degrees, 0 looks along -z       pitch    degrees, up is positive       fov
//   hour        0 to 24                         quality  0, 1 or 2
//   still       draw until complete, then stop and set window.__ready
//   caster      a stand-in for the aircraft, this many metres ahead
//   check       compare the drawn ground with height() and print it
//   show        an expression of the sand shader to draw instead of the colour, e.g. vec3(s.sky)
//   fly         metres per second: fly on ahead (without `still`)
import { BoxGeometry, Euler, Group, Mesh, MeshStandardMaterial, SphereGeometry, type ShaderMaterial } from "three";
import { createStage, type Quality } from "../src/render/stage";
import { height } from "../src/world/dunes";

const q = new URLSearchParams(location.search);
const num = (name: string, other: number): number => q.has(name) ? Number(q.get(name)) : other;
const canvas = document.getElementById("c") as HTMLCanvasElement, text = document.getElementById("numbers")!;
const out = window as unknown as Record<string, unknown>;

const stage = createStage(canvas, {
  quality: q.has("quality") ? num("quality", 2) as Quality : undefined, pace: !q.has("still"),
  time: q.has("hour") ? num("hour", 7) : undefined, onLost: (l) => { out.__lost = l; },
});
out.stage = stage;
const resize = (): void => stage.resize(innerWidth, innerHeight);
addEventListener("resize", resize);

const DEG = Math.PI / 180, view = { x: num("x", 0), z: num("z", 0), up: num("up", 40), heading: num("heading", 0), pitch: num("pitch", -6) };
out.view = view;
stage.camera.fov = num("fov", 70);
resize();

if (q.has("show")) stage.scene.traverse((o) => {
  const m = (o as Mesh).material as ShaderMaterial | undefined;
  if (m?.uniforms?.uSlopes && !m.uniforms.uFirst) m.fragmentShader = m.fragmentShader.replace(/oColour = [^;]*;/, `oColour = vec4(${q.get("show")}, 1.0);`);
});

const stand = new Group();
if (q.has("caster")) {
  const metal = new MeshStandardMaterial({ color: 0x8a7a66, metalness: 0.85, roughness: 0.38 }), cloth = new MeshStandardMaterial({ color: 0x6d4a33, roughness: 0.8 });
  const hull = new Mesh(new SphereGeometry(1, 32, 20), metal); hull.scale.set(0.9, 0.8, 3.2);
  const wings = new Mesh(new BoxGeometry(13, 0.08, 1.9), cloth); wings.position.set(0, 0.7, -0.3);
  const tail = new Mesh(new BoxGeometry(3, 0.06, 1.4), cloth); tail.position.set(0, 0.2, 3.6);
  const ball = new Mesh(new SphereGeometry(0.7, 32, 20), new MeshStandardMaterial({ color: 0xffffff, metalness: 1, roughness: 0.02 })); ball.position.y = 1.9;
  stand.add(hull, wings, tail, ball);
  stage.scene.add(stand);
  stage.caster = stand;
}

function picture(t: number, dt: number): void {
  const c = stage.camera, a = view.heading * DEG;
  stage.begin(view.x, view.z);
  const y = q.has("y") ? num("y", 100) : height(view.x, view.z) + view.up;
  c.position.set(view.x - stage.origin.x, y, view.z - stage.origin.z);
  c.quaternion.setFromEuler(new Euler(view.pitch * DEG, -a, num("roll", 0) * DEG, "YXZ"));
  if (stage.caster) {
    const d = num("caster", 14);
    stand.position.set(c.position.x + Math.sin(a) * d, y + num("casterup", -2), c.position.z - Math.cos(a) * d);
    stand.rotation.set(0, -a, 0);
  }
  stage.draw(t, dt);
}
out.picture = picture;

if (q.has("still")) {
  const t = num("t", 10), gl = stage.renderer.getContext();
  // A few tiny pictures first, while the rings of ground fill up. Then the real one.
  stage.resize(64, 64 * innerHeight / innerWidth);
  for (let i = 0; i < 6; i++) picture(t + i / 60, 1 / 60);
  if (q.has("check")) out.__check = [0, 1, 2, 3].map((r) => stage.check(r));
  resize();
  picture(t + 0.2, 1 / 60);
  gl.finish();
  requestAnimationFrame(() => { out.__ready = true; });
} else {
  let last = performance.now(), worst = 0, n = 0, sum = 0;
  const loop = (now: number): void => {
    const dt = Math.min(0.1, (now - last) / 1000);
    last = now;
    const v = num("fly", 0) * dt, a = view.heading * DEG;
    view.x += Math.sin(a) * v; view.z -= Math.cos(a) * v;
    picture(now / 1000, dt);
    const s = stage.numbers;
    worst = Math.max(worst * 0.98, s.work); sum += s.work; n++;
    if (n % 15 === 0) text.textContent = `level ${s.quality}  ${s.width}x${s.height} (${s.scale.toFixed(2)})  ${(s.triangles / 1000).toFixed(0)}k triangles\n${(1 / dt).toFixed(0)} fps  cpu ${(sum / n).toFixed(2)} ms, worst ${worst.toFixed(2)}`;
    requestAnimationFrame(loop);
  };
  requestAnimationFrame(loop);
}

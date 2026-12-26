// What would be needed for the first time in the middle of a flight (the rays when the sun comes into view,
// the first wreck, the streaks inside the storm) is made ready behind the loading screen. Its shaders are
// built with all others; and because a graphics card only finishes a shader when something is drawn with
// it, everything is drawn once, a single point of it. Either takes longer than a picture may last.
import { kinds } from "./builder";
import { Mesh, Scene, type BufferGeometry, type Camera, type InstancedBufferGeometry, type Light, type LOD, type Material, type Object3D, type WebGLRenderer } from "three";

const known = new Map<Material, { mesh: Mesh; over: boolean }>();

/** Remembers a shader that no scene knows of. `over`: it is drawn over the finished picture, straight onto the screen. */
export function early(geometry: BufferGeometry, material: Material, over = false): void {
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  known.set(material, { mesh, over });
  material.addEventListener("dispose", () => known.delete(material));
}

/** All of them, to be built. */
export function all(): Scene {
  const scene = new Scene();
  for (const { mesh } of known.values()) scene.add(mesh);
  return scene;
}

/** Those that are drawn onto the screen. */
export function overAll(): Scene {
  const scene = new Scene();
  for (const { mesh, over } of known.values()) if (over) scene.add(mesh);
  return scene;
}

/** Nothing else lies on this layer. */
const ALONE = 31;

/** Draws all of a scene into the target in use, also what is hidden or has nothing to show at the moment. `only`: nothing but this one thing, in the scene's light. */
export function drawOnce(renderer: WebGLRenderer, scene: Scene, camera: Camera, only?: Object3D): void {
  const back: (() => void)[] = [];
  if (only) { const { mask } = camera.layers; camera.layers.set(ALONE); back.push(() => { camera.layers.mask = mask; }); }
  scene.traverse((o) => {
    if (only && (o === only || (o as Light).isLight)) { const { mask } = o.layers; o.layers.enable(ALONE); back.push(() => { o.layers.mask = mask; }); }
    if (!o.visible) { o.visible = true; back.push(() => { o.visible = false; }); }
    // (Those that look at the camera would hide their things again.)
    const watcher = o as LOD;
    if (watcher.isLOD && watcher.autoUpdate) { watcher.autoUpdate = false; back.push(() => { watcher.autoUpdate = true; }); }
    const g = (o as Mesh).geometry as InstancedBufferGeometry | undefined;
    if (!g) return;
    if (o.frustumCulled) { o.frustumCulled = false; back.push(() => { o.frustumCulled = true; }); }
    if (g.isInstancedBufferGeometry && g.instanceCount === 0) { g.instanceCount = 1; back.push(() => { g.instanceCount = 0; }); }
    if (g.drawRange.count === 0) { const { start } = g.drawRange; g.setDrawRange(0, 3); back.push(() => { g.setDrawRange(start, 0); }); }
  });
  const clear = renderer.autoClear;
  renderer.autoClear = false;
  try { renderer.render(scene, camera); } finally { renderer.autoClear = clear; for (const f of back) f(); }
}

/** One kind of shader and how long the graphics card had to do with it when it was first used (ms). */
export interface Used { name: string; ms: number }

/** The same, but each kind of shader for itself, and the graphics card has done with it before the next one comes. Whoever draws fifty new ones at once
 * on Windows holds up the browser's graphics for so long that it takes them for dead: then the picture is gone, and after a few times
 * the browser gives none at all any more. `done` waits for the graphics card; `gone`: there is no use in going on. */
export async function oneByOne(renderer: WebGLRenderer, scene: Scene, camera: Camera, prepare: () => void, done: () => Promise<void>, gone: () => boolean, used: Used[]): Promise<void> {
  for (const mesh of kinds(scene)) {
    if (gone()) return;
    const from = performance.now(), m = mesh.material as { name?: string; type?: string; fragmentShader?: string };
    prepare(); drawOnce(renderer, scene, camera, mesh); await done();
    used.push({ name: (m.name || m.type) + " " + (m.fragmentShader?.length ?? 0), ms: Math.round(performance.now() - from) });
  }
}

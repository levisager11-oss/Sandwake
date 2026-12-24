// What would be needed for the first time in the middle of a flight (the rays when the sun comes into view,
// the first wreck, the streaks inside the storm) is made ready behind the loading screen. Its shaders are
// built with all others; and because a graphics card only finishes a shader when something is drawn with
// it, everything is drawn once, a single point of it. Either takes longer than a picture may last.
import { Mesh, Scene, type BufferGeometry, type Camera, type InstancedBufferGeometry, type LOD, type Material, type WebGLRenderer } from "three";

const known = new Map<Material, { mesh: Mesh; over: boolean }>();

/** Remembers a shader that no scene knows of. `over`: it is drawn over the finished picture, straight onto the screen. */
export function early(geometry: BufferGeometry, material: Material, over = false): void {
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  known.set(material, { mesh, over });
  material.addEventListener("dispose", () => known.delete(material));
}

/** Begins to build them all, side by side where the browser can. Resolves when they are ready. */
export function build(renderer: WebGLRenderer, camera: Camera): Promise<unknown> {
  const scene = new Scene();
  for (const { mesh } of known.values()) scene.add(mesh);
  return renderer.compileAsync(scene, camera);
}

/** Those that are drawn onto the screen. */
export function overAll(): Scene {
  const scene = new Scene();
  for (const { mesh, over } of known.values()) if (over) scene.add(mesh);
  return scene;
}

/** Draws all of a scene into the target in use, also what is hidden or has nothing to show at the moment. */
export function drawOnce(renderer: WebGLRenderer, scene: Scene, camera: Camera): void {
  const back: (() => void)[] = [];
  scene.traverse((o) => {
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

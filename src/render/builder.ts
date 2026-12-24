// Builds shaders a few at a time. All at once is quickest where building is easy; but browsers on Windows translate each
// one for DirectX first, which can take seconds, and fifty side by side leave nothing of the computer for anything else.
import type { Camera, Mesh, Object3D, Scene, ShaderMaterial, WebGLRenderer } from "three";

/** One shader and how long it took (ms); no time yet: it is still being built. */
export interface Built { name: string; ms?: number }

/** The meshes of a scene, each kind of shader once, in the order in which they are met. */
export function kinds(scene: Object3D): Mesh[] {
  const out: Mesh[] = [], seen = new Set<string>();
  scene.traverse((o) => {
    const m = o as Mesh;
    if (!m.isMesh || Array.isArray(m.material)) { if (m.isMesh) out.push(m); return; }
    // (The same material is built once more for a mesh with bones or for many at once.)
    const key = m.material.uuid + (o as { isSkinnedMesh?: boolean }).isSkinnedMesh + (o as { isInstancedMesh?: boolean }).isInstancedMesh + m.receiveShadow;
    if (!seen.has(key)) { seen.add(key); out.push(m); }
  });
  return out;
}

export async function buildEach(renderer: WebGLRenderer, camera: Camera, scene: Scene, prepare: () => void, atOnce: number, built: Built[], tell: (left: number) => void): Promise<void> {
  const todo = kinds(scene); let left = todo.length;
  const worker = async (): Promise<void> => {
    for (let mesh = todo.shift(); mesh; mesh = todo.shift()) {
      const m = mesh.material as ShaderMaterial, one: Built = { name: built.length + " " + (m.name || m.type) + " " + (m.fragmentShader?.length ?? 0) }, from = performance.now(), thing = mesh;
      built.push(one);
      // Three.js builds all that lies below what it is given: so it is given something with this one thing in it.
      const alone = { traverse: (f: (o: Object3D) => void) => f(thing), traverseVisible: () => {} } as unknown as Object3D;
      prepare();
      try { await renderer.compileAsync(alone, camera, scene); } catch { /* it is built with the first picture then */ }
      one.ms = Math.round(performance.now() - from);
      tell(--left);
    }
  };
  await Promise.all(Array.from({ length: atOnce }, worker));
}

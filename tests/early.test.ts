import { InstancedBufferGeometry, LOD, Mesh, MeshBasicMaterial, PerspectiveCamera, PlaneGeometry, Scene, type WebGLRenderer } from "three";
import { describe, expect, it } from "vitest";
import { drawOnce, early, overAll } from "../src/render/early";

describe("what is made ready behind the loading screen", () => {
  it("draws everything once, also what is hidden or empty, and leaves all as it was", () => {
    const scene = new Scene(), material = new MeshBasicMaterial(), many = new InstancedBufferGeometry().copy(new PlaneGeometry() as unknown as InstancedBufferGeometry), none = new PlaneGeometry();
    many.instanceCount = 0; none.setDrawRange(6, 0);
    // A thing that decides for itself what is seen, as the rocks do, and hides it again just before it is drawn.
    class Watcher extends LOD { override update(): void { hidden.visible = false; } }
    const hidden = new Mesh(new PlaneGeometry(), material), watcher = new Watcher(), empty = new Mesh(many, material), nothing = new Mesh(none, material);
    hidden.visible = false; watcher.add(hidden); scene.add(watcher, empty, nothing);
    let drawn = 0;
    const renderer = { autoClear: true, render(s: Scene) {
      s.traverse((o) => { if ((o as LOD).isLOD && (o as LOD).autoUpdate) (o as LOD).update(camera); });
      s.traverse((o) => { const g = (o as Mesh).geometry as InstancedBufferGeometry | undefined; if (g && o.visible && !o.frustumCulled && g.drawRange.count > 0 && !(g.isInstancedBufferGeometry && g.instanceCount === 0)) drawn++; });
      expect(renderer.autoClear).toBe(false);
    } }, camera = new PerspectiveCamera();
    drawOnce(renderer as unknown as WebGLRenderer, scene, camera);
    expect(drawn).toBe(3);
    expect(hidden.visible).toBe(false); expect(hidden.frustumCulled).toBe(true); expect(watcher.autoUpdate).toBe(true);
    expect(many.instanceCount).toBe(0); expect(none.drawRange).toMatchObject({ start: 6, count: 0 }); expect(renderer.autoClear).toBe(true);
  });
  it("forgets a shader that has done its work", () => {
    const material = new MeshBasicMaterial(), before = overAll().children.length;
    early(new PlaneGeometry(), material, true);
    expect(overAll().children.length).toBe(before + 1);
    material.dispose();
    expect(overAll().children.length).toBe(before);
  });
});

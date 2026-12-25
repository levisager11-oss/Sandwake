// Drawing into textures: one triangle over the whole target.
import { BufferAttribute, BufferGeometry, Camera, GLSL3, Mesh, NoBlending, RawShaderMaterial, Scene, WebGLRenderTarget, type IUniform, type WebGLRenderer } from "three";

import { early } from "./early";

const VERTEX = /* glsl */`
in vec3 position;
void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }
`;
export const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2D; precision highp sampler2DArray; precision highp sampler3D;
`;

const triangle = new BufferGeometry();
triangle.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
const scene = new Scene(), camera = new Camera(), mesh = new Mesh(triangle);
mesh.frustumCulled = false;
scene.add(mesh);
scene.matrixAutoUpdate = scene.matrixWorldAutoUpdate = false;

/** A shader that fills a whole target. `vertex`: its own first half, if it has to work out something once for all points. */
export function fill(fragment: string, uniforms: Record<string, IUniform>, defines: Record<string, string | number> = {}, vertex = VERTEX): RawShaderMaterial {
  const material = new RawShaderMaterial({
    glslVersion: GLSL3, vertexShader: vertex, fragmentShader: HEAD + fragment, uniforms, defines,
    depthTest: false, depthWrite: false, blending: NoBlending,
  });
  early(triangle, material);
  return material;
}

// (What a target held before is not declared forgotten, although `invalidateFramebuffer` is there for that: browsers
// must not show what is left in memory, so they wipe it each time. On an iPhone that took longer than all the rest.)

/** Draws `material` into a target (null is the screen), into one layer of it if it has several. */
export function drawInto(renderer: WebGLRenderer, target: WebGLRenderTarget | null, material: RawShaderMaterial, layer = 0, mip = 0): void {
  const clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
  renderer.autoClear = false;
  renderer.shadowMap.autoUpdate = false;
  mesh.material = material;
  renderer.setRenderTarget(target, layer, mip);
  renderer.render(scene, camera);
  renderer.autoClear = clear;
  renderer.shadowMap.autoUpdate = shadows;
}

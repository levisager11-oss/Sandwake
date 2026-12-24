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

let careful = false;
/** For a graphics card that takes forgetting too literally: from now on everything is kept. */
export function keepAll(): void { careful = true; }
const PARTS = [0, 1, 2, 3].map((n) => Array.from({ length: n + 1 }, (_, i) => 0x8ce0 + i)); // COLOR_ATTACHMENT0 and on
/** What the target in use holds is not needed any more. A phone's graphics card would read all of it
 * back from memory otherwise, only to draw over it. */
function forget(renderer: WebGLRenderer, target: WebGLRenderTarget): void {
  if (careful) return;
  const gl = renderer.getContext() as WebGL2RenderingContext;
  gl.invalidateFramebuffer(gl.FRAMEBUFFER, PARTS[target.textures.length - 1]);
}

/** The same for a target with several samples to a pixel: before the scene is drawn for the plain
 * picture they become, and once they are that picture for the samples themselves. */
export function forgetPicture(renderer: WebGLRenderer, target: WebGLRenderTarget, samples: boolean): void {
  const gl = renderer.getContext() as WebGL2RenderingContext, held = renderer.properties.get(target) as { __webglFramebuffer?: WebGLFramebuffer; __webglMultisampledFramebuffer?: WebGLFramebuffer };
  if (careful) return;
  const from = samples ? held.__webglMultisampledFramebuffer : held.__webglFramebuffer;
  if (!from || !held.__webglMultisampledFramebuffer) return; // not made yet, or one sample only: then both are the same
  renderer.state.bindFramebuffer(gl.DRAW_FRAMEBUFFER, from);
  gl.invalidateFramebuffer(gl.DRAW_FRAMEBUFFER, [gl.COLOR_ATTACHMENT0, gl.DEPTH_ATTACHMENT]);
}

/** Draws `material` into a target (null is the screen), into one layer of it if it has several. */
export function drawInto(renderer: WebGLRenderer, target: WebGLRenderTarget | null, material: RawShaderMaterial, layer = 0, mip = 0): void {
  const clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
  renderer.autoClear = false;
  renderer.shadowMap.autoUpdate = false;
  mesh.material = material;
  renderer.setRenderTarget(target, layer, mip);
  // (The ground renews single strips of its layers: those keep the rest.)
  if (target && !target.scissorTest) forget(renderer, target);
  renderer.render(scene, camera);
  renderer.autoClear = clear;
  renderer.shadowMap.autoUpdate = shadows;
}

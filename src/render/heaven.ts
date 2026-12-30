// The sky behind everything: the air's own colour in every direction, the sun in it, two moons and,
// when it is dark, the stars.
import { createDome, type Dome } from "./clouds";
import { HEAVEN_GLSL } from "./heaven.glsl";
import { BufferAttribute, BufferGeometry, GLSL3, LessEqualDepth, Mesh, ShaderMaterial, type IUniform, type Texture, type WebGLRenderer } from "three";
import { createMoons } from "./moons";
import { HAZE_GLSL } from "./sky";
import { STREWN_GLSL } from "./slim";
import type { Quality } from "./stage";

const VERTEX = /* glsl */`
out vec3 vDir;
void main() {
  // Lies at the far end of the picture, so it is only drawn where nothing else is.
  gl_Position = vec4(position.xy, 1.0, 1.0);
  vec4 d = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = (vec4(d.xyz / d.w, 0.0) * viewMatrix).xyz;
}
`;
const FRAGMENT = HAZE_GLSL + STREWN_GLSL + HEAVEN_GLSL + /* glsl */`
in vec3 vDir;
out vec4 oColour;
void main() {
  vec3 d = normalize(vDir);
  oColour = vec4(strewn(heavenly(d, length(fwidth(d)) * 0.62, 1.0)), 1.0);
}
`;

export function createHeaven(renderer: WebGLRenderer, shared: Record<string, IUniform>, veil: Texture): { mesh: Mesh; dome: Dome; /** What a mirror needs besides the common light. */ sees: Record<string, IUniform>; paint(): void; setLevel(level: Quality): void; dispose(): void } {
  const g = new BufferGeometry(), moons = createMoons(renderer);
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const dome = createDome(shared, veil);
  const uniforms = { ...shared, uFaces: { value: moons.faces }, uVeil: { value: veil }, ...dome.uniforms };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthWrite: false, depthFunc: LessEqualDepth });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  return { mesh, dome, sees: { uFaces: uniforms.uFaces, ...dome.uniforms }, paint() { moons.paint(); dome.lost(); }, setLevel(level) { dome.setLevel(level); }, dispose() { g.dispose(); material.dispose(); moons.dispose(); dome.dispose(); } };
}

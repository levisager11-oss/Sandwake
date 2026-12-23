// The sky behind everything: the air's own colour in every direction, and the sun in it.
import { BufferAttribute, BufferGeometry, GLSL3, LessEqualDepth, Mesh, ShaderMaterial, type IUniform } from "three";
import { HAZE_GLSL } from "./sky";

const VERTEX = /* glsl */`
out vec3 vDir;
void main() {
  // Lies at the far end of the picture, so it is only drawn where nothing else is.
  gl_Position = vec4(position.xy, 1.0, 1.0);
  vec4 d = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = (vec4(d.xyz / d.w, 0.0) * viewMatrix).xyz;
}
`;
const FRAGMENT = HAZE_GLSL + /* glsl */`
uniform vec3 uSunLight;
in vec3 vDir;
out vec4 oColour;
void main() {
  vec3 d = normalize(vDir);
  float c = dot(d, uSun), off = acos(clamp(c, -1.0, 1.0));
  vec3 colour = airLight(d);
  // The disc is half a degree wide and darker at its rim. Dust right before it makes a small glow.
  float disc = smoothstep(0.00490, 0.00445, off);
  float rim = sqrt(max(0.0, 1.0 - off * off / (0.0049 * 0.0049)));
  float low = smoothstep(-0.015, 0.0, d.y);
  colour += uSunLight * low * (disc * (0.45 + 0.55 * rim) * 26.0 + 0.55 * exp(-off * 26.0) + 1.7 * exp(-off * 110.0));
  oColour = vec4(colour, 1.0);
}
`;

export function createHeaven(shared: Record<string, IUniform>): { mesh: Mesh; dispose(): void } {
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: shared, depthWrite: false, depthFunc: LessEqualDepth });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  return { mesh, dispose() { g.dispose(); material.dispose(); } };
}

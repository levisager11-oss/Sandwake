// How one cuts into rock that is drawn by somebody else: what is built into the hole is drawn first, then
// an invisible lid over the hole, a hand's breadth before the wall. The rock comes last, finds something
// nearer than itself there and stays away. Whatever stands before the hole covers it as usual.
import { GLSL3, ShaderMaterial, type IUniform } from "three";
import { PLACE_GLSL } from "./solid";

/** The order: first what is built, then the lids, then (at -1) all rock. */
export const BUILT = -2, LID = -1.5;

export function portalMaterial(shared: Record<string, IUniform>, own: Record<string, IUniform>): ShaderMaterial {
  return new ShaderMaterial({
    glslVersion: GLSL3, uniforms: { ...shared, ...own }, side: 2, colorWrite: false,
    vertexShader: PLACE_GLSL + /* glsl */`
uniform vec3 uEye;
in vec3 aAt;
void main() { gl_Position = projectionMatrix * viewMatrix * vec4(nearer(uAt.xyz + turned(aAt), uEye, 0.4), 1.0); }
`,
    fragmentShader: "out vec4 oOut; void main() { oOut = vec4(0.0); }",
  });
}

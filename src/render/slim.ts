// The light of the scene in half the memory. A phone's graphics card has to carry the whole picture, all
// four samples of each point, out to the memory and back again once in every picture, and nothing else
// it does moves nearly as much. Three small numbers of eleven and ten bits do as well as four of sixteen,
// if two things are seen to: whether this card can draw into them (that is tried out), and that
// their coarser steps never show in the wide smooth sky (they are strewn).
import { CustomBlending, DepthTexture, DoubleSide, GLSL3, Mesh, NoBlending, OneFactor, OneMinusSrcAlphaFactor, PlaneGeometry, RawShaderMaterial, RGBFormat, Scene, Camera, UnsignedInt101111Type, UnsignedIntType, Vector3, WebGLRenderTarget, NearestFilter, type WebGLRenderer } from "three";
import { drawInto, fill, HEAD } from "./passes";

export const SLIM = { type: UnsignedInt101111Type, format: RGBFormat } as const;

/** One step of each colour, as a share of the power of two below it. Nothing where the picture is held finely. */
export const slimUniforms = { uStep: { value: new Vector3() } };
const STEP = [1 / 64, 1 / 64, 1 / 32] as const;
/** The power of two below each of three numbers: what is left of them without their fractions. */
export const BELOW_GLSL = /* glsl */`
vec3 below(vec3 c) { return uintBitsToFloat(floatBitsToUint(c) & 0x7f800000u); }
`;
/** For what fills wide smooth parts of the picture: moves a colour by less than a step, up or down, unlike from point to point. */
export const STREWN_GLSL = BELOW_GLSL + /* glsl */`
uniform vec3 uStep;
vec3 strewn(vec3 c) {
  if (uStep.x <= 0.0) return c;
  // (Without any order: a regular pattern would draw faint lines together with the steps.)
  uvec2 p = uvec2(gl_FragCoord.xy);
  uint h = p.x * 1597334677u ^ p.y * 3812015801u;
  h = (h ^ (h >> 15)) * 2246822519u;
  return c + (float(h >> 8) / 16777216.0 - 0.5) * below(max(c, 0.0)) * uStep;
}
`;

// First a colour that lies between two steps; over it one that covers half of the samples, and one that is mixed in.
const TRY = HEAD + /* glsl */`
uniform int uPart;
out vec4 oOut;
void main() {
  vec2 p = gl_FragCoord.xy;
  if (uPart > 0 && (p.y < 4.0 || (uPart == 1) != (p.x < 4.0))) discard;
  oOut = uPart == 0 ? vec4(1.0 + 0.75 * vec3(${STEP.join(", ")}), 1.0) : uPart == 1 ? vec4(3.0, 3.0, 3.0, 0.5) : vec4(1.0, 1.0, 1.0, 0.5);
}
`;
const READ = /* glsl */`
uniform sampler2D uFrom;
out vec4 oOut;
void main() { vec3 c = texelFetch(uFrom, ivec2(gl_FragCoord.xy), 0).rgb; oOut = vec4(c.r / 4.0, (c.r - 1.0) * 32.0, (c.b - 1.0) * 16.0, 1.0); }
`;

/**
 * Whether this graphics card draws into such a picture as it should. If so, by which share of the power of
 * two below it a colour has to be raised when it is read: some cards round to the nearest step, and some
 * always down, which takes half a step away in the mean. If not, null.
 */
export function trySlim(renderer: WebGLRenderer): Vector3 | null {
  const gl = renderer.getContext() as WebGL2RenderingContext;
  if (!renderer.extensions.has("EXT_color_buffer_float")) return null;
  const target = new WebGLRenderTarget(8, 8, { ...SLIM, samples: 4, generateMipmaps: false, minFilter: NearestFilter, magFilter: NearestFilter, depthTexture: new DepthTexture(8, 8, UnsignedIntType) });
  const seen = new WebGLRenderTarget(8, 8, { depthBuffer: false, generateMipmaps: false }), read = fill(READ, { uFrom: { value: target.texture } });
  const scene = new Scene(), camera = new Camera(), plane = new PlaneGeometry(2, 2);
  const parts = [0, 1, 2].map((part) => {
    const material = new RawShaderMaterial({
      glslVersion: GLSL3, uniforms: { uPart: { value: part } }, vertexShader: "in vec3 position; void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }", fragmentShader: TRY, side: DoubleSide, depthTest: false,
      alphaToCoverage: part === 1, ...(part === 2 ? { blending: CustomBlending, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } : { blending: NoBlending }),
    });
    const mesh = new Mesh(plane, material);
    mesh.frustumCulled = false; mesh.renderOrder = part;
    scene.add(mesh);
    return material;
  });
  const shadows = renderer.shadowMap.autoUpdate, got = new Uint8Array(8 * 8 * 4);
  let raise: Vector3 | null = null;
  try {
    while (gl.getError() !== gl.NO_ERROR && !gl.isContextLost()) { /* what happened before is not its fault */ }
    renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(target); renderer.render(scene, camera);
    drawInto(renderer, seen, read);
    gl.readPixels(0, 0, 8, 8, gl.RGBA, gl.UNSIGNED_BYTE, got);
    const at = (x: number, y: number, c: number): number => got[(y * 8 + x) * 4 + c] / 255, near = (a: number, b: number, by: number): boolean => Math.abs(a - b) < by;
    const up = at(1, 1, 1) > 0.25;
    if (gl.getError() === gl.NO_ERROR && near(at(1, 1, 0), 0.253, 0.02) && near(at(1, 1, 1), up ? 0.5 : 0, 0.1) && near(at(1, 1, 2), up ? 0.5 : 0, 0.1) && near(at(1, 6, 0), 0.5, 0.16) && near(at(6, 6, 0), 0.376, 0.03))
      raise = new Vector3(...STEP).multiplyScalar(up ? 0 : 0.5);
  } catch { /* then not */ }
  renderer.shadowMap.autoUpdate = shadows;
  renderer.setRenderTarget(null);
  target.depthTexture!.dispose(); target.dispose(); seen.dispose(); read.dispose(); plane.dispose(); parts.forEach((m) => m.dispose());
  if (raise) slimUniforms.uStep.value.set(...STEP); else slimUniforms.uStep.value.set(0, 0, 0);
  return raise;
}

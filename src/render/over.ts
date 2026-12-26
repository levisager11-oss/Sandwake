// What floats thinly in the air (dust, grains, torn air behind the wings) is drawn over the finished
// picture: it writes no depth, so the storm's veil would otherwise lie on it as if it were far away.
// It looks up itself what stands before it, and so it also never cuts the sand with a hard line.
import { Group, Scene, Vector2, type Object3D, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import { FILM_GLSL } from "./post";
import { STORM_AIR_GLSL, stormUniforms } from "./storm";

/** One set for all that is drawn this way. */
export const overUniforms = { ...stormUniforms, uDepth: { value: null as Texture | null }, uOver: { value: new Vector2(1, 1) }, uNearFar: { value: new Vector2(0.4, 40000) }, uStormVeil: { value: null as Texture | null },
  /** The picture itself, before the film: for whoever throws light on what is there. */
  uScene: { value: null as Texture | null },
  /** Soft patterns of several sizes, one in each channel: for whoever wants to look torn without reckoning for it. */
  uTorn: { value: null as Texture | null },
  /** How far the ground is drawn (m): towards that it fades into the air. */
  uFar: { value: 1 } };

/** For the vertex shader: how much of a place is still seen through the storm, 0 to 1. */
export const BEFORE_GLSL = STORM_AIR_GLSL + /* glsl */`
float unveiled(vec3 p) {
  if (uStorm.w <= 0.0) return 1.0;
  float s = stormBefore(p, cameraPosition);
  return 1.0 - smoothstep(30.0, -50.0, s) * smoothstep(4.0, 55.0, distance(p, cameraPosition));
}
`;
/** For the fragment shader: `free(z, soft)` for something z metres away, and the film curve. */
export const OVER_GLSL = /* glsl */`
uniform sampler2D uDepth; uniform vec2 uOver, uNearFar;
${FILM_GLSL}
float free(float z, float soft) {
  float d = texture2D(uDepth, gl_FragCoord.xy * uOver).r;
  return clamp((uNearFar.x * uNearFar.y / (uNearFar.y - d * (uNearFar.y - uNearFar.x)) - z) / soft, 0.0, 1.0);
}
`;

/**
 * For smoke, flames and lamps, which are drawn in the scene itself because there they shine: where the storm
 * stands behind them, its veil hides them too. `regained` is what it has taken of them, to be laid over the
 * finished picture once more. c: the colour as it was drawn in the scene, already multiplied with its alpha
 * (0 for what only adds light); z, soft: as in `free`; seen: `unveiled` of the place. Needs OVER_GLSL.
 */
export const REGAINED_GLSL = /* glsl */`
uniform sampler2D uStormVeil;
vec4 regained(vec4 c, float z, float soft, float seen) {
  float hid = (1.0 - texture2D(uStormVeil, gl_FragCoord.xy * uOver).a) * free(z, soft) * seen;
  if (hid < 0.004) discard;
  if (c.a > 0.0) return vec4(film(c.rgb / c.a) * c.a, c.a) * hid;
  vec3 light = film(c.rgb);
  return vec4(light, max(light.r, max(light.g, light.b))) * hid;
}
`;
const beforeStorm = new Group();
/** Takes up a mesh that draws what is `regained`. It is drawn only while the storm is in the picture. */
export function regain(mesh: Object3D): void { beforeStorm.add(mesh); }

export interface Over { scene: Scene; /** `picture` and `depth` of the scene; `veil`: the storm's, while it is in the picture. */ draw(renderer: WebGLRenderer, camera: PerspectiveCamera, picture: Texture, depth: Texture, veil: Texture | null): void }

export function createOver(): Over {
  const scene = new Scene(), size = new Vector2();
  scene.add(beforeStorm);
  return {
    scene,
    draw(renderer, camera, picture, depth, veil) {
      beforeStorm.visible = veil !== null; overUniforms.uStormVeil.value = veil;
      if (!scene.children.some((c) => c.visible)) return;
      renderer.getDrawingBufferSize(size);
      overUniforms.uScene.value = picture; overUniforms.uDepth.value = depth; overUniforms.uOver.value.set(1 / size.x, 1 / size.y); overUniforms.uNearFar.value.set(camera.near, camera.far);
      const clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    },
  };
}

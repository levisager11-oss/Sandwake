// What floats thinly in the air (dust, grains, torn air behind the wings) is drawn over the finished
// picture: it writes no depth, so the storm's veil would otherwise lie on it as if it were far away.
// It looks up itself what stands before it, and so it also never cuts the sand with a hard line.
import { Scene, Vector2, type PerspectiveCamera, type Texture, type WebGLRenderer } from "three";
import { FILM_GLSL } from "./post";
import { STORM_AIR_GLSL, stormUniforms } from "./storm";

/** One set for all that is drawn this way. */
export const overUniforms = { ...stormUniforms, uDepth: { value: null as Texture | null }, uOver: { value: new Vector2(1, 1) }, uNearFar: { value: new Vector2(0.4, 40000) } };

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

export interface Over { scene: Scene; draw(renderer: WebGLRenderer, camera: PerspectiveCamera, depth: Texture): void }

export function createOver(): Over {
  const scene = new Scene(), size = new Vector2();
  return {
    scene,
    draw(renderer, camera, depth) {
      if (!scene.children.some((c) => c.visible)) return;
      renderer.getDrawingBufferSize(size);
      overUniforms.uDepth.value = depth; overUniforms.uOver.value.set(1 / size.x, 1 / size.y); overUniforms.uNearFar.value.set(camera.near, camera.far);
      const clear = renderer.autoClear, shadows = renderer.shadowMap.autoUpdate;
      renderer.autoClear = false; renderer.shadowMap.autoUpdate = false;
      renderer.setRenderTarget(null);
      renderer.render(scene, camera);
      renderer.autoClear = clear; renderer.shadowMap.autoUpdate = shadows;
    },
  };
}

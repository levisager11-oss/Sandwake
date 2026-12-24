// Light and air for everything in this folder, the same as on the sand.
import { HAZE_GLSL } from "../sky";
import { STORM_AIR_GLSL } from "../storm/air.glsl";

/** Farther away than this nothing here is drawn, and it fades into the air before (m). */
export const FAR = 14000;

export const LIT_GLSL = HAZE_GLSL + STORM_AIR_GLSL + /* glsl */`
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce;
uniform sampler2D uShade; uniform vec4 uShadeX, uShadeY; uniform float uShadeOn;
const vec3 SAND = vec3(0.598, 0.498, 0.382);

// Light from the open sky and from the sunlit sand below on a surface that faces n.
vec3 around(vec3 n, float open) {
  return max(uSky0 + n.x * uSkyX + n.y * uSkyY + n.z * uSkyZ, 0.0) * 0.50 * open + uBounce * (0.25 - 0.21 * n.y) * (0.35 + 0.65 * open);
}
// Direct light that still arrives: none at night, none behind the storm's wall.
float reaches(vec3 p) { return smoothstep(-0.02, 0.01, uLamp.y) * stormSun(p, uEye, uLamp); }
// Direct light on something rough: flatter than chalk, and it throws light back to where it came from.
float rough(vec3 n, vec3 v) {
  float nl = dot(n, uLamp), nv = clamp(dot(n, v), 0.02, 1.0), lit = max(nl, 0.0), s = dot(uLamp, v) - nl * nv;
  return lit * (0.76 + 0.36 * s / (s > 0.0 ? max(max(nl, nv), 0.05) : 1.0));
}
// The aircraft's own shadow, where it falls on rock.
float shaded(vec3 p) {
  if (uShadeOn <= 0.0) return 1.0;
  vec2 q = vec2(dot(vec4(p, 1.0), uShadeX), dot(vec4(p, 1.0), uShadeY));
  return max(abs(q.x), abs(q.y)) < 1.0 ? 1.0 - uShadeOn * textureLod(uShade, q * 0.5 + 0.5, 0.0).r : 1.0;
}
// What is left of a colour on its way through the air to the eye.
vec3 left(vec3 p, float dist) { return clear(uEye.y, p.y, dist) * (1.0 - smoothstep(${(FAR * 0.84).toFixed(1)}, ${(FAR * 0.985).toFixed(1)}, dist)); }
vec3 through(vec3 colour, vec3 p, vec3 v, float dist) {
  vec3 t = left(p, dist);
  colour = colour * stormShade(p, uEye) * t + stormAir(airLight(-v), p, uEye, uLamp, uSky0) * (1.0 - t);
  return mix(stormColour(-v, p.y, max(uSky0, 0.0), uSunLight), colour, exp(-0.6 * stormMurk(-v, dist)));
}
`;

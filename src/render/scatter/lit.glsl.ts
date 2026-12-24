// Light and air for the things that lie on the sand, the same as on the sand itself. Whether a thing
// stands in the sun it reads from the ground's own maps, so it goes dark together with the sand round it.
import { POINTS, RINGS } from "../clipmap";
import { HAZE_GLSL } from "../sky";
import { STORM_AIR_GLSL } from "../storm/air.glsl";

/** For the vertex shader. */
export const PLACE_GLSL = /* glsl */`
precision highp sampler2DArray;
const int RINGS = ${RINGS};
uniform sampler2DArray uLight, uShape;
uniform vec2 uWrap[RINGS];
uniform float uPoint[RINGS], uBlend, uSunSlope, uSunSoft, uFade;
uniform int uInner;
uniform vec3 uEye, uLamp;
uniform vec2 uOrigin; // the scene's zero point in the world
// Where a place in the scene lies in the ground's maps: in which ring, and where in it.
vec3 mapped(vec2 p) {
  vec2 off = abs(p - uEye.xz);
  int ring = clamp(int(ceil(log2(max(max(off.x, off.y), 1.0) / 112.0))), uInner, RINGS - 1);
  return vec3((p + uWrap[ring]) / uPoint[ring] / ${POINTS}.0 + 0.5 / ${POINTS}.0, float(ring));
}
// Share of the sun (x) and of the open sky (y) that reaches the sand there.
vec2 reached(vec3 p) {
  vec4 l = textureLod(uLight, mapped(p.xz), 0.0);
  return vec2(smoothstep(-uSunSoft, uSunSoft, uSunSlope - mix(l.x, l.y, uBlend)) * smoothstep(-0.02, 0.03, uLamp.y), l.z);
}
// Height of the sand as it is drawn.
float sandAt(vec2 p) { vec2 h = textureLod(uShape, mapped(p), 0.0).xy; return h.x + h.y; }
// Lies flat on the ground without fighting with it: only its depth is drawn a little towards the eye.
vec4 onGround(vec3 p) {
  vec4 at = projectionMatrix * viewMatrix * vec4(p, 1.0);
  vec3 away = uEye - p;
  float dist = length(away);
  vec4 near = projectionMatrix * viewMatrix * vec4(p + away / dist * min(0.06 + dist * 0.010, dist * 0.4), 1.0);
  at.z = near.z / near.w * at.w;
  return at;
}
`;

/** For the fragment shader. */
export const LIT_GLSL = HAZE_GLSL + STORM_AIR_GLSL + /* glsl */`
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce;
uniform sampler2D uVeil;
uniform float uFar, uDirect;
vec3 around(vec3 n) { return max(uSky0 + n.x * uSkyX + n.y * uSkyY + n.z * uSkyZ, 0.0) * vec3(0.484, 0.495, 0.515); }
// sun, sky: what reaches the place; low: how close to the ground, where less sky and more sand is seen.
// In the shade sand is warmed by the sand all round; a heap of it must not stand out cold.
vec3 warmed(vec3 sand, float sun) { return sand * mix(vec3(1.28, 1.06, 0.88), vec3(1.0), sun * uDirect); }
vec3 lit(vec3 colour, vec3 n, vec3 v, vec3 p, float sun, float sky, float low) {
  float nl = dot(n, uLamp), nv = clamp(dot(n, v), 0.02, 1.0), s = dot(uLamp, v) - nl * nv;
  float rough = max(nl, 0.0) * (0.76 + 0.36 * s / (s > 0.0 ? max(max(nl, nv), 0.05) : 1.0));
  return colour * (uSunLight * sun * stormSun(p, uEye, uLamp) * rough + around(n) * sky * (1.0 - 0.55 * low) + uBounce * sun * uDirect * (0.20 - 0.17 * n.y) * (0.4 + 0.6 * low));
}
vec3 through(vec3 colour, vec3 p, vec3 v, float dist) {
  vec3 t = clear(uEye.y, p.y, dist);
  colour = colour * stormShade(p, uEye) * t + stormAir(airLight(-v), p, uEye, uLamp, uSky0) * (1.0 - t);
  return mix(stormColour(-v, p.y, max(uSky0, 0.0), uSunLight), colour, exp(-0.6 * stormMurk(-v, dist)));
}
`;

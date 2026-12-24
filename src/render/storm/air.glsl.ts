// What the storm does to the light on the land, for the shaders of sand, rocks and dust. The cloud
// itself hangs before all of them (see veil.ts), so none of them has to draw any of it.

import { CLOUD_SHADE_GLSL } from "../clouds";

/** Colour of air that only the open sky lights. */
export const SHADED = [0.74, 0.62, 0.50] as const;

export const STORM_AIR_GLSL = CLOUD_SHADE_GLSL + /* glsl */`
uniform vec4 uStorm;      // unit direction in which it moves (x, z); metres the eye is before it; how high it stands, 0 if there is none
uniform vec4 uStormSlope; // how "metres before the front" changes along x, y and z; light left in its shadow
uniform vec4 uStormGlow;  // lightning: place in the scene (xyz) and strength
uniform float uStormThin; // 1 as it comes; less and less when it has raged and moves on
// The murk and its colour belong to the veil now. These two stay for those who ask.
float stormMurk(vec3 d, float dist) { return 0.0; }
vec3 stormColour(vec3 d, float y, vec3 sky, vec3 sun) { return vec3(0.0); }
// How far a place is before the front (m). The bulge at the eye counts only for its surroundings.
float stormBefore(vec3 p, vec3 eye) {
  vec2 d = p.xz - eye.xz;
  float straight = dot(d, uStorm.xy);
  return uStorm.z + straight + clamp(dot(d, uStormSlope.xz) - straight, -80.0, 80.0);
}
// Sky light that is left at a place, 0 to 1: the wall takes up to half of the sky, and dust the rest.
// Lightning in the cloud lights the sand before it for a moment.
float stormShade(vec3 p, vec3 eye) {
  if (uStorm.w <= 0.0) return 1.0;
  float s = stormBefore(p, eye);
  vec3 q = uStormGlow.xyz - p;
  float left = 1.0 - uStormThin * (0.42 * smoothstep(1500.0, 40.0, s) + 0.34 * smoothstep(190.0, -30.0, s));
  return left + uStormGlow.w * 0.9 / (1.0 + dot(q, q) / 250000.0);
}
// Sunlight that the storm leaves at a place, 0 to 1. lamp: direction to the sun (or the moon). Where that
// stands behind the storm, its shadow lies on the land, as long as it is high. Its top is a loose
// cloud, so the shadow begins over some hundred metres and never with a line.
float stormOnly(vec3 p, vec3 eye, vec3 lamp) {
  if (uStorm.w <= 0.0) return 1.0;
  float s = stormBefore(p, eye), into = -dot(lamp.xz, uStorm.xy);
  float over = (p.y + max(s, 0.0) * lamp.y / max(into, 0.001)) / uStorm.w;
  float free = smoothstep(0.55, 1.35, over);
  return max(max(uStormSlope.w, 1.0 - uStormThin), mix(free * free, 1.0, smoothstep(0.03, -0.02, into)) * smoothstep(-40.0, 110.0, s));
}
// The same with the shade of the clouds: what is left of the direct light in all.
float stormSun(vec3 p, vec3 eye, vec3 lamp) { return stormOnly(p, eye, lamp) * cloudSun(p, lamp); }
// The haze before a place: where the storm keeps the sun away from the air, nothing of its glow is
// left in it. air: the haze as it would be, open: light of the open sky (uSky0).
vec3 stormAir(vec3 air, vec3 p, vec3 eye, vec3 lamp, vec3 open) {
  return uStorm.w <= 0.0 ? air : mix(air, max(open, 0.0) * vec3(${SHADED.join(", ")}), 0.92 * smoothstep(6500.0, 1500.0, distance(p, eye)) * (1.0 - stormOnly(mix(eye, p, 0.6), eye, lamp)));
}
`;

const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same two for one place, on the processor: `ahead` metres before the front, at height `y`. */
export const skyLeft = (ahead: number): number => 1 - 0.42 * step(1500, 40, ahead) - 0.34 * step(190, -30, ahead);
export function sunLeft(ahead: number, y: number, high: number, into: number, lampY: number): number {
  const free = step(0.55, 1.35, (y + Math.max(ahead, 0) * lampY / Math.max(into, 0.001)) / high) ** 2, beside = step(0.03, -0.02, into);
  return (free + (1 - free) * beside) * step(-40, 110, ahead);
}

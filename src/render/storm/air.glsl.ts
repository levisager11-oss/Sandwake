// The sand in the storm's air, for shaders: how thick it lies between the eye and a place, and how
// it is lit. The wall, the murk inside and (if the stage wants it) the ground all use the same rule,
// so nothing jumps when the wall washes over you.

/** One sees about this far inside before three quarters are gone (m). */
export const VIEW = 36;
/** The murk begins this far before the front and is full this far behind it (m). */
export const THIN = 58, FULL = -62;

export const STORM_AIR_GLSL = /* glsl */`
uniform vec4 uStorm;      // unit direction in which it moves (x, z); metres the eye is before it; how high it stands, 0 if there is none
uniform vec4 uStormSlope; // how "metres before the front" changes along x, y and z; light left in its shadow
uniform vec4 uStormGlow;  // lightning: place in the scene (xyz) and strength
// Sand gathered up to a place that lies s metres before the front.
float stormHeap(float s) {
  float u = max((${THIN.toFixed(1)} - s) / ${(THIN - FULL).toFixed(1)}, 0.0);
  return ${(THIN - FULL).toFixed(1)} * (u < 1.0 ? 0.5 * u * u : u - 0.5);
}
// How thick the murk is from the eye along the unit direction d, for a distance: 0 is clear, 3 hides nearly everything.
float stormMurk(vec3 d, float dist) {
  // The front is taken as flat here, which holds for some hundred metres.
  dist = min(dist, 260.0);
  float a = uStorm.z, b = dot(d, uStormSlope.xyz);
  b = abs(b) < 0.02 ? (b < 0.0 ? -0.02 : 0.02) : b;
  return uStorm.w <= 0.0 ? 0.0 : max((stormHeap(a + b * dist) - stormHeap(a)) / -b, 0.0) / ${VIEW.toFixed(1)};
}
// Colour of the murk in a direction. Hardly any light gets in: a little from above, more from the way
// out, which is always where the storm is heading. sky, sun: light of the open sky and of the sun.
vec3 stormColour(vec3 d, float y, vec3 sky, vec3 sun) {
  float deep = clamp((30.0 - uStorm.z) / 260.0, 0.0, 1.0), way = dot(d.xz, uStorm.xy);
  float out_ = 0.5 + 0.5 * way;
  vec3 light = (sky + sun * 0.30) * (0.13 + 0.15 * smoothstep(-0.1, 1.0, d.y) + 0.10 * smoothstep(100.0, 900.0, y));
  light *= mix(1.0, 0.45, deep);
  light += (sky + sun * 0.30) * pow(out_, 5.0) * smoothstep(120.0, -10.0, uStorm.z) * mix(0.55, 0.20, deep);
  // Eyes used to the night make out a little more in there.
  return vec3(0.56, 0.445, 0.335) * light * (1.0 + 3.5 * uStormSlope.w);
}
// How far a place is before the front (m). The bulge at the eye counts only for its surroundings.
float stormBefore(vec3 p, vec3 eye) {
  vec2 d = p.xz - eye.xz;
  float straight = dot(d, uStorm.xy);
  return uStorm.z + straight + clamp(dot(d, uStormSlope.xz) - straight, -80.0, 80.0);
}
// Sky light that is left at a place, 0 to 1: the wall takes up to half of the sky, and dust the rest.
float stormShade(vec3 p, vec3 eye) {
  float s = stormBefore(p, eye);
  return uStorm.w <= 0.0 ? 1.0 : 1.0 - 0.40 * smoothstep(1000.0, 60.0, s) - 0.34 * smoothstep(160.0, -20.0, s);
}
// Sunlight that is left at a place, 0 to 1. lamp: direction to the sun (or the moon). Where that
// stands behind the wall, the wall throws a shadow as long as it is high.
float stormSun(vec3 p, vec3 eye, vec3 lamp) {
  float s = stormBefore(p, eye), into = -dot(lamp.xz, uStorm.xy);
  if (uStorm.w <= 0.0) return 1.0;
  float over = p.y + max(s, 0.0) * lamp.y / max(into, 0.001);
  return max(uStormSlope.w, mix(smoothstep(0.72, 1.12, over / uStorm.w), 1.0, smoothstep(0.02, 0.0, into)) * smoothstep(-40.0, 60.0, s));
}
`;

const step = (a: number, b: number, x: number): number => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
/** The same two for one place, on the processor: `ahead` metres before the front, at height `y`. */
export const skyLeft = (ahead: number): number => 1 - 0.40 * step(1000, 60, ahead) - 0.34 * step(160, -20, ahead);
export function sunLeft(ahead: number, y: number, high: number, into: number, lampY: number): number {
  const free = step(0.72, 1.12, (y + Math.max(ahead, 0) * lampY / Math.max(into, 0.001)) / high), beside = step(0.02, 0, into);
  return (free + (1 - free) * beside) * step(-40, 60, ahead);
}

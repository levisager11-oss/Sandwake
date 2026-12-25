// The waterfalls of src/world/falls-site.ts once more, for the graphics card: the ground they change. Change both together.
import { Vector4 } from "three";
import { BEHIND, BROOK, ENDS, FACE, fallIn, FALLS, FAR, LEDGE, POOL, STEEP } from "../world/falls-site";
import { FLOOR } from "../world/lands";

/** So many at once: more than one piece of the ground that knows them can hold; and so far apart its points may lie for that (m). */
const MANY = 5, COARSEST = 16;
export const fallsUniforms = { uFallAt: { value: new Float32Array(MANY * 4) }, uFallSide: { value: new Float32Array(MANY) }, uFallMany: { value: 0 } };
/** Says which of them lie in a piece of the ground whose points are `point` metres apart. */
export function tellFalls(x0: number, z0: number, x1: number, z1: number, point: number): void {
  let n = 0; const { uFallAt: { value: at }, uFallSide: { value: side } } = fallsUniforms;
  if (point <= COARSEST) for (let a = Math.floor((x0 - FAR) / FALLS); a <= Math.floor((x1 + FAR) / FALLS); a++) for (let b = Math.floor((z0 - FAR) / FALLS); b <= Math.floor((z1 + FAR) / FALLS); b++) {
    const f = fallIn(a, b);
    if (!f || n >= MANY || f.x < x0 - FAR || f.x > x1 + FAR || f.z < z0 - FAR || f.z > z1 + FAR) continue;
    at[n * 4] = f.x; at[n * 4 + 1] = f.z; at[n * 4 + 2] = f.c; at[n * 4 + 3] = f.s; side[n++] = f.side;
  }
  fallsUniforms.uFallMany.value = n;
}
const f = (v: number): string => v.toFixed(3);
/** Where the middle of the brook runs, as `brookAt`. */
const brook = (z: string): string => `(9.0 * sin((${z} + 6.0) / 41.0) * smoothstep(-6.0, 60.0, ${z}) + 3.2 * sin((${z} + 6.0) / 13.7) * smoothstep(0.0, 40.0, ${z}))`;
/** The same for a place `q` in the space of a fall. */
export const BROOK_GLSL = brook("q.z");
/** Needs `noise`. */
export const FALLS_GLSL = /* glsl */`
uniform vec4 uFallAt[${MANY}]; uniform float uFallSide[${MANY}]; uniform int uFallMany;
float poolFar(vec2 p) {
  p.y = (p.y - ${f(POOL.z)}) * 1.12; float r = length(p) + 1e-3; p /= r; vec2 q = p * p;
  return r - ${f(POOL.r)} - 1.3 * (0.54 * p.x * (3.0 - 4.0 * q.x) + 0.84 * p.y * (4.0 * q.y - 3.0)) - 0.8 * p.x * (5.0 - q.x * (20.0 - 16.0 * q.x));
}
float benches(float u) { return u <= 0.0 ? 0.0 : u >= 1.0 ? 1.0 : u + 0.075 * sin(u * 18.849555921538759) * (1.0 - u * u); }
float falls(float h, float top, vec2 w) {
  vec2 p = vec2(0.0, 1e4);
  for (int k = 0; k < ${MANY}; k++) {
    if (k >= uFallMany) break;
    vec4 at = uFallAt[k]; vec2 d = w - at.xy;
    if (dot(d, d) < ${f(FAR * FAR)}) p = vec2(dot(d, at.zw) * uFallSide[k], at.z * d.y - at.w * d.x);
  }
  if (p.y > 9e3) return h;
  // (Where the points lie far apart the steep wall stands a little farther out, or its edge would be cut off between two of them.)
  float ax = abs(p.x), x = p.x, z = p.y, out_ = max(0.0, uPoint - 1.0);
  if (ax < ${f(ENDS)} && z < ${f(BEHIND)} && z > -116.0) {
    float s = z - ${f(FACE)} + 10.0 * smoothstep(8.0, 40.0, ax) + smoothstep(17.0, 34.0, ax) * (4.2 * noise(w / 27.0, 491u) + 1.5 * noise(w / 9.3, 492u));
    float low = ${f(FLOOR + LEDGE)} + 0.4 * noise(w / 17.0, 493u) + 4.5 * smoothstep(-15.0, 1.0, s) * smoothstep(17.0, 33.0, ax) - 0.7 * (1.0 - smoothstep(15.0, 20.0, ax)) * smoothstep(-19.0, -16.0, z);
    low = min(min(low, h), ${f(FLOOR)} + 0.40 * max(0.0, poolFar(p)));
    if (z < ${f(POOL.z)} && z > -114.0) low = min(low, ${f(FLOOR)} + 0.42 * max(0.0, abs(x + 5.5 * sin((z - ${f(POOL.z)}) / 17.0) * (1.0 - smoothstep(-50.0, -24.0, z))) - 2.4 - 0.7 * sin(z / 5.3)));
    h += (low + (max(top, h) - low) * benches((s + out_) / (9.0 + 9.0 * smoothstep(16.0, 42.0, ax))) - h) * (1.0 - smoothstep(${f(STEEP)}, ${f(ENDS)}, ax)) * smoothstep(-116.0, -98.0, z);
  }
  if (z > ${f(FACE)} && z < ${f(BROOK + 20)}) {
    h -= 2.5 * (1.0 - smoothstep(${f(BROOK - 70)}, ${f(BROOK + 12)}, z)) * (1.0 - smoothstep(1.7, 5.4 + 1.2 * noise(w / 11.0, 494u), abs(x - ${brook("z")})));
  }
  return h;
}
`;

/** The fall one is near to, for everything that is drawn round it: its zero in the scene, and 1 if there is one; how it is turned (cosine, sine), whether it lies there as in a mirror (1 or -1), and
 * whether one looks into the cave (then the common wall is left out before it); from which height on the sun reaches it (in the middle, and more for each metre to the left), how soft that edge is, and how high the wall is as a share of 207 m. */
export const fallHere = { uFallHere: { value: new Vector4(0, 0, 0, 0) }, uFallWay: { value: new Vector4(1, 0, 1, 0) }, uFallSun: { value: new Vector4(-1e4, 0, 1, 1) } };

/** The common wall round a fall: for the canyon's ground (canyon.glsl.ts), and the light on it for whatever else stands there. */
export const FALL_WALL_GLSL = /* glsl */`
uniform vec4 uFallHere, uFallWay, uFallSun;
// Where a place in the scene lies in the space of the fall, and how high over its ledge (y).
vec3 byFall(vec3 p) { vec3 d = p - uFallHere.xyz; return vec3(dot(d.xz, uFallWay.xy) * uFallWay.z, d.y, uFallWay.x * d.z - uFallWay.y * d.x); }
// The edge of the light on a wall as steep as this: straight, not in teeth (the net knows one height for each place only).
float fallSun(vec3 q) { return smoothstep(-uFallSun.z, uFallSun.z, q.y + uFallHere.y - uFallSun.x - uFallSun.y * q.x); }
// How much grows at a height of it: most in the spray at its foot, then on each of its ledges, whence it hangs down in tongues; and never where the water itself runs.
float grows(vec3 q, float tuft, float tongue) {
  float side = abs(q.x), near = smoothstep(88.0, 26.0, side), foot = smoothstep(34.0, 4.0, q.y + 0.35 * side) * smoothstep(58.0, 22.0, length(vec2(q.x, q.z + 16.0)));
  float long_ = 5.0 + 60.0 * max(tongue - 0.36, 0.0); vec3 off = vec3(50.0, 116.0, 178.0) * uFallSun.w - q.y + (tuft - 0.5) * 5.0, hang = smoothstep(vec3(-1.5), vec3(1.0), off) * (1.0 - smoothstep(vec3(0.35 * long_), vec3(long_), off));
  float rim = smoothstep(-26.0, -6.0, q.y - 212.0 * uFallSun.w + (tongue - 0.5) * 34.0) * near;
  return clamp((max(foot * mix(1.02, 0.62 + 0.55 * (tongue - 0.4), smoothstep(2.0, 6.0, q.y)), max(max(hang.x, hang.y), max(hang.z, rim)) * near * 1.05) - 0.62 + (tuft - 0.5) * 2.3 + (tongue - 0.5) * 0.7) * 2.3, 0.0, 1.0);
}
`;

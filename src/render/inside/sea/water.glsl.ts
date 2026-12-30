// The water of the last sea and what is to be seen in it: dark, still, and so clear that it throws back every light over it; the lights of the ceiling and their mirror image; what glows where something moves; the beam that falls from the hole far out.
import { MINE } from "../../../inside/sea/boats";
import { PATH } from "../../../inside/sea/cave";
import { LAKE, LIGHT } from "../../../inside/sea/plan";

const f = (v: number): string => v.toFixed(3);
export const LAMPS = 15, FRIENDS = 3;
/** No water in the boat: 0 within its planks, 1 outside of them. */
const HULL = /* glsl */`
uniform vec4 uHull, uHulls[${FRIENDS}]; // where it is, which way it points, 1 if there is one; and those of friends
float dryIn(vec4 h, vec2 p) { vec2 d = p - h.xy; float s = sin(h.z), c = cos(h.z), t = 0.5 + (d.x * s - d.y * c) / ${f(MINE.long)}, x = abs(d.x * c + d.y * s); return t <= 0.0 || t >= 1.0 ? 1.0 : smoothstep(-0.02, 0.02, x - ${f(MINE.wide / 2 * 0.815)} * pow(sin(3.14159265 * t), 0.62)); }
float dry(vec2 p) { float k = dryIn(uHull, p); for (int i = 0; i < ${FRIENDS}; i++) if (uHulls[i].w > 0.5) k = min(k, dryIn(uHulls[i], p)); return k; }
`;
/** How the water leans at a place (x, z), and more so where the boat has just been. */
const LEANS = /* glsl */`
uniform float uSeconds; uniform vec4 uBoat; // where it is, how fast it goes, how much it has stirred the water
vec2 leans(vec2 p, float far) {
  float t = uSeconds, k = 1.0 / (1.0 + far * 0.035);
  vec2 s = vec2(0.0042 * sin(p.x * 0.71 + p.y * 0.33 + t * 0.53) + 0.0030 * sin(p.y * 1.31 - p.x * 0.47 - t * 0.71), 0.0044 * sin(p.y * 0.64 - p.x * 0.29 + t * 0.47) + 0.0031 * sin(p.x * 1.19 + p.y * 0.38 + t * 0.66)) + k * vec2(0.0026 * sin(p.x * 3.7 + p.y * 1.9 - t * 1.3), 0.0026 * sin(p.y * 4.1 - p.x * 1.4 + t * 1.1));
  vec2 d = p - uBoat.xy; float r = length(d) + 1e-3; s += d / r * uBoat.w * 0.055 * exp(-r * 0.24) * sin(r * 2.7 - t * 4.2) * k; return s;
}
`;
export const WATER_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix, uRoom; in vec3 position; out vec3 vW; out float vDeep;
void main() { vW = vec3(position.x, ${f(LAKE.water)}, position.z); vDeep = position.y; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vW, 1.0); }`;
export const WATER_FRAGMENT = /* glsl */`precision highp float;
uniform vec3 uEyeAt, uSkyTint, uSunTint_, uSunAt, uLampTint; uniform vec4 uLamps[${LAMPS}]; // where a flame burns, and how bright
uniform float uWorms; in vec3 vW; in float vDeep; out vec4 o;
${LEANS}${HULL}
void main() {
  vec3 to = uEyeAt - vW; float far = length(to); vec3 v = to / far; vec2 s = leans(vW.xz, far); vec3 N = normalize(vec3(-s.x, 1.0, -s.y)), R = reflect(-v, N); R.y = max(R.y, 0.0008); R = normalize(R);
  float F = 0.022 + 0.978 * pow(1.0 - max(dot(N, v), 0.0), 5.0);
  // What it throws back: the dark with a little of the glow of the ceiling in it, brighter towards the wall with the lamps;
  vec3 back = vec3(0.0024, 0.0072, 0.0098) * (0.55 + 0.45 * uWorms) * (0.5 + 0.5 * smoothstep(0.0, 0.5, R.y));
  // every flame, drawn out long by the small waves, and the lit rock round it;
  for (int i = 0; i < ${LAMPS}; i++) {
    if (uLamps[i].w <= 0.0) continue; vec3 L = uLamps[i].xyz - vW; float d = length(L); L /= d; vec3 q = R - L; vec2 side = normalize(vec2(-L.z, L.x) + 1e-5); float a = dot(q.xz, side), b = q.y, wide = 0.020 / d + 0.0035, tall = 0.055 / d + 0.030;
    back += step(0.0, dot(R.xz, L.xz)) * uLampTint * vec3(1.0, 0.60, 0.29) * uLamps[i].w * (1.5 * exp(-a * a / (wide * wide) - b * b / (tall * tall)) + 0.030 / (1.0 + 0.02 * d * d) * exp(-a * a * 46.0 - b * b * 26.0));
  }
  // the hole in the ceiling, and the beam that hangs from it.
  { float t = (${f(LAKE.high)} - vW.y) / R.y; vec2 q = vW.xz + R.xz * t - vec2(${f(LIGHT.x)}, ${f(LIGHT.z)}); back += (uSkyTint * 0.95) * smoothstep(${f(LIGHT.r * 1.15)}, ${f(LIGHT.r * 0.85)}, length(q)); vec2 p = vec2(${f(LIGHT.x)}, ${f(LIGHT.z)}) - vW.xz, r = R.xz; float k = dot(p, r) / max(dot(r, r), 1e-5); vec2 m = p - r * k; back += (uSkyTint * 0.030 + uSunTint_ * 0.0022) * step(0.0, k) * exp(-dot(m, m) / ${f(LIGHT.r * LIGHT.r * 1.7)}) * smoothstep(${f(LAKE.high)}, 6.0, vW.y + R.y * k); }
  // Where the beam falls into it the water itself is bright, blue-green, and grows dark again all round.
  vec2 fall = vec2(${f(LIGHT.x)}, ${f(LIGHT.z)}) - uSunAt.xz * (${f(LAKE.high)} / max(uSunAt.y, 0.05)), e = vW.xz - fall; float r1 = length(e) / ${f(LIGHT.r)}, sun = step(0.06, uSunAt.y) * (0.40 * smoothstep(1.35, 0.75, r1 + 0.10 * sin(e.x * 2.3 + uSeconds * 0.8) * sin(e.y * 2.7 - uSeconds * 0.6)) + 0.075 * exp(-r1 * 0.85)); vec2 u = vW.xz - vec2(${f(LIGHT.x)}, ${f(LIGHT.z)}); float under = 0.105 * exp(-dot(u, u) / 60.0) + 0.028 * exp(-length(u) * 0.075);
  vec3 body = vec3(0.0007, 0.0024, 0.0034) + vec3(0.07, 0.62, 0.60) * (uSunTint_ * sun * 0.42 + uSkyTint * under);
  float veil = 1.0 - exp(-max(vDeep, 0.0) * 1.9); o = vec4(body * veil * (1.0 - F) + back * F, 1.0 - (1.0 - F) * (1.0 - veil)) * smoothstep(-0.02, 0.012, vDeep) * dry(vW.xz);
}`;
/** The lights of the ceiling: glow-worms, thousands. With `uMirror` 1 the same ones as the water shows them. */
export const WORM_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform vec3 uEyeAt; uniform float uMirror, uWorms, uHigh; in vec3 position; in vec2 aDice; out float vMuch;
${LEANS}${HULL}
void main() {
  vec3 p = position; float glow = 0.55 + 0.45 * sin(uSeconds * (0.25 + 0.5 * aDice.y) + aDice.y * 60.0), much = aDice.x * glow * uWorms, far = distance(p, uEyeAt); vec4 at;
  if (uMirror > 0.5) {
    // Where the line from the eye to the light that hangs upside down under the water goes through its surface: there it is seen, and there it lies for whatever is in front of it.
    vec3 q = vec3(p.x, ${f(2 * LAKE.water)} - p.y, p.z); float k = (${f(LAKE.water)} - uEyeAt.y) / (q.y - uEyeAt.y); vec3 w = uEyeAt + (q - uEyeAt) * k; vec2 s = leans(w.xz, distance(w, uEyeAt)); q.xz -= s * 2.0 * (p.y - w.y); w = uEyeAt + (q - uEyeAt) * ((${f(LAKE.water)} - uEyeAt.y) / (q.y - uEyeAt.y));
    float c = clamp((uEyeAt.y - w.y) / max(distance(uEyeAt, w), 0.01), 0.0, 1.0); much *= (0.10 + 0.95 * pow(1.0 - c, 2.6)) * dry(w.xz);
    // (The end of the paved way lies under a hand's breadth of clear water, in the light of a lamp: there one sees the stones and not the water, and lights on them would seem to shine through them.)
    much *= 1.0 - step(abs(w.x - ${f(PATH.x)}), ${f(PATH.half + 0.06)}) * step(${f(PATH.to - 0.06)}, w.z); at = projectionMatrix * viewMatrix * uRoom * vec4(w + normalize(uEyeAt - w) * 0.012, 1.0);
  } else at = projectionMatrix * viewMatrix * uRoom * vec4(p, 1.0);
  // (However far away: never smaller than one can see it, but then so much weaker.)
  float size = uHigh * (0.10 + 0.12 * aDice.x) / max(far, 1.0), small = max(size, 2.4); vMuch = much * min(1.0, 0.35 + 0.65 * size / small) * 3.1; gl_PointSize = min(small, 14.0); gl_Position = at;
}`;
export const WORM_FRAGMENT = /* glsl */`precision highp float; in float vMuch; out vec4 o;
void main() { vec2 q = gl_PointCoord * 2.0 - 1.0; float d = dot(q, q), g = exp(-d * 3.4) - 0.033; o = vec4(vec3(0.16, 0.72, 0.86) * max(g, 0.0) * vMuch + vec3(0.30, 0.42, 0.42) * exp(-d * 16.0) * vMuch, 0.0); }`;
/** Whatever stirs the water makes it shine: a flat piece for every blade, drop and wake. It begins small, where the blade is, and spreads. aSpot: x, z, how large, when; aHow: how much, how it is drawn out and which way (0: a ring), a number of its own. */
export const GLOW_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform float uSeconds; in vec2 aCorner; in vec4 aSpot, aHow; out vec2 vC, vW; flat out vec4 vHow; flat out float vAge;
void main() { vAge = uSeconds - aSpot.w; float on = step(0.001, aHow.x) * step(0.0, vAge) * step(vAge, 7.0), r = aSpot.z * on * (aHow.y < 0.01 ? 1.0 : 1.12 - 0.80 * exp(-vAge * 1.7)), c = cos(aHow.z), s = sin(aHow.z); vec2 q = aCorner * vec2(1.0, 1.0 + aHow.y) * r; vW = aSpot.xy + vec2(q.x * c - q.y * s, q.x * s + q.y * c); vC = aCorner; vHow = aHow; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vW.x, ${f(LAKE.water + 0.006)}, vW.y, 1.0); }`;
const DOTS = /* glsl */`
float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
float soft(vec2 p) { vec2 i = floor(p), k = fract(p); k = k * k * (3.0 - 2.0 * k); return mix(mix(dice(i), dice(i + vec2(1.0, 0.0)), k.x), mix(dice(i + vec2(0.0, 1.0)), dice(i + vec2(1.0, 1.0)), k.x), k.y); }
/** Single ones that are brighter than the rest: each flares up in its own moment. */
float dots(vec2 w, float t) { float s = 0.0; for (int k = 0; k < 2; k++) { vec2 g = w * (k == 0 ? 9.0 : 21.0), i = floor(g), c = fract(g) - 0.5; float a = dice(i + float(k) * 7.0); c += 0.32 * vec2(dice(i + 3.1) - 0.5, dice(i + 9.7) - 0.5); s += step(0.62, a) * exp(-dot(c, c) * 34.0) * (0.5 + 0.5 * sin(t * (1.0 + 3.0 * a) + a * 40.0)); } return s; }
`;
export const GLOW_FRAGMENT = /* glsl */`precision highp float; uniform float uSeconds; in vec2 vC, vW; flat in vec4 vHow; flat in float vAge; out vec4 o;
${DOTS}${HULL}
void main() {
  // (Many clouds lie over each other in the way of a blade: each is thin, and has no edge.)
  float d = length(vC), edge = (vHow.y < 0.01 ? smoothstep(1.0, 0.55, d) : smoothstep(1.0, 0.0, d)) * dry(vW); if (edge <= 0.0) { o = vec4(0.0); return; } // (Nothing is there from one moment to the next: a cloud swells up, a ring a little faster.)
  float comes = smoothstep(0.0, vHow.y < 0.01 ? 0.22 : 0.60, vAge) * smoothstep(7.0, 5.0, vAge), fade = exp(-max(vAge - 0.25, 0.0) * 0.85) * comes, turn = 1.6 * soft(vW * 1.7 + vAge * 0.10); vec2 w = vW + 0.22 * vec2(sin(turn * 4.0 + vW.y * 3.0), cos(turn * 4.0 - vW.x * 3.0));
  float cloud = soft(w * 3.1 + 5.0) * 0.6 + soft(w * 7.3 - 2.0) * 0.4, swirl = smoothstep(0.34, 0.92, cloud); swirl *= 0.45 + 0.55 * swirl;
  // A drop makes rings that run outwards; a blade and a boat leave a cloud behind.
  float ring = vHow.y < 0.01 ? exp(-pow((d - 0.08 - 0.80 * (1.0 - exp(-vAge * 0.75))) / (0.045 + 0.02 * vAge), 2.0)) + 0.45 * exp(-pow((d - 0.50 * (1.0 - exp(-vAge * 0.75))) / 0.06, 2.0)) : 0.0;
  float much = vHow.x * edge * fade * (vHow.y < 0.01 ? 0.75 * ring + 0.20 * swirl * exp(-d * 3.0) : swirl * (0.35 + 0.65 * edge)), stars = vHow.x * edge * comes * exp(-vAge * 0.50) * dots(vW, uSeconds) * (0.3 + swirl);
  o = vec4(vec3(0.014, 0.50, 0.70) * much + vec3(0.12, 0.90, 1.00) * (stars * 0.75 + much * much * 0.50), 0.0);
}`;
/** Something very large goes by below: one sees nothing of it but the light it makes with its sides. In its own space it swims to +y, 1 is half its length. */
export const DEEP_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform vec4 uGiant; in vec2 aCorner; out vec2 vC, vW; // where its middle is, which way it swims, how much of it is to be seen
void main() { float s = sin(uGiant.z), c = cos(uGiant.z); vec2 q = aCorner * vec2(7.5, 15.0); vW = uGiant.xy + vec2(q.x * c + q.y * s, q.x * s - q.y * c); vC = q / 13.0; gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(vW.x, ${f(LAKE.water + 0.004)}, vW.y, 1.0); }`;
export const DEEP_FRAGMENT = /* glsl */`precision highp float; uniform float uSeconds; uniform vec4 uGiant; in vec2 vC, vW; out vec4 o;
${DOTS}${HULL}
void main() {
  // (A whale from above: its body bends like a slow whip, the more the farther back; two long flippers, and flukes.)
  float t = uSeconds * 0.85, y = vC.y, bend = 0.050 * sin(t - y * 2.6) * smoothstep(0.7, -1.0, y); vec2 q = vec2(vC.x - bend, y); float k = clamp((0.92 - q.y) / 1.72, 0.0, 1.0), half_ = 0.205 * pow(sin(3.14159 * pow(k, 0.62)), 0.85) * step(q.y, 0.92) * step(-0.80, q.y) + 0.018;
  float body = max(abs(q.x) - half_, max(q.y - 0.92, -0.84 - q.y));
  vec2 a = vec2(abs(q.x) - 0.15, q.y - 0.36 + 0.03 * sin(t * 0.7)); a = vec2(a.x * 0.80 - a.y * 0.60, a.x * 0.60 + a.y * 0.80); float arm = length(vec2(max(abs(a.x - 0.20) - 0.17, 0.0), a.y + 0.10 * a.x)) - 0.042 * (1.0 - 0.6 * clamp(a.x / 0.4, 0.0, 1.0));
  vec2 l = vec2(abs(q.x), q.y + 0.86); float fluke = max(abs(l.y + 0.16 * l.x - 0.10 * l.x * l.x) - 0.060 * smoothstep(0.33, 0.02, l.x), l.x - 0.32), d = min(body, min(arm, fluke));
  float cloud = soft(vW * 1.1 + vec2(t * 0.1, 0.0)) * 0.6 + soft(vW * 2.9) * 0.4, rim = exp(-abs(d) * 34.0) * (0.45 + 0.8 * cloud) + 0.35 * exp(-max(d, 0.0) * 9.0) * cloud * step(0.0, d) + 0.10 * smoothstep(0.02, -0.10, d) * cloud, wake = 0.30 * smoothstep(-0.55, -1.1, y) * exp(-q.x * q.x * 14.0) * cloud;
  float edge = smoothstep(1.15, 0.85, abs(y)) * smoothstep(0.575, 0.42, abs(vC.x)); rim += wake; o = vec4((vec3(0.006, 0.17, 0.25) * rim + vec3(0.05, 0.42, 0.50) * dots(vW, uSeconds) * rim * 0.8) * edge * dry(vW) * uGiant.w, 0.0);
}`;
/** The beam under a hole, even without a sun: a pale column, brightest where it comes in. aCorner: to the side, down. */
export const COLUMN_VERTEX = /* glsl */`precision highp float;
uniform mat4 viewMatrix, projectionMatrix, uRoom; uniform vec3 uEyeAt; uniform vec4 uFrom; uniform float uTo; in vec2 aCorner; out vec2 vC; // the hole: where, how wide; how far down it goes
void main() { float k = 0.5 - 0.5 * aCorner.y, y = mix(uFrom.y, uTo, k), r = uFrom.w * (1.0 + 0.55 * k); vec2 d = uFrom.xz - uEyeAt.xz; d = vec2(-d.y, d.x) / max(length(d), 0.2); vC = vec2(aCorner.x, k); gl_Position = projectionMatrix * viewMatrix * uRoom * vec4(uFrom.x + d.x * aCorner.x * r, y, uFrom.z + d.y * aCorner.x * r, 1.0); }`;
export const COLUMN_FRAGMENT = /* glsl */`precision highp float; uniform vec3 uSkyTint, uSunTint_; uniform float uSeconds, uMuch; in vec2 vC; out vec4 o;
void main() { float a = max(0.0, 1.0 - vC.x * vC.x), s = 0.86 + 0.14 * sin(vC.x * 7.0 + 0.6 * sin(uSeconds * 0.11)) * sin(vC.x * 17.0 + 2.0); o = vec4((uSkyTint + 0.05 * uSunTint_) * uMuch * a * sqrt(a) * s * mix(1.0, 0.42, vC.y) * smoothstep(1.0, 0.985, vC.y) * smoothstep(0.0, 0.02, vC.y), 0.0); }`;

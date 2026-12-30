// The salt flat: a finger of water that mirrors the whole sky, pale crust in plates with raised rims between, and where it is
// thin dark wet crust. What lies where is worked out as in `crustAt` (world/lands.ts): change both together.
import { HEAVEN_GLSL } from "./heaven.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { CELLS } from "./clipmap";
import { GROUND_GLSL } from "./sand.glsl";
import { SHADED } from "./storm/air.glsl";
import { BODY_GLSL } from "./figure";
import { SALT, WATER, WIDE } from "../world/lands";
import { Matrix4 } from "three";

/** Places where something has stirred the water: so many at most. */
export const WAKES = 12;
/** What the salt's shader needs besides what all ground knows. */
export const saltUniforms = {
  uStirred: { value: new Float32Array(WAKES * 4) }, /** A circle round all of them (its middle, how wide), and how many there are. */ uStirring: { value: [0, 0, 0, 0] }, uShores: { value: 0 },
  /** How deep in the salt the eye is (m), and how fast that grows eastwards and southwards. */
  uDeep: { value: [0, 0, 0] },
  /** Where the crust has broken: its middle (xz), how wide, whether at all. */
  uBroken: { value: [0, 0, 1, 0] },
  /** The aircraft upside down: its picture, and how a place in the picture finds it (scale xy, offset zw). */
  uTwin: { value: null as unknown }, uTwinAt: { value: [0, 0, 0, 0] }, uTwinOn: { value: 0 },
  /** The same for all that stands still: rocks, havens, wrecks. */
  uStill: { value: null as unknown }, uStillAt: { value: [0, 0, 0, 0] }, uStillOn: { value: 0 },
  /** How wide and how high the view is (as in the eye's projection), and how much of the way from the eye over the water to the aircraft lies behind the water. */
  uLens: { value: [1, 1, 0.5] },
  /** The storm as it hung before the last picture, and how a place in the scene finds it there; 1 while there is one. */
  uHung: { value: null as unknown }, uHungAt: { value: new Matrix4() }, uHungOn: { value: 0 },
};

export const SALT_FRAGMENT = "#define MIRRORS\n" + GROUND_GLSL + HEAVEN_GLSL + STEEP_NOISE_GLSL + BODY_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
in highp vec4 vClip;
uniform highp sampler2DArray uShape;
uniform sampler2D uTwin, uStill;
uniform vec2 uOrigin, uWrap[RINGS];
uniform vec3 uAt[RINGS];
uniform vec4 uStirred[${WAKES}]; // where the water has been stirred (xz), how far the ring has run (m), how much; less than 0: a small one, from a foot, and 4 more for each time it is larger than that
uniform vec4 uStirring; uniform float uShores; uniform vec3 uDeep;
uniform vec4 uBroken;
uniform vec4 uTwinAt, uStillAt; uniform float uTwinOn, uStillOn, uHungOn; uniform vec3 uLens; uniform highp sampler2D uHung; uniform mat4 uHungAt;
const float LEVEL = ${SALT.toFixed(1)};

// The scene's zero point moves on in steps of 1024 m. A pattern that comes back a whole number of times in that way does not notice.
const mat2 SLANT = mat2(3.0, -4.0, 4.0, 3.0); // turned aside, and five times finer
vec4 pattern(sampler2D from, vec2 p, vec2 px, vec2 py, float times) { float k = times / 1024.0; return textureGrad(from, p * k, px * k, py * k); }

// The same for waves on water: never finer than "least" allows, or a mirror image in it would fray.
vec2 waves(vec2 p, float foot, float times, float least) { float k = times / 1024.0; return textureLod(uVeil, p * k, max(log2(foot * k * float(textureSize(uVeil, 0).x)), least)).zw - 0.5; }

// The rings at a place: how the water leans there (xy), and how its rounding gathers the sun on the ground below (z).
vec3 rings(vec2 p, vec2 px, vec2 py, float foot) {
  vec3 sum = vec3(0.0);
  for (int i = 0; i < ${WAKES}; i++) {
    vec4 s = uStirred[i];
    if (float(i) >= uStirring.w) break;
    vec2 d = p - s.xy; float r = max(length(d), 0.03), x = r - s.z; d /= r;
    if (s.w > 0.0) {
      // (A slow round swell, and the fine ripples that tear a mirror image into slivers.)
      if (abs(x) < 9.0) sum.xy += d * (0.09 * cos(x * 2.4) * exp(-x * x * 0.16) + 0.16 * cos(x * 9.0) * exp(-x * x * 0.09) * smoothstep(0.12, 0.03, foot)) * s.w * smoothstep(0.35, 0.05, foot);
    } else if (x < 1.0) {
      // Round a foot: one clear edge in front, behind it the shorter waves that do not keep up with it. (No foot is round: each ring is drawn out a little, another way each time, and stronger here than there.)
      float a = s.x * 5.0 + s.y * 3.0, lies = dot(d, vec2(cos(a), sin(a))), big = floor(s.w * -0.25), wide = 1.0 / (1.0 + big); x = (x + 0.05 * s.z * (lies * lies - 0.5)) * wide; r *= wide;
      // Where they come closer together than pixels can show they go flat, each part of the ring for itself.
      float k = 58.0 - 44.0 * x, turn = x * (58.0 - 22.0 * x);
      sum += vec3(d * cos(turn), sin(turn)) * ((-s.w - 4.0 * big) * (0.8 + 0.4 * lies) * exp(x > 0.0 ? -x * x * 260.0 : x * 2.3) * sqrt(0.10 / (r + 0.10)) * smoothstep(0.02, 0.22, r) * smoothstep(2.6, 0.9, (abs(dot(d, px)) + abs(dot(d, py))) * k * wide));
    }
  }
  return sum;
}

// Height of the ground, from the ring that reaches there.
float standsAt(vec2 p) {
  vec2 d = abs(p - uEye.xz);
  int ring = clamp(int(ceil(log2(max(max(d.x, d.y), 1.0) / ${(CELLS / 2 - 8).toFixed(1)}))), vRing, RINGS - 1);
  vec2 h = textureLod(uShape, vec3((p + uWrap[ring]) / (uAt[ring].z * ${CELLS.toFixed(1)}), float(ring)), 0.0).xy;
  return h.x + h.y;
}

// What stands on the shore and is seen in the water: how much of it there is in a direction (a), and its light.
vec4 shores(vec3 from, vec3 d) {
  // (Not where the way goes out into the salt, or where the last dunes are farther off than one looks: that is most of it.)
  if (uDeep.x + dot(from.xz - uEye.xz, uDeep.yz) + min(dot(d.xz, uDeep.yz), 0.0) * 2900.0 > ${(WIDE + 1400).toFixed(1)}) return vec4(0.0);
  float t = 14.0, most = 0.0, at = 0.0;
  for (int i = 0; i < 13; i++) {
    vec3 p = from + d * t;
    if (p.y > LEVEL + 370.0) break; // (no dune by the salt is as high)
    float over = (standsAt(p.xz) - p.y) / (t * 0.02 + 0.5);
    if (over > most) { most = over; at = t; }
    if (most >= 1.0) break;
    t *= 1.56;
  }
  if (most <= 0.0) return vec4(0.0);
  vec3 p = from + d * at, open = max(uSky0 + uSkyY * 0.7, 0.0);
  // Seen from below and from far off a dune is one warm tone, brighter where it faces the sun.
  float faces = clamp(0.55 - 0.6 * dot(normalize(d.xz + 1e-5), uLamp.xz), 0.12, 1.0);
  return vec4(vec3(0.56, 0.455, 0.335) * (uSunLight * faces * (0.25 + 0.75 * uLamp.y) + open * 0.5 + uBounce * 0.2), min(most, 1.0) * smoothstep(9000.0, 5000.0, at));
}

// The wall of the storm as the water shows it, its light and how much of it there is. It is read from the picture of the storm itself, at the place where the way from the water meets the wall. Beyond the edge
// of that picture it goes on without a seam: nobody can compare. While there is no picture it is made up from its great shapes.
vec4 wall(vec3 from, vec3 d) {
  if (uStorm.w <= 0.0) return vec4(0.0);
  float s = stormBefore(from, uEye), into = -dot(d.xz, uStorm.xy);
  if (into < 0.01) return vec4(0.0);
  // (Under its front there is nothing else to be seen.)
  float t = max(s, 0.0) / into; vec3 p = from + d * t;
  vec2 r = vec2(dot(p.xz, vec2(-uStorm.y, uStorm.x)), p.y) / 2300.0 + vec2(uTime * 0.0021, -uTime * 0.0034);
  float billows = textureLod(uVeil, r, 2.0).y * 0.6 + textureLod(uVeil, r * 3.1, 1.0).z * 0.4, tall = uStorm.w * (0.62 + 0.75 * billows), top = 1.0 - smoothstep(tall * 0.86, tall * 1.04, p.y);
  vec4 h = uHungAt * vec4(p.x, max(p.y, ${(SALT + 16).toFixed(1)}), p.z, 1.0); vec2 q = h.xy / max(h.w, 0.01) * 0.5 + 0.5, over = abs(q - 0.5);
  if (uHungOn > 0.0 && h.w > 0.01 && over.x < 2.5 && over.y < 2.5) {
    // (Its image beyond the edge is another part of it, or one would see it fold.)
    vec2 on = 1.0 - abs(mod(q, 2.0) - 1.0); float fold = smoothstep(0.80, 0.97, q.y); vec4 hung = textureLod(uHung, on, 0.0);
    if (fold > 0.0) { vec4 other = textureLod(uHung, vec2(0.93 - 0.74 * on.x, on.y), 0.0); float full = 1.0 - other.a; hung.rgb = mix(hung.rgb, other.rgb / max(full, 0.1) * (1.0 - hung.a), fold * smoothstep(0.6, 0.95, full)); }
    return vec4(hung.rgb, 1.0 - hung.a) * mix(1.0, top, smoothstep(0.42, 0.60, over.y));
  }
  float cover = top * uStormThin * exp(-t / 11000.0), behind = max(dot(uLamp.xz, -uStorm.xy), 0.0);
  vec3 light = vec3(${SHADED.join(", ")}) * max(uSky0, 0.0) * 0.95 + vec3(0.62, 0.36, 0.17) * uSunLight * (0.16 + 0.42 * p.y / tall) * smoothstep(0.30, 0.68, billows) * (1.0 - 0.85 * behind);
  return vec4(light, 1.0) * cover;
}

${GROWN_GLSL}
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround);
  float foot = max(length(px), length(py));
  // Between the last dunes the salt stands like water: what is higher than it is sand.
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph); s.told = mix(s.told, b.told, vMorph);
  }
#ifdef ALONE
  const bool known = true;
#else
  bool known = vDeep > ${WIDE.toFixed(1)} + 10.0 * uPoint[vRing];
#endif
  vec2 q0 = SLANT * vGround, qx = SLANT * px, qy = SLANT * py;
  vec2 at = vGround + uOrigin, r = patches(at);
  vec4 broad = textureLod(uVeil, at / 1870.0, 1.0), small = anew(vGround.yx, 19.0, 1.6, foot, r, 5.0);
  small = mix(small, vec4(0.5), 0.85 * smoothstep(0.35, 2.2, foot)); // (from high up its likeness with itself would show)
#ifdef ALONE
  float up = 0.0, share = 1.0;
#else
  float up = vPos.y - LEVEL, share = 1.0 - smoothstep(0.25 + 1.1 * small.y, 0.7 + 2.6 * small.y, up);
  if (share < 0.004) discard;
#endif

  if (!known) s.told = vec2(noise(at / 3700.0, 411u) + 0.42 * noise(at / 1150.0, 412u) + 0.12 * noise(at / 230.0, 413u), noise(at / 410.0, 414u));
  float lies = s.told.x + (small.y - 0.5) * 0.035 + (broad.y - 0.5) * 0.02;
  float edge = clamp(foot / 3000.0, 0.012, 0.05), water = smoothstep(${WATER.toFixed(2)} - edge, ${WATER.toFixed(2)} + edge, lies);
  float thin = (1.0 - water) * max(smoothstep(${(WATER - 0.17).toFixed(2)}, ${(WATER - 0.1).toFixed(2)}, lies), smoothstep(0.40, 0.48, s.told.y + (small.z - 0.5) * 0.10));

  // Round the last crests of the dunes a rim of wet, salty sand has dried up.
  float rises = smoothstep(0.012, 0.09, up);
  water *= 1.0 - rises; thin = mix(thin, 0.55 * (1.0 - smoothstep(0.1, 1.3, up)), rises);
  // Where something has broken in, dark water has come up between the pieces.
  float hole = 0.0, shards = 0.0;
  if (uBroken.w > 0.0) {
    float gone = length(vGround - uBroken.xy) / uBroken.z;
    if (gone < 1.6) { vec4 cells = pattern(uCrust, vGround, px, py, 113.0); float torn = gone + (cells.w - 0.5) * 0.7 + (small.y - 0.5) * 0.3; hole = smoothstep(0.86, 0.80, torn); shards = smoothstep(1.45, 1.0, torn) * (1.0 - hole) * (0.4 + 0.6 * cells.z); water = max(water, hole); thin = max(thin * (1.0 - hole), 0.8 * shards); }
  }

  // --- The water: a finger deep, with hardly any waves: a breath of wind here and there, and what stirs it.
  float damp = thin * smoothstep(0.44, 0.60, small.y * 0.7 + broad.z * 0.3), breath = 0.0, calm = 1.0 - smoothstep(0.03, 0.7, foot); vec3 stirred = vec3(0.0); vec2 wave = vec2(0.0);
  if (max(water, damp) > 0.004) {
    if (calm > 0.0) {
      breath = smoothstep(0.50, 0.72, pattern(uVeil, vGround - uTime * uWind * 2.1, px, py, 1.0).y);
      wave = (waves(vGround - uTime * uWind * 0.8, foot, 141.0, 4.0) * 0.030 + waves(q0 + uTime * uWind.yx * 4.7, foot * 5.0, 11.0, 3.5) * 0.034) * (0.12 + breath) * calm;
    }
    if (uStirring.w > 0.0 && distance(vGround, uStirring.xy) < uStirring.z) { stirred = rings(vGround, px, py, foot); wave += stirred.xy; }
  }
  // Close by one sees through it: the crust goes on below, and its highest rims stand out of the water. (From farther off, and from the air, it is a mirror and nothing else.)
  float near = water * (1.0 - hole) * (1.0 - smoothstep(16.0, 46.0, dist)), deep = smoothstep(0.0, 0.30, lies - ${WATER.toFixed(2)} + (broad.w - 0.5) * 0.25), bare = 0.0;

  // --- The crust: plates with raised rims, lesser ones inside of them, and grains.
  vec3 ground = vec3(0.60, 0.59, 0.57); vec2 g = vec2(0.0); float rim = 0.0, sparkle = 0.0, grain = 0.5;
  if (water < 0.996 || near > 0.0) {
    // (The widest ridges, those between whole fields, are left out under water: nobody misses them there, and it is two pictures less to read.)
    float dry = water < 0.996 ? 1.0 - smoothstep(0.90, 0.996, water) * smoothstep(58.0, 48.0, dist) : 0.0;
    float a = 1.0 - smoothstep(0.12, 0.70, foot), b = 1.0 - smoothstep(0.02, 0.11, foot), far = (1.0 - smoothstep(0.9, 5.0, foot)) * dry;
    // (What is finer than a pixel is not even looked up. And what lies under water wavers with it, a little more than it would: that is how one sees that there is any.)
    vec2 lay = vGround - wave * 0.16 * near;
    vec4 plates = vec4(0.5, 0.5, 0.0, 0.5), wide = vec4(0.5, 0.5, 0.0, 0.5);
    if (a > 0.0) plates = anew(uCrust, lay * (23.0 / 1024.0), px * (23.0 / 1024.0), py * (23.0 / 1024.0), r, 7.0);
    if (far > 0.0) wide = anew(uCrust, q0 / 1024.0, qx / 1024.0, qy / 1024.0, r, 9.0);
    vec4 great = vec4(0.5, 0.5, 0.0, 0.5);
    if (dry > 0.0) great = mix(great, textureGrad(uCrust, at.yx / 1370.0, px.yx / 1370.0, py.yx / 1370.0), dry);
    // (Salt that lies under water is worn smooth, here nearly level and there hardly at all: or it would look like a floor of tiles.)
    float worn = near * (0.10 + 0.72 * deep * smoothstep(0.46, 0.60, small.x)); plates.xyz = mix(plates.xyz, vec3(0.5, 0.5, 0.0), worn);
    rim = plates.z * a;
    // From high up one sees the pressure ridges between whole fields of them, for kilometres.
    float ridge = max(wide.z * far * (0.45 + 0.55 * small.y), great.z * (1.0 - smoothstep(4.0, 26.0, foot)));
    g = -(plates.xy - 0.5) * 1.15 * a - (wide.xy - 0.5) * 0.30 * far;
    if (b > 0.0) {
      vec4 fine = anew(uCrust, SLANT * lay * (23.0 / 1024.0), qx * (23.0 / 1024.0), qy * (23.0 / 1024.0), r, 11.0), grit = vec4(0.5);
      if (near < 0.996) grit = pattern(uVeil, vGround, px, py, 487.0); // (no single grain is seen through water)
      grain = mix(0.5, fine.w, b); fine.xyz = mix(fine.xyz, vec3(0.5, 0.5, 0.0), 0.6 * near);
      g += (-(fine.xy - 0.5) * 0.60 + (grit.zw - 0.5) * 0.35 * (1.0 - near)) * b; rim = max(rim, fine.z * 0.6 * b); sparkle = smoothstep(0.80, 0.92, grit.w) * b * (1.0 - near);
    }
    // (By the shore more of them, where it is deeper none.)
    if (near > 0.0) bare = near * a * smoothstep(0.48, 0.78, max(plates.z, rim) - 0.95 * deep + (small.w - 0.5) * 0.6);
    // Pale as snow where it is dry, a little warmer in the hollows of the plates; the rims stand out white.
    ground = vec3(0.90, 0.89, 0.87) * (0.87 + 0.16 * (plates.w - 0.5) * a + 0.16 * (wide.w - 0.5) * far + 0.22 * (broad.z - 0.5) + 0.20 * (small.z - 0.5));
    ground = mix(ground, vec3(0.93, 0.925, 0.91), 0.60 * rim);
    ground *= 1.0 - 0.10 * smoothstep(0.35, 0.75, great.w) * (1.0 - 0.5 * a);
    ground = mix(ground, vec3(0.97, 0.965, 0.95), 0.65 * ridge); g -= (great.xy - 0.5) * 0.35 * (1.0 - smoothstep(4.0, 26.0, foot));
    // Thin crust is dark and wet, and only its rims are white yet.
    ground = mix(ground, mix(vec3(0.135, 0.120, 0.110), vec3(0.29, 0.262, 0.238), small.z) + 0.40 * rim, thin * 0.93);
    g *= 1.0 - 0.55 * thin; g += (small.xw - 0.5) * 2.4 * shards; ground = mix(ground, vec3(0.80, 0.79, 0.77) * (0.6 + 0.8 * small.z), shards * 0.8);
  }

  // --- The light on it.
  vec3 N = normalize(vec3(-g.x, 1.0, -g.y));
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, uLamp.y);
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  vec3 colour = ground * (uSunLight * sunny * max(dot(N, uLamp), 0.0) * (1.0 - 0.25 * rim * (1.0 - uLamp.y)) + open * 0.5 * s.sky + uBounce * 0.10);
  if (sparkle > 0.0) { vec3 H = normalize(uLamp + V), M = normalize(N + vec3(fract(sparkle * 91.0) - 0.5, 0.0, fract(sparkle * 57.0) - 0.5) * 0.7); colour += uSunLight * sunny * smoothstep(0.985, 0.999, dot(M, H)) * sparkle * 3.0; }

  // --- The mirror.
  float wet = max(water, damp * (1.0 - rim)) * (1.0 - bare);
  if (wet > 0.004) {
    vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M);
    R.y = abs(R.y) + 0.0008; R = normalize(R);
    float blur = length(fwidth(V)) * 0.8 + 0.0008 + 0.010 * breath * calm;
    vec3 seen = heavenly(R, blur, 0.0);
    // (The sun itself: a small bright place that the waves draw out.)
    float off = acos(clamp(dot(R, uSun), -1.0, 1.0)), size = 0.0052 + 0.35 * blur;
    seen += uSunLight * (1.0 - uNight) * step(-0.014, uSun.y) * exp(-off * off / (size * size)) * 26.0 * (0.0052 * 0.0052) / (size * size) * uStormSky;
    vec4 stands = wall(vPos, R);
    seen = seen * (1.0 - stands.a) + stands.rgb;
    if (uShores > 0.0) { stands = shores(vPos, R); vec3 T = clear(vPos.y, vPos.y + 40.0, 1500.0); seen = mix(seen, mix(airLight(R), stands.rgb, T), stands.a * uShores); }
    if (uStillOn > 0.0) {
      vec2 q = vClip.xy / vClip.w * uStillAt.xy + uStillAt.zw + wave * vec2(0.5, 0.3);
      if (q.x > 0.0 && q.x < 1.0 && q.y > 0.0 && q.y < 1.0) { vec4 still = textureLod(uStill, q, 0.0); seen = seen * (1.0 - still.a) + still.rgb; }
    }
    if (uTwinOn > 0.0) {
      // (A slope of the water turns what one sees by twice as much, and aside the less the flatter one looks.)
      vec2 fore = -V.xz / max(length(V.xz), 1e-3), turned = 2.0 * vec2(dot(wave, vec2(-fore.y, fore.x)) * V.y, dot(wave, fore)) * uLens.z, q = (vClip.xy / vClip.w + turned * uLens.xy) * uTwinAt.xy + uTwinAt.zw;
      if (max(abs(q.x - 0.5), abs(q.y - 0.5)) < 0.5) { vec4 twin = textureLod(uTwin, q, 0.0); seen = seen * (1.0 - twin.a * uTwinOn) + twin.rgb * uTwinOn; }
    }
    if (uBodyAt.w > 0.0 && dist < 9.0) { float who = bodySeen(vPos, R); seen = mix(seen, vec3(0.10, 0.075, 0.055) * (uSunLight * 0.25 * max(uLamp.y, 0.1) + open), who); }
    // Looking straight down one sees through it to the pale ground, the flatter the more it is all sky.
    float flat_ = 1.0 - clamp(dot(V, M), 0.0, 1.0), mirror = mix(0.36, 0.985, pow(flat_, 1.35)) * (0.35 + 0.65 * water);
    // In some of the pools something lives that likes salt: rose where it is thick, turquoise where the water is clear and a little deeper. From above one sees it for kilometres.
    vec4 pools = textureLod(uVeil, at / 13700.0, 1.0), streaks = textureLod(uVeil, at / vec2(1900.0, 3100.0), 1.0);
    float lives = (pools.y - 0.5) * 1.5 + 0.35 * (streaks.z - 0.5), rose = smoothstep(0.17, 0.33, lives), blue = smoothstep(0.17, 0.33, -lives) * smoothstep(0.02, 0.20, lies - ${WATER.toFixed(2)});
    vec3 bed = mix(mix(vec3(0.46, 0.47, 0.46), mix(vec3(0.600, 0.270, 0.215), vec3(0.640, 0.430, 0.360), clamp(streaks.y * 1.8 - 0.4 + 0.8 * (small.y - 0.5), 0.0, 1.0)), rose * 0.90), mix(vec3(0.170, 0.440, 0.430), vec3(0.330, 0.540, 0.510), clamp(streaks.w * 1.8 - 0.4 + 0.8 * (small.z - 0.5), 0.0, 1.0)), blue * 0.88);
    mirror *= 1.0 - 0.16 * max(rose, blue) * (1.0 - flat_);
    vec3 below = mix(mix(bed, ground, 0.35 * (1.0 - water)), vec3(0.11, 0.095, 0.08), hole) * (uSunLight * sunny * max(uLamp.y, 0.0) * 0.72 + open * 0.42);
    if (near > 0.0) {
      // The crust lies a finger below, wet and so a little darker, in the colour of its pool; the rings throw lines of light onto it.
      vec3 through = mix(vec3(0.70, 0.725, 0.715), mix(vec3(0.51, 0.575, 0.575), bed * 1.12, max(rose, blue) * 0.85), (0.35 + 0.65 * deep) * (1.0 - 0.82 * smoothstep(0.26, 0.84, rim + (grain - 0.5) * 0.9)));
      // (Water bends the light down: even a low sun shines rather steeply onto the ground below, and no rim throws hard shade there.)
      vec3 bent = vec3(uLamp.x * 0.75, sqrt(1.0 - 0.5625 * (1.0 - uLamp.y * uLamp.y)), uLamp.z * 0.75);
      float falls = max(uLamp.y, 0.0) / bent.y * max(dot(normalize(vec3(-0.7 * g.x, 1.0, -0.7 * g.y)), bent), 0.0);
      below = mix(below, ground * through * (uSunLight * sunny * falls * clamp(1.0 + 3.2 * stirred.z, 0.5, 2.2) + open * 0.5), near);
      mirror = mix(mirror, mix(0.13, 0.985, pow(flat_, 1.6)), near);
    }
    colour = mix(colour, mix(below, seen, mirror), wet);
  }
  colour *= mix(stormShade(vPos, uEye), 1.0, 0.7 * wet);

  // Far out the ground fades into the same air as the sky above it, so there is no telling where one ends and the other begins.
  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist)), away = normalize(vec3(-V.x, abs(V.y) + 0.0005, -V.z));
  oColour = vec4(colour * T + stormAir(airLight(away), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

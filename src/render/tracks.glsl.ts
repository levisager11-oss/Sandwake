// How footprints, furrows and flying grains are drawn (see tracks.ts).
import { FIGURE_GLSL } from "./figure";
import { ACROSS, ALONG, HIGH, LASTS, LEAN, SHAPES } from "./prints";
import { PLACE_GLSL } from "./scatter/lit.glsl";
import { RUIN_SUN_GLSL } from "./scatter/sun";
import { STORM_AIR_GLSL } from "./storm/air.glsl";

/** Prints are lost to the eye at this distance (m). */
const FAR = 80;
/** After so many seconds a wet print has dried. */
export const DRIES = 20;

export const TRACKS_VERTEX = PLACE_GLSL + STORM_AIR_GLSL + RUIN_SUN_GLSL + /* glsl */`
in vec4 aShape; // where on its shape (xy); which one, 4 a grain, 5 a breath of dust, 6 where something stands, 7 a drop of water, from 8 on a wet foot; 1 or -1 for a left or right foot, or the grain's size (m)
in vec4 aLie;   // a print: its direction (sin, cos), the slope of the sand; a grain: its speed (m/s), and how the sand falls off below it
in vec3 aLife;  // when it came to be; how deep it is or how long it lasts (s); the grain's own number
uniform float uNow, uShadeOn;
uniform sampler2D uShade, uVeil;
uniform vec4 uShadeX, uShadeY;
uniform vec2 uWind, uTile[14];
out vec3 vPos;
out vec2 vAt;
out vec3 vLit;       // sun and sky that reach the place; how deep the print still is, or how thick the grain
flat out vec4 vLie;
flat out vec2 vKind; // which shape, left or right
flat out vec3 vTint; // colour of the sand here
void main() {
  vec3 at = vec3(position.x - uOrigin.x, position.y, position.z - uOrigin.y);
  float age = uNow - aLife.x, sun = stormSun(at, uEye, uLamp) * ruinSun(at, 0.10, 0.5);
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(at, 1.0), uShadeX), dot(vec4(at, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sun *= 1.0 - uShadeOn * textureLod(uShade, q * 0.5 + 0.5, 0.0).r;
  }
  vec2 land = vec2(at.z * uWind.x - at.x * uWind.y, dot(at.xz, uWind)) / 9700.0 + uTile[11], reach = reached(at);
  float region = textureLod(uVeil, land, 3.0).y * 0.7 + textureLod(uVeil, land + 0.37, 3.0).x * 0.3;
  vTint = vec3(0.60, 0.505, 0.39) * mix(mix(vec3(1.0), vec3(1.10, 0.90, 0.71), 0.75 * smoothstep(0.51, 0.62, region)), vec3(1.05, 1.07, 1.10), 0.7 * smoothstep(0.48, 0.38, region));
  vLit = vec3(sun * reach.x, reach.y, 0.0); vLie = aLie; vKind = aShape.zw; vAt = aShape.xy;
  if (aShape.z < 3.5) {
    float dist = distance(at, uEye);
    vLit.z = aLife.y * (1.0 - smoothstep(${(LASTS * 0.4).toFixed(1)}, ${LASTS.toFixed(1)}, age)) * (1.0 - smoothstep(${(FAR * 0.6).toFixed(1)}, ${FAR.toFixed(1)}, dist));
    vPos = at;
    // Its place is that of the sand, only its depth is drawn towards the eye: it neither flickers nor sinks in.
    gl_Position = vLit.z <= 0.0 && aShape.z < 2.5 || age > ${LASTS.toFixed(1)} ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(at);
    return;
  }
  if (aShape.z > 7.5) {
    // (How wet it still is. It dries at first quickly and then for long.)
    float left = 1.0 - age / ${DRIES.toFixed(1)}; vPos = at;
    vLit.z = aLife.y * left * (1.0 - smoothstep(18.0, 40.0, distance(at, uEye)));
    gl_Position = left <= 0.0 || vLit.z <= 0.004 ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(at);
    return;
  }
  if (aShape.z > 6.5) {
    // A drop flies its bow and is gone in the water. A camera sees it as a short streak, drawn out along its way.
    vec3 v = vec3(aLie.x, aLie.y - 9.8 * age, aLie.z), p = at + vec3(aLie.x, aLie.y - 4.9 * age, aLie.z) * age; vec4 seen = viewMatrix * vec4(p, 1.0);
    vec2 goes = (viewMatrix * vec4(v, 0.0)).xy / 110.0; float far = max(length(goes), 1e-4), least = -seen.z * 0.0009, size = aShape.w * 0.5, wide = max(size, least);
    goes /= far; seen.xy += goes * aShape.y * (wide + 0.5 * far) + vec2(-goes.y, goes.x) * aShape.x * wide;
    vLit.z = min(1.0, size / least) * (0.55 + 0.45 * size / (size + 0.5 * far)); vPos = p; vLie.x = aLife.z;
    gl_Position = age < 0.0 || age > aLife.y || p.y < at.y - 0.05 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
    return;
  }
  if (aShape.z > 5.5) {
    vLit.z = aLife.y; vPos = at;
    gl_Position = aLife.y <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(at);
    return;
  }
  // A grain flies its bow, comes down and runs on a little.
  float gone = age / aLife.y, on = (1.0 - exp(-1.6 * age)) / 1.6, dust = aShape.z - 4.0;
  vec3 p = at + vec3(aLie.x, 0.0, aLie.z) * on;
  p.y = dust > 0.5 ? at.y + aLie.y * on : max(at.y + aLie.y * age - 4.9 * age * age, at.y - aLie.w * length(aLie.xz) * on);
  float size = aShape.w * (1.0 + dust * 3.0 * gone);
  // Never thinner than a pixel is wide, but fainter then.
  vec4 seen = viewMatrix * vec4(p, 1.0);
  float least = -seen.z * 0.0009, thin = min(1.0, size / least);
  seen.xy += aShape.xy * max(size, least);
  vLit.z = thin * thin * (dust > 0.5 ? 0.16 * gone * (1.0 - gone) * 4.0 : 1.0 - smoothstep(0.7, 1.0, gone));
  vPos = p; vLie.x = aLife.z;
  gl_Position = age < 0.0 || gone >= 1.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * seen;
}
`;

export const TRACKS_FRAGMENT = FIGURE_GLSL + /* glsl */`
uniform sampler2D uPrints;
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce;
uniform float uDirect, uNight;
in vec3 vPos; in vec2 vAt; in vec3 vLit;
flat in vec4 vLie; flat in vec2 vKind; flat in vec3 vTint;
out vec4 oColour; // light added, and in alpha the share of what lies below that stays (more than 1 where a side faces the sun)
vec3 around(vec3 n) { return max(uSky0 + n.x * uSkyX + n.y * uSkyY + n.z * uSkyZ, 0.0) * 0.49; }
// What sand that leans this way gives back, as in sand.ts. sun, sky: what of both arrives.
vec3 given(vec3 n, vec3 v, float sun, float sky) {
  float nl = dot(n, uLamp), lit = max(nl, 0.0), nv = clamp(dot(n, v), 0.02, 1.0), s = dot(uLamp, v) - nl * nv;
  float rough = lit * (0.76 + 0.36 * s / (s > 0.0 ? max(max(nl, nv), 0.05) : 1.0)) * pow(clamp(lit / max(uLamp.y, 0.05), 0.05, 1.8), 0.85 * smoothstep(0.10, 0.40, uLamp.y));
  return uSunLight * sun * rough + around(n) * sky + uBounce * (0.14 * (1.0 - n.y) + 0.03);
}
vec2 there(vec2 at) { return vec2((clamp(at.x, 0.004, 0.996) + vKind.x) / ${SHAPES}.0, at.y); }
// Height of the shape (m).
float high(vec2 at) { return (textureLod(uPrints, there(at), 0.0).x * 2.0 - 1.0) * vLit.z * ${HIGH}; }
void main() {
  vec3 v = normalize(uEye - vPos);
  vec2 dx = dFdx(vAt) * vec2(${1 / SHAPES}, 1.0), dy = dFdy(vAt) * vec2(${1 / SHAPES}, 1.0);
  float sun = vLit.x * uDirect * figureSun(vPos);
  if (vKind.x > 7.5) {
    // Water that a foot has left on the crust: it stands longest where the foot pressed hardest, and dries from the edges in. Wet salt is darker, and seen flat it shines with the sky.
    vec4 s = textureGrad(uPrints, vec2((clamp(vKind.y > 0.0 ? vAt.x : 1.0 - vAt.x, 0.004, 0.996) + vKind.x - 8.0) / ${SHAPES}.0, vAt.y), dx, dy);
    float wet = vLit.z, held = smoothstep(0.50, 0.33, s.x), on = smoothstep(0.80 - 0.90 * wet, 1.10 - 0.90 * wet, held) * smoothstep(0.0, 0.12, wet), flat_ = 1.0 - clamp(v.y, 0.0, 1.0);
    float sheen = on * (0.05 + 0.55 * flat_ * flat_ * flat_);
    oColour = vec4(around(normalize(vec3(-v.x, 0.35, -v.z))) * 1.6 * sheen, (1.0 - 0.46 * on) * (1.0 - sheen));
    return;
  }
  if (vKind.x > 6.5) {
    // Drops: clear, so they show the sky and the bright ground upside down, and glitter where the sun stands behind them.
    float r = dot(vAt, vAt), a = vLit.z * smoothstep(1.0, 0.35, r);
    float behind = max(dot(-v, uLamp), 0.0), glints = pow(behind, 6.0) * 2.2 + 0.55 * step(0.62, vLie.x) + 0.10;
    oColour = vec4((around(vec3(0.0, 1.0, 0.0)) * (0.9 + 0.8 * vLie.x) + uSunLight * sun * glints) * a, 1.0 - 0.75 * a);
    return;
  }
  if (vKind.x > 5.5) {
    // Hardly any light gets in between the sand and what stands on it.
    oColour = vec4(0.0, 0.0, 0.0, 1.0 - 0.72 * vLit.z * (1.0 - smoothstep(0.30, 1.0, length(vAt))));
    return;
  }
  if (vKind.x > 3.5) {
    float r = dot(vAt, vAt), a = vLit.z * (vKind.x > 4.5 ? (1.0 - r) * (1.0 - r) : smoothstep(1.0, 0.6, r));
    if (r > 1.0 || a < 0.003) discard;
    vec3 colour = vTint * (vKind.x > 4.5 ? 1.0 : 0.6 + 0.7 * vLie.x) * (uSunLight * sun * (0.32 + 0.25 * vAt.y) + around(vec3(0.0, 1.0, 0.0)) * vLit.y + uBounce * 0.12);
    oColour = vec4(colour * a, 1.0 - a);
    return;
  }
  // The print's own directions, over the slope: to the right (for a left foot) and ahead.
  vec2 right = vec2(vLie.y, vLie.x) * vKind.y, ahead = vec2(vLie.x, -vLie.y), slope = vLie.zw, size = vec2(${ACROSS}, ${ALONG});
  float rise = max(v.y - dot(slope, v.xz), 0.18);
  vec2 sight = vec2(dot(v.xz, right), dot(v.xz, ahead)) / rise / size, at = vec2(vKind.y > 0.0 ? vAt.x : 1.0 - vAt.x, vAt.y);
  // It is as deep as it looks: from the side one sees less of the near wall and more of the far one.
  vec2 on = at + sight * high(at);
  on = at + sight * high(on);
  vec4 s = textureGrad(uPrints, there(on), dx, dy);
  float h = (s.x * 2.0 - 1.0) * vLit.z * ${HIGH};
  // Towards the sun: how far does its own wall stand over the ray?
  vec2 way = vec2(dot(uLamp.xz, right), dot(uLamp.xz, ahead)) / max(uLamp.y - dot(slope, uLamp.xz), 0.04) / size;
  float over = -1.0;
  for (int i = 1; i <= 6; i++) {
    float up = float(i * i) / 36.0 * (0.014 * vLit.z - h);
    over = max(over, (high(on + way * up) - h - up) / (0.0012 + 0.10 * up));
  }
  vec2 lean = (s.zw * 2.0 - 1.0) * ${LEAN} * vLit.z, bump = right * lean.x + ahead * lean.y;
  vec3 n = normalize(vec3(-slope - bump, 1.0).xzy), flat_ = normalize(vec3(-slope, 1.0).xzy);
  float open = mix(1.0, pow(s.y, 1.5), vLit.z);
  vec3 before = given(flat_, v, sun, vLit.y), now = given(n, v, sun * (1.0 - smoothstep(-0.2, 1.0, over)), vLit.y * open);
  // The lit wall throws warm light at the one across.
  now += uBounce * vec3(1.05, 1.0, 0.92) * (1.0 - open) * 0.45 * sun;
  vec3 stays = now / max(before, 1e-5);
  float share = dot(stays, vec3(0.3, 0.6, 0.1));
  oColour = vec4(vTint * before * (stays - share) * 0.4, share);
}
`;

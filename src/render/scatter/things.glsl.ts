// How stones, shrubs, dead trees and ruins are drawn. Each is lit as the sand round it is.
import { TURN_GLSL } from "../sure.glsl";
import { LIT_GLSL, PLACE_GLSL } from "./lit.glsl";
import { RUIN_SUN_GLSL } from "./sun";

/** Ruins are seen from this far (m). */
export const RUIN_FAR = 1500;

const HEAD = PLACE_GLSL + /* glsl */`
out vec3 vPos; out vec3 vNormal; out vec2 vLit; out vec4 vMore;
#ifndef RUIN
flat out float vLand; // see OF in place.ts
#endif
`;
export const THING = HEAD + /* glsl */`
in vec4 aPlace, aMore; // world place and size; turn, land and dice (see OF in place.ts), slope of the ground
#ifdef STONE
flat out vec3 vStone, vDust; // the colour of its rock, and of the dust that lies on it
#endif
#ifdef SHRUB
in vec2 aRead;
out vec2 vRead;
#endif
void main() {
  vec3 at = vec3(aPlace.x - uOrigin.x, aPlace.y, aPlace.z - uOrigin.y);
  vec2 slope = aMore.zw;
  float dist = distance(at, uEye), c = cos(aMore.x), s = sin(aMore.x), dice = fract(aMore.y), size = aPlace.w;
  size *= 1.0 - smoothstep(0.80, 0.98, dist / min(uFade, 160.0 + aPlace.w * 700.0));
  vec3 p = position, n = normal;
#ifdef STONE
  vec3 wide = vec3(0.8 + 0.7 * fract(dice * 7.0), 0.7 + 0.7 * fract(dice * 13.0), 0.8 + 0.4 * fract(dice * 29.0));
  p *= wide; n = normalize(n / wide);
  float land = floor(aMore.y), deep = fract(dice * 5.3);
  vStone = land > 2.5 ? mix(vec3(0.088, 0.081, 0.080), vec3(0.034, 0.032, 0.033), deep) : land > 1.5 ? mix(vec3(0.62, 0.58, 0.50), vec3(0.33, 0.295, 0.25), deep) : land > 0.5 ? mix(vec3(0.60, 0.395, 0.275), vec3(0.32, 0.170, 0.118), deep) : mix(vec3(0.42, 0.335, 0.26), vec3(0.24, 0.185, 0.15), deep);
  vDust = land > 2.5 ? vec3(0.092, 0.086, 0.084) : land > 1.5 ? vec3(0.52, 0.475, 0.33) : land > 0.5 ? vec3(0.60, 0.41, 0.28) : vec3(0.56, 0.465, 0.355);
#endif
#ifdef TREE
  // No two alike: one form, wound and bent in its own way. Some have fallen.
  float w = (dice - 0.5) * 2.6 * p.y, cw = cos(w), sw = sin(w);
  p.xz = mat2(cw, sw, -sw, cw) * p.xz; n.xz = mat2(cw, sw, -sw, cw) * n.xz;
  p.x += (fract(dice * 17.0) - 0.5) * 0.5 * p.y * p.y;
  if (dice > 0.86) { p = vec3(p.y, 0.10 + p.x * 0.6, p.z); n = vec3(n.y, n.x, n.z); }
#endif
  p.xz = mat2(c, s, -s, c) * p.xz; n.xz = mat2(c, s, -s, c) * n.xz;
  vec3 up = normalize(vec3(-slope.x, 1.0, -slope.y));
#ifndef TREE
  p.y += dot(slope, p.xz);
#endif
  p = at + p * size;
  vLit = reached(at + vec3(0.0, 1.0, 0.0)); vLand = floor(aMore.y);
  vMore = vec4(0.0, dice, clamp(1.0 - (p.y - at.y) / max(aPlace.w * 0.5, 0.1), 0.0, 1.0), 0.0);
#ifdef SHRUB
  // A shrub is lit as a loose ball of twigs, not as the sheets it is made of.
  n = normalize(up * 0.9 + (p - at) / max(size, 0.01));
  vMore.w = aRead.y; vRead = vec2(aRead.x + (dice > 0.62 ? 1.0 : 0.0), aRead.y);
#endif
  gl_Position = size < 0.02 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(p, 1.0);
  vPos = p; vNormal = n;
}
`;
export const RUIN = HEAD + /* glsl */`
in vec4 aBase; // height of the sand below, what it is, where on its own face (m)
out vec2 vFace;
void main() {
  vec3 p = vec3(position.x - uOrigin.x, position.y, position.z - uOrigin.y);
  vLit = reached(p);
  // Far away it sinks into the sand and is gone.
  p.y -= smoothstep(0.86, 0.99, distance(p.xz, uEye.xz) / ${RUIN_FAR.toFixed(1)}) * max(p.y - aBase.x + 0.3, 0.0);
  vMore = vec4(0.0, aBase.y, exp(-max(p.y - aBase.x, 0.0) * 0.9), 0.0);
  vNormal = normal; vFace = aBase.zw; vPos = p;
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;
export const FRAGMENT = LIT_GLSL + /* glsl */`${TURN_GLSL}
in vec3 vPos; in vec3 vNormal; in vec2 vLit; in vec4 vMore;
#ifndef RUIN
flat in float vLand;
// Between the walls of the canyon it is mostly the other wall that gives light, and it is red: the same as on the ground there (see canyon.glsl.ts).
vec3 thrownBack(vec3 own) {
  if (vLand < 0.5 || abs(vLand - 2.5) < 0.6) return vec3(0.0);
  return own * vec3(0.585, 0.355, 0.235) * (uSunLight * (0.10 + 0.30 * uLamp.y) + max(uSky0, 0.0) * 0.55) * clamp(1.0 - vLit.y, 0.0, 1.0) * (0.55 + 0.45 * smoothstep(22.0, 230.0, vPos.y));
}
#endif
uniform vec2 uOrigin;
uniform float uNear;
#ifdef STONE
uniform sampler2D uCrust, uGrit;
flat in vec3 vStone, vDust;
#endif
out vec4 oColour;
float dither(vec2 p) { return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715)))); }
// The normal of a surface that is h metres higher than it looks.
vec3 raised(vec3 n, vec3 p, float h) {
  vec3 x = dFdx(p), y = dFdy(p), a = cross(y, n), b = cross(n, x);
  float d = dot(x, a);
  vec3 g = (dFdx(h) * a + dFdy(h) * b) / (abs(d) < 1e-9 ? 1e-9 : d);
  // (Never steeper than so: right at an edge the neighbouring pixel lies on another face.)
  return normalize(n - g * min(1.0, 0.55 / max(length(g), 1e-4)));
}
#ifdef SHRUB
in vec2 vRead;
uniform sampler2D uTwigs;
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 v = toEye / dist, n = normalize(vNormal);
  vec2 at = vec2(fract(vRead.x) * 2.0 - 1.0, vRead.y), read = vec2((floor(vRead.x) + 0.02 + 0.96 * fract(vRead.x)) / 3.0, vRead.y);
  vec4 twig = texture(uTwigs, read);
  // Thin twigs grow faint in the distance: what is left of them must still cover as much.
  float far = clamp(log2(max(length(dFdx(vRead)), length(dFdy(vRead))) * 200.0), 0.0, 4.0);
  // (Its outline is uneven, and every shrub has its own.)
  float turn = turnOf(at), rim = 0.86 + 0.10 * sin(turn * 5.0 + vMore.y * 40.0) + 0.07 * sin(turn * 11.0 + vMore.y * 90.0);
  float alpha = twig.a * (1.0 - smoothstep(rim - 0.24, rim, length(at))) * (1.0 + 0.24 * far);
  alpha = clamp(alpha + (dither(gl_FragCoord.xy) - 0.5) * 0.20, 0.0, 1.0);
  if (alpha < 0.14) discard;
  vec3 straw = mix(vec3(0.375, 0.300, 0.220), vec3(0.265, 0.238, 0.170), twig.g * 1.2) * (0.35 + 1.0 * twig.r) * (0.8 + 0.4 * vMore.y);
  // (In the spray of a waterfall it is green.)
  if (vLand > 3.5) straw = mix(vec3(0.335, 0.325, 0.165), vec3(0.150, 0.170, 0.075), clamp(twig.g * 1.1 + 0.3 * vMore.y - 0.1, 0.0, 1.0)) * (0.40 + 0.95 * twig.r);
  // Light gets through from the other side as well; deep inside there is little of it.
  n = normalize(n + 0.35 * uLamp);
  float inside = 0.42 + 0.58 * smoothstep(0.0, 0.7, length(at));
  oColour = vec4(through(lit(straw, n, v, vPos, vLit.x * inside, vLit.y * inside, vMore.z * 0.7) + thrownBack(straw) * inside, vPos, v, dist), alpha);
}
#else
#ifdef RUIN
in vec2 vFace;
uniform sampler2D uRipples, uCrust;
uniform vec2 uWind, uTile[9];
${RUIN_SUN_GLSL}
#endif
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye), alpha = 1.0, dice = dither(gl_FragCoord.xy), sun = vLit.x, thrown = 0.0;
  vec3 v = toEye / dist, n = normalize(vNormal), own;
  if (!gl_FrontFacing) n = -n;
#ifdef RUIN
  // (Looked for a little in front of the surface, farther where the light only grazes it, or it would shade itself.)
  sun *= ruinSun(vPos + n * 0.12, 0.05 + 0.22 * clamp(1.0 - dot(n, uLamp), 0.0, 1.0), dice);
  if (vMore.y > 1.5) {
    // Heaped sand carries the same ripples as the sand on which it lies: one runs on into the other.
    vec2 w = vec2(vPos.z * uWind.x - vPos.x * uWind.y, dot(vPos.xz, uWind)), wx = dFdx(w), wy = dFdy(w);
    vec2 fade = 1.0 - smoothstep(0.10, 0.34, length(vec2(wx.y, wy.y)) / vec2(0.172, 1.8));
    vec4 r1 = textureGrad(uRipples, w / 7.9 + uTile[0], wx / 7.9, wy / 7.9), r2 = textureGrad(uRipples, w / 83.0 + uTile[1], wx / 83.0, wy / 83.0), grain = texture(uVeil, w / 5.7);
    vec2 g = ((r1.xy - 0.5) * 0.60 * fade.x + (r2.xy - 0.5) * 0.30 * fade.y) * (1.0 - smoothstep(0.30, 0.55, 1.0 - n.y));
    n = normalize(n - vec3(-uWind.y * g.x + uWind.x * g.y, 0.0, uWind.x * g.x + uWind.y * g.y));
    own = mix(vec3(0.645, 0.548, 0.428), vec3(0.520, 0.418, 0.308), clamp(0.70 - 0.45 * (vMore.y - 2.0) + (grain.z - 0.5) * 0.8 + (0.25 - r1.z) * 0.3 * fade.x, 0.0, 1.0));
    own *= (1.0 - fade.x * (0.16 - 0.34 * r1.z)) * (1.0 - fade.y * (0.10 - 0.22 * r2.z));
    alpha = clamp(smoothstep(0.04, 0.85, vMore.y - 2.0 + (grain.z - 0.5) * 0.45) + (dice - 0.5) * 0.24, 0.0, 1.0);
    oColour = vec4(through(lit(warmed(own, sun), n, v, vPos, sun, vLit.y, 0.0), vPos, v, dist), alpha);
    return;
  }
  // Old cut stone: a fine grain, pits, beds that weather out, dark runs from above, sand in every pore.
  float near = 1.0 - smoothstep(6.0, 30.0, dist), mid = 1.0 - smoothstep(24.0, 120.0, dist);
  vec4 a = texture(uVeil, vFace / 7.3 + vMore.y), b = texture(uVeil, vFace / 1.15 + 0.3), c = texture(uVeil, vFace / 0.52);
  float beds = texture(uVeil, vec2(vFace.y * 0.16 + a.y * 0.06, vFace.x * 0.011 + vMore.y)).x, pits = 0.8 * smoothstep(0.70, 0.84, b.z) * smoothstep(0.50, 0.66, a.z);
  // The cracks of the clay do for stone as well, where it has split.
  float split = texture(uCrust, vFace / 8.0 + vMore.y * 3.0).z * smoothstep(0.44, 0.60, a.y) * mid;
  n = raised(n, vPos, ((b.z - 0.5) * 0.030 + (beds - 0.5) * 0.034 - pits * 0.022 - split * 0.018) * mid + ((c.z - 0.5) * 0.0100 + (c.w - 0.5) * 0.0030) * near);
  own = mix(vec3(0.385, 0.312, 0.236), vec3(0.605, 0.520, 0.408), clamp(vMore.y + (a.y - 0.5) * 1.1 + (beds - 0.5) * 0.9, 0.0, 1.0));
  own *= (0.72 + 0.56 * b.z) * (1.0 - 0.45 * pits * mid) * (1.0 - 0.55 * split) * (1.0 + ((c.z - 0.5) * 0.60 + (c.w - 0.5) * 0.44) * near);
  own = mix(own, vec3(0.30, 0.235, 0.18), 0.45 * smoothstep(0.55, 0.80, a.x) * (1.0 - abs(n.y)));
  own = mix(own, vec3(0.62, 0.525, 0.405), clamp(0.55 * smoothstep(0.72, 0.98, n.y) + 0.60 * vMore.z * vMore.z + (b.y - 0.5) * 0.3, 0.0, 0.85));
#else
  vec2 q = abs(n.y) > 0.6 ? vPos.xz + mod(uOrigin, 512.0) : vec2((abs(n.x) > abs(n.z) ? vPos.z + mod(uOrigin.y, 512.0) : vPos.x + mod(uOrigin.x, 512.0)), vPos.y * 1.6);
  vec4 a = texture(uVeil, q * 0.125), b = texture(uVeil, q * 0.75 + 0.3);
  #ifdef STONE
  own = vStone * (0.70 + 0.5 * b.y + 0.2 * b.w);
  // Dust lies on top of it.
  own = mix(own, vDust, 0.55 * smoothstep(0.75, 1.0, n.y) + 0.45 * vMore.z * vMore.z);
  n = normalize(n + (b.zyw - 0.5) * 0.55);
  if (uNear > 0.0) {
    // For somebody who stands before it: rough faces, split and pitted, with sand in every hollow, and the light that the sand throws up at it.
    float near = uNear * (1.0 - smoothstep(12.0, 28.0, dist));
    // (Read from three sides and blended, or there would be a seam wherever one side takes over from the next.)
    vec3 face = normalize(vNormal), at = vPos + vec3(mod(uOrigin.x, 512.0), 0.0, mod(uOrigin.y, 512.0)), much = pow(abs(face), vec3(5.0)), bump = vec3(0.0), tone = vec3(0.0);
    much /= much.x + much.y + much.z;
    for (int i = 0; i < 3; i++) {
      vec2 u = i == 0 ? at.zy : i == 1 ? at.xz : at.xy;
      vec4 c = texture(uGrit, u * 0.45), d = texture(uVeil, u * 0.62 + vMore.y), k = texture(uCrust, u * 0.115 + vMore.y * 3.0);
      vec2 lean = (k.xy - 0.5) * 0.9 - (c.xy - 0.5) * 0.55 + (d.yz - 0.5) * 1.0;
      bump += much[i] * (i == 0 ? vec3(0.0, lean.y, lean.x) : i == 1 ? vec3(lean.x, 0.0, lean.y) : vec3(lean, 0.0));
      tone += much[i] * vec3(c.z, d.z, k.z);
    }
    n = normalize(mix(n, normalize(face - bump), near));
    vec3 rock = vStone * vec3(1.08, 1.09, 1.07) * (0.55 + 0.9 * tone.x) * (0.45 + 1.1 * tone.y) * (1.0 - 0.28 * tone.z);
    rock = mix(rock, vDust * vec3(1.07, 1.075, 1.085), 0.7 * smoothstep(0.66, 1.06, vMore.z + (tone.y - 0.5) * 0.7 + 0.30 * max(face.y, 0.0)));
    own = mix(own, rock * mix(vec3(1.22, 1.02, 0.84), vec3(1.0), sun), near);
    thrown = near;
  }
  #else
  // Bark long gone, the wood dark and split, paler where the wind has polished it.
  own = mix(vec3(0.165, 0.130, 0.105), vec3(0.330, 0.278, 0.225), clamp(a.y + (b.x - 0.5) * 0.8 + 0.25 * n.y, 0.0, 1.0)) * (0.75 + 0.5 * b.z);
  own = mix(own, vec3(0.52, 0.43, 0.33), 0.5 * pow(max(vMore.z, 0.0), 6.0));
  #endif
#endif
  vec3 light = lit(own, n, v, vPos, sun, vLit.y, vMore.z);
#ifndef RUIN
  light += thrownBack(own) * (0.8 + 0.2 * n.y);
#endif
#ifdef STONE
  if (thrown > 0.0) light += own * vDust * vec3(1.07, 0.99, 0.90) * thrown * (0.62 - 0.5 * n.y) * (around(vec3(0.0, 1.0, 0.0)) * vLit.y + uSunLight * sun * max(uLamp.y, 0.0) * 0.8);
#endif
  oColour = vec4(through(light, vPos, v, dist), alpha);
}
#endif
`;

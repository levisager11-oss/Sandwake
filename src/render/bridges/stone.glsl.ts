// The look of the rock of bridges, windows and pillars: that of the walls beside them (cliff.glsl.ts, canyon.glsl.ts; change them together), the same layers at the
// same heights and in the same colours, but seen from all sides, from above and from below as well.
import { FREE_CLIFF_GLSL } from "../cliff.glsl";
import { CROWN, CROWN_M, FACE, FACE_M, GRAIN, TILE, WALL, WALL_M } from "../rocks/skins";
import { RANGES } from "../rocks/walls";
import { HAZE_GLSL } from "../sky";
import { STREWN_GLSL } from "../slim";
import { STORM_AIR_GLSL } from "../storm/air.glsl";
import { FLOOR } from "../../world/lands";

/** For so many full skins with room for so many points each, and after them the coarse ones. */
export const vertex = (full: number, points: number, coarse: number, few: number): string => /* glsl */`
in vec3 aAt, aFar; in vec4 aWay, aFarWay, aSun, aFarSun, aMore, aFarMore;
uniform vec4 uAt[${full + coarse}]; // where each stands in the scene, and how far it has glided into its coarse skin, 0 to 1
uniform vec3 uPath; // where sun and moon stand on their ways, and which of them it is that shines (0 the sun, 1 the moon)
out vec3 vPos, vNormal, vLight; // vLight: how open it lies to the sky; for how long the light still reaches it, or less than 0: how long ago it did; and whether the sun lies on the ground below
float inside(vec2 span, float t) { return min(t - span.x, span.y - t); }
// (Between two points that are both lit now nothing is dark, whatever will be: so it is told in this way, and not from when to when.)
vec3 lights(vec4 way, vec4 sun, vec4 more) {
  float left = uPath.z < 0.5 ? max(inside(sun.xy, uPath.x), inside(sun.zw, uPath.x)) : inside(more.xy, uPath.y) * 0.6;
  return vec3(way.w * 0.5 + 0.5, clamp(left, -0.08, 0.08), uPath.z < 0.5 ? smoothstep(-0.04, 0.04, inside(more.zw, uPath.x)) : 0.0);
}
void main() {
  int id = gl_VertexID; vec4 at = uAt[id < ${full * points} ? id / ${points} : ${full} + (id - ${full * points}) / ${few}]; float k = min(at.w, 1.0);
  vNormal = mix(aWay.xyz, aFarWay.xyz, k); vLight = mix(lights(aWay, aSun, aMore), lights(aFarWay, aFarSun, aFarMore), k);
  // (More than 1: it has only just come into sight, and is still slimmer than it is.)
  vPos = at.xyz + mix(aAt, aFar, k) - vNormal * 8.0 * max(at.w - 1.0, 0.0);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

const range = (r: { low: number; high: number; steep: number }): string => `vec3(${r.low.toFixed(2)}, ${(r.high - r.low).toFixed(2)}, ${r.steep.toFixed(3)})`;
export const FRAGMENT = HAZE_GLSL + STORM_AIR_GLSL + STREWN_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2D uVeil, uCrust, uShade;
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce;
uniform float uFar; uniform vec2 uOrigin;
uniform vec4 uShadeX, uShadeY; uniform float uShadeOn;
in vec3 vPos, vNormal, vLight;
out vec4 oColour;
${FREE_CLIFF_GLSL}
const vec3 DEEP = vec3(0.405, 0.205, 0.138), MID = vec3(0.585, 0.355, 0.235), PALE = vec3(0.755, 0.625, 0.485), DARK = vec3(0.255, 0.135, 0.100);
const vec3 WALLED = ${range(RANGES.wall)}, CROWNED = ${range(RANGES.crown)}, FACED = ${range(RANGES.face)};

void main() {
  vec3 toEye = uEye - vPos; float dist = length(toEye);
  vec3 V = toEye / dist, dPx = dFdx(vPos), dPy = dFdy(vPos), G = normalize(vNormal);
  vec2 at = vPos.xz + uOrigin; float foot = length(fwidth(vPos)) * 0.7, y = vPos.y;
  // Laid on from the side a place faces most: 0 along x, 1 from above or below, 2 along z.
  vec3 a = abs(G); float ragged = 0.07 * sin(y * 0.9 + 1.7 * sin(y * 0.31)) + 0.05 * sin(at.x * 0.7 + at.y * 0.8);
  int side = a.y > 0.70 + ragged ? 1 : a.x > a.z + 1.6 * ragged ? 0 : 2; bool level = side == 1;
  vec3 across = side == 0 ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0), up = level ? vec3(0.0, 0.0, 1.0) : vec3(0.0, 1.0, 0.0);
  vec2 q = vec2(side == 0 ? at.y : at.x, level ? at.y : y), dx = vec2(dot(dPx, across), dot(dPx, up)), dy = vec2(dot(dPy, across), dot(dPy, up));

  // The layers, as in the walls. (On what lies level they show as wide tongues: there one looks along them.)
  const vec2 WAY = vec2(0.87, 0.71); float w = dot(at, WAY); vec2 wx = vec2(dot(dPx.xz, WAY), dPx.y), wy = vec2(dot(dPy.xz, WAY), dPy.y);
  vec4 cloud = textureGrad(uVeil, at / 83.0, dPx.xz / 83.0, dPy.xz / 83.0), wash = textureLod(uVeil, at / 310.0, 3.5);
  float lies = y + 9.0 * sin(at.x * 0.00061 + 1.3) * cos(at.y * 0.00047) + 3.2 * sin((at.x + at.y) * 0.0043) + 26.0 * (wash.y - 0.5) * smoothstep(0.40, 0.85, a.y);
  vec3 c0 = course(q.x, q.y); float size = level && G.y > 0.0 ? ${CROWN_M.toFixed(1)} : ${WALL_M.toFixed(1)};
  vec4 big = level && G.y > 0.0 ? textureGrad(uSkins, vec3(q / size, ${CROWN}.0), dx / size, dy / size) : textureGrad(uSkins, vec3(c0.xy, ${WALL}.0), dx / size, dy / size);
  // (There every grain of the texture would show, that is drawn out into a line on a wall: so it is read more softly.)
  vec4 bx = vec4(wx, wx) * vec4(0.00098, 1.0 / 118.0, 0.0039, 1.0 / 31.0), by = vec4(wy, wy) * vec4(0.00098, 1.0 / 118.0, 0.0039, 1.0 / 31.0); if (level) { bx = vec4(0.03, 0.0, 0.03, 0.0); by = bx.yxwz; }
  vec4 broad = textureGrad(uVeil, vec2(w * 0.00098, lies / 118.0), bx.xy, by.xy), thin = textureGrad(uVeil, vec2(w * 0.0039 + 0.4, lies / 31.0), bx.zw, by.zw);
  float k = broad.y * 0.60 + thin.z * 0.34 + (big.w - 0.535) * (level ? 0.06 : 0.16) + 0.03;
  vec3 c = mix(DARK, DEEP, smoothstep(0.30, 0.42, k)); c = mix(c, MID, smoothstep(0.43, 0.54, k)); c = mix(c, PALE, smoothstep(0.58, 0.70, k + 0.10 * (thin.y - 0.5)));
  vec3 R = level && G.y > 0.0 ? CROWNED : WALLED, push = (across * (big.x - 0.498) + up * (big.y - 0.498)) / R.z;
  float tone = (big.w - 0.535) * 1.15, joint = (1.0 - smoothstep(0.0, 0.9 + foot, c0.z)) * min(1.0, 1.4 / (1.0 + foot)) * smoothstep(0.55, 0.30, a.y); // (a joint stands upright: on what is flat it would be a line drawn over sand and rubble)
  float shut = clamp(-(R.x + R.y * big.z) / (level && G.y > 0.0 ? 1.0 : 5.0), 0.0, 1.0) * 0.6 + 0.5 * joint;
  float close = 1.0 - smoothstep(60.0, 190.0, dist);
  if (close > 0.0) { vec4 face = textureGrad(uSkins, vec3(q / ${FACE_M.toFixed(1)}, ${FACE}.0), dx / ${FACE_M.toFixed(1)}, dy / ${FACE_M.toFixed(1)}); push += close * (across * (face.x - 0.498) + up * (face.y - 0.498)) / FACED.z; tone += close * (face.w - 0.52) * 0.8; }
  float hand = 1.0 - smoothstep(9.0, 34.0, dist);
  if (hand > 0.0) { vec4 grain = textureGrad(uSkins, vec3(q / ${TILE[1].toFixed(1)}, ${GRAIN}.0), dx / ${TILE[1].toFixed(1)}, dy / ${TILE[1].toFixed(1)}); push += hand * (across * (grain.x - 0.5) + up * (grain.y - 0.5)) * 1.4; tone += hand * (grain.w - 0.5) * 0.7; }
  // (Under a vault, where shells keep falling, the rock is fresh: smoother, and with little varnish.)
  float under = smoothstep(0.10, -0.45, G.y); tone *= 1.0 - 0.55 * under; push *= 1.0 - 0.45 * under;
  vec3 N = normalize(G - push * 0.9);
  // Varnish runs down from the edges over which the water comes.
  vec4 run = textureGrad(uVeil, vec2(q.x / 41.0, lies / 760.0 + 0.2), dx / vec2(41.0, 760.0), dy / vec2(41.0, 760.0)), wide = textureGrad(uVeil, vec2(w / 290.0, lies / 1900.0), wx / vec2(290.0, 1900.0), wy / vec2(290.0, 1900.0));
  c *= 1.0 - (level ? 0.0 : 0.45 - 0.30 * under) * smoothstep(0.50, 0.70, run.y * 0.6 + wide.z * 0.4);
  c = mix(c, vec3(0.640, 0.395, 0.262), 0.45 * under * smoothstep(0.42, 0.58, wash.w));
  vec3 rock = c * clamp(1.0 + tone * 1.5, 0.3, 1.7) * (1.0 - 0.45 * joint);
  // On top lies sand, and round the foot what has crumbled, as under the walls: there nothing is left of the layers.
  float loose = smoothstep(0.44, 0.64, G.y + 0.10 * (cloud.z - 0.5));
  if (loose > 0.0) {
    vec4 stones = textureGrad(uCrust, at * (71.0 / 1024.0), dPx.xz * (71.0 / 1024.0), dPy.xz * (71.0 / 1024.0));
    float lying = smoothstep(0.74, 0.94, G.y + 0.2 * (cloud.w - 0.5)), some = clamp(0.44 + 0.9 * (cloud.x - 0.5) + 1.2 * (cloud.y - 0.5), 0.0, 1.0);
    vec3 sand = mix(vec3(0.665, 0.470, 0.320), vec3(0.540, 0.345, 0.225), clamp(cloud.x * 0.7 + cloud.y * 0.9 - 0.35, 0.0, 1.0)), slab = mix(mix(DEEP * 1.12, MID, smoothstep(0.10, 0.45, some)), PALE, smoothstep(0.50, 0.95, some)) * (1.0 - 0.30 * stones.z);
    vec3 heap = mix(mix(sand, slab, 0.55), mix(DEEP, MID, cloud.z) * (0.85 + 0.3 * stones.w), 0.60);
    rock = mix(rock, mix(heap, mix(sand, rock, smoothstep(0.36, 0.60, cloud.y + 0.3 * (big.w - 0.535))), lying), loose);
    shut *= 1.0 - loose;
    N = normalize(mix(N, G, loose * (0.9 - 0.5 * lying)) + vec3(0.5 - stones.x, 0.0, 0.5 - stones.y) * (1.1 - 0.7 * lying) * loose * (1.0 - smoothstep(60.0, 260.0, dist)));
  }

  float sunny = smoothstep(-0.010, 0.010, vLight.y);
  sunny *= smoothstep(-0.02, 0.10, dot(G, uLamp));
  if (uShadeOn > 0.0) { vec2 s = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY)); if (max(abs(s.x), abs(s.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, s * 0.5 + 0.5).r; }
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  // Between red walls the shade is red. And where the sun lies on the ground below, a vault glows with what comes back up from there.
  float inside = clamp(1.0 - vLight.x, 0.0, 1.0);
  vec3 thrown = MID * (uSunLight * (0.10 + 0.30 * uLamp.y) + max(uSky0, 0.0) * 0.55) * inside * (0.55 + 0.45 * smoothstep(${FLOOR.toFixed(1)}, 230.0, y)) * (1.0 + 0.25 * min(N.y, 0.0));
  thrown += MID * uSunLight * max(uLamp.y, 0.0) * vLight.z * 0.34 * max(0.0, 0.25 - 0.75 * mix(G.y, N.y, 0.35));
  vec3 colour = rock * (uSunLight * sunny * max(dot(N, uLamp), 0.0) + open * 0.5 * vLight.x + thrown + uBounce * 0.06) * (1.0 - 0.35 * shut);
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), 1.0);
  oColour.rgb = strewn(oColour.rgb);
}
`;

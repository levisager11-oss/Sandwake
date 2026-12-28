// How friends are drawn who are guests in the same house: the pilots of the desert (render/pilot), point for point and with the same clothes, but in the light of a room, as the people who live there have it (folk/folk.glsl.ts): from a probe for the place somebody stands at, low and high up, and the sun's own discs.
import { hiddenGlsl, pastGlsl, ROUND_GLSL, shadeFragmentOf, shadeVertexOf, type ShadeRows } from "./folk/folk.glsl";
import { PROBE_GLSL } from "./probe.glsl";
import * as M from "../pilot/cut";
import { AT_LIMBS, LIMBS, WIDTH } from "../pilot/form";
import { BENT_GLSL, CLOTHES_GLSL, LEANED_GLSL, PAINTS_GLSL, SHEETS_GLSL } from "../pilot/pilot.glsl";

/** Behind the numbers of a pilot stand those of the place in the room: how high floor and seat are under them, where the hips are, how far the floor goes on round about, and the light. */
export const AT_SOME = WIDTH, AT_HIPS = WIDTH + 1, AT_FLOOR = WIDTH + 2, AT_SHONE = WIDTH + 4, ROW = WIDTH + 12;
const ROWS: ShadeRows = { some: AT_SOME, wide: AT_HIPS, round: AT_FLOOR, light: AT_SHONE, limbs: AT_LIMBS, many: LIMBS, soft: 0.42 };
const HEAD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
uniform highp sampler2D uTold;
vec4 told(int k, int row) { return texelFetch(uTold, ivec2(k, row), 0); }
`;

export const visitorVertex = (sunlit: string): string => HEAD + PROBE_GLSL + hiddenGlsl(LIMBS, AT_LIMBS) + /* glsl */`
uniform vec3 uSunAt, uSunTint_, uEyeAt;
in vec4 aNormal, aHow, aLook; in vec2 aOn; in float aRow;
out vec3 vPos, vNormal, vAt, vDay, vDayWay, vLamp, vLampWay; out vec2 vOn;
out vec4 vLook; /* light that gets there, wear, dust; how high over the floor */ out vec3 vSeen; /* what the limbs leave of both ways the light comes, and of the sun */
flat out ivec2 vPart; flat out vec3 vDye;
${sunlit}
${SHEETS_GLSL}void main() {
  int row = int(aRow + 0.5), part = int(aHow.w + 0.5), joint = int(aHow.x + 0.5); vec4 here = told(0, row); float low_ = told(${AT_SOME}, row).x;
  vPart = ivec2(part, row); vDye = told(1, row).rgb; vOn = aOn; vec3 p, n;
${BENT_GLSL}  n = normalize(n + 1e-6); vAt = p; vPos = here.xyz + p; vNormal = n;
  float high = smoothstep(0.15, 1.5, p.y - low_); vDay = mix(told(${AT_SHONE}, row).xyz, told(${AT_SHONE + 4}, row).xyz, high); vDayWay = mix(told(${AT_SHONE + 1}, row).xyz, told(${AT_SHONE + 5}, row).xyz, high); vLamp = mix(told(${AT_SHONE + 2}, row).xyz, told(${AT_SHONE + 6}, row).xyz, high); vLampWay = mix(told(${AT_SHONE + 3}, row).xyz, told(${AT_SHONE + 7}, row).xyz, high);
  vec4 left = hidden(p + n * 0.012, n, vDayWay, vLampWay, row, 0.05); float sun = 0.0; vec3 out2 = vPos + n * 0.02; if (uSunAt.y > 0.0) sun = sunlit(out2); vSeen = vec3(left.yz, sun);
  // (Close to the floor a body stands in its own shade.)
  vLook = vec4(aLook.x * left.x * mix(0.62, 1.0, smoothstep(0.0, 0.55, p.y - low_)), aLook.yz, p.y - low_);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

export const visitorFragment = (sunlit: string): string => HEAD + PROBE_GLSL + pastGlsl(LIMBS, AT_LIMBS) + /* glsl */`
uniform sampler2DArray uSheet; uniform vec3 uSunAt, uSunTint_, uEyeAt;
in vec3 vPos, vNormal, vAt, vDay, vDayWay, vLamp, vLampWay; in vec2 vOn; in vec4 vLook; in vec3 vSeen; flat in ivec2 vPart; flat in vec3 vDye;
out vec4 oColour;
${sunlit}
${PAINTS_GLSL}${LEANED_GLSL}${ROUND_GLSL}void main() {
  int part = vPart.x; vec3 to = uEyeAt - vPos; float dist = length(to); vec3 V = to / dist; bool inside = !gl_FrontFacing; vec3 G = normalize(vNormal) * (inside ? -1.0 : 1.0), N = G;
${CLOTHES_GLSL}  // --- Light: day from where it mostly comes, lamps from where they are, both as far as the limbs let them through ---
  bool wool = part == ${M.SCARF} || part == ${M.WOOL} || part == ${M.WRAP} || part == ${M.FLEECE}; float nv = clamp(dot(N, V), 0.03, 1.0), kd = dot(N, vDayWay), kl = dot(N, vLampWay), shade = max(open, 0.13);
  vec3 Nl = normalize(mix(G, N, 0.80)), soft_ = vec3(part == ${M.COAT} || wool ? 0.86 : 1.0), day = shone(Nl, vDay, vDayWay * soft_ * (kd > 0.0 ? vSeen.x : 1.0)), lamp = shone(Nl, vLamp, vLampWay * soft_ * (kl > 0.0 ? vSeen.y : 1.0)), light = (day + lamp) * shade;
  // The sun's own discs, asked for closely only where one begins or ends.
  float sun = vSeen.z, facing = dot(normalize(mix(G, N, 0.62)), uSunAt), beam = 0.0; vec3 out2 = vPos + G * 0.02; if (sun > 0.002 && sun < 0.998) sun = sunlit(out2); if (sun > 0.002) { sun *= past(vAt + G * 0.018, uSunAt, vPart.y, 0.86, 0.05); beam = max(facing, 0.0) * smoothstep(-0.1, 0.12, dot(G, uSunAt)); }
  vec3 bright = uSunTint_ * sun * 0.42; light += bright * beam; vec3 c = colour * (1.0 - metal) * light;
  if (wool) { float fuzz = pow(1.0 - nv, 3.0); c += (colour * 0.75 + 0.035) * fuzz * (light * 0.75 + (day + lamp) * open * 0.12) + colour * colour * 0.22 * (max(-kd, 0.0) * vDay + max(-kl, 0.0) * vLamp + bright * max(-facing, 0.0) * 1.6) * open; }
  else {
    vec3 R = reflect(-V, N), H = normalize(uSunAt + V); float edge = pow(1.0 - nv, 5.0), a = max(dull * dull, 0.02), nh = max(dot(N, H), 0.0), q = nh * nh * (a * a - 1.0) + 1.0; vec3 F = mix(vec3(shine), colour, metal); F += (1.0 - F) * edge * (1.0 - dull) * 0.8;
    c += F * room(R, 1.0 - dull) * mix(0.35, 1.0, shade) * 0.8 * smoothstep(0.0, 0.5, open + 0.2) + F * bright * beam * a * a / (3.14159 * q * q) * 1.5;
    // Dark glass: the room stands in it, its windows and its lamps.
    if (part == ${M.GLASS}) { float f = 0.055 + 0.945 * edge; c = colour * light + room(R, 0.92) * f * 1.1 * mix(0.4, 1.0, open) + uSunTint_ * sun * smoothstep(0.9975, 0.9993, dot(R, uSunAt)) * 14.0 * f; }
  }
  oColour = vec4(max(c, 0.0), 1.0);
}
`;
export const visitorShadeVertex = shadeVertexOf(ROWS), visitorShadeFragment = (sunlit: string): string => shadeFragmentOf(sunlit, ROWS);

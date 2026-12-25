// The coast: dry grass and pale stone that break off at the sea, and the sea itself, with a swell, white horses farther out, and surf
// that runs up and draws back along the foot of the cliffs and round every stack.
import { CLIFF_GLSL } from "./cliff.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { BORDERS_GLSL, COAST_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { FALL, SEA, WIDE } from "../world/lands";

export const COAST_FRAGMENT = GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + COAST_GLSL + /* glsl */`
in float vDeep;
uniform vec2 uOrigin;
${CLIFF_GLSL}
const vec3 DEEP = vec3(0.475, 0.415, 0.335), MID = vec3(0.625, 0.575, 0.485), PALE = vec3(0.790, 0.760, 0.690), DARK = vec3(0.300, 0.262, 0.222);
// The scene's zero point moves on in steps of 1024 m: patterns that come back a whole number of times in that way do not notice.
const mat2 SLANT = mat2(3.0, -4.0, 4.0, 3.0);
vec2 swell(vec2 p, float foot, float times, vec2 run, float least) { float k = times / 1024.0; return textureLod(uVeil, p * k + run * uTime, max(log2(foot * k * float(textureSize(uVeil, 0).x)), least)).zw - 0.5; }

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround), at = vGround + uOrigin;
  float foot = length(fwidth(vPos)) * 0.7, flat_ = max(length(px), length(py));
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph);
  }
  vec3 G = normalize(vec3(-s.slope, 1.0).xzy), N = G;
  float up = vPos.y - ${SEA.toFixed(1)}, steep = length(s.slope), sea = steep < 0.9 ? 1.0 - smoothstep(0.03, 0.35, up) : 0.0, share = 1.0;
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 colour = vec3(0.0);

  if (sea < 0.996) {
    vec4 broad = textureGrad(uVeil, vGround / 1024.0, px / 1024.0, py / 1024.0), small = textureGrad(uVeil, vGround.yx * (13.0 / 1024.0), px.yx * (13.0 / 1024.0), py.yx * (13.0 / 1024.0));
    if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, 0.30, vDeep / ${WIDE.toFixed(1)} - 0.40 + (broad.z - 0.5) * 0.8 + (small.y - 0.5) * 0.4); if (share < 0.004) discard; }
    float wall = steepened(G, vPos, smoothstep(0.28, 0.62, steep)), shut = 0.0, near = 1.0 - smoothstep(0.04, 0.35, flat_);
    vec3 rock = cliff(vPos, at, G, foot, dist, DEEP, MID, PALE, DARK, N, shut);
    // The land above: tufts of dry grass, bent by the wind from the sea, sand between them, and stone where it has blown away.
    vec4 tufts = textureGrad(uVeil, vGround * (211.0 / 1024.0), px * (211.0 / 1024.0), py * (211.0 / 1024.0)), stones = textureGrad(uCrust, vGround * (61.0 / 1024.0), px * (61.0 / 1024.0), py * (61.0 / 1024.0));
    float grass = smoothstep(0.40, 0.60, broad.y * 0.5 + small.z * 0.5) * (1.0 - smoothstep(0.2, 0.5, steep)) * smoothstep(5.0, 16.0, up), bare = smoothstep(0.55, 0.70, broad.w * 0.45 + small.w * 0.55);
    vec3 level = mix(vec3(0.640, 0.565, 0.435), vec3(0.530, 0.480, 0.385), clamp(broad.z + (small.y - 0.5) * 0.8, 0.0, 1.0));
    level = mix(level, mix(MID, PALE, small.z) * (1.0 - 0.3 * stones.z * near), bare * 0.8);
    level = mix(level, mix(vec3(0.350, 0.330, 0.190), vec3(0.515, 0.455, 0.270), clamp(tufts.z * 1.6 - 0.3, 0.0, 1.0) * near + 0.5 * (1.0 - near)) * (0.80 + 0.35 * small.x), grass * 0.85);
    vec2 g = (tufts.xy - 0.5) * (0.35 + 0.9 * grass) * near + (stones.xy - 0.5) * 0.8 * bare * near;
    // What the sea reaches is dark and wet, and at the very foot green.
    float wet = 1.0 - smoothstep(1.0, 7.0, up + (small.y - 0.5) * 5.0);
    vec3 ground = mix(level, rock, wall);
    ground = mix(ground, ground * vec3(0.42, 0.44, 0.40), wet * 0.85); ground = mix(ground, vec3(0.085, 0.105, 0.045), wall * (1.0 - smoothstep(0.4, 3.0, up)) * 0.7);
    N = normalize(mix(normalize(G + vec3(-g.x, 0.0, -g.y)), N, wall));
    vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
    colour = ground * (uSunLight * sunny * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky + uBounce * (0.05 + 0.12 * (1.0 - s.sky))) * (1.0 - 0.35 * shut * wall);
  }

  if (sea > 0.004) {
    // Long swell from far away, waves of the wind on it, and ripples on those: each only as fine as a pixel can show.
    // (Bent by slow wide currents: straight and even they would repeat to be seen from high up.)
    vec2 drift = (textureLod(uVeil, vGround / 1024.0 + uTime * 0.0004, 3.0).yz - 0.5) * 340.0 + (textureLod(uVeil, vGround.yx * (3.0 / 1024.0), 3.0).zy - 0.5) * 95.0;
    vec2 q0 = SLANT * (vGround + 0.35 * drift), w1 = swell(vGround + drift, flat_, 5.0, vec2(0.0021, -0.0046), 1.5), w2 = swell(q0, flat_ * 5.0, 6.0, vec2(-0.013, 0.021), 1.5), w3 = swell(vGround.yx, flat_, 113.0, vec2(0.05, 0.035), 2.0);
    vec2 wave = w1 * 0.24 + w2 * 0.20 + w3 * 0.16 * (1.0 - smoothstep(0.1, 0.9, flat_));
    vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M); R.y = max(abs(R.y), 0.012); R = normalize(R);
    // What cannot be seen singly any more makes the mirror rough: it looks a little higher up into the sky, and the sun's path gets wide.
    float rough = 0.05 + 0.10 * smoothstep(0.3, 12.0, flat_), NV = clamp(dot(V, M), 0.0, 1.0), f = 0.025 + 0.975 * pow(1.0 - NV, 5.0) * (1.0 - 1.6 * rough);
    vec3 seen = airLight(normalize(R + vec3(0.0, rough * 1.4, 0.0))), H = normalize(uLamp + V);
    float nh = max(dot(M, H), 0.0), sharp = 2.0 / (rough * rough) - 2.0;
    seen += uSunLight * sunny * (sharp + 2.0) * 0.040 * pow(nh, sharp) * 0.9;
    vec3 open = max(uSky0 + uSkyY, 0.0);
    // Deep it is dark blue, over the shelf before the cliffs green, and where a wave lifts the light through it brighter.
    float out_ = seawardAt(at), shelf = 1.0 - smoothstep(40.0, 900.0, out_ + 1.6 * drift.x), lift = clamp(0.5 + 2.2 * (w1.x + w2.x), 0.0, 1.0);
    vec3 body = mix(vec3(0.010, 0.040, 0.062), vec3(0.038, 0.105, 0.108), 0.15 + 0.75 * shelf * (0.7 + 0.6 * lift)) * (uSunLight * sunny * (0.25 + 0.75 * max(uLamp.y, 0.0)) + open * 0.55);
    colour = mix(colour, mix(body, seen, f), sea);
    // Surf: lines that come in one after the other, break, and leave a net of foam. The same round a stack.
    float near_ = out_ - ${FALL.toFixed(1)}; vec2 rock_ = vec2(1000.0, 0.0);
    if (out_ > 1500.0) { rock_ = stackAt(at); near_ = min(near_, rock_.x - ${FALL.toFixed(1)}); }
    vec4 net = textureGrad(uVeil, vGround * (37.0 / 1024.0) + w2 * 0.12, px * (37.0 / 1024.0), py * (37.0 / 1024.0)), fine = textureGrad(uCrust, vGround * (103.0 / 1024.0) + w3 * 0.05, px * (103.0 / 1024.0), py * (103.0 / 1024.0));
    float foam = 0.0;
    if (near_ < 190.0) {
      float come = near_ / 23.0 + uTime * 0.16 + net.y * 1.1, line = fract(come), breaks = 1.0 - smoothstep(35.0, 175.0, near_ + 60.0 * (net.x - 0.5));
      foam = breaks * (smoothstep(0.55, 0.95, line) * (0.65 + 0.7 * net.z) + (1.0 - smoothstep(0.0, 0.55, line)) * smoothstep(0.42, 0.62, net.z * 0.6 + fine.z * 0.55) * 0.8);
      foam = max(foam, smoothstep(26.0, 2.0, near_ + 12.0 * net.y) * (0.65 + 0.45 * net.z));
    }
    // White horses where the wind blows free.
    vec4 gusts = textureGrad(uVeil, vGround / 1024.0 + uTime * 0.0011, px / 1024.0, py / 1024.0);
    vec2 crest = SLANT * vGround; vec4 breaks_ = textureGrad(uVeil, vec2(crest.x * 7.0, crest.y * 19.0) / 1024.0 + vec2(0.013, -0.031) * uTime, vec2((SLANT * px).x * 7.0, (SLANT * px).y * 19.0) / 1024.0, vec2((SLANT * py).x * 7.0, (SLANT * py).y * 19.0) / 1024.0);
    foam = max(foam, smoothstep(0.62, 0.86, 0.62 * breaks_.y + 0.30 * net.z + 0.34 * (gusts.y - 0.5) + 0.12) * smoothstep(0.44, 0.66, gusts.z) * (0.35 + 0.55 * fine.z));
    colour = mix(colour, vec3(0.80, 0.83, 0.84) * (uSunLight * sunny * (0.30 + 0.60 * max(uLamp.y, 0.0)) + open * 0.5), clamp(foam, 0.0, 1.0) * sea * (0.65 + 0.35 * net.w));
  }
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

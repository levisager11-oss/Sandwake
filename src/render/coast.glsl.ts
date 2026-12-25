// The coast: dry grass and pale stone that break off at the sea, and the sea itself, with a swell, white horses farther out, and surf
// that runs up and draws back along the foot of the cliffs and round every stack.
import { CLIFF_GLSL, NET_GLSL } from "./cliff.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { BORDERS_GLSL, COAST_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { CRESTS, SHORE, STILL_GLSL, STRAND_GLSL } from "./strand.glsl";
import { ROUND, SURF } from "../world/bays";
import { FALL, SEA, UNDERCLIFF, WIDE } from "../world/lands";

export const COAST_FRAGMENT = "#define SHEER\n#define BEHIND_RIM(told) (told.x > 2900.0 ? -told.y : -told.x)\nuniform highp sampler2DArray uShape;\n" + GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + COAST_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
uniform vec2 uOrigin, uWrap[RINGS];
uniform vec3 uAt[RINGS];
${GROWN_GLSL}${NET_GLSL}${CLIFF_GLSL}${STILL_GLSL}${STRAND_GLSL}
const vec3 DEEP = vec3(0.475, 0.415, 0.335), MID = vec3(0.625, 0.575, 0.485), PALE = vec3(0.790, 0.760, 0.690), DARK = vec3(0.300, 0.262, 0.222);
// The scene's zero point moves on in steps of 1024 m: patterns that come back a whole number of times in that way do not notice.
const mat2 SLANT = mat2(3.0, -4.0, 4.0, 3.0);
// White horses: in each square of the sea one breaks at most, somewhere in it, lives for some seconds, spreads and thins out; then another one does. cell: the squares (m, along the crests and across), long_: half
// the length of a crest (m), many: in how many of them (0 to 1). Gives how much of it there is and how old it is (0 to 1). Where they are smaller than a pixel only their share is left.
vec2 caps(vec2 at, float foot, vec2 cell, float long_, float many, uint seed, vec2 ragged) {
  vec2 q = mat2(0.955, 0.296, -0.296, 0.955) * at, c = floor(q / cell); q -= c * cell;
  uint one = hash2(int(c.x), int(c.y), seed); float when = uTime / (5.0 + 4.0 * float(one & 255u) / 255.0) + float(one >> 8 & 255u) / 255.0, n = floor(when), age = when - n;
  uint two = hash2(int(c.x) + 7919 * int(n), int(c.y), seed + 5u); vec4 d = vec4(two & 255u, two >> 8 & 255u, two >> 16 & 255u, two >> 24) / 255.0;
  float there = smoothstep(d.x - 0.04, d.x + 0.04, many) * smoothstep(0.0, 0.10, age) * (1.0 - smoothstep(0.30, 1.0, age)), size = long_ * (0.45 + 0.75 * d.w), wide = size * mix(0.10, 0.42, sqrt(age));
  q -= vec2(mix(size * 1.1, cell.x - size * 1.1, d.y), mix(size * 0.6, cell.y - size * 0.6, d.z));
  // (Bent a little, frayed, and sharper on the side it runs to.)
  q.y += 0.10 * q.x * q.x / size + 1.6 * ragged.x * size * 0.4; q.x += ragged.y * size * 0.8;
  float r = length(vec2(q.x / size, q.y / wide)), soft = 0.35 + 1.2 * foot / size, on = there * (1.0 - smoothstep(1.0 - soft, 1.0 + 0.5 * soft, r));
  return vec2(mix(on, 0.030 * many, smoothstep(0.5, 1.6, foot / size)), age);
}
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround), at = vGround + uOrigin;
  float foot = length(fwidth(vPos)) * 0.7, flat_ = max(length(px), length(py));
  { vec3 F = cross(dFdx(vPos), dFdy(vPos)); gLevel = abs(F.y) > 0.75 * length(F); }
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph); s.told = mix(s.told, b.told, vMorph);
  }
#ifdef ALONE
  const bool known = true;
#else
  bool known = vDeep > ${WIDE.toFixed(1)} + 10.0 * uPoint[vRing];
#endif
  vec3 G = normalize(vec3(-s.slope, 1.0).xzy), N = G;
  float up = vPos.y - ${SEA.toFixed(1)}, steep = length(s.slope), sea = steep < 0.9 ? 1.0 - smoothstep(0.03, 0.35, up) : 0.0, share = 1.0;
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25)) + 0.10 * sea; // (on open water the net's own steps would show in the shade of a cliff)
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 colour = vec3(0.0);

  vec2 r = patches(at);
  vec3 dPx = dFdx(vPos), dPy = dFdy(vPos);
  if (known) gBrink = smoothstep(2.4, 1.6, BEHIND_RIM(s.told) / (uPoint[vRing] * (1.0 + vMorph))) * step(-40.0, BEHIND_RIM(s.told));
  float wall = steepened(G, dPx, dPy, steep), net_ = wideNet();
  // (How high the shelf lies is not told near a bay. So far inland as a triangle can reach.)
  // (By a stack it is told in place of how far away the land is.)
  bool stack_ = s.told.x > 2900.0; float low_ = stack_ ? s.told.x - 3000.0 : s.told.y - 2000.0; if (low_ < (stack_ ? 15.0 : 25.0) || low_ > 65.0 || !known || s.told.x > 900.0 && !stack_) net_ = 0.0;
  if (net_ > 0.0) { float top = low_ * ${(1 / (1 - UNDERCLIFF[3])).toFixed(4)}, in_ = 100.0 + 4.0 * uPoint[vRing]; sheer(net_ * smoothstep(-in_ - 60.0, -in_, s.told.x) * smoothstep(top - 2.0, top - 9.0, up) * smoothstep(9.0, 16.0, up), dPx, dPy, G, steep, wall); }
  if (net_ * wall > 0.0) shelved(net_, vPos.y, low_, low_ * ${((UNDERCLIFF[3] - UNDERCLIFF[2]) / (1 - UNDERCLIFF[3])).toFixed(4)}, low_ * ${((UNDERCLIFF[3] - UNDERCLIFF[2]) / (1 - UNDERCLIFF[3]) / (FALL * (UNDERCLIFF[1] - UNDERCLIFF[0]))).toFixed(5)}, dPx, dPy, G, steep, wall);
  // (Which way a wall faces is only known now: far out the net does not stand quite where the ground was asked for its light.)
  if (wall > 0.0) sunny *= mix(1.0, smoothstep(-0.02, 0.05, dot(G, uLamp)), wall);
  N = G;
  // The floor of a bay and its bar: what the tide covers. (Told as how far one is from the surf round its bar, much less than that inside.)
  float bay = 0.0;
  // Where the open sea ends is told as well, and not read off the net: from afar that has other points there, and the shore would move while one comes nearer.
  float bed_ = up;
  if (known && s.told.y < 200.0 && s.told.x < 900.0) {
    vec2 h = textureLod(uShape, vec3(vRingUv, float(vRing)), 0.0).xy; bed_ = h.x + h.y;
    sea = smoothstep(${SHORE.toFixed(1)} - 1.2, ${SHORE.toFixed(1)} + 1.2, s.told.y) * (steep < 0.9 ? 1.0 - smoothstep(0.03, 0.35, bed_) : 0.0) * smoothstep(6.0, 3.0, up); bay = smoothstep(${SHORE.toFixed(1)} + 9.0, ${SHORE.toFixed(1)} + 3.0, s.told.y) * smoothstep(11.0, 7.0, up) * smoothstep(0.02, 0.0, wall);
  }
  if (sea < 0.996 && bay < 0.996) {
    vec4 land = textureLod(uVeil, at / 5300.0, 1.0), mid_ = anew(vGround, 7.0, 2.6, flat_, r, 3.0), small = anew(vGround.yx, 37.0, 2.8, flat_, r, 5.0);
#ifndef ALONE
    if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, 0.30, vDeep / ${WIDE.toFixed(1)} - 0.40 + (land.z - 0.5) * 0.4 + (mid_.z - 0.5) * 0.5 + (small.y - 0.5) * 0.4); if (share < 0.004) discard; }
#endif
    float shut = 0.0, near = 1.0 - smoothstep(0.04, 0.35, flat_);
    vec3 rock = vec3(0.0), W = G;
    if (wall > 0.003 && known && s.told.y < ${(ROUND + 38 + FALL - SURF).toFixed(1)} && s.told.x < 900.0) gAlong = bayAlong(at);
    if (wall > 0.003) rock = cliff(vPos, at, G, dPx, dPy, foot, dist, DEEP, MID, PALE, DARK, W, shut);
    // Dry grass that the wind from the sea combs, sand in the hollows, bare pale stone where the turf has torn, above all on slopes and along the edge.
    // (What is finer than a pixel is not even looked up, and nothing of it on a sheer wall.)
    vec4 tufts = vec4(0.5), stones = vec4(0.5, 0.5, 0.2, 0.5), blade = vec4(0.5);
    float close_ = (1.0 - smoothstep(0.02, 0.10, flat_)) * step(wall, 0.98);
    if (near > 0.0 && wall < 0.98) { tufts = textureGrad(uVeil, vGround * (173.0 / 1024.0), px * (173.0 / 1024.0), py * (173.0 / 1024.0)); stones = textureGrad(uCrust, vGround * (61.0 / 1024.0), px * (61.0 / 1024.0), py * (61.0 / 1024.0)); }
    if (close_ > 0.0) blade = textureGrad(uVeil, vGround * (607.0 / 1024.0), px * (607.0 / 1024.0), py * (607.0 / 1024.0));
    float bare = smoothstep(0.50, 0.68, land.w * 0.30 + mid_.w * 0.38 + small.w * 0.32 + 0.75 * smoothstep(0.12, 0.42, steep)), grass = smoothstep(0.36, 0.52, land.y * 0.30 + mid_.y * 0.42 + small.z * 0.28) * (1.0 - bare) * smoothstep(9.0, 22.0, up);
    vec3 level = mix(vec3(0.640, 0.560, 0.430), vec3(0.545, 0.490, 0.390), clamp(mid_.z * 1.6 - 0.3, 0.0, 1.0)), stone = mix(MID, PALE, clamp(small.z * 1.5 - 0.25 + 0.4 * (mid_.x - 0.5), 0.0, 1.0)) * (1.0 - 0.35 * stones.z * near);
    // (Two kinds of it: straw where it is dry, a dull green where water stays longer.)
    vec3 blades = mix(vec3(0.520, 0.440, 0.275), vec3(0.275, 0.268, 0.158), smoothstep(0.40, 0.62, land.x * 0.4 + mid_.x * 0.4 + small.x * 0.2 + 0.12 * clamp(-dot(s.slope, vec2(0.0, 1.0)) * 4.0, -1.0, 1.0)));
    // (Single tufts and blades, as far as one can tell them apart.)
    blades *= 1.0 + close_ * (blade.z - 0.5) * 1.1; level *= 1.0 + close_ * (blade.y - 0.5) * 0.4;
    float comb = textureLod(uVeil, vGround * (5.0 / 1024.0) + 0.05 * mid_.xz + vec2(0.010, -0.034) * uTime, 2.0).y;
    blades *= 0.72 + 0.35 * tufts.z * near + 0.21 * (1.0 - near) + 0.40 * smoothstep(0.42, 0.66, comb);
    level = mix(mix(level, stone, bare), blades, grass * (0.80 + 0.20 * near * (2.0 * tufts.y - 1.0)));
    float under = 0.0;
    if (wall < 0.98 && up > 6.0) {
      float painted = smoothstep(90.0, 210.0, dist), on_ = step(0.002, painted); // (close by stand real ones, see scatter/)
      vec3 tuft = painted * grown(at, 2.4, on_ * 0.9 * (0.25 + 0.75 * grass) * (1.0 - 0.8 * bare), 0.58, flat_, 471u), bush = painted * grown(at + 3.0, 9.5, on_ * clamp(2.2 * (mid_.y * 0.66 + land.y * 0.34) - 0.92, 0.0, 0.55), 1.7, flat_, 472u), block = grown(at + 1.0, 5.2, 0.55 * smoothstep(0.16, 0.40, steep) + 0.05 * bare, 0.95, flat_, 473u);
      level = mix(level, mix(vec3(0.420, 0.375, 0.215), vec3(0.265, 0.270, 0.150), tuft.z), tuft.x * 0.85);
      level = mix(level, stone * (0.75 + 0.5 * block.z), block.x);
      level = mix(level, mix(vec3(0.125, 0.140, 0.070), vec3(0.200, 0.190, 0.105), bush.z), bush.x);
      under = max(max(tuft.y * 0.55 * (1.0 - tuft.x), block.y * 0.8 * (1.0 - block.x)), bush.y * 0.85 * (1.0 - bush.x)) * (1.0 - wall);
    }
    vec2 g = (blade.xy - 0.5) * (0.4 + 1.1 * grass) * close_ + (tufts.xy - 0.5) * (0.30 + 0.9 * grass) * near + (stones.xy - 0.5) * 0.9 * bare * near + (small.xz - 0.5) * 0.35 * bare;
    // What the sea reaches is dark and wet, and at the very foot green.
    float wet = 1.0 - smoothstep(1.0, 7.0, up + (small.y - 0.5) * 5.0);
    vec3 ground = mix(level, rock, wall);
    ground = mix(ground, ground * vec3(0.42, 0.44, 0.40), wet * 0.85); ground = mix(ground, vec3(0.085, 0.105, 0.045), wall * (1.0 - smoothstep(0.4, 3.0, up)) * 0.7);
    N = normalize(mix(normalize(G + vec3(-g.x, 0.0, -g.y)), W, wall));
    vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
    colour = ground * (uSunLight * sunny * (1.0 - under) * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky * (1.0 - 0.45 * under) + uBounce * (0.05 + 0.12 * (1.0 - s.sky))) * (1.0 - 0.35 * shut * wall);
  }

  if (bay > 0.004) {
    bool within_ = s.told.y < ${CRESTS.toFixed(1)}; // (outside of the crest it is the open sea that wets it)
    float y = bed_, deep = within_ ? uTide.x - y : -1.0, raised = smoothstep(uTide.z, uTide.z + uTide.w, dist);
    Strand f = strand(px, py, flat_, y, steep, within_ ? uTide.x : 0.0, within_ ? uTide.y : 0.9, r);
    vec3 M = normalize(vec3(-s.slope - f.lean, 1.0).xzy), open = max(uSky0 + M.x * uSkyX + M.y * uSkyY + M.z * uSkyZ, 0.0);
    float light = max(dot(M, uLamp), 0.0);
    // (Under water the waves draw bright threads over it.)
    if (deep > 0.02 && raised < 1.0 && flat_ < 0.12) {
      vec2 q = vGround * (613.0 / 1024.0); float a = textureLod(uVeil, q + uTime * vec2(0.11, 0.07), 2.0).y, b = textureLod(uVeil, q.yx * 1.31 - uTime * vec2(0.09, 0.12), 2.0).y;
      light *= 1.0 + (1.0 - smoothstep(0.03, 0.12, flat_)) * smoothstep(0.02, 0.4, deep) * exp(-0.7 * deep) * (1.3 * smoothstep(0.11, 0.0, abs(a - b)) - 0.40);
    }
    vec3 floor_ = f.colour * (uSunLight * sunny * light + open * 0.5 * s.sky + uBounce * 0.08);
    if (deep > 0.0) f.film = 0.0;
    if (f.film > 0.004) {
      vec3 W = normalize(vec3(-s.slope * 0.4 - f.lean * 0.6, 1.0).xzy); float F = 0.024 + 0.976 * pow(1.0 - clamp(dot(V, W), 0.0, 1.0), 5.0) * (1.0 - 1.5 * f.rough);
      floor_ = mix(floor_, stillSeen(vPos, reflect(-V, W), f.rough, sunny), F * f.film);
    }
    if (deep > 0.0 && raised > 0.0) {
      // From afar the net itself lies as high as the water, and looks like it (see lagoon.ts for how it does from close by).
      vec2 w1 = anew(vGround + vec2(0.31, -0.55) * uTime, 9.0, 2.0, flat_, r, 3.0).zw - 0.5; vec3 U = normalize(vec3(-w1.x * 0.05, 1.0, -w1.y * 0.05)); float NV = clamp(dot(V, U), 0.0, 1.0), F = 0.024 + 0.976 * pow(1.0 - NV, 5.0) * 0.86;
      vec3 through_ = lets(min(deep, 9.0) * (1.0 + 1.0 / max(NV, 0.45)));
      floor_ = mix(floor_, mix(floor_ * through_ + murk(sunny, 1.0) * (1.0 - through_), stillSeen(vPos, reflect(-V, U), 0.07, sunny), F), raised);
    }
    colour = mix(colour, floor_, bay);
  }
  if (sea > 0.004) {
    // Long swell from far away, waves of the wind on it, and ripples on those: each only as fine as a pixel can show.
    vec4 long_ = anew(vGround + vec2(0.43, -0.94) * uTime, 5.0, 1.5, flat_, r, 0.0); vec2 w1 = long_.zw - 0.5, w2 = anew(SLANT * vGround + vec2(-2.2, 3.6) * uTime, 6.0, 2.2, flat_ * 5.0, r, 7.0).zw - 0.5;
    float ripples = 1.0 - smoothstep(0.12, 1.1, flat_);
    vec2 w3 = ripples > 0.0 ? anew(vGround.yx + 5.0 * w2 + vec2(0.45, 0.32) * uTime, 53.0, 2.3, flat_, r, 11.0).zw - 0.5 : vec2(0.0);
    vec2 wave = w1 * 0.24 + w2 * 0.20 + w3 * 0.27 * ripples;
    vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M); R.y = max(abs(R.y), 0.012); R = normalize(R);
    // What cannot be seen singly any more makes the mirror rough: it looks a little higher up into the sky, and the sun's path gets wide.
    float rough = 0.05 + 0.10 * smoothstep(0.3, 12.0, flat_), NV = clamp(dot(V, M), 0.0, 1.0), f = 0.025 + 0.975 * pow(1.0 - NV, 5.0) * (1.0 - 1.6 * rough);
    vec3 seen = airLight(normalize(R + vec3(0.0, rough * 1.4, 0.0))), H = normalize(uLamp + V);
    float nh = max(dot(M, H), 0.0), sharp = 2.0 / (rough * rough) - 2.0;
    seen += uSunLight * sunny * (sharp + 2.0) * 0.040 * pow(nh, sharp) * 0.9;
    vec3 open = max(uSky0 + uSkyY, 0.0);
    // Deep it is dark blue, over the shelf before the cliffs green, and where a wave lifts the light through it brighter.
    // (How far out from the cliffs: their every bend counts near them only. This is asked for each point of the whole sea.)
    float out_ = known ? s.told.x : seawardAt(at), shelf = 0.0, lift = clamp(0.5 + 2.2 * (w1.x + w2.x), 0.0, 1.0);
    if (out_ < 1900.0) {
      shelf = 1.0 - smoothstep(40.0, 900.0, out_ + 540.0 * (textureLod(uVeil, vGround / 1024.0 + uTime * 0.0004, 3.0).y - 0.5));
    }
    vec3 body = mix(vec3(0.010, 0.040, 0.062), vec3(0.038, 0.105, 0.108), 0.15 + 0.75 * shelf * (0.7 + 0.6 * lift)) * (uSunLight * sunny * (0.25 + 0.75 * max(uLamp.y, 0.0)) + open * 0.55);
    colour = mix(colour, mix(body, seen, f), sea);
    // Surf: lines that come in one after the other, break, and leave a net of foam. The same round a stack.
    float near_ = out_ - ${FALL.toFixed(1)}; vec2 rock_ = vec2(1000.0, 0.0);
    if (known && s.told.y < 900.0) { rock_.x = s.told.y; near_ = min(near_, rock_.x - ${FALL.toFixed(1)}); }
    // White horses where the wind blows free, here more of them and there fewer: great ones and small ones.
    vec4 gusts = textureLod(uVeil, vGround / 1024.0 + uTime * 0.0011, max(log2(flat_) - 1.0, 0.0));
    float many = clamp(0.46 + 2.8 * (gusts.z - 0.5), 0.05, 0.90), foam = 0.0;
    vec2 cap = caps(at, flat_, vec2(47.0, 34.0), 7.5, many, 611u, w2), small_cap = caps(at + 211.0, flat_, vec2(21.0, 17.0), 3.0, many * 0.8, 612u, w2);
    if (small_cap.x > cap.x) cap = small_cap;
    // (Most of the sea has no foam: what it is made of is only looked at where there can be some.)
    if (near_ < 190.0 || cap.x > 0.01) {
      float soft_ = min(0.05 * flat_, 0.12);
      vec4 net = anew(uVeil, vGround * (19.0 / 1024.0) + w2 * 0.10, px * (19.0 / 1024.0), py * (19.0 / 1024.0), r, 13.0);
      if (near_ < 190.0) {
        float fine = anew(uCrust, vGround.yx * (43.0 / 1024.0) + w2.yx * 0.10, px.yx * (43.0 / 1024.0), py.yx * (43.0 / 1024.0), r, 19.0).z;
        // Each wave: a narrow crest that breaks here and there along its length, and behind it a net of foam that thins out until the next one comes.
        float come = near_ / 23.0 + uTime * 0.16 + net.y * 1.1, line = fract(come), breaks = 1.0 - smoothstep(35.0, 175.0, near_ + 60.0 * (net.x - 0.5));
        float web = net.z * 0.55 + fine * 0.60, crest_ = smoothstep(0.80 - soft_, 0.95, line) * smoothstep(1.0, 0.985, line) * smoothstep(0.34, 0.60, net.x + 0.18 * breaks);
        float left_ = smoothstep(0.30 + 0.75 * line - 1.6 * soft_, 0.52 + 0.75 * line + 1.6 * soft_, web) * (1.0 - smoothstep(0.45, 0.80, line));
        foam = breaks * max(crest_ * (0.55 + 0.75 * web), left_ * 0.85);
        // Where it runs up the sand or strikes the rock there is always some.
        foam = max(foam, smoothstep(22.0, 1.0, near_ + 12.0 * net.y) * smoothstep(0.22, 0.62, web + 0.25 * smoothstep(9.0, 0.0, near_)));
      }
      // It breaks as a white crest; what is left behind is a net of bubbles that opens more and more.
      if (cap.x > 0.01) {
        float seen_ = 1.0 - smoothstep(0.25, 1.6, flat_); vec4 lace = seen_ > 0.0 ? anew(vGround.yx + 7.0 * w2 + 1.5 * w3, 131.0, 1.6, flat_, r, 37.0) : vec4(0.5);
        float web = 1.0 - smoothstep(0.03, 0.20, abs(lace.z - 0.5) + 0.10 * (lace.y - 0.5));
        foam = max(foam, cap.x * mix(1.0, mix(0.45, web, seen_), smoothstep(-0.12, 0.38, cap.y)));
      }
      foam *= 0.65 + 0.35 * net.w;
    }
    colour = mix(colour, vec3(0.80, 0.83, 0.84) * (uSunLight * sunny * (0.30 + 0.60 * max(uLamp.y, 0.0)) + open * 0.5), clamp(foam, 0.0, 1.0) * sea);
  }
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

// The coast: dry grass and pale stone that break off at the sea, and the sea itself, with a swell, white horses farther out, and surf
// that runs up and draws back along the foot of the cliffs and round every stack.
import { CLIFF_GLSL, NET_GLSL } from "./cliff.glsl";
import { DOWNS_GLSL } from "./downs.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { BORDERS_GLSL, COAST_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { SEA_GLSL } from "./sea.glsl";
import { CRESTS, SHORE, STILL_GLSL, STRAND_GLSL } from "./strand.glsl";
import { ROUND, SURF } from "../world/bays";
import { FALL, SEA, UNDERCLIFF, WIDE } from "../world/lands";

export const COAST_FRAGMENT = "#define SHEER\n#define BEHIND_RIM(told) (told.x > 2900.0 ? -told.y : -told.x)\nuniform highp sampler2DArray uShape;\n" + GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + COAST_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
uniform vec2 uOrigin, uWrap[RINGS];
uniform vec3 uAt[RINGS];
${GROWN_GLSL}${NET_GLSL}${CLIFF_GLSL}${STILL_GLSL}${STRAND_GLSL}${SEA_GLSL}${DOWNS_GLSL}
const vec3 DEEP = vec3(0.475, 0.415, 0.335), MID = vec3(0.625, 0.575, 0.485), PALE = vec3(0.790, 0.760, 0.690), DARK = vec3(0.300, 0.262, 0.222);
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
  vec2 toldX = dFdx(s.told), toldY = dFdy(s.told);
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
  float bed_ = up, deep_ = 1.0; Surf surf = Surf(1000.0, 1.0, 0.0, 0.0, vec3(0.0), vec2(0.0));
  if (known && up < 14.0 && min(s.told.x, s.told.y) < ${(FALL + 230).toFixed(1)}) {
    vec2 h = textureLod(uShape, vec3(vRingUv, float(vRing)), 0.0).xy; bed_ = h.x + h.y;
    surf = surfAt(at, s.told, toldX, toldY, px, py, flat_);
    // Round a stack it washes over what lies at its foot; on a beach it runs up as high as it stands just then.
    if (s.told.x > 1500.0) { bed_ = 0.0; sea = smoothstep(${(FALL - 4).toFixed(1)}, ${(FALL - 2).toFixed(1)}, s.told.y) * smoothstep(6.5, 5.5, up); }
    else { deep_ = surf.level - bed_; sea = steep < 0.9 ? smoothstep(0.0, clamp(steep * flat_, 0.04, 0.25), deep_) : 0.0; }
    if (s.told.y < 200.0 && s.told.x < 900.0) { float edge_ = ${SHORE.toFixed(1)} - 2.5 * (surf.level - 0.3); sea *= smoothstep(edge_ - 1.2, edge_ + 1.2, s.told.y) * smoothstep(6.0, 3.0, up); bay = smoothstep(${SHORE.toFixed(1)} + 9.0, ${SHORE.toFixed(1)} + 3.0, s.told.y) * smoothstep(11.0, 7.0, up) * smoothstep(0.02, 0.0, wall); }
  }
  if ((sea < 0.996 || deep_ < 0.3) && bay < 0.996) {
    // (Read at a size between a pixel's length and its width: at the length alone all of it would be drawn out into streaks towards the horizon.)
    float size_ = sqrt(sqrt(max(length(px) * length(py), 1e-9)) * flat_);
    vec4 land = textureLod(uVeil, at / 5300.0, 1.0), mid_ = anew(vGround, 5.0, 2.6, size_, r, 3.0);
#ifndef ALONE
    if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, 0.38, vDeep / ${WIDE.toFixed(1)} - 0.40 + (land.z - 0.5) * 0.7 + (mid_.y - 0.5) * 0.35 + (mid_.z - 0.5) * 0.25); if (share < 0.004) discard; }
#endif
    float shut = 0.0;
#ifdef ALONE
    const float whole = 1.0;
#else
    float whole = smoothstep(${(0.55 * WIDE).toFixed(1)}, ${WIDE.toFixed(1)}, vDeep);
#endif
    vec3 rock = vec3(0.0), W = G;
    if (wall > 0.003 && known && s.told.y < ${(ROUND + 38 + FALL - SURF).toFixed(1)} && s.told.x < 900.0) gAlong = bayAlong(at);
    gDown = -s.slope * (0.25 / max(length(s.slope), 0.05));
    if (wall > 0.003) {
      rock = cliff(vPos, at, G, dPx, dPy, foot, dist, DEEP, MID, PALE, DARK, W, shut);
      // What one steers by from kilometres out: thick beds that run on along the coast and dip slowly, chalk here and dark stone there, a foot that never dries, and turf that hangs over the edge in tongues.
      float along_ = at.x + at.y; vec4 beds = textureLod(uVeil, vec2(along_ / 7300.0, up / 310.0 + 0.16 * (land.y - 0.5)), max(log2(foot * 1.7), 0.7));
      rock *= mix(vec3(0.74, 0.71, 0.68), vec3(1.34, 1.32, 1.27), smoothstep(0.30, 0.70, 0.55 * land.z + 0.45 * beds.y + 0.9 * (beds.z - 0.5))) * mix(0.62, 1.0, smoothstep(2.0, 24.0, up + 14.0 * (beds.z - 0.5)));
      if (net_ > 0.0 || s.told.y > 2000.0) {
        float hangs = ${(1 / (1 - UNDERCLIFF[3])).toFixed(4)} * (s.told.y - 2000.0) - up; vec4 tongues = textureLod(uVeil, vec2(along_ / 410.0, up / 1900.0), max(log2(foot * 1.25), 1.0));
        float turf = smoothstep(2.0, -2.0, hangs - 3.0 - 62.0 * max(tongues.z - 0.50, 0.0) - 16.0 * max(tongues.y - 0.5, 0.0)); rock = mix(rock, vec3(0.300, 0.275, 0.165), 0.85 * turf); W = normalize(mix(W, G, 0.6 * turf));
      }
    }
    Lies lies = Lies(vec3(0.4), vec2(0.0), 0.0); bool shore_ = known && s.told.x > ${(FALL - 8).toFixed(1)} && s.told.x < 1500.0 && up < 17.0;
    if (wall < 0.98) {
      if (shore_) lies = sands(at, size_, bed_, surf.wetted + 0.35, s.told.x - ${FALL.toFixed(1)}, mid_);
      else {
        lies = downs(at, size_, steep, known ? -(s.told.x > 1500.0 ? s.told.y : s.told.x) : 900.0, whole, land, mid_);
        float painted = smoothstep(90.0, 210.0, dist), on_ = step(0.002, painted); // (close by stand real ones, see scatter/)
        if (on_ > 0.0) {
          vec3 bush = painted * grown(at + 3.0, 9.5, clamp(2.2 * (mid_.y * 0.66 + land.y * 0.34) - 0.98, 0.0, 0.40), 1.5, flat_, 472u), block = painted * grown(at + 1.0, 5.2, 0.40 * smoothstep(0.16, 0.40, steep), 0.95, flat_, 473u);
          lies.colour = mix(lies.colour, vec3(0.500, 0.455, 0.375) * (0.75 + 0.5 * block.z), block.x);
          lies.colour = mix(lies.colour, mix(vec3(0.140, 0.150, 0.080), vec3(0.200, 0.190, 0.105), bush.z), bush.x);
          lies.under = max(lies.under, max(block.y * 0.8 * (1.0 - block.x), bush.y * 0.7 * (1.0 - bush.x)));
        }
      }
      lies.under *= 1.0 - wall;
    }
    vec3 level = lies.colour; float under = lies.under; vec2 g = lies.lean;
    // What the sea reaches is dark and wet, and at the very foot green.
    // (Rock higher up, where the spray falls; sand no farther than the last waves have come.)
    float wet = mix(smoothstep(surf.wetted + 0.12, surf.wetted - 0.12, bed_ + 0.4 * (mid_.z - 0.5)), 1.0 - smoothstep(1.0, 7.0, up + (mid_.z - 0.5) * 5.0), wall);
    vec3 ground = mix(level, rock, wall);
    ground = mix(ground, ground * mix(vec3(0.60, 0.58, 0.55), vec3(0.42, 0.44, 0.40), wall), wet * 0.85); ground = mix(ground, vec3(0.085, 0.105, 0.045), wall * (1.0 - smoothstep(0.4, 3.0, up)) * 0.7);
    N = normalize(mix(normalize(G + vec3(-g.x, 0.0, -g.y)), W, wall));
    vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
    colour = ground * (uSunLight * sunny * (1.0 - under) * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky * (1.0 - 0.45 * under) + uBounce * (0.05 + 0.12 * (1.0 - s.sky))) * (1.0 - 0.35 * shut * wall);
    // (Sand that a wave has just left shines with the sky.)
    float film = shore_ ? wet * (1.0 - wall) * smoothstep(surf.wetted + 0.10, 0.45, bed_) : 0.0;
    if (film > 0.01) { vec3 R = reflect(-V, G); R.y = abs(R.y) + 0.02; colour = mix(colour, airLight(normalize(R)), film * (0.03 + 0.75 * pow(1.0 - clamp(dot(V, G), 0.0, 1.0), 4.0))); }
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
    // (How far out from the cliffs: their every bend counts near them only. This is asked for each point of the whole sea.)
    float covers; vec3 water = seaSeen(at, V, px, py, flat_, known ? s.told.x : seawardAt(at), surf, sunny, deep_, covers);
    colour = mix(colour, water, sea * covers);
  }
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

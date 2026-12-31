// The look of the sand: what the graphics card does for every point of it (see sand.ts for where it lies).
import { CLOSE_GLSL, GRIT, PEBBLES } from "./close";
import { CLAY, LAST } from "./detail";
import { FIGURE_GLSL } from "./figure";
import { RINGS, POINTS } from "./clipmap";
import { RUIN_SUN_GLSL } from "./scatter/sun";
import { HAZE_GLSL } from "./sky";
import { STREWN_GLSL } from "./slim";
import { SWELL_GLSL } from "../world/swell";
import { STORM_AIR_GLSL } from "./storm/air.glsl";
import { SHADE_GLSL, WAVES_GLSL } from "./whale/shade.glsl";

/** How many places of loose sand are remembered. */
export const SKIMS = 6;
/** Width of the tile of hairlines in the clay (m). (A whole share of the stains' tile, so that they need no place of their own.) */
const HAIR = (118 / 27).toFixed(5);

/** What every kind of ground knows of a place, and the light and the air it lies in (see also land.glsl.ts). */
export const GROUND_GLSL = HAZE_GLSL + STORM_AIR_GLSL + RUIN_SUN_GLSL + STREWN_GLSL + CLOSE_GLSL + FIGURE_GLSL + /* glsl */`
precision highp sampler2DArray;
const int RINGS = ${RINGS};
const float POINTS = ${POINTS}.0;
const int SKIMS = ${SKIMS}, LAST = ${LAST}; // the smallest copy of a texture, a single point
uniform sampler2DArray uSlopes, uLight;
uniform sampler2D uRipples, uVeil, uCrust, uSlides, uShade;
uniform vec3 uEye, uLamp, uSunLight, uSky0, uSkyX, uSkyY, uSkyZ, uBounce;
uniform float uNight, uDirect;
uniform vec2 uUp[RINGS];      // where a ring's texture sits in that of the next one
uniform float uPoint[RINGS], uBlend, uSunSlope, uSunSoft, uTime, uFar;
uniform vec2 uWind, uTile[14];
uniform int uLevel;           // 0 the lightest
uniform vec4 uSkim[SKIMS];    // where something flew low over a slip face: place (xz), age (s), strength
uniform float uSkimming;
uniform vec4 uShadeX, uShadeY; uniform float uShadeOn;
uniform sampler2D uTrod; uniform vec4 uTrodAt; // where somebody has trodden; its middle (xz), parts of it to a metre, whether there is any
// Read inside the triangle even at its edge: past a crest the ground is another one.
centroid in vec3 vPos;
centroid in vec2 vRingUv;
in vec2 vGround;
centroid in float vMorph;
centroid in vec2 vLay;
flat in int vRing;
in float vRegion;
out vec4 oColour;

// (told: in the other lands, what the look would have to work out again for each pixel, see gTold in lands.glsl.ts. Only where no dunes are left.)
struct Spot { vec2 slope; float horizon, sky, near, edge; vec2 told; };

#ifdef SHEER
bool gLevel = true; // whether the net is level there: to be set before \`spot\` is asked
#endif
// What is known of a place in one ring. px, py: how far one pixel reaches along the ground.
Spot spot(int ring, vec2 uv, vec2 px, vec2 py, vec3 V) {
  vec4 s = textureLod(uSlopes, vec3(uv, float(ring)), 0.0);
#ifdef SHEER
  // The light is kept with the ground, and between a point on a wall and one behind its rim it is a mixture: the shade of the wall would come out onto the level in scallops, and the light of the level would hang down the shaded
  // wall in wedges. So close to a rim each side looks a little farther in on its own side. (BEHIND_RIM: how many metres a place lies behind the rim, less than 0 on the wall. Which side it is on is said by the net. And where the points lie nearly as far apart as a wall is thick, the wall has no farther in.)
  float aside = 1.4 * uPoint[ring] - abs(BEHIND_RIM(s.zw)), leans = dot(s.xy, s.xy);
  if (aside > 0.0 && leans > 0.01 && s.w > 0.0) uv += s.xy * ((gLevel ? aside : -min(aside, 12.0) * smoothstep(15.0, 7.0, uPoint[ring])) * inversesqrt(leans) / (uPoint[ring] * POINTS));
#endif
  vec4 l = textureLod(uLight, vec3(uv, float(ring)), 0.0);
  Spot o;
  o.told = s.zw;
#ifdef LAND
  // No crests there.
  o.slope = s.xy; o.horizon = mix(l.x, l.y, uBlend); o.sky = l.z; o.near = 9.0; o.edge = 0.0;
#ifdef SHEER
  // On a sheer wall two points that lie side by side are tens of metres apart in height, and the edge of a shade between them would come out in steps. But how far away that is what
  // throws it is known (its inverse is kept): so the horizon follows from how high this place is, not from how high the ground is said to be here.
  if (dot(s.xy, s.xy) > 0.16) { vec2 h = textureLod(uShape, vec3(uv, float(ring)), 0.0).xy; o.horizon += (h.x + h.y - vPos.y) * clamp(l.w, 0.0, 0.022); }
#endif
  return o;
#else
  float jump = length(s.zw), near = l.w * 4.0;
  o.edge = smoothstep(0.02, 0.12, jump);
  if (jump > 0.02) {
    // Next to a crest: how much of the pixel lies behind it. A side that is turned away from the
    // eye cannot be seen, so it counts for nothing, or the skyline of a dune would be dotted.
    vec2 n = -s.zw / jump, up = s.xy - s.zw, lee = s.xy + s.zw;
    float foot = (abs(dot(n, px)) + abs(dot(n, py))) / uPoint[ring];
    float behind = clamp(near / max(foot * 1.2, 0.32 / uPoint[ring]) + 0.5, 0.0, 1.0);
    // (Never quite nothing of either: right on the skyline the net may stand out a little past the edge.)
    float a = max(V.y - dot(up, V.xz), 0.0) * (1.001 - behind), b = max(V.y - dot(lee, V.xz), 0.0) * (0.001 + behind);
    behind = a + b > 1e-7 ? b / (a + b) : behind;
    // (Where two crests meet neither counts, and what is known of them is a jumble: there it fades into the plain slope.
    // Without that the shade had teeth at every such place.)
    float sure = smoothstep(0.02, 0.17, jump);
    s.xy = mix(s.xy, mix(up, lee, behind), sure);
    if (abs(near) < 1.2) {
      // The light differs from one side to the other, so read it a little further from the edge.
      vec3 A = textureLod(uLight, vec3(uv + n * (-1.2 - near) / POINTS, float(ring)), 0.0).xyz;
      vec3 B = textureLod(uLight, vec3(uv + n * (1.2 - near) / POINTS, float(ring)), 0.0).xyz;
      l.xyz = mix(l.xyz, mix(A, B, behind), sure);
    }
  } else near = 9.0;
  o.slope = s.xy; o.horizon = mix(l.x, l.y, uBlend); o.sky = l.z; o.near = near * uPoint[ring];
  return o;
#endif
}

`;

export const FRAGMENT = GROUND_GLSL + /* glsl */`
#if defined(SWELLS) && !defined(LAND)
${SWELL_GLSL}${SHADE_GLSL}${WAVES_GLSL}#endif
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround);

  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph);
    s.sky = mix(s.sky, b.sky, vMorph); s.near = mix(s.near, b.near, vMorph); s.edge = mix(s.edge, b.edge, vMorph);
  }

#if defined(SWELLS) && !defined(LAND)
  // The whale: its wave leans, throws a shadow of its own, and shakes loose what lies on the slopes round it.
  float waved = 1.0, shaken = 0.0; vec2 past_ = pastWhale(vPos);
  if (swells(vPos.xz)) { waved = pastWave(vPos.xz, s.slope); s.slope += swellSlope(vPos.xz); vec2 off = vPos.xz - uSwellA.xy; shaken = smoothstep(0.0, 6.0, uSwellB.y) * exp(-dot(off, off) / 14000.0); }
  s.sky *= past_.y;
#endif

  // Into the wind's own directions: x across, y along.
  vec2 w = vec2(vPos.z * uWind.x - vPos.x * uWind.y, dot(vPos.xz, uWind));
  vec2 wx = vec2(px.y * uWind.x - px.x * uWind.y, dot(px, uWind)), wy = vec2(py.y * uWind.x - py.x * uWind.y, dot(py, uWind));
  float steep = length(s.slope), down = -dot(s.slope, uWind);
  float slip = smoothstep(0.27, 0.43, steep);
#if defined(SWELLS) && !defined(LAND)
  // What it turns over comes up darker, has no ripples, and slides down its steep sides.
  vec2 turned = vec2(0.0); if (swells(vPos.xz)) { vec4 torn_ = textureGrad(uVeil, vPos.xz / 23.0, px / 23.0, py / 23.0); turned = turnedAt(vPos.xz, torn_.y - 0.5); slip = max(slip, 0.85 * turned.y * smoothstep(0.10, 0.30, steep)); s.sky *= 1.0 - 0.16 * turned.x; }
#endif

  // Clouds of coarser and finer sand, a kilometre and some ten metres wide, and streets of wind.
  vec4 broad = textureGrad(uVeil, w / 1370.0 + uTile[3], wx / 1370.0, wy / 1370.0);
  // Bare floor between the dunes. The sand thins out over it slowly and raggedly, and lies on it in
  // long tongues the wind has drawn.
  vec4 crust = vec4(0.5), stains = vec4(0.5);
  float level = abs(vLay.x), bare = 0.0;
  if (level > 0.02) {
    stains = textureGrad(uCrust, w.yx / 118.0 + uTile[7], wx.yx / 118.0, wy.yx / 118.0);
    float torn = (broad.z - 0.5) * 0.9 + (broad.y - 0.5) * 0.5 + (stains.w - 0.5) * 0.8;
    bare = smoothstep(0.35, 0.59, level + torn) * smoothstep(0.02, 0.15, level) * (1.0 - smoothstep(0.10, 0.22, steep));
    bare *= 1.0 - 0.92 * smoothstep(0.55, 0.68, broad.x * 0.50 + broad.z * 0.50 + (stains.w - 0.5) * 0.45);
  }
  float clay = vLay.x > 0.0 ? bare : 0.0;

  // Ripples of three sizes: a hand, a man and a house wide. Each fades out before its waves come
  // close to the width of a pixel, where they would turn into lines and flicker.
  vec3 waves = length(vec2(wx.y, wy.y)) / vec3(0.172, 1.8, 17.2), fade = 1.0 - smoothstep(0.10, 0.34, waves);
  // Where a pixel holds several whole waves nothing is left of them but their mean: no need to look.
  vec2 lost = smoothstep(2.0, 3.0, waves.xy);
  float calm = (1.0 - slip) * (1.0 - bare);
#if defined(SWELLS) && !defined(LAND)
  calm *= 1.0 - 0.88 * turned.x;
#endif
  // (On the lesser levels the grains end where the widest ripples begin, so that only one of the two is read.)
  float close = uLevel > 1 ? 1.0 - smoothstep(18.0, 55.0, dist) : (1.0 - smoothstep(14.0, 30.0, dist)) * (1.0 - smoothstep(0.0, 0.1, bare));
  float afar = uLevel > 1 ? 1.0 : uLevel == 1 ? smoothstep(30.0, 52.0, dist) : 0.0;
  vec4 r1 = vec4(0.5, 0.5, 0.25, 0.5), r2 = r1, r3 = r1, grains = vec4(0.5);
  vec2 g = vec2(0.0);
  float patchy = 0.0;
  // From a walker's eyes: ways aside and along the wind for every metre one goes up towards the eye and the sun, over the slope.
  // (In flight nothing of it is even part of the shader: see sand.ts.)
#ifdef CLOSE_BY
  float near = uNear * (1.0 - smoothstep(0.6 * REACH, REACH, dist));
#else
  const float near = 0.0;
#endif
  float past = 1.0, trod = 0.0, raised = 0.0;
  vec2 at = w, sight = vec2(0.0), sunward = vec2(0.0);
  float crisply = 0.0; // how much of the ripples is worked out, and not read from their picture
  if (near > 0.0) {
    float over = V.y - dot(s.slope, V.xz);
    sight = vec2(V.z * uWind.x - V.x * uWind.y, dot(V.xz, uWind)) / max(over, 0.12);
    sunward = vec2(uLamp.z * uWind.x - uLamp.x * uWind.y, dot(uLamp.xz, uWind)) / max(uLamp.y - dot(s.slope, uLamp.xz), 0.03);
    if (uTrodAt.w > 0.0) trod = textureLod(uTrod, (vPos.xz - uTrodAt.xy) * uTrodAt.z + 0.5, 0.0).r;
    // (Seen from so flat that one ripple hides many, the picture does.)
    crisply = near * smoothstep(0.03, 0.12, over);
  }
  if (calm > 0.01) {
    vec4 mean = lost.x > 0.0 ? texelFetch(uRipples, ivec2(0), LAST) : r1;
    if (lost.x < 1.0 && crisply < 1.0) r1 = textureGrad(uRipples, w / 7.9 + uTile[0], wx / 7.9, wy / 7.9);
    if (lost.y < 1.0 && crisply < 1.0) r2 = textureGrad(uRipples, w / 83.0 + uTile[1], wx / 83.0, wy / 83.0);
    r1 = mix(r1, mean, lost.x); r2 = mix(r2, mean, lost.y);
    mat2 lean = mat2(0.97815, 0.20791, -0.20791, 0.97815);
    if (afar > 0.0) r3 = textureGrad(uRipples, lean * w / 790.0 + uTile[2], lean * wx / 790.0, lean * wy / 790.0);
    // Coarse dark sand lies in patches with a clear edge, and there the ripples stand higher.
    patchy = smoothstep(0.46, 0.54, broad.z * 0.62 + broad.y * 0.38 + (r3.z - 0.25) * 0.20 - (vLay.y - 0.5) * 0.12) * calm;
    if (crisply > 0.0) {
      // The wide ripples first: the small ones ride on them.
      float lift, high = 0.0575 * fade.y * calm * (0.35 + 0.65 * patchy);
      vec4 c = crisp(textureGrad(uWaves, w / 83.0 + uTile[1], wx / 83.0, wy / 83.0), high, sight, sunward, waves.y, 0.11, 2, lift);
      r2.xyz = mix(r2.xyz, c.xyz, crisply); past = c.w;
      lift *= high * 1.8; raised = lift; at += sight * lift * near;
      high = 0.0975 * fade.x * calm * (0.45 + 0.55 * patchy);
      c = crisp(textureGrad(uWaves, at / 7.9 + uTile[0], wx / 7.9, wy / 7.9), high, sight, sunward, waves.x, 0.012, 4, lift);
      // (A foot has levelled them, and left loose lumps.)
      c = mix(c, vec4(0.5, 0.5, 0.25, 1.0), trod); lift *= high * 0.172 * (1.0 - trod);
      r1.xyz = mix(r1.xyz, c.xyz, crisply); past = mix(1.0, past * c.w, crisply);
      raised += lift; at += sight * lift * near;
    }
    g = (r1.xy - 0.5) * 0.78 * fade.x * calm * (0.45 + 0.55 * patchy)
      + (r2.xy - 0.5) * 0.46 * fade.y * calm * (0.35 + 0.65 * patchy)
      + (r3.xy - 0.5) * 0.17 * fade.z * calm * afar * (0.55 + 0.45 * patchy);
  }
  // Close by the sand is a skin of grains: little lumps, light and dark ones, and some that shine.
  // (For somebody on foot they are drawn one by one, and this is only read where it breaks up what would be too even.)
  close *= 1.0 - near;
  if (uLevel > 0 && close > 0.0 || near > 0.0 && max(bare, trod) > 0.0) {
    grains = textureGrad(uVeil, w / 2.1 + uTile[5], wx / 2.1, wy / 2.1);
    g += (grains.zw - 0.5) * vec2(0.22, 0.16) * close;
  }
  vec4 grit = vec4(0.5);
  if (near > 0.0) {
    // (Read a little sharper than a pixel is wide: grains may twinkle.)
    grit = textureGrad(uGrit, at / ${GRIT.toFixed(1)} + uTile[12], wx / ${(GRIT * 1.4).toFixed(2)}, wy / ${(GRIT * 1.4).toFixed(2)});
    g -= (grit.xy - 0.5) * (0.9 - 0.5 * clay) * near;
    g += (grains.zy - 0.5) * 0.4 * trod * near;
  }
  // The skin of the floors. One sees its small plates only from close by, before they come near to the
  // size of a pixel, and only where hardly any sand lies in their cracks.
  float split = 0.0;
  if (bare > 0.01) {
    float foot = max(length(wx), length(wy)), seen = (1.0 - smoothstep(0.035, 0.15, foot)) * (1.0 - smoothstep(40.0, 72.0, dist));
    if (vLay.x < 0.0) crust = textureGrad(uRipples, w / 11.0 + uTile[6], wx / 11.0, wy / 11.0);
    else if (seen > 0.0) {
      // (From close by no crack is a line drawn with a ruler.)
      vec2 torn = near > 0.0 ? (grains.zy - 0.5) * vec2(0.13, 0.15) * near : vec2(0.0);
      crust = textureGrad(uCrust, (w + torn) / ${CLAY.toFixed(1)} + uTile[8], wx / ${CLAY.toFixed(1)}, wy / ${CLAY.toFixed(1)});
      seen *= smoothstep(0.45, 0.95, bare) * (1.0 - 0.85 * smoothstep(0.50, 0.66, stains.w * 0.65 + broad.z * 0.35));
      float open = crust.z;
      if (near > 0.0) {
        // Broken edges, and no sun at the bottom.
        open = mix(open, smoothstep(0.30, 0.62, open + (grains.z - 0.5) * 0.9 * open), near);
        // Between them hairlines, where the skin is thin.
        float hair = textureGrad(uCrust, (w.yx + torn.yx * 0.5) / ${HAIR} + uTile[7] * 27.0, wx.yx / ${HAIR}, wy.yx / ${HAIR}).z;
        open = max(open, 0.8 * near * smoothstep(0.35, 0.75, hair + (grains.z - 0.5) * 0.6) * smoothstep(0.42, 0.62, broad.z * 0.5 + stains.w * 0.5));
        past *= 1.0 - near * seen * open * (1.0 - 0.7 * uLamp.y);
      }
      split = open * seen;
      g += (crust.xy - 0.5) * 1.5 * seen;
    }
  }

  // Pebbles on the floors, thick where stones lie and here and there on clay.
  vec3 stone = vec3(0.0); float dice = 0.0;
  if (near > 0.0 && level > 0.05 && slip < 0.5) {
    float many = smoothstep(0.02, 0.6, bare) * (vLay.x < 0.0 ? 0.65 + 1.8 * (stains.w - 0.4) : 0.14), foot = max(length(wx), length(wy));
    for (int k = 0; k < (vLay.x < 0.0 ? 2 : 1); k++) {
      float tile = k == 0 ? ${PEBBLES.toFixed(1)} : ${(PEBBLES / 2).toFixed(3)}, own, number;
      vec3 one = pebble(k == 0 ? at / tile + uTile[13] : (at / tile + uTile[13] * 2.0).yx, tile, many, sight, sunward, foot, own, number);
      past *= mix(1.0, own, near);
      if (one.z > stone.z) { stone = one; dice = number; }
    }
    stone.z *= near;
    g = mix(g, stone.xy + (grains.zy - 0.5) * 1.8 + (grit.xy - 0.5) * 0.7, stone.z);
  }

  // One more look at the streaks: sand running with the wind, or slide marks on a slip face.
  bool slides = slip > 0.5;
  vec2 su = slides ? vec2(1.0 / 47.0, 1.0 / 260.0) : vec2(1.0 / 34.0, 1.0 / 150.0);
  vec2 shift = slides ? uTile[4] : -vec2(0.0, uTime * 7.5 / 150.0);
  vec4 veil = textureGrad(uVeil, w * su + shift, wx * su, wy * su);
  float streak = (veil.x - 0.5) * abs(slip * 2.0 - 1.0);
  if (slides) g.x += streak * mix(0.02, 0.15, smoothstep(0.40, 0.72, broad.z + (veil.y - 0.5) * 0.6));
  // Steep faces are made of what has come down them: tongue lies on tongue, small ones and whole sheets.
  vec4 tongue = vec4(0.5, 0.5, 0.5, 0.4), sheet = tongue;
  if (slip > 0.02) {
    vec2 a = vec2(44.0, 62.0), b = vec2(139.0, 205.0);
    tongue = textureGrad(uSlides, w / a + uTile[9], wx / a, wy / a);
    if (uLevel > 0) sheet = textureGrad(uSlides, w / b + uTile[10], wx / b, wy / b);
    g += ((tongue.xy - 0.5) * 0.28 + (sheet.xy - 0.5) * 0.28) * slip;
    if (near > 0.0) {
      // (The same once more, as small as a hand: what a step or a breath of wind sets loose.)
      vec4 small = textureGrad(uSlides, w / vec2(4.4, 6.2) + uTile[9] * 10.0, wx / vec2(4.4, 6.2), wy / vec2(4.4, 6.2));
      g += (small.xy - 0.5) * 0.36 * slip * near;
      tongue.zw += (small.zw - vec2(0.5, 0.42)) * 0.8 * near;
    }
  }
  // Sand set loose by a low pass runs down the slip face in tongues, and settles again. A little of it runs by
  // itself, here and there under the crest where the wind drops new sand over the edge.
  float loose = 0.0;
  float fresh = slides && uLevel > 0 && dist < 420.0 ? smoothstep(34.0, 6.0, abs(s.near)) * step(0.0, s.near) * smoothstep(0.53, 0.60, textureLod(uVeil, vec2(w.x / 210.0 + uTile[4].x, uTime * 0.0047), 0.0).y) * smoothstep(420.0, 160.0, dist) : 0.0;
#if defined(SWELLS) && !defined(LAND)
  if (slides) fresh = max(fresh, 1.9 * shaken);
#endif
  if (fresh > 0.0 || slides && uSkimming > 0.0) {
    loose = 0.38 * fresh;
    if (uSkimming > 0.0) for (int i = 0; i < SKIMS; i++) {
      vec2 d = vPos.xz - uSkim[i].xy, fall = -s.slope / max(steep, 0.1);
      float along = dot(d, fall), aside = dot(d, vec2(-fall.y, fall.x)), run = uSkim[i].z * 7.0;
      loose += uSkim[i].w * smoothstep(9.0, 2.0, abs(aside)) * smoothstep(-5.0, 1.0, along) * smoothstep(run + 7.0, run - 3.0, along);
    }
    loose = min(loose, 1.0);
#if defined(SWELLS) && !defined(LAND)
    loose *= 1.0 - 0.8 * turned.x;
#endif
    if (loose > 0.01) {
      vec4 a = textureGrad(uVeil, w / vec2(9.0, 38.0) + vec2(0.0, uTime * -0.17), wx / vec2(9.0, 38.0), wy / vec2(9.0, 38.0));
      // (It thins out towards the foot, where the face is less steep: else it would end there as if cut off.)
      loose *= smoothstep(0.36, 0.72, a.x * 0.7 + a.z * 0.3) * smoothstep(0.55, 0.92, slip);
      g += vec2(a.x - 0.5, a.z - 0.5) * 0.6 * loose;
    }
  }

  // Back to the world's directions.
  vec2 bump = vec2(-uWind.y * g.x + uWind.x * g.y, uWind.x * g.x + uWind.y * g.y);
  vec3 N = normalize(vec3(-s.slope - bump, 1.0).xzy);
  vec3 G = normalize(vec3(-s.slope, 1.0).xzy);

  // Colour of the sand: pale and fine on the crests, where the wind sorts it, coarser and darker in the
  // troughs behind them and in the streets the wind has swept.
  float hollow = 1.0 - s.sky, streets = broad.x - 0.5;
  float tone = 0.30 + (0.55 - vLay.y) * 1.10 + (hollow - 0.06) * 2.6 + (broad.y - 0.5) * 0.7 + streets * 0.25 + patchy * 0.36;
  tone += ((0.25 - r2.z) * 0.24 + (0.25 - r1.z) * 0.10 + (0.25 - r3.z) * 0.55 * fade.z + streak * 0.10) * calm;
  // With the sun behind one's back the dunes hide their shadows. There one tells them apart by their
  // sand alone, so there it differs more, as it does to the eye.
  float back = max(dot(uLamp, V), 0.0), behind = back * back * smoothstep(0.05, 0.25, uLamp.y) * uDirect;
  tone = 0.36 + (tone - 0.36) * (1.0 + 1.0 * behind) + 0.17 * behind;
  vec3 sand = mix(vec3(0.70, 0.602, 0.478), vec3(0.455, 0.355, 0.255), clamp(tone, 0.0, 1.0));
  sand = mix(sand, vec3(0.65, 0.555, 0.435), slip * 0.55);
  float region = vRegion + (broad.y - 0.5) * 0.05;
  sand *= mix(mix(vec3(1.0), vec3(1.10, 0.90, 0.71), 0.75 * smoothstep(0.51, 0.62, region)), vec3(1.05, 1.07, 1.10), 0.7 * smoothstep(0.48, 0.38, region));
  // Heavy dark grains stay behind where the wind has carried the light ones off: in the troughs of the ripples.
  sand *= 1.0 - calm * (0.17 * smoothstep(0.30, 0.06, r2.z) * fade.y + 0.15 * smoothstep(0.30, 0.06, r1.z) * fade.x) * (0.35 + 0.65 * patchy);
  // Slides leave paler and darker tongues, and close by one sees the single grains.
  sand *= 1.0 + (slides ? streak * 0.17 + (broad.z - 0.5) * 0.30 * (slip * 2.0 - 1.0) : 0.0) + slip * ((tongue.z - 0.5) * 0.26 + (sheet.z - 0.5) * 0.26 + (tongue.w - 0.42) * 0.36 + (sheet.w - 0.42) * 0.36) + (veil.z - 0.5) * 0.14 + (grains.w - 0.5) * 0.42 * close + (grains.z - 0.5) * 0.12 * close;
  sand *= 1.0 + loose * 0.24 + (grit.z - 0.5) * 0.9 * near;
#if defined(SWELLS) && !defined(LAND)
  sand *= mix(vec3(1.0), vec3(0.590, 0.560, 0.524), clamp(turned.x * (0.90 + 0.7 * (broad.y - 0.35)), 0.0, 1.0)) * (1.0 - 0.10 * turned.y);
#endif
  // Less light gets down between the ripples.
  sand *= (1.0 - calm * fade.x * (0.20 - 0.42 * r1.z)) * (1.0 - calm * fade.y * (0.16 - 0.36 * r2.z));
  if (bare > 0.01) {
    // Clay is pale and even. Where the last water stood it is darker, and its shores have left salt.
    // Here and there one sees the shallow bed in which it came.
    float pool = broad.y * 0.60 + stains.w * 0.40 + (level - 0.85) * 0.25, wet = smoothstep(0.54, 0.68, pool);
    float salt = smoothstep(0.48, 0.54, pool) * (1.0 - smoothstep(0.55, 0.63, pool)) * smoothstep(0.42, 0.60, stains.w);
    float way = abs(broad.z * 0.30 + broad.y * 0.70 - 0.475), bed = 1.0 - smoothstep(0.004, 0.014, way), bank = smoothstep(0.008, 0.016, way) * (1.0 - smoothstep(0.016, 0.030, way));
    vec3 mud = mix(vec3(0.665, 0.580, 0.468), vec3(0.475, 0.378, 0.275), wet * 0.62) + salt * vec3(0.085, 0.092, 0.098);
    mud *= (0.72 + 0.52 * stains.w) * (1.0 - 0.20 * bed + 0.06 * bank) * (1.0 + (veil.z - 0.5) * 0.10);
    mud = mix(mud, vec3(0.27, 0.205, 0.145), split * 0.80);
    vec3 rubble = mix(vec3(0.44, 0.365, 0.29), vec3(0.25, 0.20, 0.165), clamp(crust.w * (1.1 - 0.9 * near) + (stains.w - 0.5) * 0.9 + (broad.y - 0.5) * 0.7, 0.0, 1.0));
    sand = mix(sand, vLay.x > 0.0 ? mud : rubble, bare);
  }
  if (stone.z > 0.0) sand = mix(sand, mix(vec3(0.27, 0.215, 0.17), vec3(0.63, 0.53, 0.42), fract(dice * 53.0)) * (0.7 + 0.6 * grit.z), stone.z);

  float NV = clamp(dot(N, V), 0.02, 1.0), NL = dot(N, uLamp);
  // (The edge of a shade is at least as soft as a pixel is wide, or it would be a staircase.)
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp)) * past;
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }

#ifdef CLOSE_BY
  // (The walker's shadow bends over the ripples as well.)
  if (uFigure > 0.0) sunny *= figureSun(vPos + vec3(0.0, raised * near, 0.0));
#endif
#if defined(SWELLS) && !defined(LAND)
  sunny *= waved * past_.x;
#endif
  sunny *= stormSun(vPos, uEye, uLamp) * ruinSun(vPos, 0.10, fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))));
  // Rough sand is flatter than chalk: it throws light back to where it came from (after Oren and Nayar).
  float lit = max(NL, 0.0);
  float ss = dot(uLamp, V) - NL * NV, tt = ss > 0.0 ? max(max(NL, NV), 0.05) : 1.0;
  float rough = lit * (0.76 + 0.36 * ss / tt);
  // The unseen grains and ripples throw shadows too: what leans away from a high sun darkens faster
  // than chalk would, and right across from the sun, where they hide their own shadows, it glows.
  float even = max(uLamp.y, 0.05);
  rough *= pow(clamp(lit / even, 0.05, 1.8), 0.85 * smoothstep(0.10, 0.40, uLamp.y)) * (0.95 - 0.05 * behind + 0.13 * pow(back, 40.0));
  // Against the sun grains shine a little at a flat angle.
  vec3 H = normalize(uLamp + V);
  float NH = max(dot(N, H), 0.0), VH = clamp(1.0 - dot(V, H), 0.0, 1.0);
  float sheen = lit * (0.05 + 0.95 * VH * VH * VH * VH * VH) * pow(NH, 14.0) * 1.5;

  vec3 open = uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ;
  // Shade is not grey: the sunlit sand all round throws its colour into it.
  vec3 colour = sand * mix(vec3(1.10, 0.995, 0.885), vec3(1.0), max(sunny * uDirect, uNight)) * (uSunLight * sunny * rough + max(open, 0.0) * mix(vec3(0.474, 0.494, 0.526), vec3(0.500, 0.496, 0.500), bare) * s.sky + uBounce * (hollow * 0.20 + mix(0.55, 0.16, uNight) * (1.0 - N.y) + 0.03 - 0.02 * uNight));
  colour += uSunLight * sunny * sheen * vec3(1.0, 0.96, 0.90) * 0.5;

  // Glitter: here and there a grain that happens to stand right. The nearer, the more of them.
  float shine = near > 0.5 ? grit.w : grains.w;
  if (uLevel > 0 && dist < 55.0 && shine > (near > 0.5 ? 0.90 : 0.86)) {
    float a = fract(shine * 977.0) * 6.2832, b = fract(shine * 6131.0) * 0.6;
    vec3 M = normalize(N + vec3(cos(a) * b, 0.0, sin(a) * b));
    colour += uSunLight * sunny * smoothstep(0.972, 0.998, dot(M, H)) * 3.2 * smoothstep(0.86, 0.95, shine) * (near > 0.5 ? smoothstep(0.32, 0.12, length(grit.xy - 0.5)) * (1.0 - trod) * (0.85 - 0.45 * uNight) : close);
  }

  // Sand on the move, thickest just before and behind a crest.
  float crest = s.edge * exp(-abs(s.near) / (s.near > 0.0 ? 5.0 : 11.0));
  float drift = max(1.0 - slip * 2.0, 0.0) * clamp(streak * 0.6 + 0.2, 0.0, 1.0) * (0.10 + 0.5 * crest) * smoothstep(0.35, 0.65, broad.z + 0.1);
  float ahead = max(dot(-V, uLamp), 0.0);
  vec3 dust = vec3(0.64, 0.55, 0.43) * (uSunLight * mix(0.06, 1.0, sunny) * (0.30 + 0.8 * ahead * ahead * ahead) + open * 0.8);
  // Running sand smokes a little, and that shows even in the shade.
  colour = mix(colour, dust * (1.0 + 0.5 * loose), min(drift * 0.55 + loose * 0.7, 0.85));

  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), 1.0);
  // The storm's murk lies before everything else.
  oColour.rgb = strewn(mix(stormColour(-V, vPos.y, max(uSky0, 0.0), uSunLight), oColour.rgb, exp(-0.6 * stormMurk(-V, dist))));
}
`;

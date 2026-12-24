// Draws the dune sea: a net of points over every ring, and the look of the sand on it.
import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, Frustum, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Matrix4, Mesh, ShaderMaterial, Vector3, Vector4, type IUniform, type PerspectiveCamera } from "three";
import { cellOf, FINE, POINTS, RINGS } from "./clipmap";
import { CLAY, LAST, type Detail } from "./detail";
import type { Ground } from "./ground";
import { RUIN_SUN_GLSL, sunUniforms } from "./scatter/sun";
import { HAZE_GLSL } from "./sky";
import { STREWN_GLSL } from "./slim";
import { STORM_AIR_GLSL } from "./storm/air.glsl";
import { height, slopeAt, WIND } from "../world/dunes";

/** How many places of loose sand are remembered. */
const SKIMS = 6;

const NET = /* glsl */`
const int POINTS = ${POINTS}, FINE = ${FINE}, RINGS = ${RINGS};
uniform highp sampler2DArray uSlopes, uShape;
uniform ivec4 uStart[RINGS]; // first cell drawn (xy) and how far the hole in the middle is off (zw)
uniform vec3 uAt[RINGS];     // where that cell lies in the scene, and the width of a cell
uniform vec3 uEye;
uniform float uSide, uMorph0, uMorph1, uFloor;
uniform int uInner;
in vec3 aBlock;

// A point of the net. The two points on both sides of a crest move onto it, so that it is a clean
// line whichever way it runs, and not a row of teeth.
vec3 place(int ring, ivec2 cell, vec2 at, float wide, out vec2 lay) {
  ivec3 k = ivec3((cell * FINE) & (POINTS - 1), ring);
  vec4 shape = texelFetch(uShape, k, 0), s = texelFetch(uSlopes, k, 0);
  // Two small numbers in one: what lies there, and how far up on its dune.
  lay.y = floor(shape.w / 32.0);
  lay = vec2((shape.w - 32.0 * lay.y) / 15.0 - 1.0, lay.y / 31.0);
  vec3 p = vec3(at.x, shape.x + shape.y, at.y);
  float jump = length(s.zw);
  if (jump > 0.03) {
    vec2 n = -s.zw / jump;
    float point = wide / float(FINE), near = shape.z * 4.0 * point;
    vec2 go = abs(n.x) > abs(n.y) ? vec2(-near / n.x, 0.0) : vec2(0.0, -near / n.y);
    if (abs(go.x) + abs(go.y) < wide) {
      // Its height there: from a little way upwind, where the sand is smooth, up to the edge.
      float back = 1.3 * point;
      vec3 uv = vec3((vec2(k.xy) + (go - n * back) / point + 0.5) / float(POINTS), float(ring));
      vec4 h = textureLod(uShape, uv, 0.0), u = textureLod(uSlopes, uv, 0.0);
      p.xz += go;
      p.y = h.x + h.y + dot(u.xy - u.zw, n) * back;
    }
  }
  return p;
}
`;

const VERTEX = NET + /* glsl */`
centroid out vec3 vPos;
centroid out vec2 vRingUv;
out vec2 vGround;
centroid out float vMorph;
centroid out vec2 vLay;
flat out int vRing;
out float vRegion;
uniform vec2 uWrap[RINGS];
uniform int uReady; // the finest ring that holds anything yet
uniform sampler2D uVeil; uniform vec2 uWind, uTile[12];

void main() {
  int ring = int(aBlock.z);
  float wide = uAt[ring].z;
  ivec2 i = ivec2(position.xz + aBlock.xy);
  // The hole in the middle follows the ring inside it, which moves in smaller steps.
  int a = int(uSide) / 4;
  if (ring > uInner) {
    if (i.x == a || i.x == 3 * a) i.x += uStart[ring].z;
    if (i.y == a || i.y == 3 * a) i.y += uStart[ring].w;
  }
  ivec2 cell = uStart[ring].xy + i;
  vec2 at = uAt[ring].xy + vec2(i) * wide;
  vec2 off = abs(at - uEye.xz);
  float far = max(max(off.x, off.y), uFloor) / wide;
  float k = clamp((far - uMorph0) / (uMorph1 - uMorph0), 0.0, 1.0);
  vec3 p = place(ring, cell, at, wide, vLay);
  if (k > 0.0 && ring < RINGS - 1) {
    // Towards its edge a ring turns into the coarser one that follows.
    ivec2 odd = cell & 1;
    vec2 lay;
    p = mix(p, place(ring + 1, (cell - odd) / 2, at - vec2(odd) * wide, wide * 2.0, lay), k);
    vLay = mix(vLay, lay, k);
  }
  // It is shaded with what the next finer ring knows, which reaches as far as this one is drawn: what comes into the
  // picture anew is then twice as far away. (The finest that is ready serves two rings, and between them nothing changes.)
  int fine = max(ring - 1, uReady);
  vPos = p; vGround = p.xz; vRing = fine; vMorph = ring > uReady ? k : 0.0;
  // The desert is not the same everywhere: red sand from old stone here, nearly white there, ten kilometres apart.
  vec2 land = vec2(p.z * uWind.x - p.x * uWind.y, dot(p.xz, uWind)) / 9700.0 + uTile[11];
  vRegion = textureLod(uVeil, land, 3.0).y * 0.7 + textureLod(uVeil, land + 0.37, 3.0).x * 0.3;
  vRingUv = (p.xz + uWrap[fine]) / (uAt[fine].z / float(FINE)) / float(POINTS) + 0.5 / float(POINTS);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

const FRAGMENT = HAZE_GLSL + STORM_AIR_GLSL + RUIN_SUN_GLSL + STREWN_GLSL + /* glsl */`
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
uniform vec2 uWind, uTile[12];
uniform int uLevel;           // 0 the lightest
uniform vec4 uSkim[SKIMS];    // where something flew low over a slip face: place (xz), age (s), strength
uniform float uSkimming;
uniform vec4 uShadeX, uShadeY; uniform float uShadeOn;
// Read inside the triangle even at its edge: past a crest the ground is another one.
centroid in vec3 vPos;
centroid in vec2 vRingUv;
in vec2 vGround;
centroid in float vMorph;
centroid in vec2 vLay;
flat in int vRing;
in float vRegion;
out vec4 oColour;

struct Spot { vec2 slope; float horizon, sky, near, edge; };

// What is known of a place in one ring. px, py: how far one pixel reaches along the ground.
Spot spot(int ring, vec2 uv, vec2 px, vec2 py, vec3 V) {
  vec4 s = textureLod(uSlopes, vec3(uv, float(ring)), 0.0), l = textureLod(uLight, vec3(uv, float(ring)), 0.0);
  float jump = length(s.zw), near = l.w * 4.0;
  Spot o;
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
}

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


  // Into the wind's own directions: x across, y along.
  vec2 w = vec2(vPos.z * uWind.x - vPos.x * uWind.y, dot(vPos.xz, uWind));
  vec2 wx = vec2(px.y * uWind.x - px.x * uWind.y, dot(px, uWind)), wy = vec2(py.y * uWind.x - py.x * uWind.y, dot(py, uWind));
  float steep = length(s.slope), down = -dot(s.slope, uWind);
  float slip = smoothstep(0.27, 0.43, steep);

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
  // (On the lesser levels the grains end where the widest ripples begin, so that only one of the two is read.)
  float close = uLevel > 1 ? 1.0 - smoothstep(18.0, 55.0, dist) : (1.0 - smoothstep(14.0, 30.0, dist)) * (1.0 - smoothstep(0.0, 0.1, bare));
  float afar = uLevel > 1 ? 1.0 : uLevel == 1 ? smoothstep(30.0, 52.0, dist) : 0.0;
  vec4 r1 = vec4(0.5, 0.5, 0.25, 0.5), r2 = r1, r3 = r1, grains = vec4(0.5);
  vec2 g = vec2(0.0);
  float patchy = 0.0;
  if (calm > 0.01) {
    vec4 mean = lost.x > 0.0 ? texelFetch(uRipples, ivec2(0), LAST) : r1;
    if (lost.x < 1.0) r1 = textureGrad(uRipples, w / 7.9 + uTile[0], wx / 7.9, wy / 7.9);
    if (lost.y < 1.0) r2 = textureGrad(uRipples, w / 83.0 + uTile[1], wx / 83.0, wy / 83.0);
    r1 = mix(r1, mean, lost.x); r2 = mix(r2, mean, lost.y);
    mat2 lean = mat2(0.97815, 0.20791, -0.20791, 0.97815);
    if (afar > 0.0) r3 = textureGrad(uRipples, lean * w / 790.0 + uTile[2], lean * wx / 790.0, lean * wy / 790.0);
    // Coarse dark sand lies in patches with a clear edge, and there the ripples stand higher.
    patchy = smoothstep(0.46, 0.54, broad.z * 0.62 + broad.y * 0.38 + (r3.z - 0.25) * 0.20 - (vLay.y - 0.5) * 0.12) * calm;
    g = (r1.xy - 0.5) * 0.78 * fade.x * calm * (0.45 + 0.55 * patchy)
      + (r2.xy - 0.5) * 0.46 * fade.y * calm * (0.35 + 0.65 * patchy)
      + (r3.xy - 0.5) * 0.17 * fade.z * calm * afar * (0.55 + 0.45 * patchy);
  }
  // Close by the sand is a skin of grains: little lumps, light and dark ones, and some that shine.
  if (uLevel > 0 && close > 0.0) {
    grains = textureGrad(uVeil, w / 2.1 + uTile[5], wx / 2.1, wy / 2.1);
    g += (grains.zw - 0.5) * vec2(0.22, 0.16) * close;
  }
  // The skin of the floors. One sees its small plates only from close by, before they come near to the
  // size of a pixel, and only where hardly any sand lies in their cracks.
  float split = 0.0;
  if (bare > 0.01) {
    float foot = max(length(wx), length(wy)), seen = (1.0 - smoothstep(0.035, 0.15, foot)) * (1.0 - smoothstep(40.0, 72.0, dist));
    if (vLay.x < 0.0) crust = textureGrad(uRipples, w / 11.0 + uTile[6], wx / 11.0, wy / 11.0);
    else if (seen > 0.0) {
      crust = textureGrad(uCrust, w / ${CLAY.toFixed(1)} + uTile[8], wx / ${CLAY.toFixed(1)}, wy / ${CLAY.toFixed(1)});
      seen *= smoothstep(0.45, 0.95, bare) * (1.0 - 0.85 * smoothstep(0.50, 0.66, stains.w * 0.65 + broad.z * 0.35));
      split = crust.z * seen;
      g += (crust.xy - 0.5) * 1.5 * seen;
    }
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
  }
  // Sand set loose by a low pass runs down the slip face in tongues, and settles again. A little of it runs by
  // itself, here and there under the crest where the wind drops new sand over the edge.
  float loose = 0.0;
  float fresh = slides && uLevel > 0 && dist < 420.0 ? smoothstep(34.0, 6.0, abs(s.near)) * step(0.0, s.near) * smoothstep(0.53, 0.60, textureLod(uVeil, vec2(w.x / 210.0 + uTile[4].x, uTime * 0.0047), 0.0).y) * smoothstep(420.0, 160.0, dist) : 0.0;
  if (fresh > 0.0 || slides && uSkimming > 0.0) {
    loose = 0.38 * fresh;
    if (uSkimming > 0.0) for (int i = 0; i < SKIMS; i++) {
      vec2 d = vPos.xz - uSkim[i].xy, fall = -s.slope / max(steep, 0.1);
      float along = dot(d, fall), aside = dot(d, vec2(-fall.y, fall.x)), run = uSkim[i].z * 7.0;
      loose += uSkim[i].w * smoothstep(9.0, 2.0, abs(aside)) * smoothstep(-5.0, 1.0, along) * smoothstep(run + 7.0, run - 3.0, along);
    }
    loose = min(loose, 1.0);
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
  sand *= 1.0 + loose * 0.24;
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
    vec3 rubble = mix(vec3(0.44, 0.365, 0.29), vec3(0.25, 0.20, 0.165), clamp(crust.w * 1.1 + (stains.w - 0.5) * 0.9 + (broad.y - 0.5) * 0.7, 0.0, 1.0));
    sand = mix(sand, vLay.x > 0.0 ? mud : rubble, bare);
  }

  float NV = clamp(dot(N, V), 0.02, 1.0), NL = dot(N, uLamp);
  // (The edge of a shade is at least as soft as a pixel is wide, or it would be a staircase.)
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }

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
  if (uLevel > 0 && dist < 55.0 && grains.w > 0.86) {
    float a = fract(grains.w * 977.0) * 6.2832, b = fract(grains.w * 6131.0) * 0.6;
    vec3 M = normalize(N + vec3(cos(a) * b, 0.0, sin(a) * b));
    colour += uSunLight * sunny * smoothstep(0.972, 0.998, dot(M, H)) * 3.2 * smoothstep(0.86, 0.95, grains.w) * close;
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

export interface Sand {
  mesh: Mesh;
  material: ShaderMaterial;
  uniforms: Record<string, IUniform>;
  /** Triangles sent to the graphics card for the last picture. */
  triangles: number;
  /** Cells along each side of the net: how fine the shape is drawn. */
  setSide(side: number): void;
  /** How much close-up detail: 0 none, 1 and more all of it. */
  setLevel(level: 0 | 1 | 2 | 3): void;
  /** Something flies at this world place. Where it passes low over a slip face, sand breaks loose. */
  skim(x: number, y: number, z: number, origin: { x: number; z: number }, t: number): void;
  /** Chooses what to draw for this picture. `floor` is the height of the sand under the eye. */
  update(ground: Ground, camera: PerspectiveCamera, origin: { x: number; z: number }, floor: number, t: number): void;
  dispose(): void;
}

/** A square of cells with x and z from 0 to `n`, cut along the diagonal most crests follow. */
function block(n: number): BufferGeometry {
  const g = new BufferGeometry(), at: number[] = [], index: number[] = [];
  for (let z = 0; z <= n; z++) for (let x = 0; x <= n; x++) at.push(x, 0, z);
  for (let z = 0; z < n; z++) for (let x = 0; x < n; x++) {
    const a = z * (n + 1) + x, b = a + n + 1;
    index.push(a, b, a + 1, a + 1, b, b + 1);
  }
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setIndex(index);
  return g;
}

/** No dune is higher than this (m). */
const TALLEST = 480;
const MAX_BLOCKS = 16 + 12 * RINGS;
const TILES = [7.9, 83, 790, 1370];


export function createSand(ground: Ground, detail: Detail, shared: Record<string, IUniform>): Sand {
  const start = new Int32Array(RINGS * 4), at = new Float32Array(RINGS * 3), wrapAt = new Float32Array(RINGS * 2), up = new Float32Array(RINGS * 2);
  const tiles = new Float32Array(24);
  const uniforms: Record<string, IUniform> = {
    ...shared, ...sunUniforms(),
    uSlopes: { value: ground.slopes }, uShape: { value: ground.shape }, uLight: { value: ground.light },
    uRipples: { value: detail.ripples }, uVeil: { value: detail.veil }, uCrust: { value: detail.crust }, uSlides: { value: detail.slides },
    uStart: { value: start }, uAt: { value: at }, uWrap: { value: wrapAt }, uUp: { value: up },
    uPoint: { value: Array.from({ length: RINGS }, (_, i) => cellOf(i) / FINE) },
    uEye: { value: new Vector3() }, uSide: { value: 0 }, uMorph0: { value: 0 }, uMorph1: { value: 1 }, uFloor: { value: 0 }, uInner: { value: 0 }, uReady: { value: 0 },
    uBlend: { value: 0 }, uTime: { value: 0 }, uFar: { value: 1 }, uWind: { value: [WIND.x, WIND.z] }, uTile: { value: tiles },
    uLevel: { value: 2 }, uSkim: { value: Array.from({ length: SKIMS }, () => new Vector4(0, 0, 0, 0)) }, uSkimming: { value: 0 },
  };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms });
  const blocks = new InstancedBufferAttribute(new Float32Array(MAX_BLOCKS * 3), 3);
  blocks.setUsage(DynamicDrawUsage);
  let geometry = new InstancedBufferGeometry(), side = 0;
  const mesh = new Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 0.1; // after all that stands before it: what they cover is not worked out
  const frustum = new Frustum(), m = new Matrix4(), slope = { x: 0, z: 0 };
  const skims = Array.from({ length: SKIMS }, () => ({ x: 0, z: 0, t: 0, strong: 0 }));
  // Rings start on even cells: they stand still while the eye moves, and jump by two.
  const startOf = (eye: number, ring: number): number => 2 * Math.round((eye / cellOf(ring) - side / 2) / 2);

  /** Whether a box can be in the picture. */
  function seen(x0: number, z0: number, w: number, y1: number): boolean {
    for (const p of frustum.planes) {
      const n = p.normal;
      if (n.x * (n.x > 0 ? x0 + w : x0) + n.y * (n.y > 0 ? y1 : 0) + n.z * (n.z > 0 ? z0 + w : z0) + p.constant < 0) return false;
    }
    return true;
  }

  const sand: Sand = {
    mesh, material, uniforms, triangles: 0,
    setSide(n) {
      if (n === side) return;
      side = n;
      geometry.dispose();
      const b = block(side / 4);
      geometry = new InstancedBufferGeometry();
      geometry.index = b.index;
      geometry.setAttribute("position", b.getAttribute("position"));
      geometry.setAttribute("aBlock", blocks);
      mesh.geometry = geometry;
      uniforms.uSide.value = side;
      uniforms.uMorph1.value = side / 2 - 3;
      uniforms.uMorph0.value = side / 2 * 0.66;
    },
    setLevel(level) { uniforms.uLevel.value = level; },
    skim(x, y, z, origin, t) {
      const low = Math.max(0, 1 - (y - height(x, z)) / 16);
      if (low > 0 && (t < skims[0].t || t - skims[0].t > 0.16 || skims[0].strong === 0)) {
        slopeAt(x, z, slope);
        const steep = Math.hypot(slope.x, slope.z);
        if (steep > 0.45) { const s = skims.pop()!; s.x = x; s.z = z; s.t = t; s.strong = Math.min(1, low * 1.6); skims.unshift(s); }
      }
      let any = 0;
      skims.forEach((s, i) => {
        const age = t - s.t, on = age < 0 ? 0 : s.strong * Math.min(1, age * 5) * Math.max(0, 1 - age / 4.5);
        if (on === 0 && age > 0.2) s.strong = 0;
        (uniforms.uSkim.value as Vector4[])[i].set(s.x - origin.x, s.z - origin.z, Math.max(0, age), on);
        any = Math.max(any, on);
      });
      uniforms.uSkimming.value = any;
    },
    update(ground, camera, origin, floor, t) {
      const eye = camera.position, ex = eye.x + origin.x, ez = eye.z + origin.z, q = side / 4;
      (uniforms.uEye.value as Vector3).copy(eye);
      uniforms.uTime.value = t % 3000;
      uniforms.uBlend.value = ground.blend;
      // From high up the finest rings are not needed.
      const above = Math.max(0, eye.y - floor) * 0.8;
      uniforms.uFloor.value = above;
      let inner = ground.finest;
      uniforms.uReady.value = inner;
      while (inner < RINGS - 3 && above / cellOf(inner) >= side / 2 - 3) inner++;
      uniforms.uInner.value = inner;
      let last = RINGS - 1;
      while (last > 0 && side / 2 * cellOf(last - 1) > 15000) last--;
      uniforms.uFar.value = Math.min(side / 2 * cellOf(last), 16500);

      for (let i = 0; i < RINGS; i++) {
        const c = cellOf(i), x = startOf(ex, i), z = startOf(ez, i), span = POINTS / FINE * c;
        start[i * 4] = x; start[i * 4 + 1] = z;
        if (i > 0) {
          start[i * 4 + 2] = start[i * 4 - 4] / 2 - x - q;
          start[i * 4 + 3] = start[i * 4 - 3] / 2 - z - q;
        }
        at[i * 3] = x * c - origin.x; at[i * 3 + 1] = z * c - origin.z; at[i * 3 + 2] = c;
        const wx = origin.x - Math.floor(origin.x / span) * span, wz = origin.z - Math.floor(origin.z / span) * span;
        wrapAt[i * 2] = wx; wrapAt[i * 2 + 1] = wz;
      }
      // From a ring's texture into the next one: half the scale, and moved by where each begins.
      for (let i = 0; i < RINGS - 1; i++) for (const k of [0, 1]) {
        const c = cellOf(i), a = wrapAt[i * 2 + k] / (CELL_SPAN * c), b = wrapAt[i * 2 + 2 + k] / (CELL_SPAN * c * 2);
        up[i * 2 + k] = b - a * 0.5 + 0.25 / POINTS;
      }
      const s0 = origin.x * WIND.x + origin.z * WIND.z, c0 = origin.z * WIND.x - origin.x * WIND.z;
      TILES.forEach((size, i) => {
        // The third size of ripples lies a little askew.
        const a = i === 2 ? 0.97815 * c0 - 0.20791 * s0 : c0, b = i === 2 ? 0.20791 * c0 + 0.97815 * s0 : s0;
        tiles[i * 2] = a / size - Math.floor(a / size); tiles[i * 2 + 1] = b / size - Math.floor(b / size);
      });
      // (The broad clouds are moved so that the first flight begins over sand that changes.)
      tiles[6] += 0.5; tiles[7] += 0.3;
      const part = (a: number): number => a - Math.floor(a);
      tiles[8] = part(c0 / 47); tiles[9] = part(s0 / 260); tiles[10] = part(c0 / 2.1); tiles[11] = part(s0 / 2.1);
      tiles[12] = part(c0 / 11); tiles[13] = part(s0 / 11); tiles[14] = part(s0 / 118); tiles[15] = part(c0 / 118); tiles[16] = part(c0 / CLAY); tiles[17] = part(s0 / CLAY);
      tiles[18] = part(c0 / 44); tiles[19] = part(s0 / 62); tiles[20] = part(c0 / 139); tiles[21] = part(s0 / 205); tiles[22] = part(c0 / 9700); tiles[23] = part(s0 / 9700);

      frustum.setFromProjectionMatrix(m.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse));
      let n = 0;
      const a = blocks.array as Float32Array;
      for (let i = inner; i <= last; i++) {
        const c = cellOf(i);
        for (let bz = 0; bz < 4; bz++) for (let bx = 0; bx < 4; bx++) {
          if (i > inner && bx > 0 && bx < 3 && bz > 0 && bz < 3) continue;
          if (!seen(at[i * 3] + (bx * q - 2) * c, at[i * 3 + 1] + (bz * q - 2) * c, (q + 4) * c, TALLEST)) continue;
          a[n * 3] = bx * q; a[n * 3 + 1] = bz * q; a[n * 3 + 2] = i;
          n++;
        }
      }
      blocks.clearUpdateRanges();
      blocks.addUpdateRange(0, n * 3);
      blocks.needsUpdate = true;
      geometry.instanceCount = n;
      sand.triangles = n * q * q * 2;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
  return sand;
}

const CELL_SPAN = POINTS / FINE;

// The canyon: a plateau of bare red rock and drifted sand, walls in layers of many colours, and at the bottom of the wide gorges
// here and there a green river in which the walls stand once more.
import { CLIFF_GLSL, NET_GLSL } from "./cliff.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { BROOK_GLSL, FALL_WALL_GLSL } from "./falls.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { MOSS_GLSL } from "./moss.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { FLOOR, RIVER, SHELF, WIDE } from "../world/lands";

export const CANYON_FRAGMENT = "#define SHEER\n#define BEHIND_RIM(told) ((told.x - 2.0) * 100.0)\nuniform highp sampler2DArray uShape;\n" + GROUND_GLSL + STEEP_NOISE_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
uniform vec2 uOrigin;
centroid in float vTall; // how high the slope of the shelf is there (m)
${GROWN_GLSL}${NET_GLSL}${CLIFF_GLSL}${FALL_WALL_GLSL}${MOSS_GLSL}
const vec3 DEEP = vec3(0.405, 0.205, 0.138), MID = vec3(0.585, 0.355, 0.235), PALE = vec3(0.755, 0.625, 0.485), DARK = vec3(0.255, 0.135, 0.100);

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist, dPx = dFdx(vPos), dPy = dFdy(vPos);
  // By a waterfall: where the place lies in its space, and how much its wall is what one sees there.
  float byWall = 0.0, face = 0.0, shelf = wideNet(); vec3 fall = vec3(1e3);
  if (uFallHere.w > 0.0) {
    fall = byFall(vPos); byWall = smoothstep(100.0, 82.0, abs(fall.x)) * step(-60.0, fall.z) * step(fall.z, 14.0);
#ifndef ALONE
    // Before the mouth of its cave stands other rock (places/falls.ts). (Pieces of ground at the mouth are drawn with this shader, wherever they lie: covers.ts.)
    if (uFallWay.w > 0.5 && abs(fall.x) < 18.9 && fall.y < 7.0 && fall.z > -16.8 && fall.z < 6.0 && (abs(fall.x) < 15.0 && fall.z > -15.8 || abs(normalize(cross(dPx, dPy)).y) < 0.85)) discard;
#endif
  }
  vec2 px = dFdx(vGround), py = dFdy(vGround), at = vGround + uOrigin;
  // (On a wall a pixel is as high as it is, however little ground it covers.)
  float foot = length(fwidth(vPos)) * 0.7, flat_ = max(length(px), length(py));
  { vec3 F = cross(dPx, dPy); gLevel = abs(F.y) > 0.75 * length(F); }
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
  vec2 r = patches(at);
  vec4 land = textureLod(uVeil, at / 6100.0, 1.0), mid_ = anew(vGround, 5.0, 2.6, flat_, r, 3.0), small = anew(vGround.yx, 29.0, 2.8, flat_, r, 5.0);
  float share = 1.0, steep = length(s.slope), steep_ = steep, leans = vPos.y > s.told.y ? 0.25 : 0.19; // (how far its walls stand back for each metre of their height: above the shelf more than below it)
#ifndef ALONE
  if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, 0.10, vDeep / ${WIDE.toFixed(1)} - 0.46 + (land.z - 0.5) * 0.4 + (mid_.z - 0.5) * 0.4 + (small.y - 0.5) * 0.25 + 0.25 * smoothstep(0.1, 0.3, steep)); if (share < 0.004) discard; }
#endif

  vec3 G = normalize(vec3(-s.slope, 1.0).xzy), N = G, rock = vec3(0.0), W;
  if (known) gBrink = smoothstep(1.0, 1.1, s.told.x) * smoothstep(2.4, 1.6, BEHIND_RIM(s.told) / (uPoint[vRing] * (1.0 + vMorph)));
  float wall = steepened(G, dPx, dPy, steep), crack = 0.0, near = 1.0 - smoothstep(0.05, 0.40, flat_);
  if (abs(fall.x) < 140.0 && fall.z > -60.0 && fall.z < 75.0) {
    // (The banks of its pool are earth, however steep.)
    if (byWall > 0.0 && fall.z < -17.0) wall *= smoothstep(2.0, 6.0, fall.y);
    vec3 n = fallFaces(fall); shelf *= 1.0 - min(1.0, length(n)); leans *= 1.0 - 0.8 * min(1.0, length(n)); G = normalize(mix(G, n, 0.6 * wall));
    face = wall * byWall * smoothstep(86.0, 66.0, abs(fall.x));
  }
  if (shelf * wall > 0.0 && known) shelved(shelf, vPos.y, s.told.y, vTall, ${(203 * (SHELF[3] - SHELF[2]) / (88 * (SHELF[1] - SHELF[0]))).toFixed(3)}, dPx, dPy, G, steep, wall);
  W = N = G;
  gDown = -s.slope * (leans / max(steep_, 0.05));
  if (wall > 0.003) rock = cliff(vPos, at, G, dPx, dPy, foot, dist, DEEP, MID, PALE, DARK, W, crack);
  // On the level: benches of bare rock in fine bands, sand that has blown into the hollows, rubble on the slopes under the cliffs.
  const mat2 BEDS = mat2(8.0, -39.0, 3.0, 104.0) / 1024.0;
  vec4 beds = wall > 0.98 ? vec4(0.5) : anew(uVeil, BEDS * vGround + vec2(0.9, 3.2) * (mid_.zw - 0.5) + vec2(0.3, 1.1) * (small.yz - 0.5), BEDS * px, BEDS * py, r, 13.0), rip = vec4(0.5), stones = vec4(0.5, 0.5, 0.2, 0.5);
  if (near > 0.0 && wall < 0.98) { rip = textureGrad(uRipples, vGround * (131.0 / 1024.0), px * (131.0 / 1024.0), py * (131.0 / 1024.0)); stones = textureGrad(uCrust, vGround * (71.0 / 1024.0), px * (71.0 / 1024.0), py * (71.0 / 1024.0)); }
  float slope_ = smoothstep(0.05, 0.22, steep), rubble = smoothstep(0.24, 0.46, steep) * (1.0 - wall), bare = smoothstep(0.44, 0.60, land.y * 0.32 + mid_.z * 0.42 + small.z * 0.26 + 0.55 * slope_);
  float layer = textureLod(uVeil, vec2(at.x * 0.0007 + at.y * 0.0004, (vPos.y + 5.0 * (mid_.y - 0.5)) / 37.0), max(0.0, log2(foot / 37.0 * float(textureSize(uVeil, 0).x)))).y;
  float tone = clamp(0.44 + 0.65 * (beds.z - 0.5) + 2.1 * (layer - 0.5) * (0.45 + 0.55 * slope_) + 0.8 * (land.w - 0.5) + 0.9 * (mid_.x - 0.5), 0.0, 1.0);
  vec3 sand = mix(vec3(0.665, 0.470, 0.320), vec3(0.540, 0.345, 0.225), clamp(land.x * 0.7 + mid_.y * 0.9 - 0.35, 0.0, 1.0));
  vec3 slab = mix(mix(DEEP * 1.12, MID, smoothstep(0.10, 0.45, tone)), PALE, smoothstep(0.50, 0.95, tone)) * (1.0 - 0.30 * stones.z * near) * (0.92 + 0.16 * small.x);
  vec3 level = mix(sand, slab, bare);
  level = mix(level, mix(DEEP, MID, small.y) * (0.85 + 0.3 * stones.w), rubble * 0.75);
  float low = vPos.y - ${FLOOR.toFixed(1)}, under = 0.0;
  if (wall < 0.98) {
    // Sage by the thousand, junipers where the rock holds water, boulders under the cliffs.
    float dry = smoothstep(1.2, 3.0, low), plenty = clamp(1.9 * (mid_.y * 0.72 + land.x * 0.28) - 0.40, 0.0, 1.0) * dry;
    // (Close by stand real ones, see scatter/: painted ones would look like stains there.)
    float painted = smoothstep(90.0, 210.0, dist), on_ = step(0.002, painted);
    vec3 sage = painted * grown(at, 4.3, on_ * 1.0 * plenty * (1.0 - rubble), 0.95, flat_, 471u), more = painted * grown(at, 3.4, on_ * 0.8 * plenty * plenty * (1.0 - rubble), 0.66, flat_, 475u), tree = painted * grown(at + 5.0, 12.0, on_ * dry * clamp(2.2 * (mid_.w * 0.60 + land.z * 0.40) - 0.80, 0.0, 0.70), 2.25, flat_, 472u), block = painted * grown(at + 1.0, 6.5, on_ * (0.75 * rubble + 0.045 * bare), 1.35, flat_, 473u);
    level = mix(level, vec3(0.265, 0.250, 0.170), more.x * 0.85);
    level = mix(level, mix(vec3(0.300, 0.275, 0.190), vec3(0.215, 0.225, 0.150), sage.z), sage.x * 0.9);
    level = mix(level, mix(DEEP, PALE, 0.25 + 0.6 * block.z), block.x);
    level = mix(level, mix(vec3(0.085, 0.100, 0.055), vec3(0.135, 0.140, 0.075), tree.z), tree.x);
    under = max(max(max(sage.y, more.y) * 0.6 * (1.0 - max(sage.x, more.x)), block.y * 0.85 * (1.0 - block.x)), tree.y * 0.88 * (1.0 - tree.x)) * (1.0 - wall);
  }
  vec2 g = ((rip.xy - 0.5) * 0.7 * (1.0 - bare) * (1.0 - rubble) + (stones.xy - 0.5) * (0.8 * bare + 1.2 * rubble)) * near + (beds.xw - 0.5) * 0.22 * bare + (small.xz - 0.5) * 0.35 * bare;
  vec3 ground = mix(level, rock, wall);
  N = normalize(mix(normalize(G + vec3(-g.x, 0.0, -g.y)), W, wall));

  float wet = 0.0;
  if (byWall > 0.0) {
    // By a waterfall it is green on every ledge, and dark where the spray gets to.
    float spray = length(fall + vec3(0.0, 0.0, 16.0)); vec3 fx = byFall(uFallHere.xyz + dPx), fy = byFall(uFallHere.xyz + dPy);
    vec4 t = tangle(vec2(fall.x, fall.y + fall.z), vec2(71.0, wall > 0.5 ? 190.0 : 71.0), vec2(fx.x, fx.y + fx.z), vec2(fy.x, fy.y + fy.z));
    ground = mix(ground, vec3(0.215, 0.142, 0.092) * (0.8 + 0.4 * small.z), smoothstep(48.0, 20.0, spray) * (1.0 - wall) * step(-6.0, fall.y) * byWall * 0.8);
    wet = byWall * (max(smoothstep(15.0, 5.0, abs(fall.x + t.x * 9.0)) * wall, smoothstep(36.0, 14.0, spray)) * 0.85);
    ground *= mix(vec3(1.0), vec3(0.46, 0.42, 0.42), wet * (0.95 + 0.6 * t.z));
    float many = (1.05 * smoothstep(62.0, 14.0, spray) + 1.0 * t.x + 0.5 * (small.y - 0.5)) * step(-6.0, fall.y);
    vec2 moss = wall > 0.5 ? mossed(fall, t, foot) : meadow(many, t, vec2(fall.x, fall.y + fall.z), foot); moss.x *= byWall;
    ground = mix(ground, wall > 0.5 ? greens(moss, t) : turf(moss, many, t), moss.x); N = normalize(mix(N, normalize(G + vec3(t.w + 0.5 * t.z, 0.35, t.w - 0.5 * t.z) * 1.6), moss.x * (0.88 - 0.26 * wall)));
  } else if (abs(fall.x) < 32.0 && fall.y > 120.0 && fall.z < 240.0) {
    // Up there the brook has drawn a green line through the sand.
    vec4 t = tangle(fall.xz, vec2(71.0), byFall(uFallHere.xyz + dPx).xz, byFall(uFallHere.xyz + dPy).xz); float many = (1.15 - abs(fall.x - ${BROOK_GLSL.replaceAll("q.z", "fall.z")}) / 11.0 + 1.0 * t.x) * smoothstep(240.0, 190.0, fall.z) * smoothstep(-9.0, -6.0, fall.z); vec2 grass = meadow(many, t, fall.xz, foot);
    ground = mix(ground, turf(grass, many, t), grass.x); N = normalize(mix(N, normalize(G + vec3(t.w, 0.35, t.z)), grass.x * 0.85));
  }

  // The river, where there is one.
  float river = 0.0;
  if (low < 1.4 && steep < 0.4) {
    float runs = smoothstep(${(RIVER - 0.05).toFixed(2)}, ${(RIVER + 0.05).toFixed(2)}, known ? s.told.x : noise(at / 5200.0, 439u));
    river = runs * (1.0 - smoothstep(0.012, 0.03 + 0.05 * small.y, low));
    // Its banks are dark and wet, and something grows there.
    float bank = runs * (1.0 - smoothstep(0.05, 0.25 + 0.55 * small.z, low));
    ground = mix(ground, mix(vec3(0.20, 0.135, 0.085), vec3(0.105, 0.118, 0.052), smoothstep(0.50, 0.66, small.y)), bank * 0.8);
  }

  // (On the level floor the net's own steps would show in the edge of the shade that a wall throws from two hundred metres up. So far off it is soft anyhow.)
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25)) + (0.018 + 0.030 * river) * (1.0 - wall) * smoothstep(40.0, 6.0, low);
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  // (On a face as steep as that the edge of the shade would come out in teeth all the same.)
  if (face > 0.0) { sunny = mix(sunny, fallSun(fall) * smoothstep(-0.02, 0.10, dot(G, uLamp)), face); s.sky = mix(s.sky, mix(0.34, 0.62, smoothstep(0.0, 210.0, fall.y)), face); }
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  // Between red walls the shade is red: what little sky there is counts less than the light the other wall throws back.
  float inside = clamp(1.0 - s.sky, 0.0, 1.0);
  vec3 thrown = MID * (uSunLight * (0.10 + 0.30 * uLamp.y) + max(uSky0, 0.0) * 0.55) * inside * (0.55 + 0.45 * smoothstep(${FLOOR.toFixed(1)}, 230.0, vPos.y));
  vec3 colour = ground * (uSunLight * sunny * (1.0 - under) * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky * (1.0 - 0.45 * under) + thrown + uBounce * 0.06) * (1.0 - 0.35 * crack * wall);

  if (wet * wall > 0.0) { vec3 H = normalize(uLamp + V); colour += (uSunLight * sunny * pow(max(dot(N, H), 0.0), 60.0) * 0.22 + open * 0.10 * pow(1.0 - max(dot(N, V), 0.0), 3.0)) * wet * wall * (1.0 - river); }
  if (river > 0.004) {
    // Slow green water with clouds of silt in it, brown over its bars and along the banks; where it runs over stones it is rough and breaks into white.
    vec4 silt = textureLod(uVeil, at / 1430.0 + uTime * vec2(0.0004, -0.0003), 1.0);
    vec4 w1 = anew(vGround + vec2(0.9, -0.6) * uTime, 41.0, 2.0, flat_, r, 21.0), w2 = anew(vGround.yx + 5.0 * (w1.xy - 0.5) + vec2(-0.7, 1.0) * uTime, 137.0, 1.8, flat_, r, 23.0);
    float race = smoothstep(0.570, 0.650, silt.z * 0.55 + mid_.y * 0.45), fine = 1.0 - smoothstep(0.20, 1.5, flat_);
    float shoal = max(smoothstep(0.560, 0.70, mid_.z * 0.50 + silt.y * 0.50 + 0.05 * (w1.y - 0.5)), smoothstep(0.004, 0.020, low));
    vec2 wave = (w1.yz - 0.5) * (0.055 + 0.24 * race) + (w2.zy - 0.5) * (0.045 + 0.28 * race) * fine;
    vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M); R.y = max(abs(R.y), 0.002);
    // What stands over there: a wall up to its rim, in the sun as far down as that reaches over the other rim, and over it the sky.
    vec2 there = R.xz / max(length(R.xz), 1e-3); float over = R.y / max(length(R.xz), 1e-3) * 150.0, flatSun = max(length(uLamp.xz), 0.05);
    float lit = smoothstep(-0.05, 0.45, -dot(there, uLamp.xz) / flatSun) * smoothstep(-22.0, 22.0, over - 215.0 + 190.0 * uLamp.y / flatSun) * smoothstep(0.0, 0.10, uLamp.y);
    vec3 sky = airLight(R), stone = mix(DEEP, PALE, 0.42 + 0.30 * sin(over * 0.13 + 2.0 * (w1.z - 0.5))) * (thrown + max(uSky0, 0.0) * 0.42 + uSunLight * 0.62 * lit);
    vec3 seen = mix(stone, sky, smoothstep(185.0, 225.0, over + (small.y - 0.5) * 40.0));
    vec3 H = normalize(uLamp + V); float nh = max(dot(M, H), 0.0); seen += uSunLight * sunny * (pow(nh, 700.0) * 7.0 + pow(nh, 60.0) * 0.22 * (0.4 + race));
    float f = 0.09 + 0.91 * pow(1.0 - clamp(dot(V, M), 0.0, 1.0), 2.4);
    vec3 falls_ = uSunLight * sunny * uLamp.y + open * 0.5 * s.sky + thrown;
    vec3 below = mix(mix(vec3(0.046, 0.138, 0.104), vec3(0.098, 0.200, 0.122), clamp(silt.y * 1.7 - 0.35, 0.0, 1.0)), mix(vec3(0.185, 0.130, 0.078), vec3(0.265, 0.185, 0.115), small.y), 0.62 * shoal) * falls_;
    // (White only on the crests of what is rough, in shreds.)
    float white = race * smoothstep(0.560, 0.80, 0.42 * w1.z + 0.58 * mix(0.5, w2.y, 0.35 + 0.65 * fine) + 0.35 * (small.x - 0.5)) * (0.45 + 0.55 * smoothstep(0.42, 0.58, w2.x)) * 0.75;
    f *= 1.0 - 0.8 * white; below = mix(below, vec3(0.70, 0.72, 0.70) * falls_, 0.85 * white);
    colour = mix(colour, mix(below, seen, f), river);
  }
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

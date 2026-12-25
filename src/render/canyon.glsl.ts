// The canyon: a plateau of bare red rock and drifted sand, walls in layers of many colours, and at the bottom of the wide gorges
// here and there a green river in which the walls stand once more.
import { CLIFF_GLSL } from "./cliff.glsl";
import { BROOK_GLSL, FALL_WALL_GLSL } from "./falls.glsl";
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { FLOOR, RIVER, WIDE } from "../world/lands";

export const CANYON_FRAGMENT = GROUND_GLSL + STEEP_NOISE_GLSL + /* glsl */`
in float vDeep;
uniform vec2 uOrigin;
${CLIFF_GLSL}${FALL_WALL_GLSL}
const vec3 DEEP = vec3(0.405, 0.205, 0.138), MID = vec3(0.585, 0.355, 0.235), PALE = vec3(0.755, 0.625, 0.485), DARK = vec3(0.255, 0.135, 0.100);

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye), byWall = 0.0; vec3 q = vec3(1e3);
  if (uFallHere.w > 0.0) {
    q = byFall(vPos); byWall = smoothstep(100.0, 82.0, abs(q.x)) * step(-60.0, q.z) * step(q.z, 14.0);
    // Before the mouth of its cave stands other rock (places/falls.ts).
    if (uFallWay.w > 0.5 && abs(q.x) < 18.9 && q.y < 7.0 && q.z > -16.8 && q.z < 6.0 && (abs(q.x) < 15.0 && q.z > -15.8 || abs(normalize(cross(dFdx(vPos), dFdy(vPos))).y) < 0.85)) discard;
  }
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround), at = vGround + uOrigin;
  // (On a wall a pixel is as high as it is, however little ground it covers.)
  float foot = length(fwidth(vPos)) * 0.7, flat_ = max(length(px), length(py));
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph);
  }
  vec4 broad = textureGrad(uVeil, vGround / 1024.0, px / 1024.0, py / 1024.0), small = textureGrad(uVeil, vGround.yx * (11.0 / 1024.0), px.yx * (11.0 / 1024.0), py.yx * (11.0 / 1024.0));
  float share = 1.0;
  if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, 0.10, vDeep / ${WIDE.toFixed(1)} - 0.46 + (broad.z - 0.5) * 0.7 + (small.y - 0.5) * 0.25 + 0.25 * smoothstep(0.1, 0.3, length(s.slope))); if (share < 0.004) discard; }

  vec3 G = normalize(vec3(-s.slope, 1.0).xzy), N = G;
  float steep = length(s.slope), wall = steepened(G, vPos, smoothstep(0.55, 1.25, steep)), crack = 0.0;
  // (The banks of its pool are earth, however steep.)
  if (byWall > 0.0 && q.z < -17.0) wall *= smoothstep(2.0, 6.0, q.y);
  // (On a wall as steep as that over a waterfall every small bend would turn a whole stripe of it away from the light.)
  if (byWall > 0.0) G = normalize(mix(G, vec3(uFallWay.y, 0.12, -uFallWay.x), 0.55 * byWall * wall));
  vec3 rock = cliff(vPos, at, G, foot, dist, DEEP, MID, PALE, DARK, N, crack);
  // On the level lies sand that has blown in, thin over swells of bare rock, and rubble under the walls.
  float near = 1.0 - smoothstep(0.05, 0.40, flat_);
  vec4 rip = textureGrad(uRipples, vGround * (131.0 / 1024.0), px * (131.0 / 1024.0), py * (131.0 / 1024.0)), stones = textureGrad(uCrust, vGround * (97.0 / 1024.0), px * (97.0 / 1024.0), py * (97.0 / 1024.0));
  float bare = smoothstep(0.40, 0.62, broad.y * 0.68 + small.z * 0.32 + 0.30 * smoothstep(0.05, 0.30, steep));
  vec3 sand = mix(vec3(0.660, 0.480, 0.335), vec3(0.545, 0.370, 0.250), clamp(broad.z + (small.y - 0.5) * 0.6, 0.0, 1.0));
  vec3 slab = mix(MID, DEEP, smoothstep(0.30, 0.70, small.w)) * (0.88 + 0.30 * small.z) * (1.0 - 0.28 * stones.z * near);
  vec3 level = mix(sand, slab, bare);
  vec2 g = ((rip.xy - 0.5) * 0.7 * (1.0 - bare) + (stones.xy - 0.5) * 0.9 * bare) * near + (small.xw - 0.5) * 0.25 * bare;
  vec3 ground = mix(level, rock, wall);
  N = normalize(mix(normalize(G + vec3(-g.x, 0.0, -g.y)), N, wall));

  float wet = 0.0;
  if (byWall > 0.0) {
    // By a waterfall it is green on every ledge, and dark where the spray gets to.
    // (A little sharper than it should be, or from afar each patch would be one flat colour.)
    vec2 ex = dFdx(q.xy) * 0.6, ey = dFdy(q.xy) * 0.6, on = vec2(q.x, q.y + q.z), ox = dFdx(on) * 0.6, oy = dFdy(on) * 0.6;
    vec4 tongue = textureGrad(uVeil, vec2(q.x / 37.0, q.y / 260.0), ex / vec2(37.0, 260.0), ey / vec2(37.0, 260.0)), tuft = textureGrad(uVeil, on / 21.0, ox / 21.0, oy / 21.0), hair = wall > 0.5 ? textureGrad(uVeil, vec2(q.x / 9.0, q.y / 74.0) + 0.3, ex / vec2(9.0, 74.0), ey / vec2(9.0, 74.0)) : textureGrad(uVeil, on / 8.0 + 0.3, ox * 1.7 / 8.0, oy * 1.7 / 8.0);
    float lush = grows(q, tuft.y * 0.42 + tuft.w * 0.28 + hair.w * 0.30, mix(tongue.z, hair.y, 0.45)) * mix(1.0, 0.72, 1.0 - wall), soil = smoothstep(48.0, 20.0, length(q + vec3(0.0, 0.0, 16.0))) * (1.0 - wall) * step(-6.0, q.y);
    ground = mix(ground, vec3(0.215, 0.142, 0.092) * (0.8 + 0.4 * small.z), soil * byWall * 0.8);
    wet = byWall * (max(smoothstep(15.0, 5.0, abs(q.x + (tongue.y - 0.5) * 9.0)) * wall, smoothstep(36.0, 14.0, length(q + vec3(0.0, 0.0, 16.0)))) * 0.85);
    ground *= mix(vec3(1.0), vec3(0.46, 0.42, 0.42), wet * (0.7 + 0.5 * tuft.z));
    // (Dry at its rim, then green.)
    ground = mix(ground, mix(mix(vec3(0.225, 0.172, 0.092), vec3(0.142, 0.138, 0.064), smoothstep(0.15, 0.55, lush)), vec3(0.050, 0.056, 0.024), smoothstep(0.35, 0.95, lush) * clamp(1.15 - tuft.w * 0.9 + (small.z - 0.5) * 0.7, 0.0, 1.0)), smoothstep(0.0, 0.35, lush) * byWall);
    N = normalize(mix(N, normalize(G + vec3(tuft.x - 0.5, 0.6, tuft.z - 0.5) * 1.3), lush * 0.6 * byWall));
  }

  if (uFallHere.w > 0.0 && q.y > 120.0 && abs(q.x) < 32.0 && q.z > -9.0 && q.z < 240.0) {
    // Up there the brook has drawn a green line through the sand.
    vec4 tuft = textureGrad(uVeil, q.zx / 29.0, dFdx(q.zx) / 29.0, dFdy(q.zx) / 29.0), leaf = textureGrad(uVeil, q.xz / 7.7, dFdx(q.xz) / 7.7, dFdy(q.xz) / 7.7);
    float away = abs(q.x - ${BROOK_GLSL}), lush = smoothstep(9.5, 2.5, away + (small.y - 0.5) * 13.0 + (tuft.w - 0.5) * 12.0 + (leaf.z - 0.5) * 7.0) * smoothstep(240.0, 190.0, q.z);
    ground = mix(ground, mix(vec3(0.225, 0.172, 0.092), vec3(0.092, 0.092, 0.040), smoothstep(0.25, 0.85, lush) * (0.6 + 0.7 * leaf.w)), smoothstep(0.0, 0.6, lush) * 0.9);
  }

  // The river, where there is one.
  float low = vPos.y - ${FLOOR.toFixed(1)}, river = 0.0;
  if (low < 1.4 && steep < 0.4) {
    float runs = smoothstep(${(RIVER - 0.05).toFixed(2)}, ${(RIVER + 0.05).toFixed(2)}, noise(at / 5200.0, 439u));
    river = runs * (1.0 - smoothstep(0.012, 0.03 + 0.05 * small.y, low));
    // Its banks are dark and wet, and something grows there.
    float bank = runs * (1.0 - smoothstep(0.05, 0.25 + 0.55 * small.z, low));
    ground = mix(ground, mix(vec3(0.20, 0.135, 0.085), vec3(0.105, 0.118, 0.052), smoothstep(0.50, 0.66, small.y)), bank * 0.8);
  }

  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (byWall * wall > 0.0) sunny = mix(sunny, fallSun(q) * smoothstep(-0.02, 0.10, dot(G, uLamp)), byWall * wall);
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0);
  // Between red walls the shade is red: what little sky there is counts less than the light the other wall throws back.
  s.sky = mix(s.sky, mix(0.34, 0.62, smoothstep(0.0, 210.0, q.y)), byWall * wall);
  float inside = clamp(1.0 - s.sky, 0.0, 1.0);
  vec3 thrown = MID * (uSunLight * (0.10 + 0.30 * uLamp.y) + max(uSky0, 0.0) * 0.55) * inside * (0.55 + 0.45 * smoothstep(${FLOOR.toFixed(1)}, 230.0, vPos.y));
  vec3 colour = ground * (uSunLight * sunny * max(dot(N, uLamp), 0.0) + open * 0.5 * s.sky + thrown + uBounce * 0.06) * (1.0 - 0.35 * crack * wall);

  if (wet * wall > 0.0) { vec3 H = normalize(uLamp + V); colour += (uSunLight * sunny * pow(max(dot(N, H), 0.0), 60.0) * 0.22 + open * 0.10 * pow(1.0 - max(dot(N, V), 0.0), 3.0)) * wet * wall * (1.0 - river); }
  if (river > 0.004) {
    float t = uTime * 0.6; vec2 q = vGround / 1024.0;
    vec2 wave = (textureLod(uVeil, q * 61.0 + t * 0.02, max(log2(flat_ * 61.0 / 2.0), 2.5)).zw - 0.5) * 0.05 + (textureLod(uVeil, q.yx * 173.0 - t * 0.03, max(log2(flat_ * 173.0 / 2.0), 2.5)).zw - 0.5) * 0.05 * near;
    vec3 M = normalize(vec3(-wave.x, 1.0, -wave.y)), R = reflect(-V, M); R.y = max(abs(R.y), 0.002);
    // What stands over there: a wall up to its rim, and over it the sky.
    float over = R.y / max(length(R.xz), 1e-3) * 150.0;
    vec3 sky = airLight(R), stone = mix(DEEP, PALE, 0.35 + 0.3 * sin(over * 0.13)) * (thrown + max(uSky0, 0.0) * 0.4 + uSunLight * 0.35 * smoothstep(90.0, 170.0, over));
    vec3 seen = mix(stone, sky, smoothstep(170.0, 215.0, over + (small.y - 0.5) * 40.0));
    vec3 H = normalize(uLamp + V); seen += uSunLight * sunny * pow(max(dot(M, H), 0.0), 900.0) * 9.0;
    float f = 0.10 + 0.90 * pow(1.0 - clamp(dot(V, M), 0.0, 1.0), 2.6);
    vec3 below = vec3(0.060, 0.125, 0.090) * (uSunLight * sunny * uLamp.y + open * 0.5 * s.sky + thrown);
    colour = mix(colour, mix(below, seen, f), river);
  }
  colour *= stormShade(vPos, uEye);

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

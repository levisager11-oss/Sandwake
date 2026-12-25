// The black land: lava that came to rest in ropes and in rubble, cinder on its cones, ash in its hollows, and cracks in which it
// still glows, to be seen for kilometres at night. Where the cracks run is worked out as in `crackAt` (world/lands.ts): change both together.
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { BORDERS_GLSL, VENT_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { LOOKOUT, RIFT, VOLCANO, WIDE } from "../world/lands";

export const BLACK_FRAGMENT = GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + VENT_GLSL + /* glsl */`
in float vDeep;
uniform vec2 uOrigin;
// The scene's zero point moves on in steps of 1024 m: patterns that come back a whole number of times in that way do not notice.
const mat2 SLANT = mat2(3.0, -4.0, 4.0, 3.0); // turned aside, and five times finer
vec4 pattern(sampler2D from, vec2 p, vec2 px, vec2 py, float times) { float k = times / 1024.0; return textureGrad(from, p * k, px * k, py * k); }

void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 V = toEye / dist;
  vec2 px = dFdx(vGround), py = dFdy(vGround), q0 = SLANT * vGround, qx = SLANT * px, qy = SLANT * py;
  float foot = max(length(px), length(py));
  Spot s = spot(vRing, vRingUv, px, py, V);
  if (vMorph > 0.004 && vRing < RINGS - 1) {
    Spot b = spot(vRing + 1, vRingUv * 0.5 + uUp[vRing], px, py, V);
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph);
  }
  vec2 at = vGround + uOrigin;
  vec4 broad = pattern(uVeil, vGround, px, py, 1.0), small = 0.55 * pattern(uVeil, q0, qx, qy, 5.0) + 0.45 * pattern(uVeil, vGround.yx, px.yx, py.yx, 13.0);

  // Its edge on the sand: tongues, thick and round, as it came to a stop.
  float tongue = noise(at / 410.0, 456u) * 0.17 + noise(at / 120.0, 457u) * 0.06 + (small.y - 0.5) * 0.05, share = 1.0;
  if (vDeep < ${WIDE.toFixed(1)}) { share = smoothstep(0.0, clamp(foot * 0.0006, 0.004, 0.05), vDeep / ${WIDE.toFixed(1)} - 0.33 + tongue); if (share < 0.004) discard; }

  float steep = length(s.slope), cinder = smoothstep(0.30, 0.46, steep + (broad.z - 0.5) * 0.10);
  // (Where the rim has been levelled one sees into the rock, not onto cinder.)
  cinder *= smoothstep(45.0, 95.0, length(at - vec2(${(LOOKOUT.x - 24).toFixed(1)}, ${LOOKOUT.z.toFixed(1)})));
  // Two kinds of flow: smooth ones that froze in ropes, and rough ones, a field of broken pieces.
  float rubble = smoothstep(0.46, 0.56, broad.y * 0.55 + small.z * 0.45) * (1.0 - cinder);
  float near = 1.0 - smoothstep(0.05, 0.42, foot), mid = 1.0 - smoothstep(0.6, 5.0, foot);
  vec2 g = vec2(0.0); float tone = 0.0, deep = 0.0;
  if (mid > 0.0) {
    // Folds as wide as a house: the skin pushed together while it still ran underneath.
    vec4 folds = pattern(uSlides, q0, qx, qy, 4.0), lobes = pattern(uSlides, vGround.yx, px.yx, py.yx, 9.0);
    g += ((folds.xy - 0.5) * 0.9 + (lobes.xy - 0.5) * 0.9) * mid * (1.0 - cinder);
    tone += ((folds.z - 0.5) * 0.5 + (lobes.w - 0.42) * 0.6) * mid;
  }
  if (near > 0.0) {
    // Ropes, bent by the folds they lie in.
    vec4 curl = pattern(uVeil, vGround.yx, px.yx, py.yx, 9.0);
    vec2 bent = vGround + (curl.yz - 0.5) * 46.0 + (small.zy - 0.5) * 13.0;
    float ropy = smoothstep(0.50, 0.62, curl.z * 0.5 + small.w * 0.5);
    vec4 ropes = mix(vec4(0.5, 0.5, 0.25, 0.5), pattern(uRipples, bent, px * 1.6, py * 1.6, 27.0), ropy), bits = pattern(uCrust, q0, qx, qy, 37.0), grit = pattern(uVeil, vGround, px, py, 331.0);
    float smooth_ = (1.0 - rubble) * (1.0 - cinder);
    g += ((ropes.xy - 0.5) * 1.15 * smooth_ + (bits.xy - 0.5) * 3.4 * rubble + (grit.zw - 0.5) * (0.35 + 0.9 * cinder + 0.6 * rubble)) * near;
    deep = (0.5 * (0.25 - ropes.z) * smooth_ + bits.z * 0.75 * rubble) * near;
    tone += ((grit.w - 0.5) * 0.7 + (bits.w - 0.5) * 0.6 * rubble) * near;
  }
  vec3 ground = mix(vec3(0.026, 0.026, 0.029), vec3(0.040, 0.036, 0.034), rubble);
  // Old flows have rusted; cinder is dark red; the summit is burned red and yellow.
  float up = length(at - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)}));
  ground = mix(ground, vec3(0.062, 0.044, 0.034), smoothstep(0.54, 0.74, broad.z) * 0.6);
  ground = mix(ground, mix(vec3(0.034, 0.028, 0.027), vec3(0.082, 0.040, 0.031), smoothstep(0.30, 0.75, broad.y * 0.7 + 0.12 * small.z + 0.35 * (1.0 - smoothstep(700.0, 2600.0, up)))), cinder);
  // Ash lies where it is level and sheltered, soft and grey.
  float ash = smoothstep(0.42, 0.78, broad.w * 0.62 + small.y * 0.30 + (0.92 - s.sky) * 1.1 - 0.05) * (1.0 - smoothstep(0.08, 0.24, steep)) * (1.0 - 0.6 * rubble);
  ground = mix(ground, vec3(0.088, 0.084, 0.081), ash * 0.80); g *= 1.0 - 0.75 * ash;
  ground *= clamp(1.0 + tone, 0.35, 2.2) * (1.0 - clamp(deep, 0.0, 0.8));

  // --- Where it glows.
  vec2 a = at + 13.0 * vec2(noise(at / 71.0, 453u), noise(at / 71.0, 454u));
  vec3 n = sloped(a / 820.0, 451u);
  float far = abs(n.x) * 820.0 / (length(n.yz) + 0.25), hot = smoothstep(0.02, 0.20, noise(at / 2700.0, 452u) + 0.30 * (1.0 - smoothstep(2800.0, 7500.0, up)));
  float lake = 1.0 - smoothstep(${(VOLCANO.rim * 0.30).toFixed(1)}, ${(VOLCANO.rim * 0.37).toFixed(1)}, up + (small.z - 0.5) * 60.0);
  // The walls of the crater stand in the light of the lake.
  float pit = 1.0 - smoothstep(${(VOLCANO.rim * 0.36).toFixed(1)}, ${(VOLCANO.rim * 1.02).toFixed(1)}, up); pit *= pit;
  vec3 glow = vec3(0.0);
  if (hot > 0.0 || pit > 0.0) {
    // Seen from far off a crack is thinner than a pixel: then it is wider and dimmer, and never flickers.
    float wide = max(${(RIFT * 0.85).toFixed(2)}, foot * 0.8), thin = ${(RIFT * 0.85).toFixed(2)} / wide, in_ = exp(-pow(far / wide, 2.0) * 1.6) * thin * hot;
    // A dark skin floats on it, torn open where it moves.
    vec4 skin = pattern(uCrust, vGround + vec2(uTime * 0.21, uTime * 0.13), px, py, 41.0), plates = pattern(uCrust, q0 + vec2(uTime * 0.9, -uTime * 0.6), qx, qy, 3.0);
    float torn = mix(0.55, 0.20 + 1.25 * skin.z, near), breath = 0.82 + 0.18 * sin(uTime * 0.7 + broad.x * 40.0);
    float pool = lake * mix(0.42, 0.10 + 1.6 * plates.z, 1.0 - smoothstep(1.0, 9.0, foot));
    float fire = (in_ * torn * 1.5 + pool) * breath;
    glow = mix(vec3(1.55, 0.17, 0.012), vec3(3.6, 1.35, 0.22), smoothstep(0.25, 1.1, fire)) * fire;
    // Its light on the rims, and round a crack the crust is baked yellow and white.
    float round_ = hot * exp(-far / 7.5) * (1.0 - 0.7 * smoothstep(20.0, 160.0, foot)) + lake * 0.5 + pit * (0.25 + 0.75 * smoothstep(0.05, 0.9, steep)) * (0.85 + 0.15 * sin(uTime * 0.6 + broad.x * 9.0));
    glow += vec3(0.62, 0.115, 0.014) * round_ * (0.14 + 0.42 * uNight + 0.25 * max(0.0, 1.0 - uSunLight.g)) * (0.6 + 0.8 * small.z);
    ground = mix(ground, vec3(0.34, 0.27, 0.10), 0.55 * hot * smoothstep(15.0, 6.0, far) * smoothstep(0.52, 0.66, small.y));
    ground *= 1.0 - 0.75 * exp(-pow(far / 5.0, 2.0)) * hot;
  }

  // A vent: baked white and yellow round a hole that glows when it breathes.
  if (dist < 5000.0) {
    float hole = ventFar(at);
    if (hole < 60.0) {
      ground = mix(ground, mix(vec3(0.42, 0.40, 0.36), vec3(0.42, 0.33, 0.10), smoothstep(0.42, 0.6, small.y)), 0.75 * (1.0 - smoothstep(9.0, 40.0, hole + (small.z - 0.5) * 34.0)));
      ground *= 0.25 + 0.75 * smoothstep(5.0, 11.0, hole);
      glow += vec3(2.4, 0.62, 0.07) * (1.0 - smoothstep(3.0, 8.5, hole)) * (0.5 + 0.5 * sin(uTime * 1.7)) * 0.6;
    }
  }

  vec2 bump = vec2(-uWind.y * g.x + uWind.x * g.y, uWind.x * g.x + uWind.y * g.y);
  vec3 N = normalize(vec3(-s.slope - bump, 1.0).xzy), G = normalize(vec3(-s.slope, 1.0).xzy);
  float penumbra = max(uSunSoft, min(0.75 * fwidth(s.horizon), 0.25));
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0), H = normalize(uLamp + V);
  float lit = max(dot(N, uLamp), 0.0), NH = max(dot(N, H), 0.0), flat_ = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  vec3 colour = ground * (uSunLight * sunny * lit + open * 0.5 * s.sky + uBounce * 0.05);
  // The skin of the smooth flows is glass: it shines against the sun and, seen flat, takes on the sky.
  float glass = (1.0 - rubble) * (1.0 - cinder) * (1.0 - ash) * (0.45 + 0.55 * small.w);
  colour += uSunLight * sunny * lit * glass * (0.10 * pow(NH, 22.0) + 0.22 * pow(NH, 90.0) * near);
  colour += open * 0.5 * s.sky * glass * (0.030 + 0.16 * flat_);
  colour = colour * stormShade(vPos, uEye) + glow;

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

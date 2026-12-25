// The black land: lava that came to rest in ropes and in rubble, cinder on its cones, ash in its hollows, and cracks in which it
// still glows, to be seen for kilometres at night. Where the cracks run is worked out as in `crackAt` (world/lands.ts): change both together.
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { BORDERS_GLSL, FLOWS_GLSL, VENT_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { LOOKOUT, RIFT, VOLCANO, WIDE } from "../world/lands";

export const BLACK_FRAGMENT = GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + VENT_GLSL + FLOWS_GLSL + GROWN_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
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
    s.slope = mix(s.slope, b.slope, vMorph); s.horizon = mix(s.horizon, b.horizon, vMorph); s.sky = mix(s.sky, b.sky, vMorph); s.told = mix(s.told, b.told, vMorph);
  }
#ifdef ALONE
  const bool known = true;
#else
  bool known = vDeep > ${WIDE.toFixed(1)} + 10.0 * uPoint[vRing];
#endif
  vec2 at = vGround + uOrigin, r = patches(at);
  vec4 broad = textureLod(uVeil, at / 4900.0, 1.0), mid_ = anew(vGround, 6.0, 2.6, foot, r, 3.0), small = anew(vGround.yx, 31.0, 2.6, foot, r, 5.0);

  // Its edge on the sand: tongues, thick and round, as it came to a stop.
  float share = 1.0;
#ifndef ALONE
  if (vDeep < ${WIDE.toFixed(1)}) {
    float tongue = noise(at / 410.0, 456u) * 0.17 + noise(at / 120.0, 457u) * 0.06 + (small.y - 0.5) * 0.05;
    share = smoothstep(0.0, clamp(foot * 0.0006, 0.004, 0.05), vDeep / ${WIDE.toFixed(1)} - 0.33 + tongue); if (share < 0.004) discard;
  }
#endif

  float steep = length(s.slope), up = length(at - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)}));
  // Two ages. What came last is black, sharp and in places like glass. What lies under it has rusted and weathered, ash and sand have settled in it, and the first things grow.
  vec2 told = s.told;
  if (!known) { vec2 f = flows(at); vec3 c = sloped(at / 820.0 + 13.0 / 820.0 * vec2(noise(at / 71.0, 453u), noise(at / 71.0, 454u)), 451u); told = vec2(clamp(max(f.x, 0.70 * f.y), -0.4, 0.4), clamp(c.x * 820.0 / (length(c.yz) + 0.25), -90.0, 90.0)); }
  float edge = clamp(foot * 0.0022, 0.002, 0.05), young = smoothstep(-edge, edge, told.x);
  // Cinder lies on the cones and on the great volcano (except where the rim has been levelled: there one sees the cut rock). What is steep elsewhere is the front of a flow, a wall of rubble.
  vec2 cone = coneAt(at);
  float heap = max(cone.y > 0.0 ? 1.0 - smoothstep(cone.y * 0.97, cone.y * 1.02, cone.x) : 0.0, 1.0 - smoothstep(1700.0, 2900.0, up)), front = (1.0 - heap) * smoothstep(0.25, 0.6, steep);
  float cinder = smoothstep(0.26, 0.42, steep + (mid_.z - 0.5) * 0.10) * heap * smoothstep(45.0, 95.0, length(at - vec2(${(LOOKOUT.x - 24).toFixed(1)}, ${LOOKOUT.z.toFixed(1)})));
  young *= 1.0 - cinder;
  // Two kinds of flow: smooth ones that froze in ropes, and rough ones, a field of broken pieces.
  float rubble = max(front, smoothstep(0.44, 0.56, mid_.y * 0.6 + small.z * 0.4)) * (1.0 - cinder);
  float near = 1.0 - smoothstep(0.05, 0.42, foot), middle = 1.0 - smoothstep(0.6, 5.0, foot), smooth_ = (1.0 - rubble) * (1.0 - cinder);
  vec2 g = vec2(0.0); float tone = (small.x - 0.5) * 0.5 + (mid_.w - 0.5) * 0.35, deep = 0.0;
  if (middle > 0.0) {
    // Folds as wide as a house: the skin pushed together while it still ran underneath; and plates of it, broken and tilted.
    vec4 folds = anew(uSlides, q0 * (3.0 / 1024.0), qx * (3.0 / 1024.0), qy * (3.0 / 1024.0), r, 7.0), plates = anew(uCrust, q0.yx * (5.0 / 1024.0), qx.yx * (5.0 / 1024.0), qy.yx * (5.0 / 1024.0), r, 9.0);
    g += ((folds.xy - 0.5) * 1.3 * (0.4 + 0.6 * young) + (plates.xy - 0.5) * (0.6 + 1.9 * rubble)) * middle * (1.0 - cinder);
    tone += ((folds.z - 0.5) * 0.55 + (plates.w - 0.5) * 0.8 * rubble) * middle; deep = plates.z * (0.35 + 0.45 * rubble) * young * middle;
  }
  if (near > 0.0) {
    // Ropes, bent by the folds they lie in.
    vec2 bent = vGround + (mid_.yz - 0.5) * 46.0 + (small.zy - 0.5) * 13.0;
    float ropy = smoothstep(0.46, 0.60, mid_.x * 0.5 + small.w * 0.5) * young;
    vec4 ropes = mix(vec4(0.5, 0.5, 0.25, 0.5), pattern(uRipples, bent, px * 1.6, py * 1.6, 27.0), ropy), bits = pattern(uCrust, q0, qx, qy, 37.0), grit = pattern(uVeil, vGround, px, py, 331.0);
    g += ((ropes.xy - 0.5) * 1.3 * smooth_ + (bits.xy - 0.5) * 3.4 * rubble + (grit.zw - 0.5) * (0.35 + 0.9 * cinder + 0.6 * rubble)) * near;
    deep = max(deep, (0.5 * (0.25 - ropes.z) * smooth_ + bits.z * 0.75 * rubble) * near);
    tone += ((grit.w - 0.5) * 0.7 + (bits.w - 0.5) * 0.6 * rubble) * near;
  }
  vec3 fresh = mix(vec3(0.034, 0.035, 0.040), vec3(0.052, 0.046, 0.044), rubble), old = mix(vec3(0.125, 0.094, 0.073), vec3(0.092, 0.078, 0.070), smoothstep(0.35, 0.65, mid_.z));
  // Lichen, grey and pale green, has got hold of the old ones; the summit is burned red and yellow, and so are many cones.
  old = mix(old, vec3(0.205, 0.200, 0.165), 0.65 * smoothstep(0.50, 0.68, small.w * 0.55 + mid_.x * 0.45));
  vec3 ground = mix(old, fresh, young);
  ground = mix(ground, mix(vec3(0.052, 0.044, 0.042), vec3(0.130, 0.058, 0.043), smoothstep(0.34, 0.66, broad.y * 0.5 + 0.5 * mid_.y + 0.35 * (1.0 - smoothstep(700.0, 2600.0, up)))), cinder);
  // Ash and blown sand lie where it is level and sheltered, soft and grey, mostly on the old.
  float ash = smoothstep(0.46, 0.70, mid_.w * 0.45 + small.y * 0.30 + broad.w * 0.25 + (0.92 - s.sky) * 0.9 - 0.10 * young) * (1.0 - smoothstep(0.08, 0.26, steep)) * (1.0 - 0.7 * rubble * young);
  ground = mix(ground, mix(vec3(0.185, 0.170, 0.155), vec3(0.120, 0.117, 0.116), young), ash * 0.85); g *= 1.0 - 0.75 * ash;
  ground *= clamp(1.0 + tone, 0.4, 2.0) * (1.0 - clamp(deep, 0.0, 0.8));
  // Blocks that have fallen from the fronts, and on the old flows tufts and low bushes.
  float under = 0.0, painted = smoothstep(60.0, 150.0, dist), on_ = step(0.002, painted);
  { vec3 block = grown(at, 7.5, (0.10 + 0.75 * smoothstep(-0.10, 0.0, told.x) * (1.0 - young)) * (1.0 - cinder), 1.5, foot, 473u), bush = painted * grown(at + 3.0, 5.5, on_ * (1.0 - young) * (1.0 - cinder) * clamp(2.2 * mid_.y - 0.92, 0.0, 0.6), 0.95, foot, 471u);
    ground = mix(ground, vec3(0.045, 0.040, 0.039) * (0.7 + 0.9 * block.z), block.x); ground = mix(ground, mix(vec3(0.135, 0.128, 0.075), vec3(0.190, 0.165, 0.105), bush.z), bush.x);
    under = max(block.y * 0.8 * (1.0 - block.x), bush.y * 0.7 * (1.0 - bush.x)); }

  // --- Where it glows.
  float far = abs(told.y), hot = far < 60.0 ? smoothstep(0.02, 0.20, noise(at / 2700.0, 452u) + 0.30 * (1.0 - smoothstep(2800.0, 7500.0, up))) : 0.0;
  float lake = 1.0 - smoothstep(${(VOLCANO.rim * 0.30).toFixed(1)}, ${(VOLCANO.rim * 0.37).toFixed(1)}, up + (small.z - 0.5) * 60.0);
  // The walls of the crater stand in the light of the lake.
  float pit = 1.0 - smoothstep(${(VOLCANO.rim * 0.36).toFixed(1)}, ${(VOLCANO.rim * 1.02).toFixed(1)}, up); pit *= pit;
  vec3 glow = vec3(0.0);
  if (hot > 0.0 || pit > 0.0) {
    // Seen from far off a crack is thinner than a pixel: then it is wider and dimmer, and never flickers.
    float wide = max(${(RIFT * 0.85).toFixed(2)}, foot * 0.8), thin = ${(RIFT * 0.85).toFixed(2)} / wide, in_ = exp(-pow(far / wide, 2.0) * 1.6) * thin * hot, fine = 1.0 - smoothstep(0.15, 1.6, foot);
    // In some places it runs open, in others a black crust has closed over it. The crust floats along in plates, and shows the glow between them and at the edges, where it tears.
    vec2 runs = vec2(0.42, 0.36) * uTime;
    float open_ = smoothstep(-0.22, 0.30, noise(at / 175.0, 468u)), rim = exp(-pow((far - ${(RIFT * 0.62).toFixed(2)}) / 0.75, 2.0));
    vec4 skin = pattern(uCrust, vGround - runs, px, py, 97.0), plates = pattern(uCrust, q0 + vec2(uTime * 0.9, -uTime * 0.6), qx, qy, 3.0);
    float seams = smoothstep(0.30, 0.85, skin.z), torn = mix(0.20 + 0.42 * open_, open_ * (0.22 + 0.55 * small.z) + 1.15 * seams * (0.45 + 0.55 * open_) + 0.75 * rim * (0.35 + 0.65 * open_), fine);
    // Hairline cracks all round it, thinner and darker the farther they reach.
    vec4 hair = pattern(uCrust, vGround.yx, px.yx, py.yx, 61.0);
    float veins = smoothstep(0.55, 0.95, hair.z) * exp(-far / 7.0) * hot * step(${(RIFT * 0.8).toFixed(2)}, far) * fine, breath = 0.82 + 0.18 * sin(uTime * 0.7 + broad.x * 40.0);
    float pool = lake * mix(0.42, 0.10 + 1.6 * plates.z, 1.0 - smoothstep(1.0, 9.0, foot));
    float fire = (in_ * torn * 1.7 + 0.55 * veins + pool) * breath;
    glow = mix(mix(vec3(0.85, 0.045, 0.004), vec3(2.3, 0.46, 0.035), smoothstep(0.10, 0.55, fire)), vec3(4.0, 1.75, 0.36), smoothstep(0.55, 1.35, fire)) * fire;
    // Its light on the rims, and round a crack the crust is baked yellow and white.
    float round_ = hot * exp(-far / 7.5) * (1.0 - 0.7 * smoothstep(20.0, 160.0, foot)) + lake * 0.5 + pit * (0.25 + 0.75 * smoothstep(0.05, 0.9, steep)) * (0.85 + 0.15 * sin(uTime * 0.6 + broad.x * 9.0));
    glow += vec3(0.62, 0.115, 0.014) * round_ * (0.14 + 0.42 * uNight + 0.25 * max(0.0, 1.0 - uSunLight.g)) * (0.6 + 0.8 * small.z);
    ground = mix(ground, mix(vec3(0.21, 0.185, 0.115), vec3(0.145, 0.120, 0.105), small.x), 0.55 * hot * smoothstep(17.0, 4.0, far + 9.0 * (small.y - 0.5)) * smoothstep(0.40, 0.62, small.w * 0.5 + small.y * 0.5));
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
  float penumbra = max(max(uSunSoft, 0.035), min(0.75 * fwidth(s.horizon), 0.25)); // (never quite sharp: on dark hummocks the edge of the shade would look like spots)
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp) * (1.0 - under);
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0), H = normalize(uLamp + V);
  float lit = max(dot(N, uLamp), 0.0), NH = max(dot(N, H), 0.0), flat_ = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  vec3 colour = ground * (uSunLight * sunny * lit + open * 0.62 * s.sky * (1.0 - 0.4 * under) + uBounce * 0.07);
  // The skin of the smooth flows is glass: it shines against the sun and, seen flat, takes on the sky.
  float glass = young * smooth_ * (1.0 - ash) * (0.45 + 0.55 * small.w);
  colour += uSunLight * sunny * lit * glass * (0.10 * pow(NH, 22.0) + 0.22 * pow(NH, 90.0) * near);
  colour += open * 0.5 * s.sky * glass * (0.030 + 0.16 * flat_);
  colour = colour * stormShade(vPos, uEye) + glow;

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

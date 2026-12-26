// The black land: lava that came to rest in ropes and in rubble, cinder on its cones, ash in its hollows, and cracks in which it
// still glows, to be seen for kilometres at night. Where the cracks run is worked out as in `crackAt` (world/lands.ts): change both together.
import { STEEP_NOISE_GLSL } from "./dunes.glsl";
import { FRONT_GLSL } from "./front.glsl";
import { GROWN_GLSL } from "./grown.glsl";
import { BORDERS_GLSL, FLOWS_GLSL, VENT_GLSL } from "./lands.glsl";
import { GROUND_GLSL } from "./sand.glsl";
import { LOOKOUT, RIFT, VOLCANO, WIDE } from "../world/lands";

export const BLACK_FRAGMENT = GROUND_GLSL + STEEP_NOISE_GLSL + BORDERS_GLSL + VENT_GLSL + FLOWS_GLSL + FRONT_GLSL + GROWN_GLSL + /* glsl */`
#ifndef ALONE
in float vDeep;
#endif
uniform vec2 uOrigin;
uniform sampler2D uLava, uRubble;
// The scene's zero point moves on in steps of 1024 m: patterns that come back a whole number of times in that way do not notice.
const mat2 SLANT = mat2(3.0, -4.0, 4.0, 3.0); // turned aside, and five times finer
// Frozen lava (see lava.glsl.ts) laid out in patches like "anew": its slope in xy (from the middle), its height in z and its tone in w. to: from metres to the tile, foot: how wide what one looks at is (m).
vec4 lava(mat2 to, vec2 r, float seed, float foot, float least) {
  float lod = max(log2(foot * length(to[0]) * float(textureSize(uLava, 0).x)), least);
  vec2 uv = to * vGround; vec4 u = vec4(0.0), v = vec4(0.0);
  if (r.y < 1.0) u = textureLod(uLava, uv + part(r.x + seed), lod) - 0.5;
  if (r.y > 0.0) v = textureLod(uLava, uv + part(r.x + 1.0 + seed), lod) - 0.5;
  u = mixed(u, v, r.y);
  return vec4((u.xy - 0.5) * to, u.zw - 0.5);
}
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

  // Where it came to rest on the sand: how far inside its front a place lies (m), and how much of the dunes has come over it.
  float share = 1.0, still = 1.0; vec3 rest = vec3(1e3, 0.0, 0.0);
#ifndef ALONE
  if (vDeep < ${WIDE.toFixed(1)}) { rest = frontAt(at, vDeep); if (rest.x < -24.0) discard; still = smoothstep(0.97, 1.0, smoothstep(0.0, ${WIDE.toFixed(1)}, vDeep)); }
#endif

  float steep = length(s.slope), up = length(at - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)}));
  // Two ages. What came last is black, sharp and in places like glass. What lies under it has rusted and weathered, ash and sand have settled in it, and the first things grow.
  vec2 told = s.told;
  if (!known) { vec2 f = flows(at); vec3 c = sloped(at / 820.0 + 13.0 / 820.0 * vec2(noise(at / 71.0, 453u), noise(at / 71.0, 454u)), 451u); told = vec2(clamp(max(f.x, 0.70 * f.y), -0.4, 0.4), clamp(c.x * 820.0 / (length(c.yz) + 0.25), -90.0, 90.0)); }
  float edge = clamp(foot * 0.0022, 0.002, 0.05), young = smoothstep(-edge, edge, told.x);
  // Cinder lies on the cones and on the great volcano (except where the rim has been levelled: there one sees the cut rock). What is steep elsewhere is the front of a flow, a wall of rubble.
  vec3 cone = coneBy(at); float out_ = length(cone.xy);
  float mount = 1.0 - smoothstep(1700.0, 3300.0, up + 900.0 * (mid_.y - 0.5)), hill = cone.z > 0.0 ? 1.0 - smoothstep(cone.z * 0.95, cone.z * 1.03, out_) : 0.0, heap = max(hill, mount), front = (1.0 - heap) * smoothstep(0.25, 0.6, steep);
  float cinder = max(hill, mount * max(smoothstep(0.24, 0.40, steep + (mid_.z - 0.5) * 0.12), 0.85 * (1.0 - young))) * smoothstep(45.0, 95.0, length(at - vec2(${(LOOKOUT.x - 24).toFixed(1)}, ${LOOKOUT.z.toFixed(1)})));
  young *= 1.0 - cinder;
  // One looks at it at a slant: what is looked up lies between how wide a pixel is there and how long.
  float narrow = min(length(px), length(py)), grain = pow(foot, 0.6) * pow(max(narrow, foot * 0.05), 0.4);
  // Four sizes of the same: whole flows that lie over one another, each with a tone of its own; toes as long as a hall, and as a room; and for whoever stands there those one steps over, with their ropes.
  // (The largest are far too large for patches: they are bent instead, everywhere another way.)
  vec4 flow = cinder > 0.99 ? vec4(0.0) : textureLod(uLava, (vGround + 270.0 * (broad.yz - 0.5)) / 1024.0, max(log2(grain * pow(foot / max(narrow, foot * 0.05), 0.18)), 1.0)) - 0.5, hall = vec4(0.0), toes = vec4(0.0), skin_ = vec4(0.0), grit = vec4(0.5);
  float middle = 1.0 - smoothstep(2.5, 9.0, grain), near = 1.0 - smoothstep(0.15, 0.80, grain), close_ = 1.0 - smoothstep(0.03, 0.16, grain), stony = 1.0 - smoothstep(0.45, 1.8, grain);
  if (middle > 0.0 && cinder < 0.99) hall = lava(SLANT / 1024.0, r, 9.0, grain, 0.0) * middle;
  // Two kinds of flow: smooth ones that froze in ropes, and rough ones, a field of broken pieces.
  // (Seen from afar one goes over into the other: hard edges between them would make a camouflage of it.)
  float gone = 0.10 * (1.0 - near), rubble = max(front, smoothstep(-gone, 0.12 + 1.4 * gone, flow.w * 0.80 + (mid_.y - 0.5) * 0.55 + hall.w * 0.10)) * (1.0 - cinder), smooth_ = (1.0 - rubble) * (1.0 - cinder);
  if (near > 0.0 && cinder < 0.99) toes = lava(mat2(0.0, 19.0, 19.0, 0.0) / 1024.0, r, 11.0, grain, 0.0) * near;
  if (close_ > 0.0) {
    grit = textureLod(uVeil, vGround * (331.0 / 1024.0), max(0.0, log2(grain * 331.0 / 2.0)));
    // (Bent by the larger ones, so that nobody sees it come back.)
    const mat2 STEP = mat2(-44.0, 57.0, 57.0, 44.0) / 1024.0;
    skin_ = (textureLod(uLava, STEP * (vGround + 7.0 * mid_.yz + 2.4 * small.zy + 1.6 * vec2(hall.z, toes.z)), max(0.0, log2(grain * 72.0))) - 0.5) * close_; skin_.xy = skin_.xy * STEP;
  }
  // Broken pieces, from a fist to a cart: a rough flow and every front is a heap of them, before a front lie those that have rolled on, and a few are strewn everywhere. Two sizes of one heap, and what stands higher
  // counts. (Which of them there are is asked of the tone, for each has one of its own.)
  vec4 piece = vec4(0.0); float bits = 0.0, dark = 0.0;
  float many = max(max(rubble * max(front, 0.40 + 0.60 * young), 0.30 * smoothstep(0.40, 0.72, small.z + 0.6 * (mid_.y - 0.5)) * (1.0 - 0.55 * cinder) * (1.0 - 0.6 * young)) * smoothstep(-7.0, 3.0, rest.x), 0.70 * smoothstep(-24.0, 4.0, rest.x) * smoothstep(60.0, 20.0, rest.x) * (1.0 - rest.y));
  if (stony > 0.0 && many > 0.01) {
    const mat2 LARGE = mat2(36.0, 17.0, -17.0, 36.0) / 1024.0, LESS = mat2(-31.0, 66.0, -66.0, -31.0) / 1024.0;
    float lod = max(0.0, log2(grain * 19.9)), soft = 0.04 + 0.20 * grain;
    vec2 q = LARGE * (vGround + 4.0 * mid_.zy), away = LARGE * (uLamp.xz / max(length(uLamp.xz), 0.05)); vec3 there = vec3(many * (1.08 - 0.50 * rubble * (1.0 - front)) + 0.05, 0.012 + 0.22 * grain, 2.34); // (out on a flow only some of the large ones: it is mostly small stuff)
    vec4 a = textureLod(uRubble, q, lod), b = textureLod(uRubble, LESS * vGround, lod + 0.9), c = textureLod(uRubble, q + 0.7 * away, lod);
    a.z *= there.z * smoothstep(-there.y, there.y, there.x - a.w); c.z *= there.z * smoothstep(-there.y, there.y, there.x - c.w); b.z = (b.z * 1.28 + 0.15 * rubble) * smoothstep(-there.y, there.y, many * 1.1 + 0.05 - b.w);
    piece = mix(vec4((b.xy - 0.5) * LESS * 14.0, b.zw), vec4((a.xy - 0.5) * LARGE * 25.7, a.zw), smoothstep(-0.05, 0.05, a.z - b.z)); piece.xy *= 8.0;
    bits = smoothstep(0.10, 0.10 + 2.0 * soft, piece.z) * stony;
    // What stands before the light, a step away.
    dark = smoothstep(0.0, 0.30, c.z - max(piece.z, 0.1) - 0.7 * uSunSlope) * stony;
  }
  float worn = 0.45 + 0.55 * young;
  // (What stands up in metres to a tile's height: nine, three, and not quite one.)
  vec2 g = (flow.xy * 0.0044 + hall.xy * 2.8 * worn * (1.0 - 0.45 * rubble) + toes.xy * 0.85 * worn * (1.0 - 0.5 * rubble) + skin_.xy * 0.24 * worn * smooth_) * 150.0 * (1.0 - cinder);
  g = mix(g, piece.xy * 0.75, bits) + (grit.zw - 0.5) * (0.30 + 0.4 * bits + 0.5 * cinder) * close_;
  float high = 0.5 + flow.z * 0.25 + hall.z * mix(0.8, 0.45, near) + toes.z * 0.6 + skin_.z * 0.55 * smooth_ + (piece.z - 0.5) * 0.5 * rubble * stony, deep = smoothstep(0.36, 0.04, high);
  float tone = flow.w * 0.35 + hall.w * 0.30 + toes.w * 0.30 + skin_.w * 0.25 * smooth_ + (piece.w - 0.5) * 0.7 * bits + (grit.w - 0.5) * 0.55 * close_ + (mid_.y - 0.5) * 0.4;
#ifndef ALONE
  if (vDeep < ${WIDE.toFixed(1)}) {
    // Its foot is ragged. The dunes fill what lies low, up to their own height near the front, and farther in ever thinner, until there is only a dusting of them: what stands up looks out.
    float over = 1.35 * rest.y * smoothstep(230.0, 30.0, rest.x) + (0.85 * smoothstep(0.40, 0.66, mid_.y * 0.55 + broad.y * 0.45) + 0.25 * (small.y - 0.5)) * smoothstep(1000.0, 150.0, rest.x); over *= 1.0 - 0.94 * cinder;
    share = smoothstep(-1.0 - grain, 1.0 + grain, rest.x + 9.0 * (small.z - 0.5)) * smoothstep(-0.28, 0.40, mix(high, 0.55, max(cinder, 0.70 - 0.35 * near)) + 0.7 * (small.z - 0.5) * (1.0 - cinder) + 0.25 * (grit.z - 0.5) - over);
    share = max(share, max(bits, 0.62 * dark) * step(rest.x, 60.0) * (1.0 - 0.8 * rest.y)); if (share < 0.004) discard;
  }
#endif
  // Smooth ones are grey like lead, for their skin is glass; rough ones swallow the light. Old ones have weathered, and lichen, grey and pale green, has got hold of what stands up.
  vec3 ground = mix(mix(vec3(0.078, 0.076, 0.074), vec3(0.094, 0.089, 0.083), clamp(mid_.z * 2.0 - 0.5, 0.0, 1.0)), mix(vec3(0.082, 0.084, 0.089), vec3(0.041, 0.040, 0.040), rubble), young);
  float lichen = smoothstep(0.53, 0.67, small.w * 0.5 + mid_.x * 0.5 + 0.10 * (high - 0.5) + 0.10 * (grit.z - 0.5)) * (0.75 - 0.60 * young) * (1.0 - cinder);
  ground = mix(ground, vec3(0.150, 0.152, 0.130), lichen);
  if (cinder > 0.0) {
    // Cinder: loose, dull and dark. Rills run straight down it, slides have left paler tongues; round the rim it has burned to a dark, greyish red that has come down in streaks.
    vec2 from = hill > mount ? cone.xy : at - vec2(${VOLCANO.x.toFixed(1)}, ${VOLCANO.z.toFixed(1)}); float off = max(length(from), 20.0), times = hill > mount ? 1.0 : 4.0;
    vec2 ray = from / off, along = vec2(off / 5200.0, off / 7100.0); float lod = max(1.0, log2(grain * times / off * 512.0));
    vec4 rill = textureLod(uVeil, ray * times + along, lod) - 0.5, slide = textureLod(uVeil, ray * times * 0.31 + along * 2.6 + 0.3, max(1.0, lod - 1.7)) - 0.5;
    float share_ = hill > mount ? off / cone.z : 0.21 + off / 2300.0, own = hill > mount ? fract(cone.z * 7.31) : 0.45;
    float red = smoothstep(0.34, 0.92, 1.15 * (1.0 - share_) + 1.3 * slide.z + 0.8 * rill.z + 0.6 * (own - 0.5) + 0.8 * (mid_.y - 0.5) + 0.3 * (small.z - 0.5));
    vec3 loose = mix(mix(vec3(0.034, 0.033, 0.034), vec3(0.066, 0.063, 0.061), clamp(0.5 + 2.4 * slide.y + 1.6 * rill.y, 0.0, 1.0)), mix(vec3(0.060, 0.046, 0.043), vec3(0.098, 0.071, 0.063), clamp(0.5 + 2.0 * rill.z + slide.x, 0.0, 1.0)), red);
    // (Ash has settled round the rim and lies in the rills.)
    float dusty = smoothstep(0.16, 0.10, abs(share_ - 0.21) + 0.10 * rill.z + 0.08 * (small.y - 0.5)) * 0.55 + 0.35 * smoothstep(0.04, 0.16, -rill.z) * smoothstep(0.95, 0.5, share_);
    ground = mix(ground, mix(loose, vec3(0.096, 0.090, 0.087), dusty), cinder); tone = mix(tone, 0.9 * rill.z + (grit.w - 0.5) * 0.5 * close_ + (small.z - 0.5) * 0.3, cinder);
    vec2 aside = vec2(-ray.y, ray.x) * smoothstep(0.1, 0.35, steep) * cinder; g += aside * (textureLod(uVeil, (ray + vec2(-ray.y, ray.x) * 0.006) * times + along, lod).z - 0.5 - rill.z) * 3.4 * (1.0 - smoothstep(2.0, 12.0, grain));
    // (Close by, finer ones in them, and what has rolled down them.)
    float finer = 1.0 - smoothstep(0.35, 2.0, grain);
    if (finer > 0.0) { vec4 thin = textureLod(uVeil, ray * times * 3.7 + along * 1.7 + 0.10 * small.yz, max(0.0, lod + 1.9)) - 0.5; g += aside * thin.z * 1.7 * finer; tone += (thin.z * 0.55 + thin.y * 0.5) * finer * cinder; }
  }
  // Ash and blown sand fill what lies low, soft and pale: first the gaps between the toes, then whole hollows. Mostly on the old.
  float fill_ = (mid_.y - 0.5) * 1.5 + (small.y - 0.5) * 0.7 + (broad.z - 0.5) * 1.3 + (0.92 - s.sky) * 1.6 + 0.17 - 0.34 * young - 0.08 * rubble, ash = smoothstep(-0.20, 0.30, fill_ - (high - 0.32)) * (1.0 - smoothstep(0.10, 0.30, steep)) * (1.0 - cinder);
  ground *= clamp(1.0 + tone, 0.35, 2.2) * (1.0 - (0.35 + 0.37 * young) * deep * (1.0 - cinder));
  ground = mix(ground, mix(vec3(0.097, 0.095, 0.094), vec3(0.094, 0.095, 0.098), young) * (1.0 + 0.3 * (grit.w - 0.5) * close_ + 0.5 * (small.z - 0.5)), ash * 0.92); g *= 1.0 - 0.85 * ash * (1.0 - bits);
  ground = mix(ground, mix(vec3(0.039, 0.038, 0.039), vec3(0.069, 0.067, 0.065), piece.w * (1.0 - 0.6 * young)) * (0.7 + 0.6 * grit.w), 0.9 * bits);
  // Blocks that have fallen from the fronts, and on the old flows tufts and low bushes. (Close by stand real ones, see scatter/.)
  float under = 0.0, painted = smoothstep(60.0, 150.0, dist), on_ = step(0.002, painted);
  { vec3 block = painted * grown(at, 7.5, on_ * (0.10 + 0.75 * smoothstep(-0.10, 0.0, told.x) * (1.0 - young)) * (1.0 - cinder), 1.5, foot, 473u), bush = painted * grown(at + 3.0, 5.5, on_ * (1.0 - young) * (1.0 - cinder) * clamp(2.2 * mid_.y - 0.92, 0.0, 0.6), 0.95, foot, 471u);
    ground = mix(ground, vec3(0.045, 0.040, 0.039) * (0.7 + 0.9 * block.z), block.x); ground = mix(ground, mix(vec3(0.135, 0.128, 0.075), vec3(0.190, 0.165, 0.105), bush.z), bush.x);
    under = max(block.y * 0.8 * (1.0 - block.x), bush.y * 0.7 * (1.0 - bush.x)); }
  // (The sun and the dust in the air are warm: rock that is grey by itself would look brown under them.)
  ground *= vec3(0.74, 0.80, 0.91);

  // --- Where it glows.
  float far = abs(told.y), hot = far < 60.0 && still > 0.0 ? still * smoothstep(0.02, 0.20, noise(at / 2700.0, 452u) + 0.30 * (1.0 - smoothstep(2800.0, 7500.0, up))) : 0.0;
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

  vec3 N = normalize(vec3(-s.slope - g, 1.0).xzy), G = normalize(vec3(-s.slope, 1.0).xzy);
  float penumbra = max(max(uSunSoft, 0.035), min(0.75 * fwidth(s.horizon), 0.25)); // (never quite sharp: on dark hummocks the edge of the shade would look like spots)
  float sunny = smoothstep(-penumbra, penumbra, uSunSlope - s.horizon) * smoothstep(-0.02, 0.05, dot(G, uLamp));
  if (uShadeOn > 0.0) {
    vec2 q = vec2(dot(vec4(vPos, 1.0), uShadeX), dot(vec4(vPos, 1.0), uShadeY));
    if (max(abs(q.x), abs(q.y)) < 1.0) sunny *= 1.0 - uShadeOn * texture(uShade, q * 0.5 + 0.5).r;
  }
  if (uFigure > 0.0) sunny *= figureSun(vPos);
  sunny *= stormSun(vPos, uEye, uLamp) * (1.0 - under) * (1.0 - 0.85 * dark);
  // (By night the eye sees no colour in what is as dark as that.)
  vec3 open = max(uSky0 + N.x * uSkyX + N.y * uSkyY + N.z * uSkyZ, 0.0); open = mix(open, vec3(dot(open, vec3(0.3, 0.5, 0.2))) * vec3(0.88, 1.0, 1.16), 0.7 * uNight); vec3 H = normalize(uLamp + V);
  float lit = max(dot(N, uLamp), 0.0), NH = max(dot(N, H), 0.0), flat_ = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 4.0);
  vec3 colour = ground * (uSunLight * sunny * lit + open * (0.80 + (0.9 + 2.4 * cinder) * uNight) * s.sky * (1.0 - 0.4 * under) + uBounce * 0.07);
  // The skin of the smooth flows is glass: it shines like silver against the sun and, seen flat, takes on the sky.
  float glass = young * smooth_ * (1.0 - ash) * (1.0 - lichen) * clamp(0.75 + 0.9 * hall.w + 0.8 * flow.w, 0.2, 1.4);
  colour += uSunLight * sunny * lit * glass * (0.13 * pow(NH, 9.0) + 0.30 * pow(NH, 70.0) * near);
  colour += mix(open, vec3(dot(open, vec3(0.3, 0.5, 0.2))), 0.55) * s.sky * glass * (0.052 + 0.22 * flat_);
  colour = colour * stormShade(vPos, uEye) + glow;

  vec3 T = clear(uEye.y, vPos.y, dist) * (1.0 - smoothstep(uFar * 0.80, uFar * 0.97, dist));
  oColour = vec4(colour * T + stormAir(airLight(-V), vPos, uEye, uLamp, uSky0) * (1.0 - T), share);
  oColour.rgb = strewn(oColour.rgb);
}
`;

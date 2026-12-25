// What small things leave on the sand: a little mound with a tail behind it, blown together in their lee,
// and their shadow. Both are laid over the ground like thin paint, so its grain and its cracks show
// through. The shadow is darkest where the thing touches the ground and frays out towards its tip.
import { BufferAttribute, CustomBlending, DoubleSide, GLSL3, InstancedBufferGeometry, OneFactor, ShaderMaterial, SrcAlphaFactor, ZeroFactor, type IUniform } from "three";
import { GRIT } from "../close";
import { LIT_GLSL, PLACE_GLSL } from "./lit.glsl";

const VERTEX = PLACE_GLSL + /* glsl */`
in vec4 aPlace, aMore; // world place and size; turn, kind and dice (and four for each land, see OF in place.ts), slope of the ground
uniform vec2 uWind;
uniform float uTreeFade, uNear;
uniform sampler2D uVeil;
uniform vec2 uTile[14];
flat out vec3 vTint;     // for somebody on foot: the sand of this region (see sand.ts)
out vec3 vPos;
out vec2 vAt;            // mound: along and across the wind, in its own radius; shadow: across and along (m)
flat out vec4 vForm;     // shadow: half width and height of the thing, length of the shadow (m); 0 for the mound, 1 for the shadow
flat out vec3 vLit;      // sun, sky, how much is left at this distance
flat out vec3 vKind;     // 0 a stone, 1 a shrub, 2 a tree; dice; steepness of the mound
void main() {
  float land_ = floor(aMore.y / 4.0), kind = floor(aMore.y) - 4.0 * land_, dice = fract(aMore.y), size = aPlace.w;
  vec3 at = vec3(aPlace.x - uOrigin.x, aPlace.y, aPlace.z - uOrigin.y);
  float dist = distance(at, uEye), left = 1.0 - smoothstep(0.50, 0.78, dist / min(kind > 1.5 ? uTreeFade : uFade, 160.0 + size * 700.0));
  // A fallen tree lies long and low.
  bool lies = kind > 1.5 && dice > 0.86;
  float half_ = kind < 0.5 ? 0.52 * size : kind < 1.5 ? 0.66 * size : lies ? 0.5 * size : 0.62 * size, high = kind < 0.5 ? 0.40 * size : kind < 1.5 ? 0.92 * size : lies ? 0.35 * size : 1.02 * size;
  vLit = vec3(reached(at + vec3(0.0, 1.0, 0.0)), left);
  vec2 p;
  if (position.z < 0.5) {
    float r = kind < 0.5 ? 0.75 * size : kind < 1.5 ? 1.05 * size : 0.20 * size + 0.55;
    vAt = vec2(mix(-1.2, 4.2, position.y), position.x * 1.2);
    p = at.xz + (uWind * vAt.x + vec2(-uWind.y, uWind.x) * vAt.y) * r;
    vForm = vec4(r, high, 0.0, 0.0);
  } else {
    vec2 flat_ = uLamp.xz / max(length(uLamp.xz), 1e-3), slope = aMore.zw;
    float rise = max(uLamp.y / max(length(uLamp.xz), 1e-3) + dot(slope, -flat_), 0.13), len = high / rise;
    vAt = vec2(position.x * half_ * 1.35, mix(-half_ * 0.8, len * 1.04 + (kind < 0.5 ? 0.9 * half_ * uNear : 0.0), position.y));
    p = at.xz - flat_ * vAt.y + vec2(-flat_.y, flat_.x) * vAt.x;
    vForm = vec4(half_, high, len, 1.0);
    if (vLit.x < 0.02) left = 0.0;
  }
  vKind = vec3(lies ? 3.0 : kind, dice, 0.0);
  vTint = vec3(1.0);
  if (uNear > 0.0) {
    vec2 land = vec2(at.z * uWind.x - at.x * uWind.y, dot(at.xz, uWind)) / 9700.0 + uTile[11];
    float region = textureLod(uVeil, land, 3.0).y * 0.7 + textureLod(uVeil, land + 0.37, 3.0).x * 0.3;
    vTint = mix(vTint, 0.93 * mix(mix(vec3(1.0), vec3(1.10, 0.90, 0.71), 0.75 * smoothstep(0.51, 0.62, region)), vec3(1.05, 1.07, 1.10), 0.7 * smoothstep(0.48, 0.38, region)), uNear);
  }
  // (What has been blown together is of the land's own colour: red dust, straw and earth, ash.)
  if (land_ > 0.5) vTint = land_ > 3.5 ? vec3(0.42, 0.44, 0.33) : land_ > 2.5 ? vec3(0.15, 0.17, 0.21) : land_ > 1.5 ? vec3(0.90, 0.93, 0.92) : vec3(0.93, 0.725, 0.60);
  vPos = vec3(p.x, sandAt(p), p.y);
  gl_Position = left <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(vPos);
}
`;
const FRAGMENT = LIT_GLSL + /* glsl */`
uniform sampler2D uTwigs, uGrit;
uniform vec2 uWind, uTile[14];
uniform float uNear;
flat in vec3 vTint;
in vec3 vPos; in vec2 vAt;
flat in vec4 vForm; flat in vec3 vLit; flat in vec3 vKind;
out vec4 oColour; // light added, and in alpha the share of the ground that stays
const vec3 GROUND = vec3(0.60, 0.505, 0.39), FRESH = vec3(0.645, 0.548, 0.428);
// Height of the mound, 0 to 1.
float mound(vec2 q) {
  float t = max(q.x, 0.0) / 3.9;
  float e = length(vec2(q.x < 0.0 ? q.x : t, q.y / (1.0 - 0.62 * min(t, 1.0))));
  e = max(1.0 - e, 0.0);
  return e * e * (3.0 - 2.0 * e);
}
void main() {
  vec3 toEye = uEye - vPos;
  float dist = length(toEye);
  vec3 v = toEye / dist, up = vec3(0.0, 1.0, 0.0), T = clear(uEye.y, vPos.y, dist);
  if (vForm.w < 0.5) {
    float h = mound(vAt), e = 0.06, steep = vKind.x < 0.5 ? 0.16 : 0.30;
    vec2 g = vec2(mound(vAt + vec2(e, 0.0)) - h, mound(vAt + vec2(0.0, e)) - h) / e * steep;
    vec3 n = normalize(vec3(-(g.x * uWind.x - g.y * uWind.y), 1.0, -(g.x * uWind.y + g.y * uWind.x)));
    float cover = smoothstep(0.02, 0.45, h) * 0.88 * vLit.z;
    if (cover < 0.004) discard;
    vec4 grain = texture(uVeil, vPos.xz / 2.7);
    vec3 sand = FRESH * vTint * (0.90 + 0.20 * grain.z);
    if (uNear > 0.0) {
      // The same grains as on the sand all round, and a rim that frays out into it.
      vec2 w = vec2(vPos.z * uWind.x - vPos.x * uWind.y, dot(vPos.xz, uWind));
      vec4 grit = texture(uGrit, w / ${GRIT.toFixed(1)} + uTile[12]);
      vec2 lean = (grit.xy - 0.5) * 0.9 + (grain.zw - 0.5) * 0.3;
      n = normalize(n + uNear * vec3(-uWind.y * lean.x + uWind.x * lean.y, 0.0, uWind.x * lean.x + uWind.y * lean.y));
      sand *= 1.0 + (grit.z - 0.5) * 0.9 * uNear;
      cover = mix(cover, 0.92 * vLit.z * smoothstep(0.10, 0.34, h + (grain.z - 0.5) * 0.35 + (grit.z - 0.5) * 0.2) * (0.45 + 0.55 * vLit.x), uNear);
    }
    // Right under the thing hardly any light arrives.
    float deep = 1.0 - (vKind.x < 1.5 ? 0.50 : 0.42) * exp(-dot(vAt, vAt) * (vKind.x < 1.5 ? 3.0 : 9.0));
    vec3 colour = through(lit(warmed(sand, vLit.x) * deep, n, v, vPos, vLit.x, vLit.y * deep, 0.0), vPos, v, dist);
    oColour = vec4(colour * cover, 1.0 - cover);
    return;
  }
  float along = vAt.y / vForm.z, t = clamp(along, 0.0, 1.0), dark;
  if (vKind.x < 0.5) {
    float e = length(vec2(vAt.x / vForm.x, vAt.y > 0.0 ? vAt.y / (vForm.z + 0.5 * vForm.x) : vAt.y / (0.9 * vForm.x))), soft = 0.10 + 0.40 * t;
    dark = 1.0 - smoothstep(1.0 - soft, 1.0 + 0.4 * soft, e);
  } else {
    // Its own picture, thrown on the ground, ever more blurred the higher up it hangs.
    float x = vAt.x / vForm.x * 0.5, tile = vKind.x > 1.5 ? 2.0 : vKind.y > 0.62 ? 1.0 : 0.0;
    vec2 read = vKind.x > 2.5 ? vec2((t - 0.5) * 0.9, 0.35 + x * 1.2) : vec2(x, along);
    if (abs(read.x) > 0.5 || read.y < -0.02 || read.y > 1.0) discard;
    float a = texture(uTwigs, vec2((tile + 0.5 + read.x * 0.96) / 3.0, max(read.y, 0.004)), 0.6 + 2.6 * t).a;
    dark = clamp(a * (vKind.x > 1.5 ? 1.25 : 1.5), 0.0, 1.0);
    if (vKind.x < 1.5) dark *= 1.0 - smoothstep(0.70, 1.02, length(vec2(read.x * 2.0, read.y)));
  }
  dark *= mix(1.0, 0.62, t) * vLit.z;
  if (dark < 0.004) discard;
  // The sun is taken away and the open sky stays: that gives shadows their colour here as everywhere.
  vec3 sky = around(up) * vLit.y + uBounce * 0.03, sun = uSunLight * vLit.x * stormSun(vPos, uEye, uLamp) * max(uLamp.y, 0.0) * 0.84;
  vec3 stays = mix(vec3(1.0), sky / max(sky + sun, 1e-5), dark);
  float share = dot(stays, vec3(0.3, 0.6, 0.1));
  // (A little of the colour is taken out: light from the sand all round warms every small shadow.)
  stays = mix(stays, vec3(share), 0.30 + 0.45 * uNear);
  oColour = vec4(GROUND * (sky + sun) * (stays - share) * T * stormShade(vPos, uEye) + stormAir(airLight(-v), vPos, uEye, uLamp, uSky0) * (1.0 - T) * (1.0 - share), share);
}
`;

/** One mound and one strip of shadow for each thing. */
export function markShape(): InstancedBufferGeometry {
  const at: number[] = [], index: number[] = [];
  for (const [z, steps] of [[0, 2], [1, 4]] as const) {
    const first = at.length / 3;
    for (let j = 0; j <= steps; j++) for (const x of [-1, 1]) at.push(x, j / steps, z);
    for (let j = 0; j < steps; j++) { const a = first + j * 2; index.push(a, a + 1, a + 2, a + 2, a + 1, a + 3); }
  }
  const g = new InstancedBufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return g;
}
export const markMaterial = (uniforms: Record<string, IUniform>): ShaderMaterial => new ShaderMaterial({
  glslVersion: GLSL3, uniforms, vertexShader: VERTEX, fragmentShader: FRAGMENT, side: DoubleSide, depthWrite: false,
  blending: CustomBlending, blendSrc: OneFactor, blendDst: SrcAlphaFactor, blendSrcAlpha: ZeroFactor, blendDstAlpha: OneFactor,
});

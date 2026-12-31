// What the whale and its wave do to the light on the sand, worked out in every point of it: the soft shadow of its body (the only sharp one belongs to one's own aircraft), the dark where it lies in the sand, and the shadow
// of the wave itself, of which the maps of the ground know nothing.
/** So many rods stand for its body: twelve along its line, its lower jaw, its two fins and its fluke. */
export const RODS = 16;
export const SHADE_GLSL = /* glsl */`
uniform highp vec4 uRodA[${RODS}], uRodB[${RODS}], uWhaleAt; // both ends of each and how thick it is there; the middle of all, and how far it reaches (0: it is not there)
// Share of the lamp's light (x) and of the sky's (y) that gets past it.
vec2 pastWhale(vec3 p) {
  vec3 to = uWhaleAt.xyz - p; float on = dot(to, uLamp), off = length(to - uLamp * max(on, 0.0)); vec2 left_ = vec2(1.0);
  if (uWhaleAt.w <= 0.0 || (off > uWhaleAt.w + 12.0 && dot(to, to) > (uWhaleAt.w + 45.0) * (uWhaleAt.w + 45.0))) return left_;
  float dark = 0.0;
  for (int i = 0; i < ${RODS}; i++) {
    vec4 A = uRodA[i], B = uRodB[i]; vec3 e = B.xyz - A.xyz, q = A.xyz - p; float el = dot(e, uLamp), ee = max(dot(e, e), 1e-3);
    float u = clamp((el * dot(q, uLamp) - dot(q, e)) / max(ee - el * el, 1e-3), 0.0, 1.0), r = mix(A.w, B.w, u); vec3 c = q + e * u; float t = dot(c, uLamp), soft = 0.30 + 0.011 * max(t, 0.0);
    if (t > -r) left_.x = min(left_.x, smoothstep(-soft, soft, length(c - uLamp * t) - r));
    float v = clamp(-dot(q, e) / ee, 0.0, 1.0); c = q + e * v; r = mix(A.w, B.w, v); float d = max(length(c), 0.1); dark = max(dark, min(r * r / (d * d), 1.0) * clamp(0.40 + 0.60 * c.y / d, 0.0, 1.0));
  }
  left_.y = 1.0 - 0.80 * dark; return left_;
}
// Whether the wave stands between a place and the lamp. lean: how the dune itself slopes there.
float pastWave(vec2 p, vec2 lean) {
  float flat_ = max(length(uLamp.xz), 1e-3), rise = uLamp.y / flat_, here = swellAt(p.x, p.y), free = 1.0, d = 5.0; vec2 to = uLamp.xz / flat_; float slope = dot(lean, to);
  for (int i = 0; i < 6; i++) { vec2 q = p + to * d; float over = swellAt(q.x, q.y) - here + slope * d * exp(-d / 45.0) - rise * d; free = min(free, 0.5 - over / (0.7 + 0.035 * d)); d *= 1.75; }
  return clamp(free, 0.0, 1.0);
}
`;

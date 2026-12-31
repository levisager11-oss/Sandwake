// What the whale and its wave do to the light on the sand, worked out in every point of it: the soft shadow of its body (the only sharp one belongs to one's own aircraft), the dark where it lies in the sand, and the shadow
// of the wave itself, of which the maps of the ground know nothing.
import { APART, BROW, PARTS, TAIL, WIDE } from "../../world/swell";

const f = (v: number): string => v.toFixed(4);
/** So many rods stand for its body: twelve along its line, its lower jaw, its two fins and its fluke. */
export const RODS = 16;
/** They take of the sky only so near (m): four and a half times as far as the thickest of them is thick. And the ball four of them lie in. */
const NEARS = 42;
export function ballOf(A: readonly V4[], B: readonly V4[], g: number, out: V4): void {
  let x = 0, y = 0, z = 0, r = 0; for (let i = g * 4; i < g * 4 + 4; i++) { x += (A[i].x + B[i].x) / 8; y += (A[i].y + B[i].y) / 8; z += (A[i].z + B[i].z) / 8; }
  for (let i = g * 4; i < g * 4 + 4; i++) for (const q of [A[i], B[i]]) r = Math.max(r, Math.hypot(q.x - x, q.y - y, q.z - z) + q.w); out.x = x; out.y = y; out.z = z; out.w = r;
}
interface V4 { x: number; y: number; z: number; w: number }
export const SHADE_GLSL = /* glsl */`
uniform highp vec4 uRodA[${RODS}], uRodB[${RODS}], uRodG[${RODS / 4}], uWhaleAt; // both ends of each and how thick it is there; the ball four of them lie in; the middle of all, and how far it reaches (0: it is not there)
// Share of the lamp's light (x) and of the sky's (y) that gets past it.
vec2 pastWhale(vec3 p) {
  vec3 to = uWhaleAt.xyz - p; float on = dot(to, uLamp), off = length(to - uLamp * max(on, 0.0)); vec2 left_ = vec2(1.0);
  if (uWhaleAt.w <= 0.0 || (off > uWhaleAt.w + 12.0 && dot(to, to) > (uWhaleAt.w + 45.0) * (uWhaleAt.w + 45.0))) return left_;
  float dark = 0.0;
  // (Four rods at a time lie in one ball: most of the sand has nothing to do with most of them, and asked every one all the same.)
  for (int g = 0; g < ${RODS / 4}; g++) {
    vec4 ball = uRodG[g]; vec3 c0 = ball.xyz - p; float far2 = dot(c0, c0), ahead = dot(c0, uLamp), r0 = ball.w + 0.4 + 0.011 * max(ahead + ball.w, 0.0);
    bool sun = ahead > -ball.w && far2 - ahead * ahead < r0 * r0, sky = far2 < (ball.w + ${f(NEARS)}) * (ball.w + ${f(NEARS)});
    if (sun || sky) for (int i = g * 4; i < g * 4 + 4; i++) {
      vec4 A = uRodA[i], B = uRodB[i]; vec3 e = B.xyz - A.xyz, q = A.xyz - p; float ee = max(dot(e, e), 1e-3), qe = dot(q, e);
      if (sun) {
        float el = dot(e, uLamp), u = clamp((el * dot(q, uLamp) - qe) / max(ee - el * el, 1e-3), 0.0, 1.0), r = mix(A.w, B.w, u); vec3 c = q + e * u; float t = dot(c, uLamp), soft = 0.30 + 0.011 * max(t, 0.0);
        // (Only what stands towards the lamp: on its sunny side the sand is as bright as elsewhere, right up to its skin.)
        left_.x = min(left_.x, mix(1.0, smoothstep(-soft, soft, length(c - uLamp * t) - r), smoothstep(-0.10 * r, 0.22 * r, t)));
      }
      // (Four and a half times its own thickness off one no longer sees that it takes any of the sky.)
      if (sky) { float v = clamp(-qe / ee, 0.0, 1.0), r = mix(A.w, B.w, v); vec3 c = q + e * v; float d2 = max(dot(c, c), 0.01); if (d2 < 20.25 * r * r) dark = max(dark, (min(r * r / d2, 1.0) - 0.0494) * 1.052 * clamp(0.40 + 0.60 * c.y / sqrt(d2), 0.0, 1.0)); }
    }
  }
  left_.y = 1.0 - 0.80 * dark; return left_;
}
`;
/** The same for the wave; for this SWELL_GLSL has to be there as well. */
export const WAVES_GLSL = /* glsl */`
// Where the whale has turned the sand over: what comes up from below is darker, and there are no ripples in it any more. x: how much of that there is, 0 to 1; y: how steep its brow and its sides are, and slide down before it.
vec2 turnedAt(vec2 p, float torn) {
  float much = smoothstep(1.5, 7.0, uSwellB.y); vec2 all = vec2(0.0);
  if (much > 0.0) {
    float dx = p.x - uSwellA.x, dz = p.y - uSwellA.y, a = dx * uSwellA.z - dz * uSwellA.w, b0 = dx * uSwellA.w + dz * uSwellA.z, t = max(-a, 0.0), b = b0 - uSwellB.x * t * t * 0.5, c = ${f(APART)} + ${f(PARTS)} * t;
    float back = exp(-b * b / ${f(2.1 * WIDE * WIDE)} - a * a / (a > 0.0 ? ${f(BROW * BROW)} : ${f(TAIL * TAIL)})), wake = smoothstep(6.0, 40.0, t) * (1.0 - smoothstep(120.0, 290.0, t)) * exp(-b * b / (c * c * 0.90));
    all = much * vec2(max(smoothstep(0.10, 0.42, back + 0.30 * torn), 0.85 * smoothstep(0.16, 0.62, wake + 0.55 * torn)), smoothstep(0.12, 0.40, back) * smoothstep(0.98, 0.66, back) * (a > 0.0 ? 1.0 : exp(a / 30.0)));
  }
  for (int i = 0; i < 2; i++) { vec4 A = uDentA[i], B = uDentB[i]; float dx = p.x - A.x, dz = p.y - A.y, a = max(abs(dx * A.z - dz * A.w) - B.x, 0.0), b = dx * A.w + dz * A.z, q = sqrt(a * a + b * b) / max(B.y, 1.0), deep = B.z < 0.0 ? smoothstep(3.0, 8.0, -B.z) : smoothstep(0.3, 2.5, max(B.z, B.w)); all = max(all, deep * vec2(smoothstep(2.9, 2.0, q - 0.8 * torn), smoothstep(2.6, 1.9, q) * smoothstep(0.2, 0.7, q))); }
  return all;
}
// Whether the wave stands between a place and the lamp. lean: how the dune itself slopes there.
float pastWave(vec2 p, vec2 lean) {
  float flat_ = max(length(uLamp.xz), 1e-3), rise = uLamp.y / flat_; vec2 to = uLamp.xz / flat_; float slope = dot(lean, to);
  // (Nothing here is as steep as the sun stands high, for most of the day: then there is no shadow to look for.)
  if (rise > max(slope, 0.0) + steepest() + 0.09) return 1.0;
  float here = swellAt(p.x, p.y), free = 1.0, d = 5.0;
  for (int i = 0; i < 6; i++) { vec2 q = p + to * d; float over = swellAt(q.x, q.y) - here + slope * d * exp(-d / 45.0) - rise * d; free = min(free, 0.5 - over / (0.7 + 0.035 * d)); d *= 1.75; }
  return clamp(free, 0.0, 1.0);
}
`;

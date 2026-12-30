// The look of bone that has lain in the desert for longer than anybody remembers: bleached above, stained by the sand below, split along its grain; porous where it has broken; and where it is thin a low sun shines through.
// Whether the sun reaches it past the dunes it reads from the ground's own maps, as everything small on the sand does; whether past the other bones, from the picture that the sand looks into as well (cast.ts).
import { LIT_GLSL } from "../rocks/lit.glsl";
import { PLACE_GLSL } from "../scatter/lit.glsl";
import { STREWN_GLSL } from "../slim";
import { TORCH_GLSL } from "../torch";

/** Metres after which a picture is repeated: a rib's along the grain and across it, from close by and from afar; that of all else; and that of the inside. */
const NEAR = [8.6, 3.2], WIDE = [43, 16], SHELL = [6.8, 29], COMB = 0.80;
const f = (v: number): string => v.toFixed(4);

export const VERTEX = PLACE_GLSL + /* glsl */`
in vec4 aAt, aNormal, aHow; in vec2 aSkin; // where (in steps of its own; the fourth belongs to aSkin); the way out, and how thin; how open to the sky, how porous, its tone, what it is; of a rod: metres along the grain and round it; of a body: where in its own space
uniform float uRise; // so far it is still under the sand (m)
out vec3 vPos, vNormal, vLie, vSkin; out vec4 vHow; flat out int vWhat;
void main() {
  vec3 p = (modelMatrix * vec4(aAt.xyz, 1.0)).xyz; p.y -= uRise;
  float over = p.y - sandAt(p.xz); vec4 l = textureLod(uLight, mapped(p.xz), 0.0);
  // (What stands high over the ground sees the sun over the next dune sooner than the sand below it.)
  float horizon = mix(l.x, l.y, uBlend) - max(over, 0.0) / 250.0;
  vLie = vec3(smoothstep(-uSunSoft, uSunSoft, uSunSlope - horizon), over, aNormal.w); vPos = p; vNormal = aNormal.xyz; vSkin = vec3(aSkin, aAt.w) / 128.0; vHow = aHow; vWhat = int(aHow.w * 7.97 + 0.1);
  gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0);
}
`;

export const FRAGMENT = LIT_GLSL + STREWN_GLSL + TORCH_GLSL + /* glsl */`
uniform sampler2D uOutside, uShell, uInside; uniform highp sampler2D uRuinMap; uniform mat4 uRuinSun; uniform vec3 uRuinReal; // (the true width, height and depth of that picture, m)
uniform float uOwnSun, uFine;
in vec3 vPos, vNormal, vLie, vSkin; in vec4 vHow; flat in int vWhat;
out vec4 oColour;
// Share of the sun that gets past the other bones. "out_": so far towards the light it is asked.
float past(vec3 p, float out_) {
  if (uOwnSun <= 0.0) return 1.0;
  vec3 q = (uRuinSun * vec4(p + uLamp * out_, 1.0)).xyz * 0.5 + 0.5;
  if (any(greaterThan(abs(q - 0.5), vec3(0.497)))) return 1.0;
  float sun = 0.0;
  for (int i = 0; i < 9; i++) { float a = float(i) * 2.399963, r = sqrt((float(i) + 0.3) / 9.0) * 0.52; sun += step(q.z, textureLod(uRuinMap, q.xy + vec2(cos(a), sin(a)) * r / uRuinReal.xy, 0.0).r); }
  return mix(1.0, sun / 9.0, uOwnSun);
}
void main() {
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal), N = G; float over = vLie.y, thin = vLie.z, open = vHow.x;
  vec3 dx = dFdx(vPos), dy = dFdy(vPos), ox = dFdx(vSkin), oy = dFdy(vSkin), c; vec2 at = vSkin.xy, sx = ox.xy, sy = oy.xy;
  float shut = 0.0;
  if (vWhat == 1) {
    // Iron that was wrought a hundred years ago: more rust than iron.
    vec4 a = textureGrad(uShell, at * 0.9, sx * 0.9, sy * 0.9); c = mix(vec3(0.085, 0.052, 0.040), vec3(0.215, 0.112, 0.062), smoothstep(0.4, 0.8, a.w)) * (0.55 + 0.6 * a.z); thin = 0.0;
  } else if (vWhat == 2) {
    float twist = 0.5 + 0.5 * sin(vSkin.x * 42.0 + vSkin.y * 9.0); c = mix(vec3(0.20, 0.155, 0.105), vec3(0.46, 0.385, 0.285), mix(0.6, twist, smoothstep(26.0, 8.0, dist))); thin = 0.0;
  } else {
    // (Asked for with the steps worked out before: within a question no card has to know them.)
    bool body = vWhat >= 3; vec4 a, b; vec2 at2 = at, sx2 = sx, sy2 = sy; float other = 0.0;
    if (body) {
      // Laid on from the two sides it faces most. Which way that is in its own space follows from how the picture's own steps lie there.
      vec3 n = cross(dx, dy); float q = 1.0 / max(dot(n, n), 1e-20); vec3 own = abs(ox * (dot(G, cross(dy, n)) * q) + oy * (dot(G, cross(n, dx)) * q) + cross(ox, oy) * (dot(G, n) * q));
      own = own / max(own.x + own.y + own.z, 1e-6) + vec3(0.02, 0.01, 0.0); vec3 k = own.x > own.y ? own.x > own.z ? vec3(0.0, own.y > own.z ? 1.0 : 2.0, 0.0) : vec3(2.0, 0.0, 0.0) : own.y > own.z ? vec3(1.0, own.x > own.z ? 0.0 : 2.0, 0.0) : vec3(2.0, 1.0, 0.0);
      float w1 = k.x < 0.5 ? own.x : k.x < 1.5 ? own.y : own.z, w2 = k.y < 0.5 ? own.x : k.y < 1.5 ? own.y : own.z; other = smoothstep(0.0, 1.0, 0.5 - (w1 - w2) * 3.2);
      // (0: from its side, 1: from above, 2: from its end.)
      at = k.x < 0.5 ? vSkin.zy : k.x < 1.5 ? vSkin.zx : vSkin.xy; sx = k.x < 0.5 ? ox.zy : k.x < 1.5 ? ox.zx : ox.xy; sy = k.x < 0.5 ? oy.zy : k.x < 1.5 ? oy.zx : oy.xy;
      at2 = k.y < 0.5 ? vSkin.zy : k.y < 1.5 ? vSkin.zx : vSkin.xy; sx2 = k.y < 0.5 ? ox.zy : k.y < 1.5 ? ox.zx : ox.xy; sy2 = k.y < 0.5 ? oy.zy : k.y < 1.5 ? oy.zx : oy.xy;
      // (Its left side is not the mirror image of its right one.)
      float left_ = vSkin.x < 0.0 ? 23.7 : 0.0; at += vHow.z * 61.0 + (k.x < 0.5 ? left_ : 0.0); at2 += vHow.z * 61.0 + (k.y < 0.5 ? left_ : 0.0);
      const float U = ${f(1 / SHELL[0])}, W = ${f(1 / SHELL[1])}; a = textureGrad(uShell, at * U, sx * U, sy * U); b = textureGrad(uShell, at * W + 0.31, sx * W, sy * W);
      // (The slopes of the second lie otherwise in the picture; where both count they are halfway to nothing anyway.)
      if (other > 0.01) { a = mix(a, textureGrad(uShell, at2 * U, sx2 * U, sy2 * U), other); b = mix(b, textureGrad(uShell, at2 * W + 0.31, sx2 * W, sy2 * W), other); }
    } else { const vec2 U = vec2(${f(1 / NEAR[0])}, ${f(1 / NEAR[1])}), W = vec2(${f(1 / WIDE[0])}, ${f(1 / WIDE[1])}); a = textureGrad(uOutside, at * U, sx * U, sy * U); b = textureGrad(uOutside, at * W + 0.31, sx * W, sy * W); }
    float close = 1.0 - smoothstep(60.0, 220.0, dist), porous = vHow.y; vec2 push = ((b.xy - 0.498) * 1.6 + (a.xy - 0.498) * 1.8 * close) * (1.0 - other); float deep = min(1.0, mix(1.0, a.z * 1.36, close)) * min(1.0, b.z * 1.31);
    float tone = (a.w - 0.62) * 1.5 + (b.w - 0.62) * 2.0 + (vHow.z - 0.5) * 0.30;
    // Three ages of it: grey where the wind gets at it, bleached where the sun does, honey where neither has been for long.
    c = mix(vec3(0.575, 0.546, 0.490), vec3(0.795, 0.755, 0.680), smoothstep(-0.34, 0.16, tone + 0.18 * G.y));
    c = mix(c, vec3(0.720, 0.650, 0.540), 0.45 * smoothstep(0.15, -0.85, G.y + tone * 1.4) * (0.4 + 0.6 * open));
    // Where it comes out of the sand it has taken on its colour, as high as the sand once lay.
    float line = over - 1.7 - 7.0 * (b.w - 0.62) - 2.0 * (a.w - 0.62); c = mix(c, vec3(0.600, 0.468, 0.325), 0.66 * smoothstep(1.9, -1.6, line));
    if (porous > 0.02) {
      vec2 k1 = vec2(${f(1 / COMB)}), k2 = vec2(${f(1 / COMB / 3.4)}); vec4 k = textureGrad(uInside, at * k1, sx * k1, sy * k1), m = textureGrad(uInside, at * k2 + 0.4, sx * k2, sy * k2); float shows = smoothstep(0.42, 0.78, porous + 1.1 * (0.62 - b.w) + 0.5 * (0.62 - a.w));
      c = mix(c, c * mix(vec3(0.50, 0.42, 0.34), vec3(1.0, 0.97, 0.92), clamp(k.w * 1.1 + (m.w - 0.45) * 0.7 + 0.08, 0.0, 1.0)), shows); push = mix(push, ((k.xy - 0.498) * 1.3 + (m.xy - 0.498) * 1.2) * (1.0 - other), shows); deep = mix(deep, min(1.0, k.z * 0.6 + 0.52), shows);
    }
    if (vWhat == 4) {
      // Somebody has scratched a whale into it, as if one could see through its skin: its back, its belly, its fluke, and four of its ribs.
      vec2 p = vec2(vSkin.z, dot(vSkin.xy, vec2(0.77, 0.64)) + 0.04) / 0.36, b0 = vec2(0.34 - 0.42 * (p.x + 0.25) * (p.x + 0.25), -0.22 + 0.36 * (p.x + 0.2) * (p.x + 0.2)); float in_ = 9.0 * max(0.0, abs(p.x + 0.2) - 0.75), line_ = min(abs(p.y - b0.x), abs(p.y - b0.y)) + in_;
      vec2 q = vec2(p.x - 0.55, abs(p.y - 0.03)), way = vec2(0.84, 0.54); line_ = min(line_, length(q - way * clamp(dot(q, way), 0.0, 0.46)));
      line_ = min(line_, abs(fract((p.x + 0.45) / 0.2) - 0.5) * 0.2 + 9.0 * max(0.0, abs(p.x + 0.05) - 0.40) + 9.0 * max(0.0, max(p.y - b0.x + 0.07, b0.y + 0.07 - p.y)));
      deep *= mix(1.0, 0.40, smoothstep(0.040, 0.016, line_) * smoothstep(0.1, 0.4, G.y));
    }
    shut = clamp((0.86 - deep) * 1.7, 0.0, 1.0); c *= mix(vec3(1.0), vec3(0.42, 0.335, 0.255), shut * 0.80);
    // The ways along the grain and across it, as they lie on the surface here.
    vec3 q = cross(dy, G), r = cross(G, dx), T = q * sx.x + r * sy.x, B = q * sx.y + r * sy.y; float l = max(dot(T, T), dot(B, B));
    if (l > 1e-12) N = normalize(G - (T * push.x + B * push.y) * inversesqrt(l) * uFine);
    // Sand lies on whatever is level, and blows about its foot.
    float lies = smoothstep(0.86, 1.0, G.y + (0.72 - a.z) * 0.5 + (b.w - 0.62) * 1.1) * smoothstep(0.62, 0.90, G.y) + smoothstep(0.26, 0.0, over + (a.w - 0.62) * 1.0);
    c = mix(c, SAND * vec3(1.06, 1.05, 1.04) * (0.9 + 0.35 * (a.w - 0.62)), clamp(lies, 0.0, 1.0) * 0.92); shut *= 1.0 - clamp(lies, 0.0, 1.0);
  }
  float dune = reaches(vPos) * vLie.x, turned = dot(G, uLamp), sun = dune * smoothstep(-0.03, 0.10, turned); 
  // (What returns in several places stands on a line of its own, or a compiler on Windows gives up: see docs/decisions.md, "What it was".)
  if (sun > 0.0) { float own = shaded(vPos); vec3 p = vPos + G * 0.32; float others = past(p, 0.42 + 0.5 * (1.0 - max(turned, 0.0))); sun *= own * others; }
  vec3 light = uSunLight * sun * rough(N, V) * (1.0 - 0.5 * shut) + around(N, open * (1.0 - 0.55 * shut)) + torch(vPos, N);
  // Through a thin edge it glows, wherever nothing else stands in the light behind it.
  if (thin > 0.02 && dune > 0.0) { float behind = smoothstep(0.25, -0.65, turned) * thin; if (behind > 0.01) { float others = past(vPos, 2.4); light += uSunLight * vec3(0.95, 0.66, 0.42) * 0.17 * behind * dune * others * (1.0 - 0.7 * shut); } }
  // (What has been polished by blown sand shines a little.)
  { vec3 H = normalize(uLamp + V); light += uSunLight * sun * (vWhat == 0 || vWhat >= 3 ? 0.07 : 0.03) * pow(max(dot(N, H), 0.0), 22.0) * (1.0 - shut); }
  oColour = vec4(strewn(through(c * light, vPos, V, dist)), 1.0);
}
`;

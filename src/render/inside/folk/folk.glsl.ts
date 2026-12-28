// How the people inside are drawn: where each point of their clothes is, how the folds deepen where there is more cloth than room for it, and how wool,
// leather, brass and glass look in the light of a room. That light comes as a probe for the place somebody stands at (probe.glsl.ts), low and high up; what an
// arm or a hood keeps away from what is under it is worked out here, from the limbs. One shader for all of them, and one for their shade on the floor.
import { PROBE_GLSL } from "../probe.glsl";
import { AT_CLOAK, AT_DYES, AT_JOINTS, AT_LIGHT, AT_LIMBS, AT_ROUND, AT_SKIRT, AT_TAIL, AT_WIDE, CLOAK, CLOAK_COLS, CLOAK_ROWS, CLOAK_WIDE, LIMBS, SKIRT, SKIRT_COLS, SKIRT_ROWS, SKIRT_WIDE, TAIL, TAIL_COLS, TAIL_ROWS, TAIL_WIDE } from "./form";
import * as M from "./sew";
import { CLOTH, GRAIN, HIDE, STEEP, THREADS } from "./weave";

const f = (v: number): string => v.toFixed(5);
/** What the shaders are told of each figure: a row of numbers. */
const TOLD = /* glsl */`
precision highp float; precision highp int; precision highp sampler2DArray;
uniform highp sampler2D uTold;
vec4 told(int k, int row) { return texelFetch(uTold, ivec2(k, row), 0); }
`;
/** What the limbs keep away from a place `p` that looks to `n`: x the light from all sides, y and z what comes along two ways (as far as each is one); w: how close the next one is, 1 where it touches. */
export const hiddenGlsl = (LIMBS: number, AT_LIMBS: number): string => /* glsl */`
vec4 hidden(vec3 p, vec3 n, vec3 day, vec3 lamp, int row, float least) {
  vec4 left = vec4(1.0, 1.0, 1.0, 0.0); float kd = length(day), kl = length(lamp); vec3 wd = day / max(kd, 1e-4), wl = lamp / max(kl, 1e-4);
  for (int i = 0; i < ${LIMBS}; i++) {
    vec4 a = told(${AT_LIMBS} + 2 * i, row), b = told(${AT_LIMBS + 1} + 2 * i, row); vec3 q = a.xyz - p, e = b.xyz - a.xyz; float ee = max(dot(e, e), 1e-5), qe = dot(q, e), t = clamp(-qe / ee, 0.0, 1.0);
    vec3 v = q + e * t; float d2 = max(dot(v, v), 1e-5), d = sqrt(d2), r = mix(a.w, b.w, t); left.x *= 1.0 - 0.85 * clamp(dot(n, v) / d * 1.15 - 0.05, 0.0, 1.0) * min(1.0, r * r / d2); left.w = max(left.w, exp(-max(d - r, 0.0) * 8.0));
    // Soft, as from a wide window: the narrower the light, the harder.
    float el = dot(e, wd), s = clamp((el * dot(q, wd) - qe) / max(ee - el * el, 1e-5), 0.0, 1.0); v = q + e * s; float far = dot(v, wd), soft = 0.05 + (0.75 - 0.4 * kd) * far; if (far > least) left.y *= 1.0 - 0.9 * (1.0 - smoothstep(-soft, soft, length(v - wd * far) - mix(a.w, b.w, s) * 0.85));
    el = dot(e, wl); s = clamp((el * dot(q, wl) - qe) / max(ee - el * el, 1e-5), 0.0, 1.0); v = q + e * s; far = dot(v, wl); soft = 0.05 + (0.65 - 0.4 * kl) * far; if (far > least) left.z *= 1.0 - 0.9 * (1.0 - smoothstep(-soft, soft, length(v - wl * far) - mix(a.w, b.w, s) * 0.85));
  }
  return left;
}
`;
const HIDDEN = hiddenGlsl(LIMBS, AT_LIMBS);

/** Of the limbs the thighs, and after them the shins (see SOLID in index.ts; the head comes first). */
const LEGS = 10;

export const folkVertex = (sunlit: string): string => TOLD + PROBE_GLSL + HIDDEN + /* glsl */`
uniform sampler2DArray uWeave; uniform vec3 uSunAt, uSunTint_, uEyeAt;
in vec4 aNormal, aHow, aMore, aLook; in vec2 aOn, aFold;
out vec3 vPos, vNormal, vAt, vDay, vDayWay, vLamp, vLampWay; out vec2 vOn; out vec3 vFold; /* where in the picture of folds, and how deep they are (m) */ out vec4 vLook; /* light that gets there, wear, metres from a hem, light of the sun */ out vec2 vSeen; /* what the limbs leave of both ways */
flat out ivec4 vPart; /* what it is made of, its dye, whose it is, which square of folds */ flat out vec3 vDye; flat out vec4 vBorder;
${sunlit}
// A smooth sheet through a net of points (a B-spline): the place, and which way it runs along and down.
vec3 sheet(int at, ivec2 size, int wide, vec2 p, int row, out vec3 along, out vec3 down) {
  p = clamp(p, vec2(0.0), vec2(size)); ivec2 i = min(ivec2(p + 0.5), size); vec2 f = p - vec2(i);
  vec3 u = vec3(0.5 * (0.5 - f.x) * (0.5 - f.x), 0.75 - f.x * f.x, 0.5 * (0.5 + f.x) * (0.5 + f.x)), v = vec3(0.5 * (0.5 - f.y) * (0.5 - f.y), 0.75 - f.y * f.y, 0.5 * (0.5 + f.y) * (0.5 + f.y)), du = vec3(f.x - 0.5, -2.0 * f.x, f.x + 0.5), dv = vec3(f.y - 0.5, -2.0 * f.y, f.y + 0.5), s = vec3(0.0);
  along = down = vec3(0.0);
  for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) { vec3 q = told(at + (i.y + r) * wide + i.x + c, row).xyz; s += q * u[c] * v[r]; along += q * du[c] * v[r]; down += q * u[c] * dv[r]; }
  return s;
}
/** Out of a leg, if a fold has got into it: from its middle outwards. */
vec3 clearOf(vec3 p, vec3 n, int limb, int row, float k) {
  vec3 a = told(${AT_LIMBS} + 2 * limb, row).xyz, e = told(${AT_LIMBS + 1} + 2 * limb, row).xyz - a, q = p - a; float t = clamp(dot(q, e) / max(dot(e, e), 1e-5), 0.0, 1.0), r = mix(limb < ${LEGS + 2} ? 0.092 : 0.076, limb < ${LEGS + 2} ? 0.076 : 0.062, t) * k;
  q -= e * t; float d = length(q); if (d >= r) return p; float in_ = dot(q, n); q -= n * min(in_, 0.0); vec3 way = normalize(q + n * 0.02), s = p - a - e * t; float b = dot(s, way), c = dot(s, s) - r * r; return p + way * (sqrt(max(b * b - c, 0.0)) - b);
}
void main() {
  int row = int(aMore.x + 0.5), kind = int(aHow.w + 0.5), joint = int(aHow.x + 0.5), dye = kind >> 4; vec4 here = told(0, row), some = told(1, row), d = told(${AT_DYES} + dye, row);
  vPart = ivec4(kind & 15, dye, row, int(aMore.y + 0.5)); vDye = d.rgb; int border = int(d.w + 0.5); vBorder = vec4(told(${AT_DYES} + (border >> 3), row).rgb, float(border & 7)); vOn = aOn; if (vPart.x <= ${M.THIN}) vOn.x += some.z * float(dye + 1) * 3.7;
  float k = here.w, deep = aMore.z / 255.0 * ${f(M.DEEPEST)}, share = aMore.z / 255.0; vec2 lie = aFold; vec3 p, n;
  if (joint >= ${SKIRT}) {
    vec3 along, down; float v = position.y, room, whole;
    if (joint == ${SKIRT}) { p = sheet(${AT_SKIRT}, ivec2(${SKIRT_COLS}, ${SKIRT_ROWS - 1}), ${SKIRT_WIDE}, position.xy, row, along, down); vec4 w = told(${AT_WIDE}, row); v /= ${f(SKIRT_ROWS - 1)}; whole = mix(w.x, w.y, smoothstep(0.0, 0.8, v)) * k; room = mix(0.050, 0.150, smoothstep(0.0, 0.40, v)); lie.x += some.z; }
    else if (joint == ${CLOAK}) { p = sheet(${AT_CLOAK}, ivec2(${CLOAK_COLS - 1}, ${CLOAK_ROWS - 1}), ${CLOAK_WIDE}, position.xy, row, along, down); vec4 w = told(${AT_WIDE + 1}, row); v /= ${f(CLOAK_ROWS - 1)}; whole = mix(w.x, w.y, smoothstep(0.0, 0.6, v)) * k; room = 0.125; }
    else { p = sheet(${AT_TAIL}, ivec2(${TAIL_COLS - 1}, ${TAIL_ROWS - 1}), ${TAIL_WIDE}, position.xy, row, along, down); whole = length(along) * 1.35; room = 0.09; }
    // A wave of cloth that is pushed together to a share of its length is so high. Over a knee it is drawn flat.
    float c = clamp(length(along) / max(whole, 1e-4), 0.30, 1.0); deep = min(0.055, room * c * 0.64 * sqrt(1.0 / c - 0.97)) * share * k;
    along = normalize(along + 1e-6); down = normalize(down + 1e-6); vec3 out_ = normalize(cross(along, down));
    n = normalize(along * aNormal.x + down * aNormal.y + out_ * aNormal.z); float h = deep > 0.0 ? textureLod(uWeave, vec3(lie, aMore.y), 1.5).b - 1.0 : 0.0; p += out_ * deep * h; if (joint == ${SKIRT}) for (int i = ${LEGS}; i < ${LEGS + 4}; i++) p = clearOf(p, out_, i, row, k);
    p += out_ * position.z * k;
  } else {
    int j = ${AT_JOINTS} + joint * 3; vec4 a = told(j, row), b = told(j + 1, row), c = told(j + 2, row);
    if (aHow.z > 0.5) { float w = aHow.z / 255.0; j = ${AT_JOINTS} + int(aHow.y + 0.5) * 3; a = mix(a, told(j, row), w); b = mix(b, told(j + 1, row), w); c = mix(c, told(j + 2, row), w); }
    vec4 q = vec4(position, 1.0); p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = normalize(vec3(dot(a.xyz, aNormal.xyz), dot(b.xyz, aNormal.xyz), dot(c.xyz, aNormal.xyz)) + 1e-6); deep *= k;
  }
  vAt = p; vPos = here.xyz + p; vNormal = n; vFold = vec3(lie, deep);
  // The light down by the floor and up at the head.
  float high = smoothstep(0.15, 1.5, p.y - some.x); vDay = mix(told(${AT_LIGHT}, row).xyz, told(${AT_LIGHT + 4}, row).xyz, high); vDayWay = mix(told(${AT_LIGHT + 1}, row).xyz, told(${AT_LIGHT + 5}, row).xyz, high); vLamp = mix(told(${AT_LIGHT + 2}, row).xyz, told(${AT_LIGHT + 6}, row).xyz, high); vLampWay = mix(told(${AT_LIGHT + 3}, row).xyz, told(${AT_LIGHT + 7}, row).xyz, high);
  vec4 left = hidden(p + n * 0.012, n, vDayWay, vLampWay, row, 0.05); vSeen = left.yz;
  // (Close to the floor a body stands in its own shade.)
  float low = mix(0.62, 1.0, smoothstep(0.0, 0.55, p.y - some.x)), sun = 0.0; vec3 out2 = vPos + n * 0.02; if (uSunAt.y > 0.0) sun = sunlit(out2);
  vLook = vec4(aLook.x * left.x * low, aLook.y, aMore.w / 255.0 * ${f(M.FARTHEST)}, sun);
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
  // (An elbow, or what hangs on a belt, now and then gets a little way through a cloak. Seen from outside that lies nearer than it is, as if it gave way: nothing of it shows. Not at the shoulders, where it goes in under a scarf.)
  if (joint == ${CLOAK} && aNormal.z > 0.0) { vec3 to = normalize(uEyeAt - vPos); vec4 q = projectionMatrix * viewMatrix * vec4(vPos + to * 0.055 * k * smoothstep(0.0, 0.3, dot(n, to)) * smoothstep(${f((CLOAK_ROWS - 1) * 0.18)}, ${f((CLOAK_ROWS - 1) * 0.42)}, position.y), 1.0); gl_Position.z = q.z / q.w * gl_Position.w; }
}
`;

/** Share of the sun that gets past the figure's own limbs. */
export const pastGlsl = (LIMBS: number, AT_LIMBS: number): string => /* glsl */`
float past(vec3 p, vec3 l, int row, float slack, float least) {
  float s = 1.0;
  for (int i = 0; i < ${LIMBS}; i++) {
    vec4 a = told(${AT_LIMBS} + 2 * i, row), b = told(${AT_LIMBS + 1} + 2 * i, row); vec3 q = a.xyz - p, e = b.xyz - a.xyz; float el = dot(e, l), ee = dot(e, e), t = clamp((el * dot(q, l) - dot(q, e)) / max(ee - el * el, 1e-5), 0.0, 1.0); q += e * t; float far = dot(q, l);
    if (far > least) { float soft = 0.008 + 0.012 * far; s = min(s, smoothstep(-soft, soft, length(q - l * far) - mix(a.w, b.w, t) * slack)); }
  }
  return s;
}
`;
const PAST = pastGlsl(LIMBS, AT_LIMBS);
export const ROUND_GLSL = /* glsl */`/** What stands round about, as a polished thing shows it: light where it comes from, a dim wall, a dim floor. */
vec3 room(vec3 r, float sharp) {
  float d = max(dot(r, vDayWay) / max(length(vDayWay), 1e-3), 0.0), l = max(dot(r, vLampWay) / max(length(vLampWay), 1e-3), 0.0), up = smoothstep(-0.35, 0.5, r.y);
  return vDay * (mix(0.35, 0.85, up) + 2.6 * pow(d, mix(3.0, 26.0, sharp)) * vSeen.x) + vLamp * (mix(0.45, 0.75, up) + (1.2 + 3.0 * sharp) * pow(l, mix(3.0, 60.0, sharp)) * vSeen.y);
}
`;
export const folkFragment = (sunlit: string): string => TOLD + PROBE_GLSL + PAST + /* glsl */`
uniform sampler2DArray uWeave; uniform vec3 uSunAt, uSunTint_, uEyeAt; uniform float uCold;
in vec3 vPos, vNormal, vAt, vDay, vDayWay, vLamp, vLampWay; in vec2 vOn; in vec3 vFold; in vec4 vLook; in vec2 vSeen; flat in ivec4 vPart; flat in vec3 vDye; flat in vec4 vBorder;
out vec4 oColour;
${sunlit}
const vec3 DUST = vec3(0.500, 0.410, 0.295);
${ROUND_GLSL}void main() {
  int part = vPart.x; vec3 to = uEyeAt - vPos; float dist = length(to); vec3 V = to / dist; bool inside = !gl_FrontFacing; vec3 G = normalize(vNormal) * (inside ? -1.0 : 1.0), N = G;
  // Which way both pictures lie on the cloth, from how they change over the screen.
  vec3 px = dFdx(vPos), py = dFdy(vPos), cx = cross(py, G), cy = cross(G, px); float det = dot(px, cx); det = abs(det) < 1e-12 ? 1e-12 : det; cx /= det; cy /= det;
  vec2 ox = dFdx(vOn), oy = dFdy(vOn), fx = dFdx(vFold.xy), fy = dFdy(vFold.xy); float we = fwidth(vLook.z) + 0.0006, wo = max(max(abs(ox.x), abs(oy.x)), max(abs(ox.y), abs(oy.y))) + 0.0003; vec3 au = cx * ox.x + cy * oy.x, av = cx * ox.y + cy * oy.y, bu = cx * fx.x + cy * fy.x, bv = cx * fx.y + cy * fy.y;
  bool cloth = part <= ${M.THIN} || part == ${M.BANDAGE}, hide = part == ${M.LEATHER} || part == ${M.SNOUT};
  float open = vLook.x, wear = vLook.y, near = smoothstep(7.0, 1.6, dist), hollow = 1.0, ridge = 0.5;
  vec4 folds = textureGrad(uWeave, vec3(vFold.xy, float(vPart.w)), fx, fy); if (vFold.z > 0.0) {
    vec2 s = (folds.rg * 2.0 - 1.0 + 0.0039) * ${f(STEEP)} * vFold.z; vec3 lean = bu * s.x + bv * s.y; float steep = length(lean); lean *= min(1.0, 1.7 / max(steep, 1e-4)); N = normalize(N - lean * (inside ? -1.0 : 1.0));
    // Down in a fold there is less light, the more so the deeper it is.
    float much = smoothstep(0.0, 0.030, vFold.z); ridge = folds.b; hollow = mix(1.0, smoothstep(-0.12, 0.62, folds.b) * mix(0.55, 1.0, smoothstep(0.35, 0.8, folds.a)), 0.66 * much);
  }
  vec3 colour = vDye; float dull = 0.9, shine = 0.0, metal = 0.0; vec4 t = vec4(0.5);
  if (cloth || part == ${M.GAUZE} || part == ${M.CORD}) {
    float size = part == ${M.THIN} ? ${f(THREADS * 0.62)} : ${f(THREADS)}; vec2 on = vOn;
    if (part == ${M.BANDAGE}) {
      // A long band wound round it: each turn lies on the one below.
      float turn = vOn.y * 30.0 + vOn.x, q = fract(turn), rim = smoothstep(0.0, 0.12, q) * smoothstep(1.0, 0.88, q); on = vec2(vOn.x * 0.30, vOn.y); N = normalize(N + av / max(length(av), 1e-4) * ((0.5 - q) * 0.55 + 0.9 * smoothstep(0.86, 1.0, q)) * smoothstep(9.0, 3.0, dist)); hollow *= mix(0.55, 1.0, rim); wear = 0.5 * smoothstep(0.75, 0.9, q) * smoothstep(1.0, 0.95, q); colour = mix(colour, vec3(dot(colour, vec3(0.3, 0.59, 0.11))) * vec3(1.05, 0.92, 0.76), 0.5) * (0.62 + 0.14 * fract(sin(floor(turn) * 41.3) * 173.1));
      ox.x *= 0.30; oy.x *= 0.30; au /= 0.30;
    }
    t = textureGrad(uWeave, vec3(on / size, ${CLOTH}.0), ox / size, oy / size); float wide = textureLod(uWeave, vec3(vOn / 1.1 + 0.37, ${HIDE}.0), 2.0).a + 0.7 * textureLod(uWeave, vec3(vOn.yx / 0.34 + 0.11, ${HIDE}.0), 2.5).a - 0.83;
    vec2 s = t.rg * 2.0 - 1.0; N = normalize(N - (au / max(length(au), 1e-4) * -s.x + av / max(length(av), 1e-4) * -s.y) * (part == ${M.THIN} ? 0.22 : 0.32) * near);
    // Small creases, from sitting and washing: they run across the great folds.
    vec4 worn = textureGrad(uWeave, vec3(vOn / 0.58 + 0.21, ${HIDE}.0), ox / 0.58 * 2.6 + 0.004, oy / 0.58 * 2.6 + 0.004); vec2 lies2 = worn.rg * 2.0 - 1.0 + 0.0039; if (part <= ${M.THIN}) { N = normalize(N + (au / max(length(au), 1e-4) * lies2.x + av / max(length(av), 1e-4) * lies2.y) * (part == ${M.THIN} ? 0.55 : 0.85) * mix(0.35, 1.0, near)); hollow *= mix(0.80, 1.0, smoothstep(0.30, 0.52, worn.b)); }
    // Dyed by hand: no two threads took it alike, and it came out cloudy.
    float grit = (t.a - 0.47) * mix(0.22, 0.62, near) + wide * 0.34; vec3 pale = vec3(dot(colour, vec3(0.30, 0.59, 0.11)));
    // Woven borders and stripes, in another of the colours.
    float e = vLook.z, style = vBorder.w, w = we, band = 0.0; if (!inside && style > 0.5 && part <= ${M.THIN}) {
      if (style < 1.5) band = smoothstep(-w, w, 0.009 - abs(e - 0.044));
      else if (style < 2.5) band = max(smoothstep(-w, w, 0.017 - abs(e - 0.052)), smoothstep(-w, w, 0.0028 - abs(abs(e - 0.052) - 0.028)));
      else if (style < 3.5) band = smoothstep(-w, w, 0.0032 - abs(abs(e - 0.045) - 0.0125)) + smoothstep(-w, w, 0.0032 - abs(e - 0.045));
      else if (style < 4.5) { float tooth = abs(fract(vOn.x / 0.034) - 0.5) * 2.0, in_ = smoothstep(-w, w, 0.022 - abs(e - 0.054)); band = max(in_ * smoothstep(-0.12, 0.12, tooth - 1.2 * abs(e - 0.054) / 0.022 * 1.0 + 0.05), smoothstep(-w, w, 0.0025 - abs(abs(e - 0.054) - 0.029))); }
      else { float x = fract(vOn.y / 0.021), y = wo / 0.021; band = 0.8 * smoothstep(0.28 + y, 0.28 - y, abs(x - 0.5)) * smoothstep(0.9, 0.3, y); }
      band *= 0.88 * (0.72 + 0.6 * t.b);
    }
    colour = mix(colour, vBorder.rgb, clamp(band, 0.0, 1.0)); colour *= clamp(1.0 + 1.7 * grit, 0.35, 1.9); colour = colour * 0.96 + vec3(0.019, 0.016, 0.013); // (No cloth out here is quite without dust: by lamplight a blue one would be black.)
   
    // The sun has bleached what stands out, and hands and wind have rubbed it; what lies deep has kept its colour.
    colour = mix(colour, mix(colour, pale * 1.5 + 0.03, 0.45), clamp(0.55 * wear + 0.35 * (ridge - 0.4) + 0.25 * smoothstep(0.5, 1.0, G.y), 0.0, 0.8)); hollow *= mix(0.86, 1.0, t.b);
    if (part == ${M.CORD}) { float q = fract(vOn.x * 90.0 + vOn.y * 60.0); colour *= 0.55 + 0.7 * smoothstep(0.0, 0.3, q) * smoothstep(1.0, 0.7, q); }
    if (part == ${M.GAUZE}) { // Dark netting: one sees that somebody is behind it, and nothing of them.
      vec2 g = abs(fract(vOn * 230.0) - 0.5); float mesh = mix(0.35, smoothstep(0.22, 0.42, max(g.x, g.y)), smoothstep(0.0040, 0.0012, wo)); colour = vec3(0.020, 0.016, 0.013) + 0.20 * vDye * mesh; open = max(open, 0.45); }
  } else {
    float size = part == ${M.PLATE} ? 0.16 : ${f(GRAIN)}; t = textureGrad(uWeave, vec3(vOn / size, ${HIDE}.0), ox / size, oy / size); vec2 s = t.rg * 2.0 - 1.0; float grit = t.a - 0.47; vec3 tu = au / max(length(au), 1e-4), tv = av / max(length(av), 1e-4);
    N = normalize(N + (tu * s.x + tv * s.y) * (part == ${M.PLATE} ? 0.20 : part == ${M.BRASS} ? 0.12 : part >= ${M.GLASS} && part != ${M.SNOUT} && part != ${M.WOOD} && part != ${M.CLAY} ? 0.0 : 0.42) * mix(0.5, 1.0, near));
    if (hide) {
      // Leather, darker or redder, rubbed to a paler, smoother skin at its edges.
      colour = mix(vec3(0.105, 0.058, 0.032), vDye * 0.55, 0.32) * clamp(1.0 + 2.0 * grit, 0.35, 2.0); float bare = smoothstep(0.40, 0.95, wear * 0.72 + t.a * 0.55); colour = mix(colour, colour * 2.1 + vec3(0.030, 0.020, 0.012), 0.75 * bare); dull = mix(0.62, 0.42, bare); shine = 0.045;
      if (part == ${M.SNOUT}) { // Sewn: a seam down the middle and one along the edge.
        float seam = min(abs(abs(vOn.x) - 0.0065), abs(vLook.z - 0.0065)), run = abs(abs(vOn.x) - 0.0065) < abs(vLook.z - 0.0065) ? vOn.y : vOn.x + vOn.y, w = wo, stitch = smoothstep(0.0011 + w, 0.0011, seam) * smoothstep(0.30, 0.22, abs(fract(run * 190.0) - 0.5)) * smoothstep(3.6, 1.6, dist); colour = mix(colour, vec3(0.42, 0.34, 0.23), 0.85 * stitch); hollow *= 1.0 - 0.5 * smoothstep(0.0012, 0.0, abs(vOn.x)) * smoothstep(3.5, 1.5, dist); }
    } else if (part == ${M.BRASS} || part == ${M.PLATE} || part == ${M.IRON}) {
      metal = 1.0; bool iron = part == ${M.IRON}; float clean = smoothstep(0.10, 0.95, wear + 1.5 * grit); colour = iron ? mix(vec3(0.035, 0.030, 0.027), vec3(0.16, 0.15, 0.14), clean) : mix(vec3(0.120, 0.075, 0.038), vec3(0.560, 0.375, 0.165), clean); dull = mix(0.62, iron ? 0.45 : 0.34, clean); shine = 1.0;
      if (part == ${M.PLATE}) {
        // Two narrow slits to look through, and rows of small holes to breathe through; round each the metal is bent in a little and dark with age.
        vec2 q = vOn; float side = abs(q.x), eye = max(abs(q.y - 0.002 - 0.10 * (side - 0.034) + 1.6 * (side - 0.034) * (side - 0.034)) - 0.0034, abs(side - 0.034) - 0.0205), w = 0.8 * wo, cut = smoothstep(w, -w, eye); vec2 g = vec2(side - 0.0045 - 0.0045 * mod(floor((q.y + 0.10) / 0.0085), 2.0), q.y + 0.10) / vec2(0.0090, 0.0085), m = (fract(g) - 0.5) * vec2(0.0090, 0.0085), at = (floor(g) + 0.5) * vec2(0.0090, 0.0085); float grid = length(m) - 0.0019, wg = wo, zone = step(length((at - vec2(0.012, 0.028)) / vec2(0.034, 0.019)), 1.0);
        float hole = zone * smoothstep(wg, -wg, grid) * clamp(0.0026 / wg, 0.0, 1.0); colour *= mix(1.0, 0.5, exp(-max(eye, 0.0) * 260.0)) * (1.0 - 0.35 * zone * exp(-max(grid, 0.0) * 700.0)); float line = abs(length(vec2(side - 0.034, (q.y - 0.002) * 1.35)) - 0.031), wl = wo; colour *= 1.0 - 0.45 * smoothstep(0.0009 + wl, 0.0, line) * smoothstep(0.0, 0.004, abs(eye)); dull += 0.12 * grit;
        float gone = max(cut, hole); colour = mix(colour, vec3(0.004), gone); shine *= 1.0 - gone; open *= 1.0 - gone * 0.8;
      }
    } else if (part == ${M.WOOD}) { colour = mix(vec3(0.115, 0.066, 0.034), vDye * 0.4, 0.12) * (0.75 + 0.5 * t.a + 0.35 * sin(vOn.y * 9.0 + 40.0 * (vOn.x + 0.02 * t.a))); shine = 0.03; dull = 0.6; }
    else if (part == ${M.CLAY}) { float ring = sin(vOn.y * 230.0 + 5.0 * t.a); colour = mix(vec3(0.300, 0.150, 0.080), vec3(0.420, 0.290, 0.180), 0.35 + 0.5 * grit + 0.25 * vDye.r) * (1.0 + 0.05 * ring) * clamp(1.0 + 1.1 * grit, 0.5, 1.6); float girdle = smoothstep(0.006, 0.004, abs(abs(vOn.y - 0.245) - 0.014)); colour = mix(colour, vec3(0.060, 0.036, 0.026), 0.55 * girdle); shine = 0.03; dull = 0.72; }
  }
  if (inside) { colour *= 0.75; open *= 0.50; }
  // Dust of the desert: on what faces up, in every hollow, and more and more towards the floor.
  float low = vAt.y - told(1, vPart.z).x; if (part != ${M.GLASS} && part != ${M.GREEN} && part != ${M.GAUZE}) { float lies = clamp(0.62 * smoothstep(0.50, 0.0, low) * (0.35 + 0.9 * t.a) + 0.10 * smoothstep(0.4, 1.0, G.y) + (cloth ? 0.05 : 0.10) * (1.0 - hollow), 0.0, 0.75) * (inside ? 0.4 : 1.0); colour = mix(colour, DUST * (0.70 + 0.5 * t.a), lies); shine *= 1.0 - lies; metal *= 1.0 - 0.8 * lies; }

  // --- Light: day from where it mostly comes, lamps from where they are, both as far as the limbs let them through ---
  float nv = clamp(dot(N, V), 0.03, 1.0), kd = dot(N, vDayWay), kl = dot(N, vLampWay), shade = max(open * hollow, 0.13);
  vec3 Nl = normalize(mix(G, N, 0.80)), soft_ = vec3(cloth ? 0.82 : 1.0), day = shone(Nl, vDay, vDayWay * soft_ * (kd > 0.0 ? vSeen.x : 1.0)), lamp = shone(Nl, vLamp, vLampWay * soft_ * (kl > 0.0 ? vSeen.y : 1.0)), light = (day + lamp) * shade;
  // The sun's own discs. Asked closely only where one begins or ends: between points of the cloth that all lie in it, or all beside it, there is nothing to ask.
  float sun = vLook.w, facing = dot(normalize(mix(G, N, 0.62)), uSunAt), beam = 0.0; vec3 out2 = vPos + G * 0.02; if (sun > 0.002 && sun < 0.998) sun = sunlit(out2); if (sun > 0.002) { sun *= past(vAt + G * 0.018, uSunAt, vPart.z, 0.86, 0.05) * mix(0.55, 1.0, hollow); beam = max(facing, 0.0) * smoothstep(-0.1, 0.12, dot(G, uSunAt)); }
  vec3 bright = uSunTint_ * sun * 0.42; light += bright * beam;
  // (Those of a cold haven wear what the others have thrown away.)
  if (uCold > 0.0) colour = mix(colour, dot(colour, vec3(0.30, 0.56, 0.14)) * vec3(0.80, 0.84, 0.90), uCold * 0.62);
  vec3 c = colour * (1.0 - metal) * light;
  if (cloth || part == ${M.CORD}) {
    // Wool catches the light at its edge; and what hangs single and thin lets some through from behind.
    float fuzz = pow(1.0 - nv, 3.0), thin = part == ${M.THIN} ? 0.30 : 0.10; c += (colour * 0.75 + 0.035) * fuzz * (light * 0.75 + (day + lamp) * open * 0.12) + colour * colour * thin * (max(-kd, 0.0) * vDay + max(-kl, 0.0) * vLamp + bright * max(-facing, 0.0) * 1.6) * open;
  } else {
    vec3 R = reflect(-V, N), H = normalize(uSunAt + V); float edge = pow(1.0 - nv, 5.0), a = max(dull * dull, 0.02), nh = max(dot(N, H), 0.0), q = nh * nh * (a * a - 1.0) + 1.0; vec3 F = mix(vec3(shine), colour, metal); F += (1.0 - F) * edge * (1.0 - dull) * 0.8 * step(0.001, shine);
    c += F * room(R, 1.0 - dull) * mix(0.35, 1.0, shade) * (metal > 0.5 ? 1.0 : 0.8) * smoothstep(0.0, 0.5, open + 0.2) + F * bright * beam * a * a / (3.14159 * q * q) * 1.5;
    if (part == ${M.GLASS} || part == ${M.GREEN}) {
      float fr = 0.05 + 0.95 * edge; vec3 seen = room(R, 0.92); bool green = part == ${M.GREEN}; float rim = smoothstep(0.045, 0.0, vLook.z); // (thicker towards its edge)
      // Smoked glass is nearly black. The green one is deep as water: light that has been inside it comes out again below and at its edge.
      vec3 body = green ? vec3(0.0010, 0.0075, 0.0045) + vec3(0.006, 0.085, 0.044) * (0.10 * smoothstep(0.05, -0.10, vOn.y) + 0.55 * pow(1.0 - nv, 2.2) * smoothstep(0.09, -0.09, vOn.y + 0.5 * vOn.x) + 0.45 * rim * smoothstep(0.10, -0.08, vOn.y)) : vec3(0.014, 0.011, 0.008) + vec3(0.060, 0.034, 0.014) * (0.5 * pow(1.0 - nv, 1.5) + 0.3 * smoothstep(0.02, -0.04, vOn.y));
      vec3 through_ = (vDay * (1.0 + max(-dot(refract(-V, N, 0.66), vDayWay), 0.0)) + vLamp) * open; c = body * through_ * (green ? 2.1 : 1.6) + seen * fr * 0.9 * mix(0.4, 1.0, open) + uSunTint_ * sun * smoothstep(0.9975, 0.9993, dot(R, uSunAt)) * 14.0 * fr;
    }
  }
  oColour = vec4(max(c, 0.0), 1.0);
}
`;

/** Where in the row of a figure its shade finds what it has to know: how high floor and seat are, where the hips are, how far the floor goes on, the light, the limbs and how many. (Friends in the same house have rows of another kind, see visitors.ts.) */
export interface ShadeRows { some: number; wide: number; round: number; light: number; limbs: number; many: number; /** Whoever wears no robe down to the floor still keeps light away with all of their body: so much, right under them. */ soft?: number }
const ROWS: ShadeRows = { some: 1, wide: AT_WIDE, round: AT_ROUND, light: AT_LIGHT, limbs: AT_LIMBS, many: LIMBS };
/** Their shade on the floor and on what they sit on: a cloth laid flat, darker where limbs and robes keep the light away. */
export const shadeVertexOf = (at: ShadeRows): string => TOLD + /* glsl */`
uniform vec3 uSunAt; in vec2 aCorner; in vec2 aWhose; /* which row, and whether it lies on the seat */ out vec3 vAt, vPos; flat out ivec2 vRow; out vec2 vOut; flat out float vReach;
void main() {
  int row = int(aWhose.x + 0.5); vec4 here = told(0, row), some = told(${at.some}, row); bool seat = aWhose.y > 0.5; vRow = ivec2(row, seat ? 1 : 0); vec2 way = normalize(-uSunAt.xz + 1e-5), at = aCorner * (seat ? 0.42 : 1.35) * here.w; float far = seat || uSunAt.y <= 0.02 ? 0.0 : min(1.8 * length(uSunAt.xz) / uSunAt.y, 4.0);
  vReach = 1.35 * here.w; vOut = at; at += way * far * smoothstep(0.0, 1.0, dot(aCorner, way)); vOut = at; vAt = vec3(some.zw * 0.0 + told(${at.wide}, row).zw + at, (seat ? some.y : some.x) + 0.004).xzy; vPos = here.xyz + vAt; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0); gl_Position.z -= 0.0004 * gl_Position.w;
  if (seat && some.y <= some.x + 0.05) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
}
`;
export const shadeFragmentOf = (sunlit: string, at: ShadeRows): string => TOLD + hiddenGlsl(at.many, at.limbs) + pastGlsl(at.many, at.limbs) + /* glsl */`
uniform vec3 uSunAt, uSunTint_, uEyeAt; in vec3 vAt, vPos; flat in ivec2 vRow; in vec2 vOut; flat in float vReach; out vec4 oColour;
${sunlit}
void main() {
  int row = vRow.x; vec3 p = vAt + vec3(0.0, 0.010, 0.0), n = vec3(0.0, 1.0, 0.0), day = told(${at.light}, row).xyz, dw = told(${at.light + 1}, row).xyz, lamp = told(${at.light + 2}, row).xyz, lw = told(${at.light + 3}, row).xyz, one = vec3(0.33);
  float edge = vRow.y == 1 ? smoothstep(0.42, 0.20, length(vOut)) : smoothstep(vReach, vReach * 0.55, length(vOut)); // (It ends where the floor does.)
  float ends = 1.0; if (vRow.y == 0) { float a = turnOf(vOut) * 1.2732395 + 8.0, i = floor(a), reach = mix(told(${at.round} + (int(i) & 7) / 4, row)[int(i) & 3], told(${at.round} + ((int(i) + 1) & 7) / 4, row)[(int(i) + 1) & 3], a - i); ends = smoothstep(reach, reach * 0.7, length(vOut)); } edge *= ends;
  vec4 left = vec4(1.0, 1.0, 1.0, 0.0); if (edge > 0.0) left = mix(left, hidden(p, n, dw, lw, row, -0.02), edge); left.yz = mix(vec2(1.0), left.yz, 0.72);${at.soft ? ` left.x *= 1.0 - ${f(at.soft)} * exp(-dot(vOut, vOut) * 5.5) * edge;` : ""}
  float base = dot(day + lamp, one) + 1e-5, d = dot(day, one) * max(0.12, 1.0 + 1.7 * dw.y * (left.y - 1.0) / (1.0 + 1.7 * max(dw.y, 0.0))), l = dot(lamp, one) * max(0.12, 1.0 + 1.7 * lw.y * (left.z - 1.0) / (1.0 + 1.7 * max(lw.y, 0.0))), after = (d + l) * left.x * (1.0 - 0.90 * pow(left.w, 1.25));
  if (uSunAt.y > 0.02) { float s = past(p, uSunAt, row, 1.05, 0.0), sun = dot(uSunTint_, one) * 0.42 * uSunAt.y; if (s < 0.995 || left.x < 0.99) { vec3 out2 = vPos + vec3(0.0, 0.02, 0.0); float lit = sunlit(out2); sun *= lit; base += sun; after += sun * s; } }
  float dark = clamp(1.0 - after / base, 0.0, 0.94) * ends; if (dark < 0.004) discard; oColour = vec4(vec3(0.0), dark);
}
`;
export const shadeVertex = shadeVertexOf(ROWS), shadeFragment = (sunlit: string): string => shadeFragmentOf(sunlit, ROWS);

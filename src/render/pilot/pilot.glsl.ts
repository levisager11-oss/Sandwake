// How the pilots are drawn: where each point of a body is, and how waxed cloth, leather, wool and brass look in the light of
// the desert. One shader for everything: near and far, and for the shade each of them throws on the sand.
import { LIT_GLSL } from "../rocks/lit.glsl";
import { PLACE_GLSL } from "../scatter/lit.glsl";
import * as M from "./cut";
import { AT_JOINTS, AT_LIMBS, LEG_LIMBS as SKIRTED, AT_SKIRT, AT_TAIL, COLS, LIMBS, ROWS, SKIRT, SKIRT_WIDE, TAIL, TAIL_COLS, TAIL_ROWS, TAIL_WIDE } from "./form";
import { SPREAD } from "./sheet";

/** What the shader is told of each pilot: a row of numbers. */
export const TOLD = /* glsl */`
uniform highp sampler2D uTold;
vec4 told(int k, int row) { return texelFetch(uTold, ivec2(k, row), 0); }
`;

/** What hangs loose: the skirts and the scarf, as sheets through nets of points, and kept out of the legs. */
export const SHEETS_GLSL = /* glsl */`// A smooth sheet through a net of points (a B-spline): the place, and which way it runs along and down.
vec3 sheet(int at, ivec2 size, int wide, vec2 p, int row, out vec3 along, out vec3 down) {
  p = clamp(p, vec2(0.0), vec2(size) - 1.0);
  ivec2 i = min(ivec2(p + 0.5), size - 1); vec2 f = p - vec2(i);
  vec3 u = vec3(0.5 * (0.5 - f.x) * (0.5 - f.x), 0.75 - f.x * f.x, 0.5 * (0.5 + f.x) * (0.5 + f.x)), v = vec3(0.5 * (0.5 - f.y) * (0.5 - f.y), 0.75 - f.y * f.y, 0.5 * (0.5 + f.y) * (0.5 + f.y));
  vec3 du = vec3(f.x - 0.5, -2.0 * f.x, f.x + 0.5), dv = vec3(f.y - 0.5, -2.0 * f.y, f.y + 0.5), s = vec3(0.0);
  along = down = vec3(0.0);
  for (int r = 0; r < 3; r++) for (int c = 0; c < 3; c++) {
    vec3 q = told(at + (i.y + r) * wide + i.x + c, row).xyz;
    s += q * u[c] * v[r]; along += q * du[c] * v[r]; down += q * u[c] * dv[r];
  }
  return s;
}
/** Out of a leg, if a place on the coat has got into it: from its middle outwards, but never through to the other side. */
vec3 clearOf(vec3 p, vec3 n, int limb, float r0, float r1, int row) {
  vec3 a = told(${AT_LIMBS} + 2 * limb, row).xyz, e = told(${AT_LIMBS + 1} + 2 * limb, row).xyz - a, q = p - a; float t = dot(q, e) / max(dot(e, e), 1e-5); if (t < -0.08 || t > 1.08) return p;
  t = clamp(t, 0.0, 1.0); q -= e * t; float r = mix(r0, r1, t), d = length(q); if (d >= r) return p;
  float out_ = dot(q, n); q -= n * min(out_, 0.0); vec3 way = normalize(q + n * 0.004);
  // (As far along that way as it takes.)
  vec3 s = p - a - e * t; float b = dot(s, way), c = dot(s, s) - r * r; return p + way * (sqrt(max(b * b - c, 0.0)) - b);
}
`;

/** Where a point of the body is by now, seen from the pilot's own place (`p`), and which way it looks (`n`). */
export const BENT_GLSL = /* glsl */`  if (joint >= ${SKIRT}) {
    vec3 along, down; bool tail = joint == ${TAIL};
    p = tail ? sheet(${AT_TAIL}, ivec2(${TAIL_COLS}, ${TAIL_ROWS}), ${TAIL_WIDE}, position.xy, row, along, down) : sheet(${AT_SKIRT} + (joint - ${SKIRT}) * ${SKIRT_WIDE * (ROWS + 2)}, ivec2(${COLS}, ${ROWS}), ${SKIRT_WIDE}, position.xy, row, along, down);
    // (What hangs over the last point goes on the same way.)
    if (tail) p += down * max(position.y - ${TAIL_ROWS - 1}.0, 0.0);
    along = normalize(along + 1e-5); down = normalize(down + 1e-5); n = normalize(cross(along, down)); if (joint == ${SKIRT + 1}) n = -n;
    if (!tail) for (int i = 0; i < 2; i++) { p = clearOf(p, n, ${SKIRTED[1]} + i, 0.104, 0.092, row); p = clearOf(p, n, ${SKIRTED[0]} + i, 0.092, 0.076, row); }
    p += n * position.z; n = normalize(n - (along * aNormal.x + down * aNormal.y) * 1.5);
  } else {
    int k = ${AT_JOINTS} + joint * 3; vec4 a = told(k, row), b = told(k + 1, row), c = told(k + 2, row);
    if (aHow.z > 0.5) { float w = aHow.z / 255.0; k = ${AT_JOINTS} + int(aHow.y + 0.5) * 3; a = mix(a, told(k, row), w); b = mix(b, told(k + 1, row), w); c = mix(c, told(k + 2, row), w); }
    vec4 q = vec4(position, 1.0); p = vec3(dot(a, q), dot(b, q), dot(c, q)); n = vec3(dot(a.xyz, aNormal.xyz), dot(b.xyz, aNormal.xyz), dot(c.xyz, aNormal.xyz));
  }
`;

export const VERTEX = PLACE_GLSL + TOLD + /* glsl */`
in vec4 aNormal, aHow, aLook; in vec2 aOn; in float aRow;
uniform float uTime;
out vec3 vPos, vNormal, vAt;
out vec2 vOn;
out vec4 vLook;           // light from the sky, wear, dust; how high over the sand
flat out ivec2 vPart;     // what it is made of, and whose it is
flat out vec4 vLit;       // sun and sky that reach the pilot; the flare's light; dice
flat out vec3 vDye;

${SHEETS_GLSL}void main() {
  int row = int(aRow + 0.5), part = int(aHow.w + 0.5), joint = int(aHow.x + 0.5);
  vec4 here = told(0, row), more = told(1, row), third = told(2, row);
  vPart = ivec2(part, row); vDye = more.rgb; vOn = aOn;
  vec2 reach = reached(here.xyz);
  // (On a deck or a stair the sand below knows nothing of the light up there.)
  float over = here.y - sandAt(here.xz); reach = mix(reach, vec2(max(reach.x, smoothstep(1.0, 4.0, over)), 1.0), smoothstep(0.6, 1.6, over));
  vLit = vec4(reach * vec2(here.w, 1.0), more.w, third.w);
  vec3 p, n;
  if (part == ${M.GROUND}) {
    // Its shade on the sand: a cloth laid from the feet away from the light (aOn: across, and along).
    vec2 away = -normalize(uLamp.xz + 1e-5); float high = 2.3 * length(uLamp.xz) / max(uLamp.y, 0.05), far = min(high, 11.0) + 0.7, t = aOn.y * aOn.y * 0.6 + aOn.y * 0.4;
    vec2 q = here.xz + third.xy + away * (t * (far + 0.9) - 0.9) + vec2(-away.y, away.x) * aOn.x * (0.95 + 0.25 * t);
    float s = sandAt(q); p = vec3(q.x, over > 0.6 ? here.y : s, q.y);
    vAt = p - here.xyz; vPos = p; vNormal = vec3(0.0, 1.0, 0.0); vLook = vec4(1.0, 0.0, t, far);
    // (Whoever is flown about throws none here: the aircraft does.)
    gl_Position = told(3, row).x > 0.5 && over > 0.7 ? vec4(2.0, 2.0, 2.0, 1.0) : onGround(p);
    return;
  }
${BENT_GLSL}  vAt = p; vPos = here.xyz + p; vNormal = n; vLook = vec4(aLook.xyz, p.y - third.z);
  if (part == ${M.FLAME}) { p += n * 0.006 * sin(uTime * 43.0 + p.y * 90.0); vPos = here.xyz + p; }
  gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

const list = (v: readonly number[]): string => v.map((n) => n.toFixed(4)).join(", ");
/** Colour, and in the last the square of the sheet (its number, and a half more if the scale is doubled). */
const DYES: Record<number, readonly [number, number, number, number]> = {
  [M.COAT]: [0.118, 0.099, 0.070, 0], [M.LEATHER]: [0.072, 0.040, 0.023, 1], [M.BOOT]: [0.092, 0.052, 0.029, 1], [M.GLOVE]: [0.160, 0.112, 0.072, 1], [M.SCARF]: [1, 1, 1, 2], [M.WOOL]: [0.205, 0.172, 0.122, 3], [M.WRAP]: [0.250, 0.210, 0.148, 3],
  [M.BRASS]: [0.520, 0.360, 0.150, 1], [M.GLASS]: [0.020, 0.026, 0.022, 1], [M.SOLE]: [0.060, 0.045, 0.034, 1], [M.STICK]: [0.330, 0.085, 0.055, 1], [M.FLAME]: [1, 0.2, 0.08, 1], [M.HORN]: [0.060, 0.044, 0.032, 1], [M.FLEECE]: [0.330, 0.280, 0.210, 1], [M.CAP]: [0.128, 0.076, 0.044, 1],
};
const KINDS = Object.keys(DYES).length;

/** Colours, the scales of the painted sheet, and the dust out there. */
export const PAINTS_GLSL = /* glsl */`const vec4 DYES[${KINDS}] = vec4[${KINDS}](${Array.from({ length: KINDS }, (_, i) => `vec4(${list(DYES[i])})`).join(", ")});
const float SPREAD[4] = float[4](${list(SPREAD)});
const vec3 DUST = vec3(0.470, 0.385, 0.280);
`;

/** (In a function of its own: what lies on a surface has to know which way it runs.) */
export const LEANED_GLSL = /* glsl */`/** Turns a surface by a painted relief, along the way in which the paint lies on it. */
vec3 leaned(vec3 N, vec2 lean, vec2 uv) {
  vec3 a = dFdx(vPos), b = dFdy(vPos); vec2 s = dFdx(uv), t = dFdy(uv);
  vec3 p = cross(b, N), q = cross(N, a), T = p * s.x + q * t.x, B = p * s.y + q * t.y; float d = max(dot(T, T), dot(B, B));
  return d > 0.0 ? normalize(N + (T * lean.x + B * lean.y) * inversesqrt(d)) : N;
}
`;

/** What a part is made of and how worn it is: `colour`, `dull`, `shine`, `metal`, how much light gets there (`open`), and its surface turned by the painted relief (`N`; `G` is that of the form). It asks for `part`, `inside`, `dist` and for everything the vertices hand on. */
export const CLOTHES_GLSL = /* glsl */`  vec4 dye = DYES[part]; int square = int(dye.w); vec3 colour = dye.rgb;
  // (No dye stays what it was out here: a part of it has gone, and dust has gone into the wool.)
  if (part == ${M.SCARF}) colour = mix(vDye, vec3(dot(vDye, vec3(0.3, 0.59, 0.11))) + 0.02, 0.20) * 0.68;
  vec4 t = texture(uSheet, vec3(vOn / SPREAD[square], float(square)));
  float open = vLook.x, wear = vLook.y, dust = vLook.z, tone = t.z, dull = t.w, shine = 0.04, metal = 0.0; vec2 lean = t.xy * 2.0 - 1.0;
  // From afar its own folds are all one sees of cloth.
  float close = smoothstep(26.0, 7.0, dist);

  if (part == ${M.WRAP}) {
    // A long band wound round the calf: each turn lies on the one below.
    float turn = vOn.y * 27.0 + vOn.x, k = fract(turn), rim = smoothstep(0.0, 0.10, k) * smoothstep(1.0, 0.86, k);
    vec2 on = vec2(vOn.x * 0.36, vOn.y); t = texture(uSheet, vec3(on / 0.2, 3.0)); tone = t.z; lean = t.xy * 2.0 - 1.0; lean.y += 1.1 * (0.5 - k) * close + 1.2 * smoothstep(0.86, 1.0, k); open *= mix(0.55, 1.0, rim); wear = 0.5 * smoothstep(0.75, 0.9, k) * smoothstep(1.0, 0.95, k);
  }
  if (inside) { colour = part == ${M.COAT} ? vec3(0.115, 0.092, 0.066) : colour * 0.8; open *= 0.45; wear = 0.0; }
  if (part != ${M.GLASS} && part != ${M.STICK}) N = leaned(G, -lean * (square == 0 ? 0.80 : part == ${M.FLEECE} ? 1.6 : 0.68) * mix(0.45, 1.0, close), vOn);
  float grit = tone - 0.48;
  colour *= clamp(1.0 + 2.1 * grit, 0.3, 2.2);
  if (part == ${M.COAT}) {
    // The wax is gone where it is rubbed: paler and duller there, dark and a little greasy where it still holds.
    float bare = smoothstep(0.45, 0.95, wear * 0.75 + tone * 0.62 + 0.10 * (1.0 - open));
    colour = mix(colour, vec3(0.270, 0.225, 0.158) * (0.7 + 0.6 * tone), 0.62 * bare); dull = mix(dull, 0.85, bare); shine = 0.045;
  } else if (part == ${M.SCARF} || part == ${M.WOOL} || part == ${M.WRAP} || part == ${M.FLEECE}) {
    colour = mix(colour, colour * 1.25 + 0.03, 0.6 * wear); shine = 0.012;
  } else if (part == ${M.BRASS}) {
    metal = 1.0; dull = mix(0.58, 0.36, wear) + 0.25 * grit; colour = mix(vec3(0.140, 0.090, 0.048), vec3(0.500, 0.350, 0.165), smoothstep(0.15, 0.95, wear + 1.4 * grit)); dust *= 0.5;
  } else if (part == ${M.HORN}) { dull = 0.35; }
  else if (part != ${M.GLASS}) {
    // Leather: rubbed to a paler, smoother skin at its edges.
    float bare = smoothstep(0.40, 0.95, wear * 0.72 + tone * 0.55); colour = mix(colour, colour * 2.0 + vec3(0.035, 0.024, 0.014), 0.75 * bare); dull = mix(dull, 0.40, 0.4 * bare); shine = 0.045;
  }
  // Dust of the desert: in every hollow, on what faces up, and more and more towards the ground.
  if (part != ${M.GLASS}) {
    // (A boot shakes it off with every step: it has some all over.)
    float boot = part == ${M.BOOT} ? 0.25 : 1.0, low = smoothstep(0.55, 0.02, vLook.w), lies = clamp(dust * (0.55 + 1.3 * (0.62 - tone)) + boot * 0.22 * low * low + boot * 0.22 * smoothstep(0.3, 0.95, G.y) * (0.4 + tone) + 0.16 * (1.0 - open), 0.0, 1.0);
    lies *= 1.0 - 0.65 * wear; colour = mix(colour, DUST * (0.72 + 0.5 * tone), 0.80 * lies * lies * (3.0 - 2.0 * lies)); dull = mix(dull, 0.97, lies); shine *= 1.0 - lies; metal *= 1.0 - lies;
  }

`;

export const FRAGMENT = LIT_GLSL + TOLD + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSheet;
uniform float uTime, uSunWide; uniform vec4 uFlares[4]; // where a flare burns, in the scene, and how bright
in vec3 vPos, vNormal, vAt; in vec2 vOn; in vec4 vLook; flat in ivec2 vPart; flat in vec4 vLit; flat in vec3 vDye;
out vec4 oColour;
${PAINTS_GLSL}
/** Share of a light that gets past the pilot's own limbs: from a place on it (or on the sand), towards \`l\`. \`slack\`: so much thinner they are taken, and nearer than \`least\` nothing counts. */
float past(vec3 p, vec3 l, float wide, float slack, float least) {
  // (A boot stands closer round its foot than what stands for that here.)
  float s = 1.0; int all = vPart.x == ${M.BOOT} || vPart.x == ${M.SOLE} ? ${LIMBS - 2} : ${LIMBS};
  for (int i = 0; i < all; i++) {
    vec4 a = told(${AT_LIMBS} + 2 * i, vPart.y), b = told(${AT_LIMBS + 1} + 2 * i, vPart.y); if (a.w <= 0.0) continue;
    vec3 q = a.xyz - p, e = b.xyz - a.xyz;
    float el = dot(e, l), ee = dot(e, e), t = clamp((el * dot(q, l) - dot(q, e)) / max(ee - el * el, 1e-5), 0.0, 1.0);
    q += e * t; float far = dot(q, l); if (far < least) continue;
    float soft = 0.006 + wide * max(far, 0.0), r = mix(a.w, b.w, t) * slack;
    s = min(s, smoothstep(-soft, soft, length(q - l * far) - r));
  }
  return s;
}
${LEANED_GLSL}void main() {
  int part = vPart.x; vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist;
  bool sand = part == ${M.GROUND}, inside = !gl_FrontFacing; vec3 G = normalize(vNormal) * (inside ? -1.0 : 1.0);
  // The sun, or the moon, past the desert and what flies over it, and past the pilot itself. (Asked in one place for all: Windows writes this out wherever it stands.)
  float sun = vLit.x * reaches(vPos) * shaded(vPos), facing = sand ? 1.0 : smoothstep(-0.15, 0.12, dot(G, uLamp)), own = 1.0;
  if (sand || (sun * facing > 0.002 && dist < 90.0)) own = past(sand ? vAt + vec3(0.0, 0.015, 0.0) : vAt + G * 0.018, uLamp, uSunWide, sand ? 1.0 : 0.86, sand ? -0.05 : 0.035);
  if (sand) {
    vec3 at = vAt + vec3(0.0, 0.015, 0.0);
    float gone = 1.0 - own, edge = smoothstep(1.0, 0.85, abs(vOn.x)) * smoothstep(1.0, 0.80, vOn.y) * smoothstep(0.0, 0.06, vOn.y);
    vec3 light = uSunLight * max(uLamp.y, 0.0) * 0.85 * sun, sky = max(uSky0 + uSkyY, 0.0) * 0.40; float share = dot(light, vec3(1.0)) / max(dot(light + sky, vec3(1.0)), 1e-6);
    // Close round the boots, and under somebody who sits or lies, hardly any sky is seen either.
    float near = 0.0;
    for (int i = 0; i < ${LIMBS}; i++) {
      vec4 a = told(${AT_LIMBS} + 2 * i, vPart.y), b = told(${AT_LIMBS + 1} + 2 * i, vPart.y); if (a.w <= 0.0) continue;
      vec3 q = at - a.xyz, e = b.xyz - a.xyz; float d = max(length(q - e * clamp(dot(q, e) / max(dot(e, e), 1e-5), 0.0, 1.0)) - mix(a.w, b.w, 0.5) * 0.8, 0.0);
      near = max(near, 0.72 * exp(-d * 15.0));
    }
    float dark = max(gone * share * step(0.012, uLamp.y), near) * edge * smoothstep(420.0, 260.0, dist); if (dark < 0.004) discard;
    oColour = vec4(airLight(-V) * (1.0 - left(vPos, dist)) * dark, dark); return;
  }
  if (part == ${M.FLAME}) { oColour = vec4(vec3(1.0, 0.36, 0.20) * vLit.z * 26.0, 1.0); return; }
  vec3 N = G;
${CLOTHES_GLSL}  // --- Light ---
  float nl = dot(N, uLamp); sun *= own * facing;
  vec3 light = uSunLight * sun, H = normalize(uLamp + V), R = reflect(-V, N); float nv = clamp(dot(N, V), 0.03, 1.0), a = max(dull * dull, 0.03), nh = max(dot(N, H), 0.0), q = nh * nh * (a * a - 1.0) + 1.0;
  float glint = a * a / (3.14159 * q * q) * 0.25 / mix(max(nl, 0.05) * nv, 1.0, 0.35 + 0.5 * a), rim = pow(1.0 - nv, 5.0);
  open *= mix(0.68, 1.0, smoothstep(-0.15, 0.9, vLook.w)); // (a body stands in its own light from below)
  vec3 sky = around(N, open) * vLit.y, all = colour * (1.0 - metal) * (light * rough(N, V) + sky);
  vec3 seen = R.y > 0.0 ? airLight(normalize(vec3(R.x, max(R.y, 0.02), R.z))) : uBounce * 0.9;
  vec3 F = mix(vec3(shine), colour, metal); F += (1.0 - F) * rim * (1.0 - dull) * 0.7;
  all += F * light * max(nl, 0.0) * glint * 3.14159 + F * mix(around(R, open), seen * open, (1.0 - dull) * (1.0 - dull)) * vLit.y;
  if (part == ${M.SCARF} || part == ${M.FLEECE}) {
    // Wool catches the light at its edge, and lets some through where it hangs single.
    float fuzz = pow(1.0 - nv, 2.5); all += colour * fuzz * (0.45 * sky + 0.35 * light * (0.4 + 0.6 * max(dot(-V, uLamp), 0.0)));
    all += colour * colour * uSunLight * vLit.x * own * 0.22 * max(-nl, 0.0) * open;
  }
  if (part == ${M.GLASS}) {
    // Dark glass: the sky and the desert stand in it, and the sun as a hard spark.
    float f = 0.055 + 0.945 * pow(1.0 - nv, 5.0); vec3 mirror = R.y > -0.02 ? airLight(normalize(vec3(R.x, max(R.y, 0.0) + 0.01, R.z))) : uBounce * 1.1 * (0.7 + 0.3 * smoothstep(-0.6, 0.0, R.y));
    all = colour * (light * max(nl, 0.0) + sky) + mirror * f * 1.25 * vLit.y + uSunLight * sun * smoothstep(0.9990, 0.9997, dot(R, uLamp)) * 60.0 * f;
  }
  // A burning flare: red light, on whoever holds it and on whoever stands near. The nearest one throws shadows.
  vec4 nearest = vec4(0.0); float most = 0.0;
  for (int i = 0; i < 4; i++) { vec3 l = uFlares[i].xyz - vPos; float much = uFlares[i].w / (0.12 + dot(l, l)); if (much > most) { most = much; nearest = uFlares[i]; } }
  if (most > 0.0005) {
    vec3 l = nearest.xyz - vPos; float d2 = dot(l, l); l *= inversesqrt(max(d2, 1e-4));
    float n = dot(N, l), s = d2 < 9.0 && n > 0.0 ? past(vAt + G * 0.02, l, 0.05, 0.8, 0.04) : 1.0;
    all += (colour * (max(n, 0.0) * s * 0.9 + 0.10 * open) + (F * 1.6 * pow(max(dot(N, normalize(l + V)), 0.0), 2.0 / (a + 0.02)) * s)) * vec3(1.0, 0.150, 0.070) * most;
  }
  oColour = vec4(through(all, vPos, V, dist), 1.0);
}
`;

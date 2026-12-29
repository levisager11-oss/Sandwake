// What is special about the casting hall of the ironworks for whoever draws it: where the sun falls through its smoke holes and its window, the river of iron that flows, cools and grows white with every breath of the bellows, and the smoke that glows round it.
import { TURN_GLSL } from "../sure.glsl";
import { BED, BRIDGE, FURNACE, HALL, HOLES, LAND, LOOKOUT, PILLARS, RIVER, roofAt, SLAB, STAIR } from "../../inside/iron/hall";
import { GEAR, LUNG } from "../../inside/iron/bellows";
import { WAY } from "../../inside/iron/chain";
import { CHAIN, LUNGS, WHEEL } from "../../inside/iron/hall";
import { CAST, COALS, CRACK, CRUST, LAVA, LINKS, MELT, WASHED } from "../../inside/iron/kit";
import { outOf } from "../../inside/iron/shafts";
import { f, PLAIN_SUN, type Look } from "./room.glsl";
import { Vector4 } from "three";

const out = HOLES.map((_, i) => outOf(i));
const V = (...v: number[]): string => `vec${v.length}(${v.map(f).join(", ")})`, list = (type: string, all: string[]): string => `${type}[${all.length}](${all.join(", ")})`;
const SUN = /* glsl */`
const vec4 HOLE[${HOLES.length}] = ${list("vec4", HOLES.map(([x, z, r]) => V(x, roofAt(x), z, r)))}; const vec2 OUT_[${HOLES.length}] = ${list("vec2", out.map((n) => V(...n)))};
/** How near a place in the roof lies to the next smoke hole: distance to its middle, and how large that is. */
vec2 hole(vec3 q) { vec2 best = vec2(9.0, 0.0); for (int i = 0; i < ${HOLES.length}; i++) { float d = distance(q, HOLE[i].xyz); if (d - HOLE[i].w < best.x - best.y) best = vec2(d, HOLE[i].w); } return best; }
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0; float lit = 0.0;
  for (int i = 0; i < ${HOLES.length}; i++) { vec3 n = vec3(OUT_[i], 0.0); float o = dot(uSunAt, n); if (o < 0.05) continue; float t = dot(HOLE[i].xyz - p, n) / o; if (t < 0.05) continue; float d = distance(p + uSunAt * t, HOLE[i].xyz), soft = 0.012 + 0.0062 * t; lit = max(lit, smoothstep(HOLE[i].w + soft, HOLE[i].w - soft, d) * smoothstep(0.05, 0.25, o) * 0.60 * exp(-0.045 * t)); } // (Smoke takes some of it on its way.)
  // Or through the window beside the gate: near and far edge of it.
  if (uSunAt.z > 0.02 && p.z < ${f(HALL.front)}) { float t0 = (${f(HALL.front)} - p.z) / uSunAt.z, t1 = (${f(HALL.front + 2)} - p.z) / uSunAt.z; vec2 x = p.x + uSunAt.x * vec2(t0, t1) - ${f(LOOKOUT.x)}, y = p.y + uSunAt.y * vec2(t0, t1) - ${f(LAND.y + LOOKOUT.sill)}, top = vec2(${f(LOOKOUT.high - 0.77)}) + 0.77 * sqrt(max(vec2(0.0), 1.0 - x * x / ${f(LOOKOUT.half ** 2)})); float e = 0.03 + 0.005 * t1; vec2 in_ = smoothstep(${f(LOOKOUT.half)} + e, ${f(LOOKOUT.half)} - e, abs(x)) * smoothstep(-e, e, y) * smoothstep(top + e, top - e, y); lit = max(lit, 0.42 * in_.x * in_.y); }
  if (lit > 0.0) {
    // The pillars stand in its way, and the landing.
    for (int i = -1; i <= 1; i += 2) { float X = float(i) * ${f(PILLARS.x)}, t = abs(uSunAt.x) > 1e-3 ? (X - p.x) / uSunAt.x : -1.0; if (t < 0.02 || abs(X - p.x) < ${f(PILLARS.half + 0.05)}) continue; vec3 q = p + uSunAt * t; float k = (q.z - ${f(PILLARS.z[3])}) / 5.0; if (q.y < ${f(PILLARS.high)} && k > -0.3 && k < 3.3 && abs(fract(k + 0.5) - 0.5) * 5.0 < ${f(PILLARS.half + 0.02)}) lit = 0.0; }
    if (p.y < ${f(LAND.y - 0.05)} && p.z > ${f(LAND.z + 0.1)} && p.x < ${f(STAIR.x)}) lit = 0.0;
  }
  return lit;
}
`;
const HEAD = /* glsl */`
const vec4 FIRES[4] = ${list("vec4", [V(FURNACE.x, 1.7, -10.4, 11), V(FURNACE.x, 0.7, -5.6, 8), V(-0.8, 0.4, -0.6, 9), V(0, 0.3, 6.8, 10)])}; // where most of the light comes from, and how much
uniform float uFlare; // how bright all fire is just now, against what it is by itself (1)
float riverAt(float z) { return ${f(FURNACE.x)} - ${f(FURNACE.x - BRIDGE.x)} * smoothstep(-6.05, ${f(BRIDGE.z)}, z) - ${f(BRIDGE.x)} * smoothstep(${f(BRIDGE.z)}, ${f(RIVER.end - 0.1)}, z); }
float chance(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float cloud(vec2 p) { vec2 i = floor(p), q = fract(p); q = q * q * (3.0 - 2.0 * q); return mix(mix(chance(i), chance(i + vec2(1.0, 0.0)), q.x), mix(chance(i + vec2(0.0, 1.0)), chance(i + vec2(1.0, 1.0)), q.x), q.y); }
float clouds(vec2 p) { return cloud(p) * 0.55 + cloud(p * 2.13 + 7.1) * 0.29 + cloud(p * 4.41 + 3.7) * 0.16; }
/** The colour of iron that is so hot: 0.3 a dull red, 0.6 orange, 1 nearly white. */
vec3 heat(float t) { t = clamp(t, 0.0, 1.5); float a = t * t, b = a * a; return vec3(10.5 * a * (0.25 + 0.75 * t), 5.6 * b, 2.2 * b * b); }
/** Smoke that glows round a light at q: how much of it one looks through on the way \`v\` from the eye, \`far\` metres long. */
float glowing(vec3 q, float r, vec3 v, float far) { vec3 o = q - uEyeAt; float b = dot(o, v), h = sqrt(max(dot(o, o) - b * b, 0.0) + r * r); float a = far - b; return (a * inversesqrt(a * a + h * h) + b * inversesqrt(b * b + h * h)) / (h * h); }
`;
/** Daylight in the smoke: a slanting shaft under every hole, as wide as the sun sees that hole. What one looks through of each is worked out, not guessed: thin at its edge, and only as far as one sees. In it hang threads, as long as the light, and clouds that drift through; the farther down, the less is left of it,
 * and it ends on what it falls on (`uShaft`, inside/iron/shafts.ts: from where on some of it is lost, where that ends, how much is left then, how far that goes). */
const SHAFTS = /* glsl */`
uniform vec4 uShaft[${HOLES.length}], uFrom[${HOLES.length}], uFlat[${HOLES.length}]; // what is the same for the whole picture is worked out once (inside/iron/shafts.ts, seenFrom): where the eye is, moved along the light into the plane of the hole, and how far that was; the way across that plane, and how much of the light comes through the hole at all
vec3 shafts(vec3 d, float far) {
  if (uSunAt.y <= 0.01) return vec3(0.0); float all = 0.0, most = 0.0; vec3 at = vec3(0.0); int which = 0;
  for (int i = 0; i < ${HOLES.length}; i++) {
    // (Everything is seen from the hole: moved along the light into its plane.)
    vec4 a = uFrom[i], n = uFlat[i]; float dn = dot(d, n.xyz), R = HOLE[i].w * HOLE[i].w * 1.12; vec3 b = d - uSunAt * dn; float A = max(dot(b, b), 1e-4), B = dot(a.xyz, b), C = dot(a.xyz, a.xyz), D = B * B - A * (C - R); if (D <= 0.0 || n.w <= 0.0) continue; D = sqrt(D);
    vec4 S = uShaft[i]; float e = abs(dn) < 1e-3 ? 1e-3 : dn, u0 = -a.w / e, u1 = -(a.w + S.w) / e, t0 = max(max((-B - D) / A, 0.0), min(u0, u1)), t1 = min(min((-B + D) / A, far), max(u0, u1)), l = t1 - t0; if (l <= 0.0) continue;
    float mid = 0.5 * (t0 + t1), s = -(a.w + mid * dn), body = max(l * (1.0 - (C + mid * (2.0 * B + A * mid)) / R) - A * l * l * l / (12.0 * R), 0.0) * exp(-0.075 * s) * mix(1.0, S.z, smoothstep(S.x, S.y, s)) * n.w;
    all += body; if (body > most) { most = body; which = i; at = vec3(0.0, s, float(i) * 7.3); }
  }
  if (all <= 0.0) return vec3(0.0);
  // (Where two of them cross one sees the threads of the brighter one.)
  { vec3 across = cross(uSunAt, d); vec4 a = uFrom[which]; at.x = dot(a.xyz, across) * inversesqrt(max(dot(across, across), 1e-6)) / HOLE[which].w; }
  all *= (0.40 + 1.2 * cloud(vec2(at.x * 6.5 + at.z, at.y * 0.10 - uSeconds * 0.05)) * (0.55 + 0.9 * cloud(vec2(at.x * 17.0 + at.z, at.y * 0.16 + uSeconds * 0.04)))) * (0.45 + 1.1 * clouds(vec2(at.y * 0.50 - uSeconds * 0.10 + at.x * 0.8, at.x * 1.1 + at.z + uSeconds * 0.06)));
  // (By the moon, too, one sees it.)
  return uSunTint_ * vec3(0.74, 0.93, 1.20) * uDust * all * mix(2.4, 1.0, smoothstep(0.5, 4.5, uSunTint_.g)) * (0.60 + 1.2 * pow(max(dot(d, uSunAt), 0.0), 4.0));
}
`;
/** The light that falls out of the room behind the bellows as its slab goes up (`uOpened`): under its edge, between the two lungs and out over the floor, a strip that grows with every breath until it lies at the feet of whoever turns the wheel. It is day in there, or a lamp and the moon: paler than all fire. */
const DOOR_ = /* glsl */`
uniform float uOpened;
vec3 pale() { float l = max(uSkyTint.g, 0.02); return uSkyTint / l * (0.24 + 0.76 * smoothstep(0.0, 1.0, l)) * vec3(1.03, 1.0, 0.95) * 0.98 + uLampTint * vec3(0.62, 0.52, 0.40) * 0.55; }
vec3 fromDoor(vec3 p, vec3 n) {
  const vec3 S = ${V(SLAB.x, 2.95, HALL.back - 4.2)}; vec3 l = S - p; float d = length(l), far = p.z - ${f(HALL.back)}, k = far / (p.z - S.z), h = uOpened * ${f(SLAB.high + 0.06)}; if (far < 0.0) return vec3(0.0);
  vec2 q = mix(p.xy, S.xy, k); float e = 0.02 + 0.028 * far, lit = smoothstep(h + e * 0.4, h - e, q.y) * smoothstep(${f(SLAB.half)} + e, ${f(SLAB.half)} - e, abs(q.x - S.x));
  if (p.z > ${f(LUNGS.z)}) { float x = mix(p.x, S.x, (p.z - ${f(LUNGS.z)}) / (p.z - S.z)); lit *= smoothstep(0.74 + e * 0.6, 0.74 - e * 0.6, abs(x - ${f(LUNGS.mid)})); }
  return pale() * lit * (0.10 + 0.90 * max(dot(n, l) / d, 0.0)) * 1.45 * exp(-0.065 * far);
}
`;
/** What glows has a surface of its own, and no other light matters on it. */
const LAST = /* glsl */`
#ifdef GLOWS
  if (vHow.w > 20.5 && vGlow.w > 0.5) {
    float t = uSeconds, hot = uFlare - 1.0, T = 0.0; vec2 q = lay;
    if (vHow.w < ${f(MELT + 0.5)}) {
      // It flows: fastest in its middle. Skins form on it and are torn, more of them the farther it has come, and at its banks it is nearly still.
      float s = q.x, x = q.y / ${f(RIVER.half)}, bank = smoothstep(0.55, 1.02, abs(x) + 0.16 * (cloud(vec2(s * 2.3, x * 2.0)) - 0.5)); vec2 bend = vec2(cloud(vec2(s * 1.1 - t * 0.35, q.y * 2.0)), cloud(vec2(s * 1.3 - t * 0.30 + 9.0, q.y * 2.6))) - 0.5;
      float skin_ = clouds(vec2(s * 1.55 - t * 0.55, q.y * 3.1) + bend * 1.5), thread = clouds(vec2(s * 0.9 - t * 0.95, q.y * 9.0 + bend.y * 3.0)), least = mix(0.70, 0.50, smoothstep(2.0, 26.0, s)) + 0.20 * hot - 0.10 * bank;
      float crust = smoothstep(least, least + 0.10, skin_), torn = 1.0 - smoothstep(0.0, 0.035, abs(skin_ - least - 0.05)), crack = smoothstep(0.90, 0.99, 1.0 - abs(2.0 * clouds(vec2(s * 4.2 - t * 0.55, q.y * 7.0) + bend * 2.0) - 1.0));
      T = 0.96 + 0.16 * (thread - 0.5) - crust * (0.40 - 0.26 * crack) + 0.10 * torn - 0.44 * bank * bank + 0.16 * hot; T = mix(T, 1.06, smoothstep(0.35, 0.8, n.z) * 0.5);
    } else if (vHow.w < ${f(CAST + 0.5)}) {
      // Poured, and left alone: a skin with cracks in it, colder at its rim and its ends.
      float one = chance(floor(vec2(vPos.z * 2.3, sign(vPos.x)))), base = vGlow.r > 13.0 ? 0.94 : vGlow.r > 10.0 ? 0.80 : vGlow.r > 2.0 ? 0.55 : 0.30; float n1 = clouds(vPos.xz * vec2(3.1, 5.0) + one * 9.0), n2 = clouds(vPos.xz * vec2(11.0, 13.0)), far = smoothstep(1.6, 2.7, abs(vPos.x)) * step(vPos.y, 0.5);
      float n3 = clouds(vPos.xz * vec2(31.0, 37.0) + one * 3.0), flake = smoothstep(0.50, 0.60, clouds(vPos.xz * vec2(6.0, 8.5) + one * 17.0) * 0.75 + n3 * 0.25), crack = smoothstep(0.90, 0.985, 1.0 - abs(2.0 * clouds(vPos.xz * vec2(7.0, 9.0) + one * 23.0) - 1.0));
      float across = vPos.y < 0.5 ? abs(fract((${f(BED.z1 - 0.58)} - vPos.z) / ${f((BED.z1 - BED.z0 - 1.02) / BED.pigs)}) - 0.5) * ${f((BED.z1 - BED.z0 - 1.02) / BED.pigs)} : 0.0;
      T = base + 0.10 * (one - 0.5) + 0.24 * (n1 - 0.5) + 0.12 * (n2 - 0.5) + 0.16 * (n3 - 0.5) - 0.17 * flake + 0.12 * crack * (1.0 - 0.5 * flake) - 0.24 * smoothstep(0.05, 0.13, across) - 0.20 * far + 0.05 * hot + 0.012 * sin(t * 1.7 + one * 20.0);
    } else {
      // Bricks behind the fire: hottest round the hole it all comes from.
      vec2 k = (vPos.xy - vec2(${f(FURNACE.x)}, ${f(FURNACE.tap)})) * vec2(1.0, 1.15); float d = length(k), row = floor(vPos.y / 0.085), col = vPos.x / 0.26 + 0.5 * mod(row, 2.0); vec2 e = vec2(0.5 - abs(fract(col) - 0.5), 0.5 - abs(fract(vPos.y / 0.085) - 0.5)) * vec2(0.26, 0.085); float gap = smoothstep(0.012, 0.004, min(e.x, e.y));
      T = 0.84 - 0.30 * d + 0.12 * (chance(vec2(row, floor(col))) - 0.5) + 0.16 * (clouds(vPos.xy * 3.0 + vec2(0.0, -t * 0.4)) - 0.5) + 0.10 * gap + 0.20 * hot; T = mix(T, 1.25, smoothstep(0.24, 0.17, d + 0.04 * (cloud(vPos.xy * 14.0 + t) - 0.5)));
    }
    c = vHow.w > ${f(CRACK - 0.5)} ? colour * light + vGlow.rgb * uLampTint * (0.6 + 0.6 * cloud(vec2(vPos.x * 3.0, t * 0.8))) * q.y * q.y * smoothstep(1.0, 0.55, abs(q.x)) : colour * light * 0.5 + heat(T) * uLampTint * 0.50;
  }
#endif
  // Bricks and stone about the mouth of the furnace glow a little themselves.
  { vec3 k = vPos - vec3(${f(FURNACE.x)}, 1.7, ${f(FURNACE.front - 0.9)}); float d = length(k * vec3(1.0, 0.8, 1.0)); if (vHow.w < 20.0 && d < 2.4) c += heat(0.52 - 0.21 * d + 0.10 * (g.a - 0.5) + 0.12 * (uFlare - 1.0)) * uLampTint * smoothstep(2.4, 1.2, d) * (0.4 + g.a); }
  // Iron is smooth enough for the river to be seen in it.
  if (vHow.z > 0.24 && vHow.w < 20.0 && R.y < -0.02) { float t = (vPos.y - ${f(RIVER.low)}) / -R.y; vec3 q = vPos + R * t; float d = abs(q.x - riverAt(clamp(q.z, -8.0, 5.0))), wide = 0.35 + 0.10 * t; float s = smoothstep(${f(RIVER.half)} + wide, 0.0, d) * smoothstep(-13.0, -10.0, q.z) * smoothstep(${f(BED.z1 + 1)}, ${f(BED.z1 - 3)}, q.z) / (1.0 + 0.25 * t); c += (0.05 + 0.6 * edge) * vHow.z * s * vec3(8.0, 2.9, 0.6) * uLampTint * (0.5 + g.a) * shade; }
  // What moves or hangs in the air has been told only how light it is where it is: the fire that lies below it, and how near, it finds out here.
  if (vLight.x == 0.0 && vHow.w < 20.0) { vec3 sum = vec3(0.0); for (int i = 0; i < 4; i++) { vec4 q = FIRES[i]; vec3 to_ = q.xyz - vPos; float d2 = dot(to_, to_) + 0.6; sum += q.w * max(dot(N, to_) * inversesqrt(d2) + 0.10, 0.0) / d2; } c += colour * shade * sum * vec3(1.0, 0.42, 0.12) * uLampTint; }
  if (uOpened > 0.0 && vPos.z < -3.0) { if (vHow.w < 20.0 || vHow.w > ${f(CRACK - 0.5)}) c += colour * shade * fromDoor(vPos, N); c += pale() * uOpened * 0.055 * glowing(vec3(${f(SLAB.x)}, ${f(0.45 * SLAB.high)} * uOpened, ${f(HALL.back + 0.5)}), 0.9, -v, dist); }
  // Smoke hangs in the hall, and glows with the fire below, and with the day above.
  { vec3 w = -v; float a = glowing(vec3(${f(FURNACE.x)}, 1.9, -10.6), 1.1, w, dist) * 1.5 + glowing(vec3(${f(FURNACE.x)}, 0.9, -5.9), 0.9, w, dist) * 0.9 + glowing(vec3(-0.9, 0.5, -1.0), 1.3, w, dist) * 0.8 + glowing(vec3(0.0, 0.4, 7.0), 1.6, w, dist) * 0.9, b = glowing(vec3(1.1, 12.4, -8.2), 1.6, w, dist) + 0.6 * glowing(vec3(-1.3, 12.8, -1.4), 1.5, w, dist) + 0.6 * glowing(vec3(0.4, 12.6, 6.0), 1.9, w, dist);
    c = c * exp(-0.008 * dist) + vec3(1.0, 0.42, 0.13) * uLampTint * a * 0.030 + uSkyTint * vec3(0.75, 0.95, 1.2) * b * 0.0040 + shafts(w, dist); }
`;
/** In the rooms beside it: a bed of coals, and whatever else lies in a fire. */
const COALS_ = /* glsl */`
#ifdef GLOWS
  if (vHow.w > 20.5 && vGlow.w > 0.5) {
    float t = uSeconds, base = vGlow.r > 10.0 ? 0.80 : vGlow.r > 3.0 ? 0.62 : 0.40; vec2 q = lay * 13.0 + 0.45 * (vec2(cloud(lay * 40.0), cloud(lay * 40.0 + 9.0)) - 0.5), i = floor(q), best = vec2(9.0), who = i; for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = i + vec2(float(x), float(y)); float d = distance(q, o + 0.15 + 0.7 * vec2(chance(o), chance(o + 31.7))); if (d < best.x) { best = vec2(d, best.x); who = o; } else best.y = min(best.y, d); }
    // (Lumps of coal: each grey with ash on its back, and all the light comes from between them; it wanders with the draught.)
    float gap = smoothstep(0.42, 0.0, best.y - best.x), one = chance(who + 5.1), wind = clouds(lay * 4.0 + vec2(0.0, -t * 0.35)), ash = smoothstep(0.55, 0.15, best.x) * smoothstep(0.35, 0.75, one) * smoothstep(0.75, 0.35, wind), T = vHow.w > ${f(COALS - 0.5)} ? base - 0.40 + 0.16 * (one - 0.5) + 0.22 * gap * gap + 0.55 * (wind - 0.42) + 0.85 * (clouds(lay * 17.0 + vec2(0.0, t * 0.02)) - 0.42) - 0.12 * ash + 0.30 * (clouds(lay * 47.0) - 0.5) : base + 0.20 * (clouds(lay * 9.0) - 0.5);
    c = mix(colour, vec3(0.16, 0.14, 0.13), ash * 0.6) * light * 0.6 + heat(T) * uLampTint * 0.8;
  }
#endif
`;
const STUFF = /* glsl */`  if (vHow.w > 20.5) { slope = vec2(0.0); shade = 1.0; colour = vTint; if (vHow.w > ${f(LINKS - 0.5)} && vHow.w < ${f(LINKS + 0.5)}) { float a = fract(lay.x * 5.5), b = abs(a - 0.5) * 2.0; colour *= smoothstep(0.05, 0.25, b) * (0.6 + 0.8 * g.a); shade = smoothstep(0.0, 0.3, b); } }
  if (vHow.w > ${f(CRUST - 0.5)} && vHow.w < ${f(CRUST + 0.5)}) {
    // Iron that has lain in the sea: rust and lime in patches, and a bright shine where a thousand hands have touched it.
    float n1 = clouds(vPos.xy * 1.9 + vPos.z), n2 = clouds(vPos.xy * 8.5 + vPos.z * 5.0), lime = smoothstep(0.47, 0.60, n1 * 0.65 + n2 * 0.35 + 0.07 * smoothstep(4.0, 0.0, vPos.y) - 0.03), hands = smoothstep(0.55, 1.0, vPos.y) * smoothstep(2.2, 1.6, vPos.y) * smoothstep(0.30, 0.55, n1 + 0.2 * n2);
    slope = (g.rg - 0.5) * (1.6 + 2.2 * lime) * (1.0 - 0.7 * hands) + (n2 - 0.5) * 0.3 * lime; colour = vTint * (0.62 + 0.75 * n2) * mix(vec3(1.0), vec3(1.55, 0.95, 0.62), smoothstep(0.4, 0.7, clouds(vPos.xy * 3.1 + 11.0))); colour = mix(colour, vec3(0.47, 0.42, 0.34) * (0.55 + 0.75 * n2), lime * (1.0 - hands) * 0.85); colour = mix(colour, vec3(0.33, 0.295, 0.265), hands * 0.8); smooth_ = mix(0.30 * (1.0 - lime), 0.85, hands); shade = 0.75 + 0.25 * g.b;
  } else if (vHow.y < -0.5) {
    // Old limewash over black blocks: brushed on as high as an arm reaches, rubbed off where people lean and pass by, first from whatever stands out; brown from hands at the height of hands, and sooty above.
    float up_ = vPos.y - FOOT_, hand = clouds(lay * vec2(1.1, 1.7) + 5.0), fine = clouds(lay * 8.5 + 2.0), left = vTint.r / ${f(WASHED.tint[0])}, tone = 0.56 + (g.a - 0.56) * 0.62;
    // (Every stroke of the brush ends where the arm did, and dry: in streaks.)
    float stroke = lay.x / 0.13 + 0.6 * cloud(lay * vec2(3.0, 1.2)), top = 1.96 + 0.34 * (cloud(vec2(lay.x * 0.62, 3.0)) - 0.5) + 0.13 * (cloud(vec2(stroke, 7.0)) - 0.5), dry = 0.11 * (cloud(vec2(lay.x * 46.0, lay.y * 5.0)) - 0.5) * (0.4 + 1.2 * cloud(vec2(lay.x * 1.7, 19.0))) + 0.07 * (clouds(lay * 13.0) - 0.5) + 0.12 * (g.b - 0.6);
    float cover = smoothstep(0.0, 0.05, left - 0.17 - 0.50 * hand - 0.32 * fine - 0.18 * g.b) * smoothstep(top + 0.03, top - 0.05, up_ - dry), high = smoothstep(0.9, 2.5, up_ + 0.7 * (hand - 0.5)), greasy = smoothstep(0.35, 0.75, up_) * smoothstep(1.75, 1.2, up_) * smoothstep(0.42, 0.68, clouds(lay * vec2(0.7, 1.3) + 21.0));
    // (It was done more than once: thin here, so that the stone darkens it, and thick there.)
    float thin = smoothstep(0.42, 0.70, clouds(lay * vec2(1.9, 2.4) + 33.0)), coat = smoothstep(0.47, 0.50, clouds(lay * vec2(0.55, 0.9) + 51.0));
    vec3 lime = mix(vec3(0.60, 0.530, 0.440), vec3(0.51, 0.440, 0.350), coat) * (0.70 + 0.34 * hand + 0.16 * cloud(lay * vec2(4.0, 34.0))) * (0.80 + 0.36 * g.a) * mix(1.0, 0.45 + 0.65 * tone, thin * 0.75) * mix(vec3(1.0), vec3(0.72, 0.62, 0.50), greasy) * mix(vec3(0.58, 0.49, 0.40), vec3(1.0), smoothstep(0.0, 0.30 + 0.5 * fine, up_)), rock = vec3(${LAVA.tint.map(f).join(", ")}) * (0.50 + 0.90 * tone) * (1.0 + 0.7 * smoothstep(0.35, 0.65, fine) * step(up_, top));
    colour = mix(rock, lime, cover) * mix(vec3(1.0), vec3(0.56, 0.53, 0.50), high); slope *= mix(1.0, 0.55, cover); shade = mix(shade, mix(0.58, 1.0, smoothstep(0.0, 0.62, g.b)), cover); smooth_ = mix(smooth_, 0.02, cover);
  } else if (vHow.x > 12.5 && vHow.x < 13.5 && vHow.z < 0.025 && n.y > 0.6) {
    // Sand as the sea has left it: in ripples, with a sharp crest and a flat trough; but not where people walk.
    float way = smoothstep(0.45, 1.0, abs(vPos.x)) + smoothstep(20.9, 21.6, vPos.z), at_ = (vPos.z + 0.22 * sin(vPos.x * 1.3) + 0.40 * clouds(vPos.xz * 0.55)) * 15.0, fine = smoothstep(1.6, 0.4, 15.0 * length(vec2(lx.y, ly.y))) * min(way, 1.0), c_ = cos(at_), s_ = sin(at_); slope.y += (0.42 * c_ + 0.20 * cos(2.0 * at_ + 0.9)) * fine; slope.x += 0.12 * c_ * fine * cos(vPos.x * 1.3); colour *= 1.0 + 0.16 * s_ * fine; shade *= 1.0 - 0.18 * smoothstep(0.2, -0.9, s_) * fine;
  } else if (vHow.x > 12.5 && vHow.x < 13.5 && vHow.z > 0.055 && vHow.z < 0.065) { 
    // Ash and slag never lie the same twice; where most feet go the paving of black blocks looks through.
    vec4 s = textureGrad(uStone, vec3(vPos.zx * vec2(0.087, 0.174) + 0.31, 3.0), lx.yx * vec2(0.174, 0.348), ly.yx * vec2(0.174, 0.348)), s3 = textureGrad(uStone, vec3(vPos.xz * vec2(0.066, 0.132) + 0.53, 3.0), vec2(0.022, 0.0), vec2(0.0, 0.022)), s2 = textureGrad(uStone, vec3(vPos.xz * vec2(0.71, 1.42) + 0.17, 3.0), lx * vec2(1.42, 2.84), ly * vec2(1.42, 2.84)); colour *= (0.62 + 0.80 * s.a) * (0.72 + 0.60 * s2.a); slope += (s2.rg - 0.5) * 1.3;
    if (n.y > 0.9) { vec2 q = vPos.xz * vec2(0.2083, 0.4167) + vec2(0.31, 0.12), qx = lx * vec2(0.4167, 0.8333), qy = ly * vec2(0.4167, 0.8333); q.x += 0.381 * floor(q.y); vec4 b = textureGrad(uStone, vec3(q, 0.0), qx, qy); float bare = smoothstep(0.500, 0.590, s3.a + 0.10 * (b.b - 0.55) + 0.10 * (s.a - 0.45) + 0.07 * (s2.a - 0.45)) * 0.85; colour = mix(colour, vec3(0.150, 0.150, 0.165) * (0.45 + 0.95 * b.a), bare); slope = mix(slope, (b.rg - 0.5) * 2.6, bare); shade = mix(shade, mix(0.40, 1.0, smoothstep(0.02, 0.62, b.b)), bare); smooth_ = mix(smooth_, 0.17, bare); }
  }
`;
/** The walls high over the hall: mended with other bricks here and there, black in plumes over whatever burns below, and with pale runs where rain has come in. (`lay`: metres along the wall, and up.) */
const HIGH = /* glsl */`
  if (vHow.x > 10.5 && vHow.x < 11.5 && vHow.w < 20.0 && abs(n.y) < 0.6 && vPos.y > 2.8) {
    float row = floor(lay.y / 0.1), far = distance(vPos.xz, vec2(${f(FURNACE.x)}, ${f(FURNACE.z)})), over = max(smoothstep(2.9, 5.5, far) * exp(-far * far / 60.0), 0.75 * smoothstep(9.5, 4.0, abs(vPos.x - 0.5)) * smoothstep(12.0, 6.0, vPos.z)); vec2 b = vec2((floor(lay.x / 0.265 + 0.5 * mod(row, 2.0)) - 0.5 * mod(row, 2.0)) * 0.265, row * 0.1);
    float field = clouds(b * vec2(0.36, 0.46) + 13.0), mended = smoothstep(0.575, 0.60, field), burnt = smoothstep(0.42, 0.395, field), in_ = smoothstep(2.8, 3.6, vPos.y), wall = smoothstep(3.7, 4.6, far); // (the furnace itself is burnt evenly all round)
    colour = mix(colour, colour * vec3(1.34, 1.27, 1.18), mended * in_ * wall); colour = mix(colour, colour * vec3(0.62, 0.65, 0.73), burnt * in_ * wall);
    float plume = 0.62 * clouds(vec2(lay.x * 0.62 + 0.25 * cloud(lay * 0.8), lay.y * 0.13)) + 0.38 * clouds(vec2(lay.x * 2.7, lay.y * 0.42 + 5.0)), soot = smoothstep(0.42, 0.70, plume + 0.030 * (vPos.y - 6.5) + 0.15 * over) * in_ * (0.45 + 0.55 * wall), run = smoothstep(0.56, 0.72, clouds(vec2(lay.x * 2.1 + 40.0, lay.y * 0.10))) * smoothstep(0.35, 0.55, cloud(vec2(lay.x * 0.5, lay.y * 0.35 + 9.0))) * (1.0 - soot) * in_;
    colour = mix(colour, vec3(0.33, 0.285, 0.235) * (0.45 + 0.95 * g.a), 0.50 * run); colour *= mix(vec3(1.0), vec3(0.32, 0.30, 0.31), soot * 0.88); smooth_ *= 1.0 - 0.7 * soot;
  }
`;
const long = WAY.map(([a, b, sag]) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1], b[2] - a[2]); return l + 8 / 3 * sag * sag / l; });
/** Four kinds of things that move, or of which there are several: 1 the lungs (where, how tall), whose folds get the deeper the lower they are; 2 the slab with its chain (how high), of which the gear has wound up what is higher than itself; 3 the links of the great chain (how far along it, and whether across); 4 what drives the bellows (how far the wheel has turned, how the beam stands). */
const MANY = /* glsl */`${TURN_GLSL}
uniform float uSeconds;
void many(inout vec3 at, inout vec3 up, vec3 put) {
  if (put.z < 1.5) {
    float H = ${f(LUNG.high)}, h = put.y;
    if (at.y < H - 0.02) { float half_ = ${f((LUNG.high - 0.2) / LUNG.folds / 2)}, tall = (h - 0.2) / (H - 0.2), slant = ${f(((LUNG.high - 0.2) / LUNG.folds / 2) ** 2 + LUNG.deep ** 2)}, deep = sqrt(max(slant - half_ * half_ * tall * tall, 0.0004)) / ${f(LUNG.deep)}, r = length(at.xz); bool skin = r > 0.6 && at.y > 0.14 && at.y < H - 0.13; if (skin && r < 0.70) deep = 1.0; if (skin) { at.xz *= (${f(LUNG.mid)} + (r - ${f(LUNG.mid)}) * deep) / r; at.y = 0.1 + (at.y - 0.1) * tall; up = normalize(vec3(up.x / deep, up.y / tall, up.z / deep)); } else if (at.y > H * 0.5) at.y += h - H; } else at.y += h - H;
    at += vec3(put.x, ${f(LUNGS.plinth)}, ${f(LUNGS.z)});
  } else if (put.z < 2.5) {
    if (at.y > ${f(GEAR / 2)}) { float a = put.y * 2.3, c = cos(a), s = sin(a); at.y -= ${f(GEAR)}; at.xy = mat2(c, s, -s, c) * at.xy + vec2(0.0, ${f(CHAIN.gear)}); up.xy = mat2(c, s, -s, c) * up.xy; } else if (at.y > 0.012) at.y = min(at.y + put.y, ${f(CHAIN.gear)}); at.xz += vec2(put.x, ${f(HALL.back + 0.05)}); }
  else if (put.z > 3.5) {
    // (How the rod stands: from the pin on the wheel to the end of the beam's shorter arm.)
    vec2 pin = ${V(WHEEL.x, WHEEL.y)} + ${f(WHEEL.crank)} * vec2(sin(put.x), cos(put.x)), end = ${V(LUNGS.mid, LUNGS.beam)} + ${f(LUNGS.rocker)} * vec2(cos(put.y), sin(put.y)); float a = put.y; vec3 to_ = ${V(LUNGS.mid, LUNGS.beam, LUNGS.z)};
    if (at.y > ${f(GEAR * 1.5)}) { at.y -= ${f(GEAR * 2)}; a = -put.x; to_ = ${V(WHEEL.x, WHEEL.y, WHEEL.z)}; } else if (at.y > ${f(GEAR / 2)}) { at.y -= ${f(GEAR)}; a = turnOf(vec2(end.y - pin.y, pin.x - end.x)); to_ = vec3(pin, ${f(LUNGS.front)}); }
    mat2 r = mat2(cos(a), sin(a), -sin(a), cos(a)); at.xy = r * at.xy; at += to_; up.xy = r * up.xy; }
  else {
    float k = put.x * ${f(long[0] + long[1])}; bool first = k < ${f(long[0])}; float t = first ? k / ${f(long[0])} : (k - ${f(long[0])}) / ${f(long[1])}, sag = first ? ${f(WAY[0][2])} : ${f(WAY[1][2])}; vec3 a = first ? ${V(...WAY[0][0])} : ${V(...WAY[1][0])}, b = first ? ${V(...WAY[0][1])} : ${V(...WAY[1][1])}, p = mix(a, b, t), w = normalize(b - a - vec3(0.0, sag * 4.0 * (1.0 - 2.0 * t), 0.0));
    p.y -= sag * 4.0 * t * (1.0 - t); float swings = sin(3.14159 * t); p.x += swings * 0.09 * sin(uSeconds * 0.47 + (first ? 0.0 : 1.9)); vec3 e = normalize(cross(vec3(0.0, 1.0, 0.0), w)), f_ = cross(w, e); if (put.y > 0.5) { vec3 g = e; e = f_; f_ = -g; }
    at = p + w * at.x + e * at.y + f_ * at.z; up = w * up.x + e * up.y + f_ * up.z;
  }
}
`;
export const IRON: Look = {
  sun: SUN, within: `abs(p.x) < ${f(HALL.w + 0.3)} && p.z > ${f(HALL.back - 0.3)}`, many: MANY, own: { head: HEAD + SHAFTS + DOOR_ + `#define FOOT_ ${f(LAND.y)} // (how high the floor lies on which its limewashed walls stand)\n`, stuff: STUFF + HIGH, last: LAST }, dust: 0.0095, air: true, ends: "0.0", windows: true, stones: "iron", uniforms: () => ({ uFlare: { value: 1 }, uOpened: { value: 0 }, uShaft: { value: HOLES.map(() => new Vector4()) }, uFrom: { value: HOLES.map(() => new Vector4()) }, uFlat: { value: HOLES.map(() => new Vector4()) } }), panes: `vPos.y > 11.0 && n.y < -0.25`,
};
/** The rooms beside it: a few round holes at most, coals, chains. */
export const IRON_ROOM: Look = { sun: PLAIN_SUN, panes: "skin == 10 || skin == 11", ends: "smoothstep(13.97, 14.03, vW.z)", dust: 0.010, stones: "iron", own: { head: HEAD + "#define FOOT_ 0.0\n", stuff: STUFF, last: COALS_ } };

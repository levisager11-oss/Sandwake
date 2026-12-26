// How the board looks, its stones and the little boat on it: old wood, polished pebbles, bone, in the light of the place where it stands (probe.glsl.ts). Everything in the space of the board.
import { BOWL_L, BOWL_R, BOWL_X, LONG, PITCH, ROUND, ROW, TOP, WIDE } from "../../inside/pebbles";
import { PROBE_GLSL } from "./probe.glsl";

const f = (v: number): string => v.toFixed(5);
/** So far the board's shade reaches on whatever it stands on (m). */
export const SPREAD = 0.16;
/** As many things throw shade on each other: the stones, and the boat. */
export const THINGS = 37;

/** Uniforms of both. `uDay`, `uLamp`: what the probe says, already with the light of the hour; `uDayWay`, `uLampWay`: where it mostly comes from (not longer than 1). */
const LIGHT = /* glsl */`
precision highp float; precision highp int;
uniform vec3 uDay, uDayWay, uLamp, uLampWay, uSkyTint, uLampTint, uSunAt, uSunTint_, uEyeAt;
${PROBE_GLSL}`;

/** No pebble is an egg: a little boxy, and bulging differently in every direction. How far out it reaches along d (w), and which way it looks there. */
const LUMPS = /* glsl */`
vec4 pebble(vec3 d, float own) {
  vec3 q = abs(d) + 1e-4, s = pow(q, vec3(1.5)); float r = pow(dot(q, s), -0.4); vec3 a = vec3(2.0, 0.6, 1.5), b = vec3(-1.6, 0.9, 2.7), c = vec3(3.3, -0.7, 0.9); float x = dot(d, a) + own, y = dot(d, b) + own * 1.7, z = dot(d, c) + own * 2.9;
  vec3 g = 0.062 * cos(x) * a + 0.042 * cos(y) * b + 0.028 * cos(z) * c; return vec4(sign(d) * s * r * r * r * 0.9 - (g - d * dot(g, d)), (0.97 + 0.062 * sin(x) + 0.042 * sin(y) + 0.028 * sin(z)) * mix(1.0, r, 0.85));
}
`;
export const BOARD_VERTEX = /* glsl */`
precision highp float; precision highp int;
uniform vec4 uThing[${THINGS * 3}]; uniform vec4 uLooks[${THINGS}]; uniform vec3 uEyeAt, uSunAt;
in vec2 aLay; in float aWhat;
${LUMPS}out vec3 vAt, vDir, vHouse; out vec2 vLay; flat out int vWhat; flat out vec3 vEye, vSun;
void main() {
  vec3 p = position; vDir = normal; vLay = aLay; vWhat = int(floor(aWhat + 0.5));
  if (vWhat >= 0) {
    // Every row says how far a place lies along one of its three axes, in halves of its size; so it also says how it is turned, how large it is, and where.
    vec4 a = uThing[vWhat * 3], b = uThing[vWhat * 3 + 1], c = uThing[vWhat * 3 + 2]; vec3 A = a.xyz / dot(a.xyz, a.xyz), B = b.xyz / dot(b.xyz, b.xyz), C = c.xyz / dot(c.xyz, c.xyz), mid = -(A * a.w + B * b.w + C * c.w);
    if (vWhat < ${THINGS - 1}) { float own = uLooks[vWhat].y * 40.0; vec3 d = position; p = d * pebble(d, own).w; }
    p = mid + A * p.x + B * p.y + C * p.z;
    if (vWhat == ${THINGS - 1}) vDir = normalize(normalize(A) * normal.x + normalize(B) * normal.y + normalize(C) * normal.z);
  }
  mat3 turn = mat3(modelMatrix); vAt = p; vEye = transpose(turn) * (uEyeAt - modelMatrix[3].xyz); vSun = transpose(turn) * uSunAt; vHouse = (modelMatrix * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

/** `sunlit`: a GLSL function float sunlit(vec3 p) for discs of sunlight, in the space of the house; without it there are none. */
export const boardFragment = (sunlit: string): string => LIGHT + /* glsl */`
uniform sampler2D uLook, uTurn, uGrain; uniform vec2 uCloth; uniform vec4 uThing[${THINGS * 3}]; uniform vec4 uLooks[${THINGS}]; uniform vec3 uPile[16]; // the first of a place's stones, the one after its last, and how high they reach
in vec3 vAt, vDir, vHouse; in vec2 vLay; flat in int vWhat; flat in vec3 vEye, vSun; out vec4 oColour;
${sunlit}
${LUMPS}float free = 1.0; vec3 seen = vec3(1.0); // how much of the light from all sides gets here, and of that which comes straight from the sky, the lamps, the sun
/** What some of the stones keep off a place: each is an egg, and in its own space a ball. */
void under(vec3 p, vec3 n, int first, int end, vec3 ls, vec3 ll) {
  for (int i = first; i < end; i++) {
    if (i == vWhat) continue;
    vec4 a = uThing[i * 3], b = uThing[i * 3 + 1], c = uThing[i * 3 + 2]; vec3 o = vec3(dot(a.xyz, p) + a.w, dot(b.xyz, p) + b.w, dot(c.xyz, p) + c.w); float l2 = max(dot(o, o), 0.9);
    vec3 m = normalize(vec3(dot(a.xyz, n) / dot(a.xyz, a.xyz), dot(b.xyz, n) / dot(b.xyz, b.xyz), dot(c.xyz, n) / dot(c.xyz, c.xyz)));
    float up = clamp(0.30 - 0.75 * dot(m, o) / sqrt(l2), 0.0, 1.0); free *= 1.0 - 0.86 * min(up / (l2 * sqrt(l2)) * 1.25, 1.0);
    vec3 d = vec3(dot(a.xyz, ls), dot(b.xyz, ls), dot(c.xyz, ls)); float k = length(d), t = -dot(o, d) / k, w, q; 
    if (t > 0.0) { w = min(0.10 + 34.0 * t / k, 1.6); q = sqrt(max(dot(o, o) - t * t, 0.0)); seen.x *= 1.0 - (1.0 - smoothstep(1.0 - 0.6 * w, 1.0 + w, q)) / (1.0 + 0.8 * w); }
    d = vec3(dot(a.xyz, ll), dot(b.xyz, ll), dot(c.xyz, ll)); k = length(d); t = -dot(o, d) / k;
    if (t > 0.0) { w = min(0.05 + 13.0 * t / k, 1.2); q = sqrt(max(dot(o, o) - t * t, 0.0)); seen.y *= 1.0 - (1.0 - smoothstep(1.0 - 0.6 * w, 1.0 + w, q)) / (1.0 + 0.5 * w); }
#ifdef SUN
    d = vec3(dot(a.xyz, vSun), dot(b.xyz, vSun), dot(c.xyz, vSun)); k = length(d); t = -dot(o, d) / k; if (t > 0.0) { w = 0.04 + 2.0 * t / k; seen.z *= smoothstep(1.0 - w, 1.0 + w, sqrt(max(dot(o, o) - t * t, 0.0))); }
#endif
  }
}
/** What is carried over the board shades it from above, the softer the higher it is. */
void beneath(vec3 p, int first, int end) {
  for (int i = first; i < end; i++) { if (i == vWhat) continue; vec4 a = uThing[i * 3], b = uThing[i * 3 + 1], c = uThing[i * 3 + 2]; vec3 d = -(a.xyz / dot(a.xyz, a.xyz) * a.w + b.xyz / dot(b.xyz, b.xyz) * b.w + c.xyz / dot(c.xyz, c.xyz) * c.w) - p; if (d.y > 0.0) { float w = 0.0095 + 0.42 * d.y, k = 0.0095 / w; free *= 1.0 - 0.95 * k * exp(-dot(d.xz, d.xz) / (w * w)); } }
}
/** Down in a hollow the rim stands before a light that comes from low down: how far it is to the rim, that way. */
float over(vec3 p, vec3 l, vec2 mid, float r, float half_) {
  float deep = ${f(TOP)} - p.y; if (deep < 0.0002) return 1.0;
  vec2 h = l.xz / max(length(l.xz), 1e-4), q = p.xz - mid; if (half_ > 0.0) { float along = clamp(q.y + h.y * r * 0.7, -half_, half_); q.y -= along; }
  float b = dot(q, h), far = -b + sqrt(max(b * b - dot(q, q) + r * r, 0.0)), rise = l.y / max(length(l.xz), 1e-4), need = deep / max(far, 0.002); return smoothstep(-0.32, 0.32, rise - need);
}
float glint(vec3 n, vec3 v, vec3 l, float a) { vec3 h = normalize(v + l); float x = max(dot(n, h), 0.0), d = x * x * (a * a - 1.0) + 1.0; return a * a / (d * d) * (0.04 + 0.96 * pow(1.0 - max(dot(v, h), 0.0), 5.0)) * 0.25 * smoothstep(0.0, 0.25, dot(n, l)); }
void main() {
  vec3 p = vAt, v = normalize(vEye - p), n, colour; float smooth_, metal = 0.0, thick = 0.0;
  if (vWhat < 0) {
    vec2 uv = vLay * uCloth + 0.5; vec4 look = texture(uLook, uv), t = texture(uTurn, uv), g = texture(uGrain, vLay * vec2(9.0, 38.0)); colour = look.rgb * look.rgb * (0.80 + 0.40 * g.a); free = look.a;
    n.xz = t.xy * 2.0 - 1.0039; n.z += (g.a - 0.5) * 0.10 * (1.0 - t.b); n.y = sqrt(max(1.0 - dot(n.xz, n.xz), 0.0)); n = normalize(n); smooth_ = t.b * (0.90 + 0.2 * g.a); metal = t.a;
  } else if (vWhat < ${THINGS - 1}) {
    vec4 a = uThing[vWhat * 3], b = uThing[vWhat * 3 + 1], c = uThing[vWhat * 3 + 2], k = uLooks[vWhat]; vec3 d = normalize(vDir); float own = k.y * 40.0;
    vec3 e = pebble(d, own).xyz; n = normalize(a.xyz * e.x + b.xyz * e.y + c.xyz * e.z);
    // Each has a piece of the tile of its own.
    vec2 q = d.xz * vec2(0.115, 0.10) + d.y * vec2(0.055, 0.075) + vec2(k.y * 7.31, k.y * 3.17); vec4 g = texture(uGrain, q), g2 = texture(uGrain, q * 2.7 + 0.37);
    if (k.x < 0.5) { colour = mix(vec3(0.50, 0.405, 0.290), vec3(0.70, 0.62, 0.50), g.b) * (0.93 + 0.14 * g2.b); colour = mix(colour, vec3(0.40, 0.25, 0.13), 0.42 * g.g + 0.25 * g2.r * g.b); thick = 0.35; }
    else if (k.x < 1.5) { colour = mix(vec3(0.078, 0.090, 0.092), vec3(0.165, 0.178, 0.172), g.b) * (0.85 + 0.3 * g2.b); colour = mix(colour, vec3(0.46, 0.45, 0.41), 0.60 * g.g * smoothstep(0.35, 0.65, g2.b) + 0.16 * g2.r); }
    else { colour = mix(vec3(0.185, 0.062, 0.038), vec3(0.340, 0.150, 0.092), g.b) * (0.85 + 0.3 * g2.b); colour = mix(colour, vec3(0.085, 0.030, 0.022), 0.45 * g.r); colour = mix(colour, vec3(0.52, 0.33, 0.22), 0.35 * g2.g * g.b); }
    colour *= 0.86 + 0.28 * fract(k.y * 13.7); smooth_ = 0.80 + 0.12 * g.b - 0.18 * g2.r;
  } else { n = normalize(vDir); vec4 g = texture(uGrain, vLay * vec2(6.0, 14.0)); colour = vec3(0.60, 0.505, 0.365) * (0.80 + 0.35 * g.a) * mix(vec3(1.0), vec3(0.62, 0.45, 0.30), g.g * 0.5 + 0.35 * smoothstep(0.35, 0.0, n.y)); smooth_ = 0.62; thick = 0.15; }
  // Which hollow it is over, and what lies in it.
  vec2 mid = vec2(0.0); float r = 0.0, half_ = 0.0; int h = 15;
  if (abs(p.x) > ${f(3 * PITCH)}) { h = p.x > 0.0 ? 6 : 13; mid.x = p.x > 0.0 ? ${f(BOWL_X)} : ${f(-BOWL_X)}; r = ${f(BOWL_R)}; half_ = ${f(BOWL_L)}; }
  else if (abs(p.z) > 0.036) { float c = clamp(floor(p.x / ${f(PITCH)} + 3.0), 0.0, 5.0); mid = vec2((c - 2.5) * ${f(PITCH)}, p.z > 0.0 ? ${f(ROW)} : ${f(-ROW)}); r = ${f(ROUND)}; h = p.z > 0.0 ? int(c) : 12 - int(c); }
  vec3 dayTo = normalize(uDayWay + vec3(0.0, 0.05, 0.0)), lampTo = normalize(uLampWay + vec3(0.0, 0.05, 0.0)); float ds = min(length(uDayWay), 1.0), dl = min(length(uLampWay), 1.0);
  vec2 in_ = p.xz - mid; in_.y -= clamp(in_.y, -half_, half_); bool inside = r > 0.0 && dot(in_, in_) < r * r * 1.25; if (inside) { seen.x *= over(p, dayTo, mid, r, half_); seen.y *= over(p, lampTo, mid, r, half_);
#ifdef SUN
    seen.z *= over(p, vSun, mid, r, half_);
#endif
  }
  float deep = clamp((${f(TOP)} + 0.004 - p.y) * 40.0, 0.0, 1.0); if (vWhat >= 0) free *= 1.0 - (vWhat == ${THINGS - 1} ? 0.15 : deep * (0.34 + 0.30 * (1.0 - n.y)));
  // (Whatever stands higher than all stones of its place is shaded by none of them: that is most of the wood.)
  if (vWhat >= 0 || inside || h == 15 || p.y < uPile[h].z && p.y > 0.046) under(p, n, int(uPile[h].x), int(uPile[h].y), dayTo, lampTo);
  if (uPile[14].y > uPile[14].x) { under(p, n, int(uPile[14].x), int(uPile[14].y), dayTo, lampTo); beneath(p, int(uPile[14].x), int(uPile[14].y)); }
  vec3 day = shone(n, uDay * uSkyTint, uDayWay), lamp = shone(n, uLamp * uLampTint, uLampWay);
  if (thick > 0.0) { day = mix(day, uDay * uSkyTint * (1.0 + 0.6 * ds), thick * 0.5); lamp = mix(lamp, uLamp * uLampTint * (1.0 + 0.7 * dl), thick * 0.5); }
  // (What comes from one side is kept off by whatever stands there; what comes from all sides, by whatever is near.)
  vec3 light = day * mix(free, seen.x * (0.35 + 0.65 * free), 0.72 * ds) + lamp * mix(free, seen.y * (0.35 + 0.65 * free), 0.70 * dl); light += (uDay * uSkyTint + uLamp * uLampTint) * vec3(0.115, 0.060, 0.032) * (1.0 - free) * (vWhat < 0 ? 0.8 : 1.4);
  vec3 c = colour * light * (1.0 - 0.75 * metal), sheen = mix(vec3(1.0), colour * 14.0, metal), R = reflect(-v, n); float edge = 0.04 + 0.96 * pow(1.0 - max(dot(n, v), 0.0), 5.0), rough = mix(0.62, 0.075, smooth_), a = rough * rough + 0.004, wide = clamp(a * 3.0 + 0.16, 0.0, 1.0);
  // What is polished shows the room: the sky where it comes in, wide and soft, and every flame as a point.
  vec3 day0 = uDay * uSkyTint * seen.x * ds, lamp0 = uLamp * uLampTint * seen.y * dl, s = day0 * glint(n, v, dayTo, wide) * 3.2;
  vec3 aside = vec3(lampTo.z, 0.0, -lampTo.x); s += lamp0 * (glint(n, v, lampTo, a) * 1.6 + glint(n, v, normalize(lampTo + aside * 0.52 + vec3(0.0, 0.16, 0.0)), a) * 0.9 + glint(n, v, normalize(lampTo - aside * 0.75 - vec3(0.0, 0.06, 0.0)), a) * 0.6);
  float open_ = smoothstep(-0.35, 0.45, R.y) * free; s += edge * smooth_ * open_ * (uDay * uSkyTint * (0.45 + 1.5 * pow(max(dot(R, dayTo), 0.0), 3.0)) + uLamp * uLampTint * (0.35 + 1.3 * pow(max(dot(R, lampTo), 0.0), 3.0)));
#ifdef SUN
  if (vSun.y > 0.003) { float lit = max(dot(n, vSun), 0.0) * seen.z; if (lit > 0.0) { float on = sunlit(vHouse); c += (colour * lit * 0.42 + sheen * glint(n, v, vSun, a) * seen.z * 0.42) * uSunTint_ * on; } }
#endif
  oColour = vec4(max(c + s * sheen, 0.0), 1.0);
}
`;

/** The shade of the board on whatever it stands on: laid over it, so that nobody else has to know of it. */
export const SHADE_VERTEX = /* glsl */`
in vec2 aLay; out vec2 vLay; void main() { vLay = aLay; gl_Position = projectionMatrix * modelViewMatrix * vec4(aLay.x, 0.0008, aLay.y, 1.0); }
`;
export const SHADE_FRAGMENT = LIGHT + /* glsl */`
in vec2 vLay; out vec4 oColour;
/** How far a place is from the board, seen from above. */
float off(vec2 p) { vec2 d = abs(p) - vec2(${f(LONG / 2 - 0.03)}, ${f(WIDE / 2 - 0.03)}); return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - 0.03; }
float kept(vec2 p, vec3 l, float soft) { float dark = 0.0; vec2 s = l.xz / max(l.y, 0.14); for (int i = 1; i <= 6; i++) { float h = ${f(TOP / 6)} * float(i), w = 0.003 + soft * h; dark = max(dark, smoothstep(w, -w, off(p + s * h))); } return 1.0 - dark; }
void main() {
  float d = max(off(vLay), 0.0), ds = min(length(uDayWay), 1.0), dl = min(length(uLampWay), 1.0), free = 1.0 - 0.62 * exp(-d / 0.010) - 0.30 * exp(-d / 0.045); vec3 up = vec3(0.0, 1.0, 0.0), day = shone(up, uDay * uSkyTint, uDayWay), lamp = shone(up, uLamp * uLampTint, uLampWay);
  float a = mix(free, kept(vLay, normalize(uDayWay + vec3(0.0, 0.05, 0.0)), 0.55) * (0.4 + 0.6 * free), 0.72 * ds), b = mix(free, kept(vLay, normalize(uLampWay + vec3(0.0, 0.05, 0.0)), 0.22) * (0.4 + 0.6 * free), 0.80 * dl), edge = smoothstep(${f(SPREAD)}, ${f(SPREAD * 0.55)}, d);
  oColour = vec4(mix(vec3(1.0), (day * a + lamp * b + 1e-6) / (day + lamp + 1e-6), edge), 1.0);
}
`;

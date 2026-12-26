// How a room looks: stone, plaster, wood and cloth in light that has been worked out beforehand (tools/bake), with the sun's own discs of light drawn live. Everything in the space of the room.
import { DOME, GALLERY, HALL } from "../../inside/dunes";
import { TURN_GLSL } from "../sure.glsl";

const f = (v: number): string => v.toFixed(5);
const RINGS = DOME.rings.length;

/** Which places the sun reaches in the hall of the dunes, through the holes of its dome and the three windows over the gate. */
export const DUNES_SUN = /* glsl */`
const vec4 RING[${RINGS}] = vec4[${RINGS}](${DOME.rings.map((r) => "vec4(" + r.map(f).join(", ") + ")").join(", ")});
bool inBays(float a) { return a < 0.0 ? a < ${f(GALLERY.to - Math.PI * 2)} : a > ${f(GALLERY.from)}; }
/** Along the way to the sun: where it meets a wall that stands round the middle, on the far side (or, from beyond it, on the near one). */
float meets(vec3 p, float r, float side) { vec2 d = uSunAt.xz; float a = dot(d, d), b = dot(p.xz, d), c = dot(p.xz, p.xz) - r * r, h = b * b - a * c; return h < 0.0 ? -1.0 : (-b + side * sqrt(h)) / a; }
float arched(vec3 q, float r) { float bay = ${f((GALLERY.to - GALLERY.from) / GALLERY.bays)}, a = turnOf(vec2(q.z, q.x)); a = a < ${f(GALLERY.from)} ? a + 6.2831853 : a; float x = abs(fract((a - ${f(GALLERY.from)}) / bay) - 0.5) * bay * r, s = max(0.0, (q.y - 2.07) / 1.68); return step(x, 1.42 * sqrt(max(0.0, 1.0 - s * s))) * step(q.y, 3.75); }
/** How near a place in the dome lies to the next hole: distance to its middle, and how large that is. */
vec2 hole(vec3 q) {
  float r = length(q.xz), a = turnOf(vec2(q.z, q.x)); vec2 best = vec2(length(q - vec3(0.0, ${f(DOME.foot + DOME.high * Math.sqrt(1 - (DOME.eye / DOME.wide) ** 2))}, 0.0)), ${f(DOME.eye)});
  for (int i = 0; i < ${RINGS}; i++) { vec4 g = RING[i]; if (abs(r - g.x) > 1.2) continue; float n = 6.2831853 / g.y, k = (floor(a / n - g.w + 0.5) + g.w) * n; vec3 c = vec3(sin(k) * g.x, ${f(DOME.foot)} + ${f(DOME.high)} * sqrt(1.0 - g.x * g.x / ${f(DOME.wide ** 2)}), cos(k) * g.x); float d = distance(q, c); if (d - g.z < best.x - best.y) best = vec2(d, g.z); }
  return best;
}
float sunlit(vec3 p) {
  if (uSunAt.y <= 0.003) return 0.0;
  float r = length(p.xz);
  // What stands in the way: the gallery and its rail, the wall of the well.
  if (p.y < ${f(HALL.rail)}) {
    bool behind = r > ${f(HALL.back - 0.1)};
    if (behind && inBays(turnOf(vec2(p.z, p.x)))) {
      float t = meets(p, 9.45, -1.0); if (p.y < ${f(HALL.floor - 0.1)}) { if (dot(p.xz, uSunAt.xz) > 0.0 || t < 0.0) return 0.0; vec3 q = p + uSunAt * t; if (arched(q, 9.45) < 0.5) return 0.0; }
      else if (t > 0.0 && dot(p.xz, uSunAt.xz) < 0.0 && p.y + uSunAt.y * t < ${f(HALL.rail)}) return 0.0;
    }
    float t = meets(p, ${f(HALL.front)}, 1.0); vec3 q = p + uSunAt * t; if (t > 0.05 && q.y < ${f(HALL.rail)} && r < ${f(HALL.front - 0.03)} && inBays(turnOf(vec2(q.z, q.x)))) return 0.0;
    if (t > 0.05 && behind && p.y < ${f(HALL.rail)} && dot(p.xz, uSunAt.xz) < 0.0) { if (q.y < ${f(HALL.rail)} && inBays(turnOf(vec2(q.z, q.x)))) return 0.0; }
    if (r < ${f(HALL.well + 0.3)} && p.y < ${f(HALL.lip - 0.02)}) { vec3 w = p + uSunAt * (${f(HALL.lip)} - p.y) / uSunAt.y; if (length(w.xz) > ${f(HALL.well)}) return 0.0; }
  }
  // Up to the dome: an egg, so the way there is found in one go.
  vec3 k = vec3(${f(1 / DOME.wide)}, ${f(1 / DOME.high)}, ${f(1 / DOME.wide)}), o = (p - vec3(0.0, ${f(DOME.foot)}, 0.0)) * k, d = uSunAt * k; float a = dot(d, d), b = dot(o, d), c = dot(o, o) - 1.0, h = b * b - a * c, lit = 0.0;
  if (h > 0.0) { float t = (-b + sqrt(h)) / a; vec3 q = p + uSunAt * t; if (q.y > ${f(DOME.foot)}) { vec2 g = hole(q); float soft = 0.012 + 0.0062 * t; return smoothstep(g.y + soft, g.y - soft, g.x) * step(0.05, t); } }
  // Or out through one of the windows: near and far edge of each.
  float t0 = meets(p, ${f(HALL.r)}, 1.0), t1 = meets(p, ${f(HALL.r + 2)}, 1.0); vec3 q0 = p + uSunAt * t0, q1 = p + uSunAt * t1; if (q0.z < 0.0) return 0.0;
  for (int i = -1; i <= 1; i++) { float m = float(i) * 0.349066; vec2 x = vec2(sin(turnOf(vec2(q0.z, q0.x)) - m) * ${f(HALL.r)}, sin(turnOf(vec2(q1.z, q1.x)) - m) * ${f(HALL.r + 2)}), y = vec2(q0.y, q1.y) - 6.7, top = 1.93 + 0.57 * sqrt(max(vec2(0.0), 1.0 - x * x / 0.2704)); float e = 0.03 + 0.005 * t1; vec2 in_ = smoothstep(0.52 + e, 0.52 - e, abs(x)) * smoothstep(-e, e, y) * smoothstep(top + e, top - e, y); lit = max(lit, in_.x * in_.y); }
  return lit;
}
`;

export const ROOM_VERTEX = /* glsl */`
in vec2 aLight; in vec3 aTint, aSun; in vec4 aHow;
out vec3 vPos, vNormal_, vTint, vSun; out vec2 vLight; flat out vec4 vHow;
void main() { vPos = position; vNormal_ = normal; vTint = aTint; vLight = aLight; vHow = aHow; vSun = aSun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
/** Uniforms every material of a room knows. */
export const ROOM_HEAD = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform vec3 uSunAt, uSunTint_, uSkyTint, uLampTint, uEyeAt; uniform float uSeconds, uDust;
`;
export const ROOM_FRAGMENT = ROOM_HEAD + /* glsl */`
uniform sampler2D uLight, uHue, uWays, uWays2; uniform sampler2DArray uSkins; uniform vec3 uScale; // how much 1 in each map is: sky, lamps, sun
in vec3 vPos, vNormal_, vTint, vSun; in vec2 vLight; flat in vec4 vHow;
out vec4 oColour;
${TURN_GLSL}${DUNES_SUN}
void main() {
  vec3 n = normalize(vNormal_), to = uEyeAt - vPos; float dist = length(to); vec3 v = to / dist;
  // The relief: on floors as seen from above, on walls round the middle. (The seam of the angle lies where nobody's derivative sees it.)
  float a0 = turnOf(vec2(vPos.z, vPos.x)), a1 = turnOf(vec2(-vPos.z, -vPos.x)), a = fwidth(a0) < fwidth(a1) + 1e-5 ? a0 : a1 + 3.14159265;
  float flat_ = smoothstep(0.62, 0.80, abs(n.y)); vec4 g = vec4(0.0); vec3 tx = vec3(1.0, 0.0, 0.0), ty = vec3(0.0, 0.0, 1.0);
  // (The sides of a pillar look round the middle, not to it: there the way outwards counts.)
  float far_ = length(vPos.xz), side_ = smoothstep(0.75, 0.6, abs(dot(n.xz, vPos.xz)) / max(far_ * length(n.xz), 1e-4)); vec2 qf = vPos.xz / vHow.y, qw = vec2(mix(a * 11.0, far_, step(0.5, side_)), vPos.y) / vHow.y, fx = dFdx(qf), fy = dFdy(qf), wx = dFdx(qw), wy = dFdy(qw);
  if (flat_ > 0.0) g += flat_ * textureGrad(uSkins, vec3(qf, vHow.x), fx, fy);
  if (flat_ < 1.0) { g += (1.0 - flat_) * textureGrad(uSkins, vec3(qw, vHow.x), wx, wy); vec3 r = side_ > 0.5 ? vec3(sin(a), 0.0, cos(a)) : vec3(cos(a), 0.0, -sin(a)); tx = normalize(mix(r, tx, flat_)); ty = normalize(mix(vec3(0.0, 1.0, 0.0), ty, flat_)); }
  vec3 N = normalize(n - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * vHow.w * 1.5);
  vec3 colour = vTint * (0.80 + 0.40 * g.a) * mix(0.78, 1.0, clamp(g.b * 1.3, 0.0, 1.0));
  // Floors are laid in rings round the well, slab by slab; no two are quite alike.
  if (vHow.z > 0.23 && n.y > 0.9) {
    float r = length(vPos.xz), row = floor(r / 1.15), many = floor(6.2831853 * (row + 0.5) * 1.15 / 1.45), u = (a / 6.2831853 + 0.5) * many + 0.5 * mod(row, 2.0), k = floor(u), own = fract(sin(row * 12.99 + k * 78.23) * 4375.5);
    vec2 e = vec2((0.5 - abs(fract(u) - 0.5)) * 6.2831853 * r / many, (0.5 - abs(fract(r / 1.15) - 0.5)) * 1.15); float w = fwidth(r) + 0.004, gap = 1.0 - smoothstep(0.008, 0.008 + 1.5 * w, min(e.x, e.y)), fade = clamp(0.03 / w, 0.0, 1.0), edge_ = (1.0 - smoothstep(0.0, 0.09, min(e.x, e.y))) * fade;
    colour *= (1.0 - 0.42 * gap * fade) * mix(1.0, 0.86 + 0.28 * own, fade); N = normalize(N + (e.x < e.y ? vec3(cos(a), 0.0, -sin(a)) * sign(fract(u) - 0.5) : vec3(sin(a), 0.0, cos(a)) * sign(fract(r / 1.15) - 0.5)) * edge_ * 0.16);
  }
  // What has been worked out, turned to the relief by the direction it mostly comes from.
  vec2 both = texture(uLight, vLight).rg; vec4 hue = texture(uHue, vLight); hue /= max(1.0 - hue, 0.02); both *= both * uScale.xy;
  vec3 s = vec3(hue.x, 1.0, hue.y) * both.x / (0.6 + 0.3 * hue.x + 0.1 * hue.y), l = vec3(hue.z, 1.0, hue.w) * both.y / (0.6 + 0.3 * hue.z + 0.1 * hue.w), sd = texture(uWays, vLight).rgb * 2.0 - 1.0, ld = texture(uWays2, vLight).rgb * 2.0 - 1.0, m = N - n;
  float ks = clamp(1.0 + 1.5 * dot(m, sd) / (0.22 + max(dot(n, sd), 0.0)), 0.25, 2.2), kl = clamp(1.0 + 1.5 * dot(m, ld) / (0.22 + max(dot(n, ld), 0.0)), 0.25, 2.2);
  vec3 sky = s * uSkyTint * ks, lamps = l * uLampTint * kl, sun = vSun * uSunTint_ * (1.0 + 0.6 * dot(m, sd));
  float lit = max(dot(N, uSunAt), 0.0) * (dot(n, uSunAt) > 0.0 ? sunlit(vPos + n * 0.02) : 0.0);
  vec3 light = sky + lamps + sun + uSunTint_ * lit * 0.42, c = colour * light;
  // What is smooth throws back some of it.
  vec3 R = reflect(-v, N); float edge = pow(1.0 - max(dot(N, v), 0.0), 5.0);
  c += vHow.z * (lamps * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 18.0) * 1.6 + sky * pow(max(dot(R, normalize(sd + 1e-4)), 0.0), 9.0) * 1.2) + vHow.z * edge * (sky + lamps) * 0.5;
  // The holes in the dome are panes of old glass before a bright sky.
  if (vPos.y > ${f(DOME.foot + 1)}) { vec3 e = (vPos - vec3(0.0, ${f(DOME.foot)}, 0.0)) * vec3(${f(1 / DOME.wide)}, ${f(1 / DOME.high)}, ${f(1 / DOME.wide)}); if (abs(dot(e, e) - 1.0) < 0.06) { vec2 h = hole(vPos); float w = 0.7 * length(fwidth(vPos)) + 0.012, in_ = smoothstep(h.y + w, h.y - w, h.x); vec3 look = -v; float glare = pow(max(dot(look, uSunAt), 0.0), 60.0);
    c = mix(c * mix(1.0, 0.55, smoothstep(h.y + 0.14, h.y, h.x)), (uSkyTint * 0.85 + uSunTint_ * 0.55 * glare) * (0.8 + 0.4 * g.a), in_); } }
  oColour = vec4(max(c, 0.0), 1.0);
}
`;

/** The flames: a small bright core and a wide, weak glow. */
export const FLAME_VERTEX = /* glsl */`
in vec2 aCorner; in vec4 aAt; out vec2 vC; out float vLit; uniform float uSeconds, uFlames;
void main() { vec4 p = viewMatrix * vec4(aAt.xyz, 1.0); float f = 0.86 + 0.14 * sin(uSeconds * (7.0 + aAt.w * 5.0) + aAt.w * 40.0) * sin(uSeconds * (3.1 + aAt.w * 2.0) + aAt.w * 17.0); vC = aCorner; vLit = f * uFlames; p.xy += aCorner * 0.55; p.z += 0.12; gl_Position = projectionMatrix * p; }
`;
export const FLAME_FRAGMENT = /* glsl */`
precision highp float; in vec2 vC; in float vLit; out vec4 oColour;
void main() { vec2 q = vC * vec2(1.0, 1.0); float d = length(q), y = q.y; float core = smoothstep(0.085, 0.02, length(vec2(q.x * (1.25 + 3.0 * max(y, 0.0)), y * 0.62 - 0.02))); float halo = exp(-9.0 * d) * smoothstep(1.0, 0.5, d); oColour = vec4((vec3(1.0, 0.62, 0.26) * core * 9.0 + vec3(1.0, 0.50, 0.19) * halo * 0.34) * vLit, 0.0); }
`;
/** Light in the dust: a slanting tube under every hole. How long one looks through it tells how bright it is. */
export const BEAM_VERTEX = ROOM_HEAD + /* glsl */`
in vec3 aRound; in vec4 aFrom; in float aLong; out vec3 vN, vW; out float vAlong; flat out float vR;
void main() { vec3 s = uSunAt, t = normalize(cross(abs(s.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0), s)), u = cross(s, t); vN = t * aRound.x + u * aRound.y; vR = aFrom.w; vAlong = aRound.z * aLong; vW = aFrom.xyz + vN * aFrom.w * (1.0 + 0.006 * vAlong) - s * vAlong; gl_Position = projectionMatrix * viewMatrix * vec4(vW, 1.0); }
`;
export const BEAM_FRAGMENT = ROOM_HEAD + /* glsl */`
in vec3 vN, vW; in float vAlong; flat in float vR; out vec4 oColour;
void main() { vec3 v = normalize(uEyeAt - vW); float along = dot(v, uSunAt), across = sqrt(max(1.0 - along * along, 0.02)); vec3 w = (v - uSunAt * along) / across; float thick = pow(abs(dot(normalize(vN), w)), 1.5) * 2.0 * vR / across;
  float drift = 0.75 + 0.25 * sin(dot(vW, vec3(1.3, 2.1, 0.7)) + uSeconds * 0.35) * sin(dot(vW, vec3(-0.7, 1.1, 1.9)) - uSeconds * 0.22), near = smoothstep(0.3, 2.0, distance(uEyeAt, vW)), ahead = 0.55 + 0.9 * pow(max(-along, 0.0), 4.0);
  oColour = vec4(uSunTint_ * uDust * thick * drift * near * ahead * smoothstep(0.0, 0.5, vAlong) * exp(-0.03 * vAlong), 0.0); }
`;

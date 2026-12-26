// How a room looks: stone, plaster, wood and cloth in light that has been worked out beforehand (tools/bake), with the sun's own discs of light drawn live. Everything in the space of the room.
import { DOME, GALLERY, HALL } from "../../inside/dunes";
import { ASHLAR } from "../../inside/form";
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
in vec2 aLight, aLay; in vec3 aTint, aSun; in vec4 aHow;
out vec3 vPos, vNormal_, vTint, vSun; out vec2 vLight, vLay; flat out vec4 vHow;
void main() { vPos = position; vNormal_ = normal; vTint = aTint; vLight = aLight; vLay = aLay; vHow = aHow; vSun = aSun; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
`;
/** Uniforms every material of a room knows. */
export const ROOM_HEAD = /* glsl */`
precision highp float; precision highp sampler2DArray;
uniform vec3 uSunAt, uSunTint_, uSkyTint, uLampTint, uEyeAt; uniform float uSeconds, uDust;
`;
export const ROOM_FRAGMENT = ROOM_HEAD + /* glsl */`
uniform sampler2D uLight, uHue, uWays, uWays2; uniform sampler2DArray uSkins, uStone; uniform vec3 uScale; // how much 1 in each map is: sky, lamps, sun
in vec3 vPos, vNormal_, vTint, vSun; in vec2 vLight, vLay; flat in vec4 vHow;
out vec4 oColour;
${TURN_GLSL}${DUNES_SUN}
void main() {
  vec3 n = normalize(vNormal_), to = uEyeAt - vPos; float dist = length(to); vec3 v = to / dist;
  // Which way the stuff lies on the wall: across and up, from how both change over the picture.
  vec2 lay = vLay, lx = dFdx(vLay), ly = dFdy(vLay); vec3 px = dFdx(vPos), py = dFdy(vPos), cx = cross(py, n), cy = cross(n, px), T = cx * lx.x + cy * ly.x, B = cx * lx.y + cy * ly.y; float size_ = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); T *= size_; B *= size_;
  int skin = int(vHow.x + 0.5); vec4 g; vec2 slope; vec3 colour = vTint; float shade = 1.0, smooth_ = vHow.z, gone = 0.0;
  // Floors are laid in rings round the well, slab by slab, each of a stone of its own; no two are quite alike.
  vec3 tilt = vec3(0.0); bool slabs = vHow.z > 0.23 && vHow.z < 0.3 && n.y > 0.9 && vPos.y < 0.01; float slab = 0.0, joint = 0.0;
  vec2 e_ = vec2(1.0); float r_ = length(vPos.xz), many = 1.0, u_ = 0.0, w_ = fwidth(r_) + 0.002;
  if (slabs) { float row = floor(r_ / 1.15); many = floor(6.2831853 * (row + 0.5) * 1.15 / 1.45); u_ = (turnOf(vPos.zx) / 6.2831853 + 0.5) * many + 0.5 * mod(row, 2.0); slab = fract(sin(row * 12.99 + mod(floor(u_), many) * 78.23) * 4375.5); lay += vec2(slab * 7.0, slab * 13.0); e_ = vec2((0.5 - abs(fract(u_) - 0.5)) * 6.2831853 * r_ / many, (0.5 - abs(fract(r_ / 1.15) - 0.5)) * 1.15); }
  if (skin >= ${ASHLAR}) {
    float kind = vHow.x - ${ASHLAR}.0; vec2 size = kind < 0.5 ? vec2(4.8, 2.4) : kind < 1.5 ? vec2(3.2, 1.6) : kind < 2.5 ? vec2(4.8, 2.4) : vec2(2.4, 1.2), gx = lx / size, gy = ly / size, q = lay / size;
    // (Every time the courses begin anew they are shifted: nobody finds the same stone twice.)
    if (kind < 1.5) q.x += 0.381 * floor(q.y);
    // One looks into the joints: the farther a place lies back, the more it moves as one passes by.
    vec3 vt = vec3(dot(v, normalize(T)), dot(v, normalize(B)), max(dot(v, n), 0.30)); float deep = (kind < 2.5 ? 0.036 : 0.010) * smoothstep(11.0, 5.0, dist) * smoothstep(0.12, 0.35, dot(v, n)); vec2 move = vt.xy / vt.z * deep / size, at = q;
    g = textureGrad(uStone, vec3(at, kind), gx, gy);
    if (deep > 0.0) for (int i = 0; i < 3; i++) { at = q - move * (1.0 - g.b); g = textureGrad(uStone, vec3(at, kind), gx, gy); }
    slope = (g.rg - 0.5) * 3.0 * vHow.w;
    // Right before one's eyes one sees its grains.
    if (dist < 3.5) { float near = smoothstep(3.5, 1.0, dist); vec4 s = textureGrad(uSkins, vec3(lay * 2.3, 1.0), lx * 2.3, ly * 2.3); slope += (s.rg - 0.5) * 0.9 * near; g.a += (s.a - 0.5) * 0.30 * near; }
    float tone = g.a + (kind > 2.5 ? (slab - 0.5) * 0.34 : 0.0), slow = textureGrad(uStone, vec3(at * 0.23 + 0.37, 3.0), gx * 0.23, gy * 0.23).a - 0.5;
    // Darker stone is also redder, and over whole walls the colour drifts a little.
    tone = 0.56 + (tone - 0.56) * 0.62; colour = pow(vTint, vec3(1.0) + vec3(0.35, 0.80, 1.20) * (0.56 - tone) * 1.3) * (0.50 + 0.90 * tone) * (1.0 + vec3(0.12, 0.08, 0.03) * slow);
    shade = kind > 1.5 && kind < 2.5 ? 1.0 : kind < 2.5 ? mix(0.42, 1.0, smoothstep(0.02, 0.62, g.b)) : mix(0.75, 1.0, g.b);
    if (kind > 1.5 && kind < 2.5) {
      // Here and there the plaster has fallen from the blocks, more of it low down where the wall is damp: what is behind lies deeper, and its edge is broken.
      float f = textureGrad(uStone, vec3(lay * vec2(0.031, 0.062) + 0.13, 2.0), gx * 0.15, gy * 0.15).a * 1.6 + textureGrad(uStone, vec3(lay * vec2(0.09, 0.18) + 0.61, 3.0), gx * 0.43, gy * 0.43).a * 0.55 + (textureGrad(uStone, vec3(lay * vec2(0.5, 1.0), 1.0), gx * 2.4, gy * 2.4).a - 0.5) * 0.10, least = ${f(1.375)} + 0.05 * smoothstep(0.3, 2.2, vPos.y), fw = fwidth(f) + 0.003, off_ = smoothstep(least - fw, least + fw, f);
      if (off_ > 0.0) {
        vec4 s = textureGrad(uStone, vec3(q - move * 0.7 + vec2(0.29, 0.0), 0.0), gx, gy); float st = 0.50 + (s.a - 0.56) * 0.6, edge2 = exp(-max(f - least, 0.0) * 26.0); vec3 bare = pow(vTint * 0.93, vec3(1.0) + vec3(0.35, 0.80, 1.20) * (0.56 - st) * 1.3) * (0.44 + 0.85 * st);
        colour = mix(colour * (1.0 + 0.10 * exp(-abs(f - least) * 60.0)), bare, off_); slope = mix(slope, (s.rg - 0.5) * 3.0 * vHow.w, off_); shade = mix(1.0, mix(0.42, 1.0, smoothstep(0.02, 0.62, s.b)) * (1.0 - 0.55 * edge2), off_);
      } else colour *= 1.0 + 0.10 * exp(-abs(f - least) * 40.0);
    }
    // What is carved of one piece is still made of pieces, set end to end.
    if (vHow.y > 0.0) { float x = lay.x / vHow.y, d = abs(fract(x) - 0.5), wj = fwidth(x) , gap = smoothstep(0.5 - 0.005 - 1.2 * wj + 0.006 * (g.b - 0.5), 0.5 - 0.002, d) * clamp(0.02 / max(wj, 1e-4), 0.0, 1.0); colour *= (1.0 - 0.5 * gap) * (0.93 + 0.14 * fract(sin(floor(x + 0.5) * 91.7) * 437.5)); shade *= 1.0 - 0.3 * gap; }
    // Where people walk and lean the foot of a wall is dark and greasy, and sand lies in the corner.
    if (abs(n.y) < 0.5 && vPos.y < 1.2 && vPos.y > -0.5) colour *= mix(vec3(0.66, 0.60, 0.53), vec3(1.0), smoothstep(0.0, 0.55 + 1.3 * (g.a - 0.3), vPos.y));
  } else { vec2 q = lay / vHow.y; g = texture(uSkins, vec3(q, vHow.x)); slope = (g.rg - 0.5) * 1.5 * vHow.w; colour *= (0.80 + 0.40 * g.a) * mix(0.78, 1.0, clamp(g.b * 1.3, 0.0, 1.0)); }
  if (slabs) { // (Their edges are broken, not drawn.)
    float ragged = 0.020 * (g.b - 0.55), d = min(e_.x, e_.y) + ragged, gap = 1.0 - smoothstep(0.006, 0.008 + 1.5 * w_, d), fade = clamp(0.03 / w_, 0.0, 1.0), rim = (1.0 - smoothstep(0.0, 0.055, d)) * fade, a = turnOf(vPos.zx);
    colour *= 1.0 - 0.55 * gap * fade; shade *= 1.0 - 0.35 * gap * fade; smooth_ *= 1.0 - gap; tilt = (e_.x < e_.y ? vec3(cos(a), 0.0, -sin(a)) * sign(fract(u_) - 0.5) : vec3(sin(a), 0.0, cos(a)) * sign(fract(r_ / 1.15) - 0.5)) * rim * 0.30 + vec3(slab - 0.5, 0.0, fract(slab * 7.0) - 0.5) * 0.03; }
  vec3 N = normalize(n - (T * slope.x + B * slope.y) + tilt);
  // What has been worked out, turned to the relief by the direction it mostly comes from.
  vec2 both = texture(uLight, vLight).rg; vec4 hue = texture(uHue, vLight); hue /= max(1.0 - hue, 0.02); both *= both * uScale.xy;
  vec3 s = vec3(hue.x, 1.0, hue.y) * both.x / (0.6 + 0.3 * hue.x + 0.1 * hue.y), l = vec3(hue.z, 1.0, hue.w) * both.y / (0.6 + 0.3 * hue.z + 0.1 * hue.w), sd = texture(uWays, vLight).rgb * 2.0 - 1.0, ld = texture(uWays2, vLight).rgb * 2.0 - 1.0, m = N - n;
  float ks = clamp(1.0 + 1.5 * dot(m, sd) / (0.22 + max(dot(n, sd), 0.0)), 0.25, 2.2), kl = clamp(1.0 + 1.5 * dot(m, ld) / (0.22 + max(dot(n, ld), 0.0)), 0.25, 2.2);
  vec3 sky = s * uSkyTint * ks, lamps = l * uLampTint * kl, sun = vSun * uSunTint_ * (1.0 + 0.6 * dot(m, sd));
  float lit = max(dot(N, uSunAt), 0.0) * (dot(n, uSunAt) > 0.0 ? sunlit(vPos + n * 0.02) : 0.0);
  vec3 light = (sky + lamps + sun) * shade + uSunTint_ * lit * 0.42 * mix(0.6, 1.0, shade), c = colour * light;
  // What is smooth throws back some of it.
  vec3 R = reflect(-v, N); float edge = pow(1.0 - max(dot(N, v), 0.0), 5.0);
  c += smooth_ * (lamps * pow(max(dot(R, normalize(ld + 1e-4)), 0.0), 18.0) * 1.6 + sky * pow(max(dot(R, normalize(sd + 1e-4)), 0.0), 9.0) * 1.2) + smooth_ * edge * (sky + lamps) * 0.5;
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

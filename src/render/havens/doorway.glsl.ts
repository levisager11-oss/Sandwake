// How the gate looks from near by (doorway.ts): lime over squared stone, the cut stones of the arch, old boards, a cloth somebody has woven, and behind it the stair. It has the same light as the haven behind it
// (solid.ts); but what it throws on itself is worked out here for every point of the picture: the picture of a haven's shadows is far too coarse for a cloth at arm's length.
import { GLSL3, ShaderMaterial, type IUniform } from "three";
import { GATE } from "../../inside/table";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, STONE, TIMBER } from "../rocks/skins";
import { TURN_GLSL } from "../sure.glsl";
import * as K from "./kit";
import { CALLS_GLSL, CAST_GLSL, PLACE_GLSL } from "./solid";

const f = (v: number): string => v.toFixed(4), D = GATE.deep, W = GATE.wide;
/** What of its measures (doorway.ts) the light has to know: half the way in, how high its sides stand, how deep the arch is, where the stair begins, where the lamps hang. */
export interface DoorSizes { half: number; bow: number; thick: number; end: number; lamps: { u: number; y: number; n: number } }

const VERTEX = PLACE_GLSL + /* glsl */`
in vec3 aAt; in vec4 aNormal, aOn, aHow;
uniform vec3 uEye; uniform vec4 uDoor; // where it stands in the haven's own space, and how it is turned
out vec3 vPos, vN, vAt; out vec4 vOn; out float vOpen; flat out ivec2 vStuff; flat out float vDice;
vec3 set(vec3 p) { float c = cos(uDoor.w), s = sin(uDoor.w); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
void main() {
  int stuff = int(aHow.x * 255.0 + 0.5), dye = int(aHow.w * 255.0 + 0.5); vec3 p = aAt, n = aNormal.xyz;
  vStuff = stuff == ${K.POLE} ? ivec2(dye, 9) : ivec2(stuff, dye); vDice = aHow.y; vOn = stuff == ${K.POLE} ? vec4(aOn.y, aOn.w * 6.2832 * aOn.x, 0.05, 0.0) : aOn; vOpen = aNormal.w;
  if (stuff == ${K.CLOTH}) {
    // It breathes with the wind that goes down the stair and comes up again: slow swells that run through its folds, and now and then a stronger one.
    float gust = 0.55 + 0.45 * sin(uTime * 0.31 + 1.7 * sin(uTime * 0.13)), a = uTime * 0.9 - aOn.y * 1.5 + aOn.x * 1.3, b = uTime * 1.63 - aOn.y * 2.7 - aOn.x * 2.9;
    float out_ = aOn.z * (0.042 * sin(a) + 0.018 * sin(b) + 0.034 * gust), aside = aOn.z * (0.020 * sin(a * 0.8 + 1.0) + 0.010 * sin(b * 1.2)) * (0.5 + gust);
    p.z += out_; p.x += aside; n = normalize(n + vec3(0.10 * aOn.z * cos(a), 0.12 * aOn.z * cos(b), 0.0));
  }
  vAt = p; vN = n; vPos = uAt.xyz + turned(uDoor.xyz + set(p)); gl_Position = projectionMatrix * viewMatrix * vec4(nearer(vPos, uEye, 0.0), 1.0);
}
`;

const fragment = (z: DoorSizes): string => LIT_GLSL + PLACE_GLSL + CAST_GLSL + CALLS_GLSL + /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform int uLevel;
uniform vec4 uDoor, uLit; uniform float uNight, uCold, uAsh, uGorge, uNear, uOld; uniform vec3 uSalt, uStone; // uNear: how much of it is there; uOld: 1 where nobody lives; uStone: the colour of the stone its arch is cut from
in vec3 vPos, vN, vAt; in vec4 vOn; in float vOpen; flat in ivec2 vStuff; flat in float vDice;
out vec4 oColour;
const vec3 LIME = vec3(0.72, 0.655, 0.55), LINEN = vec3(0.60, 0.52, 0.40), RED = vec3(0.350, 0.118, 0.082), BLUE = vec3(0.050, 0.078, 0.165), OCHRE = vec3(0.47, 0.285, 0.095);
float dice(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.547); }
vec3 set(vec3 p) { float c = cos(uDoor.w), s = sin(uDoor.w); return vec3(c * p.x + s * p.z, p.y, c * p.z - s * p.x); }
vec3 unset(vec3 p) { float c = cos(uDoor.w), s = sin(uDoor.w); return vec3(c * p.x - s * p.z, p.y, c * p.z + s * p.x); }
/** Along a line of a given half width, soft where the picture is too coarse for it. */
float line(float x, float wide, float w) { return (1.0 - smoothstep(wide - w, wide + w, abs(x))) * min(1.0, wide / w); }
/** How far a place in the plane of the wall lies inside of the arch (m; less than 0: outside). */
${TURN_GLSL}
float inside_(vec2 p) { vec2 q = vec2(p.x, max(p.y - ${f(z.bow)}, 0.0)); return ${f(z.half)} - length(q); }

// How much of the sun is left after what the gate throws on itself: the roof's edge, the lamps, and for all that lies behind the wall the arch. (p, l: in its own space.)
float past(vec3 p, vec3 l, float fine) {
  float lit = 1.0, soft = 0.004;
  if (l.z > 0.02) {
    float t = (${f(D)} - p.z) / l.z;
    if (t > 0.012 && abs(p.x) < 1.02 && p.y < 2.9) { // through the whole depth of the arch
      vec3 a = p + l * t, b = p + l * max((${f(D - z.thick)} - p.z) / l.z, 0.0); float w = 0.004 + 0.007 * t; lit = smoothstep(-w, w, inside_(a.xy)) * smoothstep(-w, w, p.z < ${f(D - z.thick)} ? inside_(b.xy) : 1.0) * step(0.0, a.y);
    }
    // The lamps before the wall, and their arms.
    float m = (${f(z.lamps.n)} - p.z) / l.z; if (m > 0.05 && p.y < 3.05) { vec3 q = p + l * m; vec2 d = vec2(abs(q.x) - ${f(z.lamps.u)}, q.y - ${f(z.lamps.y)}); float s = 0.008 + 0.008 * m; if (uOld < 0.5 || q.x < 0.0) lit *= mix(smoothstep(-s, s, length(d * vec2(2.15, 1.0)) - 0.215), 1.0, uNight); } // (not by the moon: nobody would know what that is)
  }
  if (l.y > 0.01) { float t = (3.10 - p.y) / l.y; if (t > 0.01 && p.y < 3.09) { vec3 q = p + l * t; float w = 0.004 + 0.007 * t, in_ = min(${f(W + 0.15)} - abs(q.x), ${f(D + 0.15)} - abs(q.z)); lit *= 1.0 - smoothstep(-w, w, in_); } }
  return lit;
}

// --- The stair behind it: what one looks into through the last arch. It is a vault that goes down as steeply as its steps; which of them a ray meets is found without going down step by step.
const float TREAD = 0.31, RISE = 0.19, FALLS = RISE / TREAD, DEEP = 5.4, SIDE = 0.80, SPRING = 1.55;
vec3 stair(vec3 d, vec2 at, vec3 warm, vec3 day) {
  vec3 from = vec3(at.x, at.y - 0.10, 0.0); d.z = max(d.z, 0.04);
  float up = d.y + FALLS * d.z, tx = ((d.x > 0.0 ? SIDE : -SIDE) - from.x) / (d.x > 0.0 ? max(d.x, 1e-4) : min(d.x, -1e-4)), tz = DEEP / d.z, ts = 1e3;
  // (Tilted so that the slope lies level, its vault is a round one.)
  float a = d.x * d.x + up * up, b = from.x * d.x + (from.y - SPRING) * up, c = from.x * from.x + (from.y - SPRING) * (from.y - SPRING) - SIDE * SIDE, tv = (-b + sqrt(max(b * b - a * c, 0.0))) / max(a, 1e-5);
  float tw = from.y + up * tx > SPRING ? tv : tx;
  if (up < -1e-4) { float i = floor(max(0.0, (RISE - from.y) / up * d.z) / TREAD), low = min(d.y, -1e-4); vec3 h = (-RISE * vec3(i, i + 1.0, i + 2.0) - from.y) / low, q = h * d.z, ends = TREAD * vec3(i + 1.0, i + 2.0, i + 3.0); ts = q.x < ends.x ? h.x : q.y < ends.y ? h.y : h.z; }
  float t = min(min(tw, tz), ts); vec3 h = from + d * t; bool tread = t == ts, end = t == tz; float y = h.y + FALLS * h.z; // (how high over the slope)
  // Its stones: in courses along the walls, in rings in the vault.
  float round_ = turnOf(vec2(abs(h.x), max(y - SPRING, 0.0))) * SIDE; vec2 q = tread ? h.xz * vec2(1.0, 1.0) : end ? h.xy : vec2(h.z, min(y, SPRING) + round_), s = tread ? vec2(0.9, TREAD) : vec2(0.52, 0.27), w = q / s; float row = floor(w.y); w.x += 0.5 * mod(row, 2.0) + 0.3 * dice(vec2(row, 3.0));
  float each = dice(vec2(floor(w.x), row)), fine = clamp(1.4 - 0.22 * h.z, 0.0, 1.0); vec2 e = (0.5 - abs(fract(w) - 0.5)) * s; float joint = tread ? 0.0 : (1.0 - smoothstep(0.001, 0.009 + 0.004 * h.z, min(e.x, e.y))) * fine;
  vec4 S = textureLod(uSkins, vec3(q / 1.9 + 0.2, ${STONE}.0), 1.0 + 0.5 * h.z), g = textureLod(uSkins, vec3(q / 0.7 + each, ${GRAIN}.0), 1.2 + 0.6 * h.z);
  vec3 wall = mix(uStone * 1.05, vec3(0.62, 0.53, 0.41), 0.4) * (0.62 + 0.52 * S.a + 0.42 * (g.a - 0.5) + 0.30 * (each - 0.5)) * (1.0 - 0.42 * joint), n = tread ? vec3(0.0, 1.0, 0.0) : end ? vec3(0.0, 0.0, -1.0) : y < SPRING ? vec3(-sign(h.x), 0.0, 0.0) : -normalize(vec3(h.x, y - SPRING, 0.0));
  if (tread) { float k = fract(h.z / TREAD); wall *= (0.60 + 0.30 * k + 0.42 * smoothstep(0.80, 0.95, k)) * (1.0 + 0.30 * exp(-9.0 * h.x * h.x)); if (d.y < 0.0 && abs(fract(-h.y / RISE + 0.5) - 0.5) > 0.03) wall *= 0.42; }
  else wall *= mix(0.55, 1.0, smoothstep(0.0, 0.7, y)); // (dark where shoulders and hems have rubbed along)
  // A lamp in a hollow of the wall on the way down, and the light of the hall at its foot.
  vec3 lamp = vec3(-SIDE + 0.10, 1.42 - FALLS * 2.35, 2.35), to = lamp - h; float d2 = dot(to, to), niche = tread || end ? 0.0 : step(h.x, 0.0) * smoothstep(0.17, 0.13, length(vec2(h.z - 2.35, (y - 1.47) * 0.75)));
  vec3 light = warm * ((0.30 + 0.70 * max(dot(n, to) / sqrt(d2), 0.0)) * 0.80 / (0.06 + d2) * (0.96 + 0.04 * sin(uTime * 7.0) * sin(uTime * 3.1)) + 1.7 * exp(-1.05 * (DEEP - h.z)) * (tread ? 0.7 : 1.0) + niche * 2.0);
  light += day * exp(-1.25 * h.z) * (tread ? 1.0 : 0.55 + 0.35 * max(-n.z, 0.0)) * smoothstep(-0.2, 0.6, y + 0.2);
  vec3 colour = wall * light;
  if (end) {
    // The arch at its foot, and through it the hall: a pale floor, a shaft of daylight that falls on it as long as it is day, one lamp far off, and the rest is dark.
    float r = length(vec2(h.x, max(0.0, y - 1.30)) / 0.60), in_ = smoothstep(1.02, 0.985, r), far_ = smoothstep(0.02, 0.75, y + 0.20 * abs(h.x)), day_ = (1.0 - uNight) * (1.0 - uOld), shaft = exp(-pow((h.x + 0.16 - 0.34 * (y - 0.25)) / (0.07 + 0.05 * y), 2.0)) * smoothstep(0.16, 0.34, y) * smoothstep(1.7, 0.5, y), pool = exp(-pow((h.x + 0.18) / 0.20, 2.0) - pow((y - 0.20) / 0.055, 2.0));
    vec3 hall = warm * mix(vec3(1.45, 1.38, 1.24), vec3(0.32, 0.26, 0.20), far_) * (0.70 + 0.6 * g.a) + day_ * (vec3(1.0, 0.94, 0.84) * 0.30 * shaft + vec3(1.0, 0.95, 0.86) * 1.5 * pool) + warm * (4.0 * smoothstep(0.022, 0.006, length(vec2(h.x - 0.20, y - 1.02))) + 0.5 * exp(-14.0 * length(vec2(h.x - 0.20, y - 1.02))));
    colour = mix(colour * (1.0 + 1.2 * exp(-9.0 * abs(r - 1.0))), hall, in_);
  }
  // The flame itself, over its bowl, in the air of the passage.
  float along = dot(lamp + vec3(0.03, 0.02, 0.0) - from, d); vec3 miss = from + d * along - lamp - vec3(0.03, 0.02, 0.0); float near = step(along, t + 0.14), core = length(vec2(length(miss.xz) * (1.5 + 9.0 * max(miss.y, 0.0)), miss.y * 0.62)), pot = smoothstep(0.004, -0.004, length(vec2(length(miss.xz), max(-miss.y - 0.035, 0.0) * 1.6)) - 0.055) * step(miss.y, -0.032) * near;
  colour = mix(colour, warm * vec3(0.05, 0.035, 0.02), pot); return colour + warm * near * (smoothstep(0.034, 0.012, core) * 9.0 + 0.30 * exp(-26.0 * length(miss)));
}

void main() {
  // (All that hangs on how things change from one point of the picture to the next is asked for first, and by everybody: Chrome on Windows wants it so.)
  vec2 q = vOn.xy, lx = dFdx(q), ly = dFdy(q); vec3 px = dFdx(vPos), py = dFdy(vPos);
  if (uNear < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= uNear) discard;
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, g0 = normalize(vN); vec3 G = normalize(turned(set(g0))); if (!gl_FrontFacing) { G = -G; g0 = -g0; }
  int stuff = vStuff.x; vec3 cx = cross(py, G), cy = cross(G, px), T = cx * lx.x + cy * ly.x, B = cx * lx.y + cy * ly.y; float size_ = inversesqrt(max(max(dot(T, T), dot(B, B)), 1e-20)); T *= size_; B *= size_;
  float px_ = max(length(lx), length(ly)) * 0.7 + 1e-5, near = smoothstep(9.0, 2.5, dist), risen = reaches(vPos), bright = calls(uDoor.xyz + set(vAt));
  vec3 l = unset(back(uLamp)), warm = uLit.rgb * max(uLit.w, 0.55) * (1.0 - uOld) + uLit.rgb * 1.6 * uOld * bright;
  vec3 powder = mix(mix(mix(SAND, vec3(0.80, 0.785, 0.76), uSalt.z), vec3(0.128, 0.120, 0.113), uAsh), vec3(0.600, 0.395, 0.268), uGorge);
  float front = smoothstep(-0.02, 0.05, vAt.z - ${f(D)}), deep = max(${f(D - 0.02)} - vAt.z, 0.0), inner = abs(vAt.x) < 1.0 ? smoothstep(${f(D)}, ${f(D - z.thick)}, vAt.z) : 0.0, open = vOpen;
  // What of the sun is left after all others have had their share: asked for a little before the wall, where the coarse gate throws nothing on itself.
  float sunny = 0.0;
  if (risen > 0.0) { vec2 c = sunPast(vPos + (inner > 0.0 || front > 0.0 ? turned(set(vec3(0.0, 0.10, ${f(D + 0.62)} - vAt.z))) : G * 0.5), vec3(0.0), uLevel > 1 ? 1.0 : 0.0); sunny = risen * c.x * c.y * smoothstep(-9.0, 9.0, vPos.y - uDune) * past(vAt + g0 * 0.004, l, near) * (uLevel > 0 ? shaded(vPos) : 1.0); }

  if (stuff == ${K.ROOM}) {
    // The wall in which the last arch stands, and what one sees through it.
    vec3 d = unset(back(-V)); d.z = -d.z; vec3 day = around(turned(set(vec3(0.0, 0.0, 1.0))), 0.30) * 0.75;
    vec4 S = texture(uSkins, vec3(vAt.xy / 1.7, ${STONE}.0)), s = texture(uSkins, vec3(vAt.xy / 0.5, ${GRAIN}.0)); vec2 a = vec2(vAt.x, max(vAt.y - ${f(0.10 + 1.55)}, 0.0)); float r = 0.80 - length(a);
    vec3 seen = stair(normalize(d), vAt.xy, warm * (1.0 + 1.3 * bright), day), wall = LIME * (0.80 + 0.4 * (S.a - 0.5) + 0.25 * (s.a - 0.5)) * (day * 0.9 + warm * 0.18 * exp(-1.6 * max(vAt.y - 0.4, 0.0))) * smoothstep(-0.10, 0.02, -r + 0.03) ;
    seen = mix(wall, seen, smoothstep(-0.004, 0.004, r));
    oColour = vec4(through(seen, vPos, V, dist), 1.0); return;
  }
  if (stuff == ${K.LAMP}) {
    // Oiled skin over ribs, a flame behind it: brightest in the middle and low down. Without one it is only brown, and dust lies on it.
    float mid = pow(max(abs(dot(G, V)), 0.0), 1.3), rib = 1.0 - 0.34 * smoothstep(0.16, 0.03, abs(fract(vOn.x + 0.5) - 0.5)), flame = exp(-7.0 * (vOn.y - 0.34) * (vOn.y - 0.34)); vec4 s = texture(uSkins, vec3(vOn.x * 0.17, vOn.y * 0.5, ${STONE}.0)); float cloud = 0.70 + 0.62 * s.a;
    vec3 skin = mix(vec3(0.42, 0.33, 0.215), vec3(0.24, 0.195, 0.145), uOld) * cloud * rib, lit = uSunLight * sunny * (max(dot(G, uLamp), 0.0) + 0.35 * max(-dot(G, uLamp), 0.0) * (1.0 - uOld)) + around(G, 0.9);
    vec3 glow = mix(uLit.rgb, vec3(1.0, 0.90, 0.72), 0.22 * mid * flame) * (0.22 + 1.7 * mid * flame) * (0.5 + 2.2 * uLit.w) * cloud * rib * (0.96 + 0.04 * sin(uTime * 6.3 + vAt.x * 3.0) * sin(uTime * 2.7));
    oColour = vec4(through(skin * lit + glow * (1.0 - uOld) * (0.42 + 0.58 * max(uNight, bright)) * (1.0 + 2.6 * bright), vPos, V, dist), 1.0); return;
  }

  vec3 colour; vec2 slope = vec2(0.0); float shine = 0.0, thin = 0.0, dusty = 0.0; // slope: along T, along B
  if (stuff == ${K.WASH}) {
    // Lime, many coats of it, laid on by hand over stones in courses; here and there it has come off, most of all where damp rises and where corners are rubbed.
    vec4 L = texture(uSkins, vec3(q / 6.1 + 0.37, ${STONE}.0)), S = texture(uSkins, vec3(q / 1.7 + 0.11, ${STONE}.0)), s = texture(uSkins, vec3(q / 0.47, ${GRAIN}.0)), R = texture(uSkins, vec3(q.x / 0.9, q.y / 7.0, ${STONE}.0));
    float low = smoothstep(0.95, 0.0, q.y) * (1.0 - inner), worn = 1.25 * (L.a - 0.5) + 0.95 * (S.a - 0.5) + 0.30 * (s.a - 0.5) + 0.40 * low + 0.22 * smoothstep(0.10, 0.0, vOn.z) + 0.20 * uOld + 0.10 * uAsh, off = smoothstep(0.365, 0.390 + px_, worn), rim = exp(-abs(worn - 0.378) * 34.0) * near;
    vec2 size = vec2(0.56, 0.285), w = q / size; float row = floor(w.y); w.x += 0.5 * mod(row, 2.0) + 0.34 * dice(vec2(row, 7.0)); float each = dice(vec2(floor(w.x), row)); vec2 e = (0.5 - abs(fract(w) - 0.5)) * size; float joint = (1.0 - smoothstep(0.004, 0.012 + px_, min(e.x, e.y) + 0.010 * (S.a - 0.5))) * min(1.0, 0.012 / px_);
    // (The strokes of the brush, and how uneven it always was.)
    float strokes = texture(uSkins, vec3(q.yx * vec2(0.35, 3.1) + 0.7 * (L.xy - 0.5), ${TIMBER}.0)).a - 0.5, runs = smoothstep(0.52, 0.80, R.a + 0.16 * (S.a - 0.5)) * smoothstep(0.4, 2.7, q.y);
    vec3 lime = mix(LIME, powder, 0.06 + 0.10 * uGorge) * (1.0 + 0.20 * (L.a - 0.5) + 0.26 * (S.a - 0.5) + 0.10 * (s.a - 0.5) + 0.10 * strokes * near) * mix(vec3(1.0), vec3(0.80, 0.725, 0.62), 0.55 * runs) * (1.0 - 0.45 * uAsh);
    vec3 bare = uStone * (0.62 + 0.62 * S.a + 0.30 * (s.a - 0.5) + 0.34 * (each - 0.5)) * (1.0 - 0.45 * joint);
    // Hands have made it dark and smooth beside the way in, and at its foot the dust of the place splashes up.
    float hands = (1.0 - inner) * exp(-pow((abs(vAt.x) - 1.30) / 0.16, 2.0) - pow((q.y - 1.18) / 0.34, 2.0)) * front * smoothstep(0.30, 0.65, S.a + 0.2); lime *= mix(vec3(1.0), vec3(0.70, 0.60, 0.48), 0.60 * hands); lime = mix(lime, powder * 0.80, 0.62 * smoothstep(0.55, 0.0, q.y + 0.5 * (S.a - 0.5)) * (1.0 - inner));
    lime *= mix(1.0, 0.70, uOld * smoothstep(0.35, 0.8, L.a + 0.3 * R.a)); colour = mix(lime * (1.0 + 0.12 * rim), bare, off); colour *= 1.0 - 0.35 * rim * off;
    slope = mix((S.xy - 0.5) * 0.55 + (s.xy - 0.5) * 0.50 * near, (S.xy - 0.5) * 0.9 + (s.xy - 0.5) * 1.1 * near, off) + (L.xy - 0.5) * 0.4; open *= mix(1.0, 1.0 - 0.45 * joint, off) * mix(1.0, clamp(s.b * 1.35, 0.0, 1.0), 0.4 * near); dusty = smoothstep(0.75, 0.95, g0.y) * 0.55 * smoothstep(0.35, 0.65, L.a);
  } else if (stuff == ${K.DRESSED}) {
    // Cut stone: every piece from another corner of the quarry, dressed with a toothed chisel, its edges worn round and pale by weather and hands.
    vec4 S = texture(uSkins, vec3(q / 1.15 + vDice * 7.0, ${STONE}.0)), s = texture(uSkins, vec3(q / 0.33 + vDice * 3.0, ${GRAIN}.0)); float a = (vDice - 0.5) * 1.9 + 0.75, trod = vStuff.y == 1 ? 1.0 : 0.0; vec2 c = vec2(cos(a) * q.x + sin(a) * q.y, cos(a) * q.y - sin(a) * q.x);
    float stroke = texture(uSkins, vec3(c * vec2(5.5, 0.9), ${GRAIN}.0)).a, teeth = c.x / 0.0125 + 2.6 * (S.a - 0.5) + 0.5 * sin(c.y * 23.0), see = near * clamp(0.0045 / px_, 0.0, 1.0) * smoothstep(0.42, 0.66, texture(uSkins, vec3(c / vec2(0.75, 0.31), ${STONE}.0)).a + 0.35 * (stroke - 0.5)) * (1.0 - trod) * smoothstep(0.004, 0.03, vOn.z);
    float edge = smoothstep(0.012, 0.002, vOn.z), joint = smoothstep(0.0035, 0.0, vOn.z) * (1.0 - trod), pit = clamp(s.b * 1.35, 0.0, 1.0), tone = 0.5 + 0.85 * (S.a - 0.5) + 0.42 * (s.a - 0.5) * near + 0.30 * (vDice - 0.5);
    colour = uStone * mix(vec3(0.60, 0.555, 0.50), vec3(1.26, 1.25, 1.22), clamp(tone, 0.0, 1.0)) * (1.0 + 0.16 * edge * (1.0 - joint)) * mix(vec3(1.0), vec3(1.05, 0.97, 0.90), step(0.62, vDice));
    slope = (S.xy - 0.5) * 0.85 + (s.xy - 0.5) * 1.15 * near + (0.20 * see * cos(teeth * 6.2832) + 0.30 * near * (1.0 - trod) * (stroke - 0.5)) * vec2(cos(a), sin(a)); colour *= 1.0 - 0.08 * see * (0.5 + 0.5 * sin(teeth * 6.2832)); colour *= mix(1.0, pit, 0.5); colour = mix(colour, uStone * 0.36, joint * 0.85); open *= mix(1.0, pit, 0.6) * (1.0 - 0.5 * joint);
    // The step is hollow and almost polished in its middle; sand lies at both its ends. And under the mouldings rain has drawn its lines.
    if (trod > 0.5) { float way = exp(-pow(vAt.x / 0.42, 2.0)); colour *= mix(0.90, 1.18, way); slope *= 1.0 - 0.55 * way; shine = 0.05 * way; dusty = (1.0 - way) * smoothstep(0.42, 0.62, S.a + 0.25 * (s.a - 0.5)) * 0.75 * smoothstep(0.7, 0.95, g0.y); float crack = line(q.x - 0.31 - 0.05 * sin(q.y * 7.0) - 0.02 * sin(q.y * 23.0), 0.0022, px_); colour *= 1.0 - 0.7 * crack; }
    else { colour *= mix(vec3(1.0), vec3(0.66, 0.60, 0.52), smoothstep(0.50, 0.78, texture(uSkins, vec3(vAt.x / 0.8, vAt.y / 5.0, ${STONE}.0)).a) * 0.6 * front); colour = mix(colour, powder * 0.75, 0.55 * smoothstep(0.42, 0.06, vAt.y + 0.25 * (S.a - 0.5)) * front); dusty = smoothstep(0.8, 0.97, g0.y) * 0.5; if (vAt.y < 1.72 && inner > 0.5) { float held = exp(-pow((vAt.y - 1.15) / 0.36, 2.0)) * smoothstep(0.35, 0.6, S.a + 0.15); colour *= 1.0 - 0.28 * held; shine = 0.03 * held; } }
  } else if (stuff == ${K.BOARD} || stuff == ${K.WOOD}) {
    // Boards that were sawn by hand: grain and cracks along them, silver where weather reaches them, brown where it does not, greasy where they are pulled shut.
    vec2 c = vec2(q.x / 1.45 + vDice * 7.0, (floor(vDice * 17.0) + 0.06 + 0.88 * clamp(q.y / 0.2 + 0.5, 0.0, 1.0)) * 0.25); vec4 g = texture(uSkins, vec3(c, ${TIMBER}.0)), h = texture(uSkins, vec3(q.x / 0.52 + vDice, q.y / 0.105 + vDice * 3.0, ${TIMBER}.0)), S = texture(uSkins, vec3(q / 1.3 + vDice, ${STONE}.0));
    float tone = 0.55 + 0.95 * (g.a - 0.55) + 0.45 * (h.a - 0.5) * near + 0.34 * (vDice - 0.5), edge = smoothstep(0.012, 0.001, vOn.z) * vOn.w, wet = smoothstep(0.42, 0.0, q.x + 0.3 * (S.a - 0.5)) * vOn.w;
    colour = mix(vec3(0.085, 0.061, 0.043), mix(vec3(0.440, 0.325, 0.215), vec3(0.355, 0.325, 0.285), 0.35 + 0.65 * uOld), smoothstep(0.10, 0.95, tone)); colour = mix(colour, colour * 1.45 + 0.02, edge * 0.7); colour *= mix(1.0, 0.55, wet) * mix(0.45, 1.0, clamp(g.b * 1.35, 0.0, 1.0)); colour *= 1.0 - 0.45 * uAsh;
    slope = (g.xy - 0.5) * 0.85 + (h.xy - 0.5) * 0.75 * near; shine = 0.03;
    if (vStuff.y != 9 && vOn.w > 0.5) {
      // Three rows of nails, two in every board; each has bled a little rust.
      float r0 = abs(q.x - 0.40), r1 = abs(q.x - 1.30), r2 = abs(q.x - 1.86), row = r0 < r1 ? q.x - 0.40 : r1 < r2 ? q.x - 1.30 : q.x - 1.86; vec2 at = vec2(row, abs(q.y) - 0.052); float far_ = length(at), head = 1.0 - smoothstep(0.0095 - px_ * 0.5, 0.0095 + px_ * 0.5, far_), under = smoothstep(0.022, 0.009, length(at + vec2(0.004, 0.0))) * (1.0 - head);
      float bled = smoothstep(0.007, 0.001, abs(at.y)) * smoothstep(-0.17, -0.008, row) * step(row, 0.0) * smoothstep(0.35, 0.65, h.a + 0.2); colour = mix(colour, colour * vec3(0.62, 0.42, 0.30), 0.75 * bled); colour *= 1.0 - 0.45 * under; colour = mix(colour, vec3(0.085, 0.060, 0.045) * (0.7 + 0.6 * h.a), head); slope += head * at / 0.0095 * vec2(1.0, sign(q.y)) * 1.15; shine = mix(shine, 0.28, head);
      float hand = exp(-pow((q.x - 1.02) / 0.20, 2.0)) * smoothstep(-0.75, -0.95, -deep - 0.02); colour *= 1.0 - 0.30 * hand; shine += 0.05 * hand;
    }
  } else if (stuff == ${K.IRON}) {
    vec4 g = texture(uSkins, vec3(q / 0.42 + vDice * 5.0, ${RUST}.0)); bool brass = vStuff.y == 1; float edge = smoothstep(0.004, 0.0005, vOn.z);
    colour = brass ? mix(vec3(0.360, 0.235, 0.085), vec3(0.135, 0.098, 0.052), smoothstep(0.38, 0.80, g.a + 0.25 * uOld)) : mix(vec3(0.050, 0.047, 0.047), vec3(0.155, 0.088, 0.055), smoothstep(0.34, 0.78, g.a + 0.12 * uOld)) * (1.0 + 0.9 * edge); slope = (g.xy - 0.5) * (brass ? 0.25 : 0.7); shine = brass ? 0.45 : 0.16;
    if (vStuff.y == 0 && vOn.w > 0.5) { float x = q.x - 0.055 - 0.115 * clamp(floor((q.x - 0.055) / 0.115 + 0.5), 0.0, 4.0); vec2 at = vec2(x, q.y); float r = length(at), head = 1.0 - smoothstep(0.0105 - px_ * 0.5, 0.0105 + px_ * 0.5, r); slope += head * at / 0.0105 * 1.1; colour *= 1.0 - 0.45 * smoothstep(0.017, 0.011, r) * (1.0 - head); colour = mix(colour, vec3(0.088, 0.066, 0.052), head * 0.7); shine = mix(shine, 0.34, head); }
  } else if (stuff == ${K.CLOTH}) {
    // Wool: yarn that is now thick, now thin, along and across; bands of other yarn near its hem, with a zigzag in the broad one; paler on the folds, for the sun has had them longest.
    float cord = vStuff.y > 1 ? 1.0 : 0.0; vec2 p = vec2(q.x, q.y); vec4 a = texture(uSkins, vec3(p * vec2(0.9, 13.0), ${GRAIN}.0)), b = texture(uSkins, vec3(p * vec2(13.0, 0.9), ${GRAIN}.0)), S = texture(uSkins, vec3(p / 1.9 + 0.3, ${STONE}.0));
    float pitch = 0.0052, seen = near * clamp(1.6 - px_ / (0.36 * pitch), 0.0, 1.0); vec2 k = p / pitch * 3.14159, c = sin(k); slope = vec2(cos(k.x) * sign(c.y), cos(k.y) * sign(c.x)) * 0.42 * seen + (S.xy - 0.5) * 0.35;
    vec3 dye = mix(mix(RED, BLUE, uCold), vec3(0.50, 0.415, 0.31), uOld * 0.86), other = mix(LINEN, dye * 1.15 + 0.03, uOld * 0.6), third = mix(mix(BLUE, RED, uCold), dye * 0.72, uOld * 0.8); float y = p.y + 0.006 * (S.a - 0.5), w = px_ + 0.0015;
    float broad = 1.0 - smoothstep(0.085 - w, 0.085 + w, abs(y - 0.30)), lines_ = line(y - 0.185, 0.011, w) + line(y - 0.415, 0.011, w) + line(y - 0.150, 0.004, w) + line(y - 0.450, 0.004, w) + line(abs(y - 1.72) - 0.030, 0.006, w) + line(y - 2.27, 0.007, w), zig = abs(fract(p.x / 0.062) - 0.5) * 0.062, teeth = line(y - 0.274 - zig, 0.0055, w) + line(y - 0.302 - zig, 0.0030, w);
    colour = mix(dye, third, broad); colour = mix(colour, mix(other, OCHRE, 0.35 * (1.0 - uOld)), clamp(lines_ + teeth, 0.0, 1.0)); if (cord > 0.5) { colour = LINEN * 0.75; float turn_ = sin((q.x * 1.0 + q.y * 0.9) * 420.0); slope = vec2(turn_ * 0.5 * seen); colour *= 0.85 + 0.15 * turn_ * seen; }
    float yarn = a.a + b.a - 1.0, fold = vOn.w; colour *= (1.0 + 0.62 * yarn) * (1.0 + 0.42 * (S.a - 0.5)) * (1.0 - 0.20 * seen * (0.5 + 0.5 * c.x * c.y)); colour = mix(colour, dot(colour, vec3(0.35, 0.5, 0.15)) * vec3(1.25, 1.05, 0.82) + 0.035, 0.26 * smoothstep(-0.2, 0.9, fold)); colour = mix(colour, powder * 0.62, 0.40 * smoothstep(0.16, 0.0, p.y + 0.08 * (S.a - 0.5)) * (1.0 - cord));
    open *= mix(0.50, 1.0, smoothstep(-0.5, 0.35, fold)); thin = 0.42 * (1.0 - cord);
    if (uOld > 0.5) { float hole = texture(uSkins, vec3(p * vec2(0.30, 0.16) + 0.17, ${STONE}.0)).a + 0.22 * (b.a - 0.5) + 0.16 * (a.a - 0.5), hem = texture(uSkins, vec3(p.x * 0.55, 0.31, ${RUST}.0)).a - 0.5, low_ = vAt.x < 0.65 ? 0.62 : 1.45; if (hole > 0.725 + 0.10 * smoothstep(0.7, 2.2, p.y) || vAt.y < low_ + 0.40 + 1.5 * hem + 0.25 * (b.a - 0.5)) discard; }
  } else {
    // Sand, sorted by the wind into small ripples.
    vec4 S = texture(uSkins, vec3(q / 3.1, ${STONE}.0)), s = texture(uSkins, vec3(q / 0.31, ${GRAIN}.0)); float r = sin((q.y * 1.0 + 0.35 * q.x) * 62.0 + 9.0 * (S.a - 0.5) + 1.5 * sin(q.x * 5.0)) * clamp(0.02 / px_ - 0.5, 0.0, 1.0); slope = vec2(0.16 * r * 0.35 + (s.x - 0.5) * 0.4, 0.16 * r + (s.y - 0.5) * 0.4); colour = powder * (0.90 + 0.30 * (S.a - 0.5) + 0.25 * (s.a - 0.5));
  }
  colour = mix(colour, powder * 0.95, dusty);
  vec3 N = normalize(G - (T * slope.x + B * slope.y)); if (dot(N, V) < 0.0) N = normalize(N - 1.02 * dot(N, V) * V);

  // Light: the sky that is left in there, the sun, its own lamps, and what comes up the stair.
  float hall = exp(-0.85 * deep); vec3 way_in = turned(set(vec3(0.0, 0.15, 1.0)));
  vec3 white = -uAsh * uBounce * (0.22 - 0.19 * N.y) * (0.35 + 0.65 * open) + uSalt.z * uBounce * vec3(0.34, 0.58, 0.99) * (0.25 - 0.21 * N.y) * (0.35 + 0.65 * open); float sky = 1.22;
  if (uGorge > 0.5) { white += vec3(0.585, 0.355, 0.235) * (uSunLight * (0.10 + 0.30 * max(uLamp.y, 0.0)) * risen + max(uSky0, 0.0) * 0.55) * (0.22 + 0.50 * open); sky = 0.80; }
  vec3 lit = around(N, open) * sky + white; lit = mix(lit, mix(around(normalize(N + way_in * 0.8), open) * sky + white, around(way_in, 0.70) * sky * (0.40 + 0.60 * max(dot(N, way_in), 0.0)), 0.60) * hall, inner);
  float nl = max(dot(G, uLamp), 0.0) > 0.0 ? 1.0 : 0.0; lit += uSunLight * sunny * (rough(N, V) * nl + thin * max(-dot(N, uLamp), 0.0) * 0.8);
  vec3 gN = unset(back(N)); float shone = 0.0;
  if (uOld < 0.5) for (int i = 0; i < 2; i++) { vec3 to_ = vec3(i == 0 ? ${f(-z.lamps.u)} : ${f(z.lamps.u)}, ${f(z.lamps.y - 0.02)}, ${f(z.lamps.n)}) - vAt; float d2 = dot(to_, to_), c = dot(gN, to_) / sqrt(d2); shone += (thin > 0.0 ? 0.25 + 0.6 * abs(c) : max(c * 0.92 + 0.08, 0.0)) / (0.30 + 0.62 * d2) * mix(1.0, 0.35 * hall, inner); }
  lit += uLit.rgb * uLit.w * shone * 0.62 * (1.0 + 2.6 * bright) * (0.95 + 0.05 * sin(uTime * 6.0 + vAt.x) * (1.0 - uCold));
  // (The glow of the stair lies on whatever stands in the way in, on the inner side of the arch and on the step.)
  { vec3 to_ = vec3(-0.35, 0.95, ${f(z.end - 0.9)}) - vAt; float d2 = dot(to_, to_), c = dot(gN, to_) / sqrt(d2), sees = smoothstep(0.10, -0.25, vAt.z - ${f(D)}) + 0.30 * step(abs(vAt.x), 1.2) * step(vAt.y, 0.2); lit += warm * (thin > 0.0 ? 0.10 + 0.55 * max(c, 0.0) + 0.50 * max(-c, 0.0) : max(c * 0.9 + 0.1, 0.0)) * sees * 0.62 / (0.30 + 0.55 * d2) * (1.0 + 1.3 * bright); }
  vec3 seen = colour * lit; if (shine > 0.0) { vec3 H = normalize(uLamp + V); seen += uSunLight * sunny * shine * pow(max(dot(N, H), 0.0), 26.0) + shine * around(reflect(-V, N), open) * 0.5 * mix(1.0, hall, inner) + shine * warm * inner * pow(max(dot(reflect(-V, N), turned(set(vec3(-0.2, 0.1, -1.0)))), 0.0), 6.0) * 0.8; }
  // (Wool is never smooth: along its edges the finest hairs catch the light.)
  if (thin > 0.0) seen += colour * lit * 0.45 * pow(1.0 - max(dot(N, V), 0.0), 2.5);
  oColour = vec4(through(seen, vPos, V, dist), 1.0);
}
`;

export function doorwayMaterial(shared: Record<string, IUniform>, own: Record<string, IUniform>, sizes: DoorSizes): ShaderMaterial {
  return new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: fragment(sizes), uniforms: { ...shared, ...own }, side: 2 });
}

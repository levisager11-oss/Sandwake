// How the trader's ship looks: deck and hulls of boards that have been boats before, bags of gas under a hundred old sails sewn together, wings of cloth through which the sun shines, ropes, iron, clay, carpets, lamps.
// It is lit like everything out there (render/rocks/lit.glsl.ts). What it throws shadows with on itself is one picture of it as the light sees it, in its own space; its wings are never still, so their shade is worked out here.
import { CLOTH, CLAY, IRON, LAMP, POLE, ROPE, SACK, WOOD, BOARD } from "../havens/kit";
import { LIT_GLSL } from "../rocks/lit.glsl";
import { GRAIN, RUST, STONE, TIMBER } from "../rocks/skins";
import { TURN_GLSL } from "../sure.glsl";
import { WING } from "../../world/trader-form";
import { MOVES_GLSL, TILLS } from "./goat";

/** What there is only on this ship (see havens/kit.ts for the others): the deck, the planks of its hulls, the cloth of its bags and that of its fin and wings, carpets, wicker and straw. */
export const DECKING = 40, PLANKS = 41, BAGCLOTH = 42, SAIL = 43, CARPET = 44, WICKER = 45, /** The coat of an animal; with a dye: its hooves, its eyes. */ COAT = 46;
const f = (v: number): string => v.toFixed(4);

/** From the ship's own space into the scene, and back for directions. */
export const SHIP_GLSL = /* glsl */`
uniform mat4 uShip; uniform mat3 uShipTurn;
vec3 turned(vec3 p) { return uShipTurn * p; }
vec3 back(vec3 p) { return p * uShipTurn; }
`;
/** The stroke of the two pairs of wings (see strokeOf in world/trader-form.ts): angle at the shoulder, bend, twist, and how fast they go up. */
export const STROKE_GLSL = /* glsl */`
uniform vec4 uStroke[2];
float before(float s) { float q = s * s; return 2.6 + 9.6 * s - 15.2 * q - 4.6 * q * q * q; }
float behind(float s) { float q = s * s; return -(10.4 + 1.6 * s + 5.6 * q - 9.8 * q * q * s); }
`;
/** How much of the sun gets past the ship's own things to a place in its space, along `l`. `uShipCast`: how near to the light it is there (see shade.ts). */
export const PAST_GLSL = STROKE_GLSL + /* glsl */`
uniform highp sampler2D uShipCast; uniform vec4 uShipX, uShipY, uShipZ; uniform vec2 uShipSize; // texels along a side, how much of it is seen
float castNear(vec2 at, float d) {
  ivec2 i = ivec2(floor(at)); vec2 q = at - vec2(i);
  vec4 r = vec4(texelFetch(uShipCast, i, 0).r, texelFetch(uShipCast, i + ivec2(1, 0), 0).r, texelFetch(uShipCast, i + ivec2(0, 1), 0).r, texelFetch(uShipCast, i + ivec2(1, 1), 0).r);
  r = clamp((r - d - 0.10) * 6.0, 0.0, 1.0); return 1.0 - mix(mix(r.x, r.y, q.x), mix(r.z, r.w, q.x), q.y);
}
float pastThings(vec3 p, vec3 n, float soft) {
  if (uShipSize.y <= 0.0) return 1.0;
  vec4 q = vec4(p + n * 0.09, 1.0); vec2 at = vec2(dot(q, uShipX), dot(q, uShipY)); if (max(abs(at.x), abs(at.y)) > 0.985) return 1.0;
  float d = dot(q, uShipZ); at = (at * 0.5 + 0.5) * uShipSize.x - 0.5; float s = castNear(at, d);
  if (soft > 0.0) s = (s + castNear(at + vec2(1.1, 0.5) * soft, d) + castNear(at + vec2(-0.5, 1.1) * soft, d) + castNear(at + vec2(-1.1, -0.5) * soft, d) + castNear(at + vec2(0.5, -1.1) * soft, d)) * 0.2;
  return mix(1.0, s, uShipSize.y);
}
// The shade of the four wings: each is flat enough for that. Where the way to the light goes through its plane, and whether that lies on it.
float pastWings(vec3 p, vec3 l, float least) {
  float lit = 1.0;
  for (int k = 0; k < 4; k++) {
    float side = (k & 1) == 0 ? -1.0 : 1.0; vec4 w = uStroke[k >> 1]; float g = w.x + w.y * 0.32, zc = k < 2 ? ${f(-WING.z)} : ${f(WING.z)}; vec3 from = vec3(side * ${f(WING.x)}, ${f(WING.y)}, zc), u = vec3(side * cos(g), sin(g), 0.0), n = vec3(-side * sin(g), cos(g), 0.0);
    float ln = dot(l, n), t = dot(from - p, n) / (abs(ln) < 1e-3 ? 1e-3 : ln); if (t < least) continue;
    vec3 h = p + l * t - from; float s = dot(h, u) / ${f(WING.long)}, a = -h.z, soft = 0.12 + 0.006 * t; if (s < 0.0 || s > 1.0) continue;
    lit *= 1.0 - 0.86 * smoothstep(-soft, soft, before(s) - a) * smoothstep(-soft, soft, a - behind(s)) * smoothstep(0.0, 0.01 + soft / 44.0, 1.0 - s) * smoothstep(0.0, 0.02, s);
  }
  return lit;
}
`;

/** Cloth, wood and all else, in the light. Everything asked for here is in the ship's own space, but `V` and the light. */
const STUFF_GLSL = /* glsl */`
precision highp sampler2DArray;
uniform sampler2DArray uSkins; uniform int uLevel; uniform float uTime, uNight;
uniform vec4 uLit; // colour of the lamps' light, and how strong it is at this hour
const vec3 DYES[9] = vec3[9](vec3(0.56, 0.485, 0.375), vec3(0.105, 0.145, 0.235), vec3(0.47, 0.29, 0.10), vec3(0.33, 0.095, 0.062), vec3(0.055, 0.056, 0.070), vec3(0.43, 0.26, 0.20), vec3(0.23, 0.25, 0.185), vec3(0.17, 0.115, 0.08), vec3(0.72, 0.655, 0.55));
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 4375.8545); }
/** A line of a given width every so often, soft where the picture is too coarse for it. */
float line(float x, float wide) { float w = fwidth(x) * 0.75 + 0.002; return (1.0 - smoothstep(wide - w, wide + w, abs(x))) * min(1.0, wide / w); }

// What one of the old sails was dyed: most are bare, some keep a colour that the sun has nearly taken.
vec3 dyeOf(float d) { return d < 0.42 ? DYES[0] : d < 0.70 ? DYES[8] : d < 0.79 ? DYES[2] : d < 0.87 ? DYES[5] : d < 0.925 ? DYES[6] : d < 0.955 ? DYES[1] : d < 0.98 ? DYES[7] : DYES[3]; }
/** Signs that were painted on them once: a sun, a wave, an eye, a moon, a boat, bars. p: -1 to 1. */
float signOn(vec2 p, float which) {
  float r = length(p), s;
  if (which < 1.0) s = min(abs(r - 0.42) - 0.09, max(abs(fract(turnOf(p) * 1.909859) - 0.5) * 0.5236 * r - 0.05, abs(r - 0.78) - 0.16));
  else if (which < 2.0) s = abs(p.y - 0.24 * sin(p.x * 5.2)) - 0.10;
  else if (which < 3.0) s = min(max(length(p + vec2(0.0, 0.55)) - 1.0, max(length(p - vec2(0.0, 0.55)) - 1.0, 0.10 - abs(max(length(p + vec2(0.0, 0.55)), length(p - vec2(0.0, 0.55))) - 0.97))), r - 0.24);
  else if (which < 4.0) s = max(r - 0.78, 0.62 - length(p - vec2(0.34, 0.12)));
  else if (which < 5.0) s = min(max(length(p - vec2(0.0, 0.38)) - 0.92, p.y + 0.18), max(abs(p.x + 0.04) - 0.05, abs(p.y - 0.30) - 0.52));
  else s = max(abs(abs(p.x) - 0.36) - 0.13, abs(p.y) - 0.74);
  float w = fwidth(s) + 0.015; return smoothstep(w, -w, s) * smoothstep(1.02, 0.94, max(abs(p.x), abs(p.y)));
}
/** A great cloth sewn together from old sails. c: where on it (m), \`size\`: about how large one of them is. Colour, and in \`rib\` how much its seams and patches stand out (x along, y across), \`dark\`: what lies in a fold. */
vec3 sewn(vec2 c, vec2 size, float seed, float dist, out vec2 rib, out float dark) {
  // (Each course has its own widths; no two seams meet.)
  float row = floor(c.y / size.y + 0.13 * sin(c.x * 0.21 + seed * 9.0)), y = c.y / size.y + 0.13 * sin(c.x * 0.21 + seed * 9.0) - row, r = hash(vec2(row, seed * 17.0)), wide = size.x * (0.72 + 0.62 * hash(vec2(row, seed * 5.0 + 3.0))), x0 = c.x / wide + r * 7.0 + 0.05 * sin(c.y * 1.7), id = floor(x0), x = x0 - id;
  float each = hash(vec2(id * 1.7 + seed, row * 3.1)), other = hash(vec2(id + 9.0, row * 2.3 + seed * 4.0)), ex = min(x, 1.0 - x) * wide, ey = min(y, 1.0 - y) * size.y, near = 1.0 - smoothstep(60.0, 240.0, dist);
  vec4 T = texture(uSkins, vec3(c / 13.0 + each * 7.0, ${STONE}.0)), L = texture(uSkins, vec3(c / 47.0 + seed, ${STONE}.0)), w = texture(uSkins, vec3(((each < 0.5 ? c : c.yx) * vec2(0.42, 0.21) + each * 9.0), ${TIMBER}.0));
  vec3 dye = dyeOf(each), pale = vec3(0.565, 0.490, 0.390); float faded = clamp(0.56 + (T.a - 0.5) * 0.9 + 0.26 * other, 0.25, 0.95); vec3 colour = mix(dye, pale, faded);
  // Stripes it had as a sail, here and there.
  if (other > 0.80) colour = mix(colour, mix(DYES[int(each * 53.0) & 7], pale, 0.45), 0.55 * smoothstep(0.02, 0.10, abs(fract((other > 0.9 ? c.x : c.y) / 0.62) - 0.5) - 0.24) * (1.0 - smoothstep(0.3, 1.0, fwidth(c.x) + fwidth(c.y))));
  // What was painted on it.
  if (hash(vec2(id * 3.0 + 1.0, row * 5.0 + seed)) > 0.80) { vec2 p = (vec2(x, y) - 0.5) * vec2(wide, size.y) / (0.44 * min(wide, size.y)); float a = (hash(vec2(row, id)) - 0.5) * 0.9, k = cos(a), q = sin(a); p = mat2(k, q, -q, k) * p; colour = mix(colour, mix(DYES[each < 0.5 ? 3 : 1], pale, 0.28), signOn(p, hash(vec2(id, row + 40.0)) * 6.0) * smoothstep(0.24, 0.62, T.a + 0.25 * (w.a - 0.5)) * 0.72); }
  // Patches, sewn on where it had torn.
  vec2 g = c / vec2(4.3, 3.4) + seed * 11.0, gi = floor(g), gf = g - gi - 0.5; float has = hash(gi + 0.7), turn = (hash(gi + 5.0) - 0.5) * 0.7; vec2 at = (gf - (vec2(hash(gi + 1.0), hash(gi + 2.0)) - 0.5) * 0.45) * vec2(4.3, 3.4); at = mat2(cos(turn), sin(turn), -sin(turn), cos(turn)) * at;
  vec2 half_ = vec2(0.32 + 0.55 * hash(gi + 3.0), 0.28 + 0.42 * hash(gi + 4.0)); float in_ = min(half_.x - abs(at.x), half_.y - abs(at.y)), on = has > 0.58 ? smoothstep(-0.012 - fwidth(in_), 0.012, in_) : 0.0; vec3 patch_ = mix(dyeOf(hash(gi + 6.0)), pale, 0.30 + 0.30 * T.a); colour = mix(colour, patch_ * (0.92 + 0.2 * hash(gi + 8.0)), on);
  // The seams: folded over, pale along the fold, dark in the stitches, and dust has settled along them.
  float seam = max(line(ex - 0.055, 0.045), line(ey - 0.055, 0.045)), stitch = max(line(ex, 0.018), line(ey, 0.018)) , edge = has > 0.58 ? line(in_, 0.022) : 0.0, run = ex < ey ? c.y : c.x, thread = step(0.45, fract(run * 7.0)) * (1.0 - smoothstep(9.0, 26.0, dist));
  colour *= 1.0 + 0.10 * seam * near; colour *= 1.0 - (0.34 * stitch + 0.40 * edge) * mix(0.55, 1.0, near) - 0.30 * thread * line(ex - 0.10, 0.010); colour *= mix(1.0, 0.86, smoothstep(0.45, 0.0, min(ex, ey)) * smoothstep(0.35, 0.65, T.a) * 0.8);
  rib = vec2(ex < 0.12 ? (x < 0.5 ? 1.0 : -1.0) * smoothstep(0.12, 0.0, ex) : 0.0, ey < 0.12 ? (y < 0.5 ? 1.0 : -1.0) * smoothstep(0.12, 0.0, ey) : 0.0) * near;
  // Clouds of sun and dirt over all of it together, and the threads.
  colour *= (0.84 + 0.34 * L.a) * (0.72 + 0.56 * w.a) * (0.94 + 0.14 * other); dark = smoothstep(0.62, 0.35, T.b);
  return colour;
}
/** Boards side by side. c: along them, across them (m). Colour; how much of a seam is there (x), which board it is (y), how pale it is worn (z). */
vec3 boards(vec2 c, float wide, float seed, float loose, float dist, out vec3 how, out vec2 rib) {
  float x = c.y / wide, id = floor(x), q = x - id, own = hash(vec2(id, seed * 57.0)), near = 1.0 - smoothstep(0.4, 1.7, fwidth(c.y) / wide);
  vec2 size = vec2(3.6, wide * 4.0); vec4 g = textureGrad(uSkins, vec3(c.x / size.x + own * 7.0, (floor(own * 39.0) + 0.02 + 0.96 * q) * 0.25, ${TIMBER}.0), dFdx(c) / size, dFdy(c) / size);
  float seam = max(line(min(q, 1.0 - q) * wide, 0.0075), line((fract(c.x / 5.2 + own * 9.0) - 0.5) * 5.2, 0.007)), nail = (1.0 - smoothstep(0.010, 0.016 + fwidth(c.x), length(vec2((fract(c.x / 1.3 + 0.5) - 0.5) * 1.3, (abs(q - 0.5) - 0.27) * wide)))) * (1.0 - smoothstep(6.0, 18.0, dist));
  float tone = 0.55 + (g.a - 0.5) * 0.85 + 0.46 * (own - 0.5) * near + 0.24 * (loose - 0.5); how = vec3(seam, own, g.a); rib = vec2(g.x - 0.5, g.y - 0.5 - (q - 0.5) * 0.30 * near);
  return mix(vec3(0.088, 0.076, 0.064), vec3(0.392, 0.352, 0.296), smoothstep(0.08, 0.98, tone)) * mix(0.55, 1.0, clamp(g.b * 1.35, 0.0, 1.0)) * (1.0 - 0.72 * seam) * (1.0 - 0.6 * nail);
}
/** What is painted on the deck for whoever comes to land, and how worn it is: rings, strokes, a dark heart; and a line where the free place ends. */
vec2 marks(vec2 p, float soft) {
  float r = length(p), turn = turnOf(p) * 1.909859, ring = smoothstep(-soft, soft, 0.42 - abs(r - 8.4)), thin = smoothstep(-soft, soft, 0.09 - abs(r - 9.4)) + smoothstep(-soft, soft, 0.09 - abs(r - 7.4)), stroke = smoothstep(-soft, soft, 0.20 - abs(fract(turn + 0.5) - 0.5) * 0.5236 * r) * smoothstep(-soft, soft, 0.9 - abs(r - 10.7));
  float ends = smoothstep(-soft, soft, 0.15 - abs(abs(p.y) - 13.1)) * smoothstep(-soft, soft, 0.62 - abs(fract(p.x / 1.9) - 0.5) * 1.9) * smoothstep(12.4, 12.2, abs(p.x));
  return vec2(clamp(max(max(ring, thin), max(stroke, ends)), 0.0, 1.0), smoothstep(-soft, soft, 1.7 - r) + smoothstep(-soft, soft, 0.10 - abs(r - 2.6)));
}
/** A carpet: borders, a field with a row of figures. p: from its middle (m), half_: half its size, d: its own dice. */
vec3 carpet(vec2 p, vec2 half_, float d, float dist) {
  vec3 a = DYES[d < 0.45 ? 3 : d < 0.75 ? 1 : 7], b = DYES[d < 0.45 ? 1 : d < 0.75 ? 3 : 2], c = DYES[8]; vec2 e = half_ - abs(p); float in_ = min(e.x, e.y), fine = 1.0 - smoothstep(0.02, 0.10, fwidth(p.x) + fwidth(p.y));
  vec2 q = vec2(p.x, p.y + 0.0), cell = vec2(0.62, 0.62), k = abs(fract(q / cell + 0.5) - 0.5) * cell; float dia = k.x + k.y, fig = max(smoothstep(0.02, 0.0, abs(dia - 0.20) - 0.030), smoothstep(0.02, 0.0, dia - 0.085)); vec3 colour = mix(a, mix(b, c, 0.25), fig * 0.85 * mix(0.45, 1.0, fine));
  float mid = smoothstep(0.03, 0.0, abs(length(p / vec2(1.0, 1.35)) - 0.42) - 0.05) + smoothstep(0.03, 0.0, length(p / vec2(1.0, 1.35)) - 0.20); colour = mix(colour, c * 0.8, clamp(mid, 0.0, 1.0) * 0.8);
  if (in_ < 0.34) { float along = e.x < e.y ? p.y : p.x, tooth = abs(fract(along / 0.19) - 0.5) * 0.19; colour = in_ < 0.05 ? c * 0.75 : in_ < 0.25 ? mix(b, c * 0.85, smoothstep(0.012, 0.0, abs(in_ - 0.15) - tooth) * fine) : in_ < 0.29 ? c * 0.8 : a * 0.6; }
  return mix(colour, vec3(dot(colour, vec3(0.30, 0.56, 0.14))) * vec3(1.10, 0.98, 0.82), 0.42) * 0.80;
}
`;

const VERTEX = LIT_GLSL + SHIP_GLSL + STROKE_GLSL + MOVES_GLSL + /* glsl */`
in vec3 aAt; in vec4 aNormal, aOn, aHow;
uniform vec4 uWind; // the air as the ship meets it, in its own space: which way (x, z), how strong, and the angle at which the fin stands
uniform float uTime, uSmall, uThere;
uniform vec3 uShipEye; // the eye in its own space
out vec3 vPos, vNormal, vOwn; out vec4 vOn; out vec2 vBake; flat out ivec2 vStuff; flat out float vDice, vThere;
void main() {
  int stuff = int(aHow.x * 255.0 + 0.5), dye = int(aHow.w * 255.0 + 0.5); vec3 p = aAt, n = aNormal.xyz; vec2 wind = uWind.xy * uWind.z; float what = aOn.w; if (what > ${TILLS + 0.5}) moves(p, n, what, uTime);
  if (stuff == ${CLOTH}) {
    // Waves run down the cloth and push it out to one side, stronger in a gust.
    float amp = aOn.z, beat = uTime * 2.6 + aOn.w * 6.2832 + aOn.y * 0.62 - aOn.x * 0.35, gust = 0.55 + 0.45 * sin(uTime * 0.61 + aOn.w * 11.0 + p.x * 0.05);
    vec3 across = normalize(cross(vec3(0.0, 1.0, 0.02), n)), down = cross(n, across); float into = dot(wind, n.xz), wave = sin(beat) + 0.30 * sin(beat * 1.83 + aOn.x * 1.1);
    p += n * amp * (0.30 * wave * gust * uWind.z + 0.55 * into * (0.4 + 0.6 * gust)) + vec3(wind.x, 0.0, wind.y) * amp * 0.25 * gust; float slope = -0.24 * gust * amp * uWind.z * (0.62 * cos(beat) + 0.40 * cos(beat * 1.83 + aOn.x * 1.1)); n = normalize(n - down * slope + across * slope * 0.7);
  } else if (stuff == ${ROPE}) {
    float amp = aOn.z; p += vec3(wind.x, 0.0, wind.y) * amp * (0.6 + 0.4 * sin(uTime * 0.9 + aOn.w * 6.28)) + vec3(wind.y, 0.35, -wind.x) * amp * 0.5 * sin(uTime * 1.7 + aOn.w * 6.28);
    vec3 to = uShipEye - p; float far = length(to), wide = max(aOn.y, far * 0.00040); vec3 side = cross(n, to / far); side = dot(side, side) > 1e-4 ? normalize(side) : vec3(1.0, 0.0, 0.0);
    p += side * aOn.x * wide * smoothstep(2600.0, 1500.0, far); n = normalize(to / far + vec3(0.0, 0.7, 0.0) + side * aOn.x * 0.6);
  } else if (stuff == ${POLE}) p += n * max(0.0, distance(p, uShipEye) * 0.00036 - aOn.x);
  else if (stuff == ${BAGCLOTH}) p += n * (0.10 * sin(uTime * 0.8 + p.z * 0.14 + p.x) + 0.13 * uStroke[p.z < 0.0 ? 0 : 1].w * sin(p.z * 0.35)) * aOn.z; // (gas breathes, and every beat goes through it)
  // The fin and the tiller turn together round the stern post.
  if (p.z > 38.55 && p.y < -1.25 && abs(p.x) < 1.6 || what > ${TILLS - 0.5} && what < ${TILLS}.5) { float c = cos(uWind.w), s = sin(uWind.w); vec2 q = vec2(p.x, p.z - 38.6); p.xz = vec2(c * q.x + s * q.y, 38.6 - s * q.x + c * q.y); n.xz = vec2(c * n.x + s * n.z, c * n.z - s * n.x); }
  vStuff = stuff == ${POLE} ? ivec2(dye, 0) : ivec2(stuff, dye); vDice = aHow.y; vOn = stuff == ${POLE} ? vec4(aOn.y, aOn.w * 6.2832 * aOn.x, p.y, 0.0) : aOn;
  bool small = aNormal.w < 0.0; vBake = vec2(small ? -aNormal.w - 0.008 : aNormal.w, aHow.z * aHow.z * 2.0); vThere = uThere * (small ? uSmall : 1.0);
  vOwn = p; vNormal = turned(n); vPos = (uShip * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;

/** The end of both shaders: light on a colour. */
const LIGHT_GLSL = /* glsl */`
vec3 lightOn(vec3 colour, vec3 N, vec3 G, vec3 V, float open, float back_, float shine, float lamps, float least) {
  float risen = reaches(vPos), sunny = risen;
  if (sunny > 0.0) { vec3 l = back(uLamp); sunny *= pastThings(vOwn, back(G) * (back_ > 0.3 ? 1.6 : 1.0), uLevel > 2 ? 1.0 : 0.0) * pastWings(vOwn, l, least) * keen(vPos); }
  vec3 lit = uSunLight * sunny * (rough(N, V) + back_ * max(-dot(N, uLamp), 0.0) * 0.7) + around(N, open) * 1.18;
  colour *= lit + uLit.rgb * uLit.w * lamps * (0.94 + 0.06 * sin(uTime * 6.0 + vOwn.x * 0.8 + vOwn.z)) * 2.0;
  if (shine > 0.0) colour += uSunLight * sunny * shine * pow(max(dot(N, normalize(uLamp + V)), 0.0), 24.0);
  return colour;
}
`;
/** The sharp shadow of one's own aircraft: that of the lamp that lights it (three.js draws it for the aircraft itself; here it falls on the deck as well). */
export const KEEN_GLSL = /* glsl */`
uniform highp sampler2DShadow uKeen; uniform mat4 uKeenAt; uniform vec2 uKeenOn; // how much of it, and one texel
float keen(vec3 p) {
  if (uKeenOn.x <= 0.0) return 1.0;
  vec4 q = uKeenAt * vec4(p, 1.0); q.xyz /= q.w; if (max(abs(q.x - 0.5), abs(q.y - 0.5)) > 0.49 || q.z > 1.0) return 1.0; q.z -= 0.0015; float t = uKeenOn.y;
  return mix(1.0, 0.25 * (texture(uKeen, q.xyz + vec3(-t, -0.4 * t, 0.0)) + texture(uKeen, q.xyz + vec3(0.4 * t, -t, 0.0)) + texture(uKeen, q.xyz + vec3(t, 0.4 * t, 0.0)) + texture(uKeen, q.xyz + vec3(-0.4 * t, t, 0.0))), uKeenOn.x);
}
`;
const FRAGMENT = LIT_GLSL + SHIP_GLSL + TURN_GLSL + PAST_GLSL + KEEN_GLSL + STUFF_GLSL + /* glsl */`
in vec3 vPos, vNormal, vOwn; in vec4 vOn; in vec2 vBake; flat in ivec2 vStuff; flat in float vDice, vThere;
out vec4 oColour;
${LIGHT_GLSL}
float dice(float n) { return fract(sin(vDice * 91.7 + n * 47.3) * 437.58); }
void main() {
  if (vThere < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= vThere) discard;
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal); int stuff = vStuff.x;
  if (stuff != ${LAMP} && !gl_FrontFacing) G = -G;
  // The skins are laid on from the side a place faces most.
  vec3 own = back(G), a = abs(own); bool flat_ = a.y > 0.72, aside = a.x > a.z; vec2 q = flat_ ? vOwn.xz : aside ? vOwn.zy : vOwn.xy;
  vec3 tx = turned(!flat_ && aside ? vec3(0.0, 0.0, 1.0) : vec3(1.0, 0.0, 0.0)), ty = flat_ ? turned(vec3(0.0, 0.0, 1.0)) : vec3(0.0, 1.0, 0.0);
  // Along and across what is laid in rows, in the scene.
  vec3 px = dFdx(vPos), py = dFdy(vPos), cx = cross(py, G), cy = cross(G, px); float det = dot(px, cx); det = abs(det) < 1e-12 ? 1e-12 : det; cx /= det; cy /= det; vec2 ox = dFdx(vOn.xy), oy = dFdy(vOn.xy); vec3 au = cx * ox.x + cy * oy.x, av = cx * ox.y + cy * oy.y; au /= max(length(au), 1e-6); av /= max(length(av), 1e-6);
  vec3 N = G, colour = vec3(0.235, 0.190, 0.140); /* rope */ float open = vBake.x, back_ = 0.0, shine = 0.0; vec4 T = texture(uSkins, vec3(q / 9.0 + 0.37, ${STONE}.0));
  if (stuff == ${ROPE}) { colour *= 0.8 + 0.4 * T.a; }
  else if (stuff == ${DECKING}) {
    // Old boards, trodden pale where all walk and where aircraft come down; sand lies in the seams.
    vec3 how; vec2 rib; float walked = max(smoothstep(4.2, 1.2, abs(vOwn.x)), smoothstep(13.5, 7.0, length(vOwn.xz))); colour = boards(vOn.xy, 0.283, vDice, T.a, dist, how, rib); float wear = (how.z - 0.5) * 1.1 + (T.a - 0.5) * 1.5 + 0.45 * (how.y - 0.5);
    colour = mix(colour, colour * 1.24 + vec3(0.030, 0.026, 0.020), walked * smoothstep(0.30, 0.65, T.a)); N = normalize(N - (au * rib.x + av * rib.y) * 0.62);
    // Spilled oil, scorched wood, what a hundred landings have scraped off.
    vec4 S = texture(uSkins, vec3(vOwn.xz / 23.0 + 0.11, ${STONE}.0)); colour *= 1.0 - 0.42 * smoothstep(0.60, 0.80, S.a + 0.2 * (T.a - 0.5));
    if (abs(vOwn.z) < 14.0) { vec2 paint = marks(vOwn.xz, 0.03 + dist * 0.0012); colour = mix(colour, vec3(0.70, 0.665, 0.60), paint.x * smoothstep(-0.50, 0.14, wear + 0.04) * 0.86); colour = mix(colour, vec3(0.060, 0.050, 0.044), paint.y * smoothstep(-0.5, 0.1, wear + 0.15) * 0.82); }
    open *= 1.0 - 0.45 * how.x; colour = mix(colour, SAND * 0.86, smoothstep(0.60, 0.82, S.b * 0.4 + T.a * 0.7) * 0.42 * (0.4 + 0.6 * how.x + 0.3 * step(how.z, 0.4)) * step(0.7, own.y));
  } else if (stuff == ${PLANKS}) {
    // A hull: planks from stem to stern, tarred below, above that the paint it had as a boat, and streaks from every nail. vOn: along, around from its rim (m), how far up from the keel (0 to 1), how far from its bow (m).
    vec3 how; vec2 rib; colour = boards(vOn.xy, 0.245, vDice, T.a, dist, how, rib); N = normalize(N - (au * rib.x + av * rib.y) * 0.62); float loose = (T.a - 0.5) * 0.9 + (how.z - 0.5) * 0.7 + 0.25 * (how.y - 0.5), up = vOn.z;
    vec4 R = texture(uSkins, vec3(vOn.x / 9.0 + vDice, vOn.y / 34.0, ${RUST}.0)); vec3 paint = mix(DYES[8], DYES[vStuff.y], vStuff.y == 8 ? 0.0 : 0.74) * (0.72 + 0.4 * how.z);
    float painted = smoothstep(0.56, 0.60, up + 0.02 * loose) * smoothstep(-0.18, 0.12, loose + 0.10); colour = mix(colour, paint, painted * 0.82); float strake = smoothstep(0.012, 0.0, abs(up - 0.60) - 0.028) * smoothstep(-0.35, 0.0, loose); colour = mix(colour, mix(DYES[8], DYES[(vStuff.y + 2) & 7], 0.35), strake * 0.75);
    float tar = smoothstep(0.55, 0.50, up + 0.03 * loose); colour = mix(colour, mix(vec3(0.030, 0.027, 0.025), vec3(0.112, 0.098, 0.084), clamp(0.5 + loose, 0.0, 1.0)), tar * 0.86);
    // Two eyes at the bow, so that it finds its way.
    if (vOn.w < 5.0) { vec2 e = vec2(vOn.w - 2.7, (vOn.y - 1.05) * 1.25); float r = length(e * vec2(0.72, 1.0)), w = fwidth(r) + 0.01; colour = mix(colour, mix(DYES[8] * 1.05, colour, 0.18), smoothstep(0.52 + w, 0.52 - w, r) * (0.6 + 0.4 * smoothstep(-0.4, 0.1, loose))); colour = mix(colour, vec3(0.040, 0.044, 0.060), max(smoothstep(0.24 + w, 0.24 - w, r), smoothstep(w, -w, abs(r - 0.49) - 0.035)) * 0.88); }
    colour *= mix(1.0, 0.62, smoothstep(0.50, 0.80, R.a)); open *= 1.0 - 0.45 * how.x; colour = mix(colour, SAND * 0.8, 0.25 * smoothstep(0.3, 0.0, up) * T.a);
  } else if (stuff == ${BAGCLOTH} || stuff == ${SAIL}) {
    vec2 rib; float dark; bool bag = stuff == ${BAGCLOTH}; colour = sewn(vOn.xy, bag ? vec2(6.4, 2.9) : vec2(5.2, 2.6), vDice, dist, rib, dark); N = normalize(N + (au * rib.x + av * rib.y) * 0.42);
    if (bag) {
      // Drawn in under a sling it lies in folds that run out from the rope. On top the sun has bleached it and dust lies there; below, what has run down has left its streaks.
      float gathered = 1.0 - vOn.z, ph = vOn.y * 5.2 + 2.0 * T.a + vDice * 9.0; N = normalize(N + av * cos(ph) * 0.42 * gathered * (1.0 - smoothstep(160.0, 420.0, dist))); open *= 1.0 - 0.34 * gathered * (0.5 + 0.5 * sin(ph));
      colour = mix(colour, colour * 1.12 + vec3(0.05, 0.043, 0.034), smoothstep(0.2, 0.9, own.y)); float run = smoothstep(0.48, 0.80, texture(uSkins, vec3(vOwn.z / 7.0, vOwn.y / 46.0, ${RUST}.0)).a + 0.12 * (T.a - 0.5)); colour *= mix(vec3(1.0), vec3(0.64, 0.555, 0.455), run * smoothstep(0.85, 0.1, abs(own.y)) * 0.85); back_ = 0.16;
    } else back_ = 0.62;
    open *= 1.0 - 0.25 * dark;
  } else if (stuff == ${CLOTH}) {
    vec2 c = vOn.xy; vec4 w = texture(uSkins, vec3(c * vec2(0.42, 0.21) + vDice * 7.0, ${TIMBER}.0)), W = texture(uSkins, vec3(c / 13.0 + vDice, ${STONE}.0)); float style = dice(21.0), taut = step(1.5, mod(vOn.w, 4.0));
    if (vOn.w > 7.5 && vOn.w < 12.0) { vec2 n = abs(fract(c / 0.30 + 0.12 * sin(c.yx * 1.7 + vDice * 9.0)) - 0.5) * 0.30, w_ = min(fwidth(c) * 0.75 + 0.002, vec2(1.0)), cover = (1.0 - smoothstep(0.014 - w_, 0.014 + w_, n)) * min(vec2(1.0), 0.026 / w_); if (max(cover.x, cover.y) < 0.12 + 0.76 * fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715))))) discard; colour = vec3(0.20, 0.165, 0.12); }
    else {
      // Bands woven across it near its hem; or a few wide stripes along it.
      float v = c.y * (0.85 + 0.4 * dice(22.0)), band = style < 0.5 ? line(v - 0.55, 0.10) + line(v - 0.95, 0.045) + line(v - 1.65, 0.26) * step(0.3, dice(25.0)) : style < 0.86 ? smoothstep(0.02, 0.10, abs(fract(c.x * 0.62 + dice(26.0)) - 0.5) - 0.24) * 0.8 : 0.0; colour = mix(DYES[vStuff.y], DYES[style < 0.3 ? 0 : 8] * 0.85, clamp(band, 0.0, 1.0) * 0.6);
      float ph = c.x * (3.2 + 1.6 * dice(27.0)) + 1.5 * sin(c.y * 0.45 + vDice * 20.0) + 0.7 * sin(c.y * 1.1 + c.x), fold = (1.0 - taut) * (1.0 - smoothstep(100.0, 300.0, dist)); G = normalize(G + au * cos(ph) * 0.27 * fold); open *= 1.0 - 0.16 * fold * (0.5 - 0.5 * sin(ph));
      float faded = clamp(0.50 + (W.a - 0.5) * 0.9 + 0.14 * dice(24.0), 0.0, 0.88); colour = mix(colour, vec3(0.52, 0.44, 0.35), faded) * (0.75 + 0.5 * w.a); N = normalize(G - (au * (w.x - 0.5) + av * (w.y - 0.5)) * 0.25); back_ = 0.62;
      // (Here and there it has been mended.)
      vec2 g = c / 1.7 + vDice * 11.0, gi = floor(g), gf = abs((g - gi - 0.5) * 1.7) - vec2(0.13 + 0.16 * hash(gi), 0.12 + 0.12 * hash(gi + 3.0)); if (hash(gi + 7.0) > 0.80) { float in_ = -max(gf.x, gf.y), e = fwidth(in_); colour = mix(colour, mix(DYES[int(hash(gi + 5.0) * 7.9)], vec3(0.50, 0.42, 0.33), 0.5) * (0.75 + 0.5 * w.a), smoothstep(-e, e, in_)); colour *= 1.0 - 0.4 * line(in_, 0.012); }
    }
  } else if (stuff == ${CARPET}) { colour = carpet(vOn.xy, vOn.zw, vDice, dist); vec4 w = texture(uSkins, vec3(vOn.xy / 1.7 + vDice, ${GRAIN}.0)); colour = mix(colour, vec3(0.44, 0.365, 0.275), 0.22 + 0.42 * T.a) * (0.60 + 0.68 * w.a); N = normalize(G - (au * (w.x - 0.5) + av * (w.y - 0.5)) * 0.35); }
  else if (stuff == ${WOOD}) {
    vec4 g = texture(uSkins, vec3(vOn.x / 7.0 + vDice * 3.0, vOn.y / 2.1 + vDice, ${TIMBER}.0)); colour = mix(vec3(0.085, 0.066, 0.050), vec3(0.365, 0.305, 0.238), smoothstep(0.10, 0.92, g.a + 0.34 * (vDice - 0.5))) * mix(0.4, 1.0, clamp(g.b * 1.35, 0.0, 1.0)); if (vStuff.y > 0) colour = mix(colour, mix(DYES[vStuff.y], DYES[8], 0.18) * (0.6 + 0.5 * g.a), 0.75 * smoothstep(0.28, 0.55, T.a + 0.3 * (g.a - 0.5)));
    N = normalize(G - (tx * (g.y - 0.5) + ty * (g.x - 0.5)) * 0.9); open *= 0.9;
  } else if (stuff == ${BOARD}) { vec3 how; vec2 rib; colour = boards(vOn.xy, 0.20, vDice, T.a, dist, how, rib); if (vStuff.y > 0 && vStuff.y < 9) colour = mix(colour, mix(DYES[vStuff.y], DYES[8], 0.2) * (0.6 + 0.5 * how.z), 0.75 * smoothstep(0.32, 0.58, T.a + 0.4 * (how.z - 0.5))); N = normalize(N - (au * rib.x + av * rib.y) * 0.62); open *= 1.0 - 0.45 * how.x; }
  else if (stuff == ${IRON}) { vec4 g = texture(uSkins, vec3(q / 3.7 + vDice, ${RUST}.0)); colour = mix(vec3(0.042, 0.042, 0.046), vec3(0.165, 0.112, 0.080), smoothstep(0.30, 0.90, g.a)); if (vStuff.y == 2) colour = mix(vec3(0.420, 0.285, 0.100), vec3(0.160, 0.115, 0.060), smoothstep(0.40, 0.85, g.a)); N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.8); shine = vStuff.y == 2 ? 0.22 : 0.10; }
  else if (stuff == ${CLAY}) { vec4 g = texture(uSkins, vec3(vOn.xy / 2.7 + vDice, ${GRAIN}.0)); colour = mix(vec3(0.34, 0.185, 0.105), vec3(0.42, 0.30, 0.20), vDice) * (0.65 + 0.7 * g.a); if (vStuff.y == 4) colour = mix(colour * 0.82, vec3(0.035, 0.030, 0.027), 0.60 * smoothstep(0.35, 0.75, 0.5 * T.a + 0.5 * g.a + 0.28 * own.y)); else if (vStuff.y == 8) colour = mix(vec3(0.36, 0.30, 0.225), vec3(0.70, 0.64, 0.54), clamp(0.45 + 0.9 * (T.a - 0.5) + 0.7 * (g.a - 0.5), 0.0, 1.0)); else colour = mix(colour, DYES[vDice > 0.5 ? 8 : 4], step(abs(fract(vOn.y * 1.7 + vDice) - 0.5), 0.07) * 0.5 * step(0.3, dice(3.0))); N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.4); shine = 0.02; }
  else if (stuff == ${SACK}) { vec4 g = texture(uSkins, vec3(q / 1.3 + vDice, ${GRAIN}.0)); vec4 w = texture(uSkins, vec3(vOn.xy * vec2(0.42, 0.31) + vDice * 5.0, ${TIMBER}.0)); colour = mix(DYES[vStuff.y], vec3(0.43, 0.355, 0.255), 0.58 + 0.30 * (T.a - 0.5)) * (0.52 + 0.45 * g.a + 0.30 * w.a); N = normalize(G - (tx * (g.x - 0.5) + ty * (g.y - 0.5)) * 0.8 - (au * (w.x - 0.5) + av * (w.y - 0.5)) * 0.7); }
  else if (stuff == ${COAT}) {
    // Long pale hair with brown over the back and the head, darker and matted below.
    vec4 g = texture(uSkins, vec3(vOn.y * 2.1 + vDice, vOn.x * 0.9 + vOn.y * 0.7, ${TIMBER}.0)), h = texture(uSkins, vec3(vOn.xy * vec2(0.8, 1.3) + 0.3, ${STONE}.0)); colour = mix(vec3(0.47, 0.415, 0.330), vec3(0.165, 0.098, 0.055), smoothstep(0.50, 0.62, h.a + 0.16 * own.y + 0.10 * (g.a - 0.5))) * (0.50 + 0.85 * g.a); if (vStuff.y == 1) colour = vec3(0.060, 0.048, 0.040); if (vStuff.y == 2) { colour = vec3(0.09, 0.055, 0.020); shine = 0.6; } N = normalize(N + (au * (g.y - 0.5) + av * (g.x - 0.5)) * 0.9); back_ = 0.12;
  } else if (stuff == ${WICKER}) {
    // Withies woven over and under; or, with a dye, straw and feathers.
    vec4 g = texture(uSkins, vec3(vOn.xy / 0.9 + vDice, ${TIMBER}.0)); vec2 w = vOn.xy / vec2(0.055, 0.026); float over = sin(3.14159 * (w.x + floor(w.y))), fine = 1.0 - smoothstep(0.3, 1.2, fwidth(w.y));
    if (vStuff.y > 0) { colour = (vStuff.y == 1 ? vec3(0.46, 0.36, 0.17) : vStuff.y == 2 ? vec3(0.42, 0.20, 0.09) : vStuff.y == 3 ? vec3(0.55, 0.50, 0.42) : vec3(0.42, 0.045, 0.030)) * (0.55 + 0.85 * g.a); } else { colour = mix(vec3(0.17, 0.115, 0.060), vec3(0.42, 0.315, 0.185), clamp(0.5 + 0.5 * over * fine + 0.6 * (g.a - 0.5), 0.0, 1.0)); open *= 1.0 - 0.4 * fine * (0.5 - 0.5 * over); N = normalize(N + av * cos(6.28318 * fract(w.y)) * 0.3 * fine); }
  }
  vec3 seen;
  if (stuff == ${LAMP}) {
    // Oiled skin round a flame: brightest in the middle.
    float mid = pow(abs(dot(G, V)), 1.6); vec3 glow = mix(uLit.rgb, vec3(1.0, 0.93, 0.80), 0.16 * mid) * (0.30 + 1.2 * mid) * (0.12 + 2.5 * uLit.w * mix(0.25, 1.0, uNight));
    seen = mix(vec3(0.40, 0.255, 0.125), vec3(0.50, 0.385, 0.235), clamp(T.a * 1.5 - 0.25, 0.0, 1.0)) * (uSunLight * reaches(vPos) * 0.25 + around(G, 0.9)) * (1.0 - uNight) * 0.8 + glow * (0.45 + 0.55 * uNight);
  } else {
    // Dust lies on whatever is flat.
    if (stuff != ${DECKING} && stuff != ${BAGCLOTH} && stuff != ${CARPET} && stuff != ${ROPE}) colour = mix(colour, SAND * 0.92, smoothstep(0.80, 0.98, own.y + (T.a - 0.5) * 0.5) * 0.36);
    seen = lightOn(colour, N, G, V, open, back_, shine, vBake.y, stuff == ${DECKING} ? 0.5 : 1.5);
  }
  oColour = vec4(through(seen, vPos, V, dist), 1.0);
}
`;

const WING_VERTEX = LIT_GLSL + SHIP_GLSL + STROKE_GLSL + /* glsl */`
in vec3 aAt, aOff, aNormal; in vec4 aOn, aHow; in vec4 aWing; // which side, how far ahead or astern, which pair, its dice
uniform float uThere; uniform vec3 uShipEye;
out vec3 vPos, vNormal, vOwn; out vec4 vOn; flat out ivec2 vStuff; flat out float vDice, vThere; out float vOpen;
void main() {
  // aAt: how far out (0 to 1), how far ahead of its spar (m), how much it bellies between two ribs. aOff and aNormal: outwards, up, ahead, as the wing lies there.
  vec4 k = uStroke[int(aWing.z + 0.5)]; float s = aAt.x, a = aAt.y, g0 = k.x + k.y * s * 0.5, g = k.x + k.y * s, w = k.z * s, front = before(s), hind = behind(s), arch = sin(3.14159 * clamp((a - hind) / max(front - hind, 0.1), 0.0, 1.0));
  vec3 t = vec3(cos(g), sin(g), 0.0), n = normalize(vec3(-sin(g) * cos(w), cos(g) * cos(w), -sin(w))), c = normalize(cross(t, n)); if (c.z < 0.0) c = -c;
  vec3 p = vec3(${f(WING.long)} * s * cos(g0), ${f(WING.long)} * s * sin(g0) + a * sin(w) + 0.5 * arch, a);
  // Air under it on the way down, over it on the way up.
  p += n * aAt.z * (0.10 - 0.55 * k.w); vec3 off = aOff; float far = distance(uShipEye, vec3(aWing.x * (${f(WING.x)} + p.x), ${f(WING.y)} + p.y, aWing.y - p.z)), r = length(off); if (r > 1e-4) off *= max(1.0, far * 0.00036 / r);
  p += t * off.x + n * off.y + c * off.z; vec3 m = normalize(t * aNormal.x + n * aNormal.y + c * aNormal.z);
  p = vec3(aWing.x * (${f(WING.x)} + p.x), ${f(WING.y)} + p.y, aWing.y - p.z); m = vec3(aWing.x * m.x, m.y, -m.z);
  vStuff = ivec2(int(aHow.x + 0.5), int(aHow.w + 0.5)); vDice = fract(aHow.y + aWing.w); vThere = uThere; vOpen = aHow.z; vOn = aOn; vOwn = p; vNormal = turned(m); vPos = (uShip * vec4(p, 1.0)).xyz; gl_Position = projectionMatrix * viewMatrix * vec4(vPos, 1.0);
}
`;
const WING_FRAGMENT = LIT_GLSL + SHIP_GLSL + TURN_GLSL + PAST_GLSL + KEEN_GLSL + STUFF_GLSL + /* glsl */`
in vec3 vPos, vNormal, vOwn; in vec4 vOn; flat in ivec2 vStuff; flat in float vDice, vThere; in float vOpen;
out vec4 oColour;
${LIGHT_GLSL}
void main() {
  if (vThere < 1.0 && fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) >= vThere) discard;
  vec3 to = uEye - vPos; float dist = length(to); vec3 V = to / dist, G = normalize(vNormal); int stuff = vStuff.x; bool sail = stuff == ${SAIL}; if (dot(G, V) < 0.0) G = -G;
  vec3 px = dFdx(vPos), py = dFdy(vPos), cx = cross(py, G), cy = cross(G, px); float det = dot(px, cx); det = abs(det) < 1e-12 ? 1e-12 : det; cx /= det; cy /= det; vec2 ox = dFdx(vOn.xy), oy = dFdy(vOn.xy); vec3 au = cx * ox.x + cy * oy.x, av = cx * ox.y + cy * oy.y; au /= max(length(au), 1e-6); av /= max(length(av), 1e-6);
  vec3 N = G, colour; float open = vOpen, back_ = 0.0;
  if (sail) {
    // vOn: outwards and ahead (m), how near the next rib is (0 on it, 1 half way to the next), how near the hem (m).
    vec2 rib; float dark; colour = sewn(vOn.yx, vec2(6.2, 2.05), vDice, dist, rib, dark); N = normalize(N + (av * rib.x + au * rib.y) * 0.40); float taut = 1.0 - smoothstep(0.0, 0.55, vOn.z);
    // Drawn over its ribs: a bright line on each, folds that run off to both sides; seen against the light the ribs are dark in it.
    float ph = vOn.y * 3.1 + 1.6 * sin(vOn.x * 0.8 + vDice * 7.0); N = normalize(N + av * cos(ph) * 0.20 * taut * (1.0 - smoothstep(120.0, 360.0, dist))); float bone = smoothstep(0.10, 0.02, vOn.z); colour *= mix(1.0, 1.16, bone); back_ = 0.95 * (1.0 - 0.75 * bone) * (0.65 + 0.7 * smoothstep(0.2, 0.7, colour.r));
    float hem = line(vOn.w - 0.10, 0.05); colour *= 1.0 - 0.32 * hem; open *= 0.94 - 0.15 * dark;
    // At its hind edge the wind has begun to take it apart.
    float torn = texture(uSkins, vec3(vOn.x * 0.11 + vDice * 9.0, 0.4, ${RUST}.0)).a; if (vOn.w < 0.6 * (torn - 0.46)) discard;
  } else if (stuff == ${ROPE}) colour = vec3(0.235, 0.190, 0.140);
  else if (stuff == ${IRON}) colour = vec3(0.070, 0.060, 0.054);
  else { vec4 g = texture(uSkins, vec3(vOn.x / 7.0 + vDice * 3.0, vOn.y / 2.1 + vDice, ${TIMBER}.0)); colour = mix(vec3(0.085, 0.066, 0.050), vec3(0.375, 0.312, 0.240), smoothstep(0.10, 0.92, g.a + 0.2 * (vDice - 0.5))) * mix(0.4, 1.0, clamp(g.b * 1.35, 0.0, 1.0)); N = normalize(N - (au * (g.y - 0.5) + av * (g.x - 0.5)) * 0.7); /* (lashed with rope every few metres) */ float lash = smoothstep(0.02, 0.0, abs(fract(vOn.x / 3.7) - 0.5) * 3.7 - 0.22) * step(0.5, vOn.z); colour = mix(colour, vec3(0.26, 0.21, 0.15) * (0.7 + 0.5 * sin(vOn.x * 90.0)), lash * 0.9); }
  vec3 seen = lightOn(colour, N, G, V, open, back_, 0.0, 0.0, 2.5);
  if (sail) { // The sun behind it: it glows, and what lies under it is lit warm.
    float sunny = reaches(vPos) * pastThings(vOwn, back(-G), 0.0); seen += colour * colour * uSunLight * sunny * max(-dot(G, uLamp), 0.0) * back_ * 0.55; }
  oColour = vec4(through(seen, vPos, V, dist), 1.0);
}
`;
export const shipShaders = { vertex: VERTEX, fragment: FRAGMENT }, wingShaders = { vertex: WING_VERTEX, fragment: WING_FRAGMENT };

// The open sea: its waves one by one (see swell.ts), how the sky and the sun stand in it, what is white on it, and how it breaks on a beach and washes
// round rock.
import { SHORE } from "./strand.glsl";
import { UNEVEN, WAVES } from "./swell";
import { FALL } from "../world/lands";

const f = (v: number): string => Number.isInteger(v) ? v.toFixed(1) : String(v);
/** So high the open sea stands on a beach between two waves (m): where the sand is nearly level that is some way up. */
const STILL = 0.30;
/** The beach before a cliff: how wide it is (m), as in `coast` in lands.ts. */
const BEACH = 85;
/** How far out from the foot of the cliff the sea stands still where the sand lies `heap` metres high there: the way back out of a smoothstep. (The shader works out the same.) */
export const stillAt = (heap: number): number => BEACH * (0.5 + Math.sin(Math.asin(1 - 2 * Math.min(1, STILL / Math.max(heap, 0.01))) / 3));
/** Where the water meets the rock of a stack, told as in COAST_GLSL. */
const FOOT = FALL - 2;
const FIRST = WAVES[0], TURN = 2 * Math.PI;
/** Of the waves one sees come in there are so many for each of the first swell: shorter ones run before and behind it. */
const OFTEN = 1.5, OMEGA = FIRST.quick * OFTEN;
/** Over a beach that falls off evenly waves get slower and closer: as they run in they turn over so many times the root of the way (1/sqrt(m)), counted from a little way up. */
const CLOSER = 2 * OMEGA / Math.sqrt(9.81 / 28) / TURN, UP = 6;

/** Needs GROUND_GLSL (or its light and air), GROWN_GLSL and, for the surf, `noise`. */
export const SEA_GLSL = /* glsl */`
uniform vec4 uWave[${WAVES.length}], uAgo[${WAVES.length}];
uniform sampler2D uChop;
uniform float uTurns; // so many crests of the first swell have come by
// lean: how the water slopes; high: how high it stands (m); piled: how much of it the waves push together there, which is where they break, and the same a moment ago and longer ago; rest: how uneven it is by all that is too fine to be told apart.
struct Sea { vec2 lean; float high, piled, rest; vec2 before; };
// Each wave is worked out, and not looked up: so it is known exactly how much of it is left in a pixel, which is long and narrow far out. Nothing flickers then, and nothing turns to mush.
// (gusts: where each of them is high just now and where low: else a few waves of one height would weave a cloth. bent: no crest is straight for long.)
Sea seaAt(vec2 p, vec2 px, vec2 py, vec4 gusts, vec2 bent) {
  Sea o = Sea(vec2(0.0), 0.0, 0.0, ${UNEVEN.toFixed(6)}, vec2(0.0));
  float a = dot(px, px), b = dot(py, py), c = dot(px, py), thin = max(0.5 * (a + b - sqrt((a - b) * (a - b) + 4.0 * c * c)), 0.0);
  p += bent;
  for (int i = 0; i < ${WAVES.length}; i++) {
    vec4 w = uWave[i]; float k2 = dot(w.xy, w.xy);
    if (k2 * thin > 8.3) break; // (the others are shorter still)
    float x = dot(w.xy, px), y = dot(w.xy, py), left = 1.0 - 0.12 * (x * x + y * y);
    if (left <= 0.0) continue;
    left *= left * gusts.x; gusts = gusts.yzwx;
    float at = dot(w.xy, p) - w.z, s = sin(at), c = cos(at), steep = w.w * left, inv = inversesqrt(k2);
    // (Crests are narrower than troughs. And the water itself goes to and fro with every wave: the shorter ones ride on the longer, close together on their crests.)
    vec2 way = w.xy * inv;
    o.lean += way * steep * c * (1.0 + 0.7 * s); o.high += steep * inv * s; p -= way * (steep * inv * c * 1.3);
    vec4 ago = uAgo[i]; o.piled += steep * s; o.before += steep * vec2(s * ago.x + c * ago.y, s * ago.z + c * ago.w);
    o.rest -= 0.5 * steep * steep;
  }
  return o;
}
// The small ones: two sheets of them that run across each other, each as fast as such waves do. (turned: so many times in 1024 m along x and z, and with that turned as well.)
void chop(inout Sea o, vec2 p, float foot, vec2 turned, float runs, float much) {
  float size = length(turned); vec2 u = turned / size, v = vec2(-u.y, u.x);
  vec4 t = textureLod(uChop, vec2(dot(turned, p), dot(vec2(-turned.y, turned.x), p)) / 1024.0 - vec2(0.0, uTime * runs), max(log2(foot * size * 0.5), 0.0));
  // (Far out only the longest of them would be left, and one would see that they come back in rows: so all of it ends there, and only makes the sea uneven.)
  float left = 1.0 - smoothstep(0.009, 0.028, foot * size / 1024.0); t.xyz = (t.xyz - 0.5) * left;
  o.lean += (u * t.x + v * t.y) * much; o.high += t.z * 30.0 * much / size; o.rest += mix(0.021, max(t.w * 0.25 - dot(t.xy, t.xy), 0.0), left) * much * much; o.piled += t.z * 0.12 * much;
}

// What the sea does near the shore. far: metres out from where it ends between two waves; level: how high it stands just there and then, and wetted: how high the last waves have come (m); beach: whether it runs up on sand (1) or strikes rock (0);
// white: foam that has just broken, foam that is young, and old foam; lean: how the wave that comes in slopes.
struct Surf { float far, level, wetted, beach; vec3 white; vec2 lean; };
// How high the wave with this number is, 0 to 1: one is higher, one lower, and each here more and there less.
float waveOf(float number) { return clamp(0.52 + 2.6 * (textureLod(uVeil, vGround * (3.0 / 1024.0) + part(number), 3.5).y - 0.5), 0.08, 1.0); }
// told: as in COAST_GLSL, dx and dy: how that changes from pixel to pixel; foot: how long a pixel is (m).
Surf surfAt(vec2 at, vec2 told, vec2 dx, vec2 dy, vec2 px, vec2 py, float foot) {
  Surf o = Surf(1000.0, ${f(STILL)}, 0.0, 0.0, vec3(0.0), vec2(0.0));
  bool stack = told.x > 1500.0; float cliff = told.x - ${f(FALL)}; vec2 grow = vec2(dx.x, dy.x);
  if (!stack && cliff < 230.0) {
    // (How high the sand lies at the foot of the cliff, and so how far out the sea stands still: the way back out of a smoothstep.)
    float heap = 11.0 * (0.35 + noise(at / 260.0, 446u));
    o.far = cliff - ${f(BEACH)} * (0.5 + sin(asin(1.0 - 2.0 * clamp(${f(STILL)} / max(heap, 0.01), 0.0, 1.0)) / 3.0)); o.beach = smoothstep(1.0, 3.0, heap);
  }
  // (Before a bay it is the bar on which it runs up.)
  if (told.y < 900.0) { float d = told.y - (stack ? ${f(FOOT)} : ${f(SHORE)}); if (d < o.far) { o.far = d; o.beach = stack ? 0.0 : 1.0; grow = vec2(dx.y, dy.y); } }
  if (o.far > 230.0) return o;
  // Which way out to sea is.
  float det = px.x * py.y - px.y * py.x; vec2 out_ = vec2(grow.x * py.y - grow.y * px.y, grow.y * px.x - grow.x * py.x) * (det < 0.0 ? -1.0 : 1.0); out_ /= max(length(out_), 1e-9);
  // One wave after the other, as many as of the first swell. Before a beach they turn towards it, get slower and closer. (Over one crest and the next: whole numbers; behind a crest: how long ago it came by.)
  vec4 bend = textureLod(uVeil, vGround * (4.0 / 1024.0) + 0.21, 2.5);
  float along = ${f(OFTEN)} * uTurns - at.x * ${f(OFTEN * FIRST.x / 1024)} + 0.55 * (bend.y - 0.5) + 0.10 * (bend.z - 0.5), d = max(o.far, 0.0) + ${f(UP)}, root = sqrt(d), rate = ${(CLOSER / 2).toFixed(5)} / root;
  float turn = stack ? along - at.y * ${f(OFTEN * FIRST.z / 1024)} : along + ${CLOSER.toFixed(5)} * root, number = floor(turn), u = turn - number, high = waveOf(number);
  // (Far off, where a pixel holds a whole wave, only their mean is left.)
  float mean_ = smoothstep(0.12, 0.55, foot * rate), born = smoothstep(-0.01, 0.05, u);
  vec3 age = mix(vec3(born * (1.0 - smoothstep(0.03, 0.19, u)), 1.0 - smoothstep(0.10, 0.75, u), 1.0 - 0.6 * u), vec3(0.13, 0.42, 0.7), mean_);
  if (stack) {
    // Rock in deep water: the swell strikes it, white water shoots up on the side it comes from, runs off, and stays round it as foam.
    float meets = smoothstep(-0.5, 0.7, dot(out_, vec2(${f(-FIRST.x / Math.hypot(FIRST.x, FIRST.z))}, ${f(-FIRST.z / Math.hypot(FIRST.x, FIRST.z))}))), wide = (6.0 + 18.0 * high) * (0.35 + 0.65 * meets);
    o.white = vec3(age.x + 0.55 * age.y, age.y, age.z) * vec3(1.0, 1.0, 0.9) * smoothstep(vec3(1.0, 1.7, 3.2) * wide, vec3(0.3, 0.6, 0.6) * wide, vec3(o.far)); o.white.y = max(o.white.y, 0.75 * smoothstep(7.0, 0.0, o.far));
    return o;
  }
  // A beach: each wave breaks where it is too high for the water under it, the higher ones farther out, and runs in as a white crest that leaves foam behind.
  float breaks_ = mix(5.0, 28.0, o.beach) + 115.0 * high * (0.15 + 0.85 * o.beach), broken = smoothstep(breaks_ + 14.0, breaks_ - 20.0, o.far);
  o.white = age * broken; o.white.y = max(o.white.y, 0.5 * smoothstep(9.0, 0.0, o.far));
  float c = u < 0.5 ? u : u - 1.0; o.lean = out_ * (-150.0 * c * exp(-75.0 * c * c) * high * rate * (c < 0.0 ? 1.5 : 0.8) * smoothstep(215.0, 110.0, o.far) * (1.0 - mean_));
  // And where it ends it runs up the sand, and draws back.
  if (o.far < 45.0) {
    float t = along + ${(CLOSER * Math.sqrt(UP)).toFixed(5)}, n = floor(t), v = t - n, now = waveOf(n), up = sqrt(v);
    o.level = ${f(STILL)} + (0.15 + 1.05 * now) * 4.0 * up * (1.0 - up); o.wetted = ${f(STILL + 1.15)};
    // (Where there is hardly any sand it covers that, and washes up the foot of the cliff.)
    float up_ = smoothstep(0.0, 0.10, v) * (1.0 - v) * (1.0 - v); o.level = mix(1.5 + 2.4 * now * up_, o.level, o.beach);
    o.white.xy = max(o.white.xy, (1.0 - o.beach) * vec2(smoothstep(0.35, 0.75, now) * up_, 0.75) * smoothstep(6.0 + 9.0 * now, 1.0, o.far));
  }
  return o;
}
// The sun on facets too small to be told apart: here one of them flashes and there one, each for a moment, so many the more the finer a pixel looks. (Little squares about as large as a pixel, whatever that is; from one size to the next they fade.) About 1 in the mean.
float flashes(vec2 p, float size) {
  float l = log2(max(size, 0.03) * 22.0), sum = 0.0;
  for (int k = 0; k < 2; k++) {
    float n = floor(l) + float(k); vec2 c = floor(vec2(0.83 * p.x - 0.56 * p.y, 0.56 * p.x + 0.83 * p.y) * exp2(-n) * 22.0);
    uint h = hash2(int(c.x), int(c.y), 640u + uint(n + 8.0)); float t = fract(float(h & 4095u) / 4096.0 + uTime * (0.5 + float(h >> 12 & 255u) / 255.0));
    sum += (k == 0 ? 1.0 - fract(l) : fract(l)) * smoothstep(0.70, 0.80, t) * smoothstep(1.0, 0.90, t) * 5.0;
  }
  return sum;
}
// The sea as one sees it. pixel: how long one is on the water (m); out_: how far out from the cliffs (m); deep: how much water stands over the sand (m) where it runs up a beach. covers: what is under it shows through where it is thin.
vec3 seaSeen(vec2 at, vec3 V, vec2 px, vec2 py, float pixel, float out_, Surf surf, float sunny, float deep, out float covers) {
  // Where they are high just now, and where low: that wanders on more slowly than they run.
  vec4 g1 = textureLod(uVeil, vec2(3.0 * vGround.x - 2.0 * vGround.y, 2.0 * vGround.x + 3.0 * vGround.y) / 1024.0 + vec2(-0.0002, 0.0104) * uTime, 3.7), g2 = textureLod(uVeil, vec2(4.0 * vGround.x + 3.0 * vGround.y, 4.0 * vGround.y - 3.0 * vGround.x) / 1024.0 + vec2(0.0105, 0.0092) * uTime + 0.37, 4.2);
  float inshore = smoothstep(-10.0, 130.0, surf.far), size = max(dot(px, px) * dot(py, py), 1e-12); size = sqrt(sqrt(sqrt(size)) * pixel); // (between a pixel's length and its width, nearer to the length)
  // (And over kilometres the wind blows harder here than there, and turns a little: far out one would see else that they are only a few, and stand in rows.)
  vec4 far_ = textureLod(uVeil, at / 5200.0 + vec2(0.0002, 0.0004) * uTime, 1.5);
  Sea w = seaAt(vGround, px, py, clamp(1.0 + 3.2 * (vec4(g1.y, g2.z, g2.y, g1.z) - 0.5) + 2.2 * (far_.yzzy - 0.5), 0.12, 2.2) * mix(0.35, 1.0, inshore), 16.0 * (vec2(g1.y, g2.y) - 0.5) + 110.0 * (far_.yz - 0.5) * vec2(1.0, 0.45));
  float lost = sqrt(max(w.rest, 0.0)), crested = w.piled; vec2 broad = w.lean;
  chop(w, vGround - 1.6 * w.lean, size, vec2(-7.0, 5.0), ${f(65 / 3000)}, 1.0); chop(w, vGround - 0.6 * w.lean, size, vec2(-23.0, 2.0), ${f(102 / 3000)}, 0.8);
  w.lean += surf.lean;
  float rest = max(w.rest, 0.0) + 0.006, sd = sqrt(rest);
  vec3 M = normalize(vec3(-w.lean, 1.0).xzy), R = reflect(-V, M), H = normalize(uLamp + V), open = max(uSky0 + uSkyY, 0.0);
  // (Of a wave that leans away from the eye one sees little or nothing, and what one sees far out leans towards it: so it shows a piece of sky higher up.)
  float face = dot(V, M), NV = min(0.5 * (face + sqrt(face * face + 0.012)), 1.0), HV = clamp(dot(H, V), 0.0, 1.0);
  R.y = max(abs(R.y), 0.012) + 1.2 * sd * (1.0 - NV);
  float mirror = 0.02 + 0.98 * pow(1.0 - NV, 5.0 * exp(-2.69 * sd)) / (1.0 + 17.0 * rest / sqrt(sd));
  R = normalize(R);
  // (Clouds as wide soft patches: what each wave shows of them would be grain, or lines round it.)
  vec3 calm = reflect(-V, normalize(vec3(-0.45 * broad, 1.0).xzy)); calm.y += 0.30 * (1.0 - V.y); vec3 aside = 0.17 * vec3(calm.z, 0.0, -calm.x); vec4 clouds = mix(vec4(0.0, 0.0, 0.0, 1.0), 0.5 * (domed(normalize(calm + aside)) + domed(normalize(calm - aside))), 0.42);
  vec3 seen = airLight(R) * clouds.a + clouds.rgb, light = uSunLight * sunny * (0.25 + 0.75 * max(uLamp.y, 0.0)) + open * 0.55;
  // The sun in it: how many of the facets too small to be seen lean just so that they send it here.
  vec2 need = M.xz / M.y - H.xz / max(H.y, 0.05);
  float facets = exp(-0.5 * dot(need, need) / rest) / (6.2832 * rest);
  vec3 glint = uSunLight * sunny * 3.14 * facets * (0.02 + 0.98 * pow(1.0 - HV, 5.0)) / (4.0 * max(NV, 0.12) * pow(max(H.y, 0.05), 4.0));
  float bright = dot(glint, vec3(0.33)); if (bright > 0.10) glint *= mix(1.0, flashes(vGround, size), 0.70 * smoothstep(0.10, 0.80, bright) * smoothstep(5.0, 0.6, size));
  // Deep it is dark blue, over the shelf before the cliffs green, and where a wave lifts the light through it brighter.
  float shelf = out_ < 1900.0 ? 1.0 - smoothstep(40.0, 900.0, out_ + 540.0 * (g2.y - 0.5)) : 0.0;
  vec3 body = mix(vec3(0.010, 0.040, 0.062), vec3(0.038, 0.105, 0.108), 0.15 + 0.75 * shelf * clamp(1.0 + 0.3 * w.high, 0.6, 1.4)) * light;
  covers = 1.0;
  // Over sand it gets shallow, and one sees the ground through it.
  if (surf.far < 120.0 && surf.beach > 0.0) {
    float down = max(surf.far, 0.0) / 28.0 + deep; vec3 through_ = lets(down * 2.1) * surf.beach;
    body = mix(body + vec3(0.030, 0.052, 0.046) * light * exp(-0.35 * down), vec3(0.42, 0.365, 0.275) * light, through_);
    covers = mix(1.0, smoothstep(0.0, 0.28, deep), surf.beach);
  }
  vec3 colour = mix(body, seen, mirror) + glint;
  // White horses: where the waves pile the water up too steeply it breaks, and what is white then stays behind and thins out. And the surf.
  vec3 white = clamp((vec3(crested, w.before) + (w.piled - crested) * vec3(5.0, 3.0, 2.0) - vec3(0.33, 0.29, 0.26) - 0.5 * lost) / (0.30 + 1.5 * lost), 0.0, 1.0);
  white = max(white, surf.white);
  if (max(white.x, max(white.y, white.z)) > 0.01) {
    // (Torn while it breaks; then a net of bubbles that opens more and more.)
    vec2 q = vGround + 1.2 * w.lean; vec4 big = textureLod(uVeil, vec2(37.0 * q.x - 9.0 * q.y, 9.0 * q.x + 37.0 * q.y) / 1024.0, max(log2(size * 19.0), 0.0)), net; q += 0.8 * (big.zy - 0.5); net = textureLod(uCrust, vec2(83.0 * q.x + 41.0 * q.y, 83.0 * q.y - 41.0 * q.x) / 1024.0, max(log2(size * 92.6), 2.4));
    float grain = 0.5 + 1.1 * (big.z - 0.5) + 1.0 * (net.w - 0.5), holes = 1.0 - clamp(3.0 * net.z - 0.10 + 1.4 * (big.z - 0.5), 0.0, 1.0);
    // (Full only where it falls in upon itself; to its sides it is thin and full of holes, and the water shows through.)
    float foam = max(smoothstep(0.16 + 0.62 * mix(grain, holes, 0.35), 0.98 + 0.50 * grain, white.x), max(0.80 * smoothstep(0.0, 0.7, 1.5 * white.y - mix(grain + 0.12, holes, 0.45)), 0.45 * smoothstep(0.1, 0.9, 1.3 * white.z + 0.1 - holes)));
    // (White whatever the colour of the light: it throws so much of it about.)
    vec3 lit = uSunLight * sunny * (0.30 + 0.60 * max(uLamp.y, 0.0)) + open * 0.8; lit = mix(lit, vec3(dot(lit, vec3(0.30, 0.59, 0.11))), 0.55);
    colour = mix(colour, vec3(0.80, 0.83, 0.84) * (0.72 + 0.50 * grain) * lit, foam); covers = max(covers, foam);
  }
  return colour;
}
`;

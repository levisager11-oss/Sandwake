// What the sand looks like to somebody who stands on it. From the air its marks are read from pictures of them, which
// is enough; from a walker's eyes one would see how coarse those are. So close by the ripples are worked out anew from
// the waves they were painted with, and are sharp however near one comes: a long back, an edge and a front whose shadow
// falls into the trough. Over them lies a bed of single grains, and on the floors a few pebbles.
//
// All of it stands behind one question that is the same for the whole picture (`uNear`): in flight nothing of it is read.
import { TURN_GLSL } from "./sure.glsl";

/** Points along a side of the pictures of the waves, the grains and the pebbles. */
export const WAVE_SIZE = 512, GRIT_SIZE = 1024, PEBBLE_SIZE = 512;
/** Width of the tile of grains and of that of pebbles (m). */
export const GRIT = 1.7, PEBBLES = 5.3;
/** Radius of the largest pebble there can be (m). */
const MOST = 0.06;
/** Nothing of it is seen farther away than this (m). */
const REACH = 17;

/** The waves of the ripples (xy, see WAVE in detail.ts, painted twice as fine) and how much they run askew (z): smooth all three, so they can be enlarged at will. */
export const CLOSE_WAVES = (waves: number): string => /* glsl */`
uniform sampler2D uWave;
out vec4 oOut;
vec2 wave(ivec2 p) { return texelFetch(uWave, p & ${2 * WAVE_SIZE - 1}, 0).xy; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy * 2.0), e = ivec2(1, 0);
  vec2 f = 0.25 * (wave(p) + wave(p - e) + wave(p - e.yx) + wave(p - e.xx)), x = wave(p + e * 2) - wave(p - e * 2), y = wave(p + e.yx * 2) - wave(p - e.yx * 2);
  // How its angle grows, across and along.
  vec2 g = vec2(f.x * x.y - f.y * x.x, f.x * y.y - f.y * y.x) / max(dot(f, f), 1e-4);
  oOut = vec4(clamp(f / 5.0 + 0.5, 0.0, 1.0), clamp(g.x / max(g.y, ${(0.4 * waves * 4 * Math.PI / WAVE_SIZE).toFixed(6)}) * 0.5 + 0.5, 0.0, 1.0), 1.0);
}
`;

/** A bed of grains that lie on and between each other: which way each point leans (xy), its tone (z), its own number (w). */
export const GRIT_BED = /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${GRIT_SIZE}.0, lean = vec2(0.0);
  float top = -1.0, tone = 0.40, own = 0.0;
  for (int k = 0; k < 4; k++) {
    float n = k == 0 ? 380.0 : k == 1 ? 300.0 : k == 2 ? 230.0 : 150.0, big = k == 3 ? 0.26 : 0.36;
    vec2 q = p * n, c = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = c + vec2(i, j); ivec2 id = ivec2(mod(g, n)) + 1000 * (k + 1);
      float there = cell(id * 3);
      if (there > (k == 3 ? 0.16 : k == 2 ? 0.45 : 0.9)) continue;
      vec2 d = (q - g - vec2(cell(id * 5), cell(id * 13))) / (big * (1.0 + 0.7 * cell(id * 19)));
      d.x *= 0.8 + 0.5 * cell(id * 23);
      float r = dot(d, d);
      if (r > 1.0) continue;
      // Large ones stand out of the small ones; each is a ball.
      float up = sqrt(1.0 - r) * (0.5 + 0.35 * float(k)) + 0.5 * cell(id * 29);
      if (up < top) continue;
      top = up; lean = d * (0.55 + 0.45 * r); own = cell(id * 7);
      tone = (0.30 + 0.52 * cell(id * 11)) * (1.0 - 0.42 * r * r);
    }
  }
  oOut = vec4(clamp(lean * 0.5 + 0.5, 0.0, 1.0), tone, own);
}
`;

/** Pebbles lying loose: from the middle of the nearest one to here (xy, 1 is two and a half times its radius), its radius (z) and its own number (w). */
export const PEBBLE_BED = /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${PEBBLE_SIZE}.0, at = vec2(1.0);
  float best = 1e9, size = 1.0, dice = 1.0;
  for (int k = 0; k < 2; k++) {
    float n = k == 0 ? 17.0 : 43.0;
    vec2 q = p * n, c = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = c + vec2(i, j); ivec2 id = ivec2(mod(g, n)) + 500 * (k + 1);
      if (cell(id * 3) > (k == 0 ? 0.5 : 0.62)) continue;
      float big = 0.05 + 0.11 * cell(id * 19) * cell(id * 31);
      vec2 d = (q - g - vec2(cell(id * 5), cell(id * 13))) / (big * 2.5);
      if (dot(d, d) < best) { best = dot(d, d); at = d; size = big / n * ${PEBBLES.toFixed(1)} / ${MOST}; dice = cell(id * 7); }
    }
  }
  oOut = vec4(at / max(1.0, sqrt(best)) * 0.5 + 0.5, size, dice);
}
`;

/** For the fragment shader of the sand. */
export const CLOSE_GLSL = TURN_GLSL + /* glsl */`
uniform sampler2D uWaves, uGrit, uPebbles;
uniform float uNear; // how much of all this one sees: nothing from up in the air
const float REACH = ${REACH.toFixed(1)};

// Height of a ripple, 0 to 1, at a place in it (0 to 1 from trough to trough).
float ripple(float t) {
  float u = t / 0.70, v = (t - 0.70) / 0.30;
  return t < 0.70 ? u * u * (1.9 - 0.9 * u) : (1.0 - v) * (1.0 - v) * (1.0 + 0.6 * v);
}
// One size of ripples. wave: as painted. high: height of a ripple in its own lengths. sight, sun: how far one gets aside
// and along for every metre up towards the eye and the sun. foot: width of a pixel in lengths of a ripple.
// round_: how round its edge is, in the same; looks: how closely it is asked where the line of sight meets it. Gives back what the picture of the ripples holds (slope, height) and in w the
// share of the sun that gets past the crest.
vec4 crisp(vec4 wave, float high, vec2 sight, vec2 sun, float foot, float round_, int looks, out float lift) {
  vec2 f = (wave.xy - 0.5) * 5.0, n = normalize(vec2(wave.z * 2.0 - 1.0, 1.0));
  float full = smoothstep(0.02, 0.50, length(f)), t0 = turnOf(f) / 6.2831853;
  high *= full;
  // Down the line of sight until it meets the sand: what stands before a trough hides it.
  float go = dot(sight, n) * high, one = 1.0 / float(looks), up = 1.0, over = 1.0 - ripple(fract(t0 + go * 0.65)), before = over;
  for (int i = 0; i < looks && over > 0.0; i++) { before = over; up -= one; over = up - ripple(fract(t0 + go * (up - 0.35))); }
  up += over < 0.0 ? one * over / (over - before) : 0.0;
  float t = fract(t0 + go * (up - 0.35)), h = ripple(t), u = t / 0.70, v = (t - 0.70) / 0.30, wide = max(foot, round_);
  float back = (3.8 * u - 2.7 * u * u) / 0.70, front = (1.0 - v) * (0.6 * (1.0 - v) - 2.0 - 1.2 * v) / 0.30;
  float slope = mix(back, front, smoothstep(-wide, wide, t - 0.70));
  // Towards the sun: does the next crest on the way stand higher than its ray?
  float way = dot(sun, n) * high, far = way < 0.0 ? fract(t + 0.30) : fract(0.70 - t);
  float gap = (h - 1.0) + far / max(abs(way), 0.02), soft = 0.04 + 1.6 * round_ + 1.5 * foot / max(abs(way), 0.05);
  lift = (h - 0.35) * full;
  return vec4(n * slope * full * 0.125 + 0.5, h * full + 0.25 * (1.0 - full), mix(1.0, smoothstep(-1.9 * soft, 0.1 * soft, gap), full * smoothstep(0.003, 0.03, high)));
}
// A pebble half sunk into the ground, seen as the round thing it is. at: where on the ground (in tiles); tile: how wide that is
// (m); many: 0 to 1, how many there are; foot: width of a pixel (m). Gives back its slope (xy) and how much of the pixel
// it covers (z); shade: what is left of the sun on the ground round it, dice: its own number.
vec3 pebble(vec2 at, float tile, float many, vec2 sight, vec2 sun, float foot, out float shade, out float dice) {
  at = fract(at) * ${PEBBLE_SIZE}.0;
  vec4 k = texelFetch(uPebbles, ivec2(at) & ${PEBBLE_SIZE - 1}, 0);
  float r = max(k.z, 0.004) * ${MOST} * tile / ${PEBBLES.toFixed(1)}, fine = clamp(foot / r, 0.04, 1.0), there = step(k.w, many) * (1.0 - smoothstep(0.6, 1.4, foot / r)) * (1.0 - smoothstep(0.80, 0.96, length(k.xy * 2.0 - 1.0)));
  dice = k.w; shade = 1.0;
  if (there <= 0.0) return vec3(0.0);
  // (Not read between its points, where one pebble would run into the next, but reckoned on from the nearest one.)
  vec2 q = (k.xy * 2.0 - 1.0) * 2.5 + (fract(at) - 0.5) * tile / ${PEBBLE_SIZE}.0 / r, long_ = vec2(cos(dice * 91.0), sin(dice * 91.0)), s = sight / max(1.0, length(sight) / 1.6);
  q += long_ * dot(q, long_) * 0.5 * fract(dice * 37.0);
  // A line of sight and a dome.
  float a = dot(s, s) + 1.2, b = dot(q, s), c = dot(q, q) - 1.0, hit = b * b - a * c, up = (-b + sqrt(max(hit, 0.0))) / a;
  vec2 on = q + s * up, way = sun / max(length(sun), 1e-3);
  float away = length(q + way * clamp(-dot(q, way), 0.0, min(0.75 * length(sun), 1.5)));
  shade = mix(1.0, smoothstep(0.70, 1.04 + fine, away), there);
  return vec3(-on / max(up * 1.2, 0.3), up > 0.0 ? smoothstep(0.0, 2.5 * fine, hit) * there : 0.0);
}
`;

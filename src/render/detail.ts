// The fine marks on the ground, painted once at the start into three textures that repeat:
// ripples the wind has drawn; streaks, clouds and single grains; and the crust of the valley floors,
// clay that has dried and cracked, and stones.
//
// Both are sums of waves that fit the tile exactly, so there is no seam. Waves of nearly the same
// length and direction run together and apart again, which gives the forks that real ripples have.
import { TURN_GLSL } from "./sure.glsl";
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { CLOSE_WAVES, GRIT_BED, GRIT_SIZE, PEBBLE_BED, PEBBLE_SIZE, WAVE_SIZE } from "./close";
import { LAVA, LAVA_SHAPE, PIECES, RUBBLE_SHAPE, TOES, WAVES as SWELLS } from "./lava.glsl";
import { drawInto, fill } from "./passes";

const SIZE = 512, FINE_SIZE = 1024;
/** The smallest copy of the ripples and of the crust: one point that holds the mean of all. */
export const LAST = Math.log2(FINE_SIZE);
/** Ripples across one tile, from its upwind to its downwind side. */
const WAVES = 46;
/** How steep each of the small waves of the sea is. */
const CHOPPY = 0.021;
/** Width of the tile of small cracks (m). */
export const CLAY = 15;

const COMMON = /* glsl */`${TURN_GLSL}
out vec4 oOut;
float rnd(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
float cell(ivec2 p) {
  uint h = uint(p.x) * 0x27d4eb2du ^ uint(p.y) * 0x165667b1u;
  h = (h ^ (h >> 15)) * 0x85ebca6bu; h = (h ^ (h >> 13)) * 0xc2b2ae35u;
  return float((h ^ (h >> 16)) >> 8) / 16777216.0;
}
// Smooth cloud that repeats after the tile, from waves of up to "top" turns.
float cloud(vec2 p, float top, float seed) {
  float s = 0.0, w = 0.0;
  for (int i = 0; i < 28; i++) {
    float n = float(i) + seed;
    float len = pow(top, rnd(n)), a = rnd(n + 50.0) * 6.2832;
    vec2 k = floor(vec2(cos(a), sin(a)) * len + 0.5);
    float amp = 1.0 / max(1.0, length(k));
    s += cos(6.2831853 * (dot(k, p) + rnd(n + 90.0))) * amp; w += amp * amp * 0.5;
  }
  return s / sqrt(w);
}
`;

// x across the wind, y along it. First the waves themselves ...
const WAVE = COMMON + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${FINE_SIZE}.0, s = vec2(0.0);
  for (int i = 0; i < 34; i++) {
    float n = float(i);
    float g1 = sqrt(-2.0 * log(rnd(n + 1.0) + 1e-4)), g2 = 6.2832 * rnd(n + 40.0);
    vec2 k = floor(vec2(g1 * cos(g2) * 5.5, ${WAVES}.0 + g1 * sin(g2) * 4.0) + 0.5);
    float a = 6.2831853 * (dot(k, p) + rnd(n + 80.0));
    s += vec2(cos(a), sin(a));
  }
  oOut = vec4(s / sqrt(34.0), 0.0, 1.0);
}
`;
// ... then the ripples they stand for: slope across and along, and height. The last value has nothing to
// do with them: stones, for the floors that are covered with them.
const RIPPLES = COMMON + /* glsl */`
uniform sampler2D uWave;
// Stones of several sizes, lying loose and never on top of each other.
float stones(vec2 p) {
  float h = 0.0;
  for (int k = 0; k < 3; k++) {
    float n = k == 0 ? 64.0 : k == 1 ? 120.0 : 230.0;
    vec2 q = p * n, c = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 g = c + vec2(i, j); ivec2 id = ivec2(mod(g, n)) + 300 * (k + 1);
      if (cell(id * 3) > (k == 0 ? 0.12 : k == 1 ? 0.26 : 0.40)) continue;
      vec2 r = q - g - 0.25 - 0.5 * vec2(cell(id * 5), cell(id * 13));
      float a = cell(id * 17) * 3.14, big = 0.16 + 0.22 * cell(id * 19);
      r = vec2(r.x * cos(a) + r.y * sin(a), (r.y * cos(a) - r.x * sin(a)) * 1.5) / big;
      h = max(h, (1.0 - smoothstep(0.35, 1.0, length(r))) * (k == 0 ? 1.0 : k == 1 ? 0.7 : 0.45));
    }
  }
  return h;
}
float ripple(ivec2 p) {
  vec2 f = texelFetch(uWave, p & ${FINE_SIZE - 1}, 0).xy;
  float t = fract(turnOf(f) / 6.2831853), full = smoothstep(0.05, 0.75, length(f));
  // Like a little dune: a long rounded back that ends in an edge, and a short steep front.
  float u = t / 0.70, v = (t - 0.70) / 0.30;
  return (t < 0.70 ? u * u * (1.9 - 0.9 * u) : (1.0 - v) * (1.0 - v) * (1.0 + 0.6 * v)) * full;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  // Slopes in units of "ripple heights per ripple length".
  vec2 g = vec2(ripple(p + ivec2(1, 0)) - ripple(p - ivec2(1, 0)), ripple(p + ivec2(0, 1)) - ripple(p - ivec2(0, 1))) * ${FINE_SIZE}.0 / (2.0 * ${WAVES}.0);
  oOut = vec4(clamp(g * 0.125 + 0.5, 0.0, 1.0), ripple(p), stones(gl_FragCoord.xy / ${FINE_SIZE}.0));
}
`;

// Streaks along the wind, broad clouds, fine clouds, grains.
const VEIL = COMMON + /* glsl */`
float streaks(vec2 p) {
  float s = 0.0;
  for (int i = 0; i < 40; i++) {
    float n = float(i) + 300.0;
    vec2 k = floor(vec2(mix(3.0, 46.0, pow(rnd(n), 1.6)), (rnd(n + 60.0) - 0.5) * 9.0) + 0.5);
    s += cos(6.2831853 * (dot(k, p) + rnd(n + 120.0))) / sqrt(1.0 + k.x * 0.12);
  }
  return s * 0.26;
}
void main() {
  vec2 p = gl_FragCoord.xy / ${SIZE}.0;
  oOut = vec4(streaks(p) * 0.25 + 0.5, cloud(p, 9.0, 500.0) * 0.2 + 0.5, cloud(p, 60.0, 700.0) * 0.2 + 0.5, cell(ivec2(gl_FragCoord.xy) + 7000));
}
`;

// The crust of dried ground. First its shape: large cracks, lesser ones between them and hairlines in
// some places only. Each crack changes its width on its way, and where that comes to nothing it ends.
// (In x the height, in y how open a crack is, in z the tone of the ground on a larger scale.)
const CRUST_SHAPE = COMMON + /* glsl */`
const float TILE = ${CLAY.toFixed(1)}; // metres
vec2 seed(vec2 c, float n, int s) { ivec2 i = ivec2(mod(c, n)); return vec2(cell(i * 7 + s), cell(i * 11 + s + 977)); }
// Metres to the nearest border between plates, n of them along the tile, and which plate it is.
vec3 border(vec2 p, float n, int s) {
  p *= n;
  vec2 c = floor(p), f = p - c, best = vec2(0.0), own = vec2(0.0);
  float d = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), r = g + seed(c + g, n, s) - f;
    float q = dot(r, r);
    if (q < d) { d = q; best = r; own = g; }
  }
  d = 9.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = own + vec2(i, j), r = g + seed(c + g, n, s) - f;
    if (dot(r - best, r - best) > 1e-5) d = min(d, dot(0.5 * (r + best), normalize(r - best)));
  }
  return vec3(d / n * TILE, mod(c + own, n));
}
// A crack w metres wide at a place d metres from its middle.
float crack(float d, float w) { return w <= 0.0 ? 0.0 : (1.0 - smoothstep(0.35 * w, w + 0.010, d)) * min(1.0, w / 0.014); }
void main() {
  vec2 p = gl_FragCoord.xy / ${FINE_SIZE}.0;
  // Bent strongly on a large scale, so that the plates are small here and wide there, and a little on
  // a small one, so that no border is straight.
  vec2 bend = vec2(cloud(p, 3.0, 900.0), cloud(p, 3.0, 940.0)), waver = vec2(cloud(p, 34.0, 1010.0), cloud(p, 34.0, 1050.0));
  float n1 = cloud(p, 13.0, 1100.0), n2 = cloud(p, 19.0, 1150.0), n3 = cloud(p, 6.0, 1200.0), n4 = cloud(p, 60.0, 1300.0);
  vec2 w = p + bend * 0.0110 + waver * 0.0026;
  // The lesser cracks begin anew in every plate, so they end at its borders and never cross them.
  vec3 b1 = border(w, 11.0, 131), b2 = border(w + waver * 0.0012 + seed(b1.yz, 11.0, 63), 24.0, 517), b3 = border(w - waver * 0.0010 + seed(b1.yz, 11.0, 71) + seed(b2.yz, 24.0, 87), 47.0, 1731);
  float d1 = b1.x, d2 = b2.x, d3 = b3.x;
  float w1 = 0.013 + 0.017 * n1, w2 = 0.0085 + 0.010 * n2 + 0.005 * n3, w3 = 0.0085 * (n3 + 0.15) + 0.004 * n1;
  float open = max(crack(d1, w1), max(crack(d2, w2), 0.75 * crack(d3, w3)));
  // The edges have curled up in drying, some more than others.
  float curl = 0.010 * (0.6 + 0.5 * n2) * exp(-d1 / 0.10) * step(0.0, w1) + 0.006 * max(0.4 + 0.6 * n1, 0.0) * exp(-d2 / 0.05) * smoothstep(0.0, 0.006, w2);
  float h = (1.0 - open) * (0.022 + max(curl, 0.0)) + 0.0022 * n4;
  // Seen from higher up: soft stains, and a weak net of old wide cracks, broken and uneven.
  vec2 q = p + vec2(cloud(p, 9.0, 1400.0), cloud(p, 9.0, 1440.0)) * 0.012;
  float old = border(q, 7.0, 2711).x / TILE, broken = smoothstep(-0.1, 1.1, cloud(p, 11.0, 1500.0)), wide = 0.0016 + 0.0013 * cloud(p, 8.0, 1550.0);
  float stain = 0.54 + 0.120 * cloud(p, 7.0, 1600.0) + 0.095 * cloud(p, 40.0, 1650.0);
  oOut = vec4(h * 20.0, open, stain - 0.10 * broken * (1.0 - smoothstep(0.2 * wide, wide + 0.0022, old)), 1.0);
}
`;
// ... then what is read in flight: slope in xy, open cracks in z, the larger tone in w.
const CRUST = COMMON + /* glsl */`
uniform sampler2D uShape;
float height(ivec2 p) { return texelFetch(uShape, p & ${FINE_SIZE - 1}, 0).x / 20.0; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 g = vec2(height(p + ivec2(1, 0)) - height(p - ivec2(1, 0)), height(p + ivec2(0, 1)) - height(p - ivec2(0, 1))) * ${FINE_SIZE}.0 / ${(2 * CLAY).toFixed(1)};
  vec4 s = texelFetch(uShape, p, 0);
  oOut = vec4(clamp(g * 0.35 + 0.5, 0.0, 1.0), s.y, clamp(s.z, 0.0, 1.0));
}
`;

// Sand that has come down a steep face: tongues that begin narrow under the crest, run in a shallow groove with a
// low wall on each side, and spread at the end into a rounded snout. The later ones lie on the earlier.
// (x across the face, y downhill. In x the height, in y how pale it is.)
const SLIDE_SHAPE = COMMON + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${FINE_SIZE}.0;
  float h = 0.0, tone = 0.5;
  for (int i = 0; i < 64; i++) {
    float n = float(i) * 7.0 + 2000.0, late = float(i) / 64.0, big = rnd(n + 3.0);
    float v = fract(p.y - rnd(n)) / mix(0.20, 0.66, rnd(n + 1.0));
    if (v >= 1.0) continue;
    float bend = 0.010 * sin(v * 5.0 + rnd(n + 4.0) * 6.28) + 0.004 * sin(v * 17.0 + rnd(n + 5.0) * 6.28);
    float aside = abs(fract(p.x - rnd(n + 2.0) - bend + 0.5) - 0.5);
    float ragged = 1.0 + 0.16 * sin(v * 41.0 + n) + 0.10 * sin(v * 97.0 + n * 1.7);
    float wide = mix(0.010, 0.046, big * big) * mix(0.40, 1.15, smoothstep(0.05, 0.80, v)) * sqrt(clamp((1.0 - v) / 0.13, 0.0, 1.0)) * ragged, q = aside / max(wide, 1e-4);
    if (q >= 1.0) continue;
    float lobe = smoothstep(0.42, 0.82, v), wall = exp(-(q - 0.82) * (q - 0.82) * 60.0);
    float own = mix(-0.55 * (1.0 - q * q) + 0.55 * wall, 0.35 + 0.85 * (1.0 - q * q), lobe) * smoothstep(0.0, 0.10, v) * mix(0.5, 1.0, big);
    float over = smoothstep(1.0, 0.86, q) * smoothstep(0.0, 0.06, v);
    h = mix(h, own + h * 0.35, over); tone = mix(tone, 0.32 + 0.45 * rnd(n + 6.0) + 0.14 * lobe, over * 0.8);
  }
  oOut = vec4(h, tone + 0.05 * cloud(p, 60.0, 2700.0), 0.0, 1.0);
}
`;
// ... and as it is read: slope in xy, the tone in z, the height in w.
const SLIDES = COMMON + /* glsl */`
uniform sampler2D uShape;
float height(ivec2 p) { return texelFetch(uShape, p & ${FINE_SIZE - 1}, 0).x; }
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  vec2 g = vec2(height(p + ivec2(1, 0)) - height(p - ivec2(1, 0)), height(p + ivec2(0, 1)) - height(p - ivec2(0, 1)));
  vec4 s = texelFetch(uShape, p, 0);
  oOut = vec4(clamp(g * vec2(0.9, 1.8) + 0.5, 0.0, 1.0), clamp(s.y, 0.0, 1.0), clamp(s.x * 0.4 + 0.4, 0.0, 1.0));
}
`;

// The small waves of the sea, all that are shorter than some twelve metres: a hundred of them, that run up the tile and fan out, no two alike. The water goes to and fro with
// each of them, so their crests are narrow and their troughs wide. (How it slopes in xy, how high it stands in z, and in w the square of the slope: of that one can tell in every
// smaller copy how uneven it was before it was smoothed.)
const CHOP = COMMON + /* glsl */`
void main() {
  vec2 p = gl_FragCoord.xy / ${SIZE}.0, away = vec2(0.0), lean = vec2(0.0); float high = 0.0;
  for (int k = 0; k < 3; k++) {
    vec2 q = p - away; float piled = 0.0; away = lean = vec2(0.0); high = 0.0;
    for (int i = 0; i < 96; i++) {
      float n = float(i) + 3000.0, u = (float(i) + rnd(n)) / 96.0, long_ = 8.0 * pow(15.0, u);
      float a = 1.5707963 + (0.35 + 0.75 * u) * (rnd(n + 200.0) + rnd(n + 400.0) - 1.0) * 1.9;
      vec2 f = floor(vec2(cos(a), sin(a)) * long_ + 0.5); float l = max(length(f), 1.0), at = 6.2831853 * (dot(f, q) + rnd(n + 600.0)), s = sin(at), c = cos(at);
      lean += f / l * c; away += f / l * c / (6.2831853 * l); high += s / l; piled += s;
    }
    away *= ${(CHOPPY * 0.9).toFixed(4)}; lean *= 1.0 / max(1.0 - piled * ${CHOPPY.toFixed(4)}, 0.45);
  }
  lean *= ${CHOPPY.toFixed(4)};
  oOut = vec4(clamp(lean + 0.5, 0.0, 1.0), clamp(high * 0.35 + 0.5, 0.0, 1.0), min(dot(lean, lean) * 4.0, 1.0));
}
`;

/** The last three are for somebody who stands on the sand, see close.ts. */
export interface Detail { ripples: Texture; veil: Texture; crust: Texture; slides: Texture; lava: Texture; rubble: Texture; chop: Texture; waves: Texture; grit: Texture; pebbles: Texture; dispose(): void;
  /** Paints all of them. In strips, one with each step: whoever draws the waves of the sea in one stroke holds up a weak graphics card for seconds, and Windows then takes it for dead. */
  strips(each: number): Generator<void>; paint(): void }

/** `later`: nothing is painted yet, somebody will go through the `strips`. */
export function createDetail(renderer: WebGLRenderer, sharp: number, later = false): Detail {
  const make = (size: number): WebGLRenderTarget => new WebGLRenderTarget(size, size, {
    depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: sharp,
  });
  const a = make(FINE_SIZE), b = make(SIZE), c = make(FINE_SIZE), e = make(FINE_SIZE), l = make(FINE_SIZE), u = make(SIZE), w = make(WAVE_SIZE), g = make(GRIT_SIZE), s = make(PEBBLE_SIZE), h = make(SIZE);
  const detail: Detail = {
    ripples: a.texture, veil: b.texture, crust: c.texture, slides: e.texture, lava: l.texture, rubble: u.texture, chop: h.texture, waves: w.texture, grit: g.texture, pebbles: s.texture,
    paint() { for (const _ of detail.strips(1)); },
    *strips(each) {
      const waves = new WebGLRenderTarget(FINE_SIZE, FINE_SIZE, { depthBuffer: false, format: RGBAFormat, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false });
      const wave = { value: waves.texture };
      const steps = [[waves, fill(WAVE, {})], [a, fill(RIPPLES, { uWave: wave })], [w, fill(CLOSE_WAVES(WAVES), { uWave: wave })], [b, fill(VEIL, {})], [h, fill(CHOP, {})], [g, fill(COMMON + GRIT_BED, {})], [s, fill(COMMON + PEBBLE_BED, {})], [waves, fill(CRUST_SHAPE, {})], [c, fill(CRUST, { uShape: wave })], [waves, fill(SLIDE_SHAPE, {})], [e, fill(SLIDES, { uShape: wave })], [waves, fill(COMMON + LAVA_SHAPE(FINE_SIZE), { uMany: { value: TOES }, uWaves: { value: SWELLS } })], [l, fill(COMMON + LAVA(FINE_SIZE, 150, 0.75), { uShape: wave })], [waves, fill(COMMON + RUBBLE_SHAPE(SIZE), { uMany: { value: PIECES }, uWaves: { value: SWELLS } })], [u, fill(COMMON + LAVA(SIZE, 8, 11), { uShape: wave })]] as const;
      const small = new Map(steps.map(([t]) => [t, t.texture.generateMipmaps]));
      try {
        for (const [t, m] of steps) {
          for (let k = 0; k < each; k++) {
            // (The smaller copies are made once it is whole.)
            t.texture.generateMipmaps = small.get(t)! && k === each - 1;
            const from = Math.floor(t.height * k / each), to = Math.floor(t.height * (k + 1) / each);
            t.scissorTest = each > 1; t.scissor.set(0, from, t.width, to - from);
            drawInto(renderer, t, m); renderer.setRenderTarget(null);
            if (each > 1) yield;
          }
          m.dispose();
        }
      } finally { for (const [t, m] of steps) { t.texture.generateMipmaps = small.get(t)!; t.scissorTest = false; t.scissor.set(0, 0, t.width, t.height); m.dispose(); } waves.dispose(); }
    },
    dispose() { for (const t of [a, b, c, e, l, u, w, g, s, h]) t.dispose(); },
  };
  if (!later) detail.paint();
  return detail;
}

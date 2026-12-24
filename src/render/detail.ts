// The fine marks on the ground, painted once at the start into three textures that repeat:
// ripples the wind has drawn; streaks, clouds and single grains; and the crust of the valley floors,
// clay that has dried and cracked, and stones.
//
// Both are sums of waves that fit the tile exactly, so there is no seam. Waves of nearly the same
// length and direction run together and apart again, which gives the forks that real ripples have.
import { HalfFloatType, LinearFilter, LinearMipmapLinearFilter, NearestFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { drawInto, fill } from "./passes";

const SIZE = 512, FINE_SIZE = 1024;
/** Ripples across one tile, from its upwind to its downwind side. */
const WAVES = 46;

const COMMON = /* glsl */`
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
// ... then the ripples they stand for: slope across and along, height, and a random grain.
const RIPPLES = COMMON + /* glsl */`
uniform sampler2D uWave;
float ripple(ivec2 p) {
  vec2 f = texelFetch(uWave, p & ${FINE_SIZE - 1}, 0).xy;
  float t = fract(atan(f.y, f.x) / 6.2831853), full = smoothstep(0.05, 0.75, length(f));
  // Like a little dune: a long rounded back that ends in an edge, and a short steep front.
  float u = t / 0.70, v = (t - 0.70) / 0.30;
  return (t < 0.70 ? u * u * (1.9 - 0.9 * u) : (1.0 - v) * (1.0 - v) * (1.0 + 0.6 * v)) * full;
}
void main() {
  ivec2 p = ivec2(gl_FragCoord.xy);
  // Slopes in units of "ripple heights per ripple length".
  vec2 g = vec2(ripple(p + ivec2(1, 0)) - ripple(p - ivec2(1, 0)), ripple(p + ivec2(0, 1)) - ripple(p - ivec2(0, 1))) * ${FINE_SIZE}.0 / (2.0 * ${WAVES}.0);
  oOut = vec4(clamp(g * 0.125 + 0.5, 0.0, 1.0), ripple(p), cell(p));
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

// The crust. Clay breaks into plates whose edges curl up a little; between them run the cracks, wide
// ones and thin ones. (Slope in xy; in z the crack, 0, or the tone of the plate, 0.55 to 1; in w stones.)
const CRUST = COMMON + /* glsl */`
const float N = 13.0;
vec2 seed(vec2 c) { ivec2 i = ivec2(mod(c, N)); return vec2(cell(i * 7 + 131), cell(i * 11 + 977)); }
// Distance to the nearest crack, and the number of the plate.
vec3 plates(vec2 p) {
  vec2 c = floor(p), f = p - c, best = vec2(0.0), own = vec2(0.0);
  float d = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
    vec2 g = vec2(i, j), r = g + 0.08 + 0.84 * seed(c + g) - f;
    float q = dot(r, r);
    if (q < d) { d = q; best = r; own = g; }
  }
  d = 9.0;
  for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) {
    vec2 g = own + vec2(i, j), r = g + 0.08 + 0.84 * seed(c + g) - f;
    if (dot(r - best, r - best) > 1e-5) d = min(d, dot(0.5 * (r + best), normalize(r - best)));
  }
  return vec3(d, mod(c + own, N));
}
float height(vec2 p, out vec2 tone) {
  // The lines waver, and every crack has its own width.
  vec2 w = p + vec2(cloud(p, 22.0, 900.0), cloud(p, 22.0, 940.0)) * 0.0036;
  vec3 a = plates(w * N);
  float wide = 0.030 + 0.022 * clamp(cloud(p, 14.0, 980.0) * 0.5 + 0.5, 0.0, 1.5);
  float open = smoothstep(wide * 0.35, wide * 1.5, a.x);
  tone = vec2(open, cell(ivec2(a.yz) + 40));
  return open * (0.7 + 0.3 * exp(-a.x * 9.0));
}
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
void main() {
  vec2 p = gl_FragCoord.xy / ${FINE_SIZE}.0, e = vec2(1.0 / ${FINE_SIZE}.0, 0.0), tone, t;
  float h = height(p, tone);
  vec2 g = vec2(height(p + e, t) - height(p - e, t), height(p + e.yx, t) - height(p - e.yx, t)) * ${FINE_SIZE}.0 / (2.0 * N);
  oOut = vec4(clamp(g * 0.07 + 0.5, 0.0, 1.0), tone.x * (0.55 + 0.45 * tone.y), stones(p));
}
`;

export interface Detail { ripples: Texture; veil: Texture; crust: Texture; dispose(): void; paint(): void }

export function createDetail(renderer: WebGLRenderer, sharp: number): Detail {
  const make = (size: number): WebGLRenderTarget => new WebGLRenderTarget(size, size, {
    depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: sharp,
  });
  const a = make(FINE_SIZE), b = make(SIZE), c = make(FINE_SIZE);
  const detail: Detail = {
    ripples: a.texture, veil: b.texture, crust: c.texture,
    paint() {
      const waves = new WebGLRenderTarget(FINE_SIZE, FINE_SIZE, { depthBuffer: false, format: RGBAFormat, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false });
      const steps = [[waves, fill(WAVE, {})], [a, fill(RIPPLES, { uWave: { value: waves.texture } })], [b, fill(VEIL, {})], [c, fill(CRUST, {})]] as const;
      for (const [t, m] of steps) { drawInto(renderer, t, m); renderer.setRenderTarget(null); m.dispose(); }
      waves.dispose();
    },
    dispose() { a.dispose(); b.dispose(); c.dispose(); },
  };
  detail.paint();
  return detail;
}

// The fine marks on the sand, painted once at the start into two textures that repeat:
// ripples the wind has drawn, and streaks, clouds and single grains.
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

export interface Detail { ripples: Texture; veil: Texture; dispose(): void; paint(): void }

export function createDetail(renderer: WebGLRenderer, sharp: number): Detail {
  const make = (size: number): WebGLRenderTarget => new WebGLRenderTarget(size, size, {
    depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: sharp,
  });
  const a = make(FINE_SIZE), b = make(SIZE);
  const detail: Detail = {
    ripples: a.texture, veil: b.texture,
    paint() {
      const waves = new WebGLRenderTarget(FINE_SIZE, FINE_SIZE, { depthBuffer: false, format: RGBAFormat, type: HalfFloatType, minFilter: NearestFilter, magFilter: NearestFilter, generateMipmaps: false });
      const steps = [[waves, fill(WAVE, {})], [a, fill(RIPPLES, { uWave: { value: waves.texture } })], [b, fill(VEIL, {})]] as const;
      for (const [t, m] of steps) { drawInto(renderer, t, m); renderer.setRenderTarget(null); m.dispose(); }
      waves.dispose();
    },
    dispose() { a.dispose(); b.dispose(); },
  };
  detail.paint();
  return detail;
}

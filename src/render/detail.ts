// The fine marks on the sand, painted once at the start into two small textures that repeat:
// ripples the wind has drawn, and streaks, clouds and single grains.
//
// Both are sums of waves that fit the tile exactly, so there is no seam. Waves of nearly the same
// length and direction run together and apart again, which gives the forks that real ripples have.
import { LinearFilter, LinearMipmapLinearFilter, RepeatWrapping, RGBAFormat, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { drawInto, fill } from "./passes";

const SIZE = 512;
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

// x across the wind, y along it. Out: slope across and along, height, and a random grain.
const RIPPLES = COMMON + /* glsl */`
vec2 field(vec2 p) {
  vec2 s = vec2(0.0);
  for (int i = 0; i < 34; i++) {
    float n = float(i);
    float g1 = sqrt(-2.0 * log(rnd(n + 1.0) + 1e-4)), g2 = 6.2832 * rnd(n + 40.0);
    vec2 k = floor(vec2(g1 * cos(g2) * 5.5, ${WAVES}.0 + g1 * sin(g2) * 4.0) + 0.5);
    float a = 6.2831853 * (dot(k, p) + rnd(n + 80.0));
    s += vec2(cos(a), sin(a));
  }
  return s / sqrt(34.0);
}
float ripple(vec2 p) {
  vec2 f = field(p);
  float t = fract(atan(f.y, f.x) / 6.2831853), full = smoothstep(0.05, 0.75, length(f));
  // Upwind side long, lee side short, like a little dune.
  float h = t < 0.68 ? smoothstep(0.0, 1.0, t / 0.68) : 1.0 - smoothstep(0.0, 1.0, (t - 0.68) / 0.32);
  return h * full;
}
void main() {
  vec2 p = gl_FragCoord.xy / ${SIZE}.0;
  float e = 0.5 / ${SIZE}.0;
  // Slopes in units of "ripple heights per ripple length".
  vec2 g = vec2(ripple(p + vec2(e, 0)) - ripple(p - vec2(e, 0)), ripple(p + vec2(0, e)) - ripple(p - vec2(0, e))) / (2.0 * e * ${WAVES}.0);
  oOut = vec4(g * 0.125 + 0.5, ripple(p), cell(ivec2(gl_FragCoord.xy)));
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
  const make = (): WebGLRenderTarget => new WebGLRenderTarget(SIZE, SIZE, {
    depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, wrapS: RepeatWrapping, wrapT: RepeatWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true, anisotropy: sharp,
  });
  const a = make(), b = make();
  const detail: Detail = {
    ripples: a.texture, veil: b.texture,
    paint() {
      for (const [t, code] of [[a, RIPPLES], [b, VEIL]] as const) {
        const m = fill(code, {});
        drawInto(renderer, t, m);
        renderer.setRenderTarget(null);
        m.dispose();
      }
    },
    dispose() { a.dispose(); b.dispose(); },
  };
  detail.paint();
  return detail;
}

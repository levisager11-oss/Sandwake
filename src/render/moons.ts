// The faces of the two moons, painted once at the start. Side by side in one texture: how the
// ground leans (red, green), how light it is (blue), and where a disc ends (alpha).
import { TURN_GLSL } from "./sure.glsl";
import { ClampToEdgeWrapping, LinearFilter, LinearMipmapLinearFilter, RGBAFormat, UnsignedByteType, WebGLRenderTarget, type Texture, type WebGLRenderer } from "three";
import { drawInto, fill } from "./passes";

const SIZE = 512;

const FACE = /* glsl */`${TURN_GLSL}
out vec4 oOut;
float rnd(float n) { return fract(sin(n * 12.9898 + 4.1414) * 43758.5453); }
vec3 ball(float n) {
  float z = rnd(n) * 1.15 - 0.15, a = rnd(n + 0.37) * 6.2832, r = sqrt(max(0.0, 1.0 - z * z));
  return vec3(cos(a) * r, sin(a) * r, z);
}
float lattice(vec3 p, float seed) {
  vec3 i = floor(p), f = p - i; f = f * f * (3.0 - 2.0 * f);
  float s = 0.0;
  for (int k = 0; k < 8; k++) {
    vec3 c = vec3(k & 1, k >> 1 & 1, k >> 2 & 1), w = mix(1.0 - f, f, c);
    s += w.x * w.y * w.z * rnd(dot(i + c, vec3(1.0, 57.0, 113.0)) + seed);
  }
  return s;
}
float cloud(vec3 p, float seed) {
  float s = 0.0, a = 0.5;
  for (int i = 0; i < 5; i++) { s += a * lattice(p, seed); p = p * 2.03 + 7.1; a *= 0.5; }
  return s;
}
// Height of the ground (x) and freshly thrown, light dust round young craters (y).
vec2 ground(vec3 p, bool red) {
  float seed = red ? 400.0 : 0.0;
  vec2 g = vec2((cloud(p * 5.0, seed) - 0.5) * (red ? 0.10 : 0.022), 0.0);
  int many = red ? 60 : 130;
  for (int i = 0; i < many; i++) {
    float n = float(i) * 3.0 + seed + 11.0, luck = rnd(n + 1.7);
    float r = (red ? 0.035 : 0.014) + (red ? 0.26 : 0.17) * pow(luck, 7.0) + 0.03 * rnd(n + 2.2);
    vec3 at = ball(n);
    float q = length(p - at) / r;
    if (q > 5.0) continue;
    // A bowl with a raised rim; the wide ones are flat inside.
    float deep = r * mix(0.20, 0.085, smoothstep(0.05, 0.18, r));
    float bowl = q < 1.0 ? max(q * q - 1.0, -0.62) : 0.0, rim = exp(-(q - 1.0) * (q - 1.0) * (q < 1.0 ? 60.0 : 9.0));
    g.x += deep * (bowl + 0.42 * rim);
    if (!red && rnd(n + 5.1) > 0.90) {
      vec3 d = p - at;
      float turn = turnOf(vec2(dot(d, normalize(cross(at, vec3(1.0, 0.2, 0.0)))), dot(d, normalize(cross(at, vec3(0.3, 1.0, 0.1))))));
      g.y += exp(-q * 0.75) * (0.55 + 0.45 * sin(turn * 9.0 + rnd(n) * 6.0) * sin(turn * 5.0));
    }
  }
  return g;
}
void main() {
  bool red = gl_FragCoord.x > ${SIZE}.0;
  // A little wider than the disc, so that its edge has something to blend into.
  vec2 c = (vec2(mod(gl_FragCoord.x, ${SIZE}.0), gl_FragCoord.y) / ${SIZE}.0 * 2.0 - 1.0) * 1.02;
  float r = length(c);
  if (r > 0.997) c *= 0.997 / r;
  vec3 p = vec3(c, sqrt(max(0.0, 1.0 - dot(c, c))));
  float e = 0.005;
  vec3 x = normalize(vec3(p.z, 0.0, -p.x)), y = cross(p, x);
  vec2 g = ground(p, red);
  vec2 lean = (vec2(ground(normalize(p + x * e), red).x, ground(normalize(p + y * e), red).x) - g.x) / e;
  float light;
  if (red) light = 0.62 + 0.5 * (cloud(p * 3.1, 90.0) - 0.5) + g.x * 2.0;
  else {
    // Dark plains of old lava on the pale highland.
    float sea = smoothstep(0.50, 0.60, cloud(p * 1.7 + 3.0, 20.0) + 0.05 * cloud(p * 9.0, 30.0));
    light = 0.80 - 0.30 * sea + 0.25 * (cloud(p * 7.0, 50.0) - 0.5) + 0.22 * g.y;
  }
  oOut = vec4(clamp(lean * 0.7 + 0.5, 0.0, 1.0), clamp(light, 0.0, 1.0), 1.0);
}
`;

export function createMoons(renderer: WebGLRenderer): { faces: Texture; paint(): void; dispose(): void } {
  const target = new WebGLRenderTarget(SIZE * 2, SIZE, {
    depthBuffer: false, format: RGBAFormat, type: UnsignedByteType, wrapS: ClampToEdgeWrapping, wrapT: ClampToEdgeWrapping,
    minFilter: LinearMipmapLinearFilter, magFilter: LinearFilter, generateMipmaps: true,
  });
  const moons = {
    faces: target.texture,
    paint() {
      const m = fill(FACE, {});
      drawInto(renderer, target, m);
      renderer.setRenderTarget(null);
      m.dispose();
    },
    dispose() { target.dispose(); },
  };
  moons.paint();
  return moons;
}

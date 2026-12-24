// The sky behind everything: the air's own colour in every direction, the sun in it, two moons and,
// when it is dark, the stars.
import { CLOUD_SKY_GLSL } from "./clouds";
import { BufferAttribute, BufferGeometry, GLSL3, LessEqualDepth, Mesh, ShaderMaterial, type IUniform, type Texture, type WebGLRenderer } from "three";
import { PALE, RED } from "./light";
import { createMoons } from "./moons";
import { HAZE_GLSL } from "./sky";
import { STREWN_GLSL } from "./slim";

const VERTEX = /* glsl */`
out vec3 vDir;
void main() {
  // Lies at the far end of the picture, so it is only drawn where nothing else is.
  gl_Position = vec4(position.xy, 1.0, 1.0);
  vec4 d = inverse(projectionMatrix) * vec4(position.xy, 1.0, 1.0);
  vDir = (vec4(d.xyz / d.w, 0.0) * viewMatrix).xyz;
}
`;
const FRAGMENT = HAZE_GLSL + STREWN_GLSL + /* glsl */`
uniform vec3 uSunLight, uRed, uLamp, uSky0, uBounce;
uniform float uNight, uDrift;
uniform mat3 uTurn;
uniform sampler2D uFaces, uVeil;
uniform int uSteps;
uniform float uSeed;
` + CLOUD_SKY_GLSL + /* glsl */`
in vec3 vDir;
out vec4 oColour;

// One moon: its light (rgb) and how much of the pixel it covers (a). The sun lights it from where
// it really stands, so its phase and the shadows in its craters come out right by themselves.
vec4 moon(vec3 d, vec3 at, float wide, float side, vec3 tint, float rough) {
  vec3 right = normalize(cross(vec3(0.0, 1.0, 0.0), at)), up = cross(at, right);
  vec2 q = vec2(dot(d, right), dot(d, up)) / wide;
  vec2 qx = dFdx(q) * vec2(0.245, 0.49), qy = dFdy(q) * vec2(0.245, 0.49);
  float r = length(q), px = max(fwidth(r), 1e-4);
  float cover = clamp((1.0 - r) / px + 0.5, 0.0, 1.0);
  if (dot(d, at) < 0.0 || cover <= 0.0) return vec4(0.0);
  vec4 face = textureGrad(uFaces, vec2((q.x / 1.02 * 0.5 + 0.5 + side) * 0.5, q.y / 1.02 * 0.5 + 0.5), qx, qy);
  q /= max(1.0, r * 1.001);
  vec3 p = vec3(q, sqrt(max(0.0, 1.0 - dot(q, q))));
  vec3 x = normalize(vec3(p.z, 0.0, -p.x)), y = cross(p, x);
  vec2 lean = (face.xy - 0.5) / 0.7 * rough;
  vec3 n = normalize(p - x * lean.x - y * lean.y);
  // Into the world: the moon's face looks at us.
  vec3 s = vec3(dot(uSun, right), dot(uSun, up), -dot(uSun, at));
  float lit = max(dot(n, s), 0.0) * smoothstep(-0.05, 0.10, dot(p, s));
  // Dusty ground is as bright at the rim as in the middle.
  lit = lit / (lit + 0.55 * max(p.z, 0.0) + 0.05) * 1.5;
  return vec4(tint * face.z * (lit + 0.006 * uNight), cover);
}

float rnd(vec3 p) { p = fract(p * vec3(0.1031, 0.1030, 0.0973)); p += dot(p, p.yxz + 33.33); return fract((p.x + p.y) * p.z); }
// Stars on the six sides of a cube, at most one to a square. px: how wide a pixel is.
vec3 stars(vec3 d, float many, float rare, float px) {
  vec3 a = abs(d);
  vec3 f = a.x > a.y && a.x > a.z ? vec3(d.yz / a.x, d.x > 0.0 ? 1.0 : 2.0) : a.y > a.z ? vec3(d.zx / a.y, d.y > 0.0 ? 3.0 : 4.0) : vec3(d.xy / a.z, d.z > 0.0 ? 5.0 : 6.0);
  vec2 g = f.xy * many, c = floor(g);
  vec3 id = vec3(c + 200.0, f.z * 31.0 + many);
  float luck = rnd(id);
  if (luck > rare) return vec3(0.0);
  vec2 at = c + 0.15 + 0.7 * vec2(rnd(id + 17.0), rnd(id + 41.0));
  float off = length(g - at) / many / px, big = luck / rare;
  float bright = 0.05 + 0.10 * big + 1.6 * pow(big, 24.0), warm = rnd(id + 73.0);
  // Never smaller than a pixel, or it would blink as the picture moves.
  return mix(vec3(0.72, 0.84, 1.15), vec3(1.2, 0.95, 0.72), warm * warm) * bright * exp(-off * off * 1.1);
}

void main() {
  vec3 d = normalize(vDir);
  float c = dot(d, uSun), off = acos(clamp(c, -1.0, 1.0)), px = length(fwidth(d)) * 0.62;
  vec3 air = airLight(d), colour = air;
  // What the air on the way lets through.
  float way = 1.0 / (max(d.y, 0.0) + 0.045);
  vec3 through = exp(-vec3(0.075, 0.098, 0.135) * way);
  float open = 1.0;
  if (d.y > 0.015 && uNight < 1.0) {
    // Thin high ice clouds: torn veils whose threads bend with the wind up there.
    vec2 p = d.xz / (d.y + 0.16) + vec2(uDrift, -0.4 * uDrift);
    vec4 wide = texture(uVeil, p * 0.083 + 0.31);
    vec2 q = vec2(p.x * 0.53 - p.y * 0.85, p.x * 0.85 + p.y * 0.53) + (wide.yz - 0.5) * vec2(1.5, 0.6);
    float hair = texture(uVeil, q * vec2(0.20, 0.036)).z * 0.6 + texture(uVeil, q * vec2(0.52, 0.085) + 0.5).z * 0.4;
    float ice = smoothstep(0.42, 0.80, wide.y * 0.62 + hair * 0.38) * smoothstep(0.36, 0.72, hair);
    ice *= smoothstep(0.02, 0.24, d.y) * (1.0 - uNight);
    float ahead = max(c, 0.0), white = 0.17 + 0.12 * ahead * ahead + 0.5 * pow(ahead, 24.0);
    colour += ice * (uSunLight * white + colour * 0.10);
  }
  float shine = uExposure * 0.085;
  shine = shine / (1.0 + shine / 1.55);
  vec4 a = moon(d, uMoon, ${Math.sin(PALE).toFixed(6)}, 0.0, vec3(1.0, 0.965, 0.90), 1.0);
  vec4 b = moon(d, uRed, ${Math.sin(RED).toFixed(6)}, 1.0, vec3(0.42, 0.17, 0.105), 1.3);
  // The small one passes in front.
  colour += mix(a.rgb * a.a, b.rgb, b.a) * through * shine;
  open = (1.0 - a.a) * (1.0 - b.a);
  if (uNight > 0.0 && d.y > -0.02 && open > 0.0) {
    vec3 s = uTurn * d;
    // A band of countless faint ones runs across.
    float lane = dot(s, vec3(0.36, 0.48, 0.80)), band = exp(-lane * lane * 11.0);
    vec4 v = textureLod(uVeil, s.xy * 0.31 + s.z * 0.17, 1.0);
    float glow = band * (0.25 + 1.5 * smoothstep(0.36, 0.72, v.y * 0.65 + v.z * 0.35)) * (1.0 - 0.75 * exp(-lane * lane * 130.0) * smoothstep(0.35, 0.6, v.z));
    colour += (stars(s, 26.0, 0.40, px) * 1.5 + stars(s, 74.0, 0.14 + 0.46 * band, px) * 0.6 + vec3(0.050, 0.054, 0.066) * glow) * through * open * uNight * uNight;
  }
  // The sun's disc is half a degree wide and darker at its rim. Dust right before it makes a small glow.
  float disc = smoothstep(0.00490, 0.00445, off);
  float rim = sqrt(max(0.0, 1.0 - off * off / (0.0049 * 0.0049)));
  float low = smoothstep(-0.015, 0.0, d.y) * (1.0 - uNight) * step(-0.014, uSun.y);
  colour += uSunLight * low * (disc * (0.45 + 0.55 * rim) * 26.0 + 0.55 * exp(-off * 26.0) + 1.7 * exp(-off * 110.0));
  vec4 clouds = cloudSky(d, cameraPosition, air, fract(52.9829189 * fract(dot(gl_FragCoord.xy + uSeed, vec2(0.06711056, 0.00583715)))));
  colour = colour * clouds.a + clouds.rgb;
  oColour = vec4(strewn(colour), 1.0);
}
`;

export function createHeaven(renderer: WebGLRenderer, shared: Record<string, IUniform>, veil: Texture): { mesh: Mesh; paint(): void; setLevel(level: number): void; dispose(): void } {
  const g = new BufferGeometry(), moons = createMoons(renderer);
  g.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const uniforms = { ...shared, uFaces: { value: moons.faces }, uVeil: { value: veil }, uSteps: { value: 6 }, uSeed: { value: 0 } };
  const material = new ShaderMaterial({ glslVersion: GLSL3, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, depthWrite: false, depthFunc: LessEqualDepth });
  const mesh = new Mesh(g, material);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false;
  mesh.renderOrder = 1;
  // The steps through the clouds are strewn unlike in every picture: the eye takes sixteen of them together.
  let turn = 0;
  mesh.onBeforeRender = () => { uniforms.uSeed.value = (turn = (turn + 1) % 16) * 5.588; };
  return { mesh, paint: moons.paint, setLevel(level) { uniforms.uSteps.value = [4, 6, 10, 12][level]; }, dispose() { g.dispose(); material.dispose(); moons.dispose(); } };
}

// What one sees from the air of something that lies hidden or of somebody who waits: a thin column of smoke that climbs, leans with the wind and frays, seen from kilometres away; at its foot
// a small fire, by night the light of it, on the sand round it too; and the glint of glass on a wreck when the sun stands right. All of it one draw over the finished picture, and
// every puff knows by itself where it is.
import { AddEquation, BufferAttribute, CustomBlending, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, ShaderMaterial, Vector2, Vector4, type IUniform } from "three";
import { WIND } from "../../world/dunes";
import type { Light } from "../api";
import { BEFORE_GLSL, OVER_GLSL, overUniforms } from "../over";
import { CLEAR_GLSL } from "../sky";

/** Columns at once; puffs of each, tongues of its fire; and glints at once. */
export const COLUMNS = 4, GLINTS = 6;
const PUFFS = 96, NEW = 40, TONGUES = 8, EACH = PUFFS + TONGUES + 2;
/** How long a puff lives (s), and the young ones among them, that close the column near the fire. */
const LASTS = 46, YOUNG = 9;

export interface Column {
  /** Its foot, in the world. */
  x: number; y: number; z: number;
  /** How much of it there is, 0 to 1; how dark (0 white wood ash, 1 oil and cloth); how much larger than the smoke of a small fire; and how much of a fire burns at its foot, 0 to 1. */
  much: number; dark: number; large: number; fire: number;
}
export interface Glint { x: number; y: number; z: number; /** 0 to 1. */ much: number }
export interface Smokes {
  /** For the stage's `over`. */
  mesh: Mesh;
  /** Each keeps its place in the list. `night`: how much a flame counts beside the light there is, 0 to 1. */
  show(columns: readonly (Column | null)[], glints: readonly (Glint | null)[], origin: { x: number; z: number }, t: number, dim: { sun: number; sky: number }, night: number): void;
  dispose(): void;
}

const VERTEX = /* glsl */`
attribute vec4 aSeed; // three dice, and whose it is (a glint: from ${COLUMNS} on)
attribute float aKind; // 0 a puff, 1 a tongue of the fire, 2 its shine, 3 its light on what stands round it, 4 a glint
uniform vec4 uFoot[${COLUMNS}], uHow[${COLUMNS}], uGlint[${GLINTS}]; // where, and how much; how dark, how large, how much fire, its own time
uniform vec2 uDrift; uniform vec3 uSunDir; uniform float uTime, uNight;
varying vec2 vAt; varying float vA, vFar, vHot, vOld, vSeed; varying vec3 vEye, vSun, vMid; varying vec4 vThrough; flat varying float vKind;
${BEFORE_GLSL}${CLEAR_GLSL}
void main() {
  int i = int(aSeed.w + 0.5); vKind = aKind; vAt = position.xy; vSeed = aSeed.x; vHot = 0.0; vOld = 0.0; vMid = vec3(0.0); vThrough = vec4(0.0); vSun = vec3(0.0); vEye = vec3(0.0, 0.0, 1.0); vFar = 1.0; vA = 0.0;
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  if (aKind > 3.5) {
    vec4 g = uGlint[i - ${COLUMNS}]; if (g.w < 0.01) return;
    vec4 mv = viewMatrix * vec4(g.xyz, 1.0); vFar = -mv.z; vA = g.w * unveiled(g.xyz) * clear(cameraPosition.y, g.y, length(mv.xyz)).g;
    // (It stands a few metres before the wreck, or the sand behind it would eat half of it.)
    mv.xyz *= 1.0 - min(6.0 / vFar, 0.3); vFar = -mv.z; mv.xy += position.xy * max(0.8, vFar * 0.026) * (0.35 + 0.65 * g.w); gl_Position = projectionMatrix * mv; return;
  }
  vec4 foot = uFoot[i], how = uHow[i]; if (foot.w < 0.01) return;
  // (From kilometres away it would be a hair: it seems nearer than it is, the farther the more.)
  float off = distance(foot.xyz, cameraPosition), grown = max(1.0, pow(off / 520.0, 0.62)) * how.y, wide_ = max(1.0, pow(off / 420.0, 0.86)) * how.y; vA = foot.w;
  if (aKind < 0.5) {
    bool young = aSeed.z > 1.0; float life = young ? ${YOUNG.toFixed(1)} : ${LASTS.toFixed(1)}, k = fract(aSeed.y + uTime / life), age = k * life;
    // It rises fast over the fire and slower above, and the wind has more and more of it; what throws one puff about throws its neighbours too.
    float y = 0.75 + (2.9 * age + 0.9 * (1.0 - exp(-age))) * (1.0 - 0.0048 * age), born = uTime - age, wild = 0.16 * pow(age, 0.9);
    vec2 side = vec2(-uDrift.y, uDrift.x), bent = uDrift * (0.55 * age + 0.030 * age * age) + side * wild * (1.5 * sin(born * 0.31 + float(i) * 2.1) + 0.8 * sin(born * 0.83 + 1.7)) + uDrift * wild * 1.1 * sin(born * 0.47 + 4.0) + (vec2(aSeed.x, fract(aSeed.x * 37.3)) - 0.5) * 0.22 * age;
    vec3 p = foot.xyz + vec3(bent.x, y, bent.y) * grown;
    float size = (0.22 + 0.34 * pow(age, 0.84)) * (0.8 + 0.4 * aSeed.x) * wide_, turn = aSeed.x * 40.0 + age * (aSeed.x - 0.5) * 0.4, c = cos(turn), s = sin(turn); vec4 mv = viewMatrix * vec4(p, 1.0);
    mv.xy += mat2(c, s, -s, c) * position.xy * size; vFar = -mv.z; vec3 e = cameraPosition - p; vEye = e / max(length(e), 0.1);
    vec3 sun = mat3(viewMatrix) * uSunDir; vSun = vec3(mat2(c, -s, s, c) * sun.xy, sun.z); vHot = how.z * exp(-y / (2.0 + 6.0 * uNight)) * (0.75 + 0.25 * sin(uTime * 9.0 + float(i))); vOld = k * (young ? 0.25 : 1.0);
    vA *= (young ? 0.24 * smoothstep(1.0, 0.45, k) * smoothstep(0.0, 1.2, age) : 0.36 * smoothstep(0.05, 0.15, k) * pow(1.0 - k, 1.2)) * smoothstep(0.0, 0.03, k) * mix(1.0, 0.55, step(2.0, how.y));
    vA *= unveiled(p) * smoothstep(0.35 * size + 0.3, 1.5 * size + 1.0, vFar) * pow(clear(cameraPosition.y, p.y, length(e) * 0.7).g, 0.8); vThrough = vec4(size, 0.0, 0.0, how.x);
    if (vA > 0.004) gl_Position = projectionMatrix * mv;
    return;
  }
  vA *= how.z * unveiled(foot.xyz); if (vA < 0.01) return;
  if (aKind < 1.5) {
    // Tongues that shoot up and tear off, never two alike.
    float beat = uTime * (1.7 + 1.1 * aSeed.x) + aSeed.y * 7.0, k = fract(beat), n = floor(beat), a = 6.2832 * fract(n * 0.618 + aSeed.x), high = (0.24 + 0.40 * fract(n * 0.377 + aSeed.y)) * (0.45 + 0.55 * sin(k * 3.14159));
    vec3 p = foot.xyz + vec3(cos(a) * 0.15, 0.04 + 0.16 * k + high * 0.5, sin(a) * 0.15); p.xz += uDrift * high * 0.22 * (position.y + 1.0);
    vec4 mv = viewMatrix * vec4(p, 1.0); mv.x += position.x * (0.12 + 0.09 * aSeed.z); mv.y += position.y * high * 0.62; vFar = -mv.z; vHot = 1.0 - k; if (off > 260.0) return; gl_Position = projectionMatrix * mv; vA *= (1.0 - 0.7 * k * k) * mix(0.42, 0.85, uNight); return;
  }
  vec4 mv = viewMatrix * vec4(foot.xyz + vec3(0.0, 0.5, 0.0), 1.0); float flicker = 0.84 + 0.10 * sin(uTime * 11.0 + float(i) * 3.0) + 0.08 * sin(uTime * 23.7);
  if (aKind < 2.5) { float wide = max(0.9 + 1.6 * uNight, off * (0.0030 + 0.0125 * uNight)); mv.xy += position.xy * wide; vFar = -mv.z; vA *= flicker * mix(0.16, 0.62, uNight); gl_Position = projectionMatrix * mv; return; }
  // The light on what stands round about: a card before all of it that looks up for every pixel where that is (as with the flares).
  if (uNight < 0.05 || off > 700.0) return;
  float reach = 15.0, before = max(-mv.z - reach, 0.6), wide = reach * before / max(-mv.z, 1.0) * 1.15; vMid = mv.xyz; vThrough = vec4(1.0 / projectionMatrix[0][0], 1.0 / projectionMatrix[1][1], reach, 0.0); vSun = mat3(viewMatrix) * vec3(0.0, 1.0, 0.0); vA *= flicker * uNight; vFar = 1.0;
  gl_Position = projectionMatrix * (off < reach * 1.3 ? vec4(position.xy * vThrough.xy * 0.7, -0.7, 1.0) : vec4(mv.xy * before / -mv.z + position.xy * wide, -before, 1.0));
}`;

const FRAGMENT = /* glsl */`
uniform vec3 uSun, uSky, uBounce; uniform vec2 uDim; uniform sampler2D uTorn, uScene; uniform float uTime, uNight;
varying vec2 vAt; varying float vA, vFar, vHot, vOld, vSeed; varying vec3 vEye, vSun, vMid; varying vec4 vThrough; flat varying float vKind;
${OVER_GLSL}
const vec3 FIRE = vec3(1.0, 0.36, 0.075);
void main() {
  if (vKind < 0.5) {
    float r = length(vAt); if (r > 0.99) discard;
    vec4 torn = texture2D(uTorn, vAt * 0.23 + vSeed * vec2(9.1, 5.3) + vec2(0.0, uTime * 0.006)); float cloud = clamp(0.5 + 2.2 * (torn.y * 0.6 + torn.z * 0.4 - 0.5), 0.0, 1.0), a = smoothstep(1.0, 0.2, r + (cloud - 0.5) * 1.1) * smoothstep(1.0, 0.72, r) * vA;
    if (a < 0.003) discard;
    a *= free(vFar, vThrough.x * 0.6);
    vec3 N = normalize(vec3(vAt, sqrt(max(0.05, 1.0 - r * r)))); float side = clamp(0.45 + 0.5 * dot(N, vSun) + 0.5 * (cloud - 0.5), 0.05, 1.2), behind = max(-vSun.z, 0.0);
    // Dark where it is new and thick; old smoke is thin, and the light goes through it.
    vec3 own = mix(vec3(0.085, 0.074, 0.064), vec3(0.36, 0.33, 0.30), smoothstep(0.0, 0.75, vOld)) * mix(1.75, 0.9, vThrough.w);
    vec3 light = own * (uSun * uDim.x * (0.10 + 0.38 * side + 0.30 * behind * behind * vOld) + uSky * uDim.y * (0.40 + 0.12 * N.y) + uBounce * uDim.y * 0.10) + FIRE * vHot * (0.10 + 0.5 * uNight) * (0.3 + 0.7 * cloud);
    gl_FragColor = vec4(film(light) * a, a); return;
  }
  if (vKind < 1.5) {
    float u = 0.5 + 0.5 * vAt.y, wide = 1.9 * sqrt(u + 0.02) * (1.0 - u) * (1.0 - 0.35 * u) + 0.01, x = vAt.x + 0.35 * (texture2D(uTorn, vec2(vSeed, u * 0.35 - uTime * 0.55)).y - 0.5) * (0.4 + u) * 2.0, in_ = 1.0 - abs(x) / wide; if (in_ <= 0.0) discard;
    float b = in_ * (2.0 - in_) * vA * free(vFar, 0.25); gl_FragColor = vec4(mix(vec3(1.0, 0.26, 0.03), vec3(1.0, 0.80, 0.42), smoothstep(0.35, 1.0, in_) * (1.0 - 0.8 * u)) * b, b * 0.35); return;
  }
  if (vKind < 2.5) { float q = max(1.0 - length(vAt), 0.0), a = vA * free(vFar, 0.8); gl_FragColor = vec4((FIRE * q * q * q + vec3(1.0, 0.72, 0.40) * 0.55 * smoothstep(0.70, 1.0, q)) * a, 0.0); return; }
  if (vKind > 3.5) {
    // A spark with four thin rays: what the sun does on a curved piece of glass.
    float r = length(vAt), core = smoothstep(0.24, 0.0, r), rays = (exp(-abs(vAt.x) * 30.0) + exp(-abs(vAt.y) * 30.0)) * pow(max(1.0 - r, 0.0), 2.0), haze = pow(max(1.0 - r, 0.0), 4.0) * 0.25;
    gl_FragColor = vec4(vec3(1.0, 0.93, 0.80) * min(core * 2.6 + rays * 0.9 + haze, 3.0) * vA * free(vFar, 2.0) * uDim.x, 0.0); return;
  }
  vec2 size = vec2(textureSize(uDepth, 0)); ivec2 at = ivec2(gl_FragCoord.xy * uOver * size), least = ivec2(0), most = ivec2(size) - 1; float near = uNearFar.x, far = uNearFar.y;
  #define STANDS(o) (vec3(((vec2(clamp(at + o, least, most)) + 0.5) / size * 2.0 - 1.0) * vThrough.xy, -1.0) * (near * far / (far - texelFetch(uDepth, clamp(at + o, least, most), 0).r * (far - near))))
  vec3 p = STANDS(ivec2(0)), to = vMid - p; float q = dot(to, to); if (q > vThrough.z * vThrough.z || p.z < -3.0e4) discard;
  vec3 dx = STANDS(ivec2(1, 0)) - p, dy = STANDS(ivec2(0, 1)) - p, N = cross(dx, dy); float big = length(N); N = big > 1e-9 ? mix(N / big, vSun, smoothstep(30.0, 140.0, -p.z)) : vSun;
  float d = sqrt(q), shine = (max(dot(N, to) / max(d, 0.05), 0.0) * 0.80 + 0.20) / (0.6 + q * 0.16) * smoothstep(vThrough.z, vThrough.z * 0.3, d) * vA * 2.1;
  vec3 there = min(texelFetch(uScene, at, 0).rgb, vec3(50.0)), lit = uSky * 0.5 + uSun * 0.35 + 0.002, own = clamp(there / dot(lit, vec3(0.333)), 0.03, 0.9);
  gl_FragColor = vec4(max(film(there + own * FIRE * shine) - film(there), 0.0), 0.0);
}`;

/** `soot`: the ash in the air, as everything far away is seen through it. */
export function createSmokes(light: Light, soot: IUniform): Smokes {
  const geometry = new InstancedBufferGeometry(), all = COLUMNS * EACH + GLINTS, seeds = new Float32Array(all * 4), kinds = new Float32Array(all); let dice = 23;
  const roll = (): number => (dice = (dice * 48271) % 2147483647) / 2147483647;
  // (The light on the ground first, then smoke, then the flames before it.)
  for (let i = 0, n = 0; i < COLUMNS; i++) for (let k = 0; k < EACH; k++, n++) { const kind = k === 0 ? 3 : k <= PUFFS ? 0 : k < EACH - 1 ? 1 : 2; kinds[n] = kind;
    // (The young ones, whose third die is above 1, and the others each lie evenly spread over their time: else there would be gaps in the column.)
    const born = k <= NEW; seeds.set([roll(), kind ? roll() : born ? (k - 1 + 0.3 * roll()) / NEW : (k - 1 - NEW + 0.3 * roll()) / (PUFFS - NEW), !kind && born ? 1.5 : roll(), i], n * 4);
  }
  for (let g = 0; g < GLINTS; g++) { const n = COLUMNS * EACH + g; kinds[n] = 4; seeds.set([roll(), roll(), roll(), COLUMNS + g], n * 4); }
  geometry.setAttribute("position", new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); geometry.setIndex([0, 1, 2, 0, 2, 3]);
  geometry.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4)); geometry.setAttribute("aKind", new InstancedBufferAttribute(kinds, 1)); geometry.instanceCount = all;
  const foot = Array.from({ length: COLUMNS }, () => new Vector4()), how = Array.from({ length: COLUMNS }, () => new Vector4()), glint = Array.from({ length: GLINTS }, () => new Vector4());
  const own: Record<string, IUniform> = { uFoot: { value: foot }, uHow: { value: how }, uGlint: { value: glint }, uDrift: { value: new Vector2(WIND.x, WIND.z) }, uTime: { value: 0 }, uNight: { value: 0 }, uDim: { value: new Vector2(1, 1) }, uSunDir: { value: light.dir }, uSun: { value: light.sun }, uSky: { value: light.sky }, uBounce: { value: light.bounce } };
  const material = new ShaderMaterial({ name: "signs", transparent: true, depthWrite: false, depthTest: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor, uniforms: { ...overUniforms, uSoot: soot, ...own }, vertexShader: VERTEX, fragmentShader: FRAGMENT });
  const mesh = new Mesh(geometry, material); mesh.frustumCulled = false; mesh.renderOrder = 5.5; mesh.visible = false;
  return {
    mesh,
    show(columns, glints, origin, t, dim, night) {
      let any = false; own.uTime.value = t % 7200; own.uNight.value = night; (own.uDim.value as Vector2).set(dim.sun, dim.sky);
      for (let i = 0; i < COLUMNS; i++) { const c = columns[i]; if (c && c.much > 0.01) { any = true; foot[i].set(c.x - origin.x, c.y, c.z - origin.z, c.much); how[i].set(c.dark, c.large, c.fire, 0); } else foot[i].w = 0; }
      for (let i = 0; i < GLINTS; i++) { const g = glints[i]; if (g && g.much > 0.01) { any = true; glint[i].set(g.x - origin.x, g.y, g.z - origin.z, g.much); } else glint[i].w = 0; }
      mesh.visible = any;
    },
    dispose() { geometry.dispose(); material.dispose(); },
  };
}

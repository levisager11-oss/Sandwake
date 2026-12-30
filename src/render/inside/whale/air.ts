// What hangs in the air in the belly of the whale: the shaft of daylight under the hole through which it breathes, the dust in it, and the sand its breath whirls up: that goes round, rises and is drawn out through the hole. (Sand that trickles in by itself: trickle.ts.)
import { AddEquation, BufferAttribute, BufferGeometry, CustomBlending, GLSL3, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, OneFactor, OneMinusSrcAlphaFactor, RawShaderMaterial, type IUniform } from "three";
import { TURN_GLSL } from "../../sure.glsl";
import type { Shown } from "../part";
import { bellyUniforms, SHAFT_GLSL } from "../whale.glsl";

const HEAD = /* glsl */`precision highp float; uniform mat4 viewMatrix, projectionMatrix; uniform vec4 uBelly; uniform vec3 uOut, uEyeAt, uSkyTint; uniform float uSeconds;
` + TURN_GLSL + SHAFT_GLSL;
/** A slanting tube as long as the way from the hole to the sand. Both of its sides are drawn, each with half of the light: so whoever stands in it hides only what is behind them. */
const TUBE_VERTEX = HEAD + /* glsl */`
in vec3 aRound; out vec3 vAt; flat out vec3 vFrom;
void main() { float t = aRound.z * 12.6; vec3 X = normalize(cross(FALLS, vec3(0.0, 0.0, 1.0))), Z = cross(X, FALLS); vec2 half_ = halfOf(t) * 1.12; vAt = BLOW - FALLS * t + X * aRound.x * half_.x + Z * aRound.y * half_.y; vec2 e = halfOf(0.0); vFrom = vec3(e, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;
const TUBE_FRAGMENT = HEAD + /* glsl */`
in vec3 vAt; flat in vec3 vFrom; out vec4 o;
void main() {
  // How long one looks through it: worked out as if it were as wide everywhere as it is here, and round.
  vec3 X = normalize(cross(FALLS, vec3(0.0, 0.0, 1.0))), Z = cross(X, FALLS), d = vAt - BLOW, v = normalize(vAt - uEyeAt); float t = -dot(d, FALLS); vec2 h = halfOf(t), p = vec2(dot(d, X), dot(d, Z)) / h, q = vec2(dot(v, X), dot(v, Z)) / h; float a = max(dot(q, q), 1e-4), b = dot(p, q), near_ = dot(p - q * b / a, p - q * b / a), deep = 2.0 * sqrt(max(1.0 - near_, 0.0) / a); deep = min(deep, 5.0) * smoothstep(0.0, 0.85, 1.0 - near_);
  vec2 m = p - q * b / a; float turn = turnOf(m), rays = 0.72 + 0.28 * sin(turn * 5.0 + uSeconds * 0.13) * sin(turn * 11.0 - uSeconds * 0.21 + 1.0), drift = 0.80 + 0.20 * sin(t * 1.3 + uSeconds * 0.5 + 2.0 * m.x) * sin(t * 0.7 - uSeconds * 0.31);
  float much = deep * rays * drift * smoothstep(0.0, 0.8, t) * smoothstep(12.4, 10.2, t) * smoothstep(0.6, 2.4, distance(vAt, uEyeAt)) * (0.55 + 0.9 * pow(max(dot(v, FALLS), 0.0), 3.0)); o = vec4(uOut * vec3(1.0, 0.93, 0.82) * much * mix(0.20, 0.085 + 0.030 * uBelly.w, smoothstep(0.1, 0.5, uBelly.z)) * min(1.0, uBelly.z * 7.0), 0.0);
}`;
const MOTE_VERTEX = HEAD + /* glsl */`
uniform float uPixel, uBlows; in vec2 aCorner; in vec4 aSeed; out vec2 vC; out vec4 vLit;
void main() {
  float t = uSeconds; vec3 p; float size = 0.0011 + 0.0016 * fract(aSeed.x * 97.0), much; vec2 h; vec3 X = normalize(cross(FALLS, vec3(0.0, 0.0, 1.0))), Z = cross(X, FALLS);
  if (aSeed.w < 0.5) { // Dust that sinks through the light, and is carried up in it while it breathes.
    float l = fract(aSeed.z + t * 0.006 - uBlows * 0.5) * 11.0, a = aSeed.x * 6.2832 + 0.06 * t, r = sqrt(aSeed.y); h = halfOf(l); p = BLOW - FALLS * l + X * cos(a) * r * h.x + Z * sin(a) * r * h.y + 0.10 * vec3(sin(t * 0.31 + aSeed.x * 40.0), sin(t * 0.23 + aSeed.y * 50.0), cos(t * 0.27 + aSeed.z * 45.0)); much = 0.60 * smoothstep(0.0, 1.0, l) * smoothstep(11.0, 9.5, l); }
  else { // Sand in the wind: it comes off the floor, goes round and up, faster and faster, and out.
    float k = fract(aSeed.z + t * mix(0.16, 0.34, aSeed.y)), a = aSeed.x * 6.2832 + t * mix(0.9, 2.6, k) + k * 3.0, r = mix(3.4 + 1.6 * aSeed.y, 0.35, k * k); vec3 axis = mix(vec3(POOL.x, 0.1, POOL.z), BLOW, k * k * (3.0 - 2.0 * k)); p = axis + vec3(cos(a) * r, 0.35 * sin(a * 3.0 + aSeed.y * 9.0) * (1.0 - k), sin(a) * r * 1.25); size *= 2.1; much = smoothstep(aSeed.y * 0.7, aSeed.y * 0.7 + 0.3, uBelly.w) * smoothstep(0.0, 0.12, k) * smoothstep(1.0, 0.86, k); }
  float d = distance(p, uEyeAt); vec4 c = viewMatrix * vec4(p, 1.0); float w = max(size, d * uPixel * 0.8), dim = min(1.0, (0.0022 / w) * (0.0022 / w) * 2.4); c.xy += aCorner * w * (aSeed.w < 0.5 ? vec2(1.0) : vec2(1.6, 1.0)); vC = aCorner; vec2 s = inShaft(p); vec3 lit = uOut * uBelly.z * (0.10 + 1.6 * smoothstep(1.2, 0.6, s.x)) + uSkyTint * vec3(0.10, 0.035, 0.018);
  vLit = vec4(lit * (aSeed.w < 0.5 ? vec3(1.0, 0.92, 0.78) : vec3(0.74, 0.58, 0.40)) * dim * much * smoothstep(0.4, 1.4, d), 0.0); gl_Position = projectionMatrix * c;
}`;
const MOTE_FRAGMENT = /* glsl */`precision highp float; in vec2 vC; in vec4 vLit; out vec4 o; void main() { o = vLit * smoothstep(1.0, 0.1, length(vC)); }`;

export interface Air { /** Once a picture. `blows`: how far the wind has driven things so far (s). */ show(blows: number, fov: number): void }
export function createAir(hall: Shown): Air {
  const N = 22, L = 10, ring: number[] = [], index: number[] = []; for (let j = 0; j <= L; j++) for (let i = 0; i <= N; i++) { const a = i / N * Math.PI * 2; ring.push(Math.cos(a), Math.sin(a), j / L); if (i < N && j < L) { const o = j * (N + 1) + i; index.push(o, o + 1, o + N + 2, o, o + N + 2, o + N + 1); } }
  const g = new BufferGeometry(); g.setAttribute("position", new BufferAttribute(new Float32Array(ring.length), 3)); g.setAttribute("aRound", new BufferAttribute(new Float32Array(ring), 3)); g.setIndex(index); const glows = { transparent: true, depthWrite: false, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor } as const;
  const uniforms: Record<string, IUniform> = { ...bellyUniforms, uEyeAt: hall.uniforms.uEyeAt, uSkyTint: hall.uniforms.uSkyTint, uSeconds: hall.uniforms.uSeconds }, pixel: IUniform = { value: 0.002 }, driven: IUniform = { value: 0 }; hall.hang(new Mesh(g, new RawShaderMaterial({ name: "shaft", glslVersion: GLSL3, uniforms, vertexShader: TUBE_VERTEX, fragmentShader: TUBE_FRAGMENT, side: 2, ...glows })), 3);
  const DUST = 130, SAND = 190, seeds = new Float32Array((DUST + SAND) * 4); let s = 91; const dice = (): number => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < DUST + SAND; i++) seeds.set([dice(), dice(), dice(), i < DUST ? 0 : 1], i * 4);
  const m = new InstancedBufferGeometry(); m.setAttribute("aCorner", new BufferAttribute(new Float32Array([-1, -1, 1, -1, 1, 1, -1, 1]), 2)); m.setIndex([0, 1, 2, 0, 2, 3]); m.setAttribute("aSeed", new InstancedBufferAttribute(seeds, 4)); m.instanceCount = DUST + SAND; hall.hang(new Mesh(m, new RawShaderMaterial({ name: "sand in the air", glslVersion: GLSL3, uniforms: { ...uniforms, uPixel: pixel, uBlows: driven }, vertexShader: MOTE_VERTEX, fragmentShader: MOTE_FRAGMENT, ...glows, blendDst: OneFactor })), 6);
  return { show(blows, fov) { driven.value = blows; pixel.value = Math.tan(fov * Math.PI / 360) / 540; } };
}
